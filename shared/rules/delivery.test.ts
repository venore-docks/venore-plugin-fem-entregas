import { describe, expect, it } from "vitest";
import type { DeliveryView } from "../../contracts/types";
import { cleanDelivery, isDivergent, matchDescriptions, parseDescriptions, isToValidate, matchesFilter, matchesScope, parseImport, parseScope, scopeParam, qualityFrom, qualityWord, summarize, timingOf, timingText } from "./delivery";

const TODAY = "2026-12-16";

function view(patch: Partial<DeliveryView>): DeliveryView {
  const base = {
    id: "x",
    groupName: "G",
    title: "T",
    inContract: true,
    contractRef: null,
    status: "not_reported" as const,
    deliveredOn: null,
    check: "unvalidated" as const,
    checkedOn: null,
    checkedBy: null,
    checkNote: null,
    dueDate: null,
    notes: null,
    tickets: [],
    quality: null,
    tally: null,
    ownSurvey: null,
  };
  const merged = { ...base, ...patch };
  return { ...merged, timing: patch.timing ?? timingOf(merged, TODAY), divergent: isDivergent(merged) };
}

describe("timingOf", () => {
  const open = { status: "delivered" as const, check: "unvalidated" as const, deliveredOn: "2026-03-01", checkedOn: null };

  it("o atraso só para quando a instituição confirma, não quando o fornecedor diz que entregou", () => {
    expect(timingOf({ ...open, dueDate: "2026-04-22" }, TODAY)).toEqual({ kind: "overdue", days: 238 });
    expect(timingOf({ ...open, check: "waiting", dueDate: "2026-12-15" }, TODAY)).toEqual({ kind: "overdue", days: 1 });
    expect(timingOf({ ...open, status: "in_progress", dueDate: TODAY }, TODAY)).toEqual({ kind: "on_time", daysLeft: 0 });
  });

  it("confirmada: compara o dia da confirmação (ou, sem ele, o dia informado pelo fornecedor) com o prazo", () => {
    expect(timingOf({ ...open, check: "confirmed", checkedOn: "2026-04-22", dueDate: "2026-04-22" }, TODAY)).toEqual({ kind: "delivered_on_time" });
    expect(timingOf({ ...open, check: "with_issues", checkedOn: "2026-05-02", dueDate: "2026-04-22" }, TODAY)).toEqual({ kind: "delivered_late", days: 10 });
    expect(timingOf({ ...open, check: "confirmed", dueDate: "2026-04-22" }, TODAY)).toEqual({ kind: "delivered_on_time" });
    expect(timingOf({ ...open, check: "confirmed", deliveredOn: null, dueDate: "2026-04-22" }, TODAY)).toEqual({ kind: "none" });
  });

  it("sem prazo e o que não se aplica", () => {
    expect(timingOf({ ...open, dueDate: null }, TODAY)).toEqual({ kind: "no_deadline" });
    expect(timingOf({ ...open, status: "not_applicable", dueDate: "2026-01-01" }, TODAY)).toEqual({ kind: "none" });
  });
});

describe("divergência e a validar", () => {
  it("diverge quando o fornecedor diz entregue e a instituição contesta", () => {
    expect(isDivergent({ status: "delivered", check: "not_found" })).toBe(true);
    expect(isDivergent({ status: "delivered", check: "not_delivered" })).toBe(true);
    expect(isDivergent({ status: "delivered", check: "unvalidated" })).toBe(false);
    expect(isDivergent({ status: "in_progress", check: "not_delivered" })).toBe(false);
  });

  it("a validar: o fornecedor diz entregue e a instituição ainda não olhou", () => {
    expect(isToValidate({ status: "delivered", check: "unvalidated" })).toBe(true);
    expect(isToValidate({ status: "delivered", check: "waiting" })).toBe(true);
    expect(isToValidate({ status: "delivered", check: "confirmed" })).toBe(false);
    expect(isToValidate({ status: "not_started", check: "unvalidated" })).toBe(false);
  });
});

describe("timingText", () => {
  it("escreve singular e plural", () => {
    expect(timingText({ kind: "overdue", days: 1 })).toBe("Atrasada há 1 dia");
    expect(timingText({ kind: "delivered_late", days: 10 })).toBe("Confirmada com 10 dias de atraso");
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
    expect(qualityWord(8)).toBe("Boa");
    expect(qualityWord(7.9)).toBe("Regular");
    expect(qualityWord(5.9)).toBe("Ruim");
  });
});

