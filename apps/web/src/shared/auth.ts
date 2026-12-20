import { createAuthClient } from "@felix/sdk/browser";

export const auth = createAuthClient({
  clientId: import.meta.env.VITE_FELIX_IDP_CLIENT_ID,
  issuer: import.meta.env.VITE_FELIX_IDP_ISSUER,
  onSessionChange: () => window.location.reload(),
});
