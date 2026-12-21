"use client";

import { BadgeCheck, ChevronRight, ClipboardList, FolderDown, House, LayoutDashboard, LogOut, MailWarning, Palette, Percent, ShieldCheck, SlidersHorizontal, User as UserIcon, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { CoreFeatures, FeatureSwitches } from "@/components/FeatureSwitches";
import { ThemePicker } from "@/components/theme/ThemePicker";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { errorMessage } from "@/lib/api";
import { sendVerificationCode, updateProfile } from "@/lib/auth";
import { ARRIVAL_BUFFER_OPTIONS, arrivalBufferChoice, describeArriveByExample, type ArrivalBufferChoice } from "@/lib/commute";
import { ASSISTANT_FEATURES, CALENDAR_FEATURES, EMAIL_FEATURES, EXTRA_FEATURES, featuresOf } from "@/lib/features";
import { splitAddress } from "@/lib/geocode";
import { notify } from "@/lib/notify";
import { setPreference, useIsWide, usePreference } from "@/lib/preferences";
import { useAccess } from "@/lib/access";
import { useLogOut, useSession, useUser } from "@/lib/session";
import { openSheet, type SheetRequest } from "@/lib/sheets";
import { AssistantMemory } from "./AssistantMemory";
import { Customize } from "./Customize";
import { SignedInDevices } from "./SignedInDevices";

const COMMUTE_MODES = [
  { value: "TRANSIT", label: "Transit" },
  { value: "DRIVING", label: "Driving" },
] as const;

// `label` names the section on a wide screen; `screen` is its name on a phone, the same
// words as its row in the menu and its title once open (as the phone app's Settings)
const SECTIONS = [
  // First: what the app can do is what people ask about most
  { id: "features", label: "Features", screen: "Features" },
  { id: "profile", label: "Profile", screen: "Edit Profile" },
  { id: "commute", label: "Home & commute", screen: "Home & Commute" },
  { id: "pay", label: "Pay estimates", screen: "Tax Deduction" },
  { id: "appearance", label: "Appearance", screen: "Appearance" },
  { id: "customize", label: "Customize", screen: "Customize" },
  { id: "security", label: "Password & security", screen: "Password & Security" },
  { id: "data", label: "Your data", screen: "Your Data" },
] as const;
const screenName = (id: SectionId) => SECTIONS.find((section) => section.id === id)?.screen ?? "";

type SectionId = (typeof SECTIONS)[number]["id"];

// The section a phone has open, from the address (#commute): the browser's Back returns to the menu
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const useOpenSection = () => {
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash.slice(1), () => "");
  return SECTIONS.find((section) => section.id === hash)?.id ?? null;
};
// Set when a menu row opened the section, so ‹ can go back instead of adding a step
let openedFromMenu = false;

function Section({ id, title, description, open, children }: { id: SectionId; title: string; description?: string; open: SectionId | null; children: ReactNode }) {
  return (
    // scroll-mt keeps the heading clear of the page bar when the section nav jumps here.
    // A phone shows one section at a time, as the phone app's Settings opens one screen per row.
    <section aria-labelledby={`${id}-title`} id={id} className={`mb-9 scroll-mt-24 ${open === id ? "" : "max-md:hidden"}`}>
      {/* On a phone the page bar already names the open section */}
      <h2 id={`${id}-title`} className="text-lg font-semibold max-md:hidden">
        {title}
      </h2>
      {description && <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{description}</p>}
      <div className="surface mt-3 divide-y divide-border">{children}</div>
    </section>
  );
}

/** Names the page a group of settings changes. */
function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="bg-sidebar/50 px-4 py-2 text-xs font-semibold text-muted-foreground">{children}</p>;
}

/** One setting: what it is on the left, its control on the right. On a phone the control drops under the label. */
function Setting({ label, help, htmlFor, children }: { label: string; help?: ReactNode; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0 sm:max-w-[55%]">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-sm font-medium">
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium">{label}</p>
        )}
        {help && <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{help}</p>}
      </div>
      <div className="flex min-w-0 shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

const menuRow = "flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left text-sm row-hover";

