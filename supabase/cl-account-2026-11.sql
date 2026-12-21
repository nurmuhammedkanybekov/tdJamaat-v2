update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "inspector"}'::jsonb
where email = 'inspector@tdjamaat.internal';

select email, raw_app_meta_data ->> 'role' as role, email_confirmed_at is not null as confirmed
from auth.users where email = 'inspector@tdjamaat.internal';
