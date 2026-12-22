import { useState, useEffect, useRef } from 'react'
import { supabase, BUCKET } from './lib/supabase'

/* ───────── Constantes de dominio ───────── */
export const TIPOS = ['ejecucion', 'material', 'maquinaria']
export const TIPO_LABEL = { ejecucion: 'Ejecución', material: 'Material', maquinaria: 'Maquinaria' }
export const TIPO_COLOR = {
  ejecucion: { fg: '#1a6b3a', bg: '#e5f4ec' },
  material: { fg: '#1a4d7a', bg: '#e5eef7' },
  maquinaria: { fg: '#9a5b00', bg: '#fef0d9' },
}
export const EMPRESA_TIPOS = [
  ['constructora', 'Constructora'], ['subcontrata', 'Subcontrata'], ['proveedor', 'Proveedor de material'],
  ['maquinaria', 'Alquiler de maquinaria'], ['ingenieria', 'Ingeniería / Consultora'],
]
export const TIPOS_MAQUINA = ['Excavadora', 'Miniexcavadora', 'Retroexcavadora', 'Pala cargadora', 'Camión', 'Dumper', 'Grúa', 'Plataforma elevadora', 'Compactador', 'Perforadora', 'Bomba de hormigón', 'Generador', 'Otra']
export const ZONAS = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao', 'Zaragoza', 'Málaga', 'Galicia', 'Canarias', 'Toda España']

/* ───────── Utilidades ───────── */
export const fmt = n => (n === null || n === undefined || n === '' || isNaN(n)) ? '—'
  : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(n)
