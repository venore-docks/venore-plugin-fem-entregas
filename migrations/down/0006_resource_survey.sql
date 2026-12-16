-- Reversao manual de 0006_resource_survey (o drizzle nao tem migration de volta). Rodar a mao e apagar a linha da 0006
-- em entregas_migrations.__drizzle_migrations. Perde a descricao dos recursos, os dados novos das pesquisas e as
-- respostas das perguntas novas; nota e texto das respostas ficam.
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "skipped";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "available";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "fits";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "usage";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "reasons";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "reason_other";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "alternatives";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "alternative_other";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "ticket_opened";
ALTER TABLE "entregas"."answers" DROP COLUMN IF EXISTS "ticket_numbers";
ALTER TABLE "entregas"."deliveries" DROP COLUMN IF EXISTS "description";
ALTER TABLE "entregas"."surveys" DROP COLUMN IF EXISTS "audience";
ALTER TABLE "entregas"."surveys" DROP COLUMN IF EXISTS "message";
ALTER TABLE "entregas"."surveys" DROP COLUMN IF EXISTS "due_date";
