import { useState, useEffect, useMemo } from 'react'
import { supabase } from './lib/supabase'
import { fmt, timeAgo, errMsg, openFile, Ic, Field, Modal, Spinner, Empty, loadSheetJS, uploadFiles } from './ui.jsx'

/* ───────── documentación de empresa ───────── */
export const DOCS = [
  ['seguro_rc', 'Seguro de responsabilidad civil', true],
  ['hacienda', 'Certificado de estar al corriente con Hacienda', true],
  ['seguridad_social', 'Certificado de la Seguridad Social', true],
  ['rea', 'Inscripción en el REA', false],
  ['cae', 'Documentación CAE', false],
  ['prl', 'Plan o certificado de PRL', false],
]
export const DOC_LABEL = Object.fromEntries(DOCS.map(([k, l]) => [k, l]))

const hoy = () => new Date().toISOString().slice(0, 10)
export const diasPara = f => f ? Math.ceil((new Date(f) - new Date(hoy())) / 86400000) : null

/* ───────── datos de confianza (verificada + reputación) para una lista de empresas ───────── */
export function useConfianza(ids) {
  const clave = useMemo(() => [...new Set((ids || []).filter(Boolean))].sort().join(','), [ids])
  const [d, setD] = useState({})
  useEffect(() => {
    if (!clave) return
    const lista = clave.split(',')
    let vivo = true
    Promise.all([
      supabase.rpc('verificacion_empresas', { p_ids: lista }),
      supabase.rpc('reputacion_empresas', { p_ids: lista }),
    ]).then(([v, r]) => {
      if (!vivo) return
      const m = {}
      for (const x of v.data || []) m[x.empresa_id] = { ...(m[x.empresa_id] || {}), verificada: x.verificada, docs: x.docs || [] }
      for (const x of r.data || []) m[x.empresa_id] = { ...(m[x.empresa_id] || {}), rep: x }
      setD(m)
    }, () => {})
    return () => { vivo = false }
  }, [clave])
  return d
}

export function Estrellas({ valor, n }) {
  if (valor == null) return <span style={{ color: 'var(--mut)', fontSize: 12 }}>Sin valoraciones</span>
  return <span style={{ fontSize: 12.5, whiteSpace: 'nowrap' }} title={`${valor} de 5 · ${n} ${n === 1 ? 'valoración' : 'valoraciones'}`}>
    <b style={{ color: 'var(--acc-d)' }}>★ {Number(valor).toFixed(1)}</b> <span style={{ color: 'var(--mut)' }}>({n})</span></span>
}

export function Verificada({ conf, compacto }) {
  if (!conf?.verificada) return null
  return <span className="chip" style={{ background: 'var(--grn-l)', color: 'var(--grn)', fontWeight: 700 }}
    title="Seguro de responsabilidad civil, Hacienda y Seguridad Social verificados y en vigor">
    <Ic n="check" s={11} /> {compacto ? 'Verificada' : 'Documentación verificada'}</span>
}

export function Reputacion({ conf }) {
  const r = conf?.rep
  if (!r) return null
  const partes = []
  if (r.ofertas_enviadas > 0) partes.push(`${r.ofertas_enviadas} ${r.ofertas_enviadas === 1 ? 'oferta' : 'ofertas'}`)
  if (r.ofertas_adjudicadas > 0) partes.push(`${r.ofertas_adjudicadas} adjudicada${r.ofertas_adjudicadas === 1 ? '' : 's'}`)
  if (r.obras_publicadas > 0) partes.push(`${r.obras_publicadas} ${r.obras_publicadas === 1 ? 'obra publicada' : 'obras publicadas'}`)
  if (r.resp_horas != null && Number(r.resp_horas) > 0) partes.push(`responde en ${Number(r.resp_horas) < 48 ? Math.max(1, Math.round(r.resp_horas)) + ' h' : Math.round(r.resp_horas / 24) + ' d'}`)
  return <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 3 }}>
    <Estrellas valor={r.valoracion} n={r.n_valoraciones} />
    {partes.length > 0 && <span style={{ fontSize: 12, color: 'var(--mut)' }}>{partes.join(' · ')}</span>}
  </div>
}

