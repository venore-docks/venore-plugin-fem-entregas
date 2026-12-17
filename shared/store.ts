import "server-only";
import { and, asc, count, countDistinct, desc, eq, inArray, isNotNull, max } from "drizzle-orm";
import { db } from "@venore/plugin-sdk";
import { answers, deliveries, members, settings, surveyItems, surveys, tickets } from "../database/schema";
import type { MemberRole, ResourceAnswer, Ticket, Viewer } from "../contracts/types";
import type { DeliveryValues } from "./rules/delivery";
import type { TallyRow } from "./rules/tally";

// Único ponto de acesso ao banco do plugin (schema `entregas`). Sem regra de negócio: quem decide é o service.

export type DeliveryRow = typeof deliveries.$inferSelect;
export type SurveyRow = typeof surveys.$inferSelect;
export type AnswerRow = typeof answers.$inferSelect;
export type MemberRow = typeof members.$inferSelect;
export type TicketRow = typeof tickets.$inferSelect;

/** O que se grava de uma entrega, com quem mudou a situação da instituição. */
export type DeliveryRecord = DeliveryValues & { checkedByName: string | null };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---- ajustes

export async function listSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(settings);
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

/** Grava os ajustes; valor null apaga a chave. Tudo ou nada. */
export async function saveSettings(values: Record<string, string | null>): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(values)) {
      if (value === null) await tx.delete(settings).where(eq(settings.key, key));
      else await tx.insert(settings).values({ key, value, updatedAt: now }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });
    }
  });
}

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

/** Troca a lista de protocolos de uma entrega pela recebida (na ordem recebida). */
async function replaceTickets(tx: Tx, deliveryId: string, list: readonly Ticket[]): Promise<void> {
  await tx.delete(tickets).where(eq(tickets.deliveryId, deliveryId));
  if (list.length === 0) return;
  const now = new Date();
  await tx.insert(tickets).values(list.map((ticket, index) => ({ deliveryId, number: ticket.number, status: ticket.status, position: index, updatedAt: now })));
}

export async function listTickets(): Promise<TicketRow[]> {
  return db.select().from(tickets).orderBy(asc(tickets.deliveryId), asc(tickets.position));
}

export async function insertDelivery(values: DeliveryRecord, list: readonly Ticket[]): Promise<DeliveryRow> {
  const position = await nextPosition();
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(deliveries)
      .values({ ...values, position })
      .returning();
    await replaceTickets(tx, row.id, list);
    return row;
  });
}

function withoutTickets<T extends { tickets: unknown }>(entry: T): Omit<T, "tickets"> {
  const copy: Partial<T> = { ...entry };
  delete copy.tickets;
  return copy as Omit<T, "tickets">;
}

/** Vários de uma vez (importação), na ordem recebida, depois dos que já existem. Tudo ou nada. */
export async function insertDeliveries(list: readonly (DeliveryRecord & { tickets: readonly Ticket[] })[]): Promise<DeliveryRow[]> {
  if (list.length === 0) return [];
  const start = await nextPosition();
  return db.transaction(async (tx) => {
    const rows = await tx
      .insert(deliveries)
      .values(list.map((entry, index) => ({ ...withoutTickets(entry), position: start + index * 10 })))
      .returning();
    for (const [index, row] of rows.entries()) await replaceTickets(tx, row.id, list[index].tickets);
    return rows;
  });
}

/** Nome e grupo de cada entrega (para achar a entrega pelo nome na importação de descrições). */
export async function listDeliveryNames(): Promise<{ id: string; title: string; groupName: string }[]> {
  return db.select({ id: deliveries.id, title: deliveries.title, groupName: deliveries.groupName }).from(deliveries);
}

/** Troca só a descrição de cada entrega da lista. Tudo ou nada. */
export async function updateDescriptions(list: readonly { id: string; description: string | null }[]): Promise<void> {
  if (list.length === 0) return;
  const now = new Date();
  await db.transaction(async (tx) => {
    for (const entry of list) await tx.update(deliveries).set({ description: entry.description, updatedAt: now }).where(eq(deliveries.id, entry.id));
  });
}

