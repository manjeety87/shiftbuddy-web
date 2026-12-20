import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";
import { inter } from "@/lib/fonts";
import { DEFAULT_THEME, THEME_BOOT_SCRIPT } from "@/lib/themes";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "ShiftBuddy", template: "%s · ShiftBuddy" },
  description: "Every shift from every job in one place.",
  // The app and its sign-in pages are never search results; the website is (src/app/(marketing))
  robots: { index: false, follow: false },
};

// `cover` lets the bottom tab bar sit above the phone's home indicator
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script may change data-theme and data-mode before React hydrates
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      data-mode="light"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
