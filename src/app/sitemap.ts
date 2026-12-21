import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { catalogPaths } from "@/lib/public-pages";
import { siteUrl } from "@/lib/brand";
import { databaseConfigured } from "@/server/db";
import { publicCatalog, publicTezSettings } from "@/server/settings";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (databaseConfigured()) await connection();
  const [list, tez] = await Promise.all([publicCatalog(), publicTezSettings()]);
  return catalogPaths(list, tez.enabled).map((path) => ({
    url: new URL(path, siteUrl).href,
  }));
}
