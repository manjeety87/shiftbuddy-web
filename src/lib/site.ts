import type { Metadata, MetadataRoute } from "next";

// The public website: its address, whether it is open, and its pages. No imports that run, so
// next.config.ts and the e2e checks can load this file too.

type Env = Record<string, string | undefined>;

/**
 * MARKETING_OPEN=true shows the website. Without it every public address still goes to the app,
 * so unfinished pages can ship.
 * NEXT_PUBLIC_SITE_URL is the real domain, set only on the live site. Search engines are let in
 * only where both are set: the dev copy is a production deployment of its own Vercel project,
 * so VERCEL_ENV can't tell the two apart.
 */
export const siteState = (env: Env) => {
  const open = env.MARKETING_OPEN === "true";
  const given = env.NEXT_PUBLIC_SITE_URL?.trim();
  const url = given ? new URL(given).origin : null; // a malformed address fails the build
  return { open, url, indexable: open && !!url };
};
export type SiteState = ReturnType<typeof siteState>;

export interface SitePage {
  path: string;
  /** What the tab and search results show; the layout adds "· ShiftBuddy", except on the home page */
  title: string;
  description: string;
  /** The day its content last really changed ("2026-12-20"), by hand. Missing: not finished, so noindex and not in the sitemap. */
  ready?: string;
}

export const SITE_PAGES = [
  { path: "/", title: "ShiftBuddy: every shift from every job, in one place", description: "Add your shifts or scan a photo of your schedule. See when jobs clash, when to leave and what you’ll earn." },
  { path: "/features", title: "Features", description: "What ShiftBuddy does: shifts from every job in one calendar, schedule scanning, clash alerts, leave times and pay estimates." },
  { path: "/pricing", title: "Pricing", description: "ShiftBuddy is free during early access." },
  { path: "/faq", title: "Questions and answers", description: "Answers about using ShiftBuddy: cost, phones, several jobs, sharing and schedule photos." },
  { path: "/privacy", title: "Privacy", description: "What ShiftBuddy stores about you, and why." },
  { path: "/terms", title: "Terms", description: "The terms for using ShiftBuddy." },
  { path: "/contact", title: "Contact", description: "How to reach the people who make ShiftBuddy." },
  { path: "/teams", title: "ShiftBuddy for teams", description: "A version of ShiftBuddy for teams is planned." },
] as const satisfies readonly SitePage[];
export type SitePath = (typeof SITE_PAGES)[number]["path"];

const addressOf = (url: string, path: string) => `${url}${path}`;

/** A page's head: title, description, its one address, and what a shared link shows. */
export const metadataFor = ({ path, title, description, ready }: SitePage, { url }: SiteState): Metadata => ({
  title: path === "/" ? { absolute: title } : title,
  description,
  ...(url && { alternates: { canonical: addressOf(url, path) } }),
  openGraph: { type: "website", siteName: "ShiftBuddy", locale: "en_CA", title, description, ...(url && { url: addressOf(url, path) }) },
  twitter: { card: "summary_large_image", title, description },
  ...(!ready && { robots: { index: false, follow: true } }),
});

export const pageMetadata = (path: SitePath): Metadata => metadataFor(SITE_PAGES.find((page) => page.path === path)!, siteState(process.env));

/** Only finished pages of a site search engines may see */
export const sitemapOf = (pages: readonly SitePage[], { url, indexable }: SiteState): MetadataRoute.Sitemap =>
  indexable && url ? pages.filter((page) => page.ready).map((page) => ({ url: addressOf(url, page.path), lastModified: page.ready })) : [];

/**
 * Only the API is closed to crawlers. The rest stays open on purpose: a crawler that may not
 * open a page never sees its noindex.
 */
export const robotsOf = ({ url, indexable }: SiteState): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/", disallow: "/api/" },
  ...(indexable && { sitemap: `${url}/sitemap.xml` }),
});

/** Who we are, for search engines. Needs the real address, so nothing until there is one. */
export const organizationMarkup = ({ url }: SiteState) =>
  url && {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${url}/#organization`, name: "ShiftBuddy", url: `${url}/`, logo: `${url}/apple-icon.png` },
      { "@type": "WebSite", "@id": `${url}/#website`, name: "ShiftBuddy", url: `${url}/`, inLanguage: "en-CA", publisher: { "@id": `${url}/#organization` } },
    ],
  };
