import React from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { figure, t } from '../i18n';
import { go } from './route';
import type { QadaPrayer } from '../utils/qada';
import { closedNow, prayed, qadaView } from '../utils/qada';
import { PRAYER_NAMES } from '../utils/prayer';
import { loadCity } from '../utils/city';
import { useQada } from './qadaStore';

/** On My Day, only for the one who keeps the count. One tap after the prayer that is on now. */
export const TodayKaza: React.FC<{ now: Date; prayer: QadaPrayer }> = ({ now, prayer }) => {
    const [store, update] = useQada();
    const v = qadaView(store, now);
    if (!v.left) return null;
    const goal = Math.min(v.today + v.left, (store.plan?.days ?? 1) * v.rows.length);
    const next = v.rows.find(r => r.p === prayer && r.left > 0) ?? v.rows.find(r => r.left > 0)!;
    const name = next.p === 'witr' ? t('Витир') : PRAYER_NAMES[next.p];
    const closed = !!closedNow(loadCity(), now);
    return (
        <div className="tk">
            <button type="button" className="tk-main" onClick={() => go('#/kaza')}>
                <span><b className="font-display">{t('Каза намаздар')}</b><small className="tabular">{v.today >= goal ? t('Бүгүнкү максат аткарылды') : t('бүгүн {0} / {1}', v.today, goal)} · {t('калганы {0}', figure(v.left))}</small></span>
                <ChevronRight className="w-4 h-4" />
            </button>
            {!closed && <button type="button" className="qd-did" onClick={() => update(s => prayed(s, next.p))} aria-label={t('{0} казасын окудум', name)}><Plus className="w-4 h-4" /><span>{name}</span></button>}
        </div>
    );
};
