// Section header row while Edit Mode is on: drag handle (top-level sections only),
// the normal collapsible header, and a rename button. Outside Edit Mode it renders
// the header untouched.

import { MdDragIndicator, MdEdit } from "react-icons/md";
import { useEditMode } from "utils/contexts/edit-mode";

export default function GroupHeader({ kind, name, isSubgroup, children }) {
  const { editMode, startGroupDrag, endDrag, openRename } = useEditMode();
  if (!editMode) return children || null;

  return (
    <div className="edit-group-header">
      {!isSubgroup && (
        <span
          role="button"
          tabIndex={-1}
          className="edit-group-tool edit-group-handle"
          title={`Drag to move ${name}`}
          aria-label={`Drag to move ${name}`}
          draggable
          onDragStart={(e) => startGroupDrag(e, kind, name)}
          onDragEnd={endDrag}
        >
          <MdDragIndicator />
        </span>
      )}
      <div className="edit-group-header-main">{children}</div>
      <button
        type="button"
        className="edit-group-tool edit-group-rename"
        title={`Rename ${name}`}
        aria-label={`Rename ${name}`}
        onClick={() => openRename(kind, name)}
      >
        <MdEdit />
      </button>
    </div>
  );
}
