# Backend — status e orientacao

Este arquivo substitui as instrucoes antigas de instalacao. Os comandos e URLs da versao anterior apontavam para o projeto compartilhado ProfitData/DREASY e incluíam configuracoes de cobranca que nao correspondem ao app atual. **Nao execute os comandos antigos nem os scripts SQL historicos.**

## Estado atual

- O schema do LotoLab foi aplicado ao projeto separado `nphtzdepmvsqcryomnfu`.
- A carga inicial seletiva e uma sincronizacao de atualizacao copiaram contas Auth e dados LotoLab, preservando IDs e hashes de senha. Os dados DREASY e de tenants foram excluidos.
- As contas existentes nao precisam ser recriadas. Como as sessoes antigas nao foram copiadas, usuarios podem precisar autenticar novamente com a conta existente.
- **Cutover feito em 08/12/2026** (commit `3d50432`): `supabase/config.js` aponta para `nphtzdepmvsqcryomnfu` (LotoLab). Antes da troca houve sincronizacao final com `scripts/sincronizar-lotolab.mjs` (55 contas, senhas conferidas) e login validado com conta existente.
- O projeto antigo `kwiagspkzrnculrvtrmp` continua ativo para o DREASY e para rollback (reverter o commit do cutover). Nao grave mais dados do LotoLab nele.
- A migracao foi feita sem Docker.

## Pendencias depois do cutover

1. O login e so por e-mail e senha nos dois projetos; nao ha OAuth Google a configurar enquanto `googleEnabled` for `false`.
2. Edge Functions publicadas no LotoLab: `criar-cobranca`, `cancelar-assinatura`, `delete-account`, `asaas-webhook`, `admin-action`, `fetch-sorteios`.
3. Quando a cobranca voltar: gravar `ASAAS_API_KEY`, `ASAAS_API_URL` (`https://api.asaas.com/v3`) e `ASAAS_WEBHOOK_TOKEN` no LotoLab e apontar o webhook do Asaas para `https://nphtzdepmvsqcryomnfu.supabase.co/functions/v1/asaas-webhook`.
4. A chave `service_role` legada do LotoLab foi exibida numa sessao local em 08/12/2026. Trocar ao migrar as funcoes para as chaves novas (`sb_secret_...`), porque desligar as chaves legadas antes disso quebra as funcoes.

O Google Play deve continuar na ficha existente e no mesmo package Android. Consulte [supabase/README.md](./supabase/README.md) e [PLAY_STORE_READINESS.md](./PLAY_STORE_READINESS.md) para o estado detalhado. Nao crie uma nova ficha nem solicite que usuarios facam cadastro novamente.
