import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { CONFIG, isConfigured } from './config'


async function apiRequest(path = '', options = {}) {
  const response = await fetch(`${CONFIG.apiUrl}${path}`, {
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  })

  const text = await response.text()
  const trimmed = text.trim()
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
    throw new Error('O servidor devolveu uma página HTML em vez de JSON. Verifique a implantação do Google Apps Script.')
  }

  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`Resposta inválida do servidor (HTTP ${response.status}).`)
  }

  if (!response.ok || data.ok === false) {
    throw new Error(data.message || `O servidor respondeu HTTP ${response.status}.`)
  }
  return data
}

const Icon = ({ name, size = 22, stroke = 2 }) => {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  const paths = {
    camera: <><path d="M14.5 5 16 7h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3l1.5-2Z"/><circle cx="12" cy="13" r="3.5"/></>,
    upload: <><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M5 20h14"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
    monitor: <><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 18v3"/></>,
    refresh: <><path d="M20 11a8 8 0 0 0-14.8-4L3 10"/><path d="M3 5v5h5"/><path d="M4 13a8 8 0 0 0 14.8 4L21 14"/><path d="M21 19v-5h-5"/></>,
    heart: <path d="M20.8 8.7c0 5.5-8.8 10.3-8.8 10.3S3.2 14.2 3.2 8.7A5 5 0 0 1 12 6.5a5 5 0 0 1 8.8 2.2Z"/>,
    x: <><path d="m6 6 12 12"/><path d="M18 6 6 18"/></>,
    warning: <><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v4"/><path d="M12 16h.01"/></>,
  }
  return <svg {...common}>{paths[name]}</svg>
}

function GuestPage() {
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const [caption, setCaption] = useState('')
  const inputRef = useRef(null)

  const previews = useMemo(() => selected.map((file) => ({ file, url: URL.createObjectURL(file) })), [selected])

  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  const chooseFiles = (files) => {
    const incoming = Array.from(files || [])
    const onlyImages = incoming.filter((file) => file.type.startsWith('image/'))
    const max = CONFIG.maxPhotosPerBatch
    const limited = onlyImages.slice(0, max)
    setSelected(limited)
    setStatus(null)
  }

  const remove = (index) => setSelected((files) => files.filter((_, i) => i !== index))

  const compress = (file) => new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const maxSide = 2200
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Não foi possível preparar a imagem.')), 'image/jpeg', 0.84)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler uma das imagens.')) }
    img.src = url
  })

  const upload = async () => {
    if (!isConfigured()) {
      setStatus({ type: 'error', text: 'O site ainda não está conectado ao Google Drive. Configure o arquivo src/config.js.' })
      return
    }
    if (!selected.length) {
      inputRef.current?.click()
      return
    }
    setBusy(true)
    setStatus(null)
    try {
      for (let i = 0; i < selected.length; i++) {
        const file = selected[i]
        const blob = await compress(file)
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => reject(new Error('Falha ao ler a foto.'))
          reader.readAsDataURL(blob)
        })
        const payload = {
          action: 'upload',
          fileName: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
          mimeType: 'image/jpeg',
          base64: String(dataUrl).split(',')[1],
          caption: caption.trim(),
        }
        await apiRequest('', {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(payload),
        })
      }
      setSelected([])
      setCaption('')
      setStatus({ type: 'success', text: 'Foto enviada! Ela vai aparecer no telão em instantes. 💙' })
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'Não foi possível enviar a foto.' })
    } finally {
      setBusy(false)
    }
  }

  return <main className="page guest-page">
    <div className="shell narrow">
      <div className="brand-row">
        <div className="logo"><Icon name="heart" size={22}/></div>
        <div><div className="eyebrow">MOMENTOS</div><h1>{CONFIG.coupleName}</h1></div>
      </div>

      <section className="hero-card">
        <span className="pill"><Icon name="camera" size={16}/> compartilhe sua foto</span>
        <h2>O casamento também é feito dos seus olhos.</h2>
        <p>Tire uma foto, selecione aqui e mande para o nosso álbum. Ela aparecerá no telão para todo mundo viver o momento junto.</p>
      </section>

      <section className="upload-card">
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => chooseFiles(e.target.files)}/>
        <button className="dropzone" onClick={() => inputRef.current?.click()} type="button">
          <span className="drop-icon"><Icon name="upload" size={28}/></span>
          <strong>Escolher fotos</strong>
          <span>Até {CONFIG.maxPhotosPerBatch} por vez</span>
        </button>

        {previews.length > 0 && <div className="preview-grid">
          {previews.map((p, index) => <div className="preview" key={p.url}>
            <img src={p.url} alt={`Foto ${index + 1}`}/>
            <button className="remove" onClick={() => remove(index)} type="button" aria-label="Remover foto"><Icon name="x" size={16}/></button>
          </div>)}
        </div>}

        <label className="field">
          <span>Mensagem (opcional)</span>
          <input value={caption} onChange={(e) => setCaption(e.target.value.slice(0, 120))} maxLength={120} placeholder="Ex.: que momento lindo!" />
        </label>

        <button className="primary-btn" disabled={busy} onClick={upload} type="button">
          {busy ? 'Enviando…' : <><Icon name="camera" size={19}/> Enviar para o telão</>}
        </button>

        {status && <div className={`status ${status.type}`}>
          <Icon name={status.type === 'success' ? 'check' : 'warning'} size={18}/>{status.text}
        </div>}
      </section>

      <div className="guest-footer"><span>Feito para guardar cada detalhe.</span><span>♡</span></div>
    </div>
  </main>
}

