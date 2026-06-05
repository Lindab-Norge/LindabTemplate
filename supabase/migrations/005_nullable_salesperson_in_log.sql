-- Email log no longer requires a salesperson (routing handled externally via Power Automate)
alter table pr_email_log alter column salesperson_id drop not null;
