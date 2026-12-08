import { Montserrat } from 'next/font/google'

// Fonte da TV e da prévia do painel (o Next baixa no build e serve do próprio site)
export const fonteTv = Montserrat({ subsets: ['latin'], display: 'swap' })
