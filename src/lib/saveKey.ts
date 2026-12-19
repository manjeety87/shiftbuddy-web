"use client";

import { useState } from "react";
import { errorCode, type HttpError } from "./api";

// A save can go through after we stopped waiting for its answer (15 s). Every try of one
// save carries the same key, and the backend does it once: pressing Save again gets the
// first answer instead of a second shift (backend: middleware/idempotency.js).

/** A random id. Not `crypto.randomUUID`: that is missing on plain http (a phone on the local network). */
export const newSaveKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

/** One key for as long as the form is open: it closes when the save goes through, so a key is one save. */
export const useSaveKey = () => useState(newSaveKey)[0];

const keys = new WeakMap<object, string>();
/** The key of a thing that is saved once (an assistant card, an Undo), the same each time it is asked for. */
export const saveKeyFor = (thing: object) => {
  const known = keys.get(thing);
  if (known) return known;
  const key = newSaveKey();
  keys.set(thing, key);
  return key;
};

/** The save failed here but is, or may be, done on the server: lists should look again. */
const mayBeSaved = (error: unknown) => !(error as HttpError)?.response || errorCode(error) === "ALREADY_SAVED";

/** Runs a save and calls `changed` when it went through, or when it may have. */
export const announcing = async <T>(save: () => Promise<T>, changed: () => void): Promise<T> => {
  try {
    const result = await save();
    changed();
    return result;
  } catch (error) {
    if (mayBeSaved(error)) changed();
    throw error;
  }
};
