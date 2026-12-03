import { describe, expect, it } from 'vitest';
import { noColumn } from './noColumn';

describe('noColumn', () => {
    it('knows a column that is not there', () => {
        expect(noColumn({ message: 'column house_message_amins_1.emoji does not exist' }, 'emoji')).toBe(true);
        expect(noColumn({ message: 'column "edited_at" of relation "house_messages" does not exist' }, 'edited_at', 'reply_to')).toBe(true);
        expect(noColumn({ message: "Could not find the 'reacts' column of 'direct_messages' in the schema cache" }, 'reacts')).toBe(true);
        expect(noColumn({ message: 'column jamaat_messages.poll does not exist' }, 'poll')).toBe(true);
    });
    it('does not take other errors for it', () => {
        expect(noColumn({ message: 'new row for relation "house_message_amins" violates check constraint "house_reaction_emoji"' }, 'emoji')).toBe(false);
        expect(noColumn({ message: 'column polls does not exist' }, 'poll')).toBe(false);
        expect(noColumn({ message: 'column reply_count does not exist' }, 'reply_to')).toBe(false);
        expect(noColumn({ message: 'Failed to fetch' }, 'emoji')).toBe(false);
        expect(noColumn(null, 'emoji')).toBe(false);
    });
});
