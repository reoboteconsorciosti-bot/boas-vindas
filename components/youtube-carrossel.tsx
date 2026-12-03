'use client'

import { useEffect, useRef, useState } from 'react'
import { carregarApiYouTube, desligarLegenda, YT_ESTADO, YT_PARAMETROS, type YTPlayer } from '@/lib/youtube'

// Começa o próximo vídeo um pouquinho antes do atual acabar (evita a tela de "fim" do YouTube)
const ANTECEDENCIA_S = 0.4
// Se o vídeo atual ficar parado esse tempo (internet caiu, vídeo travou), pula pro próximo
const TEMPO_MAXIMO_TRAVADO_MS = 20_000
// Se o próximo não começar a tocar nesse tempo, troca mesmo assim
const TEMPO_MAXIMO_TROCA_MS = 8_000
// Só pré-carrega o próximo depois que o atual já rodou esse tanto: no começo do vídeo a TV
// já está ocupada carregando ele, e dois vídeos decodificando juntos fazem travar
const ESPERA_PRA_PRECARREGAR_S = 5

type Props = {
  ids: string[]
  // Posição na lista pra começar (a TV continua de onde parou depois das boas-vindas)
  inicio: number
  // Avisa a cada troca de vídeo
  onAvancou: () => void
  // Só com 1 vídeo: se vier, chama no fim em vez de repetir (lista misturada com vídeo/imagem)
  onFim?: () => void
}

