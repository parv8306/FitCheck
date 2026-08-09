import { describe, expect, it } from "vitest";
import {
  parseSearchTokens,
  buildProductSearchWhere,
  productMatchesSearch,
} from "./product-search.js";

describe("parseSearchTokens", () => {
  it("drops single-character tokens except lone query", () => {
    expect(parseSearchTokens("a")).toEqual(["a"]);
    expect(parseSearchTokens("a shirt")).toEqual(["shirt"]);
  });
});

describe("buildProductSearchWhere", () => {
  it("returns AND clauses per token", () => {
    const where = buildProductSearchWhere("linen shirt");
    expect(where).toHaveLength(2);
    expect(where[0].OR).toBeDefined();
  });
});

describe("productMatchesSearch", () => {
  const product = {
    name: "Relaxed Linen Shirt",
    slug: "relaxed-linen-shirt",
    fabric: "linen",
    brand: { name: "Bonkers" },
    category: { name: "Shirts", slug: "shirts" },
  };

  it("matches all tokens in haystack", () => {
    expect(productMatchesSearch(product, "linen shirt")).toBe(true);
    expect(productMatchesSearch(product, "denim")).toBe(false);
  });
});
