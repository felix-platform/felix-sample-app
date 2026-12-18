import { text, uuid } from "drizzle-orm/pg-core";
import { crm } from "./namespace.ts";

export const roles = crm.table("roles", {
  id: uuid().primaryKey().defaultRandom(),
  code: text().notNull().unique(),
});
