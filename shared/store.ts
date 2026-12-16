import "server-only";
import { and, asc, avg, count, countDistinct, desc, eq, inArray, isNotNull, max } from "drizzle-orm";
import { db } from "@venore/plugin-sdk";
import { answers, deliveries, members, surveyItems, surveys } from "../database/schema";
import type { MemberRole, Viewer } from "../contracts/types";
import type { DeliveryValues } from "./rules/delivery";

// Único ponto de acesso ao banco do plugin (schema `entregas`). Sem regra de negócio: quem decide é o service.

export type DeliveryRow = typeof deliveries.$inferSelect;
export type SurveyRow = typeof surveys.$inferSelect;
export type AnswerRow = typeof answers.$inferSelect;
export type MemberRow = typeof members.$inferSelect;

// ---- lista de acesso

export async function findMember(email: string): Promise<MemberRow | null> {
  const [row] = await db.select().from(members).where(eq(members.email, email)).limit(1);
  return row ?? null;
}

export async function listMembers(): Promise<MemberRow[]> {
  return db.select().from(members).orderBy(asc(members.name));
}

/** Inclui a pessoa ou troca o papel dela. */
export async function upsertMember(input: { email: string; name: string; role: MemberRole; addedBy: Viewer }): Promise<void> {
  const now = new Date();
  await db
    .insert(members)
    .values({ email: input.email, name: input.name, role: input.role, addedByEmail: input.addedBy.email, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: members.email, set: { name: input.name, role: input.role, updatedAt: now } });
}

export async function deleteMember(email: string): Promise<void> {
  await db.delete(members).where(eq(members.email, email));
}

// ---- entregas

export async function listDeliveries(): Promise<DeliveryRow[]> {
  return db.select().from(deliveries).orderBy(asc(deliveries.position), asc(deliveries.title));
}

export async function findDelivery(id: string): Promise<DeliveryRow | null> {
  const [row] = await db.select().from(deliveries).where(eq(deliveries.id, id)).limit(1);
  return row ?? null;
}

async function nextPosition(): Promise<number> {
  const [row] = await db.select({ last: max(deliveries.position) }).from(deliveries);
  return (row?.last ?? 0) + 10;
}

export async function insertDelivery(values: DeliveryValues): Promise<DeliveryRow> {
  const [row] = await db
    .insert(deliveries)
    .values({ ...values, position: await nextPosition() })
    .returning();
  return row;
}

/** Vários de uma vez (importação), na ordem recebida, depois dos que já existem. */
export async function insertDeliveries(list: readonly DeliveryValues[]): Promise<number> {
  if (list.length === 0) return 0;
  const start = await nextPosition();
  await db.insert(deliveries).values(list.map((values, index) => ({ ...values, position: start + index * 10 })));
  return list.length;
}

export async function updateDelivery(id: string, values: DeliveryValues): Promise<void> {
  await db
    .update(deliveries)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(deliveries.id, id));
}

/** Apaga a entrega; as respostas e a presença dela em pesquisas vão junto (FK com cascade). */
export async function deleteDelivery(id: string): Promise<void> {
  await db.delete(deliveries).where(eq(deliveries.id, id));
}

/** Nota média e número de notas de cada entrega avaliada, somando todas as pesquisas. Resposta só com texto não conta. */
export async function listQuality(): Promise<{ deliveryId: string; average: number; responses: number }[]> {
  const rows = await db
    .select({ deliveryId: answers.deliveryId, average: avg(answers.score), responses: count(answers.score) })
    .from(answers)
    .where(isNotNull(answers.score))
    .groupBy(answers.deliveryId);
  return rows.map((row) => ({ deliveryId: row.deliveryId, average: Number(row.average ?? 0), responses: row.responses }));
}

// ---- pesquisas

