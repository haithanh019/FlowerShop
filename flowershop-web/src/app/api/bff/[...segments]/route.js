import { getBackendClient } from "@/lib/api/server-client";
import { handlePublicBff } from "@/lib/api/public-bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { segments } = await params;
  return handlePublicBff(request, segments, getBackendClient);
}
