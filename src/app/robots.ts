import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/brand";
export const dynamic = "force-dynamic";

export default function robots():MetadataRoute.Robots {
  return { rules:[{ userAgent:"*",allow:"/",disallow:["/owner","/api/","/community/profile/"] }], sitemap:new URL("/sitemap.xml",siteUrl).href };
}

