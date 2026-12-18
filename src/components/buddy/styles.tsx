import type { ReactNode } from "react";

/**
 * Buddy's looks (Settings › Customize). Every look shares one face: the eyes, mouth and
 * moods are drawn by Buddy.tsx on a face plate centred at (60, 66) in a 120×120 box, so a
 * new look is only a body. `back` is drawn behind the body (ears, bells, straps), `body`
 * must include the face plate in the page colour, `front` sits on top (hats, headphones).
 * Colours are theme variables, so every look follows all themes, light and dark.
 * The app icon and the sidebar logo stay the stopwatch: that's the brand.
 */

const P = "var(--primary)";
const B = "var(--background)";
const F = "var(--foreground)";
const M = "var(--muted-foreground)";
const W = "var(--warning)";

export interface BuddyLook {
  id: string;
  name: string;
  description: string;
  back?: ReactNode;
  body: ReactNode;
  front?: ReactNode;
}

const roundBody = (
  <>
    <circle cx="60" cy="64" r="38" fill={P} />
    <circle cx="60" cy="66" r="29" fill={B} />
  </>
);
const tick = <rect x="58.5" y="40" width="3" height="5" rx="1.5" fill={P} opacity="0.5" />;

export const BUDDY_LOOKS: BuddyLook[] = [
  {
    id: "stopwatch",
    name: "Stopwatch",
    description: "The original: a stopwatch that keeps your shifts.",
    body: (
      <>
        <rect x="53" y="16" width="14" height="10" rx="3.5" fill={P} />
        {roundBody}
        {tick}
      </>
    ),
  },
  {
    id: "alarm",
    name: "Alarm clock",
    description: "Two bells on top, for the early starts.",
    back: (
      <>
        <circle cx="33" cy="31" r="11" fill={P} />
        <circle cx="87" cy="31" r="11" fill={P} />
        <rect x="57" y="17" width="6" height="10" rx="3" fill={P} />
        <path d="M38 96 L30 109 M82 96 L90 109" stroke={P} strokeWidth="6" strokeLinecap="round" />
      </>
    ),
    body: (
      <>
        {roundBody}
        {tick}
      </>
    ),
  },
  {
    id: "pocket",
    name: "Pocket watch",
    description: "A ring and a chain, old-school and on time.",
    back: (
      <>
        <circle cx="60" cy="15" r="8" fill="none" stroke={P} strokeWidth="5" />
        <rect x="56" y="21" width="8" height="7" rx="2" fill={P} />
        <path d="M68 13 Q92 2 108 20" fill="none" stroke={M} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 6" />
      </>
    ),
    body: (
      <>
        {roundBody}
        {tick}
      </>
    ),
  },
  {
    id: "wristwatch",
    name: "Wristwatch",
    description: "On your wrist through every shift.",
    back: (
      <>
        <rect x="40" y="4" width="40" height="30" rx="9" fill={P} opacity="0.65" />
        <rect x="40" y="92" width="40" height="26" rx="9" fill={P} opacity="0.65" />
        <rect x="97" y="58" width="7" height="13" rx="2.5" fill={P} />
      </>
    ),
    body: (
      <>
        <rect x="22" y="26" width="76" height="78" rx="26" fill={P} />
        <rect x="31" y="37" width="58" height="58" rx="20" fill={B} />
      </>
    ),
  },
  {
    id: "calendar",
    name: "Calendar",
    description: "A page of your week, with a face.",
    back: (
      <>
        <rect x="38" y="12" width="8" height="20" rx="4" fill={F} opacity="0.55" />
        <rect x="74" y="12" width="8" height="20" rx="4" fill={F} opacity="0.55" />
      </>
    ),
    body: (
      <>
        <rect x="20" y="22" width="80" height="84" rx="16" fill={P} />
        <rect x="28" y="38" width="64" height="60" rx="12" fill={B} />
      </>
    ),
  },
  {
    id: "mug",
    name: "Coffee mug",
    description: "Warm, steaming, ready for the morning rush.",
    back: <path d="M96 50 Q117 50 115 71 Q113 90 94 86" fill="none" stroke={P} strokeWidth="8" strokeLinecap="round" />,
    body: (
      <>
        <rect x="22" y="28" width="76" height="78" rx="18" fill={P} />
        <circle cx="60" cy="66" r="29" fill={B} />
      </>
    ),
    front: <path d="M47 22 Q43 15 48 9 M61 22 Q57 15 62 9 M75 22 Q71 15 76 9" fill="none" stroke={M} strokeWidth="3" strokeLinecap="round" opacity="0.6" />,
  },
  {
    id: "robot",
    name: "Robot",
    description: "Beep. Your shifts, sorted.",
    back: (
      <>
        <path d="M60 8 V24" stroke={P} strokeWidth="4" strokeLinecap="round" />
        <circle cx="60" cy="7" r="5" fill={W} />
        <rect x="11" y="52" width="12" height="24" rx="4" fill={P} />
        <rect x="97" y="52" width="12" height="24" rx="4" fill={P} />
      </>
    ),
    body: (
      <>
        <rect x="21" y="24" width="78" height="82" rx="22" fill={P} />
        <rect x="30" y="38" width="60" height="58" rx="16" fill={B} />
      </>
    ),
  },
  {
    id: "sprout",
    name: "Sprout",
    description: "Growing a little every week.",
    back: (
      <>
        <path d="M60 28 V12" stroke={P} strokeWidth="4" strokeLinecap="round" />
        <path d="M60 15 Q47 2 37 11 Q48 21 60 15 Z" fill={P} opacity="0.8" />
        <path d="M60 18 Q73 6 83 14 Q72 24 60 18 Z" fill={P} opacity="0.6" />
      </>
    ),
    body: roundBody,
  },
  {
    id: "cat",
    name: "Cat",
    description: "Pointy ears, keeps an eye on your week.",
    back: (
      <>
        <path d="M28 46 L27 12 L55 30 Z" fill={P} strokeLinejoin="round" />
        <path d="M92 46 L93 12 L65 30 Z" fill={P} strokeLinejoin="round" />
        <path d="M33 36 L33 22 L45 30 Z M87 36 L87 22 L75 30 Z" fill={W} opacity="0.4" />
      </>
    ),
    body: roundBody,
  },
  {
    id: "bear",
    name: "Bear",
    description: "Round ears and a big hug.",
    back: (
      <>
        <circle cx="29" cy="34" r="13" fill={P} />
        <circle cx="91" cy="34" r="13" fill={P} />
        <circle cx="29" cy="34" r="6" fill={B} opacity="0.55" />
        <circle cx="91" cy="34" r="6" fill={B} opacity="0.55" />
      </>
    ),
    body: roundBody,
  },
  {
    id: "bunny",
    name: "Bunny",
    description: "Long ears, quick on its feet.",
    back: (
      <>
        <ellipse cx="44" cy="19" rx="8.5" ry="21" fill={P} transform="rotate(-10 44 19)" />
        <ellipse cx="76" cy="19" rx="8.5" ry="21" fill={P} transform="rotate(10 76 19)" />
        <ellipse cx="44" cy="20" rx="3.5" ry="13" fill={W} opacity="0.4" transform="rotate(-10 44 20)" />
        <ellipse cx="76" cy="20" rx="3.5" ry="13" fill={W} opacity="0.4" transform="rotate(10 76 20)" />
      </>
    ),
    body: roundBody,
  },
  {
    id: "owl",
    name: "Night owl",
    description: "Ear tufts and a moon, for the night shift.",
    back: (
      <>
        <path d="M27 42 L21 15 L48 30 Z M93 42 L99 15 L72 30 Z" fill={P} />
        <path d="M18 16 A11 11 0 1 0 30 33 A9 9 0 1 1 18 16 Z" fill={W} />
      </>
    ),
    body: roundBody,
  },
  {
    id: "chef",
    name: "Chef",
    description: "A chef's hat, for kitchen shifts.",
    body: roundBody,
    front: (
      <>
        <circle cx="45" cy="22" r="12" fill="var(--card)" stroke={M} strokeWidth="2" />
        <circle cx="75" cy="22" r="12" fill="var(--card)" stroke={M} strokeWidth="2" />
        <circle cx="60" cy="16" r="14" fill="var(--card)" stroke={M} strokeWidth="2" />
        <rect x="40" y="24" width="40" height="13" rx="3" fill="var(--card)" stroke={M} strokeWidth="2" />
      </>
    ),
  },
  {
    id: "hardhat",
    name: "Hard hat",
    description: "Safety first, for warehouse and site shifts.",
    body: roundBody,
    front: (
      <>
        <path d="M27 38 Q27 11 60 11 Q93 11 93 38 Z" fill={W} />
        <rect x="18" y="34" width="84" height="8" rx="4" fill={W} />
        <rect x="55" y="12" width="10" height="24" rx="4" fill={F} opacity="0.15" />
      </>
    ),
  },
  {
    id: "headphones",
    name: "Headphones",
    description: "Music on, through the whole shift.",
    body: (
      <>
        {roundBody}
        {tick}
      </>
    ),
    front: (
      <>
        <path d="M23 62 Q23 17 60 17 Q97 17 97 62" fill="none" stroke={F} strokeWidth="6" strokeLinecap="round" />
        <rect x="13" y="52" width="17" height="28" rx="7" fill={F} />
        <rect x="90" y="52" width="17" height="28" rx="7" fill={F} />
      </>
    ),
  },
];

export type BuddyLookId = string;
export const DEFAULT_BUDDY_LOOK = "stopwatch";
export const findBuddyLook = (id: string | undefined) => BUDDY_LOOKS.find((look) => look.id === id) ?? BUDDY_LOOKS[0];

/** How Buddy shows it's loading (Settings › Customize). The eyes glance about in every one. */
export const BUDDY_LOADINGS = [
  { id: "sweep", name: "Sweep", description: "A ring goes round, like a running stopwatch." },
  { id: "look", name: "Look around", description: "Buddy looks left and right for your shifts." },
  { id: "dots", name: "Dots", description: "Three dots, as when someone is typing." },
  { id: "rock", name: "Rock", description: "Buddy rocks side to side while it waits." },
  { id: "bounce", name: "Bounce", description: "Buddy bounces, with its shadow below." },
] as const;
export type BuddyLoadingId = (typeof BUDDY_LOADINGS)[number]["id"];
export const DEFAULT_BUDDY_LOADING: BuddyLoadingId = "sweep";
export const isBuddyLoading = (id: string): id is BuddyLoadingId => BUDDY_LOADINGS.some((loading) => loading.id === id);