function ScreenPage() {
  const [photos, setPhotos] = useState([])
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(false)

  const load = async () => {
    if (!isConfigured()) { setError('Configure a URL do Google Apps Script em src/config.js.'); setLoading(false); return }
    try {
      const data = await apiRequest(`?action=list&_=${Date.now()}`)
      const listed = Array.isArray(data.photos) ? data.photos : []
      const hydrated = await Promise.all(listed.map(async (photo) => {
        const imgData = await apiRequest(`?action=image&id=${encodeURIComponent(photo.id)}&_=${Date.now()}`)
        if (!imgData.base64) throw new Error('O servidor não retornou os dados da imagem.')
        return { ...photo, url: `data:${imgData.mimeType || 'image/jpeg'};base64,${imgData.base64}` }
      }))
      setPhotos(hydrated)
      setError('')
    } catch (e) { setError(e.message || 'Erro ao carregar as fotos.') }
    finally { setLoading(false) }
  }

  useEffect(() => { load(); const id = setInterval(load, CONFIG.refreshSeconds * 1000); return () => clearInterval(id) }, [])
  useEffect(() => { if (!photos.length || paused) return; const id = setInterval(() => setIndex((i) => (i + 1) % photos.length), CONFIG.slideshowSeconds * 1000); return () => clearInterval(id) }, [photos, paused])
  useEffect(() => { if (index >= photos.length) setIndex(0) }, [photos.length, index])

  const current = photos[index]

  return <main className="screen-page" onDoubleClick={() => setPaused((p) => !p)}>
    <div className="screen-glow"/>
    {loading && !photos.length && <div className="screen-message"><Icon name="heart" size={34}/><h2>Preparando nossos momentos…</h2><p>As fotos enviadas pelos convidados aparecerão aqui.</p></div>}
    {!loading && !photos.length && !error && <div className="screen-message"><Icon name="camera" size={34}/><h2>O telão está pronto.</h2><p>Ainda não chegou nenhuma foto. A primeira está a caminho. 💙</p></div>}
    {error && <div className="screen-message error"><Icon name="warning" size={34}/><h2>Ops.</h2><p>{error}</p><button className="secondary-btn" onClick={load}><Icon name="refresh" size={17}/> Tentar novamente</button></div>}
    {current && <div className="slideshow">
      <img key={current.id || current.url} src={current.url} alt={current.caption || 'Momento do casamento'} />
      <div className="screen-caption">
        <div className="screen-brand"><span className="screen-heart"><Icon name="heart" size={18}/></span>{CONFIG.coupleName}</div>
        {current.caption && <div className="caption">“{current.caption}”</div>}
      </div>
    </div>}
    <div className="screen-controls">
      <button onClick={() => setPaused((p) => !p)} title="Pausar ou continuar">{paused ? '▶' : 'Ⅱ'}</button>
      <span>{photos.length ? `${index + 1} / ${photos.length}` : '♡'}</span>
    </div>
  </main>
}

function App() {
  const screen = new URLSearchParams(location.search).get('telao') === '1'
  useEffect(() => { document.documentElement.style.setProperty('--accent', CONFIG.accent) }, [])
  return screen ? <ScreenPage/> : <GuestPage/>
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>)
