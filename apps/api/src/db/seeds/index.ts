import config from "../../../felix.config.ts";
import { drizzle } from "drizzle-orm/node-postgres";
import { seedDemo } from "./demo.ts";
import { seedMasters } from "./masters.ts";

const db = drizzle(config.dbCredentials.url);
try {
  await db.transaction(async (tx) => {
    await seedMasters(tx);
    await seedDemo(tx);
  });
} finally {
  await db.$client.end();
}
