"use client";

import { Check } from "lucide-react";
import { useMemo } from "react";
import { sampleView } from "@/features/home/nextShift/model";
import { CARD_STYLES, DEFAULT_CARD_STYLE, isCardStyle } from "@/features/home/nextShift/styles";
import { setPreference, usePreference } from "@/lib/preferences";

/**
 * Settings › Customize: how the app looks to you, beyond the theme. Today the next-shift
 * card on Home; more choices join here as their own groups. Each style is drawn for real
 * with a sample shift (in your theme), but can't be pressed — picking it is the only action.
 * Saved on this browser, like the theme.
 */
export function Customize() {
  const saved = usePreference("nextShiftCard");
  const chosen = isCardStyle(saved) ? saved : DEFAULT_CARD_STYLE;
  const sample = useMemo(() => sampleView(), []);

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">Next shift on Home</legend>
      <p className="mb-4 text-sm text-pretty text-muted-foreground">Twenty-one styles with the same facts and buttons — pick the one you read fastest.</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-4">
        {CARD_STYLES.map(({ id, name, description, Card }) => {
          const on = id === chosen;
          return (
            <label key={id} className={`group relative flex cursor-pointer flex-col gap-3 rounded-2xl p-3 transition-[background-color,box-shadow] duration-150 ease-out ${on ? "bg-primary/8 ring-2 ring-primary" : "ring-1 ring-border pointer-fine:hover:bg-hover"}`}>
              <input type="radio" name="next-shift-card" value={id} checked={on} onChange={() => setPreference("nextShiftCard", id)} className="peer sr-only" />
              <span className="flex items-start gap-2.5">
                <span aria-hidden className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${on ? "bg-primary text-primary-foreground" : "ring-2 ring-border ring-inset"}`}>
                  {on && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {name}
                    {id === DEFAULT_CARD_STYLE && <span className="ml-1.5 text-xs font-medium text-muted-foreground">Default</span>}
                  </span>
                  <span className="block text-xs text-pretty text-muted-foreground">{description}</span>
                </span>
              </span>
              {/* A real drawing, not a picture: inert, so its buttons can't be pressed or focused here */}
              <span inert className="pointer-events-none block @container">
                <Card view={sample} preview />
              </span>
              <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-primary ring-offset-2 ring-offset-background opacity-0 peer-focus-visible:opacity-100" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
