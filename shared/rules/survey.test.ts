import { describe, expect, it } from "vitest";
import { cleanAnswers } from "./survey";

const ALLOWED = ["a", "b", "c"];

describe("cleanAnswers", () => {
  it("separa o que tem nota do que ficou sem nota", () => {
    const result = cleanAnswers([{ deliveryId: "a", score: 5, comment: "  ótimo  " }, { deliveryId: "b", score: null }, { deliveryId: "c", score: 2, comment: "" }], ALLOWED);
    expect(result).toEqual({
      success: true,
      data: { rated: [{ deliveryId: "a", score: 5, comment: "ótimo" }, { deliveryId: "c", score: 2, comment: null }], cleared: ["b"] },
    });
  });

  it("recusa entrega de fora da pesquisa e entrega repetida", () => {
    expect(cleanAnswers([{ deliveryId: "z", score: 3 }], ALLOWED).success).toBe(false);
    expect(cleanAnswers([{ deliveryId: "a", score: 3 }, { deliveryId: "a", score: 4 }], ALLOWED).success).toBe(false);
  });

  it("recusa nota fora de 1 a 5", () => {
    for (const score of [0, 6, 2.5, "4"]) expect(cleanAnswers([{ deliveryId: "a", score }], ALLOWED).success).toBe(false);
  });

  it("exige ao menos uma nota", () => {
    expect(cleanAnswers([{ deliveryId: "a", score: null }], ALLOWED).success).toBe(false);
    expect(cleanAnswers("x", ALLOWED).success).toBe(false);
  });
});
