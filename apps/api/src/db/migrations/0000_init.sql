CREATE SCHEMA "crm";
--> statement-breakpoint
CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
--> statement-breakpoint
GRANT USAGE ON SCHEMA crm TO app_user;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA crm
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
--> statement-breakpoint
CREATE TABLE "crm"."roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	CONSTRAINT "roles_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "crm"."users" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"name" text NOT NULL,
	"role_id" uuid NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_canonical" CHECK ("email" = lower(btrim("email")) AND "email" <> ''),
	CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "crm"."roles"("id")
);
--> statement-breakpoint
REVOKE ALL ON crm.users, crm.roles FROM app_user, PUBLIC;
--> statement-breakpoint
INSERT INTO crm.roles (code) VALUES ('ADMIN'), ('MEMBER');
--> statement-breakpoint
COMMENT ON TABLE crm.roles IS '@behavior -*';
--> statement-breakpoint
COMMENT ON TABLE crm.users IS '@behavior -*';
--> statement-breakpoint
CREATE TABLE "crm"."customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company" text NOT NULL,
	"contact" text NOT NULL,
	"email" text NOT NULL,
	"owner" text DEFAULT current_setting('app.owner', true) NOT NULL,
	CONSTRAINT "required_fields" CHECK (trim("crm"."customers"."company") <> '' and trim("crm"."customers"."contact") <> '' and position('@' in "crm"."customers"."email") > 1)
);
--> statement-breakpoint
ALTER TABLE "crm"."customers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "crm"."invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"title" text NOT NULL,
	"amount" integer NOT NULL,
	"issued_on" date DEFAULT now() NOT NULL,
	"approved_at" timestamp with time zone,
	"approved_by" text,
	CONSTRAINT "valid_invoice" CHECK (trim("crm"."invoices"."title") <> '' and "crm"."invoices"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "crm"."invoices" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "crm"."customers" ADD CONSTRAINT "customers_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "crm"."users"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "crm"."invoices" ADD CONSTRAINT "invoices_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "crm"."customers"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "invoices_customer_idx" ON "crm"."invoices" USING btree ("customer_id");
--> statement-breakpoint
CREATE POLICY "own_customers" ON "crm"."customers"
  AS PERMISSIVE FOR ALL TO public
  USING ("crm"."customers"."owner" = current_setting('app.owner', true))
  WITH CHECK ("crm"."customers"."owner" = current_setting('app.owner', true));
--> statement-breakpoint
CREATE POLICY "own_invoices" ON "crm"."invoices"
  AS PERMISSIVE FOR ALL TO public
  USING (exists (select 1 from "crm"."customers" where "crm"."customers"."id" = "crm"."invoices"."customer_id"))
  WITH CHECK (exists (select 1 from "crm"."customers" where "crm"."customers"."id" = "crm"."invoices"."customer_id"));
--> statement-breakpoint
CREATE POLICY "pending_insert" ON "crm"."invoices"
  AS RESTRICTIVE FOR INSERT TO public
  WITH CHECK ("crm"."invoices"."approved_at" is null and "crm"."invoices"."approved_by" is null);
--> statement-breakpoint
CREATE POLICY "pending_update" ON "crm"."invoices"
  AS RESTRICTIVE FOR UPDATE TO public
  USING ("crm"."invoices"."approved_at" is null and "crm"."invoices"."approved_by" is null)
  WITH CHECK (
    ("crm"."invoices"."approved_at" is null and "crm"."invoices"."approved_by" is null)
    or (
      (current_setting('app.user_role', true) = 'ADMIN')
      and ("crm"."invoices"."approved_by" = current_setting('app.owner', true) and "crm"."invoices"."approved_at" is not null)
    )
  );
--> statement-breakpoint
CREATE POLICY "pending_delete" ON "crm"."invoices"
  AS RESTRICTIVE FOR DELETE TO public
  USING ("crm"."invoices"."approved_at" is null);
--> statement-breakpoint
REVOKE INSERT, UPDATE ON crm.invoices FROM app_user;
--> statement-breakpoint
GRANT
  INSERT (customer_id, title, amount, issued_on),
  UPDATE (customer_id, title, amount, issued_on, approved_at, approved_by)
  ON crm.invoices TO app_user;
--> statement-breakpoint
COMMENT ON COLUMN crm.invoices.approved_at IS '@behavior -insert -update';
--> statement-breakpoint
COMMENT ON COLUMN crm.invoices.approved_by IS '@behavior -insert -update';
