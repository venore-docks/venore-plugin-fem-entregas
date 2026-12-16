import { describe, expect, it } from "vitest";
import { tallyAnswers } from "./tally";

describe("tallyAnswers", () => {
  it("soma notas e textos de todas as pesquisas, com a distribuição e o resultado de cada pesquisa", () => {
    const tally = tallyAnswers([
      { deliveryId: "a", surveyToken: "s1", surveyTitle: "Área 1", score: 9, comment: "bom" },
      { deliveryId: "a", surveyToken: "s1", surveyTitle: "Área 1", score: 10, comment: null },
      { deliveryId: "a", surveyToken: "s2", surveyTitle: "Área 2", score: null, comment: "  só texto  " },
      { deliveryId: "a", surveyToken: "s2", surveyTitle: "Área 2", score: 5, comment: "" },
      { deliveryId: "b", surveyToken: "s1", surveyTitle: "Área 1", score: null, comment: null },
    ]);
    const a = tally.get("a");
    expect(a).toEqual({
      average: 8,
      scores: 3,
      texts: 2,
      distribution: [0, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      comments: ["bom", "só texto"],
      bySurvey: [
        { token: "s1", title: "Área 1", average: 9.5, scores: 2, texts: 1 },
        { token: "s2", title: "Área 2", average: 5, scores: 1, texts: 1 },
      ],
    });
    // Sem nota e sem texto não conta.
    expect(tally.has("b")).toBe(false);
  });

  it("entrega só com textos fica sem média", () => {
    const tally = tallyAnswers([{ deliveryId: "a", surveyToken: "s1", surveyTitle: "Área 1", score: null, comment: "texto" }]);
    expect(tally.get("a")?.average).toBeNull();
    expect(tally.get("a")?.texts).toBe(1);
  });
});
