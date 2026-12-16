-- Reversao manual de 0002_survey_scale_10 (o drizzle nao tem migration de volta). Rodar a mao, numa transacao, e apagar a
-- linha da 0002 em entregas_migrations.__drizzle_migrations para o core nao a considerar aplicada.
-- Perde: respostas so com texto (sem nota) e a precisao das notas impares (3 vira 2, arredondando para baixo).
BEGIN;
DELETE FROM "entregas"."answers" WHERE "score" IS NULL;
UPDATE "entregas"."answers" SET "score" = GREATEST(1, "score" / 2);
ALTER TABLE "entregas"."answers" ALTER COLUMN "score" SET NOT NULL;
COMMIT;
