// Section (group) API for the homepage Edit Mode.
//
//   POST { action: "reorder", order: [{ kind, name }, ...] }  -> { success, layout }
//   POST { action: "rename",  kind, name, newName }           -> { success, layout }
//
// Touches services.yaml, bookmarks.yaml and settings.yaml (layout). Only files whose
// content actually changed are written, each with a `.bak` copy first.

import { copyFileSync, existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { layoutAsObject, renameGroup, reorderGroups } from "utils/config-editor/group-ops";
import { ItemOpError, TO_STRING_OPTIONS, parseConfig } from "utils/config-editor/item-ops";
import { CONF_DIR } from "utils/config/config";
import createLogger from "utils/logger";

const logger = createLogger("config-editor-group");

const FILES = { servicesDoc: "services.yaml", bookmarksDoc: "bookmarks.yaml", settingsDoc: "settings.yaml" };
const ACTIONS = {
  reorder: (docs, body) => reorderGroups(docs, body.order),
  rename: (docs, body) => renameGroup(docs, body),
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const body = req.body ?? {};
    const op = ACTIONS[body.action];
    if (!op) throw new ItemOpError(`Unknown action: ${body.action}`);

    const docs = {};
    const originals = {};
    Object.entries(FILES).forEach(([key, file]) => {
      const filePath = join(CONF_DIR, file);
      originals[key] = existsSync(filePath) ? readFileSync(filePath, "utf8") : "";
      docs[key] = parseConfig(originals[key]);
    });

    op(docs, body);

    const outputs = {};
    Object.keys(FILES).forEach((key) => {
      outputs[key] = docs[key].toString(TO_STRING_OPTIONS);
      parseConfig(outputs[key]); // never write something we can't read back
    });

    Object.entries(FILES).forEach(([key, file]) => {
      if (outputs[key] === originals[key]) return;
      const filePath = join(CONF_DIR, file);
      if (existsSync(filePath)) copyFileSync(filePath, `${filePath}.bak`);
      writeFileSync(filePath, outputs[key], "utf8");
    });

    return res.status(200).json({ success: true, layout: layoutAsObject(docs.settingsDoc) ?? null });
  } catch (e) {
    if (e instanceof ItemOpError) return res.status(e.status).json({ error: e.message });
    logger.error("Section edit failed: %s", e.message);
    return res.status(500).json({ error: e.message });
  }
}
