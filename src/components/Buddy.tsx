"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { usePreference } from "@/lib/preferences";
import { DEFAULT_BUDDY_LOADING, findBuddyLook, isBuddyLoading, type BuddyLoadingId } from "./buddy/styles";

export type BuddyMood = "idle" | "happy" | "wave" | "celebrate" | "sleep" | "think" | "worried" | "loading";

// The whole body bobs, jumps or breathes depending on the mood
const MOTION: Record<Exclude<BuddyMood, "loading">, string> = {
  idle: "sb-float",
  happy: "sb-float",
  wave: "sb-float",
  celebrate: "sb-jump",
  sleep: "sb-breathe",
  think: "sb-float",
  worried: "sb-float",
};
// Loading moves the body its own way (Settings › Customize)
const LOADING_MOTION: Record<BuddyLoadingId, string> = { sweep: "sb-hop", look: "sb-float", dots: "sb-float", rock: "sb-rock", bounce: "sb-bounce" };

/**
 * Buddy, the stopwatch with a face (docs/BUDDY_PLAN.md), or the look picked in Settings ›
 * Customize (`buddy/styles.tsx`): every look has the same face and moods. Only for empty, waiting and
 * done moments, always next to words that say the same thing, so it is hidden from
 * screen readers. Colours come from the theme, so it follows all themes in light and
 * dark. Keyframes are in globals.css (`sb-*`) and stop under reduced motion, which
 * leaves the finished pose. `interactive`: the eyes follow the pointer a little and a
 * tap makes it bounce; a toy, never a control.
 */
