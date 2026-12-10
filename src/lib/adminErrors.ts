import { api } from './api';

// The Errors page (admins only): the kinds of error the server kept, with the triage agent's verdicts.

export type ErrorVerdict = 'bug' | 'noise' | 'watch';
export type ErrorStatus = 'open' | 'resolved' | 'muted';
export type ErrorFilter = 'open' | 'bugs' | 'noise' | 'all';

export interface Triage {
    summary: string;
    cause: string;
    fix: string;
    confidence: 'low' | 'medium' | 'high';
    by?: 'rules' | 'agent';
}

export interface ErrorGroupSummary {
    id: string;
    source: 'api' | 'web';
    kind: 'crash' | 'notFound';
    name: string;
    message: string;
    where: string;
    count: number;
    hourCount: number;
    firstSeen: string;
    lastSeen: string;
    status: ErrorStatus;
    verdict: ErrorVerdict | null;
    triage: Triage | null;
    regression: boolean;
    emailedAt: string | null;
}

export interface ErrorSample {
    id: string;
    at: string;
    stack: string | null;
    userId: string | null;
    release: string | null;
    userAgent: string | null;
    statusCode: number | null;
}

export interface ErrorGroupDetail extends ErrorGroupSummary {
    topFrame: string | null;
    triagedAt: string | null;
    samples: ErrorSample[];
}

export const getErrors = async (filter: ErrorFilter) => (await api.get<{ data: { groups: ErrorGroupSummary[] } }>('/admin/errors', { params: { filter } })).data.data.groups;

export const getErrorGroup = async (id: string) => (await api.get<{ data: ErrorGroupDetail }>(`/admin/errors/${id}`)).data.data;

export const setErrorStatus = async (id: string, status: ErrorStatus) => (await api.patch<{ data: ErrorGroupDetail }>(`/admin/errors/${id}`, { status })).data.data;

export const triageAgain = async (id: string) => (await api.post<{ data: ErrorGroupDetail }>(`/admin/errors/${id}/triage`)).data.data;
