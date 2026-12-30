ALTER TABLE "users" ADD COLUMN "email_confirmed_once" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Hand-added: accounts that are confirmed now were confirmed at least one time.
UPDATE "users" SET "email_confirmed_once" = true WHERE "email_confirmed" = true;
