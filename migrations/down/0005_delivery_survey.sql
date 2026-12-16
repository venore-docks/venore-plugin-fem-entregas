-- Reversao manual de 0005_delivery_survey (o drizzle nao tem migration de volta). Rodar a mao e apagar a linha da 0005
-- em entregas_migrations.__drizzle_migrations. As pesquisas proprias das entregas ficam, como pesquisas comuns.
DROP INDEX IF EXISTS "entregas"."surveys_delivery_key";
ALTER TABLE "entregas"."surveys" DROP CONSTRAINT IF EXISTS "surveys_delivery_id_deliveries_id_fk";
ALTER TABLE "entregas"."surveys" DROP COLUMN "delivery_id";
