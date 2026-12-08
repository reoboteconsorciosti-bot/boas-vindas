import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { esperaEmSegundos, ipDoPedido, limparErros, registrarErro } from '@/lib/limite-pin'

// Compara o PIN sem vazar informação pelo tempo de resposta
function pinValido(recebido: string | null) {
  const esperado = process.env.PAINEL_PIN
  if (!esperado || !recebido) return false
  const a = createHash('sha256').update(recebido).digest()
  const b = createHash('sha256').update(esperado).digest()
  return timingSafeEqual(a, b)
}

// Devolve a resposta de erro se o pedido não puder passar, ou null se o PIN confere
export function conferirPin(request: Request) {
  if (!process.env.PAINEL_PIN) {
    console.error('PAINEL_PIN não configurado no .env')
    return NextResponse.json({ erro: 'Servidor sem PIN configurado' }, { status: 500 })
  }
  const ip = ipDoPedido(request)
  const espera = esperaEmSegundos(ip)
  if (espera > 0) {
    return NextResponse.json(
      { erro: `Muitas tentativas. Espere ${Math.ceil(espera / 60)} min e tente de novo` },
      { status: 429, headers: { 'Retry-After': String(espera) } },
    )
  }
  if (!pinValido(request.headers.get('x-painel-pin'))) {
    registrarErro(ip)
    return NextResponse.json({ erro: 'PIN incorreto' }, { status: 401 })
  }
  limparErros(ip)
  return null
}