describe("summarize", () => {
  it("conta as duas situações, divergências e atraso, sem o que não se aplica", () => {
    const summary = summarize([
      view({ status: "delivered", check: "confirmed", checkedOn: "2026-04-01", dueDate: "2026-04-22", quality: { average: 9, responses: 2 } }),
      view({ status: "delivered", check: "with_issues", checkedOn: "2026-06-01", dueDate: "2026-04-22", quality: { average: 5, responses: 1 } }),
      view({ status: "delivered", check: "not_found" }),
      view({ status: "delivered", dueDate: "2026-04-22" }),
      view({ status: "in_progress", inContract: false }),
      view({ status: "not_applicable", dueDate: "2026-04-22" }),
    ]);
    expect(summary).toEqual({ total: 6, applicable: 5, claimed: 4, accepted: 2, toValidate: 1, divergent: 1, overdue: 1, deliveredLate: 1, inContract: 4, rated: 2, average: 7 });
  });

  it("leva para a média a nota de entrega ainda não confirmada, mas não a do que não se aplica", () => {
    const summary = summarize([
      view({ status: "delivered", check: "confirmed", quality: { average: 9, responses: 1 } }),
      view({ status: "in_progress", quality: { average: 4, responses: 2 } }),
      view({ status: "not_applicable", quality: { average: 1, responses: 1 } }),
    ]);
    expect(summary.rated).toBe(2);
    expect(summary.average).toBe(6.5);
    expect(summary.accepted).toBe(1);
  });
});

describe("matchesFilter", () => {
  it("separa divergências, a validar, confirmadas, atrasadas e sem avaliação", () => {
    const divergent = view({ status: "delivered", check: "not_delivered" });
    const toValidate = view({ status: "delivered", dueDate: "2026-04-22" });
    const accepted = view({ status: "delivered", check: "confirmed" });
    expect(matchesFilter(divergent, "divergent")).toBe(true);
    expect(matchesFilter(toValidate, "divergent")).toBe(false);
    expect(matchesFilter(toValidate, "to_validate")).toBe(true);
    expect(matchesFilter(toValidate, "overdue")).toBe(true);
    expect(matchesFilter(accepted, "accepted")).toBe(true);
    expect(matchesFilter(accepted, "unrated")).toBe(true);
    expect(matchesFilter(view({ status: "delivered", check: "confirmed", quality: { average: 9, responses: 1 } }), "unrated")).toBe(false);
    expect(matchesFilter(view({ status: "in_progress" }), "in_progress")).toBe(true);
  });
});

describe("cleanDelivery", () => {
  it("exige nome e situações válidas", () => {
    expect(cleanDelivery({ title: " ", status: "delivered" }).success).toBe(false);
    expect(cleanDelivery({ title: "X", status: "pronto" }).success).toBe(false);
    expect(cleanDelivery({ title: "X", status: "delivered", check: "talvez" }).success).toBe(false);
  });

  it("recusa data que não existe", () => {
    expect(cleanDelivery({ title: "X", status: "in_progress", dueDate: "2026-02-30" }).success).toBe(false);
    expect(cleanDelivery({ title: "X", status: "in_progress", check: "confirmed", checkedOn: "2026-13-01" }).success).toBe(false);
  });

  it("dia informado só em entrega feita; referência só em item de contrato; sem validação não tem dia nem observação", () => {
    const result = cleanDelivery({ title: "  Boletos  ", groupName: "", status: "in_progress", deliveredOn: "2026-03-01", inContract: false, contractRef: "cl. 1.3", checkedOn: "2026-03-02", checkNote: "x" });
    expect(result).toEqual({
      success: true,
      data: { title: "Boletos", groupName: "Outros", description: null, inContract: false, contractRef: null, status: "in_progress", deliveredOn: null, checkStatus: "unvalidated", checkedOn: null, checkNote: null, dueDate: null, notes: null },
    });
  });

  it("guarda a validação da instituição", () => {
    const result = cleanDelivery({ title: "X", status: "delivered", check: "with_issues", checkedOn: "2026-03-02", checkNote: "  conciliação manual " });
    expect(result.success && result.data).toMatchObject({ checkStatus: "with_issues", checkedOn: "2026-03-02", checkNote: "conciliação manual" });
  });
});