/** Atualiza a entrega; `list` = a lista completa de protocolos (undefined mantém a gravada). */
export async function updateDelivery(id: string, values: DeliveryRecord, list?: readonly Ticket[]): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(deliveries)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(deliveries.id, id));
    if (list) await replaceTickets(tx, id, list);
  });
}

/** Apaga a entrega; as respostas e a presença dela em pesquisas vão junto (FK com cascade). */
export async function deleteDelivery(id: string): Promise<void> {
  await db.delete(deliveries).where(eq(deliveries.id, id));
}

const TALLY_COLUMNS = {
  deliveryId: answers.deliveryId,
  surveyToken: surveys.token,
  surveyTitle: surveys.title,
  skipped: answers.skipped,
  available: answers.available,
  fits: answers.fits,
  usage: answers.usage,
  reasons: answers.reasons,
  reasonOther: answers.reasonOther,
  alternatives: answers.alternatives,
  alternativeOther: answers.alternativeOther,
  ticketOpened: answers.ticketOpened,
  ticketNumbers: answers.ticketNumbers,
  score: answers.score,
  comment: answers.comment,
};

/** Todas as respostas, com a pesquisa de cada uma, para o totalizador do painel (pesquisas mais antigas primeiro). */
export async function listTallyRows(): Promise<TallyRow[]> {
  return db
    .select(TALLY_COLUMNS)
    .from(answers)
    .innerJoin(surveys, eq(answers.surveyId, surveys.id))
    .orderBy(asc(surveys.createdAt), asc(answers.updatedAt));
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

/** Os recursos de cada pesquisa (nome, na ordem do painel) e se a pesquisa é de área (sem dona). */
export async function listSurveyItems(): Promise<{ surveyId: string; deliveryId: string; title: string; area: boolean }[]> {
  const rows = await db
    .select({ surveyId: surveyItems.surveyId, deliveryId: deliveries.id, title: deliveries.title, owner: surveys.deliveryId })
    .from(surveyItems)
    .innerJoin(deliveries, eq(surveyItems.deliveryId, deliveries.id))
    .innerJoin(surveys, eq(surveyItems.surveyId, surveys.id))
    .orderBy(asc(deliveries.position), asc(deliveries.title));
  return rows.map((row) => ({ surveyId: row.surveyId, deliveryId: row.deliveryId, title: row.title, area: row.owner === null }));
}

export async function findSurvey(id: string): Promise<SurveyRow | null> {
  const [row] = await db.select().from(surveys).where(eq(surveys.id, id)).limit(1);
  return row ?? null;
}

export async function findSurveyByToken(token: string): Promise<SurveyRow | null> {
  const [row] = await db.select().from(surveys).where(eq(surveys.token, token)).limit(1);
  return row ?? null;
}

/** `ownerId` = a entrega dona da pesquisa (pesquisa própria); sem ele, pesquisa de área. */
export async function insertSurvey(input: {
  token: string;
  title: string;
  createdBy: Viewer;
  deliveryIds: readonly string[];
  ownerId?: string;
  audience?: string | null;
  message?: string | null;
  dueDate?: string | null;
}): Promise<SurveyRow> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(surveys)
      .values({
        token: input.token,
        title: input.title,
        createdByEmail: input.createdBy.email,
        createdByName: input.createdBy.name,
        deliveryId: input.ownerId ?? null,
        audience: input.audience ?? null,
        message: input.message ?? null,
        dueDate: input.dueDate ?? null,
      })
      .returning();
    await tx.insert(surveyItems).values(input.deliveryIds.map((deliveryId) => ({ surveyId: row.id, deliveryId })));
    return row;
  });
}

