import { parseApiDateTime } from "@/utils/date-time";

// The time of the newest message already announced in this tab, so a reload does not announce it
// again. Only a time is kept, never a name or a message.
const memory = new Map();

export function isNewAlert(accountId, createdAt) {
  const key = `flowershop:chat-seen:${accountId}`;
  const time = parseApiDateTime(createdAt).getTime();
  let seen = memory.get(key) ?? 0;
  try {
    seen = Math.max(seen, Number(window.sessionStorage.getItem(key)) || 0);
    if (time > seen) window.sessionStorage.setItem(key, String(time));
  } catch {
    // The browser may refuse storage; memory still covers this page.
  }
  if (time <= seen) return false;
  memory.set(key, time);
  return true;
}
