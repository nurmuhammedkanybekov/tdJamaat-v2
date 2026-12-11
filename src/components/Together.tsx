// The jamaat together: what everyone who took this month's challenge did,
// added up. No names and no order: the month is each one's own race, and this
// only says that one is not alone in it.
import React, { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { Together as Sums } from '../services/challengeService';
import { fetchTogether } from '../services/challengeService';

export const Together: React.FC<{ month: string }> = ({ month }) => {
    const [v, setV] = useState<Sums | null>(null);
    useEffect(() => {
        let live = true;
        fetchTogether(month).then(x => { if (live) setV(x); }).catch(() => undefined);
        return () => { live = false; };
    }, [month]);
    // A handful of people would be no crowd (and too easy to tell apart).
    if (!v || v.people < 3) return null;
    const figs = ([
        [v.fasts, t('күн орозо')], [v.nights, t('түн тахажжуд')], [v.tarawih, t('таравих')],
        [v.pages, t('бет Куран')], [v.sections, t('бөлүм Жевшен')], [v.books, t('бет китеп')]
    ] as Array<[number, string]>).filter(([n]) => n > 0);
    if (!figs.length) return null;
    return (
        <section className="tog" aria-label={t('Жамаат бирге')}>
            <p className="tog-k"><span className="eyebrow">{t('Жамаат бирге')}</span><small>{t('{0} адам', v.people)}</small></p>
            <ul className="tog-figs">
                {figs.map(([n, l]) => <li key={l}><b className="font-display tabular">{n.toLocaleString()}</b><span>{l}</span></li>)}
            </ul>
        </section>
    );
};
