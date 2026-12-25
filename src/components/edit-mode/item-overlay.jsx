// Covers a service/bookmark card while Edit Mode is on: drag it to move, click it to edit.
// Sitting on top of the card keeps links, stats buttons and widgets from reacting.

import classNames from "classnames";
import { MdDelete, MdEdit, MdLock } from "react-icons/md";
import { useEditMode } from "utils/contexts/edit-mode";

export default function ItemOverlay({ kind, group, name, locked = false }) {
  const { startItemDrag, itemDragOver, endDrag, openEditor, showLocked, confirmDelete } = useEditMode();

  const activate = () => (locked ? showLocked(name) : openEditor(kind, group, name));

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={locked ? `${name} (not editable)` : `Edit ${name}`}
      title={locked ? "Discovered automatically; not editable here" : "Click to edit, drag to move"}
      className={classNames("edit-item-overlay", locked && "edit-item-overlay-locked")}
      draggable={!locked}
      onDragStart={(e) => startItemDrag(e, kind, group, name, e.currentTarget.parentElement)}
      onDragOver={(e) => itemDragOver(e, kind, group, name)}
      onDragEnd={endDrag}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        activate();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      }}
    >
      <span className="edit-item-badge">{locked ? <MdLock /> : <MdEdit />}</span>
      {!locked && (
        <button
          type="button"
          className="edit-item-badge edit-item-delete"
          title={`Delete ${name}`}
          aria-label={`Delete ${name}`}
          draggable={false}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            confirmDelete(kind, group, name);
          }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <MdDelete />
        </button>
      )}
    </div>
  );
}
