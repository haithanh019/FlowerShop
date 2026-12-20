import { requestAccountAction } from "./account-client";

export function requestRegistration(input, { signal } = {}, transportOptions) {
  return requestAccountAction(
    "register",
    input,
    { signal, flag: "registered", successStatus: 201 },
    transportOptions,
  );
}
