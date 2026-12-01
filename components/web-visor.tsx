'use client'

import { useEffect, useState } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'

type Mensagem = {
  id: number
  nome: string
  mensagem: string
  criadoEm: string
}

const INTERVALO_MS = 2000
const CHAVE_GIRO = 'reobote-tv-giro'

// Giro vindo do link (?girar=direita | esquerda). null = sem giro no link
export type Giro = 'direita' | 'esquerda' | null

type Graus = 0 | 90 | 180 | 270

function grausDoLink(giro: Giro): Graus {
  if (giro === 'direita') return 90
  if (giro === 'esquerda') return 270
  return 0
}

export default function WebVisor({ giro = null }: { giro?: Giro }) {
  const [atual, setAtual] = useState<Mensagem | null>(null)
  const [online, setOnline] = useState(true)
  const [graus, setGraus] = useState<Graus>(grausDoLink(giro))

  // Sem ?girar no link, a TV lembra o último giro escolhido nos botões
  useEffect(() => {
    if (giro) return
    try {
      const salvo = Number(window.localStorage.getItem(CHAVE_GIRO))
      if (salvo === 90 || salvo === 180 || salvo === 270) setGraus(salvo)
    } catch {
      // navegador sem localStorage: fica sem girar
    }
  }, [giro])

  function girar(sentido: 1 | -1) {
    setGraus((anterior) => {
      const novo = (((anterior + sentido * 90) % 360) + 360) % 360 as Graus
      try {
        window.localStorage.setItem(CHAVE_GIRO, String(novo))
      } catch {
        // sem localStorage: gira só até recarregar
      }
      return novo
    })
  }

  useEffect(() => {
    let ativo = true

    async function buscarMensagem() {
      try {
        const resposta = await fetch('/api/mensagem', { cache: 'no-store' })
        if (!resposta.ok) throw new Error('Falha na API')
        const dados: Mensagem | null = await resposta.json()
        if (!ativo) return
        setOnline(true)
        // Só troca o estado se chegou mensagem nova (evita re-render à toa)
        setAtual((anterior) => (anterior?.id === dados?.id ? anterior : dados))
      } catch {
        if (ativo) setOnline(false)
      }
    }

    buscarMensagem()
    const timer = setInterval(buscarMensagem, INTERVALO_MS)
    return () => {
      ativo = false
      clearInterval(timer)
    }
  }, [])

  const vertical = graus === 90 || graus === 270
  // De pé: centraliza e gira trocando largura por altura (ver .stage-vertical no CSS)
  const transform = vertical
    ? `translate(-50%, -50%) rotate(${graus}deg)`
    : graus === 180
      ? 'rotate(180deg)'
      : undefined

  return (
    <main
      className={vertical ? 'welcome-stage stage-vertical' : 'welcome-stage'}
      style={transform ? { transform } : undefined}
      aria-label="Tela de boas-vindas"
    >
      <div className="stage-glow stage-glow-one" aria-hidden="true" />
      <div className="stage-glow stage-glow-two" aria-hidden="true" />
      <header className="stage-header">
        <div className="brand-lockup stage-brand">
          <img className="brand-logo" src="/logo%20reobote.svg" alt="Reobote" />
        </div>
        {!online && <span className="stage-eyebrow">RECONECTANDO...</span>}

        {/* Só aparece quando passa o mouse em cima (ou navega com Tab) */}
        <div className="rotate-controls" role="group" aria-label="Girar tela">
          <button type="button" className="rotate-button" onClick={() => girar(-1)} aria-label="Girar para a esquerda" title="Girar para a esquerda">
            <RotateCcw aria-hidden="true" />
          </button>
          <button type="button" className="rotate-button" onClick={() => girar(1)} aria-label="Girar para a direita" title="Girar para a direita">
            <RotateCw aria-hidden="true" />
          </button>
        </div>
      </header>

      {atual ? (
        // A key muda a cada mensagem nova, então a animação de entrada roda de novo
        <div className="stage-content" key={atual.id} aria-live="polite">
          <h1 className="stage-name">{atual.nome}</h1>
          <div className="stage-divider"><span /></div>
          <p className="stage-message">{atual.mensagem}</p>
        </div>
      ) : (
        <div className="stage-content">
          <p className="stage-eyebrow"><span /> AGUARDANDO MENSAGEM</p>
          <p className="stage-message">Em instantes, uma recepção especial.</p>
        </div>
      )}
    </main>
  )
}
