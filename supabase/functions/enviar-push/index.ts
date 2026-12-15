// Edge Function: envia Web Push real (VAPID) em segundo plano para todos os
// celulares inscritos em push_subscriptions (TWA Android + PWA Web).
//
// Secrets necessárias no Supabase:
// - VAPID_PUBLIC_KEY
// - VAPID_PRIVATE_KEY
// - VAPID_SUBJECT (ex: mailto:suporte@pd.dev.br)
// - PUSH_ADMIN_SECRET (chave compartilhada com GitHub Actions / Painel Admin)
// - PUSH_AGENDA_SECRET (chave do agendador do banco; só dispara os avisos automáticos)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"
import {
  MAX_PUSHES_PER_WEEK,
  categoriaPush,
  deveEnviarPush,
  personalizarPayloadPush,
  planoDoHorario,
  resultadosParaAvisar
} from "../_shared/push-policy.js"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? ""
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? ""
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:suporte@pd.dev.br"
const PUSH_ADMIN_SECRET = Deno.env.get("PUSH_ADMIN_SECRET") ?? ""
const PUSH_AGENDA_SECRET = Deno.env.get("PUSH_AGENDA_SECRET") ?? ""
const TIPOS_DA_AGENDA = ["resultado_agendado", "quiz"]

const CORS = {
  "Access-Control-Allow-Origin": "https://loterias.pd.dev.br",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-push-secret"
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" }
  })

function formatarBRL(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0
  }).format(valor)
}

