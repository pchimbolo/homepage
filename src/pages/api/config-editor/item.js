// Item-level API for the homepage Edit Mode.
//
//   GET  ?file=services.yaml&group=G&name=N      -> { item }   raw props from the YAML file
//   POST { action: "move",   file, fromGroup, name, toGroup, beforeName? }
//   POST { action: "add",    file, group, name, data, beforeName? }
//   POST { action: "update", file, group, name, newName?, data }
//   POST { action: "delete", file, group, name }
//
// Writes keep a `.bak` copy exactly like the full-file editor ([file].js).

import { copyFileSync, existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import {
  ItemOpError,
  TO_STRING_OPTIONS,
  addItem,
  assertEditableFile,
  deleteItem,
  getItem,
  moveItem,
  parseConfig,
  updateItem,
} from "utils/config-editor/item-ops";
import { CONF_DIR } from "utils/config/config";
import createLogger from "utils/logger";

const logger = createLogger("config-editor-item");

const ACTIONS = { move: moveItem, add: addItem, update: updateItem, delete: deleteItem };

function loadDoc(file) {
  const filePath = join(CONF_DIR, file);
  const text = existsSync(filePath) ? readFileSync(filePath, "utf8") : "";
  return { filePath, doc: parseConfig(text) };
}

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const { file, group, name } = req.query;
      assertEditableFile(file);
      const { doc } = loadDoc(file);
      return res.status(200).json({ item: getItem(doc, file, group, name) });
    }

    if (req.method === "POST") {
      const { action, file, ...params } = req.body ?? {};
      assertEditableFile(file);
      const op = ACTIONS[action];
      if (!op) throw new ItemOpError(`Unknown action: ${action}`);

      const { filePath, doc } = loadDoc(file);
      op(doc, file, params);

      const content = doc.toString(TO_STRING_OPTIONS);
      parseConfig(content); // never write something we can't read back

      if (existsSync(filePath)) copyFileSync(filePath, `${filePath}.bak`);
      writeFileSync(filePath, content, "utf8");
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    if (e instanceof ItemOpError) {
      return res.status(e.status).json({ error: e.message });
    }
    logger.error("Item edit failed: %s", e.message);
    return res.status(500).json({ error: e.message });
  }
}
