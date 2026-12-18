"use client";

import { useEffect } from "react";

// The mark (BuddyMark, icon direction A) in the page's theme colours, as the tab's icon.
// The files (app/icon.svg, favicon.ico, apple-icon.png) stay the fixed Focus green: that's
// what bookmarks, search results and a phone's home screen keep, and what Safari shows
// (it doesn't redraw a swapped icon). Chrome, Edge and Firefox follow the theme.
const mark = (square: string, face: string, ink: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="23" fill="${square}"/><rect x="43" y="12" width="14" height="9" rx="3.5" fill="${face}"/><circle cx="50" cy="56" r="31" fill="${face}"/><rect x="48.5" y="28.5" width="3" height="6" rx="1.5" fill="${square}" opacity=".45"/><ellipse cx="40.5" cy="52" rx="3.8" ry="4.8" fill="${ink}"/><ellipse cx="59.5" cy="52" rx="3.8" ry="4.8" fill="${ink}"/><path d="M39 64.5Q50 73.5 61 64.5" fill="none" stroke="${ink}" stroke-width="4.2" stroke-linecap="round"/></svg>`;

/** A theme colour as #rrggbb: themes may be written in any CSS colour, an icon file wants plain hex */
const toHex = (context: CanvasRenderingContext2D, colour: string) => {
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000";
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
};

/** Keeps the tab's icon in the theme's colours: on load, on a theme or light/dark change, and if the head is redrawn. */
export function ThemeFavicon() {
  useEffect(() => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!context) return;
    let frame = 0;
    let last = "";
    const apply = () => {
      const style = getComputedStyle(document.documentElement);
      const read = (name: string) => toHex(context, style.getPropertyValue(name).trim() || "#000");
      const href = `data:image/svg+xml,${encodeURIComponent(mark(read("--primary"), read("--background"), read("--foreground")))}`;
      // rel="icon" only: the home-screen icon (apple-touch-icon) stays the file
      const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
      if (href === last && [...links].every((link) => link.href === href)) return;
      last = href;
      links.forEach((link) => {
        link.href = href;
        link.type = "image/svg+xml";
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };
    schedule();
    const onTheme = new MutationObserver(schedule);
    onTheme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-mode", "style"] });
    const onHead = new MutationObserver(schedule);
    onHead.observe(document.head, { childList: true });
    return () => {
      cancelAnimationFrame(frame);
      onTheme.disconnect();
      onHead.disconnect();
    };
  }, []);
  return null;
}
