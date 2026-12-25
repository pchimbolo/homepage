// GET ?url=https://... -> { siteName, title, icon }
// Fetches a dropped link server-side (no browser CORS limits, reaches LAN hosts the
// container can see) to prefill the homepage "Add Item" modal. Best effort: any
// failure still returns a usable fallback so the modal can open.

import { parsePageInfo } from "utils/config-editor/page-info";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 512 * 1024;

async function readCapped(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  reader.cancel().catch(() => {});
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  let target;
  try {
    target = new URL(req.query.url);
    if (!["http:", "https:"].includes(target.protocol)) throw new Error("bad protocol");
  } catch {
    return res.status(400).json({ error: "A valid http(s) URL is required" });
  }

  const fallback = { siteName: null, title: null, icon: new URL("/favicon.ico", target).href };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(target.href, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Homepage)", Accept: "text/html,*/*;q=0.5" },
    });
    if (!(response.headers.get("content-type") ?? "").includes("html")) {
      response.body?.cancel().catch(() => {});
      return res.status(200).json(fallback);
    }
    const html = await readCapped(response);
    return res.status(200).json({ ...fallback, ...parsePageInfo(html, response.url || target.href) });
  } catch {
    return res.status(200).json(fallback);
  } finally {
    clearTimeout(timer);
  }
}
