import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Compass, History, MoonStar, Sun, Sunrise } from 'lucide-react';
import type { Theme } from '../theme';
import { t } from '../i18n';
import { AppFrame } from './AppFrame';
import { PrayerTimetable } from '../components/PrayerSheet';
import { OrnamentDivider } from '../components/Ornament';
import { go } from './route';
import type { City } from '../utils/prayer';
import { PRAYER_NAMES, clock, prayerTimes, untilText, voluntaryTimes } from '../utils/prayer';
import { loadCity } from '../utils/city';
import { useNow } from '../hooks/useNow';
import { useHashAnchor } from '../hooks/useHashAnchor';

const Voluntary: React.FC = () => {
    const [city, setCity] = useState<City>(loadCity);
    useEffect(() => { const on = () => setCity(loadCity()); window.addEventListener('tdjamaat-city', on); return () => window.removeEventListener('tdjamaat-city', on); }, []);
    const now = useNow();
    const day = useMemo(() => { const d = new Date(now); d.setHours(12, 0, 0, 0); return d; }, [now]);
    const v = useMemo(() => voluntaryTimes(city, day), [city, day]);
    const times = useMemo(() => prayerTimes(city, day), [city, day]);
    const c = (d: Date) => clock(d, city.tz);
    const yIsha = useMemo(() => prayerTimes(city, new Date(day.getTime() - 86400000)).isha, [city, day]);
    const from = yIsha.getTime(), to = times.dhuhr.getTime();
    const night = v.tahajjud.from.getTime() > times.sunrise.getTime() ? { a: new Date(v.tahajjud.from.getTime() - 86400000), b: new Date(v.tahajjud.to.getTime() - 86400000) } : { a: v.tahajjud.from, b: v.tahajjud.to };
    const x = (d: Date) => Math.min(100, Math.max(0, ((d.getTime() - from) / (to - from)) * 100));
    const state = (a: Date, b: Date) => now >= a && now <= b ? 'now' : now < a ? 'ahead' : 'past';
    const rows = [
        { key: 'tahajjud', icon: MoonStar, name: t('Тахажжуд'), a: v.tahajjud.from, b: v.tahajjud.to, time: `${c(v.tahajjud.from)} – ${c(v.tahajjud.to)}`, about: t('Түндүн акыркы үчтөн биринде, уйкудан тургандан кийин окулат. Түн шамдан багымдатка чейин эсептелет. Бүгүн түн ортосу {0}.', c(v.tahajjud.midnight)) },
        { key: 'ishraq', icon: Sunrise, name: t('Ишрак'), a: v.ishraq, b: new Date(v.ishraq.getTime() + 40 * 60000), time: c(v.ishraq), about: t('Күн чыгып, бир аз көтөрүлгөндөн кийин (күн чыккандан болжол менен 20 мүнөт өткөндө).') },
        { key: 'duha', icon: Sun, name: t('Духа'), a: v.duha.from, b: v.duha.to, time: `${c(v.duha.from)} – ${c(v.duha.to)}`, about: t('Ишрактан бешимге аз калганга чейин окулат. Күндүн төрттөн бири өткөндө окуу артыкча.') }
    ];
    return (
        <section id="nafil" className="vol" style={{ scrollMarginTop: '5rem' }}>
            <OrnamentDivider />
            <div className="text-center mt-8">
                <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Нафил намаздар')}</div>
                <h2 className="font-display text-[2rem] leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>{t('Түн жана таң')}</h2>
            </div>
            <div className="vol-band" aria-hidden="true">
                <span className="vol-sky is-night" style={{ left: 0, width: `${x(times.fajr)}%` }} />
                <span className="vol-sky is-dawn" style={{ left: `${x(times.fajr)}%`, width: `${x(times.sunrise) - x(times.fajr)}%` }} />
                <span className="vol-sky is-day" style={{ left: `${x(times.sunrise)}%`, right: 0 }} />
                {rows.map(r => { const a = r.key === 'tahajjud' ? night.a : r.a, b = r.key === 'tahajjud' ? night.b : r.b; return <span key={r.key} className="vol-seg" data-k={r.key} style={{ left: `${x(a)}%`, width: `${Math.max(1.2, x(b) - x(a))}%` }}><b>{r.name}</b></span>; })}
                {[['isha', yIsha], ['fajr', times.fajr], ['dhuhr', times.dhuhr]].map(([k, d]) => (
                    <span key={k as string} className={`vol-tick ${k === 'isha' ? 'is-first' : k === 'dhuhr' ? 'is-last' : ''}`} style={{ left: `${x(d as Date)}%` }}><small>{PRAYER_NAMES[k as keyof typeof PRAYER_NAMES]}</small><em className="tabular">{c(d as Date)}</em></span>
                ))}
                {now.getTime() > from && now.getTime() < to && <span className="vol-now" style={{ left: `${x(now)}%` }} />}
            </div>
            <ul className="vol-list">
                {rows.map(r => {
                    const st = state(r.a, r.b);
                    return (
                        <li key={r.key} className="vol-item" data-state={st}>
                            <span className="vol-ic" aria-hidden="true"><r.icon className="w-5 h-5" strokeWidth={1.3} /></span>
                            <div className="min-w-0 flex-1">
                                <div className="vol-top">
                                    <span className="font-display vol-name">{r.name}</span>
                                    <span className="font-display tabular vol-time">{r.time}</span>
                                </div>
                                <div className="vol-state">{st === 'now' ? t('азыр окуу убактысы') : st === 'ahead' ? t('{0} калды', untilText(r.a.getTime() - now.getTime())) : t('бүгүнкү убактысы өттү')}</div>
                                <p>{r.about}</p>
                            </div>
                        </li>
                    );
                })}
            </ul>
            <p className="text-[0.8rem] italic mt-4" style={{ color: 'var(--text-muted)' }}>{t('Бул убакыттар намаз убактыларынан эсептелет. Так чектерин имамыңыздан сураңыз.')}</p>
        </section>
    );
};

