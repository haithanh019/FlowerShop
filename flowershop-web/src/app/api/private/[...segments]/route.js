import { handlePrivateBff } from "@/lib/api/private-bff";
import { getBackendClient } from "@/lib/api/server-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request, { params }) {
  const { segments } = await params;
  return handlePrivateBff(request, segments, getBackendClient, process.env.AUTH_APP_ORIGIN);
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
