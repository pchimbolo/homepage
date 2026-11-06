export const columnMap = [
  "grid-cols-1 md:grid-cols-1 lg:grid-cols-1",
  "grid-cols-1 md:grid-cols-1 lg:grid-cols-1",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-2",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-5",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-6",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-7",
  "grid-cols-1 md:grid-cols-2 lg:grid-cols-8",
];

// Per-group widths used when a max column count is set (e.g. maxBookmarkGroupColumns).
// Kept as static strings so Tailwind can detect every class.
export const groupBasisMap = [
  "basis-full",
  "basis-full",
  "basis-full md:basis-1/2 lg:basis-1/2",
  "basis-full md:basis-1/2 lg:basis-1/3",
  "basis-full md:basis-1/2 lg:basis-1/4",
  "basis-full md:basis-1/2 lg:basis-1/5",
  "basis-full md:basis-1/2 lg:basis-1/6",
  "basis-full md:basis-1/2 lg:basis-1/7",
  "basis-full md:basis-1/2 lg:basis-1/8",
];

// Clamps a user-supplied column count to 1-8; returns undefined when unset or invalid.
export function parseColumns(value) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n) || n < 1) return undefined;
  return Math.min(n, 8);
}
