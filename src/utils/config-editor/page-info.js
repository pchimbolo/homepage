// Pulls a display name and icon out of a fetched HTML page, used to prefill the
// "Add Item" modal when a link is dropped onto the homepage.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const num = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function attrs(tag) {
  const result = {};
  const re = /([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m = re.exec(tag);
  while (m) {
    result[m[1].toLowerCase()] = decodeEntities(m[3] ?? m[4] ?? m[5] ?? "");
    m = re.exec(tag);
  }
  return result;
}

function largestSize(sizes) {
  if (!sizes) return 0;
  if (sizes.toLowerCase() === "any") return 1000;
  return Math.max(0, ...sizes.split(/\s+/).map((s) => parseInt(s.split("x")[0], 10) || 0));
}

function resolve(href, baseUrl) {
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return null;
  }
}

// Best icon: apple-touch-icon (usually 180px) > largest rel=icon > shortcut icon > /favicon.ico
export function pickIcon(html, baseUrl) {
  const candidates = [];
  (html.match(/<link\b[^>]*>/gi) ?? []).forEach((tag) => {
    const a = attrs(tag);
    const rel = (a.rel ?? "").toLowerCase().split(/\s+/);
    if (!a.href || a.href.startsWith("data:")) return;
    let score = -1;
    if (rel.includes("apple-touch-icon") || rel.includes("apple-touch-icon-precomposed")) score = 3000;
    else if (rel.includes("icon")) score = 1000 + largestSize(a.sizes) + (a.type?.includes("svg") ? 500 : 0);
    if (score < 0) return;
    const url = resolve(a.href, baseUrl);
    if (url) candidates.push({ url, score });
  });
  candidates.sort((x, y) => y.score - x.score);
  return candidates[0]?.url ?? resolve("/favicon.ico", baseUrl);
}

// siteName (og:site_name) is usually the cleanest label ("GitHub"); title is the <title> text.
export function pickNames(html) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const meta = (prop) => {
    const tag = metaTags.map(attrs).find((a) => (a.property ?? a.name ?? "").toLowerCase() === prop);
    return tag?.content?.trim() || null;
  };
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim() : null;
  return { siteName: meta("og:site_name"), title: title || meta("og:title") || null };
}

export function parsePageInfo(html, baseUrl) {
  return { ...pickNames(html), icon: pickIcon(html, baseUrl) };
}
