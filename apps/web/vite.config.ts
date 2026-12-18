import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
const cert = fileURLToPath(
  new URL("../../.local-tls/cert.pem", import.meta.url),
);
const https = existsSync(cert)
  ? {
      cert: readFileSync(cert),
      key: readFileSync(new URL("../../.local-tls/key.pem", import.meta.url)),
    }
  : undefined;
const proxy = {
  "/auth": `http://127.0.0.1:${process.env.API_PORT ?? 4080}`,
  "/graphql": `http://127.0.0.1:${process.env.API_PORT ?? 4080}`,
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", strictPort: true, https, proxy },
  preview: { host: "127.0.0.1", strictPort: true, https, proxy },
});
