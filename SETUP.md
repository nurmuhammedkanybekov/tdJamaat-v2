# Running your own copy

What it takes to stand up tdJamaat on a new Supabase project. Keys and
passwords never go into this repository.

## 1. Supabase

Create a project at [supabase.com](https://supabase.com) and note the
**Project URL** and the **anon public** key (Project Settings → API). The
**service_role** key is secret: it is only ever used locally, once, by the
script in step 3, and never in the app.

## 2. The database

In the SQL Editor, run the files in `supabase/` in this order. Each one is
written to be run once; most can be run again safely, and each ends with a
small check.

1. `supabase/schema.sql`
2. `supabase/seed.sql` (invented demo data, to replace)
3. `supabase/photo-upload-setup.sql`
4. `supabase/season-2026-09.sql`
5. `supabase/add-babh-2026-09.sql`
6. `supabase/kitep-target-5-2026-10.sql`
7. `supabase/history-and-locks-2026-10.sql`
8. `supabase/seasons-2026-10.sql`
9. `supabase/excused-weeks-2026-10.sql`
10. `supabase/roster-changes-2026-11.sql`
11. `supabase/private-site-2026-11.sql`
12. `supabase/private-photos-2026-11.sql`
13. `supabase/protect-history-2026-11.sql`
14. `supabase/tazalyk-2026-11.sql`
15. `supabase/jattoo-2026-11.sql`
16. `supabase/members-2026-11.sql`
17. `supabase/member-photos-2026-11.sql`
18. `supabase/house-chat-2026-11.sql`
19. `supabase/community-2026-11.sql`
20. `supabase/admin-chat-2026-11.sql`
21. `supabase/jamaat-chat-2026-11.sql`
22. `supabase/cl-account-2026-11.sql`
23. `supabase/jamaat-view-2026-11.sql`
24. `supabase/reactions-2026-11.sql`
25. `supabase/plans-2026-11.sql`
26. `supabase/accounts-2026-11.sql`
27. `supabase/polls-dm-2026-11.sql`
28. `supabase/chat-edit-reply-2026-11.sql`
29. `supabase/group-chats-2026-11.sql`
30. `supabase/update-2026-12.sql`
31. `supabase/inspector-google-2026-12.sql`
32. `supabase/edits-2026-12.sql`
33. `supabase/admin2-full-2026-12.sql`
34. `supabase/staff-photos-2026-12.sql`
35. `supabase/chat-2026-12.sql`
36. `supabase/login-2026-12.sql`
37. `supabase/chats-2026-12.sql`
38. `supabase/house-polls-2026-12.sql`
39. `supabase/dm-reactions-2026-12.sql`
40. `supabase/prefs-2026-12.sql`
41. `supabase/own-records-2026-12.sql`
42. `supabase/chat-photos-2026-12.sql`
43. `supabase/tazalyk-items-2026-12.sql`
44. `supabase/house-reactions-fix-2026-12.sql`
45. `supabase/notes-ink-2026-12.sql`
46. `supabase/month-challenges-2026-12.sql`
47. `supabase/tahajjud-rounds-2026-12.sql`
48. `supabase/link-2026-12.sql`
49. `supabase/people-2026-12.sql`
50. `supabase/together-2026-12.sql`
51. `supabase/captain-person-2026-12.sql`
52. `supabase/tahajjud-holy-months-2026-12.sql`

The chat files (18, 20, 21, 24, 27–29, 35, 37–39, 42, 44) belong to the
chats, which are no longer in the app; see
[docs/CHATS-ARCHIVE.md](docs/CHATS-ARCHIVE.md). They are kept so the
database can be rebuilt exactly.

In Authentication → Providers, turn on **Google** and **Email**.

## 3. Accounts

Copy `.env.example` to `.env.local` and fill in the URL and the anon key.

The few password accounts are created once, locally, with
`scripts/create-auth-users.js`. It reads the passwords from
`scripts/syr_sozdor.json` (copy the `.example` file; the real one is
ignored by git) and the service key from `.env.admin` (also ignored).
Everyone else signs in with Google or an email.

## 4. Deploy

The site is on Vercel, connected to this repository: every push to
`master` deploys to production. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in the project's environment variables.

`api/keepalive.js` runs once a day (see `vercel.json`) so a free Supabase
project is never paused. Add a `CRON_SECRET` variable so only Vercel can
call it.
