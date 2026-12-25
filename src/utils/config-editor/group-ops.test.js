import { describe, expect, it } from "vitest";

import { layoutAsObject, renameGroup, reorderGroups } from "./group-ops";
import { TO_STRING_OPTIONS, parseConfig } from "./item-ops";

const SERVICES = `---
- Svc A:
    - One:
        href: https://one.example
- Svc B:
    - Two:
        href: https://two.example
    - Sub:
        - Three:
            href: https://three.example
`;

const BOOKMARKS = `---
- Bm A:
    - Site:
        - href: https://site.example
`;

const SETTINGS = `---
# my settings
headerStyle: clean
`;

const docs = (settings = SETTINGS) => ({
  servicesDoc: parseConfig(SERVICES),
  bookmarksDoc: parseConfig(BOOKMARKS),
  settingsDoc: parseConfig(settings),
});
const out = (doc) => doc.toString(TO_STRING_OPTIONS);
const top = (doc) =>
  parseConfig(out(doc))
    .toJS()
    .map((e) => Object.keys(e)[0]);

describe("reorderGroups", () => {
  it("creates a layout mixing services and bookmarks and re-sorts the files", () => {
    const d = docs();
    reorderGroups(d, [
      { kind: "services", name: "Svc B" },
      { kind: "bookmarks", name: "Bm A" },
      { kind: "services", name: "Svc A" },
    ]);
    expect(Object.keys(layoutAsObject(d.settingsDoc))).toEqual(["Svc B", "Bm A", "Svc A"]);
    expect(out(d.settingsDoc)).toContain("# my settings");
    expect(out(d.settingsDoc)).toContain("headerStyle: clean");
    expect(top(d.servicesDoc)).toEqual(["Svc B", "Svc A"]);
  });

  it("keeps existing per-section options and extra layout entries", () => {
    const d = docs(`layout:
  Svc A:
    style: row
    columns: 3
  Old Group:
    icon: x.png
`);
    reorderGroups(d, [
      { kind: "bookmarks", name: "Bm A" },
      { kind: "services", name: "Svc A" },
      { kind: "services", name: "Svc B" },
    ]);
    expect(layoutAsObject(d.settingsDoc)).toEqual({
      "Bm A": {},
      "Svc A": { style: "row", columns: 3 },
      "Svc B": {},
      "Old Group": { icon: "x.png" },
    });
  });

  it("supports the list form of layout", () => {
    const d = docs(`layout:
  - Svc A:
      style: row
  - Bm A: {}
`);
    reorderGroups(d, [
      { kind: "bookmarks", name: "Bm A" },
      { kind: "services", name: "Svc B" },
      { kind: "services", name: "Svc A" },
    ]);
    expect(Object.keys(layoutAsObject(d.settingsDoc))).toEqual(["Bm A", "Svc B", "Svc A"]);
    expect(layoutAsObject(d.settingsDoc)["Svc A"]).toEqual({ style: "row" });
  });

  it("rejects duplicate names", () => {
    expect(() =>
      reorderGroups(docs(), [
        { kind: "services", name: "X" },
        { kind: "bookmarks", name: "X" },
      ]),
    ).toThrow(/share a name/);
  });
});

describe("renameGroup", () => {
  it("renames a services section and its layout key", () => {
    const d = docs(`layout:
  Svc A:
    style: row
`);
    renameGroup(d, { kind: "services", name: "Svc A", newName: " Renamed " });
    expect(top(d.servicesDoc)).toEqual(["Renamed", "Svc B"]);
    expect(layoutAsObject(d.settingsDoc)).toEqual({ Renamed: { style: "row" } });
  });

  it("renames a subgroup and a bookmark section", () => {
    const d = docs();
    renameGroup(d, { kind: "services", name: "Sub", newName: "Sub 2" });
    renameGroup(d, { kind: "bookmarks", name: "Bm A", newName: "Links" });
    expect(out(d.servicesDoc)).toContain("- Sub 2:");
    expect(top(d.bookmarksDoc)).toEqual(["Links"]);
  });

  it("refuses names already used by any section", () => {
    expect(() => renameGroup(docs(), { kind: "services", name: "Svc A", newName: "Bm A" })).toThrow(/already exists/);
    expect(() => renameGroup(docs(), { kind: "bookmarks", name: "Bm A", newName: "Sub" })).toThrow(/already exists/);
  });

  it("explains when the section is not in the file", () => {
    expect(() => renameGroup(docs(), { kind: "services", name: "Docker Only", newName: "X" })).toThrow(/Docker/);
  });
});
