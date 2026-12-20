import { isIP } from "node:net";

// The address of the customer, for the sign-in limits of the Backend. The last entry was added by
// the server in front of this one; everything before it can be invented by the visitor.
export function getClientAddress(request) {
  const last = request.headers.get("x-forwarded-for")?.split(",").at(-1).trim();
  return last && isIP(last) ? last : undefined;
}
