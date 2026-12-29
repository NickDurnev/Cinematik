DROP INDEX "movies_user_id_idb_id_unique";--> statement-breakpoint
ALTER TABLE "movies" ADD COLUMN "media_type" "media_type" DEFAULT 'movie' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "movies_user_id_media_type_idb_id_unique" ON "movies" USING btree ("user_id","media_type","idb_id");