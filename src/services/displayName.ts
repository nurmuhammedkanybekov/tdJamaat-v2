// The second admin's own name (e.g. "Daniel"), kept on the account itself:
// only that account can change it, whenever it likes. Shown with "Админ"
// under it in the menu, the chats and private messages.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Its own name first; a Google account's name until it sets one.
const read = (meta: unknown) => {
    const m = (meta ?? {}) as Record<string, unknown>;
    for (const k of ['display_name', 'full_name', 'name']) {
        const v = m[k];
        if (typeof v === 'string' && v.trim()) return v.trim().slice(0, 40);
    }
    return '';
};

export const useDisplayName = (): string => {
    const [name, setName] = useState('');
    useEffect(() => {
        let alive = true;
        supabase.auth.getSession().then(({ data }) => { if (alive) setName(read(data.session?.user.user_metadata)); }).catch(() => undefined);
        const { data } = supabase.auth.onAuthStateChange((_e, session) => setName(read(session?.user.user_metadata)));
        return () => { alive = false; data.subscription.unsubscribe(); };
    }, []);
    return name;
};

export const saveDisplayName = async (name: string) => {
    const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim().slice(0, 40) } });
    if (error) throw error;
};
