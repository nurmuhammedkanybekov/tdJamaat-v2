import React, { useState } from 'react';
import { AppContext } from '../app/context';
import { AccountMark, AccountSheet } from '../app/AccountSheet';
import { Mark } from './Ornament';
import { TazalykPanel } from './TazalykPanel';
import { t } from '../i18n';

export const InspectorScreen: React.FC = () => {
    const [menu, setMenu] = useState(false);
    return (
        <div className="ins-page min-h-[100dvh] page-gutter" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))', paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
            <div className="relative mx-auto max-w-[40rem] lg:max-w-[68rem]">
                <header className="wb wb-row">
                    <span className="wb-mark"><Mark size={44} solid /></span>
                    <AppContext.Provider value={{ signedIn: true, role: 'inspector', houseId: null, houseName: null }}>
                        <AccountMark onClick={() => setMenu(true)} />
                        {menu && <AccountSheet onClose={() => setMenu(false)} />}
                    </AppContext.Provider>
                </header>
                <div className="ins-hero text-center pt-3 sm:pt-6 pb-1">
                    <div className="eyebrow" style={{ color: 'var(--gold)' }}>{t('Тазалык текшерүүчү')}</div>
                    <h1 className="font-display text-[2.2rem] sm:text-[2.6rem] leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>{t('Тазалык')}</h1>
                    <p className="text-[0.92rem] mt-2 max-w-[28rem] mx-auto" style={{ color: 'var(--text-muted)' }}>{t('Ар бир пунктту 0дөн 5ке чейин баалаңыз. Үй эң көп 25 упай алат.')}</p>
                </div>
                <div className="h-5" />
                <TazalykPanel canEdit isAdmin={false} wide canEditItems />
            </div>
        </div>
    );
};
