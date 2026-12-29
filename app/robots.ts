import type { MetadataRoute } from "next";

const baseUrl = "https://cloudence.chefu.co.za";

export default function robots(): MetadataRoute.Robots {
  const publicRules = {
    allow: "/",
    disallow: ["/monitoring", "/api/"],
  };

  return {
    rules: [
      { userAgent: "*", ...publicRules },

      // Search discovery: allow the crawlers used by AI answer engines.
      { userAgent: "OAI-SearchBot", ...publicRules },
      { userAgent: "PerplexityBot", ...publicRules },
      { userAgent: "Claude-SearchBot", ...publicRules },
      { userAgent: "Claude-User", ...publicRules },
      { userAgent: "Googlebot", ...publicRules },
      { userAgent: "Bingbot", ...publicRules },

      // Model-training crawlers: opt out while keeping search discovery enabled.
      { userAgent: "GPTBot", disallow: "/" },
      { userAgent: "Google-Extended", disallow: "/" },
      { userAgent: "ClaudeBot", disallow: "/" },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
