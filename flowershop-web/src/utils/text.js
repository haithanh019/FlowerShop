// "Bó hồng đỏ" becomes "bo-hong-do", the only form the Backend accepts in a link.
export function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Single-line summary cut at a word boundary, for example for a meta description.
export function truncateText(value, maxLength = 160) {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : maxLength - 1)}…`;
}
