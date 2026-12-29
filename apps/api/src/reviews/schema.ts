import { pgTable, text, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";

import { users } from "@/auth/schema";
import { timestamps } from "@/utils/columns";

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    text: text("text").notNull(),
    rating: varchar("rating", { length: 5 }).notNull(),
    ...timestamps,
  },
  t => {
    return {
      reviewsUserIdUnique: uniqueIndex("reviews_user_id_unique").on(t.user_id),
    };
  },
);

export type Review = typeof reviews.$inferSelect;
