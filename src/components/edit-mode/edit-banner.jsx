import { MdEdit } from "react-icons/md";
import { useEditMode } from "utils/contexts/edit-mode";

export default function EditBanner() {
  const { editMode, toggleEditMode } = useEditMode();
  if (!editMode) return null;

  return (
    <div id="edit-mode-banner" className="edit-mode-banner" role="status">
      <MdEdit className="edit-mode-banner-icon" />
      <span id="edit-mode-banner-text" className="edit-mode-banner-text">
        Edit Mode: Drag Items Between Groups, Drop Links From Other Tabs, Or Click An Item To Edit It
      </span>
      <button type="button" id="edit-mode-banner-done" className="edit-btn edit-btn-primary" onClick={toggleEditMode}>
        Done
      </button>
    </div>
  );
}
