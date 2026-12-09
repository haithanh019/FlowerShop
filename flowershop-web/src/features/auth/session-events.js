// This is a non-secret invalidation signal only, not persisted authentication state.
export const SESSION_CHANGE_KEY = "flowershop:session-change";

export function publishSessionChange() {
  try {
    window.localStorage.setItem(SESSION_CHANGE_KEY, "changed");
    window.localStorage.removeItem(SESSION_CHANGE_KEY);
  } catch {
    // Storage can be disabled. Focus/reconnect revalidation still works.
  }
}
