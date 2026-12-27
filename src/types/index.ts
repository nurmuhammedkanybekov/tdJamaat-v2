import type { TazalykEntry } from '../utils/tazalyk';
import type { JattooGoal, JattooRecord } from '../utils/jattoo';
import type { PlanEvent, StudyEntry } from '../utils/plans';

export type Role = 'imam' | 'zam' | 'member';

export interface MetricValues {
    'К-К': number;
    'СВТ': number;
    'КТП': number;
    'ТХЖ': number;
    'ДТА': number;
    'ИСТГ': number;
    'НФ': number;
    'ТСП': number;
}

export interface MiniCardActivity {
    actual: number;
    target: number;
}

export interface MiniCard {
    'БГМДТ': MiniCardActivity;
    'КПТ': MiniCardActivity;
    'И-Н.2': MiniCardActivity;
    'КИТЕП': MiniCardActivity;
    'СПОРТ': MiniCardActivity;
    'ТСПХ': MiniCardActivity;
    'БАБХ': MiniCardActivity;
}

export interface House {
    id: string;
    name: string;
    slug: string;
    displayOrder: number;
    active: boolean;
}

export interface Member {
    id: string;
    houseId: string;
    name: string;
    role: Role;
    photoUrl: string | null;
    displayOrder: number;
    active: boolean;
}

export interface TeamMember {
    id: string;
    name: string;
    role: Role;
    photoUrl: string | null;
    actual: MetricValues;
    target: MetricValues;
    excused?: boolean;
}

export interface Team {
    id: string;
    name: string;
    miniCard: MiniCard;
    members: TeamMember[];
    submitted: boolean;
    tazalyk?: TazalykEntry | null;
}

export interface Season {
    id: number;
    name: string;
    firstWeek: number;
    lastWeek: number | null;
    /** The announced winners, once the admin has announced them. */
    result?: import('../utils/seasonStars').SeasonResult | null;
}

export interface WeekData {
    weekNumber: number;
    globalWeek: number;
    seasonId: number;
    seasonWeek: number;
    date: string;
    locked: boolean;
    startDate?: string | null;
    endDate?: string | null;
    tazalyk?: boolean;
    teams: Team[];
}

export interface DataFile {
    weeks: WeekData[];
    seasons: Season[];
    jattoo?: { records: JattooRecord[]; goals: JattooGoal[]; log?: StudyEntry[]; events?: PlanEvent[] };
}
