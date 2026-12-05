# Supabase usage audit: Log Ingestion and Realtime (December 2026)

An investigation only: no code or database setting was changed for it. It
explains why the project went over the Free Plan's Log Ingestion (1.25 GB of
1 GB), what drives the Realtime Messages count, and what to change, in order
of effect. Nothing here removes a feature or slows a chat down.

---

## 1. The short answer

**Log Ingestion is driven by the number of requests, not by `console.log`.**
Supabase writes a log line on its own servers for every request: one in the
API gateway (edge) log and one in the PostgREST (database API) log, each with
its headers and timing. Logs printed in a visitor's browser never reach
Supabase. So the question is: *how many requests does tdJamaat make?*

**The chats make far more requests than they need to.** On every live event,
each open chat screen downloads its last 80 messages again (plus reactions
and poll votes), and the reaction and poll-vote listeners are not limited to
one room, so a reaction in one house makes every open chat in every house
reload. With a few dozen people chatting, that multiplies quickly.

**Realtime itself is used well:** one channel per open conversation,
filtered, cleaned up when the screen closes, polling only as a slow safety
net. Keep it. The fix is in what happens *after* an event arrives.

---

## 2. How it works today

```mermaid
flowchart LR
  subgraph Phone["Each open screen"]
    HC[House chat] -->|watchHouse| CH1(("channel house-…"))
    RC[Jamaat room] -->|watchRoom| CH2(("channel room-…"))
    DM[Private letters] -->|watchDms| CH3(("channel dm-…"))
    UN[Unread badge] -->|watchDms| CH4(("channel dm-…"))
    CL[Chats list] -->|every 2 min| Q1[2 requests per room + 2]
    RS[Results] -->|every 10 min + focus| Q2[~10 requests]
    CS[Account sync] -->|8 s after a change| Q3[2 requests]
  end
  CH1 & CH2 & CH3 & CH4 -->|any change| RELOAD[reload: 80 messages + reactions + votes = 2–3 requests]
  RELOAD --> API[(Supabase API: 1 edge log + 1 PostgREST log per request)]
  Q1 & Q2 & Q3 --> API
  DB[(Postgres)] -->|WAL, RLS check per subscriber| RT[Realtime] --> CH1 & CH2 & CH3 & CH4
```

Realtime mechanisms in use: **Postgres Changes only** (no Broadcast, no
Presence). There are **no typing indicators and no online status**, so those
cost nothing today.

### Every Realtime subscription

| Where | Channel | Listens to | Scoped? |
|---|---|---|---|
| `src/services/chatService.ts` `watchHouse` | `house-<id>` | `house_messages` filter `house_id` | yes |
| same | same | `house_message_amins` (reactions) | **no: every house** |
| same | same | `house_poll_votes` | **no: every house** |
| `src/services/jamaatChatService.ts` `watchRoom` | `room-<id>` | `jamaat_messages` filter `room` | yes |
| same | same | `jamaat_message_amins` (reactions) | **no: every room** |
| same | same | `jamaat_poll_votes` | **no: every room** |
| `src/services/dmService.ts` `watchDms` | `dm-…` | `direct_messages` filter `recipient`, `sender` | yes, once the user id is known |
| same | same | `direct_messages` DELETE | no (a deleted row carries only its id) |
| same, before the id is known | same | `direct_messages` all events | **no** |

Users of `watchDms`: the DM screen (`DirectMessages.tsx`, twice), the chats
list (`ChatsPage.tsx`) and the unread badge (`dmUnread.ts`), so one phone can
hold three DM channels at once.

Lifecycle (`src/services/live.ts` `liveWatch`): each subscription is removed
when its screen closes; bursts of events are merged into one reload (400 ms);
when the channel is down it asks every 30 s, when live every 5 min, and once
when the phone wakes. No duplicate subscriptions or reconnect loops were
found.

---

## 3. What makes the requests

Estimated for one phone with the screen open; a "request" is two log lines.

