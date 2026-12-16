CREATE SCHEMA "entregas";
--> statement-breakpoint
CREATE TABLE "entregas"."answers" (
	"survey_id" text NOT NULL,
	"delivery_id" text NOT NULL,
	"respondent_email" text NOT NULL,
	"respondent_name" text NOT NULL,
	"score" integer NOT NULL,
	"comment" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "answers_survey_id_delivery_id_respondent_email_pk" PRIMARY KEY("survey_id","delivery_id","respondent_email")
);
--> statement-breakpoint
CREATE TABLE "entregas"."deliveries" (
	"id" text PRIMARY KEY NOT NULL,
	"group_name" text NOT NULL,
	"title" text NOT NULL,
	"in_contract" boolean DEFAULT true NOT NULL,
	"contract_ref" text,
	"status" text DEFAULT 'unconfirmed' NOT NULL,
	"due_date" date,
	"delivered_on" date,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entregas"."survey_items" (
	"survey_id" text NOT NULL,
	"delivery_id" text NOT NULL,
	CONSTRAINT "survey_items_survey_id_delivery_id_pk" PRIMARY KEY("survey_id","delivery_id")
);
--> statement-breakpoint
CREATE TABLE "entregas"."surveys" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"title" text NOT NULL,
	"open" boolean DEFAULT true NOT NULL,
	"published_at" timestamp with time zone,
	"created_by_email" text NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD CONSTRAINT "answers_survey_id_surveys_id_fk" FOREIGN KEY ("survey_id") REFERENCES "entregas"."surveys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas"."answers" ADD CONSTRAINT "answers_delivery_id_deliveries_id_fk" FOREIGN KEY ("delivery_id") REFERENCES "entregas"."deliveries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas"."survey_items" ADD CONSTRAINT "survey_items_survey_id_surveys_id_fk" FOREIGN KEY ("survey_id") REFERENCES "entregas"."surveys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas"."survey_items" ADD CONSTRAINT "survey_items_delivery_id_deliveries_id_fk" FOREIGN KEY ("delivery_id") REFERENCES "entregas"."deliveries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_delivery_idx" ON "entregas"."answers" USING btree ("delivery_id");--> statement-breakpoint
CREATE INDEX "deliveries_group_idx" ON "entregas"."deliveries" USING btree ("group_name");--> statement-breakpoint
CREATE UNIQUE INDEX "surveys_token_key" ON "entregas"."surveys" USING btree ("token");