-- READ-ONLY. Replace YOUR_EMAIL with the email you use to sign in to Omni.
-- Run in the SQL Editor for the correct Supabase project.
-- No updates, deletes, migrations or inserts are performed.
with account as (
  select us.*
  from public.user_state us
  join auth.users au on au.id = us.user_id
  where lower(au.email) = lower('YOUR_EMAIL')
),
records as (
  select a.updated_at, 'Library items' as collection, j.entry
  from account a
  cross join lateral jsonb_array_elements(case when jsonb_typeof(a.state->'items')='array' then a.state->'items' else '[]'::jsonb end) j(entry)
  union all
  select a.updated_at, 'History' as collection, j.entry
  from account a
  cross join lateral jsonb_array_elements(case when jsonb_typeof(a.state->'history')='array' then a.state->'history' else '[]'::jsonb end) j(entry)
)
select collection, coalesce(entry->>'sourceType','(none)') as source_type,
       coalesce(entry->>'type','(none)') as type,
       coalesce(entry->>'subcategory','(none)') as subtype,
       coalesce(entry->>'kind','(none)') as log_kind,
       count(*) as rows_saved,
       count(nullif(entry->>'date','')) as dated_rows,
       min(nullif(entry->>'date','')) as earliest_date,
       max(nullif(entry->>'date','')) as latest_date,
       count(*) filter (where entry->>'showOnCalendar'='false' or entry->>'calendarHidden'='true') as explicitly_hidden,
       max(updated_at) as cloud_last_updated
from records
where concat_ws(' ',entry->>'sourceType',entry->>'type',entry->>'typeLabel',
                     entry->>'subcategory',entry->>'kind') ~* '(food|recipe|restaurant|cooking|meal)'
group by 1,2,3,4,5
order by collection,rows_saved desc;

-- For a full private backup, run this as a SEPARATE query after replacing YOUR_EMAIL
-- again; download/export the result and keep it private.
-- select us.user_id, us.updated_at, us.state
-- from public.user_state us join auth.users au on au.id=us.user_id
-- where lower(au.email)=lower('YOUR_EMAIL');
