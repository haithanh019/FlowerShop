import { handleAccountAction } from "./account-bff";
import { registerSchema } from "./auth.schema";

// Account creation is not authentication.
export function handleRegistration(request, getService, configuredOrigin) {
  return handleAccountAction(
    request,
    {
      schema: registerSchema,
      run: (...args) => getService().register(...args),
      flag: "registered",
      successStatus: 201,
    },
    configuredOrigin,
  );
}
