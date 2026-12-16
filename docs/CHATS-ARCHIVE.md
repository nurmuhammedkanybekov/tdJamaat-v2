# Chats — archived (December 2026)

The chats were taken out of the app in December 2026: few people would use
them, and they cost memory, live connections (Supabase Realtime) and requests
that the rest of the app can use better. Nothing is lost. This note says what
they were, how they were built, and how to bring them back.

**The last commit with the chats in the app: `33fa26c`** (master, 2026-12-16,
"Google button back in the house style"). Every file below is there as it was.

## What they were

- **Үйдүн сөзү** — each house's own conversation: its people, its captain and
  the admin (who wrote as «Админ»). Answer with «Аамин» or a reaction.
- **Жамааттын сөзү** (`#/chat/all`) — everyone in the jamaat.
- **Капитандар** (`#/chat/staff`) — captains, icl and the admin.
- **Groups** — the admin or a captain names a group and picks its people.
- **Private messages** (`#/chat/dm/<account>`) — between two accounts only.
- In every chat: reply with a quote, copy, edit (48 hours), delete; reactions
  as in Telegram (one per person, ❤️ by a double tap); polls in jamaat chats;
  people's own photos beside their names.
- Unread counts on My Day (a gate «Чаттар»), in the menu, on the house page;
  read marks kept per conversation and synced between devices; phone
  notifications for new messages while the app is open or in the background;
  the last messages cached on the phone so a chat opens at once.

## How they were built

| Part | File (at `33fa26c`) |
| --- | --- |
| Chats page: list of conversations, a jamaat room, groups | `src/app/ChatsPage.tsx` |
| The house conversation | `src/app/HouseChat.tsx`, `src/services/chatService.ts` |
| Jamaat rooms and groups | `src/services/jamaatChatService.ts`, `src/app/GroupEditor.tsx` |
| Private messages | `src/app/DirectMessages.tsx`, `src/services/dmService.ts`, `src/app/dmUnread.ts` |
| Shared message parts (links, quote, actions, edit strip) | `src/components/ChatEdit.tsx`, `src/components/chatScroll.ts` |
| Editing and replying | `src/services/editMessage.ts` |
| Reactions | `src/app/Reactions.tsx`, `src/services/reactions.ts` |
| Polls | `src/app/PollCard.tsx` |
| Live events without extra requests | `src/services/chatEvents.ts` (+ test) |
| Messages cached on the phone | `src/services/chatCache.ts` |
| How far each chat was read (synced in `user_store`) | `src/utils/chatSeen.ts` (+ test), merged in `src/utils/cloudMerge.ts` |
| Unread count for the house chat | `useUnread` in `src/app/self.ts` |
| Notifications for messages | `src/app/notify.ts` (house_messages, jamaat_messages, direct_messages) |
| Entry points | `src/app/AppPages.tsx` (`chat` route), `src/app/route.ts`, menu `talk` in `src/app/AccountSheet.tsx`, `DayGates` in `src/app/TodayPage.tsx`, `ChatEntry`/`AdminChatLink` in `src/app/HousePage.tsx`, `src/components/InspectorScreen.tsx`, Help items in `src/app/HelpPage.tsx` |
| Styles | `.chat-*`, `.dm-*`, `.hc-*`, `.poll-*`, `.rx-*` rules in `src/index.css` |

Database (the tables are still there; nothing was dropped), in the order they
were run: `house-chat-2026-11.sql`, `admin-chat-2026-11.sql`,
`jamaat-chat-2026-11.sql`, `reactions-2026-11.sql`,
`chat-edit-reply-2026-11.sql`, `group-chats-2026-11.sql`,
`polls-dm-2026-11.sql`, `chats-2026-12.sql`, `chat-photos-2026-12.sql`,
`chat-2026-12.sql`, `house-polls-2026-12.sql`, `dm-reactions-2026-12.sql`,
`house-reactions-fix-2026-12.sql` (all in `supabase/`). Tables:
`house_messages`, `jamaat_messages`, `chat_rooms`, `direct_messages`, the
reaction and poll tables those files make. Realtime was on for the message
tables.

Lessons from building them: one live channel per screen, not per message;
apply live rows directly instead of reloading (chatEvents); cache the last
messages so a chat opens instantly; keep read marks per conversation and take
the furthest of two devices; let the database decide who may read and write
(row level security), never the app.

## Bringing them back

```sh
git checkout 33fa26c -- src/app/ChatsPage.tsx src/app/HouseChat.tsx \
  src/app/DirectMessages.tsx src/app/GroupEditor.tsx src/app/PollCard.tsx \
  src/app/Reactions.tsx src/app/dmUnread.ts src/components/ChatEdit.tsx \
  src/components/chatScroll.ts src/services/chatService.ts \
  src/services/jamaatChatService.ts src/services/dmService.ts \
  src/services/chatEvents.ts src/services/chatEvents.test.ts \
  src/services/chatCache.ts src/services/editMessage.ts \
  src/services/reactions.ts src/services/preview.ts \
  src/utils/chatSeen.ts src/utils/chatSeen.test.ts
```

Then restore the entry points listed above (compare those files with
`git diff 33fa26c -- <file>`), the chat styles in `src/index.css`, and the
translations (`git diff 33fa26c -- src/i18n`).
