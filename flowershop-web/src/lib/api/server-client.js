import "server-only";
import { getServerEnv } from "@/lib/config/server-env";
import { createBackendClient } from "./backend-transport";

export function getBackendClient() {
  const { backendApiUrl } = getServerEnv();
  return createBackendClient(backendApiUrl);
}
