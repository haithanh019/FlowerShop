// The Backend builds a code from a 32-digit id. Its first 8 digits are enough to tell orders apart
// and to find one in the administration, which searches for a part of the code.
export function shortenOrderCodes(text) {
  return text.replace(/\bFS-([0-9a-f]{8})[0-9a-f]{24}\b/gi, (_, id) => `FS-${id.toUpperCase()}`);
}
