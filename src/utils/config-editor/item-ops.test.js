import { describe, expect, it } from "vitest";

import { TO_STRING_OPTIONS, addItem, deleteItem, getItem, moveItem, parseConfig, updateItem } from "./item-ops";

describe("item-ops delete", () => {
  it("removes a service (including from a subgroup) and a bookmark", () => {
    const doc = parseConfig(SERVICES);
    deleteItem(doc, "services.yaml", { group: "Group A", name: "Two" });
    deleteItem(doc, "services.yaml", { group: "Nested", name: "Three" });
    const parsed = parseConfig(out(doc)).toJS();
    expect(parsed[0]["Group A"].map((e) => Object.keys(e)[0])).toEqual(["One", "Nested"]);
    expect(parsed[0]["Group A"][1].Nested).toEqual([]);
    expect(out(doc)).toContain("# keep me");

    const bm = parseConfig(BOOKMARKS);
    deleteItem(bm, "bookmarks.yaml", { group: "Web", name: "Site" });
    expect(parseConfig(out(bm)).toJS()[0].Web).toEqual([]);
  });

  it("404s on an unknown item", () => {
    const doc = parseConfig(SERVICES);
    expect(() => deleteItem(doc, "services.yaml", { group: "Group A", name: "Nope" })).toThrow(/not found/);
  });
});

const SERVICES = `---
# top comment
- Group A:
    - One:
        href: https://one.example
        icon: one.png # keep me
    - Two:
        href: https://two.example
        widget:
          type: proxmox
          password: secret
    - Nested:
        - Three:
            href: https://three.example
- Group B:
    - Four:
        href: https://four.example
- Empty:
`;

const BOOKMARKS = `---
- Web:
    - Site:
        - href: https://site.example
          target: _self
- Tools:
    - Tool:
        - href: https://tool.example
`;

const out = (doc) => doc.toString(TO_STRING_OPTIONS);

describe("item-ops services", () => {
  it("reads an item including nested widget", () => {
    const doc = parseConfig(SERVICES);
    expect(getItem(doc, "services.yaml", "Group A", "Two")).toEqual({
      href: "https://two.example",
      widget: { type: "proxmox", password: "secret" },
    });
  });

  it("finds items in nested subgroups", () => {
    const doc = parseConfig(SERVICES);
    expect(getItem(doc, "services.yaml", "Nested", "Three").href).toBe("https://three.example");
  });

  it("moves an item to another group before a named item, keeping comments", () => {
    const doc = parseConfig(SERVICES);
    moveItem(doc, "services.yaml", { fromGroup: "Group A", name: "One", toGroup: "Group B", beforeName: "Four" });
    const parsed = parseConfig(out(doc)).toJS();
    expect(Object.keys(parsed[1]["Group B"][0])).toEqual(["One"]);
    expect(parsed[0]["Group A"].map((e) => Object.keys(e)[0])).toEqual(["Two", "Nested"]);
    expect(out(doc)).toContain("# keep me");
    expect(out(doc)).toContain("# top comment");
  });

  it("moves into an empty group and into a nested subgroup", () => {
    const doc = parseConfig(SERVICES);
    moveItem(doc, "services.yaml", { fromGroup: "Group B", name: "Four", toGroup: "Empty" });
    moveItem(doc, "services.yaml", { fromGroup: "Group A", name: "One", toGroup: "Nested" });
    const parsed = parseConfig(out(doc)).toJS();
    expect(parsed[2].Empty[0].Four.href).toBe("https://four.example");
    expect(parsed[0]["Group A"][1].Nested.map((e) => Object.keys(e)[0])).toEqual(["Three", "One"]);
  });

  it("reorders within the same group", () => {
    const doc = parseConfig(SERVICES);
    moveItem(doc, "services.yaml", { fromGroup: "Group A", name: "Two", toGroup: "Group A", beforeName: "One" });
    const parsed = parseConfig(out(doc)).toJS();
    expect(parsed[0]["Group A"].map((e) => Object.keys(e)[0])).toEqual(["Two", "One", "Nested"]);
  });

  it("creates a missing target group", () => {
    const doc = parseConfig(SERVICES);
    moveItem(doc, "services.yaml", { fromGroup: "Group B", name: "Four", toGroup: "Brand New" });
    const parsed = parseConfig(out(doc)).toJS();
    expect(parsed[3]["Brand New"][0].Four.href).toBe("https://four.example");
  });

  it("rejects a duplicate name in the target group", () => {
    const doc = parseConfig(SERVICES);
    addItem(doc, "services.yaml", { group: "Group B", name: "One", data: { href: "https://x" } });
    expect(() => moveItem(doc, "services.yaml", { fromGroup: "Group A", name: "One", toGroup: "Group B" })).toThrow(
      /already has/,
    );
  });

  it("adds an item and drops empty fields", () => {
    const doc = parseConfig(SERVICES);
    addItem(doc, "services.yaml", {
      group: "Group B",
      name: " New ",
      data: { href: "https://new.example", description: "", icon: "https://new.example/icon.png" },
    });
    expect(getItem(parseConfig(out(doc)), "services.yaml", "Group B", "New")).toEqual({
      href: "https://new.example",
      icon: "https://new.example/icon.png",
    });
  });

  it("requires a URL when adding", () => {
    const doc = parseConfig(SERVICES);
    expect(() => addItem(doc, "services.yaml", { group: "Group B", name: "X", data: {} })).toThrow(/URL/);
  });

  it("updates in place, renames, removes cleared keys and keeps untouched comments", () => {
    const doc = parseConfig(SERVICES);
    updateItem(doc, "services.yaml", {
      group: "Group A",
      name: "One",
      newName: "Uno",
      data: { href: "https://uno.example", icon: "one.png" },
    });
    const text = out(doc);
    expect(text).toContain("# keep me");
    expect(getItem(parseConfig(text), "services.yaml", "Group A", "Uno")).toEqual({
      href: "https://uno.example",
      icon: "one.png",
    });

    updateItem(doc, "services.yaml", { group: "Group A", name: "Uno", data: { href: "https://uno.example" } });
    expect(getItem(doc, "services.yaml", "Group A", "Uno")).toEqual({ href: "https://uno.example" });
  });

  it("404s on an unknown item", () => {
    const doc = parseConfig(SERVICES);
    expect(() => getItem(doc, "services.yaml", "Group A", "Nope")).toThrow(/not found/);
  });
});

describe("item-ops bookmarks", () => {
  it("reads, moves, adds and updates bookmarks in their list-wrapped shape", () => {
    const doc = parseConfig(BOOKMARKS);
    expect(getItem(doc, "bookmarks.yaml", "Web", "Site")).toEqual({ href: "https://site.example", target: "_self" });

    moveItem(doc, "bookmarks.yaml", { fromGroup: "Web", name: "Site", toGroup: "Tools", beforeName: "Tool" });
    addItem(doc, "bookmarks.yaml", { group: "Web", name: "Added", data: { href: "https://added.example" } });
    updateItem(doc, "bookmarks.yaml", { group: "Tools", name: "Tool", data: { href: "https://tool2.example" } });

    const parsed = parseConfig(out(doc)).toJS();
    expect(parsed[0].Web).toEqual([{ Added: [{ href: "https://added.example" }] }]);
    expect(parsed[1].Tools).toEqual([
      { Site: [{ href: "https://site.example", target: "_self" }] },
      { Tool: [{ href: "https://tool2.example" }] },
    ]);
  });
});
