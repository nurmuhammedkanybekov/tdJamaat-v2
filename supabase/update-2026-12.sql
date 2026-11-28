-- ============================================================================
-- tdJamaat — the December 2026 update.
--
--   Supabase → SQL Editor → New query → paste this whole file → Run.
--   Safe to run more than once. Needs every earlier file (1–29 in SETUP.md).
-- ============================================================================

-- ---------------------------------------------------------------- reactions
-- Any one emoji as a reaction (was nine fixed ones).
alter table house_message_amins drop constraint if exists house_reaction_emoji;
alter table house_message_amins add constraint house_reaction_emoji check (char_length(emoji) between 1 and 8);
alter table jamaat_message_amins drop constraint if exists jamaat_reaction_emoji;
alter table jamaat_message_amins add constraint jamaat_reaction_emoji check (char_length(emoji) between 1 and 8);

-- ---------------------------------------------------------------- speed
-- The newest messages of a conversation come first, fast, however long it grows.
create index if not exists idx_jamaat_messages_room on jamaat_messages (room, created_at desc);
create index if not exists idx_house_messages_house_time on house_messages (house_id, created_at desc);
