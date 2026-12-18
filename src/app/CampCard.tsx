// The camp's way in, where people already look (the Challenges page, My
// Day): shown while a camp is near, on or just over, for those in it or who
// may join it. Reads only what the phone already knows (no request).
import React, { useEffect, useState } from 'react';
import { ChevronRight, Radio } from 'lucide-react';
import { CAMP_EVENT, keptCamp, loadCamp } from '../services/campService';
import { phaseOf } from '../utils/camp';
import { t } from '../i18n';
import { go } from './route';
import { Medallion } from '../components/Ornament';

export const CampCard: React.FC<{ compact?: boolean }> = ({ compact }) => {
    const [kept, setKept] = useState(keptCamp);
    useEffect(() => {
        const on = () => setKept(keptCamp());
        window.addEventListener(CAMP_EVENT, on);
        // Kept for ten minutes, so this asks the database at most that often.
        loadCamp().then(k => setKept(k)).catch(() => undefined);
        return () => window.removeEventListener(CAMP_EVENT, on);
    }, []);
    const camp = kept?.camp;
    if (!camp || !kept?.uid) return null;
    const phase = phaseOf(camp);
    const line = phase === 'soon' ? t('Жакында башталат') : phase === 'on' ? t('Жүрүп жатат. Тизмени караңыз') : t('Бүттү. Жыйынтыгын караңыз');
    return (
        <button type="button" className={`camp-card${compact ? ' is-compact' : ''}`} onClick={() => go('#/challenges/camp')} data-phase={phase}>
            <span className="camp-card-orn" aria-hidden="true"><Medallion size={200} className="spin-slow" /></span>
            <span className="camp-card-k eyebrow">{phase === 'on' && <Radio className="w-3 h-3" />}{t('Мелдеш')}</span>
            <b className="font-display">{camp.name}</b>
            <small>{kept.status === 'in' ? line : kept.status === 'asked' ? t('Сурамыңыз күтүүдө') : t('Катышуу үчүн басыңыз')}</small>
            <ChevronRight className="camp-card-go w-4 h-4" />
        </button>
    );
};
