'use client'

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  KeyRound,
  MessageSquareText,
  Save,
  Square,
  UserRound,
} from 'lucide-react'
import TextoSemQuebra from '@/components/texto-sem-quebra'
import { DURACAO_BOAS_VINDAS_MS, tamanhoDaMensagem, tamanhoDoNome, textoLongo } from '@/lib/boas-vindas'
import { fonteTv } from '@/lib/fonte-tv'

type NaTv = {
  name: string
  // Quando sai da TV, no relógio deste aparelho
  until: number
}

type WelcomeEditorProps = {
  message: string
  name: string
  pin: string
  sending: boolean
  error: string | null
  notice: string | null
  stopping: boolean
  onStop: () => void
  onTv: NaTv | null
  secondsLeft: number
  nameRef: React.RefObject<HTMLInputElement | null>
  defaultMessage: string
  saving: boolean
  onSaveDefault: () => void
  onMessageChange: (value: string) => void
  onNameChange: (value: string) => void
  onPinChange: (value: string) => void
  onPresent: (event: FormEvent<HTMLFormElement>) => void
}

function WelcomeEditor({
  message,
  name,
  pin,
  sending,
  error,
  notice,
  stopping,
  onStop,
  onTv,
  secondsLeft,
  nameRef,
  defaultMessage,
  saving,
  onSaveDefault,
  onMessageChange,
  onNameChange,
  onPinChange,
  onPresent,
}: WelcomeEditorProps) {
  // Enter envia (Shift+Enter pula linha)
  function enviarComEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <section className="surface-card editor-card" aria-labelledby="editor-title">
      <div className="card-heading">
        <div className="card-heading-icon">
          <MessageSquareText aria-hidden="true" />
        </div>
        <div>
          <p className="card-kicker">PERSONALIZE</p>
          <h2 id="editor-title">Prepare sua mensagem</h2>
        </div>
      </div>

      {onTv && (
        <div className="on-air" role="status">
          <p>
            <strong>Na TV agora: {onTv.name}</strong>
            <span>
              Sai em {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </p>
          <button className="stop-action" type="button" onClick={onStop} disabled={stopping || !pin}>
            <Square aria-hidden="true" />
            <span>{stopping ? 'Parando...' : pin ? 'Parar' : 'Digite o PIN'}</span>
          </button>
        </div>
      )}

      <form className="welcome-form" onSubmit={onPresent}>
        <label className="form-field" htmlFor="welcome-name">
          <span className="field-label">Nome de quem chega</span>
          <span className="field-control">
            <UserRound aria-hidden="true" />
            <input
              id="welcome-name"
              ref={nameRef}
              autoFocus
              enterKeyHint="send"
              name="name"
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Ex.: João Silva"
              maxLength={80}
              autoComplete="off"
              autoCapitalize="words"
              required
            />
          </span>
        </label>

        <label className="form-field" htmlFor="welcome-message">
          <span className="field-label">Mensagem de boas-vindas</span>
          <span className="field-control field-control-textarea">
            <MessageSquareText aria-hidden="true" />
            <textarea
              id="welcome-message"
              name="message"
              value={message}
              onChange={(event) => onMessageChange(event.target.value)}
              placeholder={defaultMessage || 'Escreva a mensagem'}
              required={!defaultMessage}
              maxLength={140}
              rows={2}
              onKeyDown={enviarComEnter}
              aria-describedby="message-hint"
            />
          </span>
          <span className="field-meta" id="message-hint">
            <span>{defaultMessage ? 'Se apagar tudo, vai a mensagem padrão.' : 'Ainda não há mensagem padrão.'}</span>
            <span>{message.length}/140</span>
          </span>
        </label>

        <button
          className="default-action"
          type="button"
          onClick={onSaveDefault}
          disabled={saving || !pin || !message.trim() || message.trim() === defaultMessage}
        >
          <Save aria-hidden="true" />
          <span>
            {saving
              ? 'Salvando...'
              : message.trim() && message.trim() === defaultMessage
                ? 'Esta é a mensagem padrão'
                : pin
                  ? 'Salvar como mensagem padrão'
                  : 'Salvar como padrão (digite o PIN)'}
          </span>
        </button>

        <label className="form-field" htmlFor="welcome-pin">
          <span className="field-label">PIN do painel</span>
          <span className="field-control">
            <KeyRound aria-hidden="true" />
            <input
              id="welcome-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(event) => onPinChange(event.target.value)}
              placeholder="••••"
              maxLength={32}
              autoComplete="current-password"
              required
            />
          </span>
        </label>

        <button className="primary-action" type="submit" disabled={sending || !name.trim() || !pin || !(message.trim() || defaultMessage)}>
          <span>{sending ? 'Enviando...' : 'Exibir mensagem'}</span>
          <span className="action-icon"><ArrowUpRight aria-hidden="true" /></span>
        </button>
        {error ? (
          <p className="form-footnote" role="alert" style={{ color: '#f87171' }}>{error}</p>
        ) : (
          <p className="form-footnote">
            <Check aria-hidden="true" /> {notice ?? 'A mensagem é enviada para a tela da recepção.'}
          </p>
        )}
      </form>
    </section>
  )
}

