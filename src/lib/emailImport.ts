import type { ExtractedShift } from "../interfaces/shift.d";
import { api } from "./api";
import { createChangeSignal } from "./changeSignal";

// Fired when an import is added or dismissed, so Home's list drops it
const importsChanged = createChangeSignal();
export const emitEmailImportsChanged = importsChanged.emit;
export const useEmailImportsChanged = importsChanged.useChanged;

/**
 * Shifts from email: a private address that the person's employer emails are forwarded to
 * (a Gmail filter, or by hand). What comes in waits here until it is reviewed; the shifts
 * are saved the way a scan's are, with POST /shifts/bulk.
 */
export interface EmailImport {
  id: string;
  receivedAt: string;
  /** The employer's address, e.g. dimensions@dollarama.com */
  fromAddress: string;
  subject: string;
  /** "dimensions": read by rule (Dollarama); "ai": read by the AI; "none": couldn't be read */
  reader: "dimensions" | "ai" | "none";
  periodStart: string | null;
  periodEnd: string | null;
  shifts: ExtractedShift[];
}

export interface EmailImportStatus {
  /** False until the server has an inbound domain: no address can be made yet */
  enabled: boolean;
  address: string | null;
  /** Gmail's "confirm forwarding" email arrived: its link turns forwarding on */
  confirmation: { url: string | null; code: string | null; receivedAt: string } | null;
  lastEmailAt: string | null;
  imports: EmailImport[];
}

export const getEmailImport = async (): Promise<EmailImportStatus> => {
  const { data } = await api.get<{ data: EmailImportStatus }>("/email-import");
  return data.data;
};

/** The address, made the first time; `rotate` replaces it (the old one stops working). */
export const ensureEmailAddress = async (rotate = false): Promise<EmailImportStatus> => {
  const { data } = await api.post<{ data: EmailImportStatus }>("/email-import/address", rotate ? { rotate } : {});
  return data.data;
};

export const setEmailImportStatus = async (id: string, status: "ADDED" | "DISMISSED"): Promise<void> => {
  await api.patch(`/email-import/${id}`, { status });
  emitEmailImportsChanged();
};

/** "Dollarama" from dimensions@dollarama.com: the part of the domain a person recognises */
export const senderName = (address: string) => {
  const domain = address.split("@")[1] ?? address;
  const name = domain.split(".").slice(-2, -1)[0] ?? domain;
  return name.charAt(0).toUpperCase() + name.slice(1);
};

/** Gmail's search for the sender: one click to "Create filter" from it */
export const gmailSearchFor = (address: string) => `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(`from:${address}`)}`;
export const GMAIL_FORWARDING_SETTINGS = "https://mail.google.com/mail/u/0/#settings/fwdandpop";
