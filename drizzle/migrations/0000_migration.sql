-- Roles
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Users see own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- First account created becomes admin (the couple)
create or replace function public.handle_new_user_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;

create trigger on_auth_user_created_admin
  after insert on auth.users
  for each row execute function public.handle_new_user_admin();

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;
grant execute on function public.admin_exists() to anon, authenticated;

-- Admin can grant admin access to another registered account by email
create or replace function public.grant_admin_by_email(_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare _uid uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'not allowed';
  end if;
  select id into _uid from auth.users where lower(email) = lower(trim(_email)) limit 1;
  if _uid is null then
    return false;
  end if;
  insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
  return true;
end $$;
revoke execute on function public.grant_admin_by_email(text) from anon;
grant execute on function public.grant_admin_by_email(text) to authenticated;

-- Wedding settings (single row)
create table public.wedding_settings (
  id int primary key default 1 check (id = 1),
  bride_name text not null default 'Jéssica',
  groom_name text not null default 'Anderson',
  wedding_at timestamptz not null default '2027-03-03 15:00:00-03',
  ceremony_venue text not null default 'Pousada Saveiro',
  ceremony_address text not null default 'Praia do Guaibim, Valença – BA',
  ceremony_maps_url text,
  reception_venue text,
  reception_address text,
  reception_details text,
  hero_quote text not null default 'Guiados por Deus e abençoados por nossas famílias.',
  invite_text text not null default 'Com muita alegria, convidamos você para celebrar conosco o início de uma nova história de amor.',
  popup_text text not null default 'Nosso maior presente é ter você conosco neste dia tão especial! Mas, se desejar contribuir simbolicamente para a realização do nosso sonho, ficaremos muito felizes com o seu carinho e apoio. Toda contribuição será recebida com muito amor e gratidão!',
  gifts_intro text not null default 'Não queremos presentes físicos. Escolha um presente simbólico e ajude a construir os nossos sonhos — cada gesto será recebido com muito amor.',
  contribution_intro text not null default 'Se desejar ajudar na realização do nosso casamento, escolha o valor que fizer sentido para você. Qualquer quantia é um enorme carinho.',
  contribution_amounts numeric[] not null default '{50,100,200,300,500}',
  rsvp_deadline date not null default '2027-03-01',
  footer_text text not null default 'Estamos preparando tudo com muito amor para viver este dia ao lado das pessoas que fazem parte da nossa história. A sua presença será um presente inesquecível!',
  pix_key text not null default '97fbf44f-3c7b-48d1-9679-19ef64207aa1',
  pix_receiver_name text not null default 'Jessica e Anderson',
  pix_city text not null default 'Valenca',
  updated_at timestamptz not null default now()
);
grant select on public.wedding_settings to anon, authenticated;
grant update on public.wedding_settings to authenticated;
grant all on public.wedding_settings to service_role;
alter table public.wedding_settings enable row level security;
create policy "Anyone can read settings" on public.wedding_settings for select to anon, authenticated using (true);
create policy "Admins update settings" on public.wedding_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

insert into public.wedding_settings (id) values (1);

-- Gifts / checklist goals
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  image_key text,
  image_url text,
  suggested_amount numeric(10,2) not null default 100 check (suggested_amount > 0),
  goal_amount numeric(10,2) check (goal_amount is null or goal_amount > 0),
  is_completed boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.gifts to anon, authenticated;
grant insert, update, delete on public.gifts to authenticated;
grant all on public.gifts to service_role;
alter table public.gifts enable row level security;
create policy "Anyone reads active gifts" on public.gifts for select to anon, authenticated
  using (is_active or public.has_role(auth.uid(), 'admin'));
create policy "Admins insert gifts" on public.gifts for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update gifts" on public.gifts for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete gifts" on public.gifts for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

insert into public.gifts (title, description, image_key, suggested_amount, goal_amount, sort_order) values
  ('Lua de mel dos sonhos', 'Ajude-nos a viver dias inesquecíveis no início da nossa vida a dois.', 'honeymoon', 250, 8000, 1),
  ('Jantar romântico', 'Um brinde a nós! Presenteie-nos com uma noite especial à luz de velas.', 'dinner', 150, 600, 2),
  ('Uma experiência a dois', 'Um passeio, uma aventura, uma memória nova para guardarmos juntos.', 'experience', 200, 1200, 3),
  ('Decoração da nossa casa', 'Para deixar o nosso cantinho com a nossa cara e cheio de aconchego.', 'decor', 120, 2500, 4),
  ('Construindo o nosso lar', 'Cada tijolinho conta na construção do lar que sonhamos juntos.', 'home', 300, 10000, 5),
  ('Contribuição livre', 'Um carinho para o nosso futuro, no valor que o seu coração escolher.', 'future', 100, null, 6);

-- Contributions (PIX)
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  txid text not null unique check (txid ~ '^[A-Za-z0-9]{6,25}$'),
  gift_id uuid references public.gifts(id) on delete set null,
  gift_title text,
  kind text not null default 'gift' check (kind in ('gift', 'contribution')),
  guest_name text not null check (char_length(guest_name) between 2 and 120),
  guest_message text check (guest_message is null or char_length(guest_message) <= 600),
  amount numeric(10,2) not null check (amount >= 1 and amount <= 100000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
grant insert on public.contributions to anon;
grant select, insert, update, delete on public.contributions to authenticated;
grant all on public.contributions to service_role;
alter table public.contributions enable row level security;
create policy "Guests register pending contributions" on public.contributions for insert to anon, authenticated
  with check (status = 'pending' and confirmed_at is null);
create policy "Admins read contributions" on public.contributions for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins update contributions" on public.contributions for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete contributions" on public.contributions for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

-- Public, aggregated progress only (no personal data)
create or replace function public.gift_progress()
returns table (gift_id uuid, confirmed_total numeric, confirmed_count bigint)
language sql stable security definer set search_path = public as $$
  select c.gift_id, coalesce(sum(c.amount), 0), count(*)
  from public.contributions c
  where c.status = 'confirmed'
  group by c.gift_id
$$;
grant execute on function public.gift_progress() to anon, authenticated;

-- RSVP
create table public.rsvps (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null check (char_length(phone) between 8 and 30),
  party_size int not null default 1 check (party_size between 1 and 20),
  companions text check (companions is null or char_length(companions) <= 600),
  attending boolean not null,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);
grant insert on public.rsvps to anon;
grant select, insert, update, delete on public.rsvps to authenticated;
grant all on public.rsvps to service_role;
alter table public.rsvps enable row level security;
create policy "Guests submit RSVP" on public.rsvps for insert to anon, authenticated with check (true);
create policy "Admins read RSVPs" on public.rsvps for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins update RSVPs" on public.rsvps for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete RSVPs" on public.rsvps for delete to authenticated using (public.has_role(auth.uid(), 'admin'));
