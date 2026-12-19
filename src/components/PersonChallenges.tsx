// A person's challenges, on their page in the results (for their captain
// and the admin): the camp (place, points, each kind), the month challenge
// (level and how far), the Tahajjud round (nights of the goal). Each part
// shows only when there is something; every request is one small read.
import { campName } from '../utils/personName';
import React, { useEffect, useMemo, useState } from 'react';
import { t } from '../i18n';
import { fetchBoard, keptCamp, loadCamp } from '../services/campService';
import { fetchMyChallenges, localChallenge } from '../services/challengeService';
import { fetchRounds } from '../services/tahajjudService';
import { CAMP_KINDS, KIND_NAME, KIND_UNIT, phaseOf, rank, type Camp, type Ranked } from '../utils/camp';
import { LEVEL_NAME, MONTH_NAME, currentChallenge, linesOf, overall, type Challenge } from '../utils/challenges';
import { cleanTahajjud, currentRound, roundState, type RoundState } from '../utils/tahajjud';
import { loadZikr } from '../utils/zikr';
import { loadCalendar } from '../app/fasting';
import { tonightKey } from '../app/tahajjudStore';
import { go } from '../app/route';

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString();

/** own: one's own page, read from this phone first (the month and the
 *  Tahajjud round as kept here), then from the jamaat's tables. */
export const PersonChallenges: React.FC<{ memberId: string; own?: boolean }> = ({ memberId, own }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(new Date(), offset), [offset]);
    const [camp, setCamp] = useState<{ camp: Camp; me: Ranked; of: number } | null>(null);
    const [month, setMonth] = useState<Challenge | null>(() => (own && cur ? localChallenge(memberId, cur.span.key) : null));
    const [round, setRound] = useState<RoundState | null>(() => {
        if (!own) return null;
        const st = currentRound(cleanTahajjud(loadZikr().tahajjud), tonightKey(), offset);
        return st && st.status !== 'over' ? st : null;
    });

    useEffect(() => {
        let alive = true;
        // The camp: the board, and this person on it (by their member id).
        (async () => {
            const k = keptCamp()?.camp ? keptCamp()! : await loadCamp();
            if (!k.camp) return;
            const rows = await fetchBoard(k.camp.id);
            const ranked = rank(rows, k.camp.points);
            const me = ranked.find(r => r.memberId === memberId);
            if (alive && me) setCamp({ camp: k.camp, me, of: ranked.length });
        })().catch(() => undefined);
        // The month challenge of this month.
        if (cur) fetchMyChallenges(memberId).then(list => { const m = list.find(c => c.month === cur.span.key); if (alive && m) setMonth(m); }).catch(() => undefined);
        // The Tahajjud round now running.
        const since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
        fetchRounds(since).then(rows => {
            const mine = (rows ?? []).filter(r => r.memberId === memberId).sort((a, b) => b.start.localeCompare(a.start))[0];
            if (!alive || !mine) return;
            const st = roundState({ nights: mine.nights, rounds: [{ start: mine.start, joined: 0 }] }, mine.start, tonightKey(), offset);
            if (st.status !== 'over') setRound(st);
        }).catch(() => undefined);
        return () => { alive = false; };
    }, [memberId, cur, offset]);

    if (!camp && !month && !round) return own ? (
        <section className="pc">
            <h3 className="font-display pc-h">{t('Чакырыктар')}</h3>
            <p className="pc-empty">{t('Азырынча эч бир чакырыкка катышкан жоксуз. Мелдеш, ай чакырыгы жана Тахажжуд «Чакырыктар» барагында.')}</p>
        </section>
    ) : null;
    const pct = month && cur ? overall(linesOf(month, cur.span, cur.state === 'now' ? cur.day : 0)) : 0;

    return (
        <section className="pc">
            <h3 className="font-display pc-h">{t('Чакырыктар')}</h3>
            <div className="chg pc-grid">
                {camp && (
                    <button type="button" className="chg-cell" onClick={() => go('#/challenges/camp')}>
                        <span className="chg-name">{campName(camp.camp.name)}</span>
                        <span className="chg-fig font-display tabular">{camp.me.place}<small>/{camp.of}</small></span>
                        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${camp.of > 1 ? ((camp.of - camp.me.place) / (camp.of - 1)) * 100 : 100}%` }} /></span>
                        <small className="chg-line tabular">{t('{0} упай', fmt(camp.me.score))}{phaseOf(camp.camp) === 'on' ? ` · ${t('жүрүп жатат')}` : ''}</small>
                    </button>
                )}
                {month && cur && (
                    <div className="chg-cell">
                        <span className="chg-name">{t('{0} чакырыгы', MONTH_NAME[cur.span.month]())}</span>
                        <span className="chg-fig font-display tabular">{pct}<small>%</small></span>
                        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, pct)}%` }} /></span>
                        <small className="chg-line">{LEVEL_NAME[month.level]()}</small>
                    </div>
                )}
                {round && (
                    <div className="chg-cell">
                        <span className="chg-name">{t('Тахажжуд')}</span>
                        <span className="chg-fig font-display tabular">{round.count}<small>/{round.goal}</small></span>
                        <span className="chg-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (round.count / round.goal) * 100)}%` }} /></span>
                        <small className="chg-line">{t('{0} түн калды', Math.max(0, round.nightsLeft))}</small>
                    </div>
                )}
            </div>
            {camp && CAMP_KINDS.some(k => (camp.me.totals[k] ?? 0) > 0) && (
                <ul className="pc-kinds">
                    {CAMP_KINDS.filter(k => (camp.me.totals[k] ?? 0) > 0).map(k => <li key={k}><span>{KIND_NAME[k]()}</span><b className="tabular">{KIND_UNIT[k](camp.me.totals[k] ?? 0)}</b></li>)}
                </ul>
            )}
        </section>
    );
};