describe("parseImport", () => {
  it("aceita os nomes em português, os rótulos de situação e os protocolos", () => {
    const result = parseImport(
      JSON.stringify([
        { grupo: "Financeiro", nome: "Boletos", descricao: "  Gera o boleto  ", situacao: "Entregue", modulo: "Financeiro", prazo: "2026-04-22", entregueEm: "2026-03-10", obs: "ok", validacao: "Com ressalvas", protocolos: ["101", { numero: "102", situacao: "resolvido" }] },
        { nome: "PIX", status: "andamento", contrato: false },
      ]),
    );
    expect(result.success && result.data).toEqual([
      {
        groupName: "Financeiro",
        title: "Boletos",
        description: "Gera o boleto",
        inContract: true,
        contractRef: "Financeiro",
        status: "delivered",
        deliveredOn: "2026-03-10",
        checkStatus: "with_issues",
        checkedOn: null,
        checkNote: null,
        dueDate: "2026-04-22",
        notes: "ok",
        tickets: [
          { number: "101", status: "open" },
          { number: "102", status: "resolved" },
        ],
      },
      { groupName: "Outros", title: "PIX", description: null, inContract: false, contractRef: null, status: "in_progress", deliveredOn: null, checkStatus: "unvalidated", checkedOn: null, checkNote: null, dueDate: null, notes: null, tickets: [] },
    ]);
  });

  it("situação desconhecida do fornecedor vira não informado; os nomes antigos ainda valem", () => {
    const result = parseImport(JSON.stringify([{ nome: "X", situacao: "sei lá" }, { nome: "Y", situacao: "nao_entregue" }, { nome: "Z", situacao: "confirmar" }]));
    expect(result.success && result.data.map((item) => item.status)).toEqual(["not_reported", "not_started", "not_reported"]);
  });

  it("situação desconhecida da instituição derruba", () => {
    expect(parseImport(JSON.stringify([{ nome: "X", validacao: "sei lá" }])).success).toBe(false);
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

describe("escopo do contrato", () => {
  it("lê e escreve o escopo do endereço", () => {
    expect(parseScope("contrato")).toBe("contract");
    expect(parseScope("fora")).toBe("extra");
    expect(parseScope(undefined)).toBe("all");
    expect(parseScope("qualquer")).toBe("all");
    expect(scopeParam("contract")).toBe("contrato");
    expect(scopeParam("extra")).toBe("fora");
    expect(scopeParam("all")).toBeNull();
  });

  it("separa o previsto em contrato do que ficou fora", () => {
    expect(matchesScope(view({ inContract: true }), "contract")).toBe(true);
    expect(matchesScope(view({ inContract: true }), "extra")).toBe(false);
    expect(matchesScope(view({ inContract: false }), "extra")).toBe(true);
    expect(matchesScope(view({ inContract: false }), "all")).toBe(true);
  });
});

describe("importação de descrições", () => {
  const existing = [
    { id: "a", title: "Emissão de boletos", groupName: "Financeiro" },
    { id: "b", title: "Portal – aluno", groupName: "Portais" },
    { id: "c", title: "Relatórios", groupName: "Financeiro" },
    { id: "d", title: "Relatórios", groupName: "Acadêmico" },
  ];

  it("lê nome, grupo e descrição, com os nomes em português", () => {
    const parsed = parseDescriptions(JSON.stringify([{ nome: " Emissão  de boletos ", descricao: "Gera o boleto." }]));
    expect(parsed).toEqual({ success: true, data: [{ title: "Emissão de boletos", groupName: null, description: "Gera o boleto." }] });
  });

  it("recusa item sem nome e JSON que não é lista", () => {
    expect(parseDescriptions('[{"descricao":"x"}]').success).toBe(false);
    expect(parseDescriptions('{"nome":"x"}').success).toBe(false);
    expect(parseDescriptions("nada").success).toBe(false);
  });

  it("acha o recurso ignorando acento, maiúsculas e tipo de traço", () => {
    const result = matchDescriptions(existing, [
      { title: "emissao de boletos", groupName: null, description: "Gera o boleto." },
      { title: "Portal - Aluno", groupName: null, description: null },
    ]);
    expect(result).toEqual({ updates: [{ id: "a", description: "Gera o boleto." }, { id: "b", description: null }], notFound: [] });
  });

  it("não adivinha: nome repetido sem grupo, ou que não existe, fica de fora", () => {
    const result = matchDescriptions(existing, [
      { title: "Relatórios", groupName: null, description: "x" },
      { title: "Relatórios", groupName: "Acadêmico", description: "y" },
      { title: "Outro", groupName: null, description: "z" },
    ]);
    expect(result.updates).toEqual([{ id: "d", description: "y" }]);
    expect(result.notFound).toEqual(["Relatórios", "Outro"]);
  });
});
