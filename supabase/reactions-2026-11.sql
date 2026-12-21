alter table house_message_amins add column if not exists emoji text;
update house_message_amins set emoji = '🤲' where emoji is null;
alter table house_message_amins alter column emoji set default '❤️';
alter table house_message_amins alter column emoji set not null;
alter table house_message_amins drop constraint if exists house_reaction_emoji;
alter table house_message_amins add constraint house_reaction_emoji
  check (emoji in ('❤️', '🤲', '🤝', '👍', '🙏', '😊', '🔥', '😁', '😂'));

alter table jamaat_message_amins add column if not exists emoji text;
update jamaat_message_amins set emoji = '🤲' where emoji is null;
alter table jamaat_message_amins alter column emoji set default '❤️';
alter table jamaat_message_amins alter column emoji set not null;
alter table jamaat_message_amins drop constraint if exists jamaat_reaction_emoji;
alter table jamaat_message_amins add constraint jamaat_reaction_emoji
  check (emoji in ('❤️', '🤲', '🤝', '👍', '🙏', '😊', '🔥', '😁', '😂'));

update chat_rooms set name = 'Жамааттын чаты' where id = 'all' and name = 'Жамааттын сөзү';

select table_name, column_name from information_schema.columns
where column_name = 'emoji' and table_name in ('house_message_amins', 'jamaat_message_amins');
