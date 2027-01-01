import React from 'react';
import { TABS } from './navigation';
import type { ActiveView } from './navigation';
import { TabBar } from '../app/TabBar';

const BAR = TABS.map(x => ({ page: x.key, to: '', label: () => x.short, icon: x.icon }));

/** The parts of Results in the same glass bar as the rest of the app: at the foot of a phone, at the top of anything wider. */
export const ViewNavigator: React.FC<{ activeView: ActiveView; setActiveView: (view: ActiveView) => void }> = ({ activeView, setActiveView }) => {
    const open = (page: string) => setActiveView(page as ActiveView);
    return <>{(['top', 'foot'] as const).map(at => <TabBar key={`${at}${activeView}`} at={at} tabs={BAR} home={activeView} onOpen={open} />)}</>;
};
