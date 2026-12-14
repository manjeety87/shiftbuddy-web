import { api } from './api';

// The owner's People page: owners (from the server's settings), admins, and the history.

export interface Owner {
    email: string;
    name: string | null;
    userId: string | null;
    /** A verified account with this email exists (an owner must have one) */
    active: boolean;
}
export interface Admin {
    userId: string;
    name: string;
    email: string;
    since: string;
    addedBy: string | null;
}
export interface AuditEntry {
    id: string;
    at: string;
    actorEmail: string | null;
    action: 'grant' | 'revoke' | 'denied';
    targetEmail: string | null;
    detail: string | null;
    ip: string | null;
}
export interface People {
    owners: Owner[];
    admins: Admin[];
    history: AuditEntry[];
}

export const getPeople = async () => (await api.get<{ data: People }>('/admin/people')).data.data;

export const addAdmin = async (email: string, password?: string) => (await api.post<{ data: People }>('/admin/people', { email: email.trim(), ...(password && { password }) })).data.data;

export const removeAdmin = async (userId: string) => (await api.delete<{ data: People }>(`/admin/people/${userId}`)).data.data;
