import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/content/site";
import { tools } from "@/content/tools";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/tools/"), lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/about/"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    ...tools.map((tool) => ({
      url: absoluteUrl(`/tools/${tool.slug}/`),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
