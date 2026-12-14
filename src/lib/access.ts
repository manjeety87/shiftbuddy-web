import { useEffect, useState } from 'react';
import { api } from './api';
import { useUser } from './session';

// What the signed-in person may do in the admin pages, asked of the server once per visit
// (GET /auth/access). Only for showing or hiding admin things: every admin page's data is
// checked again by the server, which answers 404 to anyone without the permission.

export type Permission = 'errors:read' | 'errors:manage' | 'admins:manage';
export interface Access {
    loaded: boolean;
    roles: string[];
    permissions: Permission[];
}

const NONE: Access = { loaded: false, roles: [], permissions: [] };
let cached: { userId: string; access: Promise<Access> } | null = null;

const load = (userId: string) => {
    if (cached?.userId !== userId) {
        cached = {
            userId,
            access: api
                .get<{ data: { roles: string[]; permissions: Permission[] } }>('/auth/access')
                .then(({ data }) => ({ loaded: true, ...data.data }))
                // Not known (offline, or an older server): no admin things shown
                .catch(() => {
                    cached = null;
                    return { ...NONE, loaded: true };
                }),
        };
    }
    return cached.access;
};

export const useAccess = (): Access => {
    const user = useUser();
    const [access, setAccess] = useState<Access>(NONE);
    useEffect(() => {
        let current = true;
        void load(user.id).then((value) => current && setAccess(value));
        return () => {
            current = false;
        };
    }, [user.id]);
    return access;
};

export const canDo = (access: Access, permission: Permission) => access.permissions.includes(permission);
