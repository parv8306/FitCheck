import { describe, expect, it } from "vitest";
import {
  filterSizeChartEntries,
  recommendSize,
  scoreSizeEntry,
} from "./fit-scoring.js";

const BC_BOTTOM = [
  { label: "26", waistMin: 66, waistMax: 70, hipMin: 86, hipMax: 90, sortOrder: 0 },
  { label: "28", waistMin: 70, waistMax: 74, hipMin: 90, hipMax: 94, sortOrder: 1 },
  { label: "30", waistMin: 74, waistMax: 78, hipMin: 94, hipMax: 98, sortOrder: 2 },
  { label: "32", waistMin: 78, waistMax: 82, hipMin: 98, hipMax: 102, sortOrder: 3 },
  { label: "34", waistMin: 82, waistMax: 86, hipMin: 102, hipMax: 106, sortOrder: 4 },
  { label: "36", waistMin: 86, waistMax: 92, hipMin: 106, hipMax: 112, sortOrder: 5 },
];

describe("men's bottom fit labels", () => {
  it("does not mark the next size up as tight when waist is loose but hip is tight", () => {
    const user = { chest: 98, waist: 76, hip: 106, shoulder: 44 };
    const entries = filterSizeChartEntries(BC_BOTTOM, "BOTTOM");
    const size32 = scoreSizeEntry(user, entries.find((e) => e.label === "32"), "BOTTOM");
    expect(size32.overallLabel).not.toBe("TIGHT");
    expect(size32.overallLabel).toBe("GOOD");
  });

  it("keeps larger sizes loose after a good recommended waist fit", () => {
    const user = { chest: 98, waist: 76, hip: 106, shoulder: 44 };
    const entries = filterSizeChartEntries(BC_BOTTOM, "BOTTOM");
    const ranked = recommendSize(user, entries, "BOTTOM");
    const rec = ranked[0];
    expect(rec.overallLabel).toBe("GOOD");

    const ordered = ["26", "28", "30", "32", "34", "36"].map((label) =>
      ranked.find((s) => s.sizeLabel === label)
    );
    const recIdx = ordered.findIndex((s) => s?.sizeLabel === rec.sizeLabel);
    const after = ordered.slice(recIdx + 1).filter(Boolean);
    expect(after.every((s) => s.overallLabel !== "TIGHT")).toBe(true);
  });
});
