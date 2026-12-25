// Item-level edits to services.yaml / bookmarks.yaml for the homepage Edit Mode
// (drag between groups, drop a URL to add, edit one item in a modal).
//
// Works on a `yaml` Document rather than plain JS so comments, key order and
// untouched formatting in the user's files survive the round trip.
//
// File shapes:
//   services.yaml   - Group:                      bookmarks.yaml   - Group:
//                       - Service: { ...props }                         - Bookmark:
//                       - Subgroup:                                         - { ...props }
//                           - Service: { ... }
// Services groups may nest (an entry whose value is a list is a subgroup);
// bookmark groups do not.

import { isMap, isNode, isScalar, isSeq, parseDocument, YAMLSeq } from "yaml";

export const EDITABLE_FILES = ["services.yaml", "bookmarks.yaml"];

// Serialize without folding long lines (icon URLs etc. must stay on one line).
export const TO_STRING_OPTIONS = { lineWidth: 0, minContentWidth: 0 };

export class ItemOpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function keyString(key) {
  if (isScalar(key)) return String(key.value);
  return String(key);
}

// A list entry like `- Name: value` is a map with exactly one pair.
function entryName(node) {
  if (!isMap(node) || node.items.length !== 1) return null;
  return keyString(node.items[0].key);
}

function entryValue(node) {
  return node.items[0].value;
}

function isEmptyValue(value) {
  return value === null || value === undefined || (isScalar(value) && (value.value === null || value.value === ""));
}

function isItemEntry(node, file) {
  if (entryName(node) === null) return false;
  const value = entryValue(node);
  return file === "bookmarks.yaml" ? isSeq(value) : !isSeq(value);
}

function toJS(node) {
  if (isNode(node)) return node.toJSON();
  return node ?? null;
}

export function parseConfig(text) {
  const doc = parseDocument(text ?? "");
  if (doc.errors?.length) {
    throw new ItemOpError(`YAML parse error: ${doc.errors[0].message}`, 500);
  }
  return doc;
}

export function assertEditableFile(file) {
  if (!EDITABLE_FILES.includes(file)) {
    throw new ItemOpError(`File not editable from the homepage: ${file}`);
  }
}

// Returns the YAMLSeq holding a group's entries, or null. Mirrors the depth-first
// lookup of utils/config/service-helpers findGroupByName so the first match wins.
export function findGroupSeq(doc, file, groupName) {
  const root = doc.contents;
  if (!isSeq(root)) return null;

  const search = (seq, topLevel) => {
    for (const node of seq.items) {
      const name = entryName(node);
      if (name !== null) {
        const value = entryValue(node);
        const isGroup = topLevel || isSeq(value);
        if (isGroup) {
          if (name === groupName) {
            if (isEmptyValue(value)) {
              // `- Group:` with nothing under it; give it a list to hold items
              node.items[0].value = new YAMLSeq();
              return node.items[0].value;
            }
            if (isSeq(value)) return value;
            return null;
          }
          if (file === "services.yaml" && isSeq(value)) {
            const found = search(value, false);
            if (found) return found;
          }
        }
      }
    }
    return null;
  };

  return search(root, true);
}

function getOrCreateGroupSeq(doc, file, groupName) {
  const existing = findGroupSeq(doc, file, groupName);
  if (existing) return existing;

  // Group exists on the page (e.g. only in settings.yaml layout) but not in the file yet
  if (!isSeq(doc.contents)) {
    if (doc.contents && !isEmptyValue(doc.contents)) {
      throw new ItemOpError(`${file} is not a list of groups`, 500);
    }
    doc.contents = doc.createNode([]);
  }
  doc.contents.items.push(doc.createNode({ [groupName]: [] }));
  return findGroupSeq(doc, file, groupName);
}

function findItemIndex(seq, file, name) {
  return seq.items.findIndex((node) => entryName(node) === name && isItemEntry(node, file));
}

function requireGroup(doc, file, groupName) {
  const seq = findGroupSeq(doc, file, groupName);
  if (!seq) throw new ItemOpError(`Group "${groupName}" was not found in ${file}`, 404);
  return seq;
}

function requireItem(seq, file, groupName, name) {
  const index = findItemIndex(seq, file, name);
  if (index < 0) throw new ItemOpError(`"${name}" was not found in group "${groupName}"`, 404);
  return index;
}

