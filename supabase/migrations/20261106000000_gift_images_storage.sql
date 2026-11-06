-- Public images for wedding gifts. Uploads are restricted to authenticated admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-images', 'gift-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Gift images are publicly readable" on storage.objects;
create policy "Gift images are publicly readable"
on storage.objects for select
to public
using (bucket_id = 'gift-images');

drop policy if exists "Admins can upload gift images" on storage.objects;
create policy "Admins can upload gift images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'gift-images' and public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can update gift images" on storage.objects;
create policy "Admins can update gift images"
on storage.objects for update
to authenticated
using (bucket_id = 'gift-images' and public.has_role(auth.uid(), 'admin'))
with check (bucket_id = 'gift-images' and public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can delete gift images" on storage.objects;
create policy "Admins can delete gift images"
on storage.objects for delete
to authenticated
using (bucket_id = 'gift-images' and public.has_role(auth.uid(), 'admin'));
