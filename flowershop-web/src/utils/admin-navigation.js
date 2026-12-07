import { isActivePath } from "./navigation";

// The dashboard is an exact-match route, not a parent navigation item.
export function isActiveAdminPath(pathname, href) {
  return href === "/admin" ? pathname === href : isActivePath(pathname, href);
}
