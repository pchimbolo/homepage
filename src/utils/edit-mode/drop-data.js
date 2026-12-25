// Reads a link dropped from another tab/window. Browsers expose it differently:
//   Firefox tab / link ...... text/x-moz-url  ("url\ntitle")
//   Chrome/Edge address bar . text/uri-list (+ text/html anchor carrying the page title)
//   Plain text drags ........ text/plain when it is just a URL

export const INTERNAL_TYPE = "application/x-homepage-item";
export const GROUP_TYPE = "application/x-homepage-group";

const LINK_TYPES = ["text/uri-list", "text/x-moz-url", "text/plain"];

export function isInternalDrag(types) {
  return Array.from(types ?? []).includes(INTERNAL_TYPE);
}

export function isGroupDrag(types) {
  return Array.from(types ?? []).includes(GROUP_TYPE);
}

export function hasLinkData(types) {
  const list = Array.from(types ?? []);
  return !list.includes(INTERNAL_TYPE) && !list.includes(GROUP_TYPE) && LINK_TYPES.some((t) => list.includes(t));
}

// Page order of top-level sections, mirroring pages/index.jsx: sections named in
// settings.layout first (in that order), then remaining services, then remaining bookmarks.
export function currentSectionOrder(services, bookmarks, layout) {
  const all = [
    ...(services ?? []).map((g) => ({ kind: "services", name: g.name })),
    ...(bookmarks ?? []).map((g) => ({ kind: "bookmarks", name: g.name })),
  ];
  const byName = new Map();
  all.forEach((o) => {
    if (!byName.has(o.name)) byName.set(o.name, o); // services win a name clash, as on the page
  });
  const used = new Set();
  const result = [];
  const take = (o) => {
    if (o && !used.has(o.name)) {
      used.add(o.name);
      result.push(o);
    }
  };
  Object.keys(layout ?? {}).forEach((name) => take(byName.get(name)));
  all.forEach((o) => take(byName.get(o.name)));
  return result;
}

// Move `name` before/after `targetName`; returns null when nothing changes.
export function moveSection(order, name, targetName, position) {
  if (name === targetName) return null;
  const moving = order.find((o) => o.name === name);
  if (!moving || !order.some((o) => o.name === targetName)) return null;
  const rest = order.filter((o) => o.name !== name);
  const index = rest.findIndex((o) => o.name === targetName) + (position === "after" ? 1 : 0);
  rest.splice(index, 0, moving);
  return rest.every((o, i) => o.name === order[i].name) ? null : rest;
}

function validHttpUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function stripTags(html) {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// getData: (type) => string, e.g. (t) => event.dataTransfer.getData(t)
export function extractLink(getData) {
  const read = (type) => {
    try {
      return getData(type) || "";
    } catch {
      return "";
    }
  };

  let url = null;
  let title = null;

  const moz = read("text/x-moz-url");
  if (moz) {
    const [mozUrl, mozTitle] = moz.split(/\r?\n/);
    url = validHttpUrl(mozUrl);
    title = mozTitle?.trim() || null;
  }

  if (!url) {
    const first = read("text/uri-list")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s && !s.startsWith("#"));
    url = validHttpUrl(first);
  }

  if (!url) url = validHttpUrl(read("text/plain"));
  if (!url) return null;

  if (!title) {
    const anchor = read("text/html").match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
    title = anchor ? stripTags(anchor[1]) || null : null;
  }
  if (title && validHttpUrl(title)) title = null; // a bare URL is not a useful name

  return { url, title };
}

export function hostnameLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