/* ───────── pestaña Documentación (la empresa sube y ve el estado) ───────── */
export function Documentacion({ user, toast, onChange }) {
  const [docs, setDocs] = useState(null)
  const [edit, setEdit] = useState(null)
  const cargar = async () => {
    const { data } = await supabase.from('documentos_empresa').select('*').eq('empresa_id', user.id)
    setDocs(data || []); onChange && onChange(data || [])
  }
  useEffect(() => { cargar() }, [user.id])
  if (docs === null) return <div style={{ textAlign: 'center', padding: 40 }}><Spinner /></div>
  const de = t => docs.find(d => d.tipo === t)
  const chip = d => {
    if (!d?.archivo) return <span className="chip">Sin subir</span>
    const dias = diasPara(d.caducidad)
    if (d.estado === 'rechazado') return <span className="chip" style={{ background: 'var(--red-l)', color: 'var(--red)' }}>Rechazado</span>
    if (d.estado === 'pendiente') return <span className="chip" style={{ background: '#fef0d9', color: '#9a5b00' }}>Pendiente de verificar</span>
    if (dias !== null && dias < 0) return <span className="chip" style={{ background: 'var(--red-l)', color: 'var(--red)' }}>Caducado</span>
    if (dias !== null && dias <= 30) return <span className="chip" style={{ background: '#fef0d9', color: '#9a5b00' }}>Caduca en {dias} d</span>
    return <span className="chip" style={{ background: 'var(--grn-l)', color: 'var(--grn)' }}>Verificado</span>
  }
  return (
    <div>
      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <b>Documentación de tu empresa</b>
        <div className="hint" style={{ margin: '3px 0 0' }}>Sube los certificados en vigor. Cuando el seguro de responsabilidad civil, Hacienda y la Seguridad Social estén verificados, tu empresa mostrará la insignia «Documentación verificada» a quien compare tu oferta. Los archivos solo los ve el administrador que los verifica; nunca otras empresas.</div>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {DOCS.map(([k, l, base]) => {
          const d = de(k)
          return <div key={k} className="card" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <b>{l}</b>{base && <span className="chip" style={{ marginLeft: 8 }}>Necesario para verificar</span>}
              <div className="hint" style={{ margin: '2px 0 0' }}>
                {d?.archivo ? <>{d.archivo.nombre}{d.caducidad && <> · caduca el {new Date(d.caducidad).toLocaleDateString('es-ES')}</>}</> : 'Todavía no has subido este documento.'}
              </div>
              {d?.estado === 'rechazado' && d.motivo && <div style={{ color: 'var(--red)', fontSize: 13, marginTop: 3 }}>Motivo: {d.motivo}</div>}
            </div>
            {chip(d)}
            {d?.archivo && <button className="btn btn-sm" onClick={() => openFile(d.archivo.path)}>Ver</button>}
            <button className="btn btn-sm btn-a" onClick={() => setEdit({ tipo: k, label: l, doc: d })}>{d?.archivo ? 'Reemplazar' : 'Subir'}</button>
          </div>
        })}
      </div>
      {edit && <SubirDoc user={user} tipo={edit.tipo} label={edit.label} doc={edit.doc} onClose={() => setEdit(null)}
        onDone={() => { setEdit(null); toast('Documento enviado a verificación'); cargar() }} toast={toast} />}
    </div>
  )
}

