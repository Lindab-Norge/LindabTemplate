-- Daily cron job: 05:00 UTC = 06:00 Oslo (CET/winter), 07:00 Oslo (CEST/summer)
-- Requires pg_cron and pg_net extensions (enabled in Supabase dashboard under Database > Extensions)

select cron.schedule(
  'scrape-projects-daily',
  '0 5 * * *',
  $$
    select net.http_post(
      url    := 'https://mbylgzmqqwiizncgaxla.supabase.co/functions/v1/scrape-projects',
      headers := '{"Authorization": "Bearer ' || current_setting('app.service_role_key') || '"}'::jsonb,
      body   := '{}'::jsonb
    );
  $$
);
