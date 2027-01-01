import type { MetadataRoute } from "next";
import { tools } from "@/lib/tools";
import { lastChanged, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const published = new Date(`${lastChanged}T00:00:00.000Z`);
  const core = ["/", "/tools", "/about", "/privacy", "/extension"];
  return [...core.map((path) => ({ url: `${siteUrl}${path}`, lastModified: published, changeFrequency: path === "/" ? "weekly" as const : "monthly" as const, priority: path === "/" ? 1 : path === "/tools" ? .9 : .6 })), ...tools.map((tool) => ({ url: `${siteUrl}${tool.route}`, lastModified: published, changeFrequency: "monthly" as const, priority: .8 }))];
}
