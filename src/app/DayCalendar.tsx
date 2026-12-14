// Four weeks of practice, one diamond per day: the more kinds of practice
// kept that day (zikr/salawat, tasbihat, Quran pages), the fuller the gold.
// The run of kept days and the best run sit beside it.
import React, { useMemo } from 'react';
import { isEnglish, t, dateLocale, isRussian } from '../i18n';
import { loadZikr } from '../utils/zikr';
import { loadPractice } from './practice';
import { bestRun, currentRun, lastMarks } from './consistency';

// The jamaat week runs Thursday → Wednesday, so the columns do too.
const WEEKDAYS_KY = ['Бш', 'Жм', 'Иш', 'Жк', 'Дш', 'Шш', 'Шр'];
const WEEKDAYS_EN = ['Th', 'Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We'];
const WEEKDAYS_RU = ['Чт', 'Пт', 'Сб', 'Вс', 'Пн', 'Вт', 'Ср'];

export const DayCalendar: React.FC<{ now: Date }> = ({ now }) => {
    const { marks, run, best } = useMemo(() => {
        const zikr = loadZikr(), practice = loadPractice();
        // 4 jamaat weeks, Thursday-first, ending with the week of today.
        const offset = (now.getDay() + 3) % 7; // 0 = Thursday
        const n = 21 + offset + 1;
        return { marks: lastMarks(zikr, practice, n, now), run: currentRun(zikr, practice, now), best: bestRun(zikr, practice) };
    }, [now]);
    const kept = marks.filter(m => m.level > 0).length;
    const names = isEnglish() ? WEEKDAYS_EN : isRussian() ? WEEKDAYS_RU : WEEKDAYS_KY;
    const todayKey = marks[marks.length - 1]?.key;
    const today = marks[marks.length - 1];
    return (
        <div className="daycal2">
            <dl className="acct-held daycal2-figs">
                <div><dt>{t('күн үзбөй')}</dt><dd className="tabular" style={{ color: run > 0 ? 'var(--gold)' : 'var(--text-muted)' }}>{run}</dd></div>
                <div><dt>{t('эң узун үзгүлтүксүз')}</dt><dd className="tabular" style={{ color: best > 0 ? undefined : 'var(--text-muted)' }}>{best}</dd></div>
                <div><dt>{t('ушул төрт аптада')}</dt><dd className="tabular" style={{ color: kept > 0 ? undefined : 'var(--text-muted)' }}>{kept}<small className="daycal2-of"> / {marks.length}</small></dd></div>
            </dl>
            <div className="daycal2-grid" role="img" aria-label={t('Акыркы {0} күндүн {1} күнүндө практика болду', marks.length, kept)}>
                {names.map(d => <span key={d} className="daycal2-head">{d}</span>)}
                {marks.map(m => (
                    <span key={m.key} className={`daycal2-day lv-${m.level} ${m.key === todayKey ? 'is-today' : ''}`}
                        title={`${m.date.toLocaleDateString(dateLocale() ?? 'ru-RU', { day: 'numeric', month: 'short' })} · ${t('зикир {0} · тасбихат {1} · бет {2}', m.zikr, m.tasbihat, m.pages)}`}>
                        <i aria-hidden="true" /><b className="tabular">{m.date.getDate()}</b>
                    </span>
                ))}
            </div>
            <div className="daycal2-foot">
                <span className="daycal2-legend"><i className="lv-1" />{t('бирөө')}<i className="lv-2" />{t('экөө')}<i className="lv-3" />{t('үчөө тең')}</span>
                <span className="daycal2-today">{today && today.level > 0 ? t('Бүгүн белгиленди') : t('Бүгүн азырынча зикир, тасбихат же Куран жок')}</span>
            </div>
        </div>
    );
};