| # | Source | Requests | Why it adds up |
|---|---|---|---|
| A | **Chat reload on every event** (`HouseChat.tsx`, `ChatsPage.tsx` room view, `DirectMessages.tsx`) | 2–3 per event, per open viewer | 1 message with 10 people in the room = 20–30 requests. Sending also reloads the sender. |
| B | **Unscoped reaction and vote listeners** (`watchHouse`, `watchRoom`) | a reload in *every* open house or room chat, per reaction or vote anywhere | 1 reaction with 30 open chats across houses = 60–90 requests |
| C | **Chats list summary** (`ChatsPage.tsx` `loadRooms`) | 2 per room + 2, every 2 min and on wake | 4 rooms: 10 requests every 2 min = 300 an hour with the list open |
| D | **Results data** (`useResults.ts` → `fetchDataFile`) | ~10 (9 tables + photo signing) every 10 min and on focus (2 min apart at least) | 60 an hour per open results screen; more with tab switching |
| E | **Account sync** (`useMember.ts` `useCloudSync`) | 2 per sync, 8 s after the last change, and on return after 2 min | counting zikr with pauses gives a sync per pause |
| F | **Practice sync** (`usePracticeSync`) | 1–2 per send, 15 s after a change | small |
| G | **Unread in the house badge** (`self.ts`) | 1 every 5 min and on wake | small |
| H | **Member photos** (Storage) | 1 signing request per load; each picture then a Storage request with a new token | signed URLs change each session, so browsers cannot reuse the cached picture |
| I | **Keep-alive** (`api/keepalive.js`) | 1 a day | negligible |

**A and B are the multipliers.** Their cost grows with *messages × people
looking*, and B also grows with *houses × rooms*. C and D are steady
background costs while screens stay open.

### Realtime Messages (a separate count)

Each Postgres change is delivered to every subscriber whose channel matches.
Because of B, every reaction and poll vote is delivered to every open house
and room chat. Postgres Changes also checks each change against each
subscriber's row-level security, which is the costliest kind of Realtime work.
`announcements` and `house_goals` are in the Realtime publication but no
screen listens to them, so they add work and no value.

---

## 4. Logging in the code (items 1, 4 and 6 of the brief)

- **Browser console:** 15 `console.warn` and `console.error` calls, all on
  failures (`dataService.ts`, `cloudStore.ts`, `memberService.ts`,
  `communityService.ts`, `useResults.ts`, `pwa.ts`). None is in a loop. They
  stay in the visitor's browser and **do not count toward Supabase logs**.
  Keep them: they are the only error trace. **No chat text, email or personal
  data is printed.** They print `error.message` only.
- **Vercel function:** `api/keepalive.js` logs only on failure, to Vercel,
  not Supabase.
- **SQL:** `raise exception` only on invalid input (they become the request's
  error response). `raise warning` only when the audit-log write fails
  (`history-and-locks`, `excused-weeks`, `private-site`), which is rare and
  should stay. There are no `raise notice`, no `pg_net` or HTTP calls from
  triggers, and no Edge Functions.
- **Error loops and retries:** the column fallbacks (`selectWithEdits`,
  `withReacts`, polls) remember the answer after the first try. The only
  retry is `fetchDmPeople` (at most 4 times, with back-off). No loop found.
- **Sensitive data:** request URLs in Supabase's logs contain filters such as
  `recipient=eq.<user id>` and `house_id=eq.<id>`: ids, not names or text.
  Message bodies travel in request bodies, which Supabase does not log.

---

## 5. Recommendations, by effect

