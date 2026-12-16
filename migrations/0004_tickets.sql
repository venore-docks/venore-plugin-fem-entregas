CREATE TABLE "entregas"."tickets" (
	"delivery_id" text NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_delivery_id_number_pk" PRIMARY KEY("delivery_id","number")
);
--> statement-breakpoint
ALTER TABLE "entregas"."tickets" ADD CONSTRAINT "tickets_delivery_id_deliveries_id_fk" FOREIGN KEY ("delivery_id") REFERENCES "entregas"."deliveries"("id") ON DELETE cascade ON UPDATE no action;