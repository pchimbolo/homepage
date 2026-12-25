import classNames from "classnames";
import { MdEdit } from "react-icons/md";
import { useEditMode } from "utils/contexts/edit-mode";

export default function EditModeToggle() {
  const { editMode, toggleEditMode } = useEditMode();

  return (
    <div id="edit-mode-toggle" className="rounded-full flex align-middle self-center mr-3">
      <button
        type="button"
        onClick={toggleEditMode}
        title={editMode ? "Exit Edit Mode" : "Edit Mode"}
        aria-pressed={editMode}
        className={classNames("edit-mode-toggle-btn", editMode && "edit-mode-toggle-on")}
      >
        <MdEdit className="edit-mode-toggle-icon" />
      </button>
    </div>
  );
}
