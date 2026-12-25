// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import useScrollLock from "./scroll-lock";

describe("useScrollLock", () => {
  it("stays locked until the last overlapping lock releases (out of order)", () => {
    const wrapper = document.createElement("div");
    wrapper.id = "inner_wrapper";
    document.body.appendChild(wrapper);
    const locked = () => wrapper.classList.contains("edit-scroll-locked");

    const editor = renderHook(() => useScrollLock(true));
    const busy = renderHook(() => useScrollLock(true));
    editor.unmount(); // editor closes while "Saving..." is still up
    expect(locked()).toBe(true);
    const status = renderHook(() => useScrollLock(true));
    busy.unmount();
    expect(locked()).toBe(true);
    status.unmount();
    expect(locked()).toBe(false);
    expect(document.body.classList.contains("edit-scroll-locked")).toBe(false);
  });
});
