// The captain's form, beside the paper: what each member's app counted this
// week (src/utils/appWeek). Three places, from wide to narrow:
//  • over the form, how many members use the app and how many numbers it
//    would raise, with one button for all;
//  • under a member's name, the app's week and a button for that member;
//  • under each number the app knows, a mark: the same as the app (✓), more
//    on paper (the paper stands), or more in the app (tap to take it).
// The paper and the app count the same deeds: the larger is taken, never both.
import React from 'react';
import { Check, PenLine, Smartphone } from 'lucide-react';
import type { MetricValues } from '../types';
import type { AppWeek, Metric } from '../utils/appWeek';
import { APP_METRICS, appMore, markOf } from '../utils/appWeek';
import { metricLabel, metricName } from '../utils/metrics';
import { t } from '../i18n';

export const AppSummary: React.FC<{ weeks: Map<string, AppWeek>; actualOf: (id: string) => MetricValues | null; locked: boolean; onTakeAll: () => void }> = ({ weeks, actualOf, locked, onTakeAll }) => {
    let more = 0;
    for (const [id, w] of weeks) { const a = actualOf(id); if (a) more += appMore(a, w); }
    return (
        <section className="appsum" aria-label={t('Колдонмодогу сандар')}>
            <div className="appsum-top">
                <Smartphone className="w-4 h-4 flex-shrink-0" />
                <p className="flex-1 min-w-0">
                    <b>{t('Колдонмо: {0} адамдын бул аптадагы сандары', weeks.size)}</b>
                    <span>{more ? t('{0} сан колдонмодо формадагыдан көп', more) : t('Формадагы сандар колдонмодогудан кем эмес')}</span>
                </p>
                {!locked && more > 0 && <button type="button" className="appsum-all" onClick={onTakeAll}>{t('Баарын алуу')}</button>}
            </div>
            <p className="appsum-rule">{t('Кагаз менен колдонмо бир эле ибадатты санайт, ошондуктан экөөнүн чоңу алынат, кошулбайт. Китеп, орозо, нафил кагаздан гана.')}</p>
            <ul className="appsum-key" aria-label={t('Белгилер')}>
                <li><i className="am is-same"><Check className="w-3 h-3" /></i>{t('колдонмо менен бирдей')}</li>
                <li><i className="am is-paper"><PenLine className="w-3 h-3" /></i>{t('кагазда көбүрөөк')}</li>
                <li><i className="am is-app"><Smartphone className="w-3 h-3" /></i>{t('колдонмодо көбүрөөк: бассаңыз, коюлат')}</li>
            </ul>
        </section>
    );
};

/** Under a member's name: the app's week, and taking it. */
export const MemberAppLine: React.FC<{ app: AppWeek; actual: MetricValues; locked: boolean; onTake: () => void }> = ({ app, actual, locked, onTake }) => {
    const more = appMore(actual, app);
    const known = APP_METRICS.filter(k => app[k] !== undefined);
    return (
        <div className="amline">
            <Smartphone className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
            <span className="amline-n tabular">
                {known.map((k, i) => <span key={k} title={metricName(k)}>{i > 0 && ' · '}{metricLabel(k)} <b>{app[k]}</b></span>)}
            </span>
            {!locked && (more > 0
                ? <button type="button" className="amline-take" onClick={onTake}>{t('Колдонмодон алуу')} <span className="tabular">+{more}</span></button>
                : <span className="amline-ok"><Check className="w-3.5 h-3.5" />{t('эске алынды')}</span>)}
        </div>
    );
};

/** Under one number: how it stands against the app. */
export const CellMark: React.FC<{ metric: Metric; typed: number; app: AppWeek | undefined; locked: boolean; onTake: (n: number) => void }> = ({ metric, typed, app, locked, onTake }) => {
    const a = app?.[metric];
    const mark = markOf(typed, a);
    if (!mark || a === undefined) return <span className="am-slot" aria-hidden="true" />;
    if (mark === 'same') return <span className="am-slot"><i className="am is-same" title={t('Колдонмодо да {0}', a)}><Check className="w-3 h-3" /></i></span>;
    if (mark === 'paper-more') return <span className="am-slot"><i className="am is-paper" title={t('Кагазда көбүрөөк; колдонмодо {0}', a)}><PenLine className="w-3 h-3" /><span className="am-sep" aria-hidden="true">›</span><Smartphone className="w-2.5 h-2.5" /><small className="tabular">{a}</small></i></span>;
    return (
        <span className="am-slot">
            <button type="button" className="am is-app" disabled={locked} onClick={() => onTake(a)} title={t('Колдонмодо {0}: алуу', a)} aria-label={t('{0}: колдонмодогу {1} санын алуу', metricName(metric), a)}>
                <Smartphone className="w-3 h-3" /><small className="tabular">{a}</small>
            </button>
        </span>
    );
};
