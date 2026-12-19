"use client";

import { scrollWithin } from "@/lib/scrollWithin";
import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { sampleView } from "@/features/home/nextShift/model";
import { CARD_STYLES, DEFAULT_CARD_STYLE, isCardStyle, type CardStyleId } from "@/features/home/nextShift/styles";
import { Sheet, type SheetHandle } from "@/components/ui/Sheet";
import { notify } from "@/lib/notify";
import { setPreference, usePreference } from "@/lib/preferences";

const SWIPE_PX = 48;

/**
 * Picking the next-shift card's style: one large live preview and the names to choose from,
 * instead of twenty-one previews down a page. A window with a pointer: the names in a list
 * on the left, the preview beside it. A phone: the names as a row of chips above the
 * preview (above, so they don't jump when a taller style comes in), and a swipe on the
 * preview steps through them, as a phone's clock-style picker does. Nothing changes on
 * Home until Save; Cancel leaves the style you had.
 */
export function CardStyleSheet({ onClose }: { onClose: () => void }) {
  const saved = usePreference("nextShiftCard");
  const current = isCardStyle(saved) ? saved : DEFAULT_CARD_STYLE;
  const [picked, setPicked] = useState<CardStyleId>(current);
  const sample = useMemo(() => sampleView(), []);
  const sheet = useRef<SheetHandle>(null);
  const index = CARD_STYLES.findIndex((style) => style.id === picked);
  const style = CARD_STYLES[index];

  // The chosen one in view when the panel opens, and whenever a swipe moves past the edge
  const chips = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const box of [chips.current, list.current]) {
      scrollWithin(box, box?.querySelector<HTMLElement>(`[data-style="${picked}"]`));
    }
  }, [picked]);

  const step = (by: number) => setPicked(CARD_STYLES[(index + by + CARD_STYLES.length) % CARD_STYLES.length].id);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (event: TouchEvent) => {
      touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    },
    onTouchEnd: (event: TouchEvent) => {
      const start = touch.current;
      touch.current = null;
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      // Sideways and far enough: a scroll up or down is left alone
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    },
  };

  const save = () => {
    setPreference("nextShiftCard", picked);
    notify.success("Card style saved", { description: `Home shows your next shift as ${style.name}.` });
    sheet.current?.dismiss();
  };

  const badge = (id: CardStyleId) => (id === current ? "In use" : id === DEFAULT_CARD_STYLE ? "Default" : null);

  return (
    <Sheet ref={sheet} title="Next Shift Card" onClose={onClose} wide action={{ onClick: save, disabled: picked === current }}>
      <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-6">
        {/* A window: every name at once, arrow keys move through them */}
        <div ref={list} role="radiogroup" aria-label="Card styles" className="-my-1 max-md:hidden">
          {CARD_STYLES.map(({ id, name, description }) => {
            const on = id === picked;
            return (
              <label key={id} data-style={id} className={`group flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-150 ease-out has-focus-visible:ring-2 has-focus-visible:ring-primary ${on ? "bg-primary/10" : "pointer-fine:hover:bg-hover"}`}>
                <input type="radio" name="card-style-list" value={id} checked={on} onChange={() => setPicked(id)} className="sr-only" />
                <span aria-hidden className={`mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full ${on ? "bg-primary text-primary-foreground" : "ring-2 ring-border ring-inset"}`}>
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="flex items-baseline gap-1.5 text-sm font-semibold">
                    <span className="truncate">{name}</span>
                    {badge(id) && <span className="shrink-0 text-2xs font-medium text-muted-foreground">{badge(id)}</span>}
                  </span>
                  <span className="line-clamp-2 block text-xs text-pretty text-muted-foreground">{description}</span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="min-w-0 md:sticky md:top-0 md:self-start">
          {/* A phone: the names as a row to swipe or tap, kept above the preview so they stay put */}
          <div ref={chips} role="radiogroup" aria-label="Card styles" className="-mx-5 mb-3 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:hidden">
            {CARD_STYLES.map(({ id, name }) => {
              const on = id === picked;
              return (
                <label key={id} data-style={id} className={`flex h-9 shrink-0 cursor-pointer snap-center items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out has-focus-visible:ring-2 has-focus-visible:ring-primary ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                  <input type="radio" name="card-style-chips" value={id} checked={on} onChange={() => setPicked(id)} className="sr-only" />
                  {name}
                </label>
              );
            })}
          </div>

          <div className="mb-3 flex items-baseline gap-2">
            <p className="min-w-0 flex-1 text-sm text-pretty text-muted-foreground">
              <span className="font-semibold text-foreground">{style.name}</span>
              {badge(picked) && <span className="text-xs"> · {badge(picked)}</span>} — {style.description}
            </p>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {index + 1} of {CARD_STYLES.length}
            </span>
          </div>

          {/* The card itself, drawn with a sample shift in your theme. Inert: its buttons are for Home */}
          <div {...swipe} className="rounded-[1.5rem] bg-muted/40 p-3 sm:p-4">
            <div inert className="pointer-events-none @container">
              <style.Card view={sample} preview />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground md:hidden">Swipe the card to see the next style</p>
        </div>
      </div>
    </Sheet>
  );
}
