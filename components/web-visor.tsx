'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'
import AnunciosPlayer, { type Anuncio } from '@/components/anuncios-player'
import TextoSemQuebra from '@/components/texto-sem-quebra'
import { DURACAO_BOAS_VINDAS_MS, tamanhoDaMensagem, tamanhoDoNome, textoLongo } from '@/lib/boas-vindas'
import { fonteTv } from '@/lib/fonte-tv'

type Mensagem = {
  id: number
  nome: string
  mensagem: string
  criadoEm: string
}

type RespostaMensagem = {
  mensagem: Mensagem | null
  agora: string
}

const INTERVALO_MS = 2000
// De quanto em quanto tempo a TV confere se saiu deploy novo
const INTERVALO_VERSAO_MS = 60_000
const INTERVALO_ANUNCIOS_MS = 60_000
const INTERVALO_NOVA_TENTATIVA_MS = 5000
// Quanto tempo os botões de girar ficam na tela depois do último movimento
const DURACAO_CONTROLES_MS = 6000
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
  const [carregou, setCarregou] = useState(false)
  const [online, setOnline] = useState(true)
  const [graus, setGraus] = useState<Graus>(grausDoLink(giro))
  const [anuncios, setAnuncios] = useState<Anuncio[]>([])
  const [indiceAnuncio, setIndiceAnuncio] = useState(0)
  // Diferença entre o relógio do servidor e o da TV
  const [diferencaRelogio, setDiferencaRelogio] = useState(0)
  const [agora, setAgora] = useState(() => Date.now())

  const [controlesVisiveis, setControlesVisiveis] = useState(false)
  const botaoGirar = useRef<HTMLButtonElement>(null)

  // Mexeu o mouse ou apertou algo no controle remoto: mostra os botões por alguns segundos
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    function mostrar(evento: Event) {
      setControlesVisiveis(true)
      clearTimeout(timer)
      timer = setTimeout(() => {
        setControlesVisiveis(false)
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
      }, DURACAO_CONTROLES_MS)
      // Controle com setas: já deixa um botão selecionado, é só apertar OK
      if (evento instanceof KeyboardEvent && evento.key.startsWith('Arrow') && document.activeElement === document.body) {
        botaoGirar.current?.focus()
      }
    }

    const eventos = ['mousemove', 'pointerdown', 'keydown', 'wheel']
    eventos.forEach((nome) => window.addEventListener(nome, mostrar))
    return () => {
      clearTimeout(timer)
      eventos.forEach((nome) => window.removeEventListener(nome, mostrar))
    }
  }, [])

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

  // Busca a última mensagem a cada 2 s
  useEffect(() => {
    let ativo = true

    async function buscarMensagem() {
      try {
        const resposta = await fetch('/api/mensagem', { cache: 'no-store' })
        if (!resposta.ok) throw new Error('Falha na API')
        const dados: RespostaMensagem = await resposta.json()
        if (!ativo) return
        setOnline(true)
        setCarregou(true)
        // Só atualiza se mudou mais de 1 s (evita re-renderizar a tela a cada 2 s à toa)
        const diferenca = new Date(dados.agora).getTime() - Date.now()
        setDiferencaRelogio((anterior) => (Math.abs(anterior - diferenca) > 1000 ? diferenca : anterior))
        // Só troca o estado se chegou mensagem nova ou se o painel parou a atual (muda o horário)
        setAtual((anterior) =>
          anterior?.id === dados.mensagem?.id && anterior?.criadoEm === dados.mensagem?.criadoEm ? anterior : dados.mensagem,
        )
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

  // Atualiza sozinha quando sai deploy: guarda a versão de quando abriu e confere a cada 1 min.
  // Mudou? Recarrega a página pra pegar o código novo (a TV fica dias aberta sem ninguém dar F5)
  useEffect(() => {
    let versaoInicial: string | null = null

    async function conferirVersao() {
      try {
        const resposta = await fetch('/api/versao', { cache: 'no-store' })
        if (!resposta.ok) return // servidor reiniciando no meio do deploy: tenta de novo depois
        const { versao } = (await resposta.json()) as { versao?: string }
        if (!versao) return
        if (versaoInicial === null) versaoInicial = versao
        else if (versao !== versaoInicial) window.location.reload()
      } catch {
        // sem internet: tenta de novo no próximo minuto
      }
    }

    conferirVersao()
    const timer = setInterval(conferirVersao, INTERVALO_VERSAO_MS)
    return () => clearInterval(timer)
  }, [])

  // Confere a lista de anúncios a cada 1 min: se a busca falhar, tenta de novo,
  // e se a variável ANUNCIOS mudar no servidor a TV pega sem precisar de F5
  useEffect(() => {
    let ativo = true
    let timer: ReturnType<typeof setTimeout>

    async function buscarAnuncios() {
      let proxima = INTERVALO_NOVA_TENTATIVA_MS
      try {
        const resposta = await fetch('/api/anuncios', { cache: 'no-store' })
        const lista: unknown = resposta.ok ? await resposta.json() : null
        // Falha ou lista vazia: continua com os anúncios que já tem
        if (ativo && Array.isArray(lista) && lista.length > 0) {
          proxima = INTERVALO_ANUNCIOS_MS
          // Lista igual: não troca o estado, senão o vídeo reiniciaria
          setAnuncios((anterior) => (JSON.stringify(anterior) === JSON.stringify(lista) ? anterior : (lista as Anuncio[])))
        }
      } catch {
        // sem internet: tenta de novo
      }
      if (ativo) timer = setTimeout(buscarAnuncios, proxima)
    }

    buscarAnuncios()
    return () => {
      ativo = false
      clearTimeout(timer)
    }
  }, [])

  // Em vez de um relógio batendo todo segundo (re-renderiza a tela toda, pesa na TV),
  // agenda UM aviso pro momento exato em que as boas-vindas acabam
  useEffect(() => {
    setAgora(Date.now())
    if (!atual) return
    const restante = new Date(atual.criadoEm).getTime() + DURACAO_BOAS_VINDAS_MS - (Date.now() + diferencaRelogio)
    if (restante <= 0) return
    const timer = setTimeout(() => setAgora(Date.now()), restante + 100)
    return () => clearTimeout(timer)
  }, [atual, diferencaRelogio])

  const proximoAnuncio = useCallback(() => setIndiceAnuncio((i) => i + 1), [])

  // Boas-vindas só durante 3 min depois que a mensagem foi enviada no painel
  const emBoasVindas =
    atual !== null &&
    agora + diferencaRelogio - new Date(atual.criadoEm).getTime() < DURACAO_BOAS_VINDAS_MS
  const mostrarAnuncios = carregou && !emBoasVindas && anuncios.length > 0

  const vertical = graus === 90 || graus === 270
  // De pé: centraliza e gira trocando largura por altura (ver .stage-vertical no CSS)
  const transform = vertical
    ? `translate(-50%, -50%) rotate(${graus}deg)`
    : graus === 180
      ? 'rotate(180deg)'
      : undefined

  const classes = ['welcome-stage', 'tv', fonteTv.className, vertical && 'stage-vertical', mostrarAnuncios && 'stage-modo-anuncios', emBoasVindas && atual && textoLongo(atual.nome, atual.mensagem) && 'tv-texto-longo', !controlesVisiveis && 'tv-sem-cursor']
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <main className={classes} style={transform ? { transform } : undefined} aria-label="Tela de boas-vindas">
        <div className="stage-glow stage-glow-one" aria-hidden="true" />
        <div className="stage-glow stage-glow-two" aria-hidden="true" />
        <header className="stage-header">
          <div className="brand-lockup stage-brand">
            <img className="brand-logo" src="/logo%20reobote.svg" alt="Reobote" />
          </div>
          {!online && <span className="stage-eyebrow">RECONECTANDO...</span>}

        </header>

        {mostrarAnuncios ? (
          <AnunciosPlayer anuncios={anuncios} indice={indiceAnuncio} onProximo={proximoAnuncio} />
        ) : emBoasVindas && atual ? (
          // A key muda a cada mensagem nova, então a animação de entrada roda de novo
          <div className="stage-content" key={atual.id} aria-live="polite">
            <h1 className="stage-name" style={{ fontSize: `${tamanhoDoNome(atual.nome)}vmin` }}><TextoSemQuebra texto={atual.nome} /></h1>
            <div className="stage-divider"><span /></div>
            <p className="stage-message" style={{ fontSize: `${tamanhoDaMensagem(atual.mensagem)}vmin` }}>
              <TextoSemQuebra texto={atual.mensagem} />
            </p>
          </div>
        ) : (
          <div className="stage-content">
            <p className="stage-eyebrow"><span /> AGUARDANDO MENSAGEM</p>
            <p className="stage-message">Em instantes, uma recepção especial.</p>
          </div>
        )}
      </main>

      {/* Fora do <main>, que gira: os botões ficam sempre no mesmo canto da tela.
          Aparecem ao mexer o mouse ou o controle remoto */}
      <div className={controlesVisiveis ? 'rotate-controls rotate-controls-visivel' : 'rotate-controls'} role="group" aria-label="Girar tela">
        <button type="button" className="rotate-button" onClick={() => girar(-1)} aria-label="Girar para a esquerda" title="Girar para a esquerda">
          <RotateCcw aria-hidden="true" />
        </button>
        <button ref={botaoGirar} type="button" className="rotate-button" onClick={() => girar(1)} aria-label="Girar para a direita" title="Girar para a direita">
          <RotateCw aria-hidden="true" />
        </button>
      </div>
    </>
  )
}
