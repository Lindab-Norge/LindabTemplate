-- Rename ProsjektRadar tables to pr_ prefix to distinguish from other projects on shared instance

alter table salespeople rename to pr_salespeople;
alter table postal_code_regions rename to pr_postal_code_regions;
alter table projects rename to pr_projects;
alter table email_log rename to pr_email_log;

-- Update resolve_salesperson() to reference renamed table
create or replace function resolve_salesperson(p_postal_code text)
returns uuid
language sql
stable
as $$
  select salesperson_id
  from   pr_postal_code_regions
  where  p_postal_code like (prefix || '%')
  order  by length(prefix) desc
  limit  1;
$$;
