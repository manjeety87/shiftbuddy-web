# Assistant: listen only on a tap, speak only when spoken to

Status: approved by Mann, 2026-12-06. Size: a small change (web only).

## Why

The assistant opened with the microphone on and, in hands-free mode, turned it back
on after every reply. While Mann was typing and on a call in the background, it heard
the call and acted on it. Replies were read aloud even when he typed. He wants the
microphone to be something he turns on, and the voice to answer only when he talked.

## What it does

- **Listening starts only from the mic button inside the assistant.** Opening the
  assistant (sidebar, phone button, Ctrl/⌘ J) opens it ready to type; the microphone
  stays off.
- **One spoken request per tap.** After a recording is sent, the microphone stays off
  until the mic is tapped again. No hands-free loop: nothing turns listening back on
  by itself (not after a reply, a Save, or an error).
- **A spoken request gets a spoken reply** (and the reply shows in the chat).
  **A typed request gets a chat reply only**, never spoken. The same holds for what a
  Save on the card says: spoken only if the turn that made the card was spoken.
- **A speaker button on every assistant reply.** Tapping it reads that reply aloud;
  while it reads, the same button shows Stop and stops it. Tapping another reply's
  speaker stops the first and reads the second. A Hinglish reply is read from its
  Devanagari copy (the turn's `speech`) by a Hindi voice, as today, so each message
  keeps that copy.
- **The header's "read replies aloud" toggle goes**, with the `assistantVoice`
  preference. How you asked decides whether the reply is spoken; the per-message
  speaker covers the rest.

## Goals / non-goals

- Goal: the microphone is never on unless Mann tapped it for this request.
- Goal: typing never causes speech.
- Non-goal: better language detection, understanding edits, sharing tools, an eval
  suite — the next pieces of work, in that order.
- Non-goal: telling a voice from background noise while the mic *is* on (the
  recorder still decides by loudness).
- Anti-goal: a reply that starts speaking out of nowhere.

## Approaches

1. **Per-turn voice (picked).** Each turn remembers whether it was spoken; the reply
   is spoken only then. The mic is one-shot. Simple, matches how Mann described it.
2. Keep a hands-free mode but end it when he types. Rejected: the mic would still
   come back on by itself after spoken replies, which is what picked up the call.
3. Keep the global voice toggle and add the speaker button. Rejected: two controls
   for one question, and the toggle on "on" is what spoke over typed chats.

## Calls made (correctable)

- The phone's floating button and the sidebar button keep the mic icon but open for
  typing; the mic inside the panel starts listening.
- The 30 s "nothing said" sleep and the 45 s recording cap stay as they are.
- The per-message speaker shows on replies only (not on failed lines).

## Touches

`src/features/assistant/assistantOpen.ts`, `Assistant.tsx`, `AssistantPanel.tsx`,
`src/lib/preferences.ts` (drop `assistantVoice`), `e2e/assistant.mjs`. No backend change.
