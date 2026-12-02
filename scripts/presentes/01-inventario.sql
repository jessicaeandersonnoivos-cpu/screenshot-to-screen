-- Execute no SQL Editor do banco do casamento. Somente leitura.
-- Exportar o resultado para mapear imagens por ID, sem alterar presentes.
select id, title, image_url, image_key, suggested_amount, goal_amount, sort_order
from public.gifts
order by sort_order, title, id;

-- Identificar nomes repetidos antes de associar imagens.
select lower(trim(title)) as titulo, count(*) as quantidade, array_agg(id) as ids
from public.gifts
group by lower(trim(title))
having count(*) > 1;

-- Conferir cobertura atual.
select count(*) as total, count(*) filter (where nullif(trim(image_url), '') is not null) as com_imagem_url
from public.gifts;
