// Quanto tempo as boas-vindas ficam na TV antes de voltar pros anúncios
export const DURACAO_BOAS_VINDAS_MS = 3 * 60 * 1000

// Nome o maior possível: palavra comprida diminui a letra pra não vazar da tela
export function tamanhoDoNome(nome: string) {
  const maiorPalavra = Math.max(...nome.split(/\s+/).map((palavra) => palavra.length))
  return Math.min(21, 135 / maiorPalavra)
}

// Mensagem comprida diminui a letra (medida em vmin)
export function tamanhoDaMensagem(mensagem: string) {
  return mensagem.length > 90 ? 5.2 : mensagem.length > 55 ? 6.2 : 7.4
}

// Texto grande: a logo e os espaços encolhem pra tudo caber, principalmente com a TV deitada
export function textoLongo(nome: string, mensagem: string) {
  return nome.length > 22 || mensagem.length > 70
}
