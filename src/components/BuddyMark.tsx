/**
 * The ShiftBuddy mark: Buddy's face on a rounded square (icon direction A, docs/BUDDY_PLAN.md).
 * In the app it takes the theme's colours, like Buddy (face in the page colour, features in ink); the favicon and home-screen icon
 * (src/app/icon.svg, apple-icon.png, favicon.ico) are the same drawing in fixed Focus green.
 */
export function BuddyMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 100 100" className={`block shrink-0 ${className}`}>
      <rect width="100" height="100" rx="23" fill="var(--primary)" />
      <rect x="43" y="12" width="14" height="9" rx="3.5" fill="var(--background)" />
      <circle cx="50" cy="56" r="31" fill="var(--background)" />
      <rect x="48.5" y="28.5" width="3" height="6" rx="1.5" fill="var(--primary)" opacity="0.45" />
      <ellipse cx="40.5" cy="52" rx="3.8" ry="4.8" fill="var(--foreground)" />
      <ellipse cx="59.5" cy="52" rx="3.8" ry="4.8" fill="var(--foreground)" />
      <path d="M39 64.5 Q50 73.5 61 64.5" fill="none" stroke="var(--foreground)" strokeWidth="4.2" strokeLinecap="round" />
    </svg>
  );
}
