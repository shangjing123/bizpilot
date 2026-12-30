-- Only the cloud function knows the bridge credential. PostgREST uses the
-- publishable role, with no direct access to workspace tables or dynamic SQL.
begin;
create or replace function public.bizpilot_sync_v1(gate text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog,bizpilot as $fn$
declare
  op text := payload->>'op';
  who text := payload->>'name';
  sid text := payload->>'sid';
  uid text;
  kind_in text := payload->>'kind';
  space uuid;
  slot text := payload->>'seat';
  amount int;
  a bizpilot.accounts%rowtype;
  w bizpilot.workspaces%rowtype;
  members jsonb;
  inv bizpilot.invites%rowtype;
begin
  if not exists(select 1 from bizpilot.bridge b where b.digest=encode(sha256(convert_to(gate,'UTF8')),'hex'))
  then return '{"error":"forbidden"}'; end if;
  if op='check' then return '{"ok":true}'; end if;
  if op in ('lookup','register') then
    delete from bizpilot.limits where until_at<=now();
    insert into bizpilot.limits as l values(
      case when op='lookup' then 'login:'||who else 'registrations' end,1,now()+interval '10 minutes'
    ) on conflict (scope) do update set attempts=l.attempts+1 returning attempts into amount;
    if amount>(case when op='lookup' then 8 else 60 end) then return '{"error":"limit"}'; end if;
    if op='lookup' then
      select * into a from bizpilot.accounts where name=who;
      return jsonb_build_object('salt',a.salt,'verifier',a.verifier);
    end if;
  end if;
  if op='logout' then
    delete from bizpilot.sessions where digest=sid;
    return '{"ok":true}';
  end if;
  if op not in ('register','login') then
    select account into uid from bizpilot.sessions where digest=sid and expires>now();
    if not found then return '{"error":"expired"}'; end if;
    select * into a from bizpilot.accounts where name=uid;
    if op='join' and a.kind<>'sales' then return '{"error":"bound"}'; end if;
  end if;
  if op='register' and exists(select 1 from bizpilot.accounts where name=who) then
    return '{"error":"exists"}';
  end if;
  if op='join' or (op='register' and kind_in='member') then
    delete from bizpilot.invites where digest=payload->>'invite' and expires>now() returning * into inv;
    if not found then return '{"error":"invite"}'; end if;
    space:=inv.workspace;
    slot:=inv.seat;
    if op='join' then
      update bizpilot.accounts set kind='member',workspace=space,seat=slot where name=uid and kind='sales'
        returning * into a;
      if not found then raise unique_violation; end if;
    end if;
    update bizpilot.workspaces set revision=revision+1 where id=space;
  elsif op='register' and kind_in='manager' then
    insert into bizpilot.workspaces(state,revision)
      values(payload->'initial', case when payload ? 'initial' then 1 else 0 end) returning id into space;
  end if;
  if op='register' then
    insert into bizpilot.accounts values(who,payload->>'salt',payload->>'verifier',kind_in,space,slot) returning * into a;
  elsif op='login' then
    select * into a from bizpilot.accounts where name=who and verifier=payload->>'verifier';
    if not found then return '{"error":"credentials"}'; end if;
    delete from bizpilot.limits where scope='login:'||who;
  end if;
  if op in ('register','login') then
    delete from bizpilot.sessions where expires<=now();
    delete from bizpilot.invites where expires<=now();
    insert into bizpilot.sessions(digest,account) values(sid,a.name);
  end if;
  if op='invite' then
    if a.kind<>'manager' then return '{"error":"forbidden"}'; end if;
    select * into w from bizpilot.workspaces where id=a.workspace for update;
    if not exists(select 1 from jsonb_array_elements(w.state->'people') p where p->>'id'=slot)
      then return '{"error":"seat"}'; end if;
    if exists(select 1 from bizpilot.accounts where workspace=w.id and seat=slot)
      then return '{"error":"bound"}'; end if;
    insert into bizpilot.invites(digest,workspace,seat) values(payload->>'digest',w.id,slot)
      on conflict(workspace,seat) do update set digest=excluded.digest,expires=excluded.expires;
    return '{"ok":true}';
  end if;
  if op='write' then
    if a.kind='sales' or a.kind<>payload->>'expected' then return '{"error":"forbidden"}'; end if;
    update bizpilot.workspaces set state=payload->'state',revision=revision+1
      where id=a.workspace and revision=(payload->>'rev')::integer returning * into w;
    if not found then return '{"error":"conflict"}'; end if;
  elsif op='poll' then
    select revision into amount from bizpilot.workspaces where id=a.workspace;
    return jsonb_build_object('rev',coalesce(amount,0),'joined',a.kind='member');
  elsif op in ('login','register','join','session') then
    select * into w from bizpilot.workspaces where id=a.workspace;
  else
    return '{"error":"forbidden"}';
  end if;
  if a.kind='manager' then
    select jsonb_object_agg(seat,name) into members from bizpilot.accounts
      where workspace=a.workspace and seat is not null;
  end if;
  return jsonb_build_object('name',a.name,'kind',a.kind,'seat',a.seat,
    'rev',coalesce(w.revision,0),'state',w.state,'bindings',members);
exception when unique_violation then
  return '{"error":"exists"}';
end;
$fn$;
revoke all on function public.bizpilot_sync_v1(text,jsonb) from public,authenticated,service_role;
grant execute on function public.bizpilot_sync_v1(text,jsonb) to anon;
notify pgrst, 'reload schema';
commit;
