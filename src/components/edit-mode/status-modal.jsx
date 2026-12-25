import classNames from "classnames";
import { useEffect } from "react";
import { MdCheckCircle, MdError, MdInfo } from "react-icons/md";
import useScrollLock from "utils/hooks/scroll-lock";

const ICONS = { success: MdCheckCircle, error: MdError, info: MdInfo };

// Transaction feedback. Successes close themselves; errors and info wait for the button.
export default function StatusModal({ type, title, message, autoClose, onClose }) {
  useScrollLock(true);
  const Icon = ICONS[type] ?? MdInfo;

  useEffect(() => {
    if (!autoClose) return undefined;
    const timer = setTimeout(onClose, autoClose);
    return () => clearTimeout(timer);
  }, [autoClose, onClose]);

  return (
    <div id="edit-status-backdrop" className="edit-modal-backdrop edit-status-layer" role="presentation">
      <div
        id="edit-status-modal"
        className="edit-status-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="edit-status-title"
      >
        <div id="edit-status-header" className="edit-status-header">
          <Icon className={classNames("edit-status-icon", `edit-status-icon-${type}`)} />
          <h3 id="edit-status-title" className="edit-status-title">
            {title}
          </h3>
        </div>
        <p id="edit-status-message" className="edit-status-message">
          {message}
        </p>
        {!autoClose && (
          <div id="edit-status-actions" className="edit-modal-actions">
            <button type="button" id="edit-status-ok" className="edit-btn edit-btn-primary" onClick={onClose}>
              OK
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
