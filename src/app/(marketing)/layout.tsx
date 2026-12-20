import type { Metadata } from "next";
import { SiteFooter } from "@/features/marketing/SiteFooter";
import { SiteHeader } from "@/features/marketing/SiteHeader";
import { inter } from "@/lib/fonts";
import { siteState } from "@/lib/site";
import { DEFAULT_THEME, SITE_BOOT_SCRIPT } from "@/lib/themes";
import "../globals.css";

const { url } = siteState(process.env);

export const metadata: Metadata = {
  ...(url && { metadataBase: new URL(url) }),
  title: { default: "ShiftBuddy", template: "%s · ShiftBuddy" },
};

/**
 * The public website's own outer frame. It has none of the app's `Providers`, so these pages
 * never call the backend; going from here to the app is a full page load.
 */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" data-theme={DEFAULT_THEME} data-mode="light" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SITE_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans text-lg">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
