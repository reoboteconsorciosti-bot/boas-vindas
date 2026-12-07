'use client'

import { useEffect, useRef } from 'react'

// Se o vídeo da tela ficar parado esse tempo (internet caiu, arquivo quebrado), pula pro próximo
const TEMPO_MAXIMO_TRAVADO_MS = 20_000
// Só carrega o próximo depois que o atual já rodou esse tanto, pra não pesar a TV no começo
const ESPERA_PRA_PRECARREGAR_S = 5

type Props = {
  urls: string[]
  // Posição na lista pra começar (a TV continua de onde parou depois das boas-vindas)
  inicio: number
  // Avisa a cada troca de vídeo
  onAvancou: () => void
}

// Dois <video> um em cima do outro: enquanto um toca, o outro carrega o próximo escondido.
// A troca na tela só acontece quando o próximo já está tocando, então não pisca preto.
export default function VideoCarrossel({ urls, inicio, onAvancou }: Props) {
  const refs = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)]
  const avisar = useRef(onAvancou)
  avisar.current = onAvancou
  const chave = urls.join('\n')

  useEffect(() => {
    const lista = chave.split('\n')
    const videos = [refs[0].current!, refs[1].current!]
    let ativo = 0
    let posicao = inicio % lista.length
    let trocando = false
    let ultimoTempo = -1
    let ultimoProgresso = Date.now()

    function carregar(video: HTMLVideoElement, indice: number) {
      const url = lista[indice % lista.length]
      if (video.getAttribute('src') === url && !video.error) {
        video.currentTime = 0
        return
      }
      video.src = url
      video.load()
    }

    // O próximo começou a tocar: agora sim ele aparece
    function mostrar(slot: number) {
      if (!trocando || slot === ativo) return
      videos[slot].style.opacity = '1'
      videos[ativo].style.opacity = '0'
      videos[ativo].pause()
      ativo = slot
      posicao = (posicao + 1) % lista.length
      trocando = false
      ultimoTempo = -1
      ultimoProgresso = Date.now()
      avisar.current()
    }

    function trocar() {
      if (trocando) {
        // O próximo também não engrenou: desiste dele e tenta o seguinte
        posicao = (posicao + 1) % lista.length
      }
      trocando = true
      ultimoProgresso = Date.now()
      const proximo = videos[1 - ativo]
      const url = lista[(posicao + 1) % lista.length]
      if (proximo.getAttribute('src') !== url || proximo.error) carregar(proximo, posicao + 1)
      proximo.play().catch(() => {})
    }

    const limpar = videos.map((video, slot) => {
      const aoTocar = () => mostrar(slot)
      const aoTerminar = () => {
        if (slot === ativo && !trocando) trocar()
      }
      video.muted = true
      video.addEventListener('playing', aoTocar)
      video.addEventListener('ended', aoTerminar)
      video.addEventListener('error', aoTerminar)
      return () => {
        video.removeEventListener('playing', aoTocar)
        video.removeEventListener('ended', aoTerminar)
        video.removeEventListener('error', aoTerminar)
        video.pause()
      }
    })

    videos[0].style.opacity = '1'
    videos[1].style.opacity = '0'
    carregar(videos[0], posicao)
    videos[0].play().catch(() => {})

    const vigia = setInterval(() => {
      const atual = videos[ativo]
      if (!trocando && atual.currentTime !== ultimoTempo) {
        ultimoTempo = atual.currentTime
        ultimoProgresso = Date.now()
      }
      const espera = Math.min(ESPERA_PRA_PRECARREGAR_S, (atual.duration || Infinity) / 2)
      const url = lista[(posicao + 1) % lista.length]
      if (!trocando && atual.currentTime >= espera && videos[1 - ativo].getAttribute('src') !== url) {
        carregar(videos[1 - ativo], posicao + 1)
      }
      if (Date.now() - ultimoProgresso > TEMPO_MAXIMO_TRAVADO_MS) trocar()
    }, 500)

    return () => {
      clearInterval(vigia)
      limpar.forEach((f) => f())
    }
    // `inicio` só vale na montagem: o carrossel não reinicia a cada vídeo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])

  return (
    <>
      {refs.map((ref, slot) => (
        <video key={slot} ref={ref} className="stage-ads-media video-slot" muted playsInline preload="auto" />
      ))}
    </>
  )
}
