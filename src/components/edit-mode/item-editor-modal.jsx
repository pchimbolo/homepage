// Add / edit one service or bookmark from the homepage. Common fields get form
// inputs; every other key (widget, ping, proxmox*, weight, ...) is kept in the
// "Advanced Settings" YAML box so nothing in the item is ever silently dropped.

import { IconField, SelectField, TextField } from "components/config-editor/FormFields";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { KIND_LABELS } from "utils/contexts/edit-mode";
import useScrollLock from "utils/hooks/scroll-lock";
import { parse, stringify } from "yaml";

const YamlEditor = dynamic(() => import("components/config-editor/YamlEditor"), { ssr: false });

const FORM_FIELDS = {
  services: [
    { key: "icon", label: "Icon", type: "icon" },
    { key: "href", label: "URL", type: "url", placeholder: "https://example.com" },
    { key: "description", label: "Description", type: "text", placeholder: "Short description" },
    { key: "target", label: "Open In", type: "select", options: ["_self", "_blank"] },
  ],
  bookmarks: [
    { key: "icon", label: "Icon", type: "icon" },
    { key: "href", label: "URL", type: "url", placeholder: "https://example.com" },
    { key: "description", label: "Description", type: "text", placeholder: "Defaults to the hostname" },
    { key: "abbr", label: "Abbreviation", type: "text", placeholder: "Shown when there is no icon" },
    { key: "target", label: "Open In", type: "select", options: ["_self", "_blank"] },
  ],
};

function splitInitial(kind, initial) {
  const formKeys = FORM_FIELDS[kind].map((f) => f.key);
  const form = {};
  const rest = {};
  Object.entries(initial ?? {}).forEach(([key, value]) => {
    if (key === "name") return;
    if (formKeys.includes(key) && (typeof value === "string" || typeof value === "number")) form[key] = String(value);
    else rest[key] = value;
  });
  return { form, advanced: Object.keys(rest).length ? stringify(rest, { lineWidth: 0 }) : "" };
}

export default function ItemEditorModal({ mode, kind, group, initial, onSave, onCancel }) {
  useScrollLock(true);

  const start = useMemo(() => splitInitial(kind, initial), [kind, initial]);
  const [name, setName] = useState(initial?.name ?? "");
  const [form, setForm] = useState(start.form);
  const [advanced, setAdvanced] = useState(start.advanced);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const label = KIND_LABELS[kind];
  const title = mode === "add" ? `Add ${label}` : `Edit ${label}`;

  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setError("");
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!(form.href ?? "").trim()) {
      setError("URL is required.");
      return;
    }

    let extra = {};
    if (advanced.trim()) {
      try {
        extra = parse(advanced);
      } catch (e) {
        setError(`Advanced Settings: ${e.message.split("\n")[0]}`);
        return;
      }
      if (extra === null) extra = {};
      if (typeof extra !== "object" || Array.isArray(extra)) {
        setError("Advanced Settings must be key: value pairs.");
        return;
      }
    }

    const data = { ...extra };
    FORM_FIELDS[kind].forEach(({ key }) => {
      const value = (form[key] ?? "").trim();
      if (value) data[key] = value;
      else delete data[key];
    });

    setSaving(true);
    const ok = await onSave(name.trim(), data);
    if (!ok) setSaving(false);
  };

  return (
    <div id="item-editor-backdrop" className="edit-modal-backdrop edit-editor-layer" role="presentation">
      <div
        id="item-editor-modal"
        className="edit-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-editor-title"
      >
        <div id="item-editor-header" className="edit-editor-header">
          <h3 id="item-editor-title" className="edit-editor-title">
            {title}
          </h3>
          <span id="item-editor-group" className="edit-editor-subtitle">
            Group: {group}
          </span>
        </div>

        <div id="item-editor-body" className="edit-editor-body">
          <div id="item-editor-fields" className="edit-editor-fields">
            <TextField label="Name" value={name} onChange={setName} placeholder={`${label} name`} />
            {FORM_FIELDS[kind].map((field) => {
              if (field.type === "icon") {
                return <IconField key={field.key} label={field.label} value={form.icon} onChange={setField("icon")} />;
              }
              if (field.type === "select") {
                return (
                  <SelectField
                    key={field.key}
                    label={field.label}
                    value={form[field.key]}
                    onChange={setField(field.key)}
                    options={field.options}
                  />
                );
              }
              return (
                <TextField
                  key={field.key}
                  label={field.label}
                  value={form[field.key]}
                  onChange={setField(field.key)}
                  placeholder={field.placeholder}
                  type={field.type === "url" ? "url" : "text"}
                />
              );
            })}
          </div>

          <div id="item-editor-advanced" className="edit-editor-advanced">
            <span className="edit-editor-advanced-label">Advanced Settings (YAML)</span>
            <span className="edit-editor-advanced-hint">
              Widget, ping, Proxmox and any other settings for this {label.toLowerCase()}.
            </span>
            <div id="item-editor-yaml" className="edit-editor-yaml">
              <YamlEditor value={advanced} onChange={setAdvanced} />
            </div>
          </div>
        </div>

        <div id="item-editor-footer" className="edit-editor-footer">
          <span id="item-editor-error" className="edit-editor-error" role="alert">
            {error}
          </span>
          <div id="item-editor-actions" className="edit-modal-actions">
            <button type="button" id="item-editor-cancel" className="edit-btn" onClick={onCancel} disabled={saving}>
              Cancel
            </button>
            <button
              type="button"
              id="item-editor-save"
              className="edit-btn edit-btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {mode === "add" ? `Add ${label}` : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
