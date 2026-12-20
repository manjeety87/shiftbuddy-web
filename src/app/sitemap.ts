import { SITE_PAGES, siteState, sitemapOf } from "@/lib/site";

export default function sitemap() {
  return sitemapOf(SITE_PAGES, siteState(process.env));
}
