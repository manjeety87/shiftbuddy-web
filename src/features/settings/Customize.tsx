"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { sampleView } from "@/features/home/nextShift/model";
import { CARD_STYLES, DEFAULT_CARD_STYLE, isCardStyle } from "@/features/home/nextShift/styles";
import { usePreference } from "@/lib/preferences";
import { openSheet } from "@/lib/sheets";

/**
 * Settings › Customize: how the app looks to you, beyond the theme. Today the next-shift
 * card on Home: the one you use, drawn with a sample shift, and Change to pick another in
 * a panel (twenty-one previews down this page were eight phone screens of scrolling).
 * More choices join here as their own groups. Saved on this browser, like the theme.
 */
export function Customize() {
  const saved = usePreference("nextShiftCard");
  const style = CARD_STYLES.find(({ id }) => id === (isCardStyle(saved) ? saved : DEFAULT_CARD_STYLE))!;
  const sample = useMemo(() => sampleView(), []);

  return (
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
  );
}
