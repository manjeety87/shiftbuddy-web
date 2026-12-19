
/** A spot on the map plus its human-readable address. */
export interface Place {
    address: string;
    latitude: number;
    longitude: number;
}

export type CommuteMode = 'TRANSIT' | 'DRIVING';

/** Parts of the app switched on or off — the backend fills in every key (constants/features.js) */
export interface Features {
    leaveBy: boolean;
    weather: boolean;
    timesheet: boolean;
    pay: boolean;
    sharedOnHome: boolean;
    calendarSummary: boolean;
    /** With the timesheet on: a finished shift's scheduled hours are added by themselves */
    autoHours: boolean;
    /** The assistant keeps the conversation and its notes on the account (off by default) */
    rememberChats: boolean;
    /** As the viewer of a shared schedule: an email when its shifts change (on by default) */
    shareChangeEmails: boolean;
    /** Tuesday/Wednesday evening: an email when next week has no shifts yet (on by default) */
    weekReminder: boolean;
    /** Getting started, a question after two weeks, after a quiet month (on by default) */
    tipsEmails: boolean;
    /** Sunday evening: next week's shifts, hours and pay (on by default) */
    weeklyPreview: boolean;
    /** An email when a new kind of device or browser signs in (on by default) */
    signInAlerts: boolean;
}

export type FeatureKey = keyof Features;

export interface User {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
    isEmailVerified: boolean;
    hasPassword: boolean;
    signInMethods: { google: boolean; apple: boolean };
    taxDeductionPercent: number;
    homeLocation: Place | null; // travel time home ↔ job ke liye
    commuteMode: CommuteMode; // how travel time between places is worked out
    arrivalBufferMinutes: number; // how early to aim to arrive at a shift (0 = on time)
    features: Features;
    /** The IANA zone the apps last reported; the weekly reminder goes out in it */
    timeZone?: string | null;
    /** Buddy's look and loading style (ids in components/buddy/styles); null = never chosen, missing = an older backend */
    buddyLook?: string | null;
    buddyLoading?: string | null;
}

/** A browser never receives the refresh token: the backend keeps it in an httpOnly cookie. */
export interface AuthResponse {
    user: User;
    accessToken: string;
}