import type { Shift } from '../interfaces/shift.d';
import { formatDate, formatDateShort, formatTime } from './dateUtils';
import { api, type HttpError } from './api';
import { showAlert } from './dialog';
import type { TravelConflict } from './travelConflicts';
import { jobName } from './jobLabels';

export interface ShiftConflict {
    first: Shift;
    second: Shift;
}

const timeRange = (shift: Pick<Shift, 'startTime' | 'endTime'>) => `${formatTime(shift.startTime)} – ${formatTime(shift.endTime)}`;

export const describeShift = (shift: Shift) =>
    `${jobName(shift.job)} · ${formatDateShort(shift.startTime)}, ${timeRange(shift)}`;

/** The clashing shifts from a backend 409 SHIFT_OVERLAP response, or null for any other error. */
export const getOverlapConflicts = (err: unknown): Shift[] | null => {
    const response = (err as HttpError)?.response;
    const details = response?.data?.details as { code?: string; conflicts?: Shift[] } | undefined;
    return response?.status === 409 && details?.code === 'SHIFT_OVERLAP' ? (details.conflicts ?? null) : null;
};

/** Asks whether to keep a shift that overlaps `conflicts`. Resolves true for "Save Anyway". */
export const confirmOverlap = (conflicts: Shift[]): Promise<boolean> =>
    new Promise((resolve) => {
        const list = conflicts.map((shift) => `• ${describeShift(shift)}`).join('\n');
        showAlert(
            conflicts.length === 1 ? 'Overlaps another shift' : `Overlaps ${conflicts.length} shifts`,
            `${list}\n\nYou can't be in two places at once — save it anyway?`,
            [
                { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Save Anyway', onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) }
        );
    });

type ClashingShift = Pick<Shift, 'startTime' | 'endTime' | 'job'>;
export interface BulkClash {
    shift: ClashingShift;
    conflicts: ClashingShift[];
}

/** The new shifts that clash with another job, from a bulk save asked to check (`clashes: "ask"`), or null for any other error. */
export const getBulkClashes = (err: unknown): BulkClash[] | null => {
    const response = (err as HttpError)?.response;
    const details = response?.data?.details as { code?: string; clashes?: BulkClash[] } | undefined;
    return response?.status === 409 && details?.code === 'SHIFT_OVERLAP' ? (details.clashes ?? null) : null;
};

const MAX_LISTED = 4;

/** Asks what to do with new shifts that clash with another job. Resolves null for "Go Back". */
export const askAboutClashes = (clashes: BulkClash[]): Promise<'skip' | 'keep' | null> =>
    new Promise((resolve) => {
        const list = clashes
            .slice(0, MAX_LISTED)
            .map(({ shift, conflicts }) => `• ${formatDate(shift.startTime)}: ${[shift, ...conflicts].map((one) => `${jobName(one.job)} ${timeRange(one)}`).join(' and ')}`);
        if (clashes.length > MAX_LISTED) list.push(`• and ${clashes.length - MAX_LISTED} more`);
        const one = clashes.length === 1;
        showAlert(
            one ? 'One shift clashes with another' : `${clashes.length} shifts clash with others`,
            `${list.join('\n')}\n\nYou can’t be in two places at once. Add ${one ? 'it' : 'them'} anyway?`,
            [
                { text: 'Go Back', style: 'cancel', onPress: () => resolve(null) },
                { text: 'Leave Out', onPress: () => resolve('skip') },
                { text: 'Add Anyway', onPress: () => resolve('keep') },
            ],
            { cancelable: true, onDismiss: () => resolve(null) }
        );
    });

export interface ScheduleConflicts {
    overlaps: ShiftConflict[];
    travel: TravelConflict[];
}

/** Overlapping shifts (from now on) and travel-time conflicts (next 14 days), worked out by the backend. */
export const getConflicts = async (): Promise<ScheduleConflicts> => {
    const { data } = await api.get<{ data: ScheduleConflicts }>('/shifts/conflicts', {
        timeout: 30000, // travel checks may need several routing lookups
    });
    return data.data;
};
