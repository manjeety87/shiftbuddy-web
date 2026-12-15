"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { User } from "@/interfaces/user.d";
import { errorMessage } from "@/lib/api";
import type { PendingDeletion } from "@/interfaces/account.d";
import { pendingDeletionOf } from "@/lib/account";
import { googleLogin } from "@/lib/auth";
import { useResolvedMode } from "@/components/theme/useTheme";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
      renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

/**
 * "Continue with Google" — Google's own button, which hands back an ID token for
 * the backend to check. Shows nothing until a web client id is configured.
 */
export function GoogleButton({ onSignedIn, onError, onPendingDeletion }: { onSignedIn: (user: User) => void; onError: (message: string) => void; onPendingDeletion?: (pending: PendingDeletion) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const drawnWidth = useRef(0);
  const drawnTheme = useRef("");
  // Google's own dark button in dark mode: its light one is a white slab on a dark page
  const mode = useResolvedMode();
  const theme = mode === "dark" ? "filled_black" : "outline";
  // Read by draw(), which the resize watcher keeps from its first render (updated in the effect below)
  const themeRef = useRef(theme);

  // Google draws the button at a fixed width: as wide as the form allows, up to 320px, so a
  // 320px phone doesn't scroll sideways. Measured on the parent (this box is hidden at first).
  const draw = () => {
    const google = (window as unknown as { google?: GoogleIdentity }).google;
    if (!google || !holder.current) return;
    // Google's frame comes out up to ~18px wider than asked: ask for 20px less than the room
    const width = Math.max(200, Math.min(320, Math.floor(box.current?.parentElement?.clientWidth ?? 340) - 20));
    const current = themeRef.current;
    if (width === drawnWidth.current && current === drawnTheme.current) return;
    drawnWidth.current = width;
    drawnTheme.current = current;
    google.accounts.id.renderButton(holder.current, { theme: current, size: "large", shape: "pill", text: "continue_with", width });
  };

  // Drawn again when that room changes (a phone turned, a window narrowed)
  useEffect(() => {
    const parent = box.current?.parentElement;
    if (!ready || !parent) return;
    const watcher = new ResizeObserver(() => draw());
    watcher.observe(parent);
    return () => watcher.disconnect();
  }, [ready]);

  // The theme changed (Settings, or the device went dark): draw the matching button
  useEffect(() => {
    themeRef.current = theme;
    if (ready) draw();
  }, [ready, theme]);

  if (!CLIENT_ID) return null;

  const render = () => {
    const google = (window as unknown as { google?: GoogleIdentity }).google;
    if (!google || !holder.current) return;
    google.accounts.id.initialize({
      client_id: CLIENT_ID,
      callback: ({ credential }) => {
        googleLogin(credential)
          .then(onSignedIn)
          .catch((error) => {
            const pending = pendingDeletionOf(error);
            if (pending && onPendingDeletion) return onPendingDeletion(pending);
            onError(errorMessage(error, "Google sign-in didn’t work. Please try again."));
          });
      },
    });
    draw();
    setReady(true);
  };

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={render} />
      <div ref={box} className={ready ? "mt-5" : "hidden"}>
        <div className="mb-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        {/* Its width never holds the form open: the button is redrawn to fit instead */}
        {/* color-scheme light: Google's frame is a light page; a dark page around it would paint it an opaque white box */}
        <div ref={holder} className="flex justify-center overflow-hidden [color-scheme:light] [contain:inline-size]" />
      </div>
    </>
  );
}
