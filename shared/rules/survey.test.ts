import { describe, expect, it } from "vitest";
import { canJoinSurvey, cleanAnswers, planOwnSurvey, scoreLabel } from "./survey";

const ALLOWED = ["a", "b", "c", "d"];

describe("cleanAnswers", () => {
  it("grava nota, texto ou os dois; tira o que ficou vazio", () => {
    const result = cleanAnswers(
      [
        { deliveryId: "a", score: 10, comment: "  ótimo  " },
        { deliveryId: "b", score: null, comment: "   " },
        { deliveryId: "c", score: 2, comment: "" },
        { deliveryId: "d", score: null, comment: "Não uso, mas a equipe reclama." },
      ],
      ALLOWED,
    );
    expect(result).toEqual({
      success: true,
      data: {
        saved: [
          { deliveryId: "a", score: 10, comment: "ótimo" },
          { deliveryId: "c", score: 2, comment: null },
          { deliveryId: "d", score: null, comment: "Não uso, mas a equipe reclama." },
        ],
        cleared: ["b"],
      },
    });
  });

  it("o texto livre não tem limite de tamanho", () => {
    const long = "palavra ".repeat(20_000).trim();
    const result = cleanAnswers([{ deliveryId: "a", score: null, comment: long }], ALLOWED);
    expect(result.success && result.data.saved[0].comment).toBe(long);
  });

  it("recusa entrega de fora da pesquisa e entrega repetida", () => {
    expect(cleanAnswers([{ deliveryId: "z", score: 3 }], ALLOWED).success).toBe(false);
    expect(cleanAnswers([{ deliveryId: "a", score: 3 }, { deliveryId: "a", score: 4 }], ALLOWED).success).toBe(false);
  });

  it("aceita de 1 a 10 e recusa o resto", () => {
    expect(cleanAnswers([{ deliveryId: "a", score: 1 }], ALLOWED).success).toBe(true);
    expect(cleanAnswers([{ deliveryId: "a", score: 10 }], ALLOWED).success).toBe(true);
    for (const score of [0, 11, 2.5, "4"]) expect(cleanAnswers([{ deliveryId: "a", score }], ALLOWED).success).toBe(false);
  });

  it("exige ao menos uma nota ou um texto", () => {
    expect(cleanAnswers([{ deliveryId: "a", score: null, comment: "" }], ALLOWED).success).toBe(false);
    expect(cleanAnswers("x", ALLOWED).success).toBe(false);
  });
});

describe("canJoinSurvey", () => {
  it("aceita qualquer entrega no escopo, entregue ou não; só 'Não se aplica' fica de fora", () => {
    for (const status of ["delivered", "in_progress", "not_started", "not_reported"]) expect(canJoinSurvey(status)).toBe(true);
    expect(canJoinSurvey("not_applicable")).toBe(false);
  });
});

describe("scoreLabel", () => {
  it("dá nome às faixas da escala de 10", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(scoreLabel)).toEqual(["Péssima", "Péssima", "Ruim", "Ruim", "Regular", "Regular", "Boa", "Boa", "Ótima", "Ótima"]);
  });
});

describe("planOwnSurvey", () => {
  const confirm = { was: false, now: true };
  const undo = { was: true, now: false };
  const same = { was: true, now: true };

  it("nasce quando a entrega está confirmada e ainda não tem pesquisa; sem confirmação, nada", () => {
    expect(planOwnSurvey(null, confirm, "T")).toEqual({ kind: "create" });
    expect(planOwnSurvey(null, same, "T")).toEqual({ kind: "create" });
    expect(planOwnSurvey(null, { was: false, now: false }, "T")).toEqual({ kind: "none" });
  });

  it("fecha quando a confirmação é desfeita e reabre quando volta", () => {
    expect(planOwnSurvey({ open: true, title: "T" }, undo, "T")).toEqual({ kind: "update", open: false });
    expect(planOwnSurvey({ open: false, title: "T" }, confirm, "T")).toEqual({ kind: "update", open: true });
  });

  it("encerrada à mão continua encerrada se a confirmação não mudou", () => {
    expect(planOwnSurvey({ open: false, title: "T" }, same, "T")).toEqual({ kind: "none" });
  });

  it("acompanha o nome da entrega", () => {
    expect(planOwnSurvey({ open: true, title: "Antigo" }, same, "Novo")).toEqual({ kind: "update", title: "Novo" });
  });
});
