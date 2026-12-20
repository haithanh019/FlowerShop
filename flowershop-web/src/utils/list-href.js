// List filters live in the URL. Empty filters and the first page are left out.
export function buildListHref(path, { page = 1, ...filters } = {}) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") query.set(name, String(value));
  }
  if (page > 1) query.set("page", String(page));
  return query.size ? `${path}?${query}` : path;
}

// Filter values typed into the URL by hand are ignored unless they are usable.
export function parseChoice(value, choices) {
  return Object.values(choices).find((choice) => String(choice) === value);
}

export function parseText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) || undefined : undefined;
}
