-- Add construction_start and ventilation_firm to projects
alter table pr_projects
  add column if not exists construction_start text,
  add column if not exists ventilation_firm   text;

-- Allow multiple salespeople per postal code prefix.
-- Drop the unique-on-prefix constraint and replace with unique on (prefix, salesperson_id).
alter table pr_postal_code_regions drop constraint if exists pr_postal_code_regions_prefix_key;
alter table pr_postal_code_regions drop constraint if exists postal_code_regions_prefix_key;
create unique index if not exists pr_postal_code_regions_prefix_sp_idx
  on pr_postal_code_regions (prefix, salesperson_id);

-- Replace resolve_salesperson (returns single uuid) with resolve_salespeople (returns set).
-- Returns all salespeople whose prefix matches the given postal code.
drop function if exists resolve_salesperson(text);

create or replace function resolve_salespeople(p_postal_code text)
returns table(salesperson_id uuid)
language sql
stable
as $$
  select distinct salesperson_id
  from   pr_postal_code_regions
  where  p_postal_code like (prefix || '%');
$$;
