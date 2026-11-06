import { describe, expect, it } from "vitest";

import { columnMap, groupBasisMap, parseColumns } from "./columns";

describe("utils/layout/columns", () => {
  it("maps column counts to responsive grid classes", () => {
    expect(columnMap).toHaveLength(9);
    expect(columnMap[1]).toContain("grid-cols-1");
    expect(columnMap[2]).toContain("md:grid-cols-2");
    expect(columnMap[8]).toContain("lg:grid-cols-8");
  });

  it("maps group column counts to basis classes", () => {
    expect(groupBasisMap).toHaveLength(9);
    expect(groupBasisMap[3]).toContain("lg:basis-1/3");
    expect(groupBasisMap[8]).toContain("lg:basis-1/8");
  });

  it("parses and clamps column counts", () => {
    expect(parseColumns(undefined)).toBeUndefined();
    expect(parseColumns("")).toBeUndefined();
    expect(parseColumns(0)).toBeUndefined();
    expect(parseColumns("abc")).toBeUndefined();
    expect(parseColumns("4")).toBe(4);
    expect(parseColumns(12)).toBe(8);
  });
});
