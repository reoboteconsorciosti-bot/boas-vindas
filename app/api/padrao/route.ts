import { NextResponse } from 'next/server'
import { conferirPin } from '@/lib/conferir-pin'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const CHAVE = 'mensagem-padrao'

// GET /api/padrao → mensagem que o painel já traz preenchida ('' se ninguém salvou)
export async function GET() {
  try {
    const salvo = await prisma.configuracao.findUnique({ where: { chave: CHAVE } })
    return NextResponse.json({ mensagem: salvo?.valor ?? '' })
  } catch (error) {
    console.error('Erro ao buscar a mensagem padrão:', error)
    return NextResponse.json({ erro: 'Não foi possível buscar a mensagem padrão' }, { status: 500 })
  }
}

// PUT /api/padrao → { mensagem } passa a ser a padrão
export async function PUT(request: Request) {
  const recusa = conferirPin(request)
  if (recusa) return recusa

  const body = (await request.json().catch(() => null)) as { mensagem?: unknown } | null
  const mensagem = typeof body?.mensagem === 'string' ? body.mensagem.trim() : ''
  if (!mensagem || mensagem.length > 140) {
    return NextResponse.json({ erro: 'Escreva uma mensagem de até 140 letras' }, { status: 400 })
  }

  try {
    await prisma.configuracao.upsert({
      where: { chave: CHAVE },
      create: { chave: CHAVE, valor: mensagem },
      update: { valor: mensagem },
    })
    return NextResponse.json({ mensagem })
  } catch (error) {
    console.error('Erro ao salvar a mensagem padrão:', error)
    return NextResponse.json({ erro: 'Não foi possível salvar a mensagem padrão' }, { status: 500 })
  }
}
