-- Retire old debugging RPCs without rewriting applied migration history.
drop function if exists public.debug_identities();
drop function if exists public.debug_user_row();
drop function if exists public.get_auth_users_count();
drop function if exists public.migrate_user_id(uuid,uuid);

-- The historical bootstrap set a known password across all roles. Invalidate
-- only credentials still using it. Preserve independently changed passwords.
-- Provision a new named administrator before upgrading an existing site.
do $$
declare affected uuid[];
begin
  select array_agg(a.id) into affected from auth.users a
    join public.users u on u.id=a.id
    where a.encrypted_password like '$2%' and a.encrypted_password=extensions.crypt('123456',a.encrypted_password);
  if affected is not null then
    update auth.users set encrypted_password=extensions.crypt(encode(extensions.gen_random_bytes(32),'hex'),extensions.gen_salt('bf',8)),
      updated_at=now() where id=any(affected);
    delete from auth.sessions where user_id=any(affected);
  end if;
end $$;
