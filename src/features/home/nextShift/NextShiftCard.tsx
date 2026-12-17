"use client";

import type { Shift } from "@/interfaces/shift.d";
import { usePreference } from "@/lib/preferences";
import { useNextShiftView } from "./model";
import { CARD_STYLES, DEFAULT_CARD_STYLE } from "./styles";

/** Home's next shift, in the style picked in Settings › Customize (Route first until one is). */
export function NextShiftCard({ shift, after, now, isClockedIn }: { shift: Shift; after?: Shift | null; now: number; isClockedIn: boolean }) {
  const chosen = usePreference("nextShiftCard");
  const view = useNextShiftView({ shift, now, isClockedIn, after });
  const { Card } = CARD_STYLES.find((style) => style.id === chosen) ?? CARD_STYLES.find((style) => style.id === DEFAULT_CARD_STYLE)!;
  // Docked: pinned to the bottom of the screen, so nothing sits in Home's flow (Home leaves room at the bottom)
  if (chosen === "docked") return <Card view={view} />;
  return (
    // The container the card's layout reads: its own width, not the page's. It fills its row,
    // so beside Home's Today column there is no hole under it
    <div className="@container mb-7 flex flex-col *:flex-1">
      <Card view={view} />
    </div>
  );
}
