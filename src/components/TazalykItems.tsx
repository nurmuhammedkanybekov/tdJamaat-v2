// The Тазалык checklist, kept by the icl (and the admin): rename an item, add
// one, take one away, change the order. Each line remembers its first name,
// so a rename carries the item's past scores with it (the database moves
// them, supabase/tazalyk-items-2026-12.sql), and a past week keeps the list
// it was rated under — adding or removing an item never changes old points.
import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Loader2, Plus, X } from 'lucide-react';
import { saveTazalykItems } from '../services/dataService';
import { ITEM_MAX, TAZALYK_MAX } from '../utils/tazalyk';
import { t } from '../i18n';
import { tazKnown } from '../utils/tazName';

const MAX_ITEMS = 12;
const MAX_LEN = 60;

export const TazalykItems: React.FC<{ items: string[]; onSaved: () => void }> = ({ items, onSaved }) => {
    const [rows, setRows] = useState(() => items.map(name => ({ orig: name as string | null, name })));
    const [add, setAdd] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [ok, setOk] = useState(false);
    const names = rows.map(r => r.name.trim());
    const dup = names.find((n, i) => n && names.findIndex(x => x.toLowerCase() === n.toLowerCase()) !== i);
    const empty = names.some(n => !n);
    const long = names.some(n => n.length > MAX_LEN);
    const changed = JSON.stringify(names) !== JSON.stringify(items);
    const problem = empty ? t('Пункттун аты бош болбосун.') : dup ? t('«{0}» эки жолу жазылды.', dup) : long ? t('Пункттун аты {0} тамгадан ашпасын.', MAX_LEN) : '';
    const edit = (i: number, name: string) => { setRows(list => list.map((r, k) => (k === i ? { ...r, name } : r))); setOk(false); };
    const move = (i: number, d: -1 | 1) => { setRows(list => { const next = [...list]; const [x] = next.splice(i, 1); next.splice(i + d, 0, x); return next; }); setOk(false); };
    const remove = (i: number) => { setRows(list => list.filter((_, k) => k !== i)); setOk(false); };
    const append = () => { const n = add.trim(); if (!n || rows.length >= MAX_ITEMS) return; setRows(list => [...list, { orig: null, name: n }]); setAdd(''); setOk(false); };
    const save = async () => {
        setBusy(true); setErr('');
        const renames = Object.fromEntries(rows.filter(r => r.orig && r.orig !== r.name.trim()).map(r => [r.orig!, r.name.trim()]));
        try {
            await saveTazalykItems(names, renames);
            setRows(names.map(name => ({ orig: name, name })));
            setOk(true); onSaved();
        } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
        finally { setBusy(false); }
    };
    return (
        <section className="taz-items" aria-label={t('Тазалык пункттары')}>
            <p className="taz-items-how">{t('Ар бир пункт 0дөн {0}ке чейин бааланат, баары кошулуп эң көп {1} упай. Атын өзгөртсөңүз, мурунку баалары жаңы аты менен калат. Пункт кошсоңуз же алсаңыз, өткөн апталардын упайы өзгөрбөйт: ар бир апта өз тизмеси менен бааланган.', ITEM_MAX, TAZALYK_MAX)}</p>
            <ol className="taz-items-list">
                {rows.map((r, i) => (
                    <li key={`${r.orig ?? 'new'}-${i}`}>
                        <span className="taz-items-n tabular" aria-hidden="true">{i + 1}</span>
                        <input value={r.name} maxLength={MAX_LEN + 10} onChange={e => edit(i, e.target.value)} aria-label={t('Пункт {0}', i + 1)} className="login-field" />
                        {r.orig && r.orig !== r.name.trim() && r.name.trim() && <small className="taz-items-was">{t('мурун: {0}', r.orig)}</small>}
                        {!r.orig && <small className="taz-items-was">{t('жаңы')}</small>}
                        {r.name.trim() && !tazKnown(r.name) && <small className="taz-items-was">{t('англисче жана орусча да ушундай жазылат')}</small>}
                        <span className="taz-items-acts">
                            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('Жогору')}><ArrowUp className="w-4 h-4" /></button>
                            <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={t('Төмөн')}><ArrowDown className="w-4 h-4" /></button>
                            <button type="button" disabled={rows.length <= 1} onClick={() => remove(i)} aria-label={t('Өчүрүү')} className="is-danger"><X className="w-4 h-4" /></button>
                        </span>
                    </li>
                ))}
            </ol>
            {rows.length < MAX_ITEMS && (
                <form className="taz-items-add" onSubmit={e => { e.preventDefault(); append(); }}>
                    <input value={add} onChange={e => setAdd(e.target.value)} maxLength={MAX_LEN} placeholder={t('Жаңы пункт, мис. Короо')} className="login-field" aria-label={t('Жаңы пункт')} />
                    <button type="submit" disabled={!add.trim()} className="desk-edit"><Plus className="w-4 h-4" />{t('Кошуу')}</button>
                </form>
            )}
            {problem && <p role="alert" className="taz-items-err">{problem}</p>}
            {err && <p role="alert" className="taz-items-err">{/function|set_tazalyk_items/i.test(err) ? t('Бул үчүн админ supabase/tazalyk-items-2026-12.sql файлын иштетиши керек.') : err}</p>}
            <div className="taz-items-save">
                <button type="button" className="btn btn-primary" disabled={!changed || !!problem || busy} onClick={save}>
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Тизмени сактоо')}
                </button>
                {ok && !changed && <span className="taz-items-ok"><Check className="w-3.5 h-3.5" />{t('Сакталды')}</span>}
            </div>
        </section>
    );
};
