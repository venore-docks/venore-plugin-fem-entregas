ALTER TABLE "entregas"."answers" ADD COLUMN "skipped" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "available" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "fits" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "usage" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "reasons" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "reason_other" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "alternatives" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "alternative_other" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "ticket_opened" text;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD COLUMN "ticket_numbers" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "entregas"."deliveries" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "entregas"."surveys" ADD COLUMN "audience" text;--> statement-breakpoint
ALTER TABLE "entregas"."surveys" ADD COLUMN "message" text;--> statement-breakpoint
ALTER TABLE "entregas"."surveys" ADD COLUMN "due_date" date;