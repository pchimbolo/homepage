// Homepage Edit Mode: drag items between groups, drop links from other tabs to add
// items, click an item to edit/delete it, and drag/rename whole sections. Item writes
// go through /api/config-editor/item, section writes through /api/config-editor/group.

import BusyOverlay from "components/edit-mode/busy-overlay";
import ConfirmModal from "components/edit-mode/confirm-modal";
import StatusModal from "components/edit-mode/status-modal";
import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { SettingsContext } from "utils/contexts/settings";
import {
  GROUP_TYPE,
  INTERNAL_TYPE,
  currentSectionOrder,
  extractLink,
  hasLinkData,
  hostnameLabel,
  isGroupDrag,
  isInternalDrag,
  moveSection,
} from "utils/edit-mode/drop-data";

const ItemEditorModal = dynamic(() => import("components/edit-mode/item-editor-modal"), { ssr: false });
const RenameModal = dynamic(() => import("components/edit-mode/rename-modal"), { ssr: false });

export const FILES = { services: "services.yaml", bookmarks: "bookmarks.yaml" };
export const KIND_LABELS = { services: "Service", bookmarks: "Bookmark" };

export const EditModeContext = createContext({ editMode: false, dropTarget: null, dragging: null });

export function useEditMode() {
  return useContext(EditModeContext);
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export function EditModeProvider({ children }) {
  const { mutate } = useSWRConfig();
  const { settings, setSettings } = useContext(SettingsContext) ?? {};
  const { data: services } = useSWR("/api/services");
  const { data: bookmarks } = useSWR("/api/bookmarks");
  const [editMode, setEditMode] = useState(false);
  const [groupDropTarget, setGroupDropTargetState] = useState(null); // { name, position: "before" | "after" }
  const [draggingGroup, setDraggingGroup] = useState(null); // { kind, name }
  const [renaming, setRenaming] = useState(null); // { kind, name }
  const groupDropTargetRef = useRef(null);
  const dragGroupRef = useRef(null);
  const [dropTarget, setDropTargetState] = useState(null); // { kind, group, beforeName }
  const [dragging, setDragging] = useState(null); // { kind, group, name } of the item being dragged
  const [editor, setEditor] = useState(null); // { mode, kind, group, name, beforeName, initial }
  const [status, setStatus] = useState(null); // { type, title, message, autoClose }
  const [busy, setBusy] = useState(null); // overlay message

  const dropTargetRef = useRef(null);
  const dragItemRef = useRef(null);

  const setDropTarget = useCallback((target) => {
    const prev = dropTargetRef.current;
    if (prev?.kind === target?.kind && prev?.group === target?.group && prev?.beforeName === target?.beforeName) return;
    dropTargetRef.current = target;
    setDropTargetState(target);
  }, []);

  const setGroupDropTarget = useCallback((target) => {
    const prev = groupDropTargetRef.current;
    if (prev?.name === target?.name && prev?.position === target?.position) return;
    groupDropTargetRef.current = target;
    setGroupDropTargetState(target);
  }, []);

  const endDrag = useCallback(() => {
    dragItemRef.current = null;
    dragGroupRef.current = null;
    setDragging(null);
    setDraggingGroup(null);
    setDropTarget(null);
    setGroupDropTarget(null);
  }, [setDropTarget, setGroupDropTarget]);

  const showSuccess = useCallback(
    (title, message) => setStatus({ type: "success", title, message, autoClose: 2000 }),
    [],
  );
  const showError = useCallback((title, message) => setStatus({ type: "error", title, message }), []);
  const showInfo = useCallback((title, message) => setStatus({ type: "info", title, message }), []);

  // Make the dashboard pick up the new YAML without a full reload, and record the new
  // config hash so the "config changed" check doesn't force a reload on next focus.
  const refreshData = useCallback(async () => {
    await fetch("/api/revalidate").catch(() => {});
    try {
      const { hash } = await (await fetch("/api/hash")).json();
      if (hash) localStorage.setItem("hash", hash);
    } catch {
      // the index page will just reload once on next focus
    }
    await Promise.all([mutate("/api/services"), mutate("/api/bookmarks"), mutate("/api/hash")]);
  }, [mutate]);

  // endpoint: "item" (one service/bookmark) or "group" (sections; also returns the new layout)
  const runOp = useCallback(
    async (body, successTitle, successMessage, endpoint = "item") => {
      setBusy("Saving Changes...");
      try {
        const res = await fetch(`/api/config-editor/${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await readJson(res);
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        if (endpoint === "group" && setSettings) {
          // section order lives in settings.layout, which the page reads from SettingsContext
          setSettings((prev) => ({ ...prev, layout: data.layout ?? undefined }));
        }
        await refreshData();
        showSuccess(successTitle, successMessage);
        return true;
      } catch (e) {
        showError("Save Failed", e.message);
        return false;
      } finally {
        setBusy(null);
      }
    },
    [refreshData, showSuccess, showError, setSettings],
  );

  // Which drop effect (if any) a drag over a `kind` group should get.
  const dragEffect = useCallback(
    (e, kind) => {
      if (!editMode || !e.dataTransfer) return null;
      const { types } = e.dataTransfer;
      if (isInternalDrag(types)) return dragItemRef.current?.kind === kind ? "move" : null;
      if (hasLinkData(types)) {
        const allowed = (e.dataTransfer.effectAllowed || "all").toLowerCase();
        if (allowed === "all" || allowed === "uninitialized" || allowed.includes("copy")) return "copy";
        if (allowed.includes("link")) return "link";
        return "move";
      }
      return null;
    },
    [editMode],
  );

  const startItemDrag = useCallback((e, kind, group, name, previewEl) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(INTERNAL_TYPE, JSON.stringify({ kind, group, name }));
    if (previewEl) e.dataTransfer.setDragImage(previewEl, 24, 24);
    dragItemRef.current = { kind, group, name };
    setDragging({ kind, group, name });
  }, []);

  const dragOver = useCallback(
    (e, kind, group, beforeName) => {
      const effect = dragEffect(e, kind);
      if (!effect) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = effect;
      setDropTarget({ kind, group, beforeName: beforeName ?? null });
    },
    [dragEffect, setDropTarget],
  );

  const itemDragOver = useCallback((e, kind, group, name) => dragOver(e, kind, group, name), [dragOver]);

  const startGroupDrag = useCallback((e, kind, name) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(GROUP_TYPE, JSON.stringify({ kind, name }));
    const section = e.currentTarget.closest(".services-group, .bookmark-group");
    if (section) e.dataTransfer.setDragImage(section, 20, 20);
    dragGroupRef.current = { kind, name };
    setDraggingGroup({ kind, name });
  }, []);

  const groupDragOver = useCallback(
    (e, kind, group, isSubgroup) => {
      if (e.dataTransfer && isGroupDrag(e.dataTransfer.types)) {
        // Sections reorder among top-level sections only; let subgroups bubble up to their parent
        if (!editMode || isSubgroup || !dragGroupRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        const rect = e.currentTarget.getBoundingClientRect();
        const position = e.clientX > rect.left + rect.width / 2 ? "after" : "before";
        setGroupDropTarget({ name: group, position });
        return;
      }
      dragOver(e, kind, group, null);
    },
    [editMode, dragOver, setGroupDropTarget],
  );

  const openAddFromLink = useCallback(async (kind, group, link, beforeName) => {
    setBusy("Fetching Page Details...");
    let info = {};
    try {
      const res = await fetch(`/api/config-editor/page-info?url=${encodeURIComponent(link.url)}`);
      if (res.ok) info = await readJson(res);
    } catch {
      // fall back to what the drag itself carried
    }
    setBusy(null);
    setEditor({
      mode: "add",
      kind,
      group,
      beforeName,
      initial: {
        name: info.siteName || link.title || info.title || hostnameLabel(link.url),
        href: link.url,
        icon: info.icon || "",
      },
    });
  }, []);

  const dropSection = useCallback(
    (targetName) => {
      const moving = dragGroupRef.current;
      const position = groupDropTargetRef.current?.name === targetName ? groupDropTargetRef.current.position : "before";
      endDrag();
      if (!moving) return;
      const order = moveSection(
        currentSectionOrder(services, bookmarks, settings?.layout),
        moving.name,
        targetName,
        position,
      );
      if (!order) return; // dropped where it already is
      runOp({ action: "reorder", order }, "Section Moved", `"${moving.name}" was moved.`, "group");
    },
    [endDrag, services, bookmarks, settings?.layout, runOp],
  );

  const groupDrop = useCallback(
    (e, kind, group, isSubgroup) => {
      if (e.dataTransfer && isGroupDrag(e.dataTransfer.types)) {
        if (!editMode || isSubgroup) return; // bubble to the top-level section
        e.preventDefault();
        e.stopPropagation();
        dropSection(group);
        return;
      }

      const effect = dragEffect(e, kind);
      if (!effect) return;
      e.preventDefault();
      e.stopPropagation();

      const target = dropTargetRef.current?.group === group ? dropTargetRef.current : { group, beforeName: null };

      if (isInternalDrag(e.dataTransfer.types)) {
        const item = dragItemRef.current;
        endDrag();
        if (!item) return;
        if (item.group === group && target.beforeName === item.name) return; // dropped on itself
        runOp(
          {
            action: "move",
            file: FILES[kind],
            fromGroup: item.group,
            name: item.name,
            toGroup: group,
            beforeName: target.beforeName,
          },
          "Item Moved",
          item.group === group ? `"${item.name}" was reordered in ${group}.` : `"${item.name}" was moved to ${group}.`,
        );
        return;
      }

      setDropTarget(null);
      const link = extractLink((type) => e.dataTransfer.getData(type));
      if (!link) {
        showError("No Link Found", "The dropped content did not contain an http or https address.");
        return;
      }
      openAddFromLink(kind, group, link, target.beforeName);
    },
    [editMode, dropSection, dragEffect, endDrag, runOp, setDropTarget, showError, openAddFromLink],
  );

  const openRename = useCallback((kind, name) => setRenaming({ kind, name }), []);

  const saveRename = useCallback(
    async (newName) => {
      if (!renaming) return false;
      const ok = await runOp(
        { action: "rename", kind: renaming.kind, name: renaming.name, newName },
        "Section Renamed",
        `"${renaming.name}" is now "${newName}".`,
        "group",
      );
      if (ok) setRenaming(null);
      return ok;
    },
    [renaming, runOp],
  );

  const openEditor = useCallback(
    async (kind, group, name) => {
      setBusy("Loading Item...");
      try {
        const params = new URLSearchParams({ file: FILES[kind], group, name });
        const res = await fetch(`/api/config-editor/item?${params}`);
        const data = await readJson(res);
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        setEditor({ mode: "edit", kind, group, name, initial: { name, ...data.item } });
      } catch (e) {
        showError("Could Not Load Item", e.message);
      } finally {
        setBusy(null);
      }
    },
    [showError],
  );

  const showLocked = useCallback(
    (name) =>
      showInfo(
        "Not Editable Here",
        `"${name}" is discovered automatically (Docker labels or Kubernetes), not defined in services.yaml. Change it at its source.`,
      ),
    [showInfo],
  );

  const [pendingDelete, setPendingDelete] = useState(null); // { kind, group, name }

  const confirmDelete = useCallback((kind, group, name) => setPendingDelete({ kind, group, name }), []);

  const runDelete = useCallback(async () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target) return;
    await runOp(
      { action: "delete", file: FILES[target.kind], group: target.group, name: target.name },
      `${KIND_LABELS[target.kind]} Deleted`,
      `"${target.name}" was removed from ${target.group}.`,
    );
  }, [pendingDelete, runOp]);

  const saveEditor = useCallback(
    async (name, data) => {
      if (!editor) return false;
      const label = KIND_LABELS[editor.kind];
      const ok =
        editor.mode === "add"
          ? await runOp(
              {
                action: "add",
                file: FILES[editor.kind],
                group: editor.group,
                name,
                data,
                beforeName: editor.beforeName,
              },
              `${label} Added`,
              `"${name}" was added to ${editor.group}.`,
            )
          : await runOp(
              {
                action: "update",
                file: FILES[editor.kind],
                group: editor.group,
                name: editor.name,
                newName: name,
                data,
              },
              `${label} Saved`,
              `"${name}" was updated.`,
            );
      if (ok) setEditor(null);
      return ok;
    },
    [editor, runOp],
  );

  // While editing, swallow drops that miss a group so the browser doesn't navigate
  // away to the dropped link, and show a "no drop" cursor there.
  useEffect(() => {
    if (!editMode) return undefined;
    const onOver = (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "none";
      setDropTarget(null);
      setGroupDropTarget(null);
    };
    const onDrop = (e) => {
      e.preventDefault();
      endDrag();
    };
    const onLeave = (e) => {
      if (!e.relatedTarget) {
        setDropTarget(null);
        setGroupDropTarget(null);
      }
    };
    document.addEventListener("dragover", onOver);
    document.addEventListener("drop", onDrop);
    document.addEventListener("dragleave", onLeave);
    return () => {
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("drop", onDrop);
      document.removeEventListener("dragleave", onLeave);
    };
  }, [editMode, setDropTarget, setGroupDropTarget, endDrag]);

  const toggleEditMode = useCallback(() => {
    setEditMode((on) => !on);
    endDrag();
  }, [endDrag]);

  const value = useMemo(
    () => ({
      editMode,
      toggleEditMode,
      dropTarget,
      dragging,
      startItemDrag,
      itemDragOver,
      groupDragOver,
      groupDrop,
      endDrag,
      openEditor,
      showLocked,
      confirmDelete,
      groupDropTarget,
      draggingGroup,
      startGroupDrag,
      openRename,
    }),
    [
      editMode,
      toggleEditMode,
      dropTarget,
      dragging,
      startItemDrag,
      itemDragOver,
      groupDragOver,
      groupDrop,
      endDrag,
      openEditor,
      showLocked,
      confirmDelete,
      groupDropTarget,
      draggingGroup,
      startGroupDrag,
      openRename,
    ],
  );

  return (
    <EditModeContext.Provider value={value}>
      {children}
      {editor && (
        <ItemEditorModal
          mode={editor.mode}
          kind={editor.kind}
          group={editor.group}
          initial={editor.initial}
          onSave={saveEditor}
          onCancel={() => setEditor(null)}
        />
      )}
      {renaming && <RenameModal name={renaming.name} onSave={saveRename} onCancel={() => setRenaming(null)} />}
      {pendingDelete && (
        <ConfirmModal
          title={`Delete ${KIND_LABELS[pendingDelete.kind]}`}
          message={`Delete "${pendingDelete.name}" from ${pendingDelete.group}? A backup of the previous file is kept as ${FILES[pendingDelete.kind]}.bak.`}
          confirmLabel="Delete"
          onConfirm={runDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      {status && <StatusModal {...status} onClose={() => setStatus(null)} />}
      {busy && <BusyOverlay message={busy} />}
    </EditModeContext.Provider>
  );
}
