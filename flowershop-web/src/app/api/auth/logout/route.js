import { handleLogout } from "@/features/auth/logout-bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return handleLogout(request, process.env.AUTH_APP_ORIGIN);
}
