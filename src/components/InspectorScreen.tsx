// The Тазалык inspector's whole website: rate every house's cleanliness for a
// week. The inspector sees no results (the database shows them none).
import React, { useState } from 'react';
import { MessageCircle, Moon, Sun } from 'lucide-react';
import { AppContext } from '../app/context';
import { AccountMark, AccountSheet } from '../app/AccountSheet';
import { Mark, Medallion } from './Ornament';
import { HornBand, SkyLayer, StarField } from './motion';
import { loadCity } from '../utils/city';
import { skyAt } from '../utils/sky';
import { TazalykPanel } from './TazalykPanel';
import { t } from '../i18n';
import { LangSwitch } from './LangSwitch';
import type { Theme } from '../theme';

export const InspectorScreen: React.FC<{ theme: Theme; onToggleTheme: () => void }> = ({ theme, onToggleTheme }) => {
    const [menu, setMenu] = useState(false);
    // The hour's sky over the page, as on the other pages.
    const sky = skyAt(loadCity(), new Date());
    const quiet = 'w-10 h-10 inline-flex items-center justify-center transition-colors hover:text-[var(--gold)]';
    return (
        <div className="ins-page min-h-[100dvh] page-gutter" style={{ backgroundColor: 'var(--page-plane)', paddingTop: 'max(0.5rem, env(safe-area-inset-top))', paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
            {/* The scenery: the sky of the hour at the top, the шырдак lattice
                fading toward the middle, and two medallions turning on the edges. */}
            <div className="ins-sky" aria-hidden="true">
                <SkyLayer phase={sky.phase} body={sky.body} progress={sky.progress} />
                {(theme === 'dark' || sky.phase === 'night') && <StarField count={70} />}
            </div>
            <span className="ins-orn is-left" aria-hidden="true"><Medallion size={560} /></span>
            <span className="ins-orn is-right" aria-hidden="true"><Medallion size={560} /></span>
            <div className="relative mx-auto max-w-[40rem] lg:max-w-[68rem]">
                <header className="flex items-center gap-2 h-16">
                    <span className="flex items-center gap-2.5 flex-1 min-w-0" style={{ color: 'var(--gold)' }}><Mark size={38} solid /><span className="font-display text-[1.35rem] leading-none max-[420px]:hidden">tdJamaat</span></span>
                    <LangSwitch className={`${quiet} text-[0.72rem] font-semibold tracking-[0.16em]`} style={{ color: 'var(--text-secondary)' }} />
                    <button onClick={onToggleTheme} aria-label={theme === 'dark' ? t('Жарык тема') : t('Караңгы тема')} className={quiet} style={{ color: 'var(--text-secondary)' }}>
                        {theme === 'dark' ? <Sun className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /> : <Moon className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} />}
                    </button>
                    <a href="#/chat" aria-label={t('Чаттар')} title={t('Чаттар')} className={quiet} style={{ color: 'var(--text-secondary)' }}><MessageCircle className="w-[1.1rem] h-[1.1rem]" strokeWidth={1.5} /></a>
                    {/* The same menu as everywhere: chats, My Day, the account and signing out. */}
                    <AppContext.Provider value={{ signedIn: true, role: 'inspector', houseId: null, houseName: null }}>
                        <AccountMark onClick={() => setMenu(true)} />
                        {menu && <AccountSheet onClose={() => setMenu(false)} />}
                    </AppContext.Provider>
                </header>
                <div className="ins-hero text-center pt-3 sm:pt-6 pb-1">
                    <span className="ins-hero-orn" aria-hidden="true"><Medallion size={240} /></span>
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Тазалык текшерүүчү')}</div>
                    <h1 className="font-display text-[2.2rem] sm:text-[2.6rem] leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>{t('Тазалык')}</h1>
                    <p className="text-[0.92rem] mt-2 max-w-[28rem] mx-auto" style={{ color: 'var(--text-muted)' }}>{t('Ар бир пунктту 0дөн 5ке чейин баалаңыз. Үй эң көп 25 упай алат.')}</p>
                </div>
                <HornBand className="my-4 sm:my-6" />
                <TazalykPanel canEdit isAdmin={false} wide canEditItems />
            </div>
        </div>
    );
};
