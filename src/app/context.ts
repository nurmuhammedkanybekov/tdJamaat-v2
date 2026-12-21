import { createContext } from 'react';
import type { DataFile } from '../types';
import type { MemberState } from './useMember';

export interface AppCtx {
    signedIn: boolean;
    role?: 'admin' | 'leader' | 'inspector' | 'admin2' | 'member';
    houseId?: string | null;
    houseName?: string | null;
    data?: DataFile | null;
    member?: MemberState;
}
export const AppContext = createContext<AppCtx>({ signedIn: false });
