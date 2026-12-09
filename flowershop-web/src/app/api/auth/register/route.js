import { getAuthService } from "@/features/auth/auth.service";
import { handleRegistration } from "@/features/auth/register-bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return handleRegistration(request, getAuthService, process.env.AUTH_APP_ORIGIN);
}