async function consultarUltimoCaixa(modalidade = "megasena") {
  try {
    const url = `https://servicebus2.caixa.gov.br/portaldeloterias/api/${modalidade}`
    const res = await fetch(url, { headers: { Accept: "application/json" } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (error) {
    // A CAIXA costuma recusar servidores; usa o espelho público dos mesmos resultados.
    console.warn(`CAIXA recusou ${modalidade}, usando o espelho:`, error)
    try {
      const res = await fetch(`https://loteriascaixa-api.herokuapp.com/api/${modalidade}/latest`, { headers: { Accept: "application/json" } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      return {
        numero: d.concurso,
        dataApuracao: d.data,
        dataProximoConcurso: d.dataProximoConcurso,
        listaDezenas: d.dezenas || [],
        acumulado: Boolean(d.acumulou),
        valorEstimadoProximoConcurso: d.valorEstimadoProximoConcurso
      }
    } catch (erroEspelho) {
      console.error(`Espelho também falhou para ${modalidade}:`, erroEspelho)
      throw new Error(`Consulta de resultado falhou para ${modalidade}.`)
    }
  }
}

// Fonte: CAIXA Notícias, 03/11/2026. Trocar a cada ano.
const CONCURSO_VIRADA = 3100

async function montarPayloadResultado(agendado: boolean) {
  // Pelo agendador, a hora decide o dia. Disparo manual: sempre os sorteios de ontem.
  const plano = agendado ? planoDoHorario() : {
    quando: "ontem",
    data: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" })
      .format(new Date(Date.now() - 24 * 60 * 60 * 1000)),
    esperar: false
  }
  if (!plano) return null
  const modalidades = [
    { id: "megasena", nome: "Mega-Sena" },
    { id: "lotofacil", nome: "Lotofácil" },
    { id: "quina", nome: "Quina" },
    { id: "lotomania", nome: "Lotomania" },
    { id: "diadesorte", nome: "Dia de Sorte" }
  ]
  const respostas = await Promise.all(
    modalidades.map(async (modalidade) => ({
      id: modalidade.id,
      modalidade,
      dados: await consultarUltimoCaixa(modalidade.id).catch(() => null)
    }))
  )
  if (respostas.every(({ dados }) => !dados)) throw new Error("Nenhuma fonte de resultados respondeu.")

  const { data: registrados, error } = await admin
    .from("push_resultados_avisados")
    .select("modalidade, concurso")
    .in("concurso", respostas.filter((r) => r.dados).map((r) => Number(r.dados.numero)))
  if (error) throw new Error(`Registro de avisos indisponível: ${error.message}`)
  const avisados = new Set((registrados || []).map((r) => `${r.modalidade}:${r.concurso}`))
  const resultadosPorModalidade: Record<string, Record<string, unknown>> = {}

  for (const { modalidade, dados } of resultadosParaAvisar(respostas, plano, avisados)) {
    const estimativa = Number(dados.valorEstimadoProximoConcurso || 0)
    resultadosPorModalidade[modalidade.id] = {
      disponivel: true,
      nome: modalidade.nome,
      concurso: dados.numero,
      dezenas: dados.listaDezenas.join(" · "),
      acumulado: Boolean(dados.acumulado),
      // Mega da Virada 2026: reconhecida pelo número do concurso, não por data fixa.
      especial: modalidade.id === "megasena" && Number(dados.numero) === CONCURSO_VIRADA,
      estimativa,
      estimativaFormatada: estimativa > 0 ? formatarBRL(estimativa) : ""
    }
  }

  if (Object.keys(resultadosPorModalidade).length === 0) return null

  return {
    title: `🎯 Resultados de ${plano.quando}`,
    quando: plano.quando,
    body: "Confira os resultados oficiais das modalidades que você selecionou.",
    url: "./#carteira",
    resultadosPorModalidade
  }
}

async function montarPayload(tipo: string, body: Record<string, unknown>) {
  if (tipo === "manual") {
    return {
      title: String(body.titulo || "🎯 LotoLab"),
      body: String(body.corpo || "Novidade disponível no LotoLab!"),
      url: String(body.url || "./")
    }
  }

  if (tipo === "quiz") {
    return {
      title: "🧪 Quiz e curiosidade no LotoLab",
      body: "Uma curiosidade de matemática e loterias espera por você. Responda no seu ritmo.",
      url: "./#lotolab-quiz-noticias"
    }
  }

  if (["resultado_agendado", "resultado_diario", "resultado", "acumulado"].includes(tipo)) {
    return await montarPayloadResultado(tipo === "resultado_agendado")
  }

  return {
    title: "🎯 LotoLab",
    body: "Acompanhe os próximos sorteios oficiais e organize seus jogos.",
    url: "./"
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })
  if (req.method !== "POST") return responder({ erro: "Método não permitido" }, 405)

  try {
    const segredoRecebido = req.headers.get("x-push-secret") ?? ""
    const ehAdmin = Boolean(PUSH_ADMIN_SECRET) && segredoRecebido === PUSH_ADMIN_SECRET
    const ehAgenda = Boolean(PUSH_AGENDA_SECRET) && segredoRecebido === PUSH_AGENDA_SECRET
    if (!ehAdmin && !ehAgenda) {
      return responder({ erro: "Não autorizado" }, 401)
    }

    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      return responder({ erro: "Chaves VAPID não configuradas no Supabase" }, 503)
    }

    let body: Record<string, unknown>
    try {
      const recebido: unknown = await req.json()
      if (!recebido || typeof recebido !== "object" || Array.isArray(recebido)) {
        return responder({ ok: false, erro: "O corpo da requisição deve ser um objeto JSON." }, 400)
      }
      body = recebido as Record<string, unknown>
    } catch {
      return responder({ ok: false, erro: "O corpo da requisição contém JSON inválido." }, 400)
    }

    const tipo = typeof body.tipo === "string" ? body.tipo : ""
    if (!["manual", "quiz", "acumulado", "resultado", "resultado_diario", "resultado_agendado"].includes(tipo)) {
      return responder({ ok: false, erro: "Tipo de notificação inválido." }, 400)
    }
    if (!ehAdmin && !TIPOS_DA_AGENDA.includes(tipo)) return responder({ erro: "Não autorizado" }, 401)
    const payload = await montarPayload(tipo, body)
    if (!payload) {
      return responder({ ok: true, enviados: 0, motivo: "Sem gatilho elegível agora" })
    }

    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

    const { data: inscritos, error } = await admin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, preferencias")
      .eq("ativo", true)

    if (error) return responder({ erro: error.message }, 500)

    const lista = inscritos || []
    if (body.simular === true) {
      return responder({ ok: true, simulado: true, tipo, totalBase: lista.length, payload })
    }

    // Reserva os resultados antes de enviar: duas chamadas juntas não repetem o aviso.
    const resultados = (payload as Record<string, unknown>).resultadosPorModalidade as Record<string, Record<string, unknown>> | undefined
    let reservados: { modalidade: string; concurso: number }[] = []
    if (resultados && tipo !== "acumulado") {
      const { data: novos, error: erroRegistro } = await admin
        .from("push_resultados_avisados")
        .upsert(
          Object.entries(resultados).map(([modalidade, r]) => ({ modalidade, concurso: Number(r.concurso) })),
          { onConflict: "modalidade,concurso", ignoreDuplicates: true }
        )
        .select("modalidade, concurso")
      if (erroRegistro) return responder({ erro: erroRegistro.message }, 500)
      reservados = novos || []
      for (const modalidade of Object.keys(resultados)) {
        if (!reservados.some((r) => r.modalidade === modalidade)) delete resultados[modalidade]
      }
      if (!reservados.length) return responder({ ok: true, enviados: 0, motivo: "Resultado já avisado" })
    }
    let enviados = 0
    let expirados = 0
    let ignorados = 0
    let limitados = 0
    let falhas = 0
    await Promise.all(
      lista.map(async (sub) => {
        if (!deveEnviarPush(sub.preferencias, tipo, payload)) {
          ignorados++
          return
        }

        const personalizado = personalizarPayloadPush(sub.preferencias, tipo, payload)
        if (!personalizado) {
          ignorados++
          return
        }

        const { data: reservado, error: erroReserva } = await admin.rpc("reservar_push_semanal", {
          p_endpoint: sub.endpoint,
          p_categoria: categoriaPush(tipo),
          p_limite: MAX_PUSHES_PER_WEEK
        })
        if (erroReserva) {
          falhas++
          console.error("Não foi possível aplicar o limite semanal de push:", erroReserva.message)
          return
        }
        if (!reservado) {
          limitados++
          return
        }

        try {
          const { resultadoBody, acumuladoTitle, acumuladoBody, ...notificacao } = personalizado
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(notificacao),
            // Sem "high", o Android segura o aviso enquanto o celular está parado.
            { urgency: "high", TTL: 12 * 60 * 60 }
          )
          enviados++
        } catch (err: unknown) {
          const status = (err as { statusCode?: number })?.statusCode
          if (status === 404 || status === 410) {
            expirados++
            const { error: erroRemocao } = await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint)
            if (erroRemocao) {
              falhas++
              console.error("Não foi possível remover inscrição Push expirada:", erroRemocao.message)
            }
          } else {
            falhas++
            console.error("Falha ao enviar notificação Push:", err)
          }
        }
      })
    )

    // Ninguém recebeu por falha no envio: libera para a próxima tentativa.
    if (reservados.length && enviados === 0 && falhas > 0) {
      for (const r of reservados) {
        await admin.from("push_resultados_avisados").delete().eq("modalidade", r.modalidade).eq("concurso", r.concurso)
      }
    }

    return responder({
      ok: falhas === 0,
      tipo,
      totalBase: lista.length,
      enviados,
      ignorados,
      limitados,
      expirados,
      falhas,
      payload
    })
  } catch (err) {
    return responder({ erro: err instanceof Error ? err.message : "Erro ao enviar push" }, 500)
  }
})
