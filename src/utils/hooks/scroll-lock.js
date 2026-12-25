import { useEffect } from "react";

// The homepage scrolls inside #inner_wrapper (not <body>), so lock both while a modal is open.
// Modals overlap (busy overlay + status popup + editor), so locks are reference-counted:
// the page is locked by the first one and unlocked only when the last one closes.
let lockCount = 0;

function targets() {
  return [document.body, document.getElementById("inner_wrapper")].filter(Boolean);
}

export default function useScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    lockCount += 1;
    if (lockCount === 1) {
      targets().forEach((el) => el.classList.add("edit-scroll-locked"));
    }
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        targets().forEach((el) => el.classList.remove("edit-scroll-locked"));
      }
    };
  }, [active]);
}
