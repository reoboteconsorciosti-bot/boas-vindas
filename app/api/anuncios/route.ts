import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const VIDEOS = ['.mp4', '.webm', '.mov', '.m4v']
const IMAGENS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']

type Anuncio = { src: string; tipo: 'video' | 'imagem' | 'youtube'; corte?: number }

// Segundos cortados do fim de cada vídeo do YouTube (tira o "Comenta eu quero" do final).
// Dá pra mudar por link: https://youtube.com/shorts/ID?corte=5 (corte=0 = vídeo inteiro)
const CORTE_PADRAO_S = 3

function corteDoLink(url: URL): number {
  const valor = Number(url.searchParams.get('corte'))
  return url.searchParams.has('corte') && Number.isFinite(valor) && valor >= 0 ? valor : CORTE_PADRAO_S
}

// Pega o id de links do YouTube: watch?v=ID, youtu.be/ID, shorts/ID, embed/ID
function idDoYouTube(url: URL): string | null {
  const host = url.hostname.replace(/^(www\.|m\.)/, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1)
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null
  }
  return id && /^[\w-]{6,}$/.test(id) ? id : null
}

function tipoPeloNome(nome: string): Anuncio['tipo'] | null {
  const ext = path.extname(nome.split('?')[0]).toLowerCase()
  return VIDEOS.includes(ext) ? 'video' : IMAGENS.includes(ext) ? 'imagem' : null
}

// Usados quando a variável ANUNCIOS não está cadastrada no servidor: a TV nunca fica sem anúncio
const ANUNCIOS_PADRAO = [
  'https://youtube.com/shorts/6u50p5rP7W4',
  'https://youtube.com/shorts/A5Pl25mxbDg',
].join(',')

// 1) Links externos na variável ANUNCIOS (separados por vírgula ou quebra de linha), na ordem escrita.
//    Ex.: ANUNCIOS=https://youtube.com/shorts/ID,https://.../video.mp4,https://.../banner.jpg
//    Sem a variável, usa ANUNCIOS_PADRAO.
function anunciosDaVariavel(): Anuncio[] {
  const valor = process.env.ANUNCIOS?.trim() || ANUNCIOS_PADRAO
  return valor
    .split(/[,\n]/)
    .map((url) => url.trim())
    .filter((url) => /^https?:\/\//i.test(url))
    .flatMap((texto): Anuncio[] => {
      let url: URL
      try {
        url = new URL(texto)
      } catch {
        return [] // link mal escrito: ignora
      }
      const youtube = idDoYouTube(url)
      if (youtube) return [{ src: youtube, tipo: 'youtube', corte: corteDoLink(url) }]
      return [{ src: texto, tipo: tipoPeloNome(url.pathname) ?? 'video' }]
    })
}

// 2) Se ANUNCIOS estiver vazia, usa os arquivos de public/anuncios (ordem alfabética)
async function anunciosDaPasta(): Promise<Anuncio[]> {
  const pasta = path.join(process.cwd(), 'public', 'anuncios')
  const arquivos = (await readdir(pasta)).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return arquivos.flatMap((nome) => {
    const tipo = tipoPeloNome(nome)
    return tipo ? [{ src: `/anuncios/${encodeURIComponent(nome)}`, tipo }] : []
  })
}

// GET /api/anuncios → lista dos anúncios que a TV passa em loop
export async function GET() {
  try {
    const externos = anunciosDaVariavel()
    return NextResponse.json(externos.length > 0 ? externos : await anunciosDaPasta())
  } catch (error) {
    console.error('Erro ao listar anúncios:', error)
    return NextResponse.json([])
  }
}
