import { customType, timestamp } from "drizzle-orm/pg-core";

export const timestamps = {
  updated_at: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  created_at: timestamp("created_at").defaultNow().notNull(),
};

// A Postgres `numeric` column that the app reads as a JS number. The pg driver
// returns `numeric` as text, so a plain `numeric()` column reaches JSON as a string.
export const numericNumber = customType<{ data: number; driverData: string }>({
  dataType: () => "numeric",
  fromDriver: Number,
});
