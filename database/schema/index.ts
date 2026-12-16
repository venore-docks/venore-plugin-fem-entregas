import { sql } from "drizzle-orm";
import { type AnyPgColumn, boolean, date, index, integer, pgSchema, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const entregasSchema = pgSchema("entregas");

// Pessoas são identificadas pelo E-MAIL (minúsculo), sem FK para auth.users: um plugin não lê o schema do core.

// Quem acessa /entregas: a lista escolhida em /admin/entregas. Fora dela (e sem ser superadmin), ninguém vê o painel.
// role: viewer (vê o painel e os resultados) | manager (também cadastra entregas, cria pesquisas e publica).
export const members = entregasSchema.table("members", {
  email: text("email").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull().default("viewer"),
  addedByEmail: text("added_by_email").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Uma entrega esperada do fornecedor, com duas situações lado a lado:
// - do fornecedor (o que ele diz): `status` = delivered | in_progress | not_started | not_reported | not_applicable, e
//   `delivered_on`, o dia em que ele diz que entregou;
// - da instituição (o que ela confirmou no uso): `check_status` = confirmed | with_issues | not_delivered | not_found |
//   waiting | unvalidated, `checked_on`, `checked_by_name` (quem mudou a situação) e `check_note`.
// O atraso NÃO é gravado: sai de due_date, da confirmação da instituição e do dia de hoje (shared/rules/delivery.ts).
export const deliveries = entregasSchema.table(
  "deliveries",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    groupName: text("group_name").notNull(),
    title: text("title").notNull(),
    // Para que serve o recurso (o que foi contratado). Aparece em "Detalhes" e no alto de cada recurso na pesquisa.
    description: text("description"),
    // Prevista em contrato? `contract_ref` diz onde (cláusula, item do anexo). Fora do contrato = entrega extra.
    inContract: boolean("in_contract").notNull().default(true),
    contractRef: text("contract_ref"),
    status: text("status").notNull().default("not_reported"),
    // Prazo e datas: dias do calendário, sem hora.
    dueDate: date("due_date", { mode: "string" }),
    deliveredOn: date("delivered_on", { mode: "string" }),
    checkStatus: text("check_status").notNull().default("unvalidated"),
    checkedOn: date("checked_on", { mode: "string" }),
    checkedByName: text("checked_by_name"),
    checkNote: text("check_note"),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("deliveries_group_idx").on(table.groupName)],
);

// Protocolos (chamados) abertos no sistema do fornecedor sobre uma entrega. Uma entrega pode ter vários. Por enquanto
// são digitados à mão; uma integração futura com o sistema do fornecedor grava aqui também (o número é a chave).
// status: open | in_progress | waiting | resolved | cancelled.
export const tickets = entregasSchema.table(
  "tickets",
  {
    deliveryId: text("delivery_id")
      .notNull()
      .references(() => deliveries.id, { onDelete: "cascade" }),
    number: text("number").notNull(),
    status: text("status").notNull().default("open"),
    position: integer("position").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.deliveryId, table.number] })],
);

// Ajustes do painel (chave e valor). Hoje: os nomes das colunas de situação ("vendor_label", "client_label"), o nome
// de um protocolo ("ticket_label") e o endereço de um protocolo ("ticket_url", com {numero}). Assim o nome do
// fornecedor e o endereço do sistema dele ficam só no banco.
export const settings = entregasSchema.table("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Uma pesquisa de qualidade: um link (token) com um conjunto de entregas para avaliar. `open` = aceita respostas;
// `published_at` = quem tem o link vê o resultado. `delivery_id` preenchido = a pesquisa própria de uma entrega, criada
// sozinha quando a instituição confirma a entrega (uma por entrega); vazio = pesquisa de área, criada à mão.
export const surveys = entregasSchema.table(
  "surveys",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    token: text("token").notNull(),
    title: text("title").notNull(),
    open: boolean("open").notNull().default(true),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdByEmail: text("created_by_email").notNull(),
    createdByName: text("created_by_name").notNull(),
    deliveryId: text("delivery_id").references((): AnyPgColumn => deliveries.id, { onDelete: "cascade" }),
    // Para quem é a pesquisa e o recado que aparece na abertura. `due_date` = último dia para responder.
    audience: text("audience"),
    message: text("message"),
    dueDate: date("due_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("surveys_token_key").on(table.token), uniqueIndex("surveys_delivery_key").on(table.deliveryId)],
);

export const surveyItems = entregasSchema.table(
  "survey_items",
  {
    surveyId: text("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    deliveryId: text("delivery_id")
      .notNull()
      .references(() => deliveries.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.surveyId, table.deliveryId] })],
);

// Uma resposta de uma pessoa sobre um recurso, numa pesquisa. Responder de novo substitui. As perguntas seguem um fluxo
// (shared/rules/survey.ts): `skipped` = "não conheço este recurso" (o resto fica vazio); `available` yes|no|unsure;
// `fits` yes|partial|no e `usage` yes|planned|no só quando disponível; `reasons` (por que não usa) e `alternatives`
// (como faz sem) são códigos; `ticket_opened` yes|no|unsure só quando a pessoa apontou problema no recurso. A nota
// (1 a 10) é de quem usa. Respostas antigas (antes das perguntas) têm só nota e texto, com `available` vazio.
export const answers = entregasSchema.table(
  "answers",
  {
    surveyId: text("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    deliveryId: text("delivery_id")
      .notNull()
      .references(() => deliveries.id, { onDelete: "cascade" }),
    respondentEmail: text("respondent_email").notNull(),
    respondentName: text("respondent_name").notNull(),
    skipped: boolean("skipped").notNull().default(false),
    available: text("available"),
    fits: text("fits"),
    usage: text("usage"),
    reasons: text("reasons").array().notNull().default(sql`'{}'::text[]`),
    reasonOther: text("reason_other"),
    alternatives: text("alternatives").array().notNull().default(sql`'{}'::text[]`),
    alternativeOther: text("alternative_other"),
    ticketOpened: text("ticket_opened"),
    ticketNumbers: text("ticket_numbers").array().notNull().default(sql`'{}'::text[]`),
    score: integer("score"),
    comment: text("comment"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.surveyId, table.deliveryId, table.respondentEmail] }), index("answers_delivery_idx").on(table.deliveryId)],
);
