"use client";

import { Buddy } from "@/components/Buddy";
import { Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Assistant } from "@/features/assistant/Assistant";
import { openAssistant, toggleAssistant, useAssistantOpen } from "@/features/assistant/assistantOpen";
import { updateProfile } from "@/lib/auth";
import { syncBuddy } from "@/lib/buddyAccount";
import { deviceTimeZone } from "@/lib/dateUtils";
import { useSession } from "@/lib/session";
import { closeAllSheets, openNewShift } from "@/lib/sheets";
import { LoadError, useLoadingStage } from "../ui/States";
import { BottomNav } from "./BottomNav";
import { CommandPalette } from "./CommandPalette";
import { SheetHost } from "./SheetHost";
import { Sidebar } from "./Sidebar";

/** Everything behind login. Waits for the session, and sends signed-out visitors to the login page. */
export function AppShell({ children }: { children: ReactNode }) {
  const { session, retry, setUser } = useSession();
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const isSignedIn = session.status === "signedIn";
  const assistant = useAssistantOpen();

  // The account learns this device's time zone (the weekly reminder goes out in it): once a visit, only when it differs
  const zoneSent = useRef(false);
  const accountZone = session.status === "signedIn" ? session.user.timeZone : undefined;
  useEffect(() => {
    if (!isSignedIn || zoneSent.current) return;
    zoneSent.current = true;
    const zone = deviceTimeZone();
    if (zone && zone !== accountZone)
      updateProfile({ timeZone: zone })
        .then(setUser)
        .catch(() => {
          // Not now; the next visit tries again
        });
  }, [isSignedIn, accountZone, setUser]);

  // Buddy looks the way the account says, on every device: as they sign in and whenever the account's choice changes
  const buddyFor = useRef("");
  const user = session.status === "signedIn" ? session.user : null;
  useEffect(() => {
    if (!user) return;
    const seen = [user.id, user.buddyLook, user.buddyLoading].join();
    if (buddyFor.current === seen) return;
    buddyFor.current = seen;
    syncBuddy(user)
      .then((updated) => updated && setUser(updated))
      .catch(() => {
        // Not moved up now: this browser keeps its pick, and saving it in Settings sends it again
      });
  }, [user, setUser]);

  useEffect(() => {
    if (session.status !== "anonymous") return;
    closeAllSheets();
    router.replace("/login");
  }, [session.status, router]);

  // Ctrl/⌘ K = search, Ctrl/⌘ J = the assistant, from anywhere. N = new shift — unless the person is typing or a panel is open.
  useEffect(() => {
    if (!isSignedIn) return;
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearching((value) => !value);
        return;
      }
      if (key === "j" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleAssistant();
        return;
      }
      const target = event.target as HTMLElement;
      const typing = target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (key !== "n" || event.metaKey || event.ctrlKey || event.altKey || typing || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      openNewShift();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isSignedIn]);

  if (session.status === "unreachable") {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <div className="w-full">
          <LoadError message="Can’t reach ShiftBuddy right now. Check your connection and try again." onRetry={retry} />
        </div>
      </div>
    );
  }

  if (session.status !== "signedIn") {
    return (
      <div role="status" aria-label="Loading" className="flex min-h-dvh items-center justify-center">
        <StartupLoading />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-30 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow-pop">
        Skip to content
      </a>
      <Sidebar onSearch={() => setSearching(true)} />
      {/* Bottom padding keeps the last row clear of the phone tab bar and the assistant button above it */}
      {/* Keyed by person: nothing one account loaded may still be on screen for the next */}
      <main key={session.user.id} id="content" className="mx-auto w-full max-w-[76rem] min-w-0 px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] sm:px-6 md:pb-12 lg:px-10">
        {children}
      </main>
      <BottomNav />
      {/* On a phone the assistant is a thumb away, just above the tabs; wider screens open it from the sidebar */}
      {!assistant.open && (
        <button
          type="button"
          aria-label="Ask Buddy"
          onClick={() => openAssistant()}
          className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex size-12 items-center justify-center rounded-full bg-card shadow-pop transition-[scale] duration-150 ease-out active:scale-90 md:hidden"
        >
          {/* Still: it sits over every page. The small mic says you can talk to it */}
          <Buddy mood="happy" size={38} className="[&_*]:animate-none!" />
          <span aria-hidden className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background">
            <Mic className="size-3" />
          </span>
        </button>
      )}
      <SheetHost />
      {searching && <CommandPalette onClose={() => setSearching(false)} />}
      {/* Keyed by person, like the page: one account’s conversation never shows for the next */}
      <Assistant key={`assistant-${session.user.id}`} />
    </div>
  );
}

/** The first screen while the session is checked: Buddy running, then words if it takes a while. */
function StartupLoading() {
  const stage = useLoadingStage();
  return (
    <div className="flex flex-col items-center text-center">
      <Buddy mood="loading" size={88} />
      {/* Height kept from the start, so Buddy doesn't move when the words come */}
      <p aria-live="polite" className={`mt-4 h-10 max-w-64 text-sm text-pretty text-muted-foreground transition-opacity duration-300 ${stage === "quick" ? "opacity-0" : "opacity-100"}`}>
        {stage === "verySlow" ? "Still loading… a slow connection can take a moment." : "Getting your shifts…"}
      </p>
    </div>
  );
}
