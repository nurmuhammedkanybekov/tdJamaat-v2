// The Week tab: your house (the desk), the week's top three, then the two
// league tables. Who leads the week is the hero above (AppHeader).
import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { DataFile } from '../../types';
import type { Insights, MemberSeries, MemberWeek } from '../../utils/insights';
import { weekComplete, weekOf } from '../../utils/insights';
import { Laureate, Podium } from '../Podium';
import { HouseTable, PeopleTable } from './Standings';
import { t } from '../../i18n';
import { HornBand, StarField } from '../motion';
import { WeekPulse } from './WeekPulse';

interface OverviewViewProps {
    data: DataFile;
    weekIndex: number;
    insights: Insights;
    onOpenProfile: (memberId: string) => void;
    /** The logged-in captain's (or admin's) desk, shown first. */
    desk?: React.ReactNode;
    /** Admin and captains: the challenges, on the Jamaat tab. */
    onChallenges?: () => void;
}

const MORE_KEY = 'tdjamaat-week-more';

export const OverviewView: React.FC<OverviewViewProps> = ({ data, weekIndex, insights, onOpenProfile, desk, onChallenges }) => {
    const week = data.weeks[weekIndex];
    const [more, setMore] = useState(() => { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } });
    const top = useMemo(() => [...insights.members.values()]
        .map(s => ({ s, w: weekOf(s.weeks, weekIndex) }))
        .filter((x): x is { s: MemberSeries; w: MemberWeek } => !!x.w && x.w.submitted && x.w.score > 0 && x.w.rank !== null && x.w.rank <= 3)
        .sort((a, b) => a.w.rank! - b.w.rank!)
        .slice(0, 3), [insights, weekIndex]);

    return (
        <div className="space-y-16 sm:space-y-20">
            {desk}
            {top.length > 0 && (
                // The week's glory, on the night stage: black and gold whatever
                // the theme, the stars, a ram's-horn band above and below.
                <section aria-label={t('Аптанын үч мыктысы')} className="stage">
                    <StarField count={38} />
                    <HornBand className="stage-band" />
                    <div className="stage-inner">
                    <div className="text-center mb-10 sm:mb-12">
                        <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('{0}-апта', week.weekNumber)}</div>
                        <h2 className="font-display stage-title mt-2">{t('Аптанын үч мыктысы')}</h2>
                        {/* Before every house has entered, the three can still change. */}
                        {!weekComplete(week) && <p className="stage-sofar">{t('Азырынча: {0} / {1} үй киргизди', week.teams.filter(x => x.submitted).length, week.teams.length)}</p>}
                    </div>
                    <div key={`podium-${weekIndex}`} className="hidden sm:block">
                        <Podium top={top} weekIndex={weekIndex} onOpen={onOpenProfile} />
                    </div>
                    <div key={`list-${weekIndex}`} className="sm:hidden divide-y divide-[var(--border)]">
                        {top.map(({ s, w }, i) => <Laureate key={s.id} s={s} w={w} weekIndex={weekIndex} onOpen={() => onOpenProfile(s.id)} delay={i * 120} />)}
                    </div>
                    </div>
                    <HornBand className="stage-band" />
                </section>
            )}
            <HouseTable insights={insights} weekIndex={weekIndex} scope="week" week={week} />
            {onChallenges && (
                <button type="button" className="ov-ch" onClick={onChallenges}>
                    <span className="eyebrow">{t('Чакырыктар')}</span>
                    <span>{t('Ай чакырыгы жана Тахажжуд, үйлөр боюнча')}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
            )}
            {/* The rest of the week is there for whoever wants it: folded, one tap away. */}
            <section className="ov-more">
                <button type="button" className="ov-more-b" aria-expanded={more} onClick={() => setMore(m => { try { localStorage.setItem(MORE_KEY, m ? '0' : '1'); } catch { /* not critical */ } return !m; })}>
                    <span>{more ? t('Кыскача көрүү') : t('Толук жыйынтык')}</span>
                    <small>{t('ар бир иштин алдыңкысы, эң көп көтөрүлгөндөр, бардык катышуучулар')}</small>
                    <ChevronDown className="w-4 h-4" style={{ transform: more ? 'rotate(180deg)' : undefined }} />
                </button>
                {more && <div className="space-y-16 sm:space-y-20 mt-12">
                    <WeekPulse data={data} insights={insights} weekIndex={weekIndex} onOpenProfile={onOpenProfile} />
                    <PeopleTable insights={insights} weekIndex={weekIndex} scope="week" title={t('Бардык катышуучулар')} onOpenProfile={onOpenProfile} limit={12} columns />
                </div>}
            </section>
        </div>
    );
};