export const NamazPage: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    useHashAnchor(['nafil']);
    return (
    <AppFrame page="namaz" title={t('Намаз убактылары')} theme={theme} onToggleTheme={onToggleTheme}>
        <div className="max-w-[38rem] mx-auto pt-6">
            <PrayerTimetable arc />
            <Voluntary />
            <button onClick={() => go('#/salah')} className="row-link w-full mt-10 py-4 flex items-center gap-4 text-left" style={{ borderTop: '1px solid var(--gold-dim)' }}>
                <CheckCheck className="w-6 h-6 flex-shrink-0" strokeWidth={1.3} style={{ color: 'var(--gold)' }} />
                <span className="flex-1">
                    <span className="block font-display text-[1.3rem]" style={{ color: 'var(--text-primary)' }}>{t('Намаз күндөлүгү')}</span>
                    <span className="block text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Беш намазды белгилөө жана айдын көрүнүшү')}</span>
                </span>
            </button>
            <button onClick={() => go('#/kaza')} className="row-link w-full py-4 flex items-center gap-4 text-left" style={{ borderTop: '1px solid var(--border)' }}>
                <History className="w-6 h-6 flex-shrink-0" strokeWidth={1.3} style={{ color: 'var(--gold)' }} />
                <span className="flex-1">
                    <span className="block font-display text-[1.3rem]" style={{ color: 'var(--text-primary)' }}>{t('Каза намаздар')}</span>
                    <span className="block text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Калган намаздардын эсеби жана күндүк максат')}</span>
                </span>
            </button>
            <button onClick={() => go('#/qibla')} className="row-link w-full py-4 flex items-center gap-4 text-left" style={{ borderTop: '1px solid var(--gold-dim)', borderBottom: '1px solid var(--border)' }}>
                <Compass className="w-6 h-6 flex-shrink-0" strokeWidth={1.3} style={{ color: 'var(--gold)' }} />
                <span className="flex-1">
                    <span className="block font-display text-[1.3rem]" style={{ color: 'var(--text-primary)' }}>{t('Кыбла')}</span>
                    <span className="block text-[0.85rem]" style={{ color: 'var(--text-muted)' }}>{t('Кааба кайсы тарапта экенин компас көрсөтөт')}</span>
                </span>
            </button>
        </div>
    </AppFrame>
);
};
