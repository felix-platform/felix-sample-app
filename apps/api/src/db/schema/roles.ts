import { text, uuid } from "drizzle-orm/pg-core";
import { db } from "../../../felix.config.ts";

export const roles = db.table("roles", {
  id: uuid().primaryKey().defaultRandom(),
  code: text().notNull().unique(),
});
