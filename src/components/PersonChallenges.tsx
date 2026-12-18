// A person's challenges, on their page in the results (for their captain
// and the admin): the camp (place, points, each kind), the month challenge
// (level and how far), the Tahajjud round (nights of the goal). Each part
// shows only when there is something; every request is one small read.
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { t } from '../i18n';
import { fetchBoard, keptCamp, loadCamp } from '../services/campService';
import { fetchMyChallenges } from '../services/challengeService';
import { fetchRounds } from '../services/tahajjudService';
import { CAMP_KINDS, KIND_NAME, KIND_UNIT, phaseOf, rank, type Camp, type Ranked } from '../utils/camp';
import { LEVEL_NAME, MONTH_NAME, currentChallenge, linesOf, overall, type Challenge } from '../utils/challenges';
import { roundState, type RoundState } from '../utils/tahajjud';
import { loadCalendar } from '../app/fasting';
import { tonightKey } from '../app/tahajjudStore';
import { go } from '../app/route';

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString();

export const PersonChallenges: React.FC<{ memberId: string }> = ({ memberId }) => {
    const offset = useMemo(() => loadCalendar().offset, []);
    const cur = useMemo(() => currentChallenge(new Date(), offset), [offset]);
    const [camp, setCamp] = useState<{ camp: Camp; me: Ranked; of: number } | null>(null);
    const [month, setMonth] = useState<Challenge | null>(null);
    const [round, setRound] = useState<RoundState | null>(null);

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
        if (cur) fetchMyChallenges(memberId).then(list => { if (alive) setMonth(list.find(c => c.month === cur.span.key) ?? null); }).catch(() => undefined);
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

    if (!camp && !month && !round) return null;
    const pct = month && cur ? overall(linesOf(month, cur.span, cur.state === 'now' ? cur.day : 0)) : 0;

    return (
        <section className="pc">
            <h3 className="font-display pc-h">{t('Чакырыктар')}</h3>
            {camp && (
                <button type="button" className="pc-camp" onClick={() => go('#/challenges/camp')}>
                    <span className="pc-k eyebrow">{camp.camp.name}{phaseOf(camp.camp) === 'on' ? ` · ${t('жүрүп жатат')}` : ''}</span>
                    <span className="pc-camp-top">
                        <b className="font-display tabular">{camp.me.place}<small>/{camp.of}</small></b>
                        <span><b className="font-display tabular">{fmt(camp.me.score)}</b> {t('упай')}</span>
                        <ChevronRight className="w-4 h-4" />
                    </span>
                    <span className="pc-kinds">
                        {CAMP_KINDS.filter(k => (camp.me.totals[k] ?? 0) > 0).map(k => <span key={k}>{KIND_NAME[k]()} <b className="tabular">{KIND_UNIT[k](camp.me.totals[k] ?? 0)}</b></span>)}
                    </span>
                </button>
            )}
            <dl className="pc-rows">
                {month && cur && (
                    <div>
                        <dt>{t('{0} чакырыгы', MONTH_NAME[cur.span.month]())} · {LEVEL_NAME[month.level]()}</dt>
                        <dd><span className="pc-bar"><i style={{ width: `${Math.min(100, pct)}%` }} /></span><b className="tabular">{pct}%</b></dd>
                    </div>
                )}
                {round && (
                    <div>
                        <dt>{t('Тахажжуд')}</dt>
                        <dd><span className="pc-bar"><i style={{ width: `${Math.min(100, (round.count / round.goal) * 100)}%` }} /></span><b className="tabular">{round.count}/{round.goal}</b></dd>
                    </div>
                )}
            </dl>
        </section>
    );
};