function SubirDoc({ user, tipo, label, doc, onClose, onDone }) {
  const [file, setFile] = useState(null)
  const [cad, setCad] = useState(doc?.caducidad || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function ok() {
    if (!file) return setErr('Selecciona el archivo (PDF o imagen).')
    if (!cad) return setErr('Indica la fecha de caducidad del documento.')
    setBusy(true)
    try {
      const [up] = await uploadFiles([file], `docs/${user.id}`)
      const row = { archivo: up, caducidad: cad }
      const r = doc
        ? await supabase.from('documentos_empresa').update(row).eq('id', doc.id)
        : await supabase.from('documentos_empresa').insert([{ ...row, tipo, empresa_id: user.id }])
      if (r.error) throw r.error
      onDone()
    } catch (x) { setErr(errMsg(x)); setBusy(false) }
  }
  return (
    <Modal title={label} onClose={onClose} width={460}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-a" disabled={busy} onClick={ok}>{busy ? 'Subiendo…' : 'Enviar a verificación'}</button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Archivo" req>
          <input type="file" accept=".pdf,image/*" onChange={e => { setFile(e.target.files?.[0] || null); setErr('') }} />
        </Field>
        <Field label="Fecha de caducidad" req><input className="inp" type="date" value={cad} min={hoy()} onChange={e => { setCad(e.target.value); setErr('') }} /></Field>
        {err && <div role="alert" style={{ color: 'var(--red)', fontWeight: 600 }}>{err}</div>}
      </div>
    </Modal>
  )
}

/* ───────── aviso de caducidad (para el menú / cabecera del perfil) ───────── */
export function useAvisoDocs(user) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!user) return
    supabase.from('documentos_empresa').select('caducidad,estado,archivo').eq('empresa_id', user.id).then(({ data }) => {
      setN((data || []).filter(d => d.archivo && (d.estado === 'rechazado' || (d.caducidad && diasPara(d.caducidad) <= 30))).length)
    }, () => {})
  }, [user?.id])
  return n
}

/* ───────── pestaña de administración: verificar documentos ───────── */
export function VerificarDocs({ toast }) {
  const [docs, setDocs] = useState(null)
  const [nombres, setNombres] = useState({})
  const [rech, setRech] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [solo, setSolo] = useState(true)
  const cargar = async () => {
    const { data } = await supabase.from('documentos_empresa').select('*').order('updated_at', { ascending: false })
    setDocs(data || [])
    const ids = [...new Set((data || []).map(d => d.empresa_id))]
    if (ids.length) {
      const { data: c } = await supabase.from('companies').select('id,name,cif').in('id', ids)
      setNombres(Object.fromEntries((c || []).map(x => [x.id, x])))
    }
  }
  useEffect(() => { cargar() }, [])
  async function set(d, estado, mot) {
    const { error } = await supabase.from('documentos_empresa').update({ estado, motivo: mot || null }).eq('id', d.id)
    if (error) return toast(errMsg(error), 'error')
    toast(estado === 'verificado' ? 'Documento verificado' : 'Documento rechazado'); setRech(null); setMotivo(''); cargar()
  }
  if (docs === null) return <div style={{ textAlign: 'center', padding: 40 }}><Spinner /></div>
  const lista = docs.filter(d => !solo || d.estado === 'pendiente')
  return (
    <div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', marginBottom: 12 }}>
        <input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Solo pendientes de verificar ({docs.filter(d => d.estado === 'pendiente').length})
      </label>
      {!lista.length ? <div className="card"><Empty icon="file" title="Nada pendiente" text="Cuando una empresa suba documentación aparecerá aquí." /></div>
        : <div style={{ display: 'grid', gap: 10 }}>{lista.map(d => (
          <div key={d.id} className="card" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <b>{nombres[d.empresa_id]?.name || 'Empresa'}</b> <span className="hint" style={{ margin: 0 }}>CIF {nombres[d.empresa_id]?.cif || '—'}</span>
              <div>{DOC_LABEL[d.tipo]} {d.caducidad && <span className="hint" style={{ margin: 0 }}>· caduca {new Date(d.caducidad).toLocaleDateString('es-ES')}</span>}</div>
              <div className="hint" style={{ margin: 0 }}>{timeAgo(d.updated_at)} · estado: {d.estado}{d.motivo ? ` (${d.motivo})` : ''}</div>
            </div>
            {d.archivo && <button className="btn btn-sm" onClick={() => openFile(d.archivo.path)}>Abrir archivo</button>}
            {d.estado !== 'verificado' && <button className="btn btn-sm btn-a" onClick={() => set(d, 'verificado')}>Verificar</button>}
            {d.estado !== 'rechazado' && <button className="btn btn-sm btn-d" onClick={() => { setRech(d); setMotivo('') }}>Rechazar</button>}
          </div>))}</div>}
      {rech && <Modal title="Rechazar documento" onClose={() => setRech(null)} width={440}
        footer={<><button className="btn" onClick={() => setRech(null)}>Cancelar</button><button className="btn btn-d" disabled={motivo.trim().length < 3} onClick={() => set(rech, 'rechazado', motivo.trim())}>Rechazar</button></>}>
        <Field label="Motivo" req hint="La empresa lo verá."><textarea className="inp" autoFocus value={motivo} onChange={e => setMotivo(e.target.value)} /></Field>
      </Modal>}
    </div>
  )
}

