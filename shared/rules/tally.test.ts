import { describe, expect, it } from "vitest";
import { alertsFor, collectEvidence, tallyAnswers, type TallyRow } from "./tally";

const blank = { skipped: false, available: null, fits: null, usage: null, reasons: [], reasonOther: null, alternatives: [], alternativeOther: null, ticketOpened: null, ticketNumbers: [], score: null, comment: null };

function row(patch: Partial<TallyRow>): TallyRow {
  return { deliveryId: "a", surveyToken: "s1", surveyTitle: "Área 1", ...blank, ...patch };
}

describe("collectEvidence", () => {
  it("soma as respostas: disponível, atende, uso, motivos, alternativas, protocolos e nota", () => {
    const evidence = collectEvidence([
      row({ available: "yes", fits: "partial", usage: "yes", score: 7, comment: "falta o comprovante" }),
      row({ available: "yes", fits: "yes", usage: "no", reasons: ["no_training", "slow"], alternatives: ["sheet"], ticketOpened: "yes", ticketNumbers: ["220636"] }),
      row({ available: "no", alternatives: ["sheet", "ask_someone"], ticketOpened: "no" }),
      row({ skipped: true }),
      // Resposta antiga, de antes das perguntas: só nota e texto.
      row({ score: 9, comment: "  ótimo  " }),
    ]);
    expect(evidence).toMatchObject({
      responses: 5,
      unknown: 1,
      available: { yes: 2, no: 1, unsure: 0 },
      fits: { yes: 1, partial: 1, no: 0 },
      usage: { yes: 1, planned: 0, no: 1 },
      reasons: [
        { code: "slow", count: 1 },
        { code: "no_training", count: 1 },
      ],
      alternatives: [
        { code: "sheet", count: 2 },
        { code: "ask_someone", count: 1 },
      ],
      ticket: { yes: 1, no: 1, unsure: 0, numbers: ["220636"] },
      average: 8,
      scores: 2,
      comments: ["falta o comprovante", "ótimo"],
    });
  });
});

describe("alertsFor", () => {
  it("divergência só quando o fornecedor diz entregue e a maioria diz que não está disponível", () => {
    const evidence = collectEvidence([row({ available: "no" }), row({ available: "no" }), row({ available: "yes", fits: "yes", usage: "yes" })]);
    expect(alertsFor(evidence, "delivered")).toContainEqual({ kind: "divergent", no: 2, answered: 3 });
    expect(alertsFor(evidence, "in_progress").some((alert) => alert.kind === "divergent")).toBe(false);
  });

  it("em parte e pouco conhecido", () => {
    const evidence = collectEvidence([row({ available: "yes", fits: "partial", usage: "yes", ticketOpened: "no" }), row({ skipped: true }), row({ skipped: true })]);
    expect(alertsFor(evidence, "delivered").map((alert) => alert.kind)).toEqual(["partial", "unknown"]);
  });

  it("sem respostas, sem avisos", () => {
    expect(alertsFor(collectEvidence([]), "delivered")).toEqual([]);
  });
});

describe("tallyAnswers", () => {
  it("agrupa por recurso, com a média de cada pesquisa", () => {
    const tally = tallyAnswers([
      row({ score: 9, comment: "bom" }),
      row({ score: 10 }),
      row({ surveyToken: "s2", surveyTitle: "Área 2", comment: "  só texto  " }),
      row({ surveyToken: "s2", surveyTitle: "Área 2", available: "yes", usage: "yes", score: 5 }),
      row({ deliveryId: "b", skipped: true }),
    ]);
    expect(tally.get("a")).toMatchObject({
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
    // Quem só marcou que não conhece também conta como resposta.
    expect(tally.get("b")?.evidence.unknown).toBe(1);
  });
});
