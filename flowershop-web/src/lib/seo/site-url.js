// AUTH_APP_ORIGIN is already the canonical public origin of the deployment. Without it, no absolute
// URL is published: a guessed host would be worse for search engines than none.
export function getSiteOrigin(env = process.env) {
  const value = env.AUTH_APP_ORIGIN;
  return value && URL.canParse(value) && new URL(value).origin === value ? value : undefined;
}

export function canonicalUrl(path) {
  const origin = getSiteOrigin();
  return origin && { canonical: `${origin}${path}` };
}
