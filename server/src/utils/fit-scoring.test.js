import { describe, expect, it } from "vitest";
import {
  toGarmentCategory,
  isNumericBottomSize,
  filterSizeChartEntries,
  applyFitBias,
  recommendSize,
} from "./fit-scoring.js";

describe("toGarmentCategory", () => {
  it("maps aliases to canonical categories", () => {
    expect(toGarmentCategory("shirts")).toBe("TOP");
    expect(toGarmentCategory("JEANS")).toBe("BOTTOM");
    expect(toGarmentCategory("hoodies")).toBe("OUTERWEAR");
  });
});

describe("isNumericBottomSize", () => {
  it("accepts waist numbers and rejects letter sizes", () => {
    expect(isNumericBottomSize("30")).toBe(true);
    expect(isNumericBottomSize("32.5")).toBe(true);
    expect(isNumericBottomSize("M")).toBe(false);
  });
});

describe("filterSizeChartEntries", () => {
  it("keeps numeric waist rows for bottoms", () => {
    const entries = [
      { label: "S" },
      { label: "30" },
      { label: "32" },
    ];
    const filtered = filterSizeChartEntries(entries, "BOTTOM");
    expect(filtered.map((e) => e.label)).toEqual(["30", "32"]);
  });
});

describe("applyFitBias", () => {
  it("inflates measurements when brand runs small (negative bias)", () => {
    const adjusted = applyFitBias({ chest: 100, waist: 80, hip: 90, shoulder: 45 }, -0.15);
    expect(adjusted.chest).toBeGreaterThan(100);
  });
});

describe("recommendSize", () => {
  it("ranks closer chest fit higher for tops", () => {
    const user = { chest: 100, waist: 80, hip: 90, shoulder: 45 };
    const chart = [
      { label: "S", chestMin: 88, chestMax: 92, waistMin: 70, waistMax: 74, hipMin: 88, hipMax: 92, shoulderMin: 42, shoulderMax: 44 },
      { label: "M", chestMin: 96, chestMax: 100, waistMin: 78, waistMax: 82, hipMin: 94, hipMax: 98, shoulderMin: 44, shoulderMax: 46 },
      { label: "L", chestMin: 104, chestMax: 108, waistMin: 86, waistMax: 90, hipMin: 100, hipMax: 104, shoulderMin: 46, shoulderMax: 48 },
    ];
    const ranked = recommendSize(user, chart, "TOP");
    expect(ranked[0].sizeLabel).toBe("M");
  });
});
