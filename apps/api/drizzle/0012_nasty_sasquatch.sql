CREATE TABLE "session_deck" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"source_page" integer NOT NULL,
	"tmdb_id" integer NOT NULL,
	"title" varchar(255) NOT NULL,
	"poster_path" varchar(255),
	"overview" varchar(1000),
	"vote_average" double precision,
	"release_date" varchar(10),
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "swipes_session_tmdb_user_idx";--> statement-breakpoint
ALTER TABLE "session_deck" ADD CONSTRAINT "session_deck_session_id_pair_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."pair_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "session_deck_session_position_unique" ON "session_deck" USING btree ("session_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "session_deck_session_tmdb_unique" ON "session_deck" USING btree ("session_id","tmdb_id");--> statement-breakpoint
-- Hand-added: remove duplicate rows (keep the oldest per key, tie-break by id) so the unique indexes below can be created.
DELETE FROM "pair_matches" WHERE "id" IN (
	SELECT "id" FROM (
		SELECT "id", row_number() OVER (PARTITION BY "session_id", "tmdb_id" ORDER BY "matched_at", "id") AS rn
		FROM "pair_matches"
	) d WHERE d.rn > 1
);--> statement-breakpoint
DELETE FROM "swipes" WHERE "id" IN (
	SELECT "id" FROM (
		SELECT "id", row_number() OVER (PARTITION BY "session_id", "user_id", "tmdb_id" ORDER BY "created_at", "id") AS rn
		FROM "swipes"
	) d WHERE d.rn > 1
);--> statement-breakpoint
CREATE UNIQUE INDEX "pair_matches_session_tmdb_unique" ON "pair_matches" USING btree ("session_id","tmdb_id");--> statement-breakpoint
CREATE UNIQUE INDEX "swipes_session_user_tmdb_unique" ON "swipes" USING btree ("session_id","user_id","tmdb_id");