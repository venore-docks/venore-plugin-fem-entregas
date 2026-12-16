CREATE TABLE "entregas"."settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ALTER COLUMN "status" SET DEFAULT 'not_reported';--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ADD COLUMN "check_status" text DEFAULT 'unvalidated' NOT NULL;--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ADD COLUMN "checked_on" date;--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ADD COLUMN "checked_by_name" text;--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ADD COLUMN "check_note" text;--> statement-breakpoint
-- A situacao que ja estava gravada veio do relatorio do fornecedor: vira a situacao do fornecedor, com os nomes novos.
-- A da instituicao comeca como "Sem validacao" em todas (o default da coluna).
UPDATE "entregas"."deliveries" SET "status" = 'not_started' WHERE "status" = 'not_delivered';--> statement-breakpoint
UPDATE "entregas"."deliveries" SET "status" = 'not_reported' WHERE "status" = 'unconfirmed';
