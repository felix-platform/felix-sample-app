import config from "../../../felix.config.ts";
import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { seedDemo } from "./demo.ts";
import { seedMasters } from "./masters.ts";

const { values } = parseArgs({
  options: { "masters-only": { type: "boolean" } },
});
const db = drizzle(config.dbCredentials.url);
try {
  await db.transaction(async (tx) => {
    await seedMasters(tx);
    if (!values["masters-only"]) await seedDemo(tx);
  });
} finally {
  await db.$client.end();
}
