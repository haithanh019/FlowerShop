// Single-line summary cut at a word boundary, for example for a meta description.
export function truncateText(value, maxLength = 160) {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : maxLength - 1)}…`;
}
