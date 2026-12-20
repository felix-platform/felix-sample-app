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

const envDir = fileURLToPath(new URL("../../", import.meta.url));
const envPrefix = ["VITE_FELIX_IDP_CLIENT_ID", "VITE_FELIX_IDP_ISSUER"];

export default defineConfig(({ command, mode, isPreview }) => {
  const config = { plugins: [react(), tailwindcss()], envDir, envPrefix };
  const env = loadEnv(mode, envDir, [...envPrefix, "APP_ORIGIN"]);
  if (!isPreview) {
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(env.VITE_FELIX_IDP_CLIENT_ID ?? "")) {
      throw Error(
        "Set VITE_FELIX_IDP_CLIENT_ID to the public ID issued by Felix Auth",
      );
    }
    const issuer = env.VITE_FELIX_IDP_ISSUER;
    const auth = issuer && URL.canParse(issuer) ? new URL(issuer) : null;
    const local =
      auth?.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(auth.hostname) &&
      !!auth.port;
    if (
      !auth ||
      issuer !== auth.origin ||
      (auth.protocol !== "https:" && !local)
    ) {
      throw Error(
        "Set VITE_FELIX_IDP_ISSUER to the Felix Auth origin without a trailing slash",
      );
    }
  }
  if (command === "build") return config;

  // Keep dev and preview on the exact loopback URL entered in Felix Auth.
  const { APP_ORIGIN } = env;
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
  return { ...config, server, preview: server };
});
