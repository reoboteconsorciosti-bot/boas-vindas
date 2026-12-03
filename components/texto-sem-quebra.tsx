// Mostra o texto quebrando linha só nos espaços, nunca no meio da palavra.
// Sem isso o navegador quebra no hífen: "Seja bem-" / "vindo à Reobote!"
export default function TextoSemQuebra({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\s+)/).map((parte, i) =>
        /^\s+$/.test(parte) ? parte : <span key={i} className="palavra">{parte}</span>,
      )}
    </>
  )
}
