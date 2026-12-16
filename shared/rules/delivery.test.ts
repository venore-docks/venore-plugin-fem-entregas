import { describe, expect, it } from "vitest";
import type { DeliveryView } from "../../contracts/types";
import { cleanDelivery, matchesFilter, parseImport, qualityFrom, qualityWord, summarize, timingOf, timingText } from "./delivery";

const TODAY = "2026-12-16";

function view(patch: Partial<DeliveryView>): DeliveryView {
  const base = { id: "x", groupName: "G", title: "T", inContract: true, contractRef: null, status: "unconfirmed" as const, dueDate: null, deliveredOn: null, notes: null, quality: null };
  const merged = { ...base, ...patch };
  return { ...merged, timing: patch.timing ?? timingOf(merged, TODAY) };
}

describe("timingOf", () => {
  it("conta os dias de atraso de quem ainda não entregou", () => {
    expect(timingOf({ status: "in_progress", dueDate: "2026-04-22", deliveredOn: null }, TODAY)).toEqual({ kind: "overdue", days: 238 });
    expect(timingOf({ status: "unconfirmed", dueDate: "2026-12-15", deliveredOn: null }, TODAY)).toEqual({ kind: "overdue", days: 1 });
  });

  it("no dia do prazo ainda não é atraso", () => {
    expect(timingOf({ status: "not_delivered", dueDate: TODAY, deliveredOn: null }, TODAY)).toEqual({ kind: "on_time", daysLeft: 0 });
  });

  it("entregue: compara o dia da entrega com o prazo, não com hoje", () => {
    expect(timingOf({ status: "delivered", dueDate: "2026-04-22", deliveredOn: "2026-04-22" }, TODAY)).toEqual({ kind: "delivered_on_time" });
    expect(timingOf({ status: "delivered", dueDate: "2026-04-22", deliveredOn: "2026-05-02" }, TODAY)).toEqual({ kind: "delivered_late", days: 10 });
  });

  it("entregue sem prazo ou sem dia da entrega: nada a dizer", () => {
    expect(timingOf({ status: "delivered", dueDate: "2026-04-22", deliveredOn: null }, TODAY)).toEqual({ kind: "none" });
    expect(timingOf({ status: "delivered", dueDate: null, deliveredOn: "2026-05-02" }, TODAY)).toEqual({ kind: "none" });
  });

  it("sem prazo e não se aplica", () => {
    expect(timingOf({ status: "in_progress", dueDate: null, deliveredOn: null }, TODAY)).toEqual({ kind: "no_deadline" });
    expect(timingOf({ status: "not_applicable", dueDate: "2026-01-01", deliveredOn: null }, TODAY)).toEqual({ kind: "none" });
  });
});

describe("timingText", () => {
  it("escreve singular e plural", () => {
    expect(timingText({ kind: "overdue", days: 1 })).toBe("Atrasada há 1 dia");
    expect(timingText({ kind: "delivered_late", days: 10 })).toBe("Entregue com 10 dias de atraso");
    expect(timingText({ kind: "on_time", daysLeft: 0 })).toBe("Vence hoje");
    expect(timingText({ kind: "none" })).toBeNull();
  });
});

describe("qualidade", () => {
  it("média com uma casa", () => {
    expect(qualityFrom([])).toBeNull();
    expect(qualityFrom([5, 4, 4])).toEqual({ average: 4.3, responses: 3 });
  });

  it("palavra da nota", () => {
    expect(qualityWord(4)).toBe("Boa");
    expect(qualityWord(3.9)).toBe("Regular");
    expect(qualityWord(2.9)).toBe("Ruim");
  });
});

describe("summarize", () => {
  it("conta por situação e deixa de fora o que não se aplica", () => {
    const summary = summarize([
      view({ status: "delivered", dueDate: "2026-04-22", deliveredOn: "2026-04-01", quality: { average: 4, responses: 2 } }),
      view({ status: "delivered", dueDate: "2026-04-22", deliveredOn: "2026-06-01", quality: { average: 2, responses: 1 } }),
      view({ status: "delivered" }),
      view({ status: "in_progress", dueDate: "2026-04-22" }),
      view({ status: "unconfirmed", inContract: false }),
      view({ status: "not_applicable", dueDate: "2026-04-22" }),
    ]);
    expect(summary).toEqual({ total: 6, applicable: 5, delivered: 3, inProgress: 1, pending: 1, overdue: 1, deliveredLate: 1, inContract: 4, rated: 2, average: 3 });
  });
});

describe("matchesFilter", () => {
  it("separa pendentes, atrasadas e sem avaliação", () => {
    const late = view({ status: "in_progress", dueDate: "2026-04-22" });
    const unrated = view({ status: "delivered" });
    expect(matchesFilter(late, "overdue")).toBe(true);
    expect(matchesFilter(late, "pending")).toBe(false);
    expect(matchesFilter(view({ status: "not_delivered" }), "pending")).toBe(true);
    expect(matchesFilter(unrated, "unrated")).toBe(true);
    expect(matchesFilter(view({ status: "delivered", quality: { average: 5, responses: 1 } }), "unrated")).toBe(false);
  });
});

describe("cleanDelivery", () => {
  it("exige nome e situação válida", () => {
    expect(cleanDelivery({ title: " ", status: "delivered" }).success).toBe(false);
    expect(cleanDelivery({ title: "X", status: "pronto" }).success).toBe(false);
  });

  it("recusa data que não existe", () => {
    expect(cleanDelivery({ title: "X", status: "in_progress", dueDate: "2026-02-30" }).success).toBe(false);
  });

  it("dia da entrega só fica em entrega feita; referência só em item de contrato", () => {
    const result = cleanDelivery({ title: "  Boletos  ", groupName: "", status: "in_progress", deliveredOn: "2026-03-01", inContract: false, contractRef: "cl. 1.3" });
    expect(result).toEqual({
      success: true,
      data: { title: "Boletos", groupName: "Outros", inContract: false, contractRef: null, status: "in_progress", dueDate: null, deliveredOn: null, notes: null },
    });
  });
});

describe("parseImport", () => {
  it("aceita os nomes em português e os rótulos de situação", () => {
    const result = parseImport(JSON.stringify([{ grupo: "Financeiro", nome: "Boletos", situacao: "Entregue", modulo: "Financeiro", prazo: "2026-04-22", entregueEm: "2026-03-10", obs: "ok" }, { nome: "PIX", status: "andamento", contrato: false }]));
    expect(result.success && result.data).toEqual([
      { groupName: "Financeiro", title: "Boletos", inContract: true, contractRef: "Financeiro", status: "delivered", dueDate: "2026-04-22", deliveredOn: "2026-03-10", notes: "ok" },
      { groupName: "Outros", title: "PIX", inContract: false, contractRef: null, status: "in_progress", dueDate: null, deliveredOn: null, notes: null },
    ]);
  });

  it("situação desconhecida vira a confirmar", () => {
    const result = parseImport(JSON.stringify([{ nome: "X", situacao: "sei lá" }]));
    expect(result.success && result.data[0].status).toBe("unconfirmed");
  });

  it("diz qual item está errado e não importa nada", () => {
    const result = parseImport(JSON.stringify([{ nome: "X" }, { grupo: "sem nome" }]));
    expect(result.success).toBe(false);
    expect(!result.success && result.error.message).toContain("Item 2");
  });

  it("recusa o que não é lista", () => {
    expect(parseImport("{}").success).toBe(false);
    expect(parseImport("[]").success).toBe(false);
    expect(parseImport("nada").success).toBe(false);
  });
});
