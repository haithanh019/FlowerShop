import "server-only";
import { getBackendClient } from "@/lib/api/server-client";
import { createAuthService } from "./auth-service-core";

export function getAuthService() {
  return createAuthService(getBackendClient());
}
