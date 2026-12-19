"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { confirmProposal, getAssistantMemory, keepConversation, refreshAfterLostReply, sendToAssistant, transcribeRecording, type AssistantAction, type AssistantTurn, type AssistantPage, type HistoryLine, type KeptLine, type Proposal, type Saved } from "@/lib/assistant";
import { clearShiftMissed } from "@/lib/missedShifts";
import { closeAllSheets, openNewShift, openSheet } from "@/lib/sheets";
import { deleteShift } from "@/lib/shifts";
import { AssistantPanel, type Message } from "./AssistantPanel";
import { useFeatureToggle } from "@/components/FeatureSwitches";
import { closeAssistant, onAssistantOpenChange, useAssistantOpen } from "./assistantOpen";
import { canRecord, useRecorder } from "./recorder";
import { speak, stopSpeaking } from "./speech";

const PAGES: AssistantPage[] = ["home", "shifts", "calendar", "jobs", "timesheet", "sharing", "settings"];
// An open mic turns itself off after this long with nothing said and nothing waiting
const SLEEP_AFTER_MS = 30_000;
// The kept conversation is written once things settle, not on every line of a reply
const KEEP_DELAY_MS = 1500;
// Long enough to notice; after that Buddy is calm again
const CHEER_MS = 2600;
// Good news only: confetti on "Shift removed" would be odd
const CHEERED: Saved["type"][] = ["addShifts", "addJob", "logHours"];

type RequestError = { response?: { data?: { message?: string } | null } };
const errorText = (err: unknown) => (err as RequestError).response?.data?.message ?? "Couldn’t reach ShiftBuddy. Check your connection and try again.";
/** No answer at all (timeout, dropped connection): the request may still have done its work */
const isLost = (err: unknown) => !(err as RequestError).response;

/** What a Save on the card did, said the way the button said it */
const savedText = (saved: Saved) => {
  if (saved.type === "editShift") return "Shift changed.";
  if (saved.type === "removeShifts") return saved.count === 1 ? "Shift removed." : `${saved.count} shifts removed.`;
  if (saved.type === "markMissed") return "Marked as missed.";
  if (saved.type === "logHours") return saved.count === 1 ? "Hours saved." : `Hours saved for ${saved.count} shifts.`;
  if (saved.type === "addJob") return "Job added.";
  if (saved.type === "editJob") return "Job changed.";
  if (saved.type === "deleteJob") return "Job deleted.";
  if (saved.type === "restoreJob") return "Job is back.";
  if (saved.type === "shareSchedule") return "Schedule shared.";
  if (saved.type === "stopSharing") return "Stopped sharing.";
  if (saved.type === "restoreShare") return "Sharing again.";
  const added = saved.count === 1 ? "Shift added." : `${saved.count} shifts added.`;
  return saved.skipped ? `${added} ${saved.skipped} clashed with shifts you have and ${saved.skipped === 1 ? "was" : "were"} skipped.` : added;
};

// The assistant floats above the page and keeps working when it opens a panel (a
// shift's details). A panel is a modal <dialog>: everything outside it goes inert and
// under it. So the assistant moves inside the topmost open dialog while there is one.
// Watched only while the assistant is open: watching the page all the time re-rendered the
// shell in the middle of every page change. Removals count too — React takes a closed panel
// off the page before its cleanup closes the dialog.
const subscribeToDialogs = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["open"] });
  return () => observer.disconnect();
};
const topDialog = () => {
  const open = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
  return open.length ? open[open.length - 1] : null;
};
const subscribeToNothing = () => () => {};
const noDialog = () => null;

/**
 * The assistant: talk or type, and ShiftBuddy adds shifts, marks one missed, adds
 * hours or opens a place — anything that saves waits on a card for a yes. The
 * conversation lives here (in memory, this tab only) and is sent with each turn; the
 * backend owns every rule.
 */
