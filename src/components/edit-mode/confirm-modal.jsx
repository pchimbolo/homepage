import { MdDeleteForever } from "react-icons/md";
import useScrollLock from "utils/hooks/scroll-lock";

export default function ConfirmModal({ title, message, confirmLabel, onConfirm, onCancel }) {
  useScrollLock(true);

  return (
    <div id="edit-confirm-backdrop" className="edit-modal-backdrop edit-status-layer" role="presentation">
      <div
        id="edit-confirm-modal"
        className="edit-status-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="edit-confirm-title"
      >
        <div id="edit-confirm-header" className="edit-status-header">
          <MdDeleteForever className="edit-status-icon edit-status-icon-error" />
          <h3 id="edit-confirm-title" className="edit-status-title">
            {title}
          </h3>
        </div>
        <p id="edit-confirm-message" className="edit-status-message">
          {message}
        </p>
        <div id="edit-confirm-actions" className="edit-modal-actions">
          <button type="button" id="edit-confirm-cancel" className="edit-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" id="edit-confirm-ok" className="edit-btn edit-btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
