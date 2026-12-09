import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", "/about", "/help", "/privacy", "/terms", "/imprint"], disallow: ["/admin", "/api/", "/join/"] },
      // Search and AI crawlers are welcome to read the public pages.
      { userAgent: ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended"], allow: ["/about", "/help", "/privacy", "/terms", "/imprint", "/"], disallow: ["/admin", "/api/", "/join/"] },
    ],
    sitemap: "https://rupel.app/sitemap.xml",
    host: "https://rupel.app",
  };
}
