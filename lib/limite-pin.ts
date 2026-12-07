// Freio contra adivinhação do PIN. Fica na memória: zera quando o servidor reinicia.
const JANELA_MS = 15 * 60 * 1000
const MAX_ERROS_POR_IP = 5
// Teto somando todo mundo, pra quem troca de IP (ou inventa o cabeçalho) não passar batido
const MAX_ERROS_TOTAL = 50

type Contagem = { erros: number; expiraEm: number }

const porIp = new Map<string, Contagem>()
let total: Contagem = { erros: 0, expiraEm: 0 }

// O último item do x-forwarded-for é o que o proxy do servidor escreveu; os anteriores vêm do cliente
export function ipDoPedido(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'desconhecido'
}

// Segundos que ainda falta esperar (0 = pode tentar)
export function esperaEmSegundos(ip: string, agora = Date.now()): number {
  const doIp = porIp.get(ip)
  let ate = 0
  if (doIp && doIp.erros >= MAX_ERROS_POR_IP) ate = doIp.expiraEm
  if (total.erros >= MAX_ERROS_TOTAL) ate = Math.max(ate, total.expiraEm)
  return Math.max(0, Math.ceil((ate - agora) / 1000))
}

export function registrarErro(ip: string, agora = Date.now()) {
  // Joga fora o que já venceu, pra memória não crescer sem fim
  for (const [chave, contagem] of porIp) if (contagem.expiraEm <= agora) porIp.delete(chave)
  if (total.expiraEm <= agora) total = { erros: 0, expiraEm: agora + JANELA_MS }
  total.erros++

  const doIp = porIp.get(ip) ?? { erros: 0, expiraEm: agora + JANELA_MS }
  doIp.erros++
  porIp.set(ip, doIp)
}

export function limparErros(ip: string) {
  porIp.delete(ip)
}