/* ───────── historial de la obra (no editable) ───────── */
const EV = {
  oferta_recibida: ['Oferta recibida', 'var(--ink2)'], oferta_rechazada: ['Oferta rechazada', 'var(--red)'], oferta_mejorada: ['Oferta mejorada', '#1a4d7a'],
  oferta_adjudicada: ['Ítem adjudicado', 'var(--grn)'], carta_emitida: ['Carta emitida', 'var(--ink2)'], carta_aceptada: ['Carta aceptada', 'var(--grn)'], carta_rechazada: ['Carta rechazada', 'var(--red)'],
}
export function Historial({ obraId, refreshKey }) {
  const [ev, setEv] = useState(null)
  const [abierto, setAbierto] = useState(false)
  useEffect(() => {
    if (!abierto) return
    supabase.from('eventos').select('*').eq('obra_id', obraId).order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => setEv(data || []), () => setEv([]))
  }, [obraId, abierto, refreshKey])
  return (
    <div className="card" style={{ padding: '12px 18px', marginBottom: 16 }}>
      <button onClick={() => setAbierto(!abierto)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center', width: '100%' }}>
        <Ic n={abierto ? 'down' : 'right'} s={15} /><b>Historial del proceso</b>
        <span className="hint" style={{ margin: 0 }}>Registro no editable de ofertas, rechazos, adjudicaciones y cartas</span>
      </button>
      {abierto && (ev === null ? <div style={{ padding: 14, textAlign: 'center' }}><Spinner /></div>
        : !ev.length ? <div className="hint" style={{ padding: '10px 0 0' }}>Todavía no hay eventos.</div>
          : <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'grid', gap: 6 }}>
            {ev.map(e => {
              const [t, col] = EV[e.tipo] || [e.tipo, 'var(--ink2)']
              const d = e.detalle || {}
              return <li key={e.id} style={{ display: 'flex', gap: 10, fontSize: 13.5, flexWrap: 'wrap', borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                <span style={{ color: 'var(--mut)', minWidth: 110 }} title={new Date(e.created_at).toLocaleString('es-ES')}>{new Date(e.created_at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                <b style={{ color: col }}>{t}</b>
                <span>{d.empresa}{d.item ? ` · ${d.item}` : ''}{d.numero ? ` · ${d.numero}` : ''}{d.importe != null ? ` · ${fmt(d.importe)}` : ''}</span>
                {d.motivo && <span style={{ color: 'var(--red)' }}>Motivo: {d.motivo}</span>}
              </li>
            })}
          </ul>)}
    </div>
  )
}

/* ───────── valoración tras carta aceptada ───────── */
export function ValorarModal({ carta, destino, onClose, onDone, toast }) {
  const [n, setN] = useState(0)
  const [txt, setTxt] = useState('')
  const [busy, setBusy] = useState(false)
  async function ok() {
    if (!n) return toast('Elige de 1 a 5 estrellas', 'error')
    setBusy(true)
    const { error } = await supabase.rpc('valorar', { p_compromiso: carta.id, p_estrellas: n, p_comentario: txt })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast('Valoración enviada'); onDone()
  }
  return (
    <Modal title={`Valorar a ${destino}`} onClose={onClose} width={440}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-a" disabled={busy} onClick={ok}>{busy ? 'Enviando…' : 'Enviar valoración'}</button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div role="radiogroup" aria-label="Estrellas" style={{ display: 'flex', gap: 6 }}>
          {[1, 2, 3, 4, 5].map(k => <button key={k} role="radio" aria-checked={n === k} aria-label={`${k} estrellas`} onClick={() => setN(k)}
            style={{ all: 'unset', cursor: 'pointer', fontSize: 32, lineHeight: 1, color: k <= n ? 'var(--acc)' : '#d8d5ca' }}>★</button>)}
        </div>
        <Field label="Comentario (opcional)" hint="Lo verán otras empresas en tu valoración agregada, no el texto completo."><textarea className="inp" maxLength={1000} value={txt} onChange={e => setTxt(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}

/* ───────── exportar comparación a Excel ───────── */
export async function exportarComparacion({ obra, items, ofertas, capitulos }) {
  const X = await loadSheetJS()
  const wb = X.utils.book_new()
  const capDe = id => capitulos.find(c => c.id === id)?.nombre || ''
  const filas = [['Capítulo', 'Ítem', 'Tipo', 'Cantidad', 'Unidad', 'Empresa', 'Estado', 'Precio total (€)', 'Precio unitario / día (€)', 'Plazo (días)', 'Marca', 'Incluye operador', 'Incluye transporte', 'Alcance cumplido', 'Motivo de rechazo', 'Comentarios']]
  const orden = [...items].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
  for (const it of orden) {
    const of = ofertas.filter(o => o.item_id === it.id)
    const reqs = it.requisitos || []
    for (const o of of) {
      const total = o.precio_total ?? (it.tipo === 'material' && o.precio_unitario != null ? o.precio_unitario * (it.cantidad || 1) : null)
      const ok = reqs.length ? reqs.filter((_, i) => (o.respuestas || {})[i] === 'si').length + '/' + reqs.length : ''
      filas.push([capDe(it.capitulo_id), it.nombre, it.tipo, it.cantidad ?? '', it.unidad || '', o.empresa_nombre, o.estado, total ?? '',
        (it.tipo === 'maquinaria' ? o.precio_dia : o.precio_unitario) ?? '', (it.tipo === 'ejecucion' ? o.plazo_dias : o.plazo_entrega_dias) ?? '', o.marca_ofertada || '',
        it.tipo === 'maquinaria' ? (o.incluye_operador ? 'Sí' : 'No') : '', it.tipo === 'maquinaria' ? (o.incluye_transporte ? 'Sí' : 'No') : '', ok, o.feedback || '', o.comentarios || ''])
    }
  }
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(filas), 'Ofertas')

  // resumen por empresa (solo ofertas vivas y adjudicadas)
  const mapa = new Map()
  for (const o of ofertas.filter(o => o.estado === 'pendiente' || o.estado === 'adjudicada')) {
    const it = items.find(i => i.id === o.item_id); if (!it) continue
    const t = o.precio_total ?? (it.tipo === 'material' && o.precio_unitario != null ? o.precio_unitario * (it.cantidad || 1) : null)
    const r = mapa.get(o.empresa_id) || { nombre: o.empresa_nombre, n: 0, total: 0, adj: 0 }
    r.n++; if (t != null) r.total += Number(t); if (o.estado === 'adjudicada') r.adj++
    mapa.set(o.empresa_id, r)
  }
  const res = [['Empresa', 'Ítems ofertados', 'Importe total ofertado (€)', 'Ítems adjudicados']]
  for (const r of mapa.values()) res.push([r.nombre, r.n, Math.round(r.total * 100) / 100, r.adj])
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(res), 'Resumen por empresa')
  const nombre = 'Comparacion-' + (obra.titulo || 'obra').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40) + '.xlsx'
  X.writeFile(wb, nombre)
}
