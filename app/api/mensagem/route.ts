import { NextResponse } from 'next/server'
import { DURACAO_BOAS_VINDAS_MS } from '@/lib/boas-vindas'
import { conferirPin } from '@/lib/conferir-pin'
import { prisma } from '@/lib/prisma'

// Nunca cachear: a TV precisa sempre da mensagem mais recente
export const dynamic = 'force-dynamic'

// POST /api/mensagem → o painel manda { nome, mensagem } e a gente salva no banco
export async function POST(request: Request) {
  const recusa = conferirPin(request)
  if (recusa) return recusa

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ erro: 'JSON inválido' }, { status: 400 })
  }

  const { nome, mensagem } = (body ?? {}) as { nome?: unknown; mensagem?: unknown }
  const nomeLimpo = typeof nome === 'string' ? nome.trim() : ''
  const mensagemLimpa = typeof mensagem === 'string' ? mensagem.trim() : ''

  if (!nomeLimpo || !mensagemLimpa) {
    return NextResponse.json({ erro: 'Nome e mensagem são obrigatórios' }, { status: 400 })
  }
  if (nomeLimpo.length > 80 || mensagemLimpa.length > 140) {
    return NextResponse.json({ erro: 'Texto grande demais' }, { status: 400 })
  }

  try {
    const salva = await prisma.mensagem.create({
      data: { nome: nomeLimpo, mensagem: mensagemLimpa },
    })
    return NextResponse.json(salva, { status: 201 })
  } catch (error) {
    console.error('Erro ao salvar mensagem:', error)
    return NextResponse.json({ erro: 'Não foi possível salvar a mensagem' }, { status: 500 })
  }
}

// GET /api/mensagem → devolve a última mensagem (é isso que a TV no /web-visor vai ler)
export async function GET() {
  try {
    const ultima = await prisma.mensagem.findFirst({ orderBy: { criadoEm: 'desc' } })
    // `agora` = relógio do servidor. A TV usa ele pra contar os 3 min de boas-vindas
    // sem depender do relógio da TV (que pode estar errado)
    return NextResponse.json({ mensagem: ultima, agora: new Date().toISOString() })
  } catch (error) {
    console.error('Erro ao buscar mensagem:', error)
    return NextResponse.json({ erro: 'Não foi possível buscar a mensagem' }, { status: 500 })
  }
}

// DELETE /api/mensagem → o painel para as boas-vindas e a TV volta pros anúncios.
// Não apaga nada: só recua o horário das mensagens ainda no ar, como se os 3 min já tivessem passado
export async function DELETE(request: Request) {
  const recusa = conferirPin(request)
  if (recusa) return recusa

  try {
    const vencida = new Date(Date.now() - DURACAO_BOAS_VINDAS_MS - 1000)
    await prisma.mensagem.updateMany({ where: { criadoEm: { gt: vencida } }, data: { criadoEm: vencida } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Erro ao parar boas-vindas:', error)
    return NextResponse.json({ erro: 'Não foi possível parar as boas-vindas' }, { status: 500 })
  }
}