export const fmtN = n => new Intl.NumberFormat('es-ES').format(n)
export const daysLeft = d => d ? Math.ceil((new Date(d + 'T23:59:59') - new Date()) / 86400000) : null
export const timeAgo = d => {
  const m = Math.floor((Date.now() - new Date(d)) / 60000)
  if (m < 1) return 'ahora'
  if (m < 60) return `hace ${m} min`
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`
  const dd = Math.floor(m / 1440)
  return dd === 1 ? 'ayer' : `hace ${dd} d`
}
export const rid = (p = '') => p + Math.random().toString(36).slice(2, 10)
export const slugify = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
export const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'
export const num = v => (v === '' || v === null || v === undefined) ? null : Number(String(v).replace(',', '.'))
export const goto = h => { window.location.hash = h }
export const ofertaExpirada = o => o.validez_tipo === 'fecha' && o.validez_fecha && new Date(o.validez_fecha + 'T23:59:59') < new Date()
export const estadoEfectivo = o => (o.estado === 'pendiente' && ofertaExpirada(o)) ? 'expirada' : o.estado
export const errMsg = e => {
  const m = e?.message || String(e || '')
  if (/duplicate key/i.test(m)) return 'Ya existe un registro igual.'
  if (/row-level security|permission denied/i.test(m)) return 'No tienes permiso para esta acción.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Inténtalo de nuevo.'
  return m
}

/* Abre un archivo privado con una URL firmada de 60 s (nunca se guarda una URL larga). */
export async function openFile(path) {
  const w = window.open('', '_blank')
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60)
  if (error || !data?.signedUrl) { w?.close(); alert('No se puede abrir el archivo: ' + (error?.message || 'sin permiso')); return }
  if (w) w.location.href = data.signedUrl; else window.location.href = data.signedUrl
}

/* ───────── Estilos globales ───────── */
export function GlobalStyle() {
  return <style>{`
:root{--ink:#14130d;--ink2:#3d3b31;--mut:#78756a;--line:#e4e1d8;--line2:#d2cec2;--bg:#f6f5f1;--card:#fff;--acc:#e85d04;--acc-d:#c24d02;--acc-l:#fff1e8;--red:#b3261e;--red-l:#fdecea;--grn:#1a6b3a;--grn-l:#e5f4ec;--r:12px}
*{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);font-family:'Barlow',system-ui,sans-serif;font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
h1,h2,h3,h4{font-family:'Syne',sans-serif;letter-spacing:-.02em;line-height:1.15}
button,input,select,textarea{font-family:inherit;font-size:inherit;color:inherit}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--line2);background:#fff;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s,transform .05s;white-space:nowrap}
.btn:hover:not(:disabled){background:#f1efe8;border-color:#bdb8aa}
.btn:active:not(:disabled){transform:translateY(1px)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-p{background:var(--ink);color:#fff;border-color:var(--ink)}
.btn-p:hover:not(:disabled){background:#2a281d;border-color:#2a281d}
.btn-a{background:var(--acc);color:#fff;border-color:var(--acc)}
.btn-a:hover:not(:disabled){background:var(--acc-d);border-color:var(--acc-d)}
.btn-d{background:#fff;color:var(--red);border-color:#e6b9b5}
.btn-d:hover:not(:disabled){background:var(--red-l);border-color:var(--red)}
.btn-sm{min-height:32px;padding:0 11px;font-size:13px;border-radius:8px}
.btn-lg{min-height:48px;padding:0 24px;font-size:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r)}
.inp{width:100%;min-height:42px;padding:9px 12px;border:1px solid var(--line2);border-radius:10px;background:#fff;transition:border-color .15s,box-shadow .15s}
.inp:hover{border-color:#b5b0a2}
.inp:focus{outline:none;border-color:var(--acc);box-shadow:0 0 0 3px rgba(232,93,4,.15)}
textarea.inp{min-height:84px;resize:vertical}
.lbl{display:block;font-size:13px;font-weight:600;color:var(--ink2);margin-bottom:5px}
.hint{font-size:12.5px;color:var(--mut);margin-top:4px}
.chip{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:600;background:#efede6;color:var(--ink2)}
.tag-btn{padding:6px 12px;border-radius:99px;border:1px solid var(--line2);background:#fff;font-size:13px;font-weight:500;cursor:pointer}
.tag-btn:hover{border-color:var(--ink)}
.tag-btn.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.row-h:hover{background:#faf9f5}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.mono{font-variant-numeric:tabular-nums}
.tbl{width:100%;border-collapse:collapse;font-size:14px}
.tbl th{text-align:left;font-size:12.5px;color:var(--mut);font-weight:600;padding:8px 10px;border-bottom:1px solid var(--line)}
.tbl td{padding:10px;border-bottom:1px solid var(--line);vertical-align:middle}
.tbl tr:last-child td{border-bottom:none}
.scrollx{overflow-x:auto}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@media (max-width:760px){.grid2,.grid3{grid-template-columns:1fr}.hide-m{display:none!important}.pad-m{padding-left:14px!important;padding-right:14px!important}}
@media print{#root{display:none!important}body{background:#fff!important}#carta-overlay{position:static!important;background:#fff!important;padding:0!important;overflow:visible!important}.no-print{display:none!important}#carta-hoja{box-shadow:none!important;border:none!important;margin:0!important;width:auto!important;max-width:none!important;padding:0!important}@page{margin:18mm}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`}</style>
}

/* ───────── Iconos ───────── */
export function Ic({ n, s = 16 }) {
  const p = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  const i = {
    search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
    plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
    x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
    check: <polyline points="20 6 9 17 4 12" />,
    back: <><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></>,
    clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
    user: <><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
    bell: <><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" /></>,
    msg: <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />,
    send: <><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>,
    file: <><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /></>,
    clip: <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />,
    trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" /></>,
    pin: <><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></>,
    down: <polyline points="6 9 12 15 18 9" />,
    right: <polyline points="9 18 15 12 9 6" />,
    lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></>,
    eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
    out: <><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
    dl: <><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
    up: <><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></>,
    users: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></>,
    list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></>,
  }
  return <svg {...p}>{i[n] || null}</svg>
}

/* ───────── Componentes base ───────── */
export function Spinner({ s = 18 }) {
  return <span style={{ width: s, height: s, border: '2px solid var(--line2)', borderTopColor: 'var(--acc)', borderRadius: '50%', display: 'inline-block', animation: 'spin .7s linear infinite' }} />
}

export function TipoBadge({ tipo }) {
  const c = TIPO_COLOR[tipo] || TIPO_COLOR.ejecucion
  return <span className="chip" style={{ background: c.bg, color: c.fg }}>{TIPO_LABEL[tipo] || tipo}</span>
}

const ESTADO_STYLE = {
  pendiente: ['En revisión', '#efede6', '#3d3b31'], rechazada: ['Rechazada', '#fdecea', '#b3261e'],
  adjudicada: ['Adjudicada', '#e5f4ec', '#1a6b3a'], expirada: ['Expirada', '#efede6', '#78756a'],
  abierta: ['Abierta', '#e5f4ec', '#1a6b3a'], cerrada: ['Cerrada', '#efede6', '#78756a'],
  emitido: ['Pendiente de aceptar', '#fef0d9', '#9a5b00'], aceptado: ['Aceptada', '#e5f4ec', '#1a6b3a'], rechazado: ['Rechazada', '#fdecea', '#b3261e'],
}
export function EstadoChip({ estado }) {
  const [t, bg, fg] = ESTADO_STYLE[estado] || [estado, '#efede6', '#3d3b31']
  return <span className="chip" style={{ background: bg, color: fg }}>{t}</span>
}

export function Field({ label, hint, children, req }) {
  return <div><label className="lbl">{label}{req && <span style={{ color: 'var(--acc)' }}> *</span>}</label>{children}{hint && <div className="hint">{hint}</div>}</div>
}

export function Empty({ icon = 'list', title, text, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--mut)' }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: '#efede6', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink2)' }}><Ic n={icon} s={22} /></div>
      <div style={{ fontFamily: 'Syne', fontWeight: 700, color: 'var(--ink)', margin: '12px 0 4px', fontSize: 17 }}>{title}</div>
      {text && <div style={{ maxWidth: 360, margin: '0 auto 14px' }}>{text}</div>}
      {action}
    </div>
  )
}

export function Modal({ title, onClose, children, width = 560, footer }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div onMouseDown={e => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(20,19,13,.5)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, animation: 'fade .15s' }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="card" style={{ width: '100%', maxWidth: width, maxHeight: '92vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 64px rgba(20,19,13,.3)', animation: 'pop .18s' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--line)' }}>
          <h3 style={{ fontSize: 18 }}>{title}</h3>
          <button className="btn btn-sm" onClick={onClose} aria-label="Cerrar" style={{ width: 32, padding: 0 }}><Ic n="x" s={15} /></button>
        </div>
        <div style={{ padding: 20, overflowY: 'auto' }}>{children}</div>
        {footer && <div style={{ padding: '14px 20px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{footer}</div>}
      </div>
    </div>
  )
}

/* Confirmación propia (en vez de window.confirm) */
export function Confirm({ title, text, okText = 'Confirmar', danger, onOk, onCancel }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={title} onClose={onCancel} width={440}
      footer={<><button className="btn" onClick={onCancel}>Cancelar</button>
        <button className={'btn ' + (danger ? 'btn-d' : 'btn-p')} disabled={busy} onClick={async () => { setBusy(true); await onOk(); setBusy(false) }}>{busy ? 'Un momento…' : okText}</button></>}>
      <div style={{ color: 'var(--ink2)' }}>{text}</div>
    </Modal>
  )
}

export function Toast({ toast }) {
  if (!toast) return null
  const err = toast.type === 'error'
  return <div role="status" style={{ position: 'fixed', bottom: 22, left: '50%', transform: 'translateX(-50%)', background: err ? 'var(--red)' : 'var(--ink)', color: '#fff', padding: '11px 20px', borderRadius: 12, fontWeight: 600, zIndex: 900, boxShadow: '0 8px 28px rgba(0,0,0,.25)', maxWidth: '90vw', animation: 'pop .2s' }}>{toast.msg}</div>
}

/* ───────── Archivos ───────── */
export function FileChips({ archivos, onRemove }) {
  if (!archivos?.length) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {archivos.map((a, i) => (
        <span key={(a.path || a.nombre) + i} className="chip" style={{ background: '#fff', border: '1px solid var(--line2)', padding: '5px 10px', fontWeight: 500 }}>
          <Ic n="file" s={13} />
          {a.path
            ? <button onClick={() => openFile(a.path)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink)', textDecoration: 'underline', padding: 0, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nombre}</button>
            : <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.nombre}</span>}
          <span style={{ color: 'var(--mut)', fontSize: 11 }}>{fmtSize(a.size)}</span>
          {onRemove && <button onClick={() => onRemove(i)} aria-label={'Quitar ' + a.nombre} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--red)', fontSize: 17, lineHeight: 1, padding: '0 2px' }}>×</button>}
        </span>
      ))}
    </div>
  )
}

/* Sube archivos a `prefix` (ej. ofertas/OBRA/UID). Devuelve [{nombre,path,size,tipo}] */
export async function uploadFiles(files, prefix) {
  const out = []
  for (const f of files) {
    const path = `${prefix}/${rid()}-${f.name.replace(/[^a-z0-9.\-_]/gi, '_')}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, f)
    if (error) throw new Error(`No se pudo subir ${f.name}: ${error.message}`)
    out.push({ nombre: f.name, path, size: f.size, tipo: f.type })
  }
  return out
}

/* Selector de archivos: mantiene File[] locales; se suben al guardar. */
export function FilePicker({ pending, onChange, existing = [], onRemoveExisting, max = 10 * 1048576, label = 'Adjuntar archivo' }) {
  const ref = useRef()
  function add(e) {
    const ok = []
    for (const f of Array.from(e.target.files)) {
      if (f.size > max) { alert(`${f.name} supera ${fmtSize(max)}`); continue }
      ok.push(f)
    }
    onChange([...pending, ...ok]); e.target.value = ''
  }
  const all = [...existing.map(a => ({ ...a })), ...pending.map(f => ({ nombre: f.name, size: f.size }))]
  return (
    <div>
      <FileChips archivos={all} onRemove={i => i < existing.length ? onRemoveExisting?.(i) : onChange(pending.filter((_, k) => k !== i - existing.length))} />
      <button type="button" className="btn btn-sm" style={{ marginTop: all.length ? 8 : 0, borderStyle: 'dashed' }} onClick={() => ref.current.click()}><Ic n="clip" s={14} /> {label} <span style={{ color: 'var(--mut)', fontWeight: 400 }}>(PDF o imagen, máx. {fmtSize(max)})</span></button>
      <input ref={ref} type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.xls,.xlsx,.doc,.docx" hidden onChange={add} />
    </div>
  )
}

/* ───────── SheetJS (solo cuando se usa Excel) ───────── */
export function loadSheetJS() {
  if (window.XLSX) return Promise.resolve(window.XLSX)
  return new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
    s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('No se pudo cargar el lector de Excel'))
    document.head.appendChild(s)
  })
}
