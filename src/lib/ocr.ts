import type { ExtractedShift } from "../interfaces/shift.d";
import { api } from "./api";
import { deviceTimeZone } from "./dateUtils";

export interface ScanResult {
  shifts: ExtractedShift[];
  /** The stronger readers were busy and the quick one read it: a shift may be missing */
  quickRead?: boolean;
}

/** Reads the shifts for `employeeName` out of a photo of a schedule. Nothing is saved yet. */
export const extractShiftsFromImage = async (image: File, employeeName: string, signal?: AbortSignal): Promise<ScanResult> => {
  const formData = new FormData();
  formData.append("image", image);
  formData.append("employeeName", employeeName);
  // A schedule shows "9:00" with no zone — the backend reads it as this browser's local time
  formData.append("timeZone", deviceTimeZone());

  // The backend answers within 45 s of getting the photo (SCAN_LIMITS); the rest is for a slow upload
  const { data } = await api.post<{ data: ScanResult }>("/ocr/extract-shifts", formData, { timeout: 75000, signal });
  return data.data;
};

export interface ScanUsage {
  limit: number;
  left: number;
  /** The person's next midnight */
  resetsAt: string;
}

/** Scans left today, or null when the backend isn't counting them. */
export const getScanUsage = async (): Promise<ScanUsage | null> => {
  const { data } = await api.get<{ data: ScanUsage | null }>("/ocr/usage", { params: { timeZone: deviceTimeZone() } });
  return data.data;
};
