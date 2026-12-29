ALTER TABLE "movies" DROP CONSTRAINT "movies_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "movies" ADD CONSTRAINT "movies_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Hand-added: remove duplicate reviews of a user (keep the newest, tie-break by id) so the unique index below can be created.
DELETE FROM "reviews" r USING "reviews" n
WHERE r."user_id" IS NOT NULL AND r."user_id" = n."user_id"
  AND (r."created_at" < n."created_at" OR (r."created_at" = n."created_at" AND r."id" < n."id"));--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_user_id_unique" ON "reviews" USING btree ("user_id");