import { useEffect, useState } from 'react';
import { getInitialAuthUser, subscribeToAuthChanges } from '../services/authService';
import type { AuthUser } from '../services/authService';

const same = (a: AuthUser | null, b: AuthUser | null) => a === b || (!!a && !!b && a.role === b.role && a.houseId === b.houseId && !!a.person === !!b.person);

export const useAuthUser = () => {
    const [authUser, setAuthUser] = useState<AuthUser | null>(null);
    const [checked, setChecked] = useState(false);
    useEffect(() => {
        getInitialAuthUser()
            .then(setAuthUser)
            .catch(() => setAuthUser(null))
            .finally(() => setChecked(true));
        return subscribeToAuthChanges(user => { setAuthUser(was => (same(was, user) ? was : user)); setChecked(true); });
    }, []);
    return { authUser, checked };
};
