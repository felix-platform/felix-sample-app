ALTER TABLE "crm"."users" ADD COLUMN IF NOT EXISTS "email" text;
--> statement-breakpoint
UPDATE "crm"."users"
SET "email" = "id" || '@crm.invalid'
WHERE "email" IS NULL AND NOT "active" AND "issuer" = 'urn:crm:unbound'
  AND "id" IN ('sato', 'ito') AND "id" = "subject";
--> statement-breakpoint
ALTER TABLE "crm"."users" ALTER COLUMN "email" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "crm"."users" ADD CONSTRAINT "users_email_unique" UNIQUE("email");
--> statement-breakpoint
ALTER TABLE "crm"."users" ADD CONSTRAINT "users_email_canonical" CHECK ("email" = lower(btrim("email")) AND "email" <> '');
--> statement-breakpoint
ALTER TABLE "crm"."users" DROP CONSTRAINT "users_issuer_subject_unique";
--> statement-breakpoint
ALTER TABLE "crm"."users" DROP COLUMN "issuer", DROP COLUMN "subject";
