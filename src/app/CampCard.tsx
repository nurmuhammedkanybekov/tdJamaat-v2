import { campName } from '../utils/personName';
import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Radio } from 'lucide-react';
import { CAMP_EVENT, fetchBoard, fetchPast, keptCamp, loadCamp } from '../services/campService';
import { dayOf, phaseOf, rank, type Camp, type Ranked } from '../utils/camp';
import { dayKey } from '../utils/zikr';
import { t } from '../i18n';
import { ROMAN } from '../utils/roman';
import { go } from './route';
import { Medallion } from '../components/Ornament';
import { campRange, campWhen, toDate } from './campWhen';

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
    if (phase === 'over') return null;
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
                        : <span className="is-in">{t('Катышуу үчүн басыңыз')}</span>}
                <span className="cmh-go">{t('Тизме')}<ChevronRight className="w-3.5 h-3.5" /></span>
            </span>
        </button>
    );
};

const PastRow: React.FC<{ camp: Camp }> = ({ camp }) => {
    const [res, setRes] = useState<{ top: Ranked[]; me: Ranked | null; of: number } | null>(null);
    useEffect(() => {
        let alive = true;
        const uid = keptCamp()?.uid;
        fetchBoard(camp.id).then(rows => {
            const all = rank(rows, camp.points);
            if (alive) setRes({ top: all.filter(r => r.score > 0).slice(0, 3), me: all.find(r => r.userId === uid) ?? null, of: all.length });
        }).catch(() => undefined);
        return () => { alive = false; };
    }, [camp]);
    const year = camp.lastDay.slice(0, 4);
    return (
        <li>
            <button type="button" className="pcr" onClick={() => go(`#/challenges/camp/${camp.id}`)}>
                <span className="pcr-when tabular">{campRange(camp)}{year !== String(new Date().getFullYear()) ? ` ${year}` : ''}</span>
                <b className="pcr-name font-display">{campName(camp.name)}</b>
                <span className="pcr-top">
                    {res?.top.map((r, i) => <span key={r.userId} data-medal={['gold', 'silver', 'bronze'][i]}><i className="font-display">{ROMAN[r.place - 1] ?? r.place}</i>{r.name}</span>)}
                </span>
                <span className="pcr-me">
                    {res?.me && <><b className="font-display tabular">{res.me.place}<small>/{res.of}</small></b><small>{t('менин ордум')}</small></>}
                    <ChevronRight className="w-4 h-4" />
                </span>
            </button>
        </li>
    );
};

export const PastCamps: React.FC = () => {
    const [list, setList] = useState<Camp[]>(() => { const k = keptCamp(); return k?.camp && k.status === 'in' && phaseOf(k.camp) === 'over' ? [k.camp] : []; });
    useEffect(() => {
        let alive = true;
        const load = () => { if (keptCamp()?.uid) fetchPast().then(l => { if (alive) setList(l); }).catch(() => undefined); };
        load();
        window.addEventListener(CAMP_EVENT, load);
        return () => { alive = false; window.removeEventListener(CAMP_EVENT, load); };
    }, []);
    if (!list.length) return null;
    return (
        <section className="pcr-sec">
            <h2 className="chg-h font-display">{t('Өткөн мелдештер')}</h2>
            <ul>{list.map(c => <PastRow key={c.id} camp={c} />)}</ul>
        </section>
    );
};