type WelcomePreviewProps = {
  message: string
  name: string
}

function WelcomePreview({ message, name }: WelcomePreviewProps) {
  const nome = name.trim() || 'Nome de quem chega'
  const mensagem = message.trim() || 'Sua mensagem de boas-vindas'

  return (
    <section className="preview-column" aria-labelledby="preview-title">
      <div className="preview-heading">
        <div>
          <p className="card-kicker">AO VIVO</p>
          <h2 id="preview-title">Como vai aparecer na TV</h2>
        </div>
      </div>

      <div className={`tv-previa ${fonteTv.className}${textoLongo(nome, mensagem) ? ' tv-previa-longo' : ''}`} aria-live="polite">
        <img src="/logo%20reobote.svg" alt="" />
        <p className="tv-previa-nome" style={{ fontSize: `${tamanhoDoNome(nome)}cqmin` }}>
          <TextoSemQuebra texto={nome} />
        </p>
        <span className="tv-previa-linha" />
        <p className="tv-previa-mensagem" style={{ fontSize: `${tamanhoDaMensagem(mensagem)}cqmin` }}>
          <TextoSemQuebra texto={mensagem} />
        </p>
      </div>
      <p className="preview-caption"><CircleHelp aria-hidden="true" /> Fica 3 minutos na TV e depois voltam os anúncios.</p>
    </section>
  )
}

const CHAVE_PIN = 'reobote-painel-pin'

