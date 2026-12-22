import { campName } from '../utils/personName';
import React, { useEffect, useState } from 'react';
import { Check, ChevronRight, Hourglass, Plus, Radio } from 'lucide-react';
import { CAMP_EVENT, fetchBoard, fetchPast, keptCamp, loadCamp } from '../services/campService';
import { dayOf, phaseOf, rank, type Camp, type Ranked } from '../utils/camp';
import { dayKey } from '../utils/zikr';
import { t } from '../i18n';
import { ROMAN } from '../utils/roman';
import { go } from './route';
import { Corners, Medallion } from '../components/Ornament';
import { campLeft, campRange, campWhen, toDate } from './campWhen';
import { useNow } from '../hooks/useNow';

export const CampClock: React.FC<{ camp: Camp }> = ({ camp }) => {
    const now = useNow(20_000);
    const left = campLeft(camp, now);
    return <span className="cmh-when" data-last={left ? true : undefined}>{phaseOf(camp, now) === 'on' && (left ? <Hourglass className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />)}<span className="tabular">{campWhen(camp, now)}</span></span>;
};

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
    const [rows, setRows] = useState<Ranked[] | null>(null);
    const campId = kept?.camp?.id, uid = kept?.uid, inIt = kept?.status === 'in', live = !!kept?.camp && phaseOf(kept.camp) === 'on';
    useEffect(() => {
        if (!campId || !uid || !inIt || !live) return;
        let alive = true;
        const load = () => { fetchBoard(campId).then(r => { const k = keptCamp(); if (alive && k?.camp) setRows(rank(r, k.camp.points)); }).catch(() => undefined); };
        load();
        window.addEventListener(CAMP_EVENT, load);
        return () => { alive = false; window.removeEventListener(CAMP_EVENT, load); };
    }, [campId, uid, inIt, live]);
    const camp = kept?.camp;
    if (!camp || !kept?.uid) return null;
    const phase = phaseOf(camp);
    if (phase === 'over') return null;
    const me = rows?.find(r => r.userId === uid) ?? null;
    const above = me && me.place > 1 ? rows?.find(r => r.place === me.place - 1) ?? null : null;
    return (
        <section className="lc" data-phase={phase} aria-label={campName(camp.name)}>
            <Corners inset={8} size={24} />
            <span className="cmh-orn" aria-hidden="true"><Medallion size={360} className="spin-slow" /></span>
            <span className="eyebrow">{t('Мелдеш')} · {campRange(camp)}</span>
            <h2 className="lc-name font-display">{campName(camp.name)}</h2>
            <CampClock camp={camp} />
            {inIt && phase === 'on' && me && rows ? <>
                <div className="lc-me">
                    <span><b className="font-display tabular">{me.place}<small>/{rows.length}</small></b><small>{t('менин ордум')}</small></span>
                    <span><b className="font-display tabular">{Math.floor(me.score).toLocaleString()}</b><small>{t('менин упайым')}</small></span>
                </div>
                <Race rows={rows} me={me} />
                <p className="lc-say">{me.score <= 0 ? t('Биринчи жазууңузду кошуңуз.') : me.place === 1 ? t('Сиз алдыда барасыз.') : above ? t('{0}-орунга {1} упай калды', above.place, Math.max(1, Math.ceil(above.score - me.score))) : ''}</p>
                <button type="button" className="btn btn-primary lc-add" onClick={() => go('#/challenges/camp/add')}><Plus className="w-4 h-4" />{t('Аткарганымды кошуу')}</button>
                <button type="button" className="lc-all" onClick={() => go('#/challenges/camp')}>{t('Толук тизме')}<ChevronRight className="w-4 h-4" /></button>
            </> : <>
                <CampDays camp={camp} />
                <button type="button" className={kept.status === 'in' || kept.status === 'asked' ? 'lc-all' : 'btn btn-primary lc-add'} onClick={() => go('#/challenges/camp')}>
                    {kept.status === 'in' ? <><Check className="w-4 h-4" />{phase === 'soon' ? t('Катталдыңыз') : t('Катышып жатасыз')}</> : kept.status === 'asked' ? t('Сурамыңыз күтүүдө') : t('Катышуу')}<ChevronRight className="w-4 h-4" />
                </button>
            </>}
        </section>
    );
};

const Race: React.FC<{ rows: Ranked[]; me: Ranked }> = ({ rows, me }) => {
    const top = Math.max(1, rows[0]?.score ?? 1);
    const at = (r: Ranked) => `${3 + (Math.max(0, r.score) / top) * 94}%`;
    return (
        <div className="race" role="img" aria-label={t('{0} катышуучунун арасында {1}-орун', rows.length, me.place)}>
            <span className="race-way"><i style={{ width: at(me) }} /></span>
            {rows.filter(r => r.userId !== me.userId).map(r => <i key={r.userId} className="race-dot" data-medal={r.score > 0 && r.place <= 3 ? ['gold', 'silver', 'bronze'][r.place - 1] : undefined} style={{ left: at(r) }} />)}
            <i className="race-me" style={{ left: at(me) }} />
            {rows[0] && rows[0].userId !== me.userId && rows[0].score > 0 && <span className="race-top">{rows[0].name} · {Math.floor(rows[0].score).toLocaleString()}</span>}
        </div>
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
