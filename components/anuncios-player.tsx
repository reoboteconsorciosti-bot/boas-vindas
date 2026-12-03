'use client'

import { useEffect } from 'react'

export type Anuncio = {
  src: string
  tipo: 'video' | 'imagem'
}

const DURACAO_IMAGEM_MS = 10_000

type Props = {
  anuncios: Anuncio[]
  indice: number
  onProximo: () => void
}

// Passa os anúncios um atrás do outro, em loop infinito.
// Vídeo: troca quando termina. Imagem: troca depois de 10 s.
export default function AnunciosPlayer({ anuncios, indice, onProximo }: Props) {
  const atual = anuncios[indice % anuncios.length]
  const sozinho = anuncios.length === 1

  useEffect(() => {
    if (atual?.tipo !== 'imagem' || sozinho) return
    const timer = setTimeout(onProximo, DURACAO_IMAGEM_MS)
    return () => clearTimeout(timer)
  }, [atual, sozinho, onProximo])

  if (!atual) return null

  return (
    <div className="stage-ads">
      {atual.tipo === 'video' ? (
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