export function Assistant() {
  const { open } = useAssistantOpen();
  const router = useRouter();
  const pathname = usePathname();
  const { features, toggle: setFeature } = useFeatureToggle();
  const remember = features.rememberChats;
  const [messages, setMessages] = useState<Message[]>([]);
  // What the account keeps: loaded once, and whether they ever chose (asked once if not)
  const [memory, setMemory] = useState({ loaded: false, decided: true });
  const [pending, setPending] = useState<Proposal | null>(null);
  const [phase, setPhase] = useState<"idle" | "thinking" | "speaking">("idle");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState("");
  // Counts what was just added; Buddy celebrates until the timer clears it
  const [cheer, setCheer] = useState(0);
  // The line being read aloud: its speaker shows Stop
  const [reading, setReading] = useState<number | null>(null);
  const host = useSyncExternalStore(open ? subscribeToDialogs : subscribeToNothing, open ? topDialog : noDialog, noDialog);

  const sendVoiceRef = useRef<(audio: Blob) => void>(() => {});
  // Every browser listens the same way: a recording that ShiftBuddy writes down in the
  // language it was spoken in (English, Hinglish or Hindi — no switch to set)
  const recorder = useRecorder({ onRecording: (audio) => sendVoiceRef.current(audio) });
  const { start: startRecording, stop: stopListening, error: listenError, recording: hearing } = recorder;

  // Read inside async flows, where state from the render that started them is stale
  const live = useRef({ messages, pending, open });
  useEffect(() => {
    live.current = { messages, pending, open };
  });
  // Whether the waiting card came from a spoken request: its Save is then spoken too
  const cardSpoken = useRef(false);
  // Ids follow the last line, so lines carried over from another visit never collide. Known
  // at once (not only inside the update), so a reply can be read aloud as it is added.
  const lastId = useRef(0);
  const add = useCallback((message: Omit<Message, "id">) => {
    const id = Math.max(lastId.current, live.current.messages.at(-1)?.id ?? 0) + 1;
    lastId.current = id;
    setMessages((list) => [...list, { ...message, id }]);
    return id;
  }, []);

  const celebrate = useCallback((saved: Saved | null) => {
    if (saved && saved.count > 0 && CHEERED.includes(saved.type)) setCheer((count) => count + 1);
  }, []);
  useEffect(() => {
    if (cheer === 0) return;
    const timer = setTimeout(() => setCheer(0), CHEER_MS);
    return () => clearTimeout(timer);
  }, [cheer]);

  // Carry on where they stopped, when they keep chats (on the account: any device)
  useEffect(() => {
    let cancelled = false;
    getAssistantMemory()
      .then((kept) => {
        if (cancelled) return;
        // Only into an empty conversation: never over what was said since it opened
        if (kept.messages.length > 0) setMessages((current) => (current.length > 0 ? current : kept.messages));
        setMemory({ loaded: true, decided: kept.decided });
      })
      .catch(() => {
        // Can't reach it now: carry on without, and don't ask
        if (!cancelled) setMemory({ loaded: true, decided: true });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!remember || !memory.loaded) return;
    const timer = setTimeout(() => {
      // A failure is noise on another day; the card and errors are never kept
      const lines: KeptLine[] = messages.filter((line) => !line.failed).map(({ id, role, text, speech, saved, undone }) => ({ id, role, text, speech, saved, undone }));
      keepConversation(lines).catch(() => {
        // Not kept this time; the next line tries again
      });
    }, KEEP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [remember, memory.loaded, messages]);

  /** The one-time question's answer, which is the feature itself (Settings › Features) */
  const chooseMemory = (keep: boolean) => {
    setMemory((current) => ({ ...current, decided: true }));
    void setFeature("rememberChats", keep);
  };
  const askToRemember = memory.loaded && !memory.decided && messages.some((line) => line.role === "assistant" && !line.failed);


  const page = PAGES.find((name) => pathname.startsWith(`/${name}`));

  const runAction = useCallback(
    (action: AssistantAction) => {
      if (action.type === "openPage") {
        closeAllSheets();
        router.push(`/${action.page}`);
      } else if (action.type === "openShift") openSheet({ kind: "shift", shiftId: action.shiftId });
      else if (action.type === "closePanels") closeAllSheets();
      else if (action.panel === "newShift") openNewShift();
      else if (action.panel === "newJob") openSheet({ kind: "job" });
      else if (action.panel === "addHours") openSheet({ kind: "timeEntry" });
      else openSheet({ kind: action.panel });
    },
    [router],
  );

  const startListening = useCallback(() => void startRecording(), [startRecording]);

  /** After a reply the mic stays off: one request per tap */
  const settle = useCallback(() => setPhase("idle"), []);

  /** Reads one line aloud (its Devanagari copy when it has one); its speaker shows Stop until it ends or is cut off */
  const read = useCallback(async (id: number, text: string) => {
    setReading(id);
    await speak(text);
    setReading((current) => (current === id ? null : current));
  }, []);

  /** Speaks a reply — never with the panel closed, and never into an open mic (it would hear itself as the next request) */
  const say = useCallback(
    async (id: number, text: string) => {
      if (!live.current.open) return;
      stopListening();
      setPhase("speaking");
      await read(id, text);
    },
    [read, stopListening],
  );

  /** A reply's speaker: reads it, or stops it while it reads (another line being read stops first) */
  const readAloud = (message: Message) => {
    stopListening();
    stopSpeaking();
    // Stop shows as stopped at once: some browsers never report the end of a cancelled reading
    if (reading === message.id) setReading(null);
    else void read(message.id, message.speech ?? message.text);
  };

  /** Before a turn goes out: its own voice must not be heard as the next request */
  const beginTurn = useCallback((): HistoryLine[] => {
    stopListening();
    stopSpeaking();
    setPhase("thinking");
    return live.current.messages.filter((line) => !line.failed).map(({ role, text: said }) => ({ role, text: said }));
  }, [stopListening]);

  /** A spoken request gets a spoken reply; a typed one only a line in the chat */
  const finishTurn = useCallback(
    async (turn: AssistantTurn, spoken: boolean) => {
      const id = add({ role: "assistant", text: turn.reply, speech: turn.speech ?? undefined, saved: turn.saved ?? undefined });
      celebrate(turn.saved);
      setPending(turn.pending);
      if (turn.pending) cardSpoken.current = spoken;
      turn.actions.forEach(runAction);
      if (spoken) await say(id, turn.speech ?? turn.reply);
      settle();
    },
    [add, celebrate, runAction, say, settle],
  );

  const failTurn = useCallback(
    (err: unknown, retry?: string, cardWaited = false) => {
      if (isLost(err) && cardWaited) {
        // A "yes" whose answer got lost may have saved: the card goes (it may be done), the lists refresh
        setPending(null);
        refreshAfterLostReply();
        add({ role: "assistant", text: "I didn’t hear back from ShiftBuddy, so that may have saved. Your calendar is up to date — have a look before asking again.", failed: true });
      } else {
        add({ role: "assistant", text: errorText(err), failed: true, retry });
      }
      setPhase("idle");
    },
    [add],
  );

  const send = useCallback(
    async (text: string, spoken = false) => {
      const message = text.trim();
      if (!message) return;
      const history = beginTurn();
      // The card leaves as soon as they answer it; the reply brings the next one, or none
      const waiting = live.current.pending;
      setPending(null);
      add({ role: "user", text: message });
      setDraft("");
      try {
        await finishTurn(await sendToAssistant({ message, history, pending: waiting, page }), spoken);
      } catch (err) {
        // A refusal changed nothing, so the card comes back; a lost reply may have saved it
        if (!isLost(err)) setPending(waiting);
        failTurn(err, message, waiting !== null);
      }
    },
    [add, page, beginTurn, finishTurn, failTurn],
  );

  /** A recording: written down first (shown as theirs), then sent like a typed message */
  const sendVoice = useCallback(
    async (audio: Blob) => {
      beginTurn();
      let heard: string;
      try {
        heard = await transcribeRecording(audio);
      } catch (err) {
        // Nothing was sent to the assistant yet, so nothing can have saved
        add({ role: "assistant", text: errorText(err), failed: true });
        setPhase("idle");
        return;
      }
      // Nothing clear was said: the mic waits for the next tap
      if (!heard) return settle();
      await send(heard, true);
    },
    [add, beginTurn, send, settle],
  );

  useEffect(() => {
    sendVoiceRef.current = (audio) => void sendVoice(audio);
  }, [sendVoice]);

  const startTalking = useCallback(() => {
    stopSpeaking();
    setPhase("idle");
    startListening();
  }, [startListening]);

  const stopTalking = useCallback(() => {
    stopListening();
    stopSpeaking();
    setReading(null);
    setPhase((current) => (current === "speaking" ? "idle" : current));
  }, [stopListening]);

  /** A clean slate: the conversation, the card and anything being said or heard */
  const startOver = () => {
    stopTalking();
    setPending(null);
    setMessages([]);
  };

  // It opens ready to type (the mic starts only from its button); closing ends listening and speech
  useEffect(
    () =>
      onAssistantOpenChange((next) => {
        if (!next.open) stopTalking();
      }),
    [stopTalking],
  );

  // An open mic stops after a quiet stretch with nothing waiting: a forgotten open mic
  // shouldn't keep listening to the room
  useEffect(() => {
    if (!hearing || pending) return;
    const timer = setTimeout(stopTalking, SLEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [hearing, pending, stopTalking]);

  const save = async () => {
    if (!pending) return;
    stopSpeaking();
    setSaving(true);
    try {
      const saved = await confirmProposal(pending);
      celebrate(saved);
      setPending(null);
      const text = savedText(saved);
      const id = add({ role: "assistant", text, saved });
      if (cardSpoken.current) await say(id, text);
      settle();
    } catch (err) {
      add({ role: "assistant", text: errorText(err), failed: true });
    } finally {
      setSaving(false);
    }
  };

  const undo = async (message: Message) => {
    const saved = message.saved;
    if (!saved) return;
    try {
      if (saved.undo) await confirmProposal(saved.undo);
      else if (saved.type === "addShifts") await Promise.all(saved.shiftIds.map(deleteShift));
      else if (saved.type === "markMissed") await clearShiftMissed(saved.shiftIds[0]);
      setMessages((list) => list.map((line) => (line.id === message.id ? { ...line, undone: true } : line)));
    } catch (err) {
      add({ role: "assistant", text: errorText(err), failed: true });
    }
  };

  if (!open) return null;

  return createPortal(
    <AssistantPanel
      // A new host remounts the panel; everything it shows lives up here
      key={host ? "in-dialog" : "page"}
      overDialog={host !== null}
      messages={messages}
      pending={pending}
      phase={phase}
      listening={hearing}
      listenError={listenError}
      canListen={canRecord()}
      draft={draft}
      saving={saving}
      onDraft={setDraft}
      onSend={(text) => void send(text)}
      onMic={() => (hearing ? stopTalking() : startTalking())}
      // Cutting the voice off ends `say`, and the turn carries on from there
      onStopSpeaking={stopSpeaking}
      reading={reading}
      cheering={cheer > 0}
      onReadAloud={readAloud}
      onSave={() => void save()}
      onDismissCard={() => setPending(null)}
      onNewChat={startOver}
      askToRemember={askToRemember}
      onRemember={chooseMemory}
      onUndo={(message) => void undo(message)}
      onClose={closeAssistant}
    />,
    host ?? document.body,
  );
}
