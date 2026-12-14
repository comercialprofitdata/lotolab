-- Agenda dos avisos dentro do banco. O agendador do GitHub atrasava até 15 horas
-- e o aviso das 9h chegava de madrugada.
-- A chave 'push_agenda_secret' fica no Vault (e em PUSH_AGENDA_SECRET na função); nunca no Git.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Cada resultado é avisado uma vez só, mesmo com várias consultas no dia.
create table if not exists public.push_resultados_avisados (
  modalidade text not null,
  concurso integer not null,
  avisado_em timestamptz not null default now(),
  primary key (modalidade, concurso)
);
alter table public.push_resultados_avisados enable row level security;
revoke all on public.push_resultados_avisados from anon, authenticated;
grant select, insert, delete on public.push_resultados_avisados to service_role;

create or replace function public.disparar_aviso_agendado(p_tipo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  chave text;
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'push_agenda_secret';
  if chave is null then
    raise exception 'push_agenda_secret ausente no Vault';
  end if;
  perform net.http_post(
    url := 'https://nphtzdepmvsqcryomnfu.supabase.co/functions/v1/enviar-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', chave),
    body := jsonb_build_object('tipo', p_tipo),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function public.disparar_aviso_agendado(text) from public, anon, authenticated;

-- Horários em UTC (Brasília = UTC-3).
-- Das 9h às 9h50: resultados da noite anterior.
select cron.schedule('aviso-resultado-manha', '*/10 12 * * *', $$select public.disparar_aviso_agendado('resultado_agendado')$$);
-- Das 11h às 19h50: sorteios de domingo, da Virada e de datas especiais, no mesmo dia.
select cron.schedule('aviso-resultado-mesmo-dia', '*/10 14-22 * * *', $$select public.disparar_aviso_agendado('resultado_agendado')$$);
-- Domingo às 9h: conteúdo semanal, só para quem pediu.
select cron.schedule('aviso-conteudo-semanal', '0 12 * * 0', $$select public.disparar_aviso_agendado('quiz')$$);