| # | Change | Effect on logs | Effect on Realtime | Risk | Needs SQL? |
|---|---|---|---|---|---|
| 1 | **Apply the event instead of reloading:** an INSERT adds the message from the event's own row; a reaction or vote updates that one message; reload only on DELETE, on an edit, or after a reconnect | removes most of A: about **−80 to −95% of chat requests** | none | low: the event carries the row; keep a full reload after reconnect so nothing is missed | no |
| 2 | **Ignore reactions and votes for messages not on screen** (the event carries `message_id`) | removes the cross-house storm in B: **large with many houses** | none (still delivered) | very low | no |
| 3 | **Scope reactions and votes properly:** add `house_id` / `room` to the reaction and vote tables (filled by a trigger) and filter on it, or send them by Broadcast | none beyond #2 | removes B's Realtime messages and RLS checks | low; migration plus backfill | yes |
| 4 | **One request for the chats list:** an RPC `chat_summary()` returning each room's unread count and last line; ask every 5 min instead of 2, and refresh from the live channels already open | C from 10 to 1 request: **~−90%** | none | low | yes |
| 5 | **One DM channel per phone:** share a single `watchDms` among the screen, the list and the badge, and subscribe only once the user id is known | fewer reloads from duplicate listeners | removes the unfiltered first subscription | low | no |
| 6 | **Results: reload when something changed:** a cheap check (latest `updated_at` of `weeks`) before the full ~10-request load, or a Realtime ping on `weeks` | D from 10 to 1 request when nothing changed | small | low | maybe a view |
| 7 | **Account sync calmer:** 30 s after the last change instead of 8 s (still at once when the app is put away) | fewer E requests while counting | none | very low: what is unsent is still sent on hide | no |
| 8 | **Stable photo URLs:** keep signed URLs per session in `sessionStorage`, or a public bucket for staff photos only | fewer Storage requests and picture downloads | none | privacy: member photos must stay signed | maybe |
| 9 | **Leave out unused tables:** remove `announcements` and `house_goals` from the Realtime publication (or start listening to them) | none | less Realtime work | none | yes |

**Should chats move to Broadcast?** Not as the first step. Postgres Changes
keeps delivery reliable without a server of our own, and #1, #2 and #4 remove
most of the cost without touching delivery. Broadcast becomes worthwhile for
reactions and votes (#3), and later for typing indicators or online status,
if those are built. Then Presence suits online status, and typing should be
Broadcast, throttled to at most one event every 3 seconds.

**Expected result:** with #1, #2, #4 and #7 alone, all on the client and
without SQL, chat-related requests should fall by roughly an order of
magnitude, bringing Log Ingestion back under 1 GB at today's usage. #3 and #9
then cut Realtime work.

---

### Done (December 2026, client only)

- **#1** New messages and reactions are put on screen from the live event; only
  edits, deletions, votes and reconnects reload (`src/services/chatEvents.ts`).
- **#2** Reactions and votes on messages not on screen are ignored.
- **#5** One shared DM channel per account; none before the account is known.
- **#7** Account sync 30 s after the last change.
- Also: after the live channel drops and comes back, the chat looks once, so
  nothing said during the drop is missed.

Still open, and they need SQL run by you: #3, #4, #6, #9.

## 6. Files to change, when you decide

| Change | Files |
|---|---|
| #1, #2 | `src/services/live.ts` (pass the event payload), `src/services/chatService.ts`, `src/services/jamaatChatService.ts`, `src/services/dmService.ts`, `src/app/HouseChat.tsx`, `src/app/ChatsPage.tsx`, `src/app/DirectMessages.tsx` |
| #3 | a new `supabase/chat-scope-…sql` (columns, trigger, backfill, publication), then the two `watch…` functions |
| #4 | a new SQL function `chat_summary()`, `src/app/ChatsPage.tsx` `loadRooms` |
| #5 | `src/services/dmService.ts`, `src/app/dmUnread.ts`, `src/app/ChatsPage.tsx`, `src/app/DirectMessages.tsx` |
| #6 | `src/hooks/useResults.ts`, `src/services/dataService.ts` |
| #7 | `src/app/useMember.ts` |
| #8 | `src/services/photos.ts` |
| #9 | a new SQL file (`alter publication supabase_realtime drop table …`) |

---

## 7. What to look at in the Supabase dashboard

To confirm before changing anything:

1. **Logs Explorer → edge logs**, grouped by path, over the last 7 days. The
   expectation is that `/rest/v1/house_messages`, `/rest/v1/jamaat_messages`,
   `/rest/v1/direct_messages` and the count requests lead.
2. **Usage → Realtime Messages and Peak Connections.** If Realtime Messages is
   high, #2 and #3 are the fix.
3. **Auth logs:** one token refresh an hour per signed-in device is normal.
