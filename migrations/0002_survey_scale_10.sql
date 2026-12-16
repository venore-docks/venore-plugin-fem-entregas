ALTER TABLE "entregas"."answers" ALTER COLUMN "score" DROP NOT NULL;--> statement-breakpoint
-- Escala nova: as notas dadas de 1 a 5 viram o dobro (1 a 5 -> 2 a 10), para nao misturar escalas na media.
UPDATE "entregas"."answers" SET "score" = "score" * 2 WHERE "score" IS NOT NULL;