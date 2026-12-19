"use client";

import { scrollWithin } from "@/lib/scrollWithin";
import { Check } from "lucide-react";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { Buddy, type BuddyMood } from "@/components/Buddy";
import { BUDDY_LOADINGS, BUDDY_LOOKS, DEFAULT_BUDDY_LOADING, DEFAULT_BUDDY_LOOK, findBuddyLook, isBuddyLoading, type BuddyLoadingId } from "@/components/buddy/styles";
import { FormError } from "@/components/ui/Field";
import { Sheet, type SheetHandle } from "@/components/ui/Sheet";
import { errorMessage } from "@/lib/api";
import { updateProfile } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { usePreference, setPreference } from "@/lib/preferences";
import { useSession } from "@/lib/session";

const SWIPE_PX = 48;

/** Every mood, with where the app shows it: the same in every look. */
export const BUDDY_MOMENTS: { mood: BuddyMood; label: string }[] = [
  { mood: "wave", label: "Hello" },
  { mood: "happy", label: "All good" },
  { mood: "sleep", label: "Day off" },
  { mood: "loading", label: "Loading" },
  { mood: "think", label: "Reading" },
  { mood: "worried", label: "Sorry" },
  { mood: "celebrate", label: "All set" },
];

/**
 * Picking Buddy's look and how it shows loading, like the next-shift card's picker: the
 * looks as a list (a window) or chips with a swipe (a phone), and every mood drawn live
 * in the look you're on, so you see Buddy as the app will show it. Nothing changes until
 * Save; Cancel keeps the Buddy you had.
 */
export function BuddySheet({ onClose }: { onClose: () => void }) {
  const savedLook = findBuddyLook(usePreference("buddyLook")).id;
  const savedLoadingRaw = usePreference("buddyLoading");
  const savedLoading = isBuddyLoading(savedLoadingRaw) ? savedLoadingRaw : DEFAULT_BUDDY_LOADING;
  const [look, setLook] = useState(savedLook);
  const [loading, setLoading] = useState<BuddyLoadingId>(savedLoading);
  const { setUser } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sheet = useRef<SheetHandle>(null);
  const index = BUDDY_LOOKS.findIndex((item) => item.id === look);
  const current = BUDDY_LOOKS[index];

  const chips = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const box of [chips.current, list.current]) scrollWithin(box, box?.querySelector<HTMLElement>(`[data-look="${look}"]`));
  }, [look]);

  const step = (by: number) => setLook(BUDDY_LOOKS[(index + by + BUDDY_LOOKS.length) % BUDDY_LOOKS.length].id);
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
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    },
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      // On the account, so every device matches; then here at once
      setUser(await updateProfile({ buddyLook: look, buddyLoading: loading }));
    } catch (failure) {
      setError(errorMessage(failure, "Couldn’t save your Buddy."));
      setBusy(false);
      return;
    }
    setPreference("buddyLook", look);
    setPreference("buddyLoading", loading);
    notify.success("Buddy saved", { description: `${current.name}, loading with ${BUDDY_LOADINGS.find((item) => item.id === loading)?.name}.` });
    sheet.current?.dismiss();
  };

  const badge = (id: string) => (id === savedLook ? "In use" : id === DEFAULT_BUDDY_LOOK ? "Default" : null);
  const changed = look !== savedLook || loading !== savedLoading;

  return (
    <Sheet ref={sheet} title="Your Buddy" onClose={onClose} wide isDirty={changed} action={{ onClick: save, busy, disabled: !changed }}>
      <FormError>{error}</FormError>
      <div className="md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6">
        <div ref={list} role="radiogroup" aria-label="Buddy looks" className="-my-1 max-md:hidden">
          {BUDDY_LOOKS.map(({ id, name, description }) => {
            const on = id === look;
            return (
              <label key={id} data-look={id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors duration-150 ease-out has-focus-visible:ring-2 has-focus-visible:ring-primary ${on ? "bg-primary/10" : "pointer-fine:hover:bg-hover"}`}>
                <input type="radio" name="buddy-look-list" value={id} checked={on} onChange={() => setLook(id)} className="sr-only" />
                <Buddy mood="idle" look={id} size={34} className="[&_*]:animate-none!" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-1.5 text-sm font-semibold">
                    <span className="truncate">{name}</span>
                    {badge(id) && <span className="shrink-0 text-2xs font-medium text-muted-foreground">{badge(id)}</span>}
                  </span>
                  <span className="line-clamp-1 block text-xs text-muted-foreground">{description}</span>
                </span>
                {on && <Check aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={3} />}
              </label>
            );
          })}
        </div>

        <div className="min-w-0 md:sticky md:top-0 md:self-start">
          <div ref={chips} role="radiogroup" aria-label="Buddy looks" className="-mx-5 mb-3 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:hidden">
            {BUDDY_LOOKS.map(({ id, name }) => {
              const on = id === look;
              return (
                <label key={id} data-look={id} className={`flex h-9 shrink-0 cursor-pointer snap-center items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out has-focus-visible:ring-2 has-focus-visible:ring-primary ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                  <input type="radio" name="buddy-look-chips" value={id} checked={on} onChange={() => setLook(id)} className="sr-only" />
                  {name}
                </label>
              );
            })}
          </div>

          <div className="mb-3 flex items-baseline gap-2">
            <p className="min-w-0 flex-1 text-sm text-pretty text-muted-foreground">
              <span className="font-semibold text-foreground">{current.name}</span>
              {badge(look) && <span className="text-xs"> · {badge(look)}</span>} — {current.description}
            </p>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {index + 1} of {BUDDY_LOOKS.length}
            </span>
          </div>

          {/* Every mood, live, in this look: what the app will show */}
          <div {...swipe} className="grid grid-cols-4 gap-2 rounded-[1.5rem] bg-muted/40 p-3 sm:p-4">
            {BUDDY_MOMENTS.map(({ mood, label }) => (
              <figure key={mood} className="flex flex-col items-center gap-1 rounded-xl bg-background/60 px-1 pt-2 pb-1.5">
                <Buddy mood={mood} look={look} loading={loading} size={60} />
                <figcaption className="text-2xs font-medium text-muted-foreground">{label}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground md:hidden">Swipe to see the next Buddy</p>

          <h3 className="mt-5 mb-1 text-sm font-semibold">While loading</h3>
          <p className="mb-2.5 text-xs text-muted-foreground">{BUDDY_LOADINGS.find((item) => item.id === loading)?.description}</p>
          <div role="radiogroup" aria-label="How Buddy shows loading" className="flex flex-wrap gap-2">
            {BUDDY_LOADINGS.map(({ id, name }) => {
              const on = id === loading;
              return (
                <label key={id} className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors duration-150 ease-out has-focus-visible:ring-2 has-focus-visible:ring-primary ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground pointer-fine:hover:bg-hover"}`}>
                  <input type="radio" name="buddy-loading" value={id} checked={on} onChange={() => setLoading(id)} className="sr-only" />
                  {name}
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
