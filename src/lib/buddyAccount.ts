import type { User } from "@/interfaces/user.d";
import { updateProfile } from "./auth";
import { getPreference, setPreference } from "./preferences";

// Buddy's look lives on the account, so the phone app and every browser match. This
// browser keeps a copy (lib/preferences): Buddy is on the loading screen before we know
// who is signed in.

/** Puts the account's Buddy on this browser. Resolves to the updated user when the browser's own pick was moved up to the account. */
export const syncBuddy = async (user: User): Promise<User | null> => {
  // A backend from before looks were on the account: leave this browser's pick alone
  if (user.buddyLook === undefined) return null;
  const owner = getPreference("buddyOwner");
  setPreference("buddyOwner", user.id);

  if (user.buddyLook !== null || user.buddyLoading !== null) {
    setPreference("buddyLook", user.buddyLook);
    setPreference("buddyLoading", user.buddyLoading ?? null);
    return null;
  }
  // Never chosen on the account. A pick made here before accounts kept it belongs to whoever
  // signs in first; one left by another person on a shared computer does not
  if (owner === "") {
    const look = getPreference("buddyLook");
    const loading = getPreference("buddyLoading");
    if (look !== getPreference("buddyLook", true) || loading !== getPreference("buddyLoading", true)) return updateProfile({ buddyLook: look, buddyLoading: loading });
    return null;
  }
  setPreference("buddyLook", null);
  setPreference("buddyLoading", null);
  return null;
};
