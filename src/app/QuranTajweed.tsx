// Tajweed in colour: our own mushaf text, unchanged, with the letters that
// carry a rule (public/quran/tajweed, from quran.com's marked text, see
// scripts/build-tajweed.mjs) in the colour a tajweed mushaf gives them.
import React from 'react';
import { useTajweed } from './useTajweed';
import type { TajweedRanges } from './quranData';
import { t } from '../i18n';

/** The rules, in the order a reader learns them, with the colour group each belongs to. */
const RULES: Array<{ cls: string[]; group: string; name: () => string }> = [
    { cls: ['madda_necessary'], group: 'm6', name: () => t('Мадд лазим · 6 харакат') },
    { cls: ['madda_obligatory'], group: 'm4', name: () => t('Мадд муттасил · 4–5 харакат') },
    { cls: ['madda_permissible'], group: 'm2', name: () => t('Мадд жаиз · 2, 4 же 6') },
    { cls: ['madda_normal'], group: 'm1', name: () => t('Мадд табиъи · 2 харакат') },
    { cls: ['ghunnah', 'idgham_ghunnah', 'ikhafa', 'ikhafa_shafawi', 'iqlab', 'idgham_shafawi'], group: 'gh', name: () => t('Ганна: ихфа, идгам, иклаб') },
    { cls: ['qalaqah'], group: 'qq', name: () => t('Калкала') },
    { cls: ['idgham_wo_ghunnah', 'idgham_mutajanisayn', 'idgham_mutaqaribayn'], group: 'id', name: () => t('Идгам ганнасыз') },
    { cls: ['ham_wasl', 'slnt', 'laam_shamsiyah'], group: 'sl', name: () => t('Окулбаган тамга') }
];

const NAME = new Map(RULES.map(r => [r.group, r.name] as const));
/** One verse, our own text unchanged, with its rules' letters in colour. */
export const TajweedVerse: React.FC<{ text: string; ranges: TajweedRanges }> = ({ text, ranges }) => {
    const out: React.ReactNode[] = [];
    let at = 0;
    ranges.forEach(([from, to, g], i) => {
        if (from < at || to > text.length) return;
        if (from > at) out.push(text.slice(at, from));
        out.push(<span key={i} className={`tj-c tj-${g}`} title={NAME.get(g)?.()}>{text.slice(from, to)}</span>);
        at = to;
    });
    if (at < text.length) out.push(text.slice(at));
    return <>{out}</>;
};

/** The colours, explained: a ruled row of keys under the switch. */
export const TajweedLegend: React.FC<{ compact?: boolean }> = ({ compact }) => (
    <ul className={`tj-legend ${compact ? 'is-compact' : ''}`}>
        {RULES.map(r => <li key={r.group}><i className={`tj-key tj-${r.group}`} />{r.name()}</li>)}
    </ul>
);

/** The switch, with its legend when on. */
export const TajweedSwitch: React.FC = () => {
    const [on, set] = useTajweed();
    return (
        <div className="tj-switch">
            <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="tj-toggle" data-on={on || undefined}>
                <span className="tj-dots" aria-hidden="true"><i className="tj-key tj-m6" /><i className="tj-key tj-gh" /><i className="tj-key tj-qq" /><i className="tj-key tj-m1" /></span>
                <span className="flex-1 text-left">{t('Тажвид түстөрү')}</span>
                <span className="tj-knob" aria-hidden="true"><i /></span>
            </button>
            {on && <TajweedLegend compact />}
        </div>
    );
};