export function Buddy({
  mood = "idle",
  size = 96,
  interactive = false,
  className = "",
  look: lookId,
  loading: loadingId,
}: {
  mood?: BuddyMood;
  size?: number;
  interactive?: boolean;
  className?: string;
  /** Which Buddy; the one picked in Settings › Customize when left out (previews pass it) */
  look?: string;
  /** How it shows loading; the picked one when left out */
  loading?: BuddyLoadingId;
}) {
  const [eyes, setEyes] = useState({ x: 0, y: 0 });
  const [pokes, setPokes] = useState(0);
  const savedLook = usePreference("buddyLook");
  const savedLoading = usePreference("buddyLoading");
  const style = findBuddyLook(lookId ?? savedLook);
  const loading: BuddyLoadingId = loadingId ?? (isBuddyLoading(savedLoading) ? savedLoading : DEFAULT_BUDDY_LOADING);
  const motion = mood === "loading" ? LOADING_MOTION[loading] : MOTION[mood];

  const lookable = interactive && (mood === "idle" || mood === "wave" || mood === "worried");
  // Thinking looks up and to the side; the others look at the pointer, at most 3 units of 120
  const eyeX = mood === "think" ? 2.5 : lookable ? eyes.x : 0;
  const eyeY = mood === "think" ? -2.5 : lookable ? eyes.y : 0;
  const openEyes = mood === "idle" || mood === "wave" || mood === "think" || mood === "worried" || mood === "loading";
  const smiles = mood === "idle" || mood === "wave" || mood === "loading" || mood === "happy";
  const cheeks = smiles || mood === "celebrate";
  // Happy and celebrating close their eyes in two smiling arcs
  const arcEyes = mood === "celebrate" || mood === "happy";

  const look = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.max(-1, Math.min(1, value)) * 3;
    setEyes({ x: clamp((event.clientX - (box.left + box.width / 2)) / (box.width / 2)), y: clamp((event.clientY - (box.top + box.height / 2)) / (box.height / 2)) });
  };

  const ink = "var(--foreground)";

  return (
    <span
      aria-hidden
      data-buddy={mood}
      data-look={style.id}
      className={`inline-block shrink-0 select-none ${interactive ? "cursor-pointer [-webkit-tap-highlight-color:transparent]" : ""} ${className}`}
      style={{ width: size, height: size }}
      onPointerMove={lookable ? look : undefined}
      onPointerLeave={lookable ? () => setEyes({ x: 0, y: 0 }) : undefined}
      onPointerDown={interactive ? () => setPokes((count) => count + 1) : undefined}
    >
      <svg width={size} height={size} viewBox="0 0 120 120" className="block overflow-visible">
        {/* Loading, sweep: a ring goes round it like a running stopwatch (a spinner people already read as "wait") */}
        {mood === "loading" && loading === "sweep" && (
          <g className="sb-sweep">
            <circle cx="60" cy="64" r="53" fill="none" stroke="var(--primary)" strokeOpacity="0.15" strokeWidth="4" />
            <circle cx="60" cy="64" r="53" fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeDasharray="80 253" />
          </g>
        )}
        {/* Keyed by taps, so each tap restarts the bounce */}
        {/* Bounce: a shadow on the ground that shrinks as Buddy goes up */}
        {mood === "loading" && loading === "bounce" && <ellipse className="sb-shadow" cx="60" cy="114" rx="24" ry="3.5" fill="var(--foreground)" opacity="0.14" />}
        <g key={pokes} className={pokes === 0 ? "" : "sb-boing"}>
          <g className={motion}>
            {mood === "wave" && <path className="sb-wave" d="M93 72 Q104 66 106 50" fill="none" stroke="var(--primary)" strokeWidth="9" strokeLinecap="round" />}
            {style.back}
            {style.body}
            {cheeks && (
              <>
                <circle cx="45" cy="71" r="3.6" fill="var(--warning)" opacity="0.35" />
                <circle cx="75" cy="71" r="3.6" fill="var(--warning)" opacity="0.35" />
              </>
            )}
            {openEyes && (
              <g className="sb-blink">
                <g transform={`translate(${eyeX} ${eyeY})`}>
                  {/* Loading glances left and right; its own group, as a CSS transform would replace the one above */}
                  <g className={mood === "loading" ? "sb-glance" : undefined}>
                    <ellipse cx="51" cy="62" rx="3.6" ry="4.6" fill={ink} />
                    <ellipse cx="69" cy="62" rx="3.6" ry="4.6" fill={ink} />
                  </g>
                </g>
              </g>
            )}
            {arcEyes && <path d="M47 64 Q51 58 55 64 M65 64 Q69 58 73 64" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />}
            {mood === "celebrate" && <path d="M51 72 Q60 85 69 72 Z" fill={ink} stroke={ink} strokeWidth="2" strokeLinejoin="round" />}
            {mood === "sleep" && (
              <>
                <path d="M47 62 Q51 66 55 62 M65 62 Q69 66 73 62" fill="none" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />
                <path d="M56 76 Q60 78 64 76" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
              </>
            )}
            {smiles && <path d="M51 73 Q60 81 69 73" fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round" />}
            {mood === "think" && <path d="M55 76 L66 74" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />}
            {mood === "worried" && (
              <>
                <path d="M45 57 L54 52 M75 57 L66 52" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
                <path d="M52 77 Q56 73 60 77 Q64 81 68 77" fill="none" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />
                <path className="sb-drop" d="M84 44 Q88 50 84 53 Q80 50 84 44 Z" fill="var(--info)" />
              </>
            )}
            {style.front}
          </g>
        </g>
        {mood === "celebrate" && (
          <>
            <rect className="sb-pop" x="57" y="24" width="5" height="9" rx="2" fill="var(--warning)" style={{ "--dx": "-38px", "--dy": "-14px" } as CSSProperties} />
            <circle className="sb-pop" cx="62" cy="28" r="3.4" fill="var(--info)" style={{ "--dx": "36px", "--dy": "-18px", animationDelay: ".15s" } as CSSProperties} />
            <rect className="sb-pop" x="58" y="26" width="8" height="4" rx="2" fill="var(--primary)" style={{ "--dx": "44px", "--dy": "10px", animationDelay: ".3s" } as CSSProperties} />
            <circle className="sb-pop" cx="58" cy="30" r="3" fill="var(--warning)" style={{ "--dx": "-44px", "--dy": "12px", animationDelay: ".45s" } as CSSProperties} />
            <circle className="sb-pop" cx="60" cy="26" r="2.6" fill="var(--destructive)" style={{ "--dx": "4px", "--dy": "-30px", animationDelay: ".6s" } as CSSProperties} />
          </>
        )}
        {mood === "sleep" &&
          [
            { x: 90, y: 34, size: 14, delay: "0s" },
            { x: 100, y: 22, size: 10, delay: "1.2s" },
          ].map((z) => (
            <text key={z.x} className="sb-z" x={z.x} y={z.y} fontSize={z.size} fontWeight="700" fill="var(--muted-foreground)" style={{ animationDelay: z.delay }}>
              z
            </text>
          ))}
        {(mood === "think" || (mood === "loading" && loading === "dots")) &&
          [94, 104, 114].map((cx, index) => <circle key={cx} className="sb-dot" cx={cx} cy="30" r="3.2" fill="var(--muted-foreground)" style={{ animationDelay: `${index * 0.2}s` }} />)}
      </svg>
    </span>
  );
}
