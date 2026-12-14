-- Painel de jornada: o que as pessoas fazem, onde param e quem volta.
-- Só leitura, só para a conta do dono, e sem os aparelhos do próprio dono.
create or replace function public.painel_jornada(p_dias integer default 7)
returns json
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  dias integer := least(greatest(coalesce(p_dias, 7), 1), 90);
begin
  if not public.is_owner() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  return (
    with dono as (
      select distinct e.aparelho
        from public.eventos_uso e
       where e.email is not null
         and lower(e.email) in (
           select lower(u.email) from auth.users u
             join public.profiles p on p.id = u.id
            where p.role = 'owner'::public.app_role and u.email is not null)
    ), todos as (
      select e.id, e.aparelho, e.evento, coalesce(e.detalhe, '') as detalhe, e.modalidade, e.criado_em
        from public.eventos_uso e
       where not exists (select 1 from dono d where d.aparelho = e.aparelho)
    ), ev as (
      select * from todos where criado_em > now() - make_interval(days => dias)
         -- O jogo que nasce no fim da apresentação não foi pedido pela pessoa.
         and not (evento = 'gerou_jogo' and detalhe = 'apresentacao')
    ), marcado as (
      select ev.*, case when criado_em - lag(criado_em) over w <= interval '30 minutes' then 0 else 1 end as inicio
        from ev window w as (partition by aparelho order by criado_em, id)
    ), visitas as (
      select marcado.*, sum(inicio) over (partition by aparelho order by criado_em, id) as visita from marcado
    ), por_visita as (
      select aparelho, visita,
             bool_or(evento = 'gerou_jogo') as gerou,
             bool_or(evento = 'salvou_jogo') as salvou
        from visitas group by 1, 2
    ), ultimo as (
      select distinct on (v.aparelho, v.visita) v.evento, v.detalhe
        from visitas v
        join por_visita p using (aparelho, visita)
       where p.gerou and not p.salvou and v.evento not in ('tempo_tela', 'usou_bolao', 'abriu_app')
       order by v.aparelho, v.visita, v.criado_em desc, v.id desc
    ), pessoa as (
      select aparelho,
             bool_or(evento = 'gerou_jogo') as gerou,
             bool_or(evento = 'tocou_salvar') as tocou,
             bool_or(evento = 'salvou_jogo') as salvou,
             bool_or(evento = 'conferiu_jogos') as conferiu
        from ev group by 1
    ), primeira as (
      select aparelho,
             min((criado_em at time zone 'America/Sao_Paulo')::date) as dia1
        from todos group by 1
    ), dias_uso as (
      select distinct aparelho, (criado_em at time zone 'America/Sao_Paulo')::date as dia from todos
    ), volta as (
      select p.aparelho, p.dia1,
             exists (select 1 from dias_uso d where d.aparelho = p.aparelho and d.dia = p.dia1 + 1) as d1,
             exists (select 1 from dias_uso d where d.aparelho = p.aparelho and d.dia between p.dia1 + 1 and p.dia1 + 7) as d7,
             exists (select 1 from todos t where t.aparelho = p.aparelho and t.evento = 'salvou_jogo'
                       and (t.criado_em at time zone 'America/Sao_Paulo')::date = p.dia1) as salvou1
        from primeira p
    )
    select json_build_object(
      'dias', dias,
      'medindo_desde', (select min(criado_em) from todos where evento = 'tocou'),
      'visitas', (select count(*) from por_visita),
      'funil', (select json_build_object(
          'abriram', count(*),
          'geraram', count(*) filter (where gerou),
          'tocaram_salvar', count(*) filter (where gerou and tocou),
          'salvaram', count(*) filter (where gerou and salvou),
          'conferiram', count(*) filter (where conferiu)) from pessoa),
      'folha', (select json_build_object(
          'abriu', count(*) filter (where detalhe = 'abriu'),
          'proximo', count(*) filter (where detalhe = 'proximo'),
          'virada', count(*) filter (where detalhe = 'virada'),
          'cancelou', count(*) filter (where detalhe = 'cancelou')) from ev where evento = 'folha_destino'),
      'salvar_sem_efeito', (select count(*) from ev where evento = 'salvar_sem_efeito'),
      'modalidades', (select coalesce(json_agg(m order by m.geraram desc), '[]'::json) from (
          select modalidade,
                 count(distinct aparelho) filter (where evento = 'gerou_jogo') as geraram,
                 count(distinct aparelho) filter (where evento = 'salvou_jogo') as salvaram
            from ev where modalidade is not null and evento in ('gerou_jogo', 'salvou_jogo') group by 1) m),
      'telas', (select coalesce(json_agg(t order by t.pessoas desc), '[]'::json) from (
          select split_part(detalhe, ':', 1) as tela,
                 count(distinct aparelho) as pessoas,
                 count(*) as vezes,
                 round(percentile_cont(0.5) within group (order by split_part(detalhe, ':', 2)::integer)) as segundos
            from ev where evento = 'tempo_tela' and detalhe ~ '^[a-z_-]+:[0-9]{1,4}$' group by 1) t),
      'toques', (select coalesce(json_agg(c order by c.pessoas desc, c.vezes desc), '[]'::json) from (
          select split_part(detalhe, ':', 1) as tela, split_part(detalhe, ':', 2) as botao,
                 count(distinct aparelho) as pessoas, count(*) as vezes
            from ev where evento = 'tocou' group by 1, 2 order by 3 desc, 4 desc limit 300) c),
      'parou', (select coalesce(json_agg(u order by u.vezes desc), '[]'::json) from (
          select evento, detalhe, count(*) as vezes from ultimo group by 1, 2 order by 3 desc limit 12) u),
      'semanas', (select coalesce(json_agg(s order by s.semana desc), '[]'::json) from (
          select date_trunc('week', dia1)::date as semana,
                 count(*) as novos,
                 count(*) filter (where d1) as dia_seguinte,
                 count(*) filter (where d7) as em_7_dias,
                 max(dia1) + 7 < (now() at time zone 'America/Sao_Paulo')::date as completa
            from volta group by 1 order by 1 desc limit 8) s),
      'efeito_salvar', (select json_build_object(
          'salvou', count(*) filter (where salvou1),
          'salvou_voltou', count(*) filter (where salvou1 and d7),
          'nao', count(*) filter (where not salvou1),
          'nao_voltou', count(*) filter (where not salvou1 and d7))
          from volta where dia1 + 7 < (now() at time zone 'America/Sao_Paulo')::date)
    )
  );
end;
$$;

revoke all on function public.painel_jornada(integer) from public, anon;
grant execute on function public.painel_jornada(integer) to authenticated;
