import { boolean, date, index, integer, pgSchema, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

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

// Uma entrega esperada do fornecedor. Situação: delivered | in_progress | not_delivered | unconfirmed | not_applicable.
// O atraso NÃO é gravado: sai de due_date, delivered_on e do dia de hoje (shared/rules/delivery.ts).
export const deliveries = entregasSchema.table(
  "deliveries",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    groupName: text("group_name").notNull(),
    title: text("title").notNull(),
    // Prevista em contrato? `contract_ref` diz onde (cláusula, item do anexo). Fora do contrato = entrega extra.
    inContract: boolean("in_contract").notNull().default(true),
    contractRef: text("contract_ref"),
    status: text("status").notNull().default("unconfirmed"),
    // Prazo e dia da entrega: dias do calendário, sem hora.
    dueDate: date("due_date", { mode: "string" }),
    deliveredOn: date("delivered_on", { mode: "string" }),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("deliveries_group_idx").on(table.groupName)],
);

// Uma pesquisa de qualidade: um link (token) com um conjunto de entregas para avaliar. `open` = aceita respostas;
// `published_at` = quem tem o link vê o resultado.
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
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("surveys_token_key").on(table.token)],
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

// Uma resposta: a nota (1 a 10) e/ou o texto livre de uma pessoa para uma entrega, numa pesquisa. A nota é opcional
// (dá para só escrever); o texto não tem limite. Responder de novo substitui.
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
    score: integer("score"),
    comment: text("comment"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.surveyId, table.deliveryId, table.respondentEmail] }), index("answers_delivery_idx").on(table.deliveryId)],
);
