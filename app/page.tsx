import type { Metadata } from 'next'
import WebVisor, { type Giro } from '@/components/web-visor'

export const metadata: Metadata = {
  title: 'Reobote — Boas-vindas',
}

type Props = {
  searchParams: Promise<{ girar?: string | string[] }>
}

// "/" é a TV. Com a TV de pé, abre com ?girar=direita ou ?girar=esquerda
export default async function Page({ searchParams }: Props) {
  const { girar } = await searchParams
  const valor = Array.isArray(girar) ? girar[0] : girar
  const giro: Giro = valor === 'direita' || valor === 'esquerda' ? valor : null

  return <WebVisor giro={giro} />
}