// Dois players do YouTube: enquanto um toca na tela, o outro carrega o próximo vídeo escondido
// e fica pausado no começo. Na troca, o escondido dá play e só aparece quando já está tocando,
// então não fica tela preta entre um anúncio e outro.
export default function YouTubeCarrossel({ ids, inicio, onAvancou, onFim }: Props) {
  const alvos = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  const [visivel, setVisivel] = useState<0 | 1>(0)
  const callbacks = useRef({ onAvancou, onFim })
  callbacks.current = { onAvancou, onFim }
  const chave = ids.join(',')

  useEffect(() => {
    const lista = chave.split(',')
    const total = lista.length
    const sozinho = total === 1
    const players: (YTPlayer | null)[] = [null, null]
    // Qual vídeo da lista está em cada player
    const posicao = [inicio % total, (inicio + 1) % total]
    // true enquanto o player escondido carrega: quando ele começar a tocar, a gente pausa no começo
    const preparando = [false, false]
    // Slot escondido esperando a hora de pré-carregar (null = nenhum)
    let precarregarDepois: 0 | 1 | null = null
    let ativo: 0 | 1 = 0
    let trocando = false
    let ultimoTempo = -1
    let ultimoProgresso = Date.now()
    let cancelado = false
    const timers: ReturnType<typeof setTimeout>[] = []

    function prepararEscondido(slot: 0 | 1) {
      const player = players[slot]
      if (!player || cancelado) return
      preparando[slot] = true
      player.loadVideoById(lista[posicao[slot]])
    }

    function mostrar(slot: 0 | 1) {
      const antigo = ativo
      ativo = slot
      trocando = false
      ultimoTempo = -1
      ultimoProgresso = Date.now()
      setVisivel(slot)
      callbacks.current.onAvancou()
      players[antigo]?.pauseVideo()
      // O player que saiu da tela carrega o vídeo seguinte, mas só quando o atual já estiver rodando liso
      posicao[antigo] = (posicao[slot] + 1) % total
      precarregarDepois = antigo
    }

    function trocar() {
      if (trocando || cancelado) return
      const atual = players[ativo]
      if (sozinho) {
        if (callbacks.current.onFim) {
          trocando = true
          callbacks.current.onFim()
          return
        }
        // Um vídeo só: volta pro começo antes do fim, sem piscar
        atual?.seekTo(0, true)
        atual?.playVideo()
        ultimoTempo = -1
        ultimoProgresso = Date.now()
        return
      }
      const proximo = (1 - ativo) as 0 | 1
      trocando = true
      preparando[proximo] = false
      players[proximo]?.playVideo()
      // A troca na tela acontece quando o próximo avisar que começou a tocar (onStateChange).
      // Se ele demorar demais, troca mesmo assim.
      timers.push(
        setTimeout(() => {
          if (trocando && ativo !== proximo && !cancelado) mostrar(proximo)
        }, TEMPO_MAXIMO_TROCA_MS),
      )
    }

    function criarPlayer(slot: 0 | 1, YT: NonNullable<Window['YT']>) {
      const alvo = alvos[slot].current
      if (!alvo) return
      players[slot] = new YT.Player(alvo, {
        videoId: lista[posicao[slot]],
        playerVars: { ...YT_PARAMETROS },
        events: {
          onReady: (e) => {
            e.target.mute()
            desligarLegenda(e.target)
            if (slot === 0) {
              e.target.playVideo()
            } else {
              // O segundo nasce parado; pré-carrega depois que o primeiro engrenar (ver vigia)
              precarregarDepois = 1
            }
          },
          onStateChange: (e) => {
            if (cancelado) return
            if (e.data === YT_ESTADO.TOCANDO) {
              desligarLegenda(e.target)
              if (slot !== ativo && preparando[slot]) {
                preparando[slot] = false
                e.target.pauseVideo()
                e.target.seekTo(0, true)
                return
              }
              if (slot !== ativo && trocando) mostrar(slot)
            }
            if (e.data === YT_ESTADO.TERMINOU && slot === ativo) trocar()
          },
          // Vídeo removido, privado ou com incorporação desligada
          onError: () => {
            if (cancelado) return
            if (slot === ativo) {
              trocar()
            } else {
              posicao[slot] = (posicao[slot] + 1) % total
              precarregarDepois = slot
            }
          },
        },
      })
    }

    carregarApiYouTube()
      .then((YT) => {
        if (cancelado) return
        criarPlayer(0, YT)
        if (!sozinho) criarPlayer(1, YT)
      })
      .catch(() => {
        if (!cancelado) callbacks.current.onFim?.()
      })

    // Vigia o vídeo da tela: troca um pouco antes do fim e pula se travar
    const vigia = setInterval(() => {
      const atual = players[ativo]
      if (!atual || cancelado || trocando) return
      let tempo = 0
      let duracao = 0
      try {
        tempo = atual.getCurrentTime()
        duracao = atual.getDuration()
      } catch {
        return
      }
      if (tempo !== ultimoTempo) {
        ultimoTempo = tempo
        ultimoProgresso = Date.now()
      }
      // Hora de pré-carregar o próximo: o atual já está rodando há alguns segundos
      // (vídeo curto: espera no máximo metade dele, senão não dá tempo de carregar o próximo)
      const espera = duracao > 1 ? Math.min(ESPERA_PRA_PRECARREGAR_S, duracao / 2) : ESPERA_PRA_PRECARREGAR_S
      if (precarregarDepois !== null && tempo >= espera) {
        const slot = precarregarDepois
        precarregarDepois = null
        prepararEscondido(slot)
      }
      if (duracao > 1 && tempo >= duracao - ANTECEDENCIA_S) trocar()
      else if (Date.now() - ultimoProgresso > TEMPO_MAXIMO_TRAVADO_MS) trocar()
    }, 200)

    return () => {
      cancelado = true
      clearInterval(vigia)
      timers.forEach(clearTimeout)
      players.forEach((p) => p?.destroy())
    }
    // `inicio` só vale na montagem: o carrossel não reinicia a cada vídeo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])

  return (
    <div className="stage-ads-youtube">
      {[0, 1].map((slot) => (
        <div key={slot} className={visivel === slot ? 'yt-slot yt-slot-ativo' : 'yt-slot'}>
          <div ref={alvos[slot]} />
        </div>
      ))}
    </div>
  )
}
