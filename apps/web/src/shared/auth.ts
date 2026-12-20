import { createManagedAuthClient } from "@felix/sdk/browser";

export const auth = createManagedAuthClient({
  onSessionChange: () => window.location.reload(),
});
