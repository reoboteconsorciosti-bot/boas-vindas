import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Se não achar o BUILD_ID (modo dev), usa a hora que o servidor subiu
const SUBIU_EM = new Date().toISOString()

// GET /api/versao → identificador do build que está no ar.
// Cada deploy gera um novo, e a TV recarrega sozinha quando ele muda.
export async function GET() {
  let versao = SUBIU_EM
  try {
    versao = (await readFile(path.join(process.cwd(), '.next', 'BUILD_ID'), 'utf8')).trim() || SUBIU_EM
  } catch {
    // sem BUILD_ID: fica com a hora de subida
  }
  return NextResponse.json({ versao }, { headers: { 'Cache-Control': 'no-store' } })
}
