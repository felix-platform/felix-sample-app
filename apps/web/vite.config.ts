import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
const cert = fileURLToPath(
  new URL("../../.local-tls/cert.pem", import.meta.url),
);
const https =
  process.env.LOCAL_HTTPS === "1" && existsSync(cert)
    ? {
        cert: readFileSync(cert),
        key: readFileSync(new URL("../../.local-tls/key.pem", import.meta.url)),
      }
    : undefined;
const api = `http://127.0.0.1:${process.env.API_PORT ?? 4080}`;
const proxy = {
  "/auth": api,
  "/graphql": api,
};

export default defineConfig(({ command }) => {
  const plugins = [react(), tailwindcss()];
  if (command === "build") return { plugins };

  // Keep dev and preview on the exact loopback URL entered in Felix Auth.
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const { APP_ORIGIN } = loadEnv("development", root, "APP_ORIGIN");
  const url = new URL(APP_ORIGIN ?? "http://127.0.0.1:5173");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || !url.port) {
    throw Error(
      "Use a loopback APP_ORIGIN with an explicit port for local development",
    );
  }
  const server = {
    host: url.hostname,
    port: Number(url.port),
    strictPort: true,
    https,
    proxy,
  };
  return { plugins, server, preview: server };
});