export async function listSurveys(): Promise<(SurveyRow & { itemCount: number; respondents: number })[]> {
  const [rows, items, people] = await Promise.all([
    db.select().from(surveys).orderBy(desc(surveys.createdAt)),
    db.select({ surveyId: surveyItems.surveyId, total: count() }).from(surveyItems).groupBy(surveyItems.surveyId),
    db
      .select({ surveyId: answers.surveyId, total: countDistinct(answers.respondentEmail) })
      .from(answers)
      .groupBy(answers.surveyId),
  ]);
  const itemCount = new Map(items.map((row) => [row.surveyId, row.total]));
  const respondents = new Map(people.map((row) => [row.surveyId, row.total]));
  return rows.map((row) => ({ ...row, itemCount: itemCount.get(row.id) ?? 0, respondents: respondents.get(row.id) ?? 0 }));
}

export async function findSurvey(id: string): Promise<SurveyRow | null> {
  const [row] = await db.select().from(surveys).where(eq(surveys.id, id)).limit(1);
  return row ?? null;
}

export async function findSurveyByToken(token: string): Promise<SurveyRow | null> {
  const [row] = await db.select().from(surveys).where(eq(surveys.token, token)).limit(1);
  return row ?? null;
}

export async function insertSurvey(input: { token: string; title: string; createdBy: Viewer; deliveryIds: readonly string[] }): Promise<SurveyRow> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(surveys)
      .values({ token: input.token, title: input.title, createdByEmail: input.createdBy.email, createdByName: input.createdBy.name })
      .returning();
    await tx.insert(surveyItems).values(input.deliveryIds.map((deliveryId) => ({ surveyId: row.id, deliveryId })));
    return row;
  });
}

export async function updateSurvey(id: string, patch: { open?: boolean; publishedAt?: Date | null }): Promise<void> {
  await db
    .update(surveys)
    .set({ ...(patch.open !== undefined ? { open: patch.open } : {}), ...(patch.publishedAt !== undefined ? { publishedAt: patch.publishedAt } : {}) })
    .where(eq(surveys.id, id));
}

/** Apaga a pesquisa e as respostas dela (FK com cascade). */
export async function deleteSurvey(id: string): Promise<void> {
  await db.delete(surveys).where(eq(surveys.id, id));
}

/** As entregas de uma pesquisa, na ordem do painel. */
export async function listSurveyDeliveries(surveyId: string): Promise<DeliveryRow[]> {
  const rows = await db
    .select({ delivery: deliveries })
    .from(surveyItems)
    .innerJoin(deliveries, eq(surveyItems.deliveryId, deliveries.id))
    .where(eq(surveyItems.surveyId, surveyId))
    .orderBy(asc(deliveries.position), asc(deliveries.title));
  return rows.map((row) => row.delivery);
}

export async function listAnswers(surveyId: string): Promise<AnswerRow[]> {
  return db.select().from(answers).where(eq(answers.surveyId, surveyId)).orderBy(asc(answers.updatedAt));
}

export async function listAnswersBy(surveyId: string, email: string): Promise<AnswerRow[]> {
  return db
    .select()
    .from(answers)
    .where(and(eq(answers.surveyId, surveyId), eq(answers.respondentEmail, email)));
}

/** Grava as respostas de uma pessoa: regrava as que têm nota ou texto e tira as que ficaram vazias. Tudo ou nada. */
export async function saveAnswers(input: {
  surveyId: string;
  respondent: Viewer;
  saved: readonly { deliveryId: string; score: number | null; comment: string | null }[];
  cleared: readonly string[];
}): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    if (input.cleared.length > 0) {
      await tx
        .delete(answers)
        .where(and(eq(answers.surveyId, input.surveyId), eq(answers.respondentEmail, input.respondent.email), inArray(answers.deliveryId, [...input.cleared])));
    }
    for (const answer of input.saved) {
      await tx
        .insert(answers)
        .values({ surveyId: input.surveyId, deliveryId: answer.deliveryId, respondentEmail: input.respondent.email, respondentName: input.respondent.name, score: answer.score, comment: answer.comment, updatedAt: now })
        .onConflictDoUpdate({
          target: [answers.surveyId, answers.deliveryId, answers.respondentEmail],
          set: { score: answer.score, comment: answer.comment, respondentName: input.respondent.name, updatedAt: now },
        });
    }
  });
}
