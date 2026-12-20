import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
const cert = fileURLToPath(
  new URL("../../.local-tls/cert.pem", import.meta.url),
);
// Development always uses the HTTP loopback registered by the SDK.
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

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", strictPort: true, https, proxy },
  preview: { port: 5173 }, // Use the same registered origin as the dev server.
});
