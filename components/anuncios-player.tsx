'use client'

import { memo, useEffect } from 'react'
import VideoCarrossel from '@/components/video-carrossel'
import YouTubeCarrossel from '@/components/youtube-carrossel'

export type Anuncio = {
  // Arquivo/URL do vídeo ou imagem. No YouTube é o id do vídeo
  src: string
  tipo: 'video' | 'imagem' | 'youtube'
  // YouTube: segundos cortados do fim do vídeo
  corte?: number
}

const DURACAO_IMAGEM_MS = 10_000

type Props = {
  anuncios: Anuncio[]
  indice: number
  onProximo: () => void
}

// Passa os anúncios um atrás do outro, em loop infinito.
// Vídeo e YouTube: troca quando termina. Imagem: troca depois de 10 s.
function AnunciosPlayer({ anuncios, indice, onProximo }: Props) {
  const atual = anuncios[indice % anuncios.length]
  const sozinho = anuncios.length === 1

  useEffect(() => {
    if (atual?.tipo !== 'imagem' || sozinho) return
    const timer = setTimeout(onProximo, DURACAO_IMAGEM_MS)
    return () => clearTimeout(timer)
  }, [atual, sozinho, onProximo])

  if (!atual) return null

  // Só YouTube na lista (o caso normal): um carrossel com dois players, troca sem tela preta
  if (anuncios.every((a) => a.tipo === 'youtube')) {
    return (
      <div className="stage-ads">
        <YouTubeCarrossel ids={anuncios.map((a) => a.src)} cortes={anuncios.map((a) => a.corte ?? 0)} inicio={indice} onAvancou={onProximo} />
      </div>
    )
  }

  // Só arquivos de vídeo (2 ou mais): troca sem tela preta
  if (!sozinho && anuncios.every((a) => a.tipo === 'video')) {
    return (
      <div className="stage-ads">
        <VideoCarrossel urls={anuncios.map((a) => a.src)} inicio={indice} onAvancou={onProximo} />
      </div>
    )
  }

  return (
    <div className="stage-ads">
      {atual.tipo === 'youtube' ? (
        <YouTubeCarrossel key={`${indice}-${atual.src}`} ids={[atual.src]} cortes={[atual.corte ?? 0]} inicio={0} onAvancou={() => {}} onFim={sozinho ? undefined : onProximo} />
      ) : atual.tipo === 'video' ? (
        <video
          // key força recarregar quando troca de vídeo
          key={`${indice}-${atual.src}`}
          className="stage-ads-media"
          src={atual.src}
          autoPlay
          // Navegador só deixa tocar sozinho se estiver sem som
          muted
          playsInline
          loop={sozinho}
          onEnded={onProximo}
          // Arquivo quebrado não trava a TV: pula pro próximo
          onError={sozinho ? undefined : onProximo}
        />
      ) : (
        <img key={`${indice}-${atual.src}`} className="stage-ads-media" src={atual.src} alt="" />
      )}
    </div>
  )
}

// memo: só re-renderiza quando a lista ou a posição muda, não a cada atualização da TV
export default memo(AnunciosPlayer)
