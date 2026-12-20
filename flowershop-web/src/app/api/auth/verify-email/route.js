import { handleAccountAction } from "@/features/auth/account-bff";
import { verifyEmailSchema } from "@/features/auth/auth.schema";
import { getAuthService } from "@/features/auth/auth.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return handleAccountAction(
    request,
    { schema: verifyEmailSchema, run: (...args) => getAuthService().verifyEmail(...args) },
    process.env.AUTH_APP_ORIGIN,
  );
}
