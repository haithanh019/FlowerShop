import { getAuthService } from "@/features/auth/auth.service";
import { handleLogin } from "@/features/auth/login-bff";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return handleLogin(request, getAuthService, process.env.AUTH_APP_ORIGIN);
}
