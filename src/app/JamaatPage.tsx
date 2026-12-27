import { isAdminRole } from '../services/authService';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import type { Theme } from '../theme';
import type { DataFile } from '../types';
import { t } from '../i18n';
import { AppFrame, Waiting } from './AppFrame';
import { AppContext } from './context';
import { useSelf } from './self';
import { useMemberData } from './memberData';
import { fetchJamaatFile } from '../services/dataService';
import { JoinJamaat } from './JoinJamaat';
import { JamaatStory } from '../components/JamaatStory';
import { SeasonStars } from '../components/SeasonStars';
import { lastAnnounced } from '../utils/seasonStars';
import { buildInsights } from '../utils/insights';
import { defaultSeasonId, seasonView } from '../utils/seasons';

export const JamaatPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const ctx = useContext(AppContext);
    const { self } = useSelf();
    const staff = ctx.signedIn && (isAdminRole(ctx.role) || ctx.role === 'leader' || ctx.role === 'admin2');
    const member = !ctx.signedIn && ctx.member?.status === 'linked';
    const full = useMemberData();
    const [mine, setMine] = useState<DataFile | null | undefined>(undefined);
    useEffect(() => { if (member) fetchJamaatFile().then(setMine).catch(() => setMine(null)); }, [member]);
    const source = staff ? full.data : member ? mine : null;

    const view = useMemo(() => {
        if (!source) return null;
        const sid = defaultSeasonId(source);
        const d = sid !== null ? seasonView(source, sid) : source;
        return { d, id: sid, ins: buildInsights(d), name: source.seasons.find(s => s.id === sid)?.name ?? '' };
    }, [source]);

    const told = source ? lastAnnounced(source.seasons) : null;

    const stars = told?.result ? <SeasonStars r={told.result} final show me={self?.memberId ?? (ctx.member?.status === 'linked' ? ctx.member.link.memberId : null)} /> : null;

    return (
        <AppFrame page="jamaat" title={t('Жамаат')} theme={theme} onToggleTheme={onToggleTheme}>
            {!staff && !member ? (
                ctx.member?.status === 'checking' ? <Waiting /> : <JoinJamaat what="jamaat" />
            ) : member && mine === null ? (
                <p className="max-w-[34rem] mx-auto text-center pt-10 text-[0.95rem]" style={{ color: 'var(--text-muted)' }}>{t('Жамааттын жыйынтыгы мүчөлөр үчүн азырынча ачыла элек. Админ supabase/jamaat-view-2026-11.sql файлын иштетиши керек.')}</p>
            ) : !view ? <Waiting /> : (
                <div className="max-w-[60rem] mx-auto pt-2">
                    {told?.id === view.id && stars}
                    <JamaatStory data={view.d} insights={view.ins} seasonName={view.name} ownHouseId={self?.houseId ?? ctx.houseId ?? null} />
                    {told?.id !== view.id && stars}
                    {member && <p className="text-[0.78rem] italic text-center mt-10" style={{ color: 'var(--text-muted)' }}>{t('Башка үйлөрдүн сандары аты-жөнсүз көрсөтүлөт.')}</p>}
                </div>
            )}
        </AppFrame>
    );
};
