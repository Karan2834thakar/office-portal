insert into roles (name, description, permissions)
values
  (
    'master_admin',
    'master_admin system role',
    array[
      'users:create','users:read','users:update','users:delete',
      'roles:create','roles:read','roles:update','roles:delete',
      'tasks:create','tasks:read','tasks:update','tasks:delete','tasks:assign',
      'projects:create','projects:read','projects:update','projects:delete',
      'attendance:create','attendance:read','attendance:update','attendance:approve',
      'leaves:create','leaves:read','leaves:update','leaves:approve',
      'clients:create','clients:read','clients:update','clients:delete',
      'chat:create','chat:read',
      'reports:read',
      'notifications:read','notifications:create',
      'tickets:create','tickets:read','tickets:update','tickets:assign',
      'worklogs:create','worklogs:read','worklogs:approve',
      'calendar:create','calendar:read','calendar:update','calendar:delete',
      'audit:read'
    ]
  ),
  (
    'admin',
    'admin system role',
    array[
      'users:create','users:read','users:update','users:delete',
      'roles:create','roles:read','roles:update',
      'tasks:create','tasks:read','tasks:update','tasks:delete','tasks:assign',
      'projects:create','projects:read','projects:update','projects:delete',
      'attendance:create','attendance:read','attendance:update','attendance:approve',
      'leaves:create','leaves:read','leaves:update','leaves:approve',
      'clients:create','clients:read','clients:update','clients:delete',
      'chat:create','chat:read',
      'reports:read',
      'notifications:read','notifications:create',
      'tickets:create','tickets:read','tickets:update','tickets:assign',
      'worklogs:create','worklogs:read','worklogs:approve',
      'calendar:create','calendar:read','calendar:update','calendar:delete',
      'audit:read'
    ]
  ),
  ('hr','hr system role', array['users:create','users:read','users:update','attendance:read','attendance:update','attendance:approve','leaves:read','leaves:approve','reports:read','worklogs:read','worklogs:approve']),
  ('manager','manager system role', array['tasks:create','tasks:read','tasks:update','tasks:assign','projects:read','projects:update','leaves:read','leaves:approve','worklogs:read','worklogs:approve','reports:read']),
  ('bde','bde system role', array['clients:create','clients:read','clients:update','reports:read']),
  ('ba','ba system role', array['projects:read','projects:update','tasks:read','tasks:update','clients:read','reports:read']),
  ('developer','developer system role', array['tasks:read','tasks:update','worklogs:create','worklogs:read','chat:create','chat:read','reports:read']),
  ('designer','designer system role', array['tasks:read','tasks:update','worklogs:create','worklogs:read','chat:create','chat:read','reports:read'])
on conflict (name) do update
set
  description = excluded.description,
  permissions = excluded.permissions,
  updated_at = now();

insert into users (
  first_name,
  last_name,
  email,
  password_hash,
  role_id,
  department,
  designation,
  status
)
select
  'Master',
  'Admin',
  'master.admin@office.local',
  '$2a$10$DBBGXIcEuvPSWHeDxbDHCuctNh3xDefywZWg.5b4Svn55/0N.qqvW',
  r.id,
  'Administration',
  'Master Admin',
  'active'
from roles r
where r.name = 'master_admin'
and not exists (
  select 1 from users u where u.email = 'master.admin@office.local'
);
