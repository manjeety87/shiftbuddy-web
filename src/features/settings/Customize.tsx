"use client";

import { useMemo } from "react";
import { Buddy } from "@/components/Buddy";
import { BUDDY_LOADINGS, findBuddyLook } from "@/components/buddy/styles";
import { Button } from "@/components/ui/Button";
import { sampleView } from "@/features/home/nextShift/model";
import { CARD_STYLES, DEFAULT_CARD_STYLE, isCardStyle } from "@/features/home/nextShift/styles";
import { usePreference } from "@/lib/preferences";
import { openSheet } from "@/lib/sheets";

/**
 * Settings › Customize: how the app looks to you, beyond the theme. Buddy's look first
 * (BuddySheet), then the next-shift card on Home: the one you use, drawn with a sample
 * shift, and Change to pick another in a panel (twenty-one previews down this page were
 * eight phone screens of scrolling). The card is saved on this browser, like the theme; Buddy is on the account.
 */
export function Customize() {
  const saved = usePreference("nextShiftCard");
  const style = CARD_STYLES.find(({ id }) => id === (isCardStyle(saved) ? saved : DEFAULT_CARD_STYLE))!;
  const sample = useMemo(() => sampleView(), []);

  return (
    <div className="flex flex-col gap-4">
      <BuddyChoice />
      <section aria-labelledby="customize-card-title" className="surface overflow-hidden">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <h3 id="customize-card-title" className="text-sm font-semibold">
              Next shift on Home
            </h3>
            <p className="text-xs text-pretty text-muted-foreground">
              <span className="font-medium text-foreground">{style.name}</span> — {style.description}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => openSheet({ kind: "cardStyle" })}>
            Change
          </Button>
        </div>
        {/* A real drawing, not a picture: inert, so its buttons can't be pressed or focused here */}
        <div className="border-t border-border bg-muted/40 p-3 sm:p-4">
          <div inert className="pointer-events-none mx-auto max-w-md @container">
            <style.Card view={sample} preview />
          </div>
        </div>
      </section>
    </div>
  );
}

/** Buddy: the look in use, in a few of its moods, and Change to pick another */
function BuddyChoice() {
  const look = findBuddyLook(usePreference("buddyLook"));
  const savedLoading = usePreference("buddyLoading");
  const loading = BUDDY_LOADINGS.find(({ id }) => id === savedLoading) ?? BUDDY_LOADINGS[0];
  return (
    <section aria-labelledby="customize-buddy-title" className="surface overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <h3 id="customize-buddy-title" className="text-sm font-semibold">
            Buddy
          </h3>
          <p className="text-xs text-pretty text-muted-foreground">
            <span className="font-medium text-foreground">{look.name}</span>, loading with {loading.name.toLowerCase()}. Buddy answers when you ask, and keeps you company when a page is empty, loading or done. The same on every device.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => openSheet({ kind: "buddy" })}>
          Change
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 border-t border-border bg-muted/40 px-3 py-4">
        {(["wave", "happy", "loading", "celebrate"] as const).map((mood) => (
          <Buddy key={mood} mood={mood} size={56} />
        ))}
      </div>
    </section>
  );
}
