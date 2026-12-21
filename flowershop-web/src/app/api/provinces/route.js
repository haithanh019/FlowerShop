import { handleAreas } from "@/lib/api/areas";

export const runtime = "nodejs";

export function GET(request) {
  return handleAreas(request, process.env.VIETNAM_PROVINCES_API_URL || undefined);
}
