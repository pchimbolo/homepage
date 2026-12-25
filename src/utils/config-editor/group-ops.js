// Section (group) edits for the homepage Edit Mode: reorder top-level sections across
// services and bookmarks, and rename a section.
//
// Homepage only interleaves services and bookmark sections when settings.yaml has a
// `layout:` (map or list form) naming them in order, so reordering writes that layout.
// The services.yaml / bookmarks.yaml top-level entries are re-sorted to match too, so
// the config editor shows the same order. Existing per-section layout options
// (style, columns, icon, tab, ...) are kept as-is.

import { isMap, isScalar, isSeq } from "yaml";

import { ItemOpError } from "./item-ops";

function keyString(key) {
  return isScalar(key) ? String(key.value) : String(key);
}

function entryName(node) {
  if (!isMap(node) || node.items.length !== 1) return null;
  return keyString(node.items[0].key);
}

function isEmpty(value) {
  return value === null || value === undefined || (isScalar(value) && (value.value === null || value.value === ""));
}

function setKey(pair, doc, name) {
  if (isScalar(pair.key)) pair.key.value = name;
  else pair.key = doc.createNode(name);
}

// Top-level group names in a services/bookmarks document, in file order.
export function topLevelGroups(doc) {
  if (!isSeq(doc.contents)) return [];
  return doc.contents.items.map(entryName).filter((n) => n !== null);
}

// Every group name at any depth (services subgroups included).
export function allGroupNames(doc) {
  const names = [];
  const walk = (seq, topLevel) => {
    seq.items.forEach((node) => {
      const name = entryName(node);
      if (name === null) return;
      const value = node.items[0].value;
      if (topLevel || isSeq(value)) {
        names.push(name);
        if (isSeq(value)) walk(value, false);
      }
    });
  };
  if (isSeq(doc.contents)) walk(doc.contents, true);
  return names;
}

// Find the pair holding a group's key, searching subgroups (depth-first, first match).
function findGroupPair(doc, name) {
  const walk = (seq, topLevel) => {
    for (const node of seq.items) {
      const entry = entryName(node);
      if (entry !== null) {
        const pair = node.items[0];
        const isGroup = topLevel || isSeq(pair.value);
        if (isGroup && entry === name) return pair;
        if (isSeq(pair.value)) {
          const found = walk(pair.value, false);
          if (found) return found;
        }
      }
    }
    return null;
  };
  return isSeq(doc.contents) ? walk(doc.contents, true) : null;
}

// Stable-sort a document's top-level groups to follow `names`; unknown ones keep their place at the end.
function sortTopLevel(doc, names) {
  if (!isSeq(doc.contents)) return;
  const rank = new Map(names.map((n, i) => [n, i]));
  const items = doc.contents.items.map((node, i) => ({ node, i, r: rank.get(entryName(node)) ?? Infinity }));
  items.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r - b.r));
  doc.contents.items = items.map((x) => x.node);
}

function layoutNode(settingsDoc) {
  if (!isMap(settingsDoc.contents)) return null;
  const node = settingsDoc.contents.get("layout", true);
  return isMap(node) || isSeq(node) ? node : null;
}

// settings.yaml layout as the plain object Homepage's getSettings() produces.
export function layoutAsObject(settingsDoc) {
  const node = layoutNode(settingsDoc);
  if (!node) return undefined;
  const js = node.toJSON();
  if (!Array.isArray(js)) return js;
  const result = {};
  js.forEach((entry) => {
    if (entry && typeof entry === "object") {
      const name = Object.keys(entry)[0];
      result[name] = entry[name];
    }
  });
  return result;
}

/**
 * order: [{ kind: "services" | "bookmarks", name }] - every top-level section, in the
 * order it should appear on the page.
 */
export function reorderGroups({ servicesDoc, bookmarksDoc, settingsDoc }, order) {
  if (!Array.isArray(order) || order.length === 0) throw new ItemOpError("A section order is required");
  const names = order.map((o) => String(o?.name ?? ""));
  if (names.some((n) => !n)) throw new ItemOpError("Every section needs a name");
  if (new Set(names).size !== names.length) {
    throw new ItemOpError("Two sections share a name; rename one before reordering");
  }

  if (!isMap(settingsDoc.contents)) {
    if (settingsDoc.contents && !isEmpty(settingsDoc.contents)) {
      throw new ItemOpError("settings.yaml is not a map of settings", 500);
    }
    settingsDoc.contents = settingsDoc.createNode({});
  }

  let layout = layoutNode(settingsDoc);
  if (!layout) {
    layout = settingsDoc.createNode({});
    settingsDoc.contents.set("layout", layout);
  }

  const rank = new Map(names.map((n, i) => [n, i]));

  if (isSeq(layout)) {
    // list form: - Group: { options }
    const existing = new Set(layout.items.map(entryName));
    names.forEach((n) => {
      if (!existing.has(n)) layout.items.push(settingsDoc.createNode({ [n]: {} }));
    });
    const items = layout.items.map((node, i) => ({ node, i, r: rank.get(entryName(node)) ?? Infinity }));
    items.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r - b.r));
    layout.items = items.map((x) => x.node);
  } else {
    const existing = new Set(layout.items.map((p) => keyString(p.key)));
    names.forEach((n) => {
      if (!existing.has(n)) layout.set(n, settingsDoc.createNode({}));
    });
    const items = layout.items.map((pair, i) => ({ pair, i, r: rank.get(keyString(pair.key)) ?? Infinity }));
    items.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r - b.r));
    layout.items = items.map((x) => x.pair);
  }

  sortTopLevel(servicesDoc, names);
  sortTopLevel(bookmarksDoc, names);
}

function renameInLayout(settingsDoc, name, newName) {
  const layout = layoutNode(settingsDoc);
  if (!layout) return;
  const pairs = isSeq(layout) ? layout.items.filter((n) => entryName(n) !== null).map((n) => n.items[0]) : layout.items;

  const top = pairs.find((p) => keyString(p.key) === name);
  if (top) {
    setKey(top, settingsDoc, newName);
    return;
  }
  // services subgroup options live under their parent: layout[parent][subgroup]
  pairs.forEach((p) => {
    if (!isMap(p.value)) return;
    const sub = p.value.items.find((sp) => keyString(sp.key) === name && (isMap(sp.value) || isEmpty(sp.value)));
    if (sub) setKey(sub, settingsDoc, newName);
  });
}

export function renameGroup({ servicesDoc, bookmarksDoc, settingsDoc }, { kind, name, newName }) {
  const finalName = typeof newName === "string" ? newName.trim() : "";
  if (!finalName) throw new ItemOpError("A section name is required");
  if (finalName === name) return;

  const doc = kind === "bookmarks" ? bookmarksDoc : servicesDoc;
  const pair = findGroupPair(doc, name);
  if (!pair) {
    throw new ItemOpError(
      kind === "bookmarks"
        ? `Section "${name}" was not found in bookmarks.yaml`
        : `Section "${name}" is not in services.yaml (it may come from Docker labels), so it can't be renamed here`,
      404,
    );
  }

  const taken = new Set([...allGroupNames(servicesDoc), ...allGroupNames(bookmarksDoc)]);
  const layout = layoutAsObject(settingsDoc);
  if (layout) Object.keys(layout).forEach((k) => taken.add(k));
  if (taken.has(finalName)) throw new ItemOpError(`A section named "${finalName}" already exists`, 409);

  setKey(pair, doc, finalName);
  renameInLayout(settingsDoc, name, finalName);
}
