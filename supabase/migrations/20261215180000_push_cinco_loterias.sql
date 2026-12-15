-- Avisos no celular para as 5 loterias (antes só Mega-Sena e Lotofácil). 15/12/2026.
create or replace function public.informar_jogos_push(p_endpoint text, p_jogos jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  limpos jsonb := '{}'::jsonb;
  modalidade text;
begin
  if p_endpoint is null or length(p_endpoint) < 20 or jsonb_typeof(p_jogos) <> 'object' then
    return false;
  end if;

  foreach modalidade in array array['megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte'] loop
    limpos := limpos || jsonb_build_object(modalidade, coalesce((
      select jsonb_agg(numero order by numero desc)
        from (
          select distinct (value)::int as numero
            from jsonb_array_elements_text(
              case when jsonb_typeof(p_jogos -> modalidade) = 'array' then p_jogos -> modalidade else '[]'::jsonb end
            )
           where value ~ '^[0-9]{1,5}$'
           order by 1 desc
           limit 30
        ) n
    ), '[]'::jsonb));
  end loop;
  limpos := limpos || jsonb_build_object('virada', coalesce(p_jogos -> 'virada' = 'true'::jsonb, false));

  update public.push_subscriptions
     set preferencias = preferencias || jsonb_build_object('jogos', limpos),
         updated_at = now()
   where endpoint = p_endpoint and ativo;
  return found;
end;
$$;
revoke all on function public.informar_jogos_push(text, jsonb) from public;
grant execute on function public.informar_jogos_push(text, jsonb) to anon, authenticated;

-- Reinscrever não apaga a lista de concursos já informada.
create or replace function public.registrar_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_plataforma text,
  p_preferencias jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  preferencias_validas jsonb;
  modalidades_validas jsonb;
begin
  if p_endpoint is null or length(p_endpoint) < 20 or p_p256dh is null or p_auth is null then
    return false;
  end if;

  select coalesce(jsonb_agg(modalidade), '["megasena"]'::jsonb)
    into modalidades_validas
    from (
      select distinct value as modalidade
        from jsonb_array_elements_text(
          case
            when jsonb_typeof(p_preferencias -> 'modalidades') = 'array'
              then p_preferencias -> 'modalidades'
            else '[]'::jsonb
          end
        ) as item(value)
       where value in ('megasena', 'lotofacil', 'quina', 'lotomania', 'diadesorte')
    ) selecionadas;

  preferencias_validas := jsonb_build_object(
    'resultados', coalesce(p_preferencias -> 'resultados' = 'true'::jsonb, false),
    'acumulados', coalesce(p_preferencias -> 'acumulados' = 'true'::jsonb, false),
    'conteudo', coalesce(p_preferencias -> 'conteudo' = 'true'::jsonb, false),
    'modalidades', modalidades_validas
  );

  insert into public.push_subscriptions (
    endpoint, p256dh, auth, user_id, plataforma, preferencias, ativo, updated_at
  )
  values (
    p_endpoint, p_p256dh, p_auth, auth.uid(), coalesce(p_plataforma, 'web'), preferencias_validas, true, now()
  )
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_id = coalesce(auth.uid(), public.push_subscriptions.user_id),
        plataforma = excluded.plataforma,
        preferencias = excluded.preferencias
          || jsonb_build_object('jogos', coalesce(public.push_subscriptions.preferencias -> 'jogos', '{}'::jsonb)),
        ativo = true,
        updated_at = now();

  return true;
end;
$$;