/** A row of the phone menu: a section of this page (#id), another page, or a panel. */
function MenuRow({ icon: Icon, label, detail, href, onClick }: { icon: LucideIcon; label: string; detail?: string; href?: string; onClick?: () => void }) {
  const content = (
    <>
      <Icon aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
      {detail && <span className="truncate text-muted-foreground">{detail}</span>}
      <ChevronRight aria-hidden className="size-4 shrink-0 text-faint" />
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={menuRow}>
        {content}
      </button>
    );
  }
  if (href?.startsWith("#")) {
    return (
      <a href={href} onClick={() => (openedFromMenu = true)} className={menuRow}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href ?? "/settings"} className={menuRow}>
      {content}
    </Link>
  );
}

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function SettingsPage() {
  const user = useUser();
  const access = useAccess();
  const { setUser } = useSession();
  const logOut = useLogOut();
  const [name, setName] = useState(user.name);
  const [tax, setTax] = useState(String(user.taxDeductionPercent));
  const [saving, setSaving] = useState<"name" | "tax" | null>(null);
  const showGuide = usePreference("gettingStarted") === "shown";
  const features = featuresOf(user);
  const isCustomArrival = arrivalBufferChoice(user.arrivalBufferMinutes) === "custom";
  // A custom time names itself on its segment ("7 min"); otherwise the segment says Custom
  const arrivalOptions = ARRIVAL_BUFFER_OPTIONS.map((option) => (option.value === "custom" && isCustomArrival ? { ...option, label: `${user.arrivalBufferMinutes} min` } : option));
  const open = useOpenSection();
  const isWide = useIsWide();

  const backToMenu = () => {
    if (openedFromMenu) window.history.back();
    else window.location.hash = "";
    openedFromMenu = false;
  };

  // Settings apply as they're chosen; only free text needs a Save. The choice shows
  // at once (a control that waits for the server feels broken) and goes back if the save fails.
  const apply = async (changes: Parameters<typeof updateProfile>[0], done?: string) => {
    setUser({ ...user, ...changes, features: { ...user.features, ...changes.features } });
    try {
      setUser(await updateProfile(changes));
      if (done) notify.success(done);
    } catch (failure) {
      setUser(user);
      notify.error("Couldn’t save that", { description: errorMessage(failure) });
    }
  };

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    setSaving("name");
    await apply({ name: name.trim() }, "Name saved");
    setSaving(null);
  };

  const taxValue = Number(tax);
  const taxError = tax.trim() === "" || !(taxValue >= 0 && taxValue <= 100) ? "Enter a percentage from 0 to 100" : null;
  const saveTax = async (event: FormEvent) => {
    event.preventDefault();
    setSaving("tax");
    await apply({ taxDeductionPercent: taxValue }, "Deductions saved");
    setSaving(null);
  };

  // Custom opens the minutes wheel; the quick picks save at once
  const chooseArrival = (choice: ArrivalBufferChoice) => {
    if (choice === "custom") openSheet({ kind: "arrival" });
    else apply({ arrivalBufferMinutes: Number(choice) });
  };

  const verify = async () => {
    openSheet({ kind: "verifyEmail" } satisfies SheetRequest);
    // A fresh code, in case the one from sign-up has expired
    await sendVerificationCode().catch(() => undefined);
  };

  return (
    <>
      {/* A phone with a section open shows it as its own screen: ‹ and its name, like every screen opened from Settings */}
      <PageHeader title={open && !isWide ? screenName(open) : "Settings"} back={open ? { label: "Settings", onClick: backToMenu } : undefined} />

      {/* Phone: the phone app's Settings — who you are, then one row per screen */}
      {!open && (
        <div className="md:hidden">
          <div className="surface mb-5 flex items-center gap-3 p-4">
            <span aria-hidden className="flex size-13 shrink-0 items-center justify-center rounded-full bg-primary/15 text-lg font-bold text-primary">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              {!user.isEmailVerified && (
                <button type="button" onClick={verify} className="mt-1.5 flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning-ink">
                  <MailWarning aria-hidden className="size-3.5" /> Verify email
                </button>
              )}
            </div>
          </div>

          <nav aria-label="Settings" className="surface mb-5 divide-y divide-border overflow-hidden">
            <MenuRow icon={LayoutDashboard} label={screenName("features")} href="#features" />
            <MenuRow icon={UserIcon} label={screenName("profile")} href="#profile" />
            <MenuRow icon={House} label={screenName("commute")} href="#commute" />
            {features.timesheet && <MenuRow icon={ClipboardList} label="Timesheet" href="/timesheet" />}
            <MenuRow icon={Users} label="Sharing" href="/sharing" />
            <MenuRow icon={Palette} label={screenName("appearance")} href="#appearance" />
            <MenuRow icon={SlidersHorizontal} label={screenName("customize")} href="#customize" />
            {features.pay && <MenuRow icon={Percent} label={screenName("pay")} detail={`${user.taxDeductionPercent}%`} href="#pay" />}
            <MenuRow icon={ShieldCheck} label={screenName("security")} href="#security" />
            <MenuRow icon={FolderDown} label={screenName("data")} href="#data" />
            {access.permissions.length > 0 && <MenuRow icon={ShieldCheck} label="Admin" href="/admin" />}
          </nav>

          <Button variant="danger" className="w-full shadow-[0_0_0_1px_color-mix(in_oklab,var(--destructive)_35%,transparent)]" icon={<LogOut aria-hidden className="size-4" />} onClick={logOut}>
            Log Out
          </Button>
          <p className="mt-3 mb-4 text-center text-xs text-muted-foreground">Signed in as {user.email}</p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[11rem_minmax(0,44rem)]">
        {/* With room, the sections are listed beside the page; a phone just scrolls */}
        <nav aria-label="Settings sections" className="sticky top-24 hidden flex-col gap-0.5 lg:flex">
          {SECTIONS.filter((section) => section.id !== "pay" || features.pay).map((section) => (
            <a key={section.id} href={`#${section.id}`} className="flex h-8 items-center rounded-lg px-2.5 text-sm font-medium text-muted-foreground row-hover pointer-fine:hover:text-foreground">
              {section.label}
            </a>
          ))}
        </nav>

        <div className="min-w-0">
          <Section id="features" title="Features" open={open} description="Your shifts and jobs are always here. Switch on the extras you need — on the web and on your phone.">
            <GroupLabel>Always on</GroupLabel>
            <CoreFeatures />
            <GroupLabel>Extras</GroupLabel>
            <FeatureSwitches items={EXTRA_FEATURES} />
            <GroupLabel>Calendar</GroupLabel>
            <FeatureSwitches items={CALENDAR_FEATURES} />
            <GroupLabel>Ask Buddy</GroupLabel>
            <FeatureSwitches items={ASSISTANT_FEATURES} />
            {features.rememberChats && <AssistantMemory />}
            <GroupLabel>Emails</GroupLabel>
            <FeatureSwitches items={EMAIL_FEATURES} />
            <Setting label="Shifts from email" help="Forward your work’s schedule emails to ShiftBuddy, and the shifts wait on Home for you to check.">
              <Button variant="secondary" onClick={() => openSheet({ kind: "emailImport" })}>
                Set Up…
              </Button>
            </Setting>
            <GroupLabel>Help</GroupLabel>
            <Setting label="Getting started guide" help="The setup checklist on Home. Saved on this browser.">
              <Switch label="Show the getting started guide on Home" checked={showGuide} onChange={(checked) => setPreference("gettingStarted", checked ? "shown" : "hidden")} />
            </Setting>
            <Setting label="Welcome tour" help="The short tour a new account sees, with the extras at the end.">
              <Button variant="secondary" onClick={() => openSheet({ kind: "welcome", replay: true })}>
                Show Tour
              </Button>
            </Setting>
          </Section>

          <Section id="profile" title="Profile" open={open}>
            <form onSubmit={saveName}>
              <Setting label="Name" htmlFor="settings-name" help="Shown to people you share your schedule with.">
                <input id="settings-name" autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={`${inputClass} sm:w-56`} />
                <Button type="submit" variant="secondary" busy={saving === "name"} disabled={name.trim().length < 2 || name.trim() === user.name}>
                  Save
                </Button>
              </Setting>
            </form>
            <Setting label="Email" help={user.isEmailVerified ? undefined : "Verify it to receive schedules people share with you."}>
              <span className="min-w-0 truncate text-sm text-muted-foreground">{user.email}</span>
              {user.isEmailVerified ? (
                <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-success">
                  <BadgeCheck aria-hidden className="size-4" /> Verified
                </span>
              ) : (
                <Button variant="secondary" size="sm" onClick={verify}>
                  Verify Email
                </Button>
              )}
            </Setting>
          </Section>

          <Section id="commute" title="Home & commute" open={open} description="Used to work out when to leave for a shift, and whether two shifts are too close to travel between.">
            <Setting label="Home address" help={user.homeLocation ? splitAddress(user.homeLocation.address).title : "Not set — leave-by times need it."}>
              <Button variant="secondary" onClick={() => openSheet({ kind: "home" })}>
                {user.homeLocation ? "Change" : "Add Address"}
              </Button>
            </Setting>
            <Setting label="I usually get to work by">
              <SegmentedControl label="How you get to work" options={COMMUTE_MODES} value={user.commuteMode} onChange={(commuteMode) => apply({ commuteMode })} className="w-full sm:w-48" />
            </Setting>
            {/* Only with leave-by times switched on: nothing else uses it */}
            {features.leaveBy && (
              <Setting
                label="I like to arrive"
                help={
                  <>
                    Leave-by times and routes are planned to get you there this early.{user.arrivalBufferMinutes > 0 && ` ${describeArriveByExample(user.arrivalBufferMinutes)}`}
                    {/* The selected segment can't be clicked again, so a custom time is changed here */}
                    {isCustomArrival && (
                      <>
                        {" "}
                        <button type="button" onClick={() => openSheet({ kind: "arrival" })} className="font-medium text-primary pointer-fine:hover:underline">
                          Change
                        </button>
                      </>
                    )}
                  </>
                }
              >
                <SegmentedControl label="How early you like to arrive" options={arrivalOptions} value={arrivalBufferChoice(user.arrivalBufferMinutes)} onChange={chooseArrival} className="w-full sm:w-96" />
              </Setting>
            )}
          </Section>

          {features.pay && (
            <Section id="pay" title="Pay estimates" open={open}>
              <form onSubmit={saveTax}>
                <Setting label="Deductions (%)" htmlFor="settings-tax" help={taxError ? <span className="text-destructive">{taxError}</span> : "Taken off estimated pay to show roughly what lands in your account."}>
                  <input
                    id="settings-tax"
                    inputMode="decimal"
                    aria-invalid={taxError ? true : undefined}
                    value={tax}
                    onChange={(event) => setTax(event.target.value.replace(/[^0-9.]/g, ""))}
                    className={`${inputClass} text-right tabular-nums sm:w-24`}
                  />
                  <Button type="submit" variant="secondary" busy={saving === "tax"} disabled={!!taxError || taxValue === user.taxDeductionPercent}>
                    Save
                  </Button>
                </Setting>
              </form>
            </Section>

          )}

          <Section id="appearance" title="Appearance" open={open} description="Pick to preview it on the whole page; Save keeps it, on this browser.">
            <div className="p-4">
              <ThemePicker />
            </div>
          </Section>

          <Section id="customize" title="Customize" open={open} description="Choose your Buddy and how Home shows your next shift. Saved on this browser.">
            <Customize />
          </Section>

          <Section id="security" title="Password & security" open={open} description="How you sign in, and every device that’s signed in now.">
            {user.hasPassword ? (
              <Setting label="Password" help="Changing it signs out your other devices.">
                <Button variant="secondary" onClick={() => openSheet({ kind: "password" })}>
                  Change Password
                </Button>
              </Setting>
            ) : (
              <Setting label="Sign-in" help={`You sign in with ${user.signInMethods.apple ? "Apple" : "Google"}, so there’s no ShiftBuddy password to manage.`}>
                <span className="text-sm text-muted-foreground">{user.signInMethods.apple ? "Apple" : "Google"}</span>
              </Setting>
            )}
            <div className="px-4 pt-3.5 pb-3">
              <p className="text-sm font-medium">Where you’re signed in</p>
              <p className="mt-0.5 text-xs text-pretty text-muted-foreground">Browsers and phones with ShiftBuddy open on your account.</p>
            </div>
            <SignedInDevices />
          </Section>

          <Section id="data" title="Your data" open={open} description="It’s yours: keep a record, choose who sees it, or delete it.">
            <Setting label="Shift statement" help="Every shift you worked for a week, a month, three months or any dates, as a PDF.">
              <Button variant="secondary" onClick={() => openSheet({ kind: "statement" })}>
                Download…
              </Button>
            </Setting>
            <Setting label="Who sees your schedule" help="People you share your shifts with, and for how long.">
              <Link href="/sharing" className="inline-flex h-10 items-center rounded-lg bg-card px-4 text-sm font-medium shadow-card transition-[scale] duration-150 ease-out active:scale-[0.97] md:h-8 md:px-3 pointer-fine:hover:bg-raised">
                Sharing
              </Link>
            </Setting>
            <Setting label="Delete account" help="You have 30 days to change your mind. After that, everything is erased.">
              <Button variant="danger" className="ring-1 ring-destructive/30" onClick={() => openSheet({ kind: "deleteAccount" })}>
                Delete Account…
              </Button>
            </Setting>
          </Section>

          {/* Logging out isn't a setting: it sits apart, at the end, where people look for it */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 max-md:hidden">
            <p className="text-sm text-muted-foreground">
              Signed in as <span className="font-medium text-foreground">{user.email}</span>
            </p>
            <Button variant="secondary" icon={<LogOut aria-hidden className="size-4" />} onClick={logOut}>
              Log Out
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
