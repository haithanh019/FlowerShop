import { getBackendClient } from "@/lib/api/server-client";
import { handleSession } from "@/lib/auth/session-bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  return handleSession(request, getBackendClient, process.env.AUTH_APP_ORIGIN);
}
