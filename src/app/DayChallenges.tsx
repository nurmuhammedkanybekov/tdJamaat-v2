import { campName } from '../utils/personName';
import React, { useEffect, useState } from 'react';
import { Crown, MoonStar, Tent } from 'lucide-react';
import { t } from '../i18n';
import { Seal } from './Seal';
import { ChallengeToday } from '../components/ChallengeToday';
import { useTahajjud, tonightKey } from './tahajjudStore';
import { GOAL, currentRound } from '../utils/tahajjud';
import { loadCalendar } from './fasting';
import { CAMP_EVENT, keptCamp } from '../services/campService';
import { dayOf, endsAt, phaseOf } from '../utils/camp';
import { campLeft, resultSeen } from './campWhen';
import { useNow } from '../hooks/useNow';
import { dayKey } from '../utils/zikr';
import { hm } from './campWhen';

const TahajjudSeal: React.FC = () => {
    const [s] = useTahajjud();
    const st = currentRound(s, tonightKey(), loadCalendar().offset), live = st && st.status !== 'over' ? st : null;
    return <Seal icon={MoonStar} to="#/challenges/tahajjud" name={t('Тахажжуд')} on={!!live} unit={t('түн')}
        line={!live ? t('Кошулуу') : live.status === 'soon' ? t('{0} күндөн кийин башталат', live.until) : live.status === 'won' ? t('Толду') : t('{0} түн калды', Math.max(0, live.nightsLeft))}
        fig={live ? <>{live.count}<small>/{live.goal}</small></> : GOAL}
        parts={live ? live.grid.map(g => ({ f: g.done ? 1 : 0, now: g.today })) : Array.from({ length: GOAL }, () => ({ f: 0 }))} />;
};

const CampSeal: React.FC = () => {
    const [kept, setKept] = useState(keptCamp);
    useEffect(() => { const on = () => setKept(keptCamp()); window.addEventListener(CAMP_EVENT, on); return () => window.removeEventListener(CAMP_EVENT, on); }, []);
    useNow(20_000);
    const now = new Date();
    const camp = kept?.camp;
    if (!camp || kept?.status !== 'in') return null;
    const phase = phaseOf(camp), { day, of } = dayOf(camp, dayKey(now)), left = campLeft(camp, now), start = new Date(camp.startsAt);
    if (phase === 'over' && (resultSeen(camp) || Date.now() - endsAt(camp).getTime() > 3 * 864e5)) return null;
    return <Seal icon={phase === 'over' ? Crown : Tent} to="#/challenges/camp" name={campName(camp.name)} on unit={t('күн')}
        line={phase === 'over' ? t('Жеңүүчүлөрдү көрүү') : left ? t('{0} калды', left) : phase === 'on' ? t('{0}-күн', day) : t('саат {0} башталат', hm(start))}
        fig={phase === 'on' ? <>{day}<small>/{of}</small></> : of}
        parts={Array.from({ length: of }, (_, i) => ({ f: phase === 'over' || (phase === 'on' && i + 1 < day) ? 1 : 0, now: phase === 'on' && i + 1 === day }))} />;
};

export const DayChallenges: React.FC<{ memberId: string }> = ({ memberId }) => (
    <nav className="seals day-seals" aria-label={t('Чакырыктар')}>
        <CampSeal />
        <ChallengeToday memberId={memberId} compact />
        <TahajjudSeal />
    </nav>
);
