// Tipos mínimos da IFrame API do YouTube (só o que a gente usa) + carregador do script

export type YTPlayer = {
  mute: () => void
  playVideo: () => void
  pauseVideo: () => void
  seekTo: (segundos: number, permitirBuscar: boolean) => void
  loadVideoById: (videoId: string) => void
  getCurrentTime: () => number
  getDuration: () => number
  getIframe: () => HTMLIFrameElement
  unloadModule?: (modulo: string) => void
  setOption?: (modulo: string, opcao: string, valor: unknown) => void
  destroy: () => void
}

export type YTNamespace = {
  Player: new (
    elemento: HTMLElement,
    opcoes: {
      videoId: string
      playerVars?: Record<string, number | string>
      events?: {
        onReady?: (e: { target: YTPlayer }) => void
        onStateChange?: (e: { data: number; target: YTPlayer }) => void
        onError?: () => void
      }
    },
  ) => YTPlayer
}

// Códigos de estado do player do YouTube
export const YT_ESTADO = { TERMINOU: 0, TOCANDO: 1, PAUSADO: 2, CARREGANDO: 3, PRONTO: 5 } as const

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

// Sem som (navegador só deixa tocar sozinho assim), sem controles, sem legenda, sem anotações
export const YT_PARAMETROS = {
  autoplay: 0,
  mute: 1,
  controls: 0,
  rel: 0,
  playsinline: 1,
  iv_load_policy: 3,
  cc_load_policy: 0,
  disablekb: 1,
  fs: 0,
} as const

// Desliga a legenda (algumas vêm ligadas pelo dono do vídeo ou geradas automaticamente)
export function desligarLegenda(player: YTPlayer) {
  try {
    player.unloadModule?.('captions')
    player.unloadModule?.('cc')
    player.setOption?.('captions', 'track', {})
  } catch {
    // versão do player sem esse recurso: segue o jogo
  }
}

let carregandoApi: Promise<YTNamespace> | null = null

// Carrega o script do YouTube uma vez só
export function carregarApiYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (carregandoApi) return carregandoApi

  carregandoApi = new Promise((resolve, reject) => {
    const anterior = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      anterior?.()
      if (window.YT) resolve(window.YT)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      carregandoApi = null
      reject(new Error('Não carregou a API do YouTube'))
    }
    document.head.appendChild(script)
  })
  return carregandoApi
}
