import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

// Example app-specific table.
// Better Auth manages its own user/session/account tables automatically.
// Use this for app data that extends beyond auth (e.g. profiles, preferences).
export const profiles = pgTable("profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull(), // references Better Auth's user.id
  bio: text("bio"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