export async function updateSurvey(id: string, patch: { open?: boolean; publishedAt?: Date | null; title?: string }): Promise<void> {
  await db
    .update(surveys)
    .set({
      ...(patch.open !== undefined ? { open: patch.open } : {}),
      ...(patch.publishedAt !== undefined ? { publishedAt: patch.publishedAt } : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
    })
    .where(eq(surveys.id, id));
}

/** A pesquisa própria de uma entrega, se já existe. */
export async function findOwnSurvey(deliveryId: string): Promise<SurveyRow | null> {
  const [row] = await db.select().from(surveys).where(eq(surveys.deliveryId, deliveryId)).limit(1);
  return row ?? null;
}

/** As pesquisas próprias de todas as entregas (para o link na linha do painel). */
export async function listOwnSurveys(): Promise<{ deliveryId: string; token: string; open: boolean }[]> {
  const rows = await db.select({ deliveryId: surveys.deliveryId, token: surveys.token, open: surveys.open }).from(surveys).where(isNotNull(surveys.deliveryId));
  return rows.flatMap((row) => (row.deliveryId ? [{ deliveryId: row.deliveryId, token: row.token, open: row.open }] : []));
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


export async function listAnswersBy(surveyId: string, email: string): Promise<AnswerRow[]> {
  return db
    .select()
    .from(answers)
    .where(and(eq(answers.surveyId, surveyId), eq(answers.respondentEmail, email)));
}

/** As respostas de uma pesquisa no formato do totalizador, com quem respondeu (só para contar pessoas). */
export async function listSurveyTallyRows(surveyId: string): Promise<(TallyRow & { respondentEmail: string })[]> {
  return db.select({ ...TALLY_COLUMNS, respondentEmail: answers.respondentEmail }).from(answers).innerJoin(surveys, eq(answers.surveyId, surveys.id)).where(eq(answers.surveyId, surveyId)).orderBy(asc(answers.updatedAt));
}

function answerColumns(answer: ResourceAnswer) {
  return {
    skipped: answer.skipped,
    available: answer.available,
    fits: answer.fits,
    usage: answer.usage,
    reasons: answer.reasons,
    reasonOther: answer.reasonOther || null,
    alternatives: answer.alternatives,
    alternativeOther: answer.alternativeOther || null,
    ticketOpened: answer.ticketOpened,
    ticketNumbers: answer.ticketNumbers,
    score: answer.score,
    comment: answer.comment || null,
  };
}

/**
 * Grava as respostas de uma pessoa: regrava as respondidas e tira as que ficaram vazias. Os números de protocolo
 * citados entram nos protocolos do recurso (em aberto) se ainda não estão lá. Tudo ou nada.
 */
export async function saveAnswers(input: {
  surveyId: string;
  respondent: Viewer;
  saved: readonly { deliveryId: string; answer: ResourceAnswer }[];
  cleared: readonly string[];
}): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    if (input.cleared.length > 0) {
      await tx
        .delete(answers)
        .where(and(eq(answers.surveyId, input.surveyId), eq(answers.respondentEmail, input.respondent.email), inArray(answers.deliveryId, [...input.cleared])));
    }
    for (const { deliveryId, answer } of input.saved) {
      const columns = answerColumns(answer);
      await tx
        .insert(answers)
        .values({ surveyId: input.surveyId, deliveryId, respondentEmail: input.respondent.email, respondentName: input.respondent.name, ...columns, updatedAt: now })
        .onConflictDoUpdate({
          target: [answers.surveyId, answers.deliveryId, answers.respondentEmail],
          set: { ...columns, respondentName: input.respondent.name, updatedAt: now },
        });
      if (answer.ticketNumbers.length > 0) {
        const [last] = await tx.select({ position: max(tickets.position) }).from(tickets).where(eq(tickets.deliveryId, deliveryId));
        const start = (last?.position ?? -1) + 1;
        await tx
          .insert(tickets)
          .values(answer.ticketNumbers.map((number, index) => ({ deliveryId, number, status: "open", position: start + index, updatedAt: now })))
          .onConflictDoNothing({ target: [tickets.deliveryId, tickets.number] });
      }
    }
  });
}
