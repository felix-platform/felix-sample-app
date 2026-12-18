import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import config from "../../felix.config.ts";
import { seedMasters } from "./seeds/masters.ts";

const admin = new URL(config.dbCredentials.url);
const runtime = new URL(process.env.RUNTIME_DATABASE_URL!);
if (
  runtime.username !== "felix_runtime" ||
  !/^[A-Za-z0-9]{40}$/.test(runtime.password) ||
  runtime.host !== admin.host ||
  runtime.pathname !== admin.pathname ||
  runtime.username === admin.username
) {
  throw Error("Invalid runtime database target");
}

const db = drizzle(admin.href);
try {
  await db.transaction(async (tx) => {
    await seedMasters(tx);
    const role = await tx.execute(
      sql`select 1 from pg_roles where rolname = 'felix_runtime'`,
    );
    if (!role.rowCount) {
      await tx.execute(sql`create role felix_runtime login noinherit`);
    }

    const password = await tx.execute<{ statement: string }>(
      sql`select format('alter role felix_runtime password %L', ${runtime.password}::text) as statement`,
    );
    await tx.execute(sql.raw(password.rows[0]!.statement));
    await tx.execute(sql`
      grant app_user to felix_runtime with inherit false, set true;
      grant usage on schema crm, dbos to felix_runtime;
      grant select on crm.users, crm.roles to felix_runtime;
      grant select, insert, update, delete on all tables in schema dbos to felix_runtime;
      grant usage, select, update on all sequences in schema dbos to felix_runtime
    `);
  });
} catch {
  throw Error("Could not initialize master data and the runtime database role");
} finally {
  await db.$client.end();
}
