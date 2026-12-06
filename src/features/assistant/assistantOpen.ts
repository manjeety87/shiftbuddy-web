"use client";

import { useSyncExternalStore } from "react";

// Whether the assistant is open. Anything can open it (the sidebar, the phone's button,
// Ctrl/⌘ J); `Assistant` in the app shell draws it. It always opens ready to type: the
// microphone starts only from the mic button inside it.

interface OpenState {
  open: boolean;
}

let state: OpenState = { open: false };
const listeners = new Set<() => void>();

const publish = (next: OpenState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

export const openAssistant = () => publish({ open: true });
export const closeAssistant = () => publish({ open: false });
export const toggleAssistant = () => (state.open ? closeAssistant() : openAssistant());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const CLOSED: OpenState = { open: false };

export const useAssistantOpen = () => useSyncExternalStore(subscribe, () => state, () => CLOSED);

/** Runs `onChange` with the new state each time the assistant opens or closes. */
export const onAssistantOpenChange = (onChange: (next: OpenState) => void) => subscribe(() => onChange(state));
