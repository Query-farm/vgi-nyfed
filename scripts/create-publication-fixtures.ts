/** Rebuild synthetic publication fixtures. No downloaded research records are committed. */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { hash } from "../src/data/source.ts";

const root = join(import.meta.dir, "../test/fixtures");
await mkdir(root, { recursive: true });
const landing = "https://www.newyorkfed.org/microeconomics/databank";
const url = "https://www.newyorkfed.org/medialibrary/interactives/sce/sce/downloads/data/frbny-sce-data.xlsx";
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  workbook,
  XLSX.utils.aoa_to_sheet([
    ["id", "value", "weight", "missing"],
    ...Array.from({ length: 5000 }, (_, i) => [
      String(i).padStart(6, "0"),
      i === 0 ? "9007199254740993" : i,
      1.25,
      i % 2 ? null : "#N/A",
    ]),
  ]),
  "Inflation expectations",
);
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([]), "Empty");
for (const [source, bytes] of [
  [landing, new TextEncoder().encode(`<html><a href="${url}">Synthetic publication fixture</a></html>`)],
  [url, new Uint8Array(XLSX.write(workbook, { type: "array", bookType: "xlsx", compression: true }))],
] as const) {
  await Bun.write(join(root, `${hash(source)}.bin`), bytes);
  await Bun.write(
    join(root, `${hash(source)}.json`),
    `${JSON.stringify({ url: source, retrievedAt: "2026-12-04T12:00:00.000Z", kind: "synthetic" }, null, 2)}\n`,
  );
}
