import useScrollLock from "utils/hooks/scroll-lock";

export default function BusyOverlay({ message }) {
  useScrollLock(true);

  return (
    <div id="edit-busy-overlay" className="edit-busy-overlay" role="alert" aria-busy="true">
      <div id="edit-busy-card" className="edit-busy-card">
        <span className="edit-spinner" />
        <span id="edit-busy-message">{message}</span>
      </div>
    </div>
  );
}
