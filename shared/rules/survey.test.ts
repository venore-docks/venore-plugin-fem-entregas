import { describe, expect, it } from "vitest";
import { canJoinSurvey, cleanAnswer, cleanAnswers, cleanTicketNumbers, emptyAnswer, hasResourceProblem, planOwnSurvey, scoreLabel, visibleQuestions, withinDeadline } from "./survey";

const ALLOWED = ["a", "b", "c", "d"];

describe("visibleQuestions", () => {
  const base = { skipped: false, available: null, fits: null, usage: null, reasons: [], ticketOpened: null } as const;

  it("só a pergunta 1 até ela ser respondida; nada quando a pessoa não conhece o recurso", () => {
    expect(Object.values(visibleQuestions(base)).some(Boolean)).toBe(false);
    expect(Object.values(visibleQuestions({ ...base, skipped: true, available: "yes" })).some(Boolean)).toBe(false);
  });

  it("disponível e usado: atende, uso, nota e comentário", () => {
    expect(visibleQuestions({ ...base, available: "yes", fits: "yes", usage: "yes" })).toEqual({ fits: true, usage: true, reasons: false, score: true, alternatives: false, ticket: false, ticketNumbers: false, comment: true });
  });

  it("não disponível: vai direto a como faz sem, ao protocolo e ao comentário", () => {
    expect(visibleQuestions({ ...base, available: "no" })).toEqual({ fits: false, usage: false, reasons: false, score: false, alternatives: true, ticket: true, ticketNumbers: false, comment: true });
  });

  it("protocolo só com problema no recurso; motivo da implantação não pede protocolo", () => {
    const notUsing = { ...base, available: "yes", fits: "yes", usage: "no" } as const;
    expect(visibleQuestions({ ...notUsing, reasons: ["no_training"] }).ticket).toBe(false);
    expect(visibleQuestions({ ...notUsing, reasons: ["no_training", "slow"] }).ticket).toBe(true);
    expect(visibleQuestions({ ...base, available: "yes", fits: "partial", usage: "yes" }).ticket).toBe(true);
    expect(visibleQuestions({ ...base, available: "yes", fits: "partial", usage: "yes", ticketOpened: "yes" }).ticketNumbers).toBe(true);
    expect(hasResourceProblem({ ...base, available: "unsure" })).toBe(false);
  });
});

describe("cleanAnswer", () => {
  it("guarda só o que o fluxo mostrou para as respostas dadas", () => {
    const result = cleanAnswer({
      available: "yes",
      fits: "yes",
      usage: "yes",
      reasons: ["slow"],
      alternatives: ["sheet"],
      ticketOpened: "yes",
      ticketNumbers: ["1"],
      score: 8,
      comment: "  bom  ",
    });
    expect(result).toEqual({ success: true, data: { ...emptyAnswer(), available: "yes", fits: "yes", usage: "yes", score: 8, comment: "bom" } });
  });

  it("não conhece: só isso fica", () => {
    expect(cleanAnswer({ skipped: true, available: "no", comment: "x" })).toEqual({ success: true, data: { ...emptyAnswer(), skipped: true } });
  });

  it("sem a pergunta 1 não há resposta (a anterior sai)", () => {
    expect(cleanAnswer({ comment: "só texto" })).toEqual({ success: true, data: null });
  });

  it("limpa os números do protocolo e ignora código desconhecido", () => {
    const result = cleanAnswer({ available: "no", alternatives: ["sheet", "x"], ticketOpened: "yes", ticketNumbers: ["#220 636", "220636", 220397, ""] });
    expect(result.success && result.data).toMatchObject({ alternatives: ["sheet"], ticketNumbers: ["220636", "220397"] });
    expect(cleanTicketNumbers(Array.from({ length: 15 }, (_, index) => String(index + 1)))).toHaveLength(10);
  });

  it("recusa nota fora da escala, mesmo quando não ia ser gravada", () => {
    for (const score of [0, 11, 2.5, "4"]) expect(cleanAnswer({ available: "yes", usage: "yes", score }).success).toBe(false);
  });
});

describe("cleanAnswers", () => {
  it("separa o que grava do que tira, e recusa recurso de fora ou repetido", () => {
    const result = cleanAnswers([{ deliveryId: "a", available: "unsure" }, { deliveryId: "b" }], ALLOWED);
    expect(result.success && result.data.saved.map((entry) => entry.deliveryId)).toEqual(["a"]);
    expect(result.success && result.data.cleared).toEqual(["b"]);
    expect(cleanAnswers([{ deliveryId: "z", available: "yes" }], ALLOWED).success).toBe(false);
    expect(cleanAnswers([{ deliveryId: "a", available: "yes" }, { deliveryId: "a", available: "no" }], ALLOWED).success).toBe(false);
    expect(cleanAnswers("x", ALLOWED).success).toBe(false);
  });

  it("o texto livre não tem limite de tamanho", () => {
    const long = "palavra ".repeat(20_000).trim();
    const result = cleanAnswers([{ deliveryId: "a", available: "yes", comment: long }], ALLOWED);
    expect(result.success && result.data.saved[0].answer.comment).toBe(long);
  });
});

describe("withinDeadline", () => {
  it("vale até o fim do dia do prazo; sem prazo, sempre", () => {
    expect(withinDeadline(null, "2027-01-20")).toBe(true);
    expect(withinDeadline("2027-01-15", "2027-01-15")).toBe(true);
    expect(withinDeadline("2027-01-15", "2027-01-16")).toBe(false);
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
