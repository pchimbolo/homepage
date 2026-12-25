import { TextField } from "components/config-editor/FormFields";
import { useState } from "react";
import useScrollLock from "utils/hooks/scroll-lock";

export default function RenameModal({ name, onSave, onCancel }) {
  useScrollLock(true);
  const [value, setValue] = useState(name);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const next = value.trim();
    if (!next) {
      setError("A section name is required.");
      return;
    }
    if (next === name) {
      onCancel();
      return;
    }
    setError("");
    setSaving(true);
    const ok = await onSave(next);
    if (!ok) setSaving(false);
  };

  return (
    <div id="rename-backdrop" className="edit-modal-backdrop edit-editor-layer" role="presentation">
      <div
        id="rename-modal"
        className="edit-status-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-title"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
      >
        <h3 id="rename-title" className="edit-status-title">
          Rename Section
        </h3>
        <div id="rename-fields">
          <TextField label="Section Name" value={value} onChange={setValue} />
        </div>
        <span id="rename-error" className="edit-editor-error" role="alert">
          {error}
        </span>
        <div id="rename-actions" className="edit-modal-actions">
          <button type="button" id="rename-cancel" className="edit-btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" id="rename-save" className="edit-btn edit-btn-primary" onClick={save} disabled={saving}>
            Rename
          </button>
        </div>
      </div>
    </div>
  );
}
