import type { AlternativeCode, DeliveryStatus, ReasonCode, ResourceEvidence, ResultAlert, SurveyTally } from "../../contracts/types";
import { ALTERNATIVES, AVAILABILITY, FITS, RESOURCE_REASONS, ROLLOUT_REASONS, SCORE_MAX, TICKET_ANSWERS, USAGES } from "./survey";

// O que as respostas dizem de cada recurso: soma todas as pesquisas em que ele entrou (painel) ou uma pesquisa só
// (resultado). Puro.

/** Uma resposta como sai do banco, com a pesquisa dela. Respostas antigas têm só nota e texto. */
export type TallyRow = {
  deliveryId: string;
  surveyToken: string;
  surveyTitle: string;
  skipped: boolean;
  available: string | null;
  fits: string | null;
  usage: string | null;
  reasons: string[];
  reasonOther: string | null;
  alternatives: string[];
  alternativeOther: string | null;
  ticketOpened: string | null;
  ticketNumbers: string[];
  score: number | null;
  comment: string | null;
};

type EvidenceRow = Omit<TallyRow, "deliveryId" | "surveyToken" | "surveyTitle">;

function average(sum: number, count: number): number | null {
  return count === 0 ? null : Math.round((sum / count) * 10) / 10;
}

function zeroes<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}

function bump<K extends string>(counts: Record<K, number>, value: string | null): void {
  if (value !== null && value in counts) counts[value as K] += 1;
}

function ranked<K extends string>(counts: Record<K, number>, order: readonly K[]): { code: K; count: number }[] {
  return order
    .filter((code) => counts[code] > 0)
    .map((code) => ({ code, count: counts[code] }))
    .sort((a, b) => b.count - a.count);
}

/** Soma as respostas de um recurso. */
export function collectEvidence(rows: readonly EvidenceRow[]): ResourceEvidence {
  const reasonOrder: readonly ReasonCode[] = [...RESOURCE_REASONS, ...ROLLOUT_REASONS];
  const evidence: ResourceEvidence = {
    responses: rows.length,
    unknown: 0,
    available: zeroes(AVAILABILITY),
    fits: zeroes(FITS),
    usage: zeroes(USAGES),
    reasons: [],
    reasonOthers: [],
    alternatives: [],
    alternativeOthers: [],
    ticket: { ...zeroes(TICKET_ANSWERS), numbers: [] },
    average: null,
    scores: 0,
    distribution: Array.from({ length: SCORE_MAX }, () => 0),
    comments: [],
  };
  const reasons = zeroes(reasonOrder);
  const tickets = zeroes(TICKET_ANSWERS);
  const alternatives = zeroes<AlternativeCode>(ALTERNATIVES);
  let sum = 0;
  for (const row of rows) {
    if (row.skipped) {
      evidence.unknown += 1;
      continue;
    }
    bump(evidence.available, row.available);
    bump(evidence.fits, row.fits);
    bump(evidence.usage, row.usage);
    for (const code of row.reasons) bump(reasons, code);
    for (const code of row.alternatives) bump(alternatives, code);
    if (row.reasonOther?.trim()) evidence.reasonOthers.push(row.reasonOther.trim());
    if (row.alternativeOther?.trim()) evidence.alternativeOthers.push(row.alternativeOther.trim());
    bump(tickets, row.ticketOpened);
    for (const number of row.ticketNumbers) if (!evidence.ticket.numbers.includes(number)) evidence.ticket.numbers.push(number);
    if (row.score !== null && row.score >= 1 && row.score <= SCORE_MAX) {
      sum += row.score;
      evidence.scores += 1;
      evidence.distribution[row.score - 1] += 1;
    }
    const comment = row.comment?.trim();
    if (comment) evidence.comments.push(comment);
  }
  evidence.ticket = { ...tickets, numbers: evidence.ticket.numbers };
  evidence.reasons = ranked(reasons, reasonOrder);
  evidence.alternatives = ranked(alternatives, ALTERNATIVES);
  evidence.average = average(sum, evidence.scores);
  return evidence;
}

function total(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, value) => sum + value, 0);
}

/**
 * Os avisos de um recurso no resultado:
 * - divergência: o fornecedor diz que entregou e a maioria de quem respondeu a pergunta 1 diz que não está disponível;
 * - em parte: metade ou mais de quem respondeu a pergunta 2 diz que atende só em parte ou não atende;
 * - pouco conhecido: metade ou mais das pessoas (ao menos 2) marcou que não conhece.
 * (A falta de protocolo aparece na linha do protocolo do resultado, não aqui.)
 */
export function alertsFor(evidence: ResourceEvidence, status: DeliveryStatus): ResultAlert[] {
  const alerts: ResultAlert[] = [];
  const answered = total(evidence.available);
  if (status === "delivered" && evidence.available.no > 0 && evidence.available.no > evidence.available.yes) alerts.push({ kind: "divergent", no: evidence.available.no, answered });
  const fitsAnswered = total(evidence.fits);
  const notFully = evidence.fits.partial + evidence.fits.no;
  if (notFully > 0 && notFully * 2 >= fitsAnswered) alerts.push({ kind: "partial", notFully, answered: fitsAnswered });
  if (evidence.responses >= 2 && evidence.unknown * 2 >= evidence.responses) alerts.push({ kind: "unknown", unknown: evidence.unknown, responses: evidence.responses });
  return alerts;
}

/** O totalizador do painel: agrupa as respostas por entrega, com a média de cada pesquisa (na ordem das linhas). */
export function tallyAnswers(rows: readonly TallyRow[]): Map<string, SurveyTally> {
  const byDelivery = new Map<string, TallyRow[]>();
  for (const row of rows) {
    const list = byDelivery.get(row.deliveryId);
    if (list) list.push(row);
    else byDelivery.set(row.deliveryId, [row]);
  }
  const result = new Map<string, SurveyTally>();
  for (const [deliveryId, list] of byDelivery) {
    const evidence = collectEvidence(list);
    const bySurvey = new Map<string, { title: string; rows: TallyRow[] }>();
    for (const row of list) {
      const survey = bySurvey.get(row.surveyToken);
      if (survey) survey.rows.push(row);
      else bySurvey.set(row.surveyToken, { title: row.surveyTitle, rows: [row] });
    }
    result.set(deliveryId, {
      average: evidence.average,
      scores: evidence.scores,
      texts: evidence.comments.length,
      distribution: evidence.distribution,
      comments: evidence.comments,
      evidence,
      bySurvey: [...bySurvey].map(([token, survey]) => {
        const own = collectEvidence(survey.rows);
        return { token, title: survey.title, average: own.average, scores: own.scores, texts: own.comments.length };
      }),
    });
  }
  return result;
}
