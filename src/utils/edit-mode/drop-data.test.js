import { describe, expect, it } from "vitest";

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
} from "./drop-data";

const from = (data) => (type) => data[type] ?? "";

describe("drop-data", () => {
  it("detects internal vs link drags", () => {
    expect(isInternalDrag([INTERNAL_TYPE])).toBe(true);
    expect(hasLinkData([INTERNAL_TYPE, "text/plain"])).toBe(false);
    expect(hasLinkData(["text/uri-list"])).toBe(true);
    expect(hasLinkData(["Files"])).toBe(false);
  });

  it("reads Firefox x-moz-url with title", () => {
    expect(extractLink(from({ "text/x-moz-url": "https://a.example/x\nPage A" }))).toEqual({
      url: "https://a.example/x",
      title: "Page A",
    });
  });

  it("reads Chrome uri-list and takes the title from the html anchor", () => {
    expect(
      extractLink(
        from({
          "text/uri-list": "# comment\nhttps://b.example/",
          "text/html": '<a href="https://b.example/">B &amp; Co</a>',
        }),
      ),
    ).toEqual({ url: "https://b.example/", title: "B & Co" });
  });

  it("accepts a bare URL in text/plain and ignores non-http", () => {
    expect(extractLink(from({ "text/plain": " https://c.example/ " }))).toEqual({
      url: "https://c.example/",
      title: null,
    });
    expect(extractLink(from({ "text/plain": "hello world" }))).toBeNull();
    expect(extractLink(from({ "text/uri-list": "javascript:alert(1)" }))).toBeNull();
  });

  it("drops a title that is just the URL", () => {
    expect(extractLink(from({ "text/x-moz-url": "https://d.example/\nhttps://d.example/" })).title).toBeNull();
  });

  it("orders sections like the page and moves them", () => {
    const services = [{ name: "S1" }, { name: "S2" }];
    const bookmarks = [{ name: "B1" }, { name: "S1" }];
    const order = currentSectionOrder(services, bookmarks, { B1: {}, Missing: {} });
    expect(order).toEqual([
      { kind: "bookmarks", name: "B1" },
      { kind: "services", name: "S1" },
      { kind: "services", name: "S2" },
    ]);
    expect(moveSection(order, "S2", "B1", "before").map((o) => o.name)).toEqual(["S2", "B1", "S1"]);
    expect(moveSection(order, "B1", "S2", "after").map((o) => o.name)).toEqual(["S1", "S2", "B1"]);
    expect(moveSection(order, "S1", "B1", "after")).toBeNull();
    expect(moveSection(order, "S1", "S1", "before")).toBeNull();
    expect(isGroupDrag([GROUP_TYPE])).toBe(true);
    expect(hasLinkData([GROUP_TYPE, "text/plain"])).toBe(false);
  });

  it("labels by hostname", () => {
    expect(hostnameLabel("https://www.github.com/x")).toBe("github.com");
  });
});
