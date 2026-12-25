import { Disclosure, Transition } from "@headlessui/react";
import classNames from "classnames";
import List from "components/bookmarks/list";
import GroupHeader from "components/edit-mode/group-header";
import ErrorBoundary from "components/errorboundry";
import ResolvedIcon from "components/resolvedicon";
import { useEffect, useRef } from "react";
import { MdKeyboardArrowDown } from "react-icons/md";
import { useEditMode } from "utils/contexts/edit-mode";

import { groupBasisMap } from "../../utils/layout/columns";

export default function BookmarksGroup({
  bookmarks,
  layout,
  disableCollapse,
  groupsInitiallyCollapsed,
  bookmarksStyle,
  maxGroupColumns,
  maxColumns,
}) {
  const panel = useRef();
  const { editMode, dropTarget, groupDragOver, groupDrop, groupDropTarget, draggingGroup } = useEditMode();
  const isDropTarget = editMode && dropTarget?.kind === "bookmarks" && dropTarget.group === bookmarks.name;
  const sectionDrop = editMode && groupDropTarget?.name === bookmarks.name ? groupDropTarget.position : null;
  const isDraggingSection = editMode && draggingGroup?.name === bookmarks.name;

  useEffect(() => {
    if (layout?.initiallyCollapsed ?? groupsInitiallyCollapsed) panel.current.style.height = `0`;
  }, [layout, groupsInitiallyCollapsed]);

  return (
    <div
      key={bookmarks.name}
      className={classNames(
        "bookmark-group flex-1 overflow-hidden",
        layout?.style === "row" && "basis-full",
        layout?.style !== "row" && maxColumns && classNames(groupBasisMap[maxColumns], "grow-0"),
        layout?.style !== "row" && !maxColumns && "basis-full md:basis-1/4 lg:basis-1/5 xl:basis-1/6",
        layout?.style !== "row" && !maxColumns && maxGroupColumns && parseInt(maxGroupColumns, 10) > 6
          ? `3xl:basis-1/${maxGroupColumns}`
          : "",
        layout?.header === false ? "px-1" : "p-1 pb-0",
        editMode && "edit-drop-zone",
        isDropTarget && "edit-drop-group",
        sectionDrop && `edit-section-drop-${sectionDrop}`,
        isDraggingSection && "edit-item-dragging",
      )}
      onDragOver={editMode ? (e) => groupDragOver(e, "bookmarks", bookmarks.name, false) : undefined}
      onDrop={editMode ? (e) => groupDrop(e, "bookmarks", bookmarks.name, false) : undefined}
    >
      <Disclosure defaultOpen={!(layout?.initiallyCollapsed ?? groupsInitiallyCollapsed)}>
        {({ open }) => (
          <>
            <GroupHeader kind="bookmarks" name={bookmarks.name} isSubgroup={false}>
              {layout?.header !== false && (
                <Disclosure.Button disabled={disableCollapse} className="flex w-full select-none items-center group">
                  {layout?.icon && (
                    <div className="shrink-0 mr-2 w-7 h-7 bookmark-group-icon">
                      <ResolvedIcon icon={layout.icon} />
                    </div>
                  )}
                  <h2 className="text-theme-800 dark:text-theme-300 text-xl font-medium bookmark-group-name">
                    {bookmarks.name}
                  </h2>
                  <MdKeyboardArrowDown
                    className={classNames(
                      disableCollapse ? "hidden" : "",
                      "transition-all opacity-0 group-hover:opacity-100 ml-auto text-theme-800 dark:text-theme-300 text-xl",
                      open ? "" : "rotate-180",
                    )}
                  />
                </Disclosure.Button>
              )}
            </GroupHeader>
            <Transition
              // Otherwise the transition group does display: none and cancels animation
              className="block!"
              unmount={false}
              beforeLeave={() => {
                panel.current.style.height = `${panel.current.scrollHeight}px`;
                setTimeout(() => {
                  panel.current.style.height = `0`;
                }, 1);
              }}
              beforeEnter={() => {
                panel.current.style.height = `0px`;
                setTimeout(() => {
                  panel.current.style.height = `${panel.current.scrollHeight}px`;
                }, 1);
              }}
            >
              <Disclosure.Panel className="transition-all overflow-hidden duration-300 ease-out" ref={panel} static>
                <ErrorBoundary>
                  <List
                    groupName={bookmarks.name}
                    bookmarks={bookmarks.bookmarks}
                    layout={layout}
                    bookmarksStyle={bookmarksStyle}
                  />
                </ErrorBoundary>
              </Disclosure.Panel>
            </Transition>
          </>
        )}
      </Disclosure>
    </div>
  );
}
