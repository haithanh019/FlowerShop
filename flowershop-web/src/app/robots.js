import { connection } from "next/server";
import { getSiteOrigin } from "@/lib/seo/site-url";

export default async function robots() {
  await connection();
  const origin = getSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/account",
        "/cart",
        "/checkout",
        "/orders",
        "/reviews",
        "/notifications",
        "/messages",
      ],
    },
    ...(origin && { sitemap: `${origin}/sitemap.xml` }),
  };
}