function insertEntry(seq, file, node, beforeName) {
  const beforeIndex = beforeName ? findItemIndex(seq, file, beforeName) : -1;
  if (beforeIndex >= 0) seq.items.splice(beforeIndex, 0, node);
  else seq.items.push(node);
}

// Drop empty strings / undefined so a cleared form field removes the key.
export function cleanItemData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new ItemOpError("Item data must be an object");
  }
  const cleaned = {};
  Object.entries(data).forEach(([key, value]) => {
    if (key === "name") return;
    if (value === undefined || value === null) return;
    if (typeof value === "string" && value.trim() === "") return;
    cleaned[key] = typeof value === "string" ? value.trim() : value;
  });
  return cleaned;
}

function validateName(name) {
  if (typeof name !== "string" || name.trim() === "") throw new ItemOpError("Name is required");
  return name.trim();
}

// The map that holds an item's properties (created if missing).
function itemPropsMap(doc, entry, file) {
  const pair = entry.items[0];
  if (file === "bookmarks.yaml") {
    const seq = pair.value;
    if (!isMap(seq.items[0])) seq.items[0] = doc.createNode({});
    return seq.items[0];
  }
  if (!isMap(pair.value)) pair.value = doc.createNode({});
  return pair.value;
}

function applyData(doc, map, data) {
  [...map.items].forEach((pair) => {
    const key = keyString(pair.key);
    if (!(key in data)) map.delete(key);
  });
  Object.entries(data).forEach(([key, value]) => {
    const existing = map.get(key, true);
    // Leave unchanged values alone so their original formatting/comments survive
    if (existing !== undefined && JSON.stringify(toJS(existing)) === JSON.stringify(value)) return;
    map.set(key, doc.createNode(value));
  });
}

function makeEntry(doc, file, name, data) {
  return doc.createNode(file === "bookmarks.yaml" ? { [name]: [data] } : { [name]: data });
}

export function getItem(doc, file, groupName, name) {
  const seq = requireGroup(doc, file, groupName);
  const entry = seq.items[requireItem(seq, file, groupName, name)];
  const value = entryValue(entry);
  const props = file === "bookmarks.yaml" ? toJS(value.items[0]) : toJS(value);
  return props && typeof props === "object" ? props : {};
}

export function moveItem(doc, file, { fromGroup, name, toGroup, beforeName }) {
  const source = requireGroup(doc, file, fromGroup);
  const index = requireItem(source, file, fromGroup, name);
  const target = getOrCreateGroupSeq(doc, file, toGroup);

  if (target !== source && findItemIndex(target, file, name) >= 0) {
    throw new ItemOpError(`Group "${toGroup}" already has an item named "${name}"`, 409);
  }
  if (target === source && beforeName === name) return;

  const [node] = source.items.splice(index, 1);
  insertEntry(target, file, node, beforeName);
}

export function addItem(doc, file, { group, name, data, beforeName }) {
  const itemName = validateName(name);
  const cleaned = cleanItemData(data);
  if (!cleaned.href) throw new ItemOpError("URL is required");

  const target = getOrCreateGroupSeq(doc, file, group);
  if (findItemIndex(target, file, itemName) >= 0) {
    throw new ItemOpError(`Group "${group}" already has an item named "${itemName}"`, 409);
  }
  insertEntry(target, file, makeEntry(doc, file, itemName, cleaned), beforeName);
}

export function deleteItem(doc, file, { group, name }) {
  const seq = requireGroup(doc, file, group);
  seq.items.splice(requireItem(seq, file, group, name), 1);
}

export function updateItem(doc, file, { group, name, newName, data }) {
  const seq = requireGroup(doc, file, group);
  const entry = seq.items[requireItem(seq, file, group, name)];
  const finalName = validateName(newName ?? name);
  const cleaned = cleanItemData(data);

  if (finalName !== name && findItemIndex(seq, file, finalName) >= 0) {
    throw new ItemOpError(`Group "${group}" already has an item named "${finalName}"`, 409);
  }

  applyData(doc, itemPropsMap(doc, entry, file), cleaned);

  if (finalName !== name) {
    const pair = entry.items[0];
    if (isScalar(pair.key)) pair.key.value = finalName;
    else pair.key = doc.createNode(finalName);
  }
}
