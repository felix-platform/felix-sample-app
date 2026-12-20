import { createAuthClient } from "@felix/sdk/browser";

export const auth = createAuthClient({
  issuer: import.meta.env.VITE_FELIX_ISSUER,
  clientId: import.meta.env.VITE_FELIX_CLIENT_ID,
  onSessionChange: () => window.location.reload(),
});
