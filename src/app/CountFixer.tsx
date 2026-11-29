// Fixing counts by hand: a day's zikr and salawat, changed or taken back
// (counted by mistake, or forgotten and added later). The week's totals and
// the captain's form follow the corrected numbers; a correction is kept on
// every device (utils/zikr setDayCount, utils/cloudMerge).
import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Sheet } from '../components/ui';
import { t, isEnglish } from '../i18n';
import type { ZikrStore } from '../utils/zikr';
import { allZikrs, dayKey, setDayCount } from '../utils/zikr';

const WEEKDAY = [t('Жш'), t('Дш'), t('Шш'), t('Шр'), t('Бш'), t('Жм'), t('Иш')];
const DAYS = 14;

/** One count: typed freely, kept when the field is left (or Enter). */
const FixRow: React.FC<{ name: string; value: number; onSet: (n: number) => void }> = ({ name, value, onSet }) => {
    const [v, setV] = useState(String(value));
    useEffect(() => setV(String(value)), [value]);
    const commit = () => { const n = Math.max(0, Math.round(Number(v) || 0)); if (n === value) { setV(String(value)); return; } if (n === 0 && !window.confirm(t('{0}: бул күндүн санагын өчүрөсүзбү?', name))) { setV(String(value)); return; } onSet(n); };
    return (
        <li>
            <span className="min-w-0 flex-1 truncate font-display text-[1.1rem]" style={{ color: 'var(--text-primary)' }}>{name}</span>
            <input type="number" inputMode="numeric" min={0} value={v} aria-label={name} onChange={e => setV(e.target.value)} onBlur={commit}
                onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} onFocus={e => e.target.select()} className="fix-n tabular" />
            <button type="button" onClick={() => { if (window.confirm(t('{0}: бул күндүн санагын өчүрөсүзбү?', name))) onSet(0); }} aria-label={t('Өчүрүү')} className="fix-x"><Trash2 className="w-4 h-4" /></button>
        </li>
    );
};

export const CountFixer: React.FC<{ store: ZikrStore; update: (fn: (s: ZikrStore) => ZikrStore) => void; onClose: () => void }> = ({ store, update, onClose }) => {
    const days = Array.from({ length: DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); d.setHours(12, 0, 0, 0); return d; });
    const [key, setKey] = useState(dayKey(days[0]));
    const [adding, setAdding] = useState('');
    const every = allZikrs(store, isEnglish());
    const counts = store.days[key] ?? {};
    const rows = every.filter(z => (counts[z.id] ?? 0) > 0);
    const others = every.filter(z => !(counts[z.id] > 0));
    const set = (id: string, n: number) => update(s => setDayCount(s, key, id, n));
    const label = (d: Date, i: number) => (i === 0 ? t('Бүгүн') : i === 1 ? t('Кечээ') : `${WEEKDAY[d.getDay()]} ${d.getDate()}`);

    return (
        <Sheet title={t('Санактарды оңдоо')} onClose={onClose} width="32rem">
            <div className="px-5 sm:px-7 pb-8">
                <p className="text-[0.9rem] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('Жаңылыш саналганын оңдоп же өчүрүп, унутулганын кошуңуз. Апталык жыйынтык ушуга жараша өзгөрөт.')}</p>
                <div className="fix-days" role="tablist" aria-label={t('Күн')}>
                    {days.map((d, i) => {
                        const k = dayKey(d);
                        const n = Object.values(store.days[k] ?? {}).reduce((a, b) => a + b, 0);
                        return (
                            <button key={k} role="tab" aria-selected={k === key} data-on={k === key || undefined} onClick={() => { setKey(k); setAdding(''); }}>
                                <span>{label(d, i)}</span><b className="tabular">{n || '·'}</b>
                            </button>
                        );
                    })}
                </div>

                {rows.length === 0 && <p className="mt-6 italic" style={{ color: 'var(--text-muted)' }}>{t('Бул күнү эч нерсе саналган жок.')}</p>}
                <ul className="fix-rows">
                    {rows.map(z => (
                        <FixRow key={`${key}-${z.id}`} name={z.reading} value={counts[z.id] ?? 0} onSet={n => set(z.id, n)} />
                    ))}
                </ul>

                {/* A count forgotten that day. */}
                <div className="fix-add">
                    <select value={adding} onChange={e => setAdding(e.target.value)} aria-label={t('Зикир кошуу')}>
                        <option value="">{t('Унутулган зикирди кошуу…')}</option>
                        {others.map(z => <option key={z.id} value={z.id}>{z.reading}</option>)}
                    </select>
                    <button type="button" className="btn btn-ghost" disabled={!adding} onClick={() => { const z = every.find(x => x.id === adding); set(adding, z && z.target > 0 ? z.target : 1); setAdding(''); }}><Plus className="w-4 h-4" />{t('Кошуу')}</button>
                </div>
            </div>
        </Sheet>
    );
};
