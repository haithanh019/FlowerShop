import { handleChatEvents } from "@/lib/api/chat-events-bff";
import { getServerEnv } from "@/lib/config/server-env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request) {
  return handleChatEvents(request, getServerEnv().backendApiUrl, process.env.AUTH_APP_ORIGIN);
}
