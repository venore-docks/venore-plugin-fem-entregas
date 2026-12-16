-- Reversao manual de 0003_two_statuses (o drizzle nao tem migration de volta). Rodar a mao, numa transacao, e apagar a
-- linha da 0003 em entregas_migrations.__drizzle_migrations para o core nao a considerar aplicada.
-- Perde: a situacao da instituicao (status, data, quem e observacao) e os nomes das colunas.
BEGIN;
UPDATE "entregas"."deliveries" SET "status" = 'not_delivered' WHERE "status" = 'not_started';
UPDATE "entregas"."deliveries" SET "status" = 'unconfirmed' WHERE "status" = 'not_reported';
ALTER TABLE "entregas"."deliveries" ALTER COLUMN "status" SET DEFAULT 'unconfirmed';
ALTER TABLE "entregas"."deliveries" DROP COLUMN "check_status";
ALTER TABLE "entregas"."deliveries" DROP COLUMN "checked_on";
ALTER TABLE "entregas"."deliveries" DROP COLUMN "checked_by_name";
ALTER TABLE "entregas"."deliveries" DROP COLUMN "check_note";
DROP TABLE "entregas"."settings";
COMMIT;
