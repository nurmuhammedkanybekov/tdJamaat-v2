// The camp at the head of the Challenges page: its name, when it starts (or
// which day it is on), its days as diamonds on a line, and where one stands
// (registered, asked, or not yet in). Shown while a camp is near, on or just
// over, to those signed in. Reads only what the phone already knows, then
// asks the database at most every ten minutes.
import { campName } from '../utils/personName';
import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Radio } from 'lucide-react';
import { CAMP_EVENT, fetchBoard, keptCamp, loadCamp } from '../services/campService';
import { dayOf, phaseOf, rank, type Camp } from '../utils/camp';
import { dayKey } from '../utils/zikr';
import { t } from '../i18n';
import { go } from './route';
import { Medallion } from '../components/Ornament';
import { campRange, campWhen, toDate } from './campWhen';

/** The camp's days as diamonds on a gold line, each with its weekday and date. */
export const CampDays: React.FC<{ camp: Camp }> = ({ camp }) => {
    const phase = phaseOf(camp);
    const WD = [t('Жк'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
    const days: Date[] = [];
    for (let d = toDate(camp.firstDay); d <= toDate(camp.lastDay); d.setDate(d.getDate() + 1)) days.push(new Date(d));
    const { day } = dayOf(camp, dayKey(new Date()));
    return (
        <span className="cmh-days" aria-hidden="true">
            {days.map((d, i) => (
                <span key={i} data-done={phase === 'over' || (phase === 'on' && i + 1 < day) || undefined} data-now={(phase === 'on' && i + 1 === day) || undefined}>
                    <i /><small>{WD[d.getDay()]}</small><b className="tabular">{d.getDate()}</b>
                </span>
            ))}
        </span>
    );
};

export const CampCard: React.FC = () => {
    const [kept, setKept] = useState(keptCamp);
    useEffect(() => {
        const on = () => setKept(keptCamp());
        window.addEventListener(CAMP_EVENT, on);
        loadCamp().then(k => setKept(k)).catch(() => undefined);
        return () => window.removeEventListener(CAMP_EVENT, on);
    }, []);
    // While it runs (or is over): where one stands, read once from the board.
    const [mine, setMine] = useState<{ place: number; score: number } | null>(null);
    const campId = kept?.camp?.id, uid = kept?.uid, inIt = kept?.status === 'in', live = !!kept?.camp && phaseOf(kept.camp) !== 'soon';
    useEffect(() => {
        if (!campId || !uid || !inIt || !live) return;
        let alive = true;
        fetchBoard(campId).then(rows => { const k = keptCamp(); const me = k?.camp ? rank(rows, k.camp.points).find(r => r.userId === uid) : null; if (alive && me) setMine({ place: me.place, score: me.score }); }).catch(() => undefined);
        return () => { alive = false; };
    }, [campId, uid, inIt, live]);
    const camp = kept?.camp;
    if (!camp || !kept?.uid) return null;
    const phase = phaseOf(camp);
    return (
        <button type="button" className="cmh" data-phase={phase} onClick={() => go('#/challenges/camp')}>
            <span className="cmh-orn" aria-hidden="true"><Medallion size={300} className="spin-slow" /></span>
            <span className="eyebrow">{t('Мелдеш')} · {campRange(camp)}</span>
            <b className="font-display">{campName(camp.name)}</b>
            <span className="cmh-when">{phase === 'on' && <Radio className="w-3.5 h-3.5" />}{campWhen(camp)}</span>
            <CampDays camp={camp} />
            <span className="cmh-foot">
                {kept.status === 'in' && mine && phase !== 'soon' ? <span className="is-in tabular">{t('{0}-орун', mine.place)} · {t('{0} упай', Math.floor(mine.score))}</span>
                    : kept.status === 'in' ? <span className="is-in"><Check className="w-3.5 h-3.5" />{phase === 'soon' ? t('Катталдыңыз') : t('Катышып жатасыз')}</span>
                    : kept.status === 'asked' ? <span>{t('Сурамыңыз күтүүдө')}</span>
                        : phase === 'over' ? <span /> : <span className="is-in">{t('Катышуу үчүн басыңыз')}</span>}
                <span className="cmh-go">{phase === 'over' ? t('Жыйынтык') : t('Тизме')}<ChevronRight className="w-3.5 h-3.5" /></span>
            </span>
        </button>
    );
};
