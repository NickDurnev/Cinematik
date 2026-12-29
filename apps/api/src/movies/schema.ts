import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { users } from "@/auth/schema";
import { mediaTypeEnum } from "@/pairs/schema";
import { numericNumber, timestamps } from "@/utils/columns";

export const categoryEnum = pgEnum("category", ["favorites", "watched"]);

export const movies = pgTable(
  "movies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    idb_id: integer("idb_id").notNull(),
    media_type: mediaTypeEnum("media_type").notNull().default("movie"),
    poster_path: varchar("poster_path", { length: 255 }),
    category: categoryEnum("category").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    vote_average: numericNumber("vote_average").notNull(),
    genres: jsonb("genres").$type<{ id: string; name: string }[]>().notNull(),
    release_date: varchar("release_date", { length: 10 }).notNull(),
    tagline: varchar("tagline", { length: 255 }),
    runtime: integer("runtime"),
    budget: integer("budget"),
    overview: text("overview").notNull(),
    ...timestamps,
  },
  t => {
    return {
      moviesUserCategoryIdx: index("movies_user_id_category_idx").on(
        t.user_id,
        t.category,
      ),
      moviesUserMediaTypeIdbIdUnique: uniqueIndex(
        "movies_user_id_media_type_idb_id_unique",
      ).on(t.user_id, t.media_type, t.idb_id),
    };
  },
);

export type Movie = typeof movies.$inferSelect;

export type UserMovieId = Pick<
  Movie,
  "id" | "idb_id" | "category" | "media_type"
>;
