import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const VIDEOS = ['.mp4', '.webm', '.mov', '.m4v']
const IMAGENS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']

// GET /api/anuncios → lista o que estiver em public/anuncios, em ordem alfabética.
// Pra trocar os anúncios é só trocar os arquivos da pasta (e fazer deploy).
export async function GET() {
  try {
    const pasta = path.join(process.cwd(), 'public', 'anuncios')
    const arquivos = (await readdir(pasta)).sort((a, b) => a.localeCompare(b, 'pt-BR'))

    const anuncios = arquivos.flatMap((nome) => {
      const ext = path.extname(nome).toLowerCase()
      const tipo = VIDEOS.includes(ext) ? 'video' : IMAGENS.includes(ext) ? 'imagem' : null
      return tipo ? [{ src: `/anuncios/${encodeURIComponent(nome)}`, tipo }] : []
    })

    return NextResponse.json(anuncios)
  } catch (error) {
    console.error('Erro ao listar anúncios:', error)
    return NextResponse.json([])
  }
}