export default function WelcomeMessageApp() {
  const [mensagem, setMensagem] = useState('')
  const [padrao, setPadrao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [nome, setNome] = useState('')
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [naTv, setNaTv] = useState<NaTv | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const campoNome = useRef<HTMLInputElement>(null)
  const segundos = naTv ? Math.max(0, Math.ceil((naTv.until - agora) / 1000)) : 0

  // Lembra o PIN enquanto a aba estiver aberta
  useEffect(() => {
    try {
      setPin(window.sessionStorage.getItem(CHAVE_PIN) ?? '')
    } catch {
      // sem armazenamento: digita de novo
    }
  }, [])

  function guardarPin(valor: string) {
    try {
      window.sessionStorage.setItem(CHAVE_PIN, valor)
    } catch {
      // sem armazenamento: segue normal
    }
  }

  // O que está na TV (inclusive o que foi enviado de outro aparelho)
  async function conferirTv() {
    try {
      const resposta = await fetch('/api/mensagem', { cache: 'no-store' })
      if (!resposta.ok) return
      const { mensagem: ultima, agora: noServidor } = await resposta.json()
      const resta = ultima ? new Date(ultima.criadoEm).getTime() + DURACAO_BOAS_VINDAS_MS - new Date(noServidor).getTime() : 0
      setAgora(Date.now())
      setNaTv(resta > 0 ? { name: ultima.nome, until: Date.now() + resta } : null)
    } catch {
      // sem internet: mantém o que está na tela
    }
  }

  useEffect(() => {
    conferirTv()
    const consulta = setInterval(conferirTv, 5000)
    const relogio = setInterval(() => setAgora(Date.now()), 1000)
    return () => {
      clearInterval(consulta)
      clearInterval(relogio)
    }
  }, [])
  const [parando, setParando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  // Traz a mensagem padrão salva (sem apagar o que já tiver sido digitado)
  useEffect(() => {
    fetch('/api/padrao', { cache: 'no-store' })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((dados) => {
        if (!dados?.mensagem) return
        setPadrao(dados.mensagem)
        setMensagem((atual) => atual || dados.mensagem)
      })
      .catch(() => {})
  }, [])

  async function salvarPadrao() {
    const nova = mensagem.trim()
    if (!nova || !pin || salvando) return
    setSalvando(true)
    setErro(null)
    setAviso(null)

    try {
      const resposta = await fetch('/api/padrao', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-painel-pin': pin },
        body: JSON.stringify({ mensagem: nova }),
      })
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null)
        throw new Error(dados?.erro ?? 'Não foi possível salvar a mensagem padrão')
      }
      guardarPin(pin)
      setPadrao(nova)
      setAviso('Mensagem padrão salva.')
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar a mensagem padrão')
    } finally {
      setSalvando(false)
    }
  }

  async function pararBoasVindas() {
    if (!pin || parando) return
    setParando(true)
    setErro(null)
    setAviso(null)

    try {
      const resposta = await fetch('/api/mensagem', { method: 'DELETE', headers: { 'x-painel-pin': pin } })
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null)
        throw new Error(dados?.erro ?? 'Não foi possível parar as boas-vindas')
      }
      guardarPin(pin)
      setNaTv(null)
      setAviso('Boas-vindas paradas. A TV volta aos anúncios.')
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível parar as boas-vindas')
    } finally {
      setParando(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Campo vazio → usa a mensagem padrão salva
    const mensagemLimpa = mensagem.trim() || padrao
    const nomeLimpo = nome.trim()

    if (!mensagemLimpa || !nomeLimpo || !pin || enviando) return

    setEnviando(true)
    setErro(null)
    setAviso(null)

    try {
      const resposta = await fetch('/api/mensagem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-painel-pin': pin },
        body: JSON.stringify({ nome: nomeLimpo, mensagem: mensagemLimpa }),
      })

      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null)
        throw new Error(dados?.erro ?? 'Falha ao enviar a mensagem')
      }

      // Pronto pro próximo visitante
      guardarPin(pin)
      setNaTv({ name: nomeLimpo, until: Date.now() + DURACAO_BOAS_VINDAS_MS })
      setAgora(Date.now())
      setNome('')
      setMensagem(padrao || mensagemLimpa)
      setAviso(`Enviado! ${nomeLimpo} já está aparecendo na TV.`)
      campoNome.current?.focus()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Falha ao enviar a mensagem')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="welcome-dashboard" id="inicio">
      <div className="dashboard-ambient dashboard-ambient-top" aria-hidden="true" />
      <div className="dashboard-ambient dashboard-ambient-bottom" aria-hidden="true" />
      <div className="dashboard-container">
        <header className="dashboard-header">
          <a className="brand-lockup" href="#inicio" aria-label="Reobote, início">
            <img className="brand-logo" src="/logo%20reobote.svg" alt="Reobote" />
          </a>        </header>

        <h1 className="sr-only">Painel de boas-vindas</h1>

        <div className="workspace-grid">
          <WelcomeEditor
            message={mensagem}
            defaultMessage={padrao}
            saving={salvando}
            onSaveDefault={salvarPadrao}
            name={nome}
            pin={pin}
            sending={enviando}
            error={erro}
            notice={aviso}
            stopping={parando}
            onStop={pararBoasVindas}
            onTv={segundos > 0 ? naTv : null}
            secondsLeft={segundos}
            nameRef={campoNome}
            onMessageChange={setMensagem}
            onNameChange={setNome}
            onPinChange={setPin}
            onPresent={handleSubmit}
          />
          <WelcomePreview message={mensagem} name={nome} />
        </div>
      </div>
    </main>
  )
}
