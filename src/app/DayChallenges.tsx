import { campName } from '../utils/personName';
import React, { useEffect, useState } from 'react';
import { Check, MoonStar } from 'lucide-react';
import { t } from '../i18n';
import { go } from './route';
import { ChallengeToday } from '../components/ChallengeToday';
import { useTahajjud, tonightKey } from './tahajjudStore';
import { currentRound, toggleNight } from '../utils/tahajjud';
import { loadCalendar } from './fasting';
import { CAMP_EVENT, keptCamp } from '../services/campService';
import { dayOf, endsAt, phaseOf } from '../utils/camp';
import { campLeft, resultSeen } from './campWhen';
import { useNow } from '../hooks/useNow';
import { Crown } from 'lucide-react';
import { dayKey } from '../utils/zikr';
import { hm } from './campWhen';

const TahajjudCol: React.FC<{ from: string; running: boolean }> = ({ from, running }) => {
    const [s, update] = useTahajjud();
    const tonight = tonightKey();
    const st = currentRound(s, tonight, loadCalendar().offset);
    const on = !!st && st.status === 'on';
    const done = on && (st.grid.some(g => g.key === tonight && g.done) || s.nights.includes(tonight));
    const open = () => go('#/challenges/tahajjud');
    return (
        <div className="now3-col">
            {on ? (
                <button type="button" className={`now3-gem is-round ${done ? 'is-done' : ''}`} aria-pressed={done} aria-label={done ? t('Бул түн белгиленди') : t('Тахажжуд окудум')} onClick={() => update(x => toggleNight(x, tonight))}>
                    {done && <Check className="w-4 h-4" strokeWidth={2} />}
                </button>
            ) : (
                <button type="button" className="now3-ar" onClick={open} aria-hidden="true" tabIndex={-1}><MoonStar className="w-8 h-8" strokeWidth={1.1} /></button>
            )}
            <button type="button" className="now3-link" onClick={open}>
                <span className="now3-t font-display">{t('Тахажжуд')}</span>
                <span className="now3-s tabular">{on ? `${st.count} / ${st.goal} · ${running ? t('азыр') : from}` : st?.status === 'soon' ? t('{0} күндөн кийин башталат', st.until) : t('Кошулуу')}</span>
            </button>
        </div>
    );
};

const CampCol: React.FC = () => {
    const [kept, setKept] = useState(keptCamp);
    useEffect(() => { const on = () => setKept(keptCamp()); window.addEventListener(CAMP_EVENT, on); return () => window.removeEventListener(CAMP_EVENT, on); }, []);
    useNow(20_000);
    const now = new Date();
    const camp = kept?.camp;
    if (!camp || kept?.status !== 'in') return null;
    const phase = phaseOf(camp);
    if (phase === 'over') {
        if (resultSeen(camp) || Date.now() - endsAt(camp).getTime() > 3 * 864e5) return null;
        return (
            <button type="button" className="now3-col" onClick={() => go('#/challenges/camp')}>
                <span className="now3-n" aria-hidden="true"><Crown className="w-8 h-8" strokeWidth={1.2} /></span>
                <span className="now3-t font-display">{campName(camp.name)}</span>
                <span className="now3-s">{t('Жеңүүчүлөрдү көрүү')}</span>
            </button>
        );
    }
    const { day, of } = dayOf(camp, dayKey(new Date()));
    const start = new Date(camp.startsAt), left = campLeft(camp, now);
    return (
        <button type="button" className="now3-col" onClick={() => go('#/challenges/camp')}>
            <span className="now3-n font-display tabular" aria-hidden="true">{phase === 'on' ? <>{day}<small>/{of}</small></> : start.getDate()}</span>
            <span className="now3-t font-display">{campName(camp.name)}</span>
            <span className="now3-s tabular">{left ? t('{0} калды', left) : phase === 'on' ? t('{0}-күн', day) : t('саат {0} башталат', hm(start))}</span>
        </button>
    );
};

export const DayChallenges: React.FC<{ memberId: string; tahajjudFrom: string; tahajjudRunning: boolean }> = ({ memberId, tahajjudFrom, tahajjudRunning }) => (
    <div className="now3 day-ch">
        <ChallengeToday memberId={memberId} compact />
        <TahajjudCol from={tahajjudFrom} running={tahajjudRunning} />
        <CampCol />
    </div>
);
