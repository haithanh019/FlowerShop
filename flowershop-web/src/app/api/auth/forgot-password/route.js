import { handleAccountAction } from "@/features/auth/account-bff";
import { forgotPasswordSchema } from "@/features/auth/auth.schema";
import { getAuthService } from "@/features/auth/auth.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  return handleAccountAction(
    request,
    { schema: forgotPasswordSchema, run: (...args) => getAuthService().forgotPassword(...args) },
    process.env.AUTH_APP_ORIGIN,
  );
}
