alter publication supabase_realtime add table conversations;
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table notifications;
alter publication supabase_realtime add table tasks;
alter publication supabase_realtime add table tickets;
alter publication supabase_realtime add table worklogs;
alter publication supabase_realtime add table projects;
alter publication supabase_realtime add table calendar_events;

alter table conversations replica identity full;
alter table messages replica identity full;
alter table notifications replica identity full;
alter table tasks replica identity full;
alter table tickets replica identity full;
alter table worklogs replica identity full;
alter table projects replica identity full;
alter table calendar_events replica identity full;
