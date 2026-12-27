import React, { useMemo, useState } from 'react';
import type { DataFile } from '../../types';
import type { Insights } from '../../utils/insights';
import { PeopleTable } from './Standings';
import { ProgressView, Risers } from './ProgressView';
import { SeasonStandings } from './SeasonStandings';
import { ReportsView } from './ReportsView';
import { SeasonStars } from '../SeasonStars';
import { seasonNo, starsOf } from '../../utils/seasonStars';
import { t } from '../../i18n';

interface SeasonViewProps {
    data: DataFile;
    insights: Insights;
    selectedPeriod: number;
    setSelectedPeriod: (n: number) => void;
    onOpenProfile: (memberId: string) => void;
    onCompare: (kind: 'person' | 'house') => void;
}

export const SeasonView: React.FC<SeasonViewProps> = ({ data, insights, selectedPeriod, setSelectedPeriod, onOpenProfile, onCompare }) => {
    const last = data.weeks.length - 1;
    const [tab, setTab] = useState<'houses' | 'people' | 'reports'>('houses');
    const season = data.seasons.find(s => s.id === data.weeks[0]?.seasonId), final = !!season && season.lastWeek !== null;
    const stars = useMemo(() => (season ? season.result ?? starsOf(data, season, seasonNo(data, season.id), insights) : null), [data, season, insights]);
    return (
        <div className="space-y-16 sm:space-y-20">
            {stars && <SeasonStars r={stars} final={final} show={!!season?.result} onOpen={id => { if (insights.members.has(id)) onOpenProfile(id); }} />}
            <div>
                <div className="qd-how ss-tabs" role="tablist" aria-label={t('Сезон')}>
                    {([['houses', t('Үйлөр')], ['people', t('Адамдар')], ['reports', t('Отчеттор')]] as const).map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} data-on={tab === k || undefined} onClick={() => setTab(k)}><b>{label}</b></button>)}
                </div>
                <div key={tab} className="ss-pane space-y-16 sm:space-y-20" role="tabpanel">
                    {tab === 'houses' && <>
                        <SeasonStandings insights={insights} weekIndex={last} weekCount={data.weeks.length} />
                        <ProgressView data={data} insights={insights} onCompare={onCompare} />
                    </>}
                    {tab === 'people' && (
                        <div className="grid grid-cols-1 gap-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-20 items-start">
                            <PeopleTable insights={insights} weekIndex={last} scope="season" title={t('Катышуучулар')} onOpenProfile={onOpenProfile} limit={10} />
                            <Risers data={data} insights={insights} onOpenProfile={onOpenProfile} />
                        </div>
                    )}
                    {tab === 'reports' && <ReportsView data={data} selectedPeriod={selectedPeriod} setSelectedPeriod={setSelectedPeriod} />}
                </div>
            </div>
        </div>
    );
};
