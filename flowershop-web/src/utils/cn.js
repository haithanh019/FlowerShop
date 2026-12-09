// Join class strings; this intentionally does not merge conflicting Tailwind utilities.
export function cn(...classes) {
  return classes.filter((value) => typeof value === "string" && value.trim()).join(" ");
}
