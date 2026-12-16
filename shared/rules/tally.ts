import type { SurveyTally } from "../../contracts/types";
import { SCORE_MAX } from "./survey";

// O totalizador da pesquisa de cada entrega: soma todas as pesquisas em que ela entrou. Puro.

export type TallyRow = { deliveryId: string; surveyToken: string; surveyTitle: string; score: number | null; comment: string | null };

function average(sum: number, count: number): number | null {
  return count === 0 ? null : Math.round((sum / count) * 10) / 10;
}

/** Agrupa as respostas por entrega. As pesquisas aparecem na ordem das linhas recebidas. */
export function tallyAnswers(rows: readonly TallyRow[]): Map<string, SurveyTally> {
  type Acc = { sum: number; scores: number; texts: number; distribution: number[]; comments: string[]; bySurvey: Map<string, { title: string; sum: number; scores: number; texts: number }> };
  const accs = new Map<string, Acc>();
  for (const row of rows) {
    let acc = accs.get(row.deliveryId);
    if (!acc) {
      acc = { sum: 0, scores: 0, texts: 0, distribution: Array.from({ length: SCORE_MAX }, () => 0), comments: [], bySurvey: new Map() };
      accs.set(row.deliveryId, acc);
    }
    let survey = acc.bySurvey.get(row.surveyToken);
    if (!survey) {
      survey = { title: row.surveyTitle, sum: 0, scores: 0, texts: 0 };
      acc.bySurvey.set(row.surveyToken, survey);
    }
    if (row.score !== null && row.score >= 1 && row.score <= SCORE_MAX) {
      acc.sum += row.score;
      acc.scores += 1;
      acc.distribution[row.score - 1] += 1;
      survey.sum += row.score;
      survey.scores += 1;
    }
    const comment = row.comment?.trim();
    if (comment) {
      acc.texts += 1;
      acc.comments.push(comment);
      survey.texts += 1;
    }
  }
  const result = new Map<string, SurveyTally>();
  for (const [deliveryId, acc] of accs) {
    if (acc.scores === 0 && acc.texts === 0) continue;
    result.set(deliveryId, {
      average: average(acc.sum, acc.scores),
      scores: acc.scores,
      texts: acc.texts,
      distribution: acc.distribution,
      comments: acc.comments,
      bySurvey: [...acc.bySurvey].map(([token, survey]) => ({ token, title: survey.title, average: average(survey.sum, survey.scores), scores: survey.scores, texts: survey.texts })),
    });
  }
  return result;
}
