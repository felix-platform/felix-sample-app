#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { defineConfig } from "./index.ts";

const usage =
  "felix <start|worker|generate|migrate|codegen|export-schema> [--config path] [--name migration]";

function tool(cwd: string, name: string, args: string[]) {
  const path = [cwd, resolve(cwd, "../..")]
    .map((dir) => resolve(dir, "node_modules/.bin", name))
    .find(existsSync);
  if (!path) throw Error(name + " is not installed. Run npm ci.");
  execFileSync(process.execPath, [path, ...args], { cwd, stdio: "inherit" });
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      config: { type: "string" },
      name: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  const [command] = positionals;
  if (positionals.length !== 1 || (values.name && command !== "generate"))
    throw Error(usage);
  const file = resolve(
    values.config ??
      (existsSync("felix.config.ts")
        ? "felix.config.ts"
        : "apps/api/felix.config.ts"),
  );
  if (!existsSync(file)) throw Error("Configuration not found: " + file);
  const cwd = dirname(file);
  const env = resolve(cwd, "../../.env");
  if (existsSync(env)) process.loadEnvFile(env);
  if (command === "generate" || command === "migrate") {
    tool(cwd, "drizzle-kit", [
      command,
      "--config=" + basename(file),
      ...(values.name ? ["--name", values.name] : []),
    ]);
    const migration = resolve(cwd, "src/db/scripts/migrateDbos.ts");
    if (command === "migrate" && existsSync(migration))
      await import(pathToFileURL(migration).href);
    return;
  }
  if (
    command !== "start" &&
    command !== "worker" &&
    command !== "export-schema" &&
    command !== "codegen"
  )
    throw Error(usage);
  const config: ReturnType<typeof defineConfig> = (
    await import(pathToFileURL(file).href)
  ).default;
  await config.run(command === "codegen" ? "export-schema" : command, file);
  if (command === "codegen")
    tool(resolve(cwd, "../web"), "graphql-codegen", ["--config", "codegen.ts"]);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
