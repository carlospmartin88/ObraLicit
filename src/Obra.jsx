import { useState, useEffect, useMemo } from 'react'
import { supabase } from './lib/supabase'
import {
  TIPOS, TIPO_LABEL, TIPO_COLOR, fmt, fmtN, daysLeft, timeAgo, num, goto, errMsg, estadoEfectivo,
  Ic, TipoBadge, EstadoChip, Field, Empty, Modal, Confirm, FileChips, FilePicker, uploadFiles, Spinner,
} from './ui.jsx'
import { grupoDe, TITULO_CARTA, EmitirCartaModal, ListaCompromisos, CartaViewer } from './Compromisos.jsx'
import { useConfianza, Verificada, Reputacion, Historial, exportarComparacion } from './Confianza.jsx'

/* ───────── helpers de comparación ───────── */
export function coste(o, item) {
  if (o.precio_total != null) return Number(o.precio_total)
  if (item.tipo === 'material' && o.precio_unitario != null) return Number(o.precio_unitario) * Number(item.cantidad || 1)
  if (item.tipo === 'maquinaria' && o.precio_dia != null) return Number(o.precio_dia) + Number(o.coste_movilizacion || 0)
  return null
}
export function plazoDe(o, item) {
  return item.tipo === 'ejecucion' ? o.plazo_dias : item.tipo === 'material' ? o.plazo_entrega_dias : null
}

/* ───────── Formulario de oferta (campos según tipo de ítem) ───────── */
export function OfertaForm({ item, obra, existente, user, company, onClose, onSaved }) {
  const e = existente || {}
  const [f, setF] = useState({
    precio_total: e.precio_total ?? '', plazo_dias: e.plazo_dias ?? '', precio_unitario: e.precio_unitario ?? '',
    marca_ofertada: e.marca_ofertada ?? '', plazo_entrega_dias: e.plazo_entrega_dias ?? '',
    precio_dia: e.precio_dia ?? '', precio_semana: e.precio_semana ?? '',
    disponibilidad_confirmada: e.disponibilidad_confirmada ?? false,
    incluye_operador: e.incluye_operador ?? false, incluye_transporte: e.incluye_transporte ?? false,
    fianza: e.fianza ?? '', coste_movilizacion: e.coste_movilizacion ?? '',
    contacto: e.contacto ?? (company?.name || ''), telefono: e.telefono ?? (company?.telefono || ''),
    comentarios: e.comentarios ?? '', validez_tipo: e.validez_tipo ?? 'indefinida', validez_fecha: e.validez_fecha ?? '',
  })
  const reqs = Array.isArray(item.requisitos) ? item.requisitos : []
  const [resp, setResp] = useState(e.respuestas || {})
  const [pend, setPend] = useState([])
  const [prev, setPrev] = useState(e.archivos || [])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setF(p => ({ ...p, [k]: v }))

  const totalAuto = item.tipo === 'material' && f.precio_unitario !== '' && item.cantidad
    ? Number(String(f.precio_unitario).replace(',', '.')) * Number(item.cantidad) : null

  async function guardar() {
    setErr('')
    const principal = item.tipo === 'ejecucion' ? f.precio_total : item.tipo === 'material' ? f.precio_unitario : f.precio_dia
    const pv = num(principal)
    if (pv === null || isNaN(pv) || pv <= 0) return setErr(item.tipo === 'ejecucion' ? 'Indica el precio total de la oferta.' : item.tipo === 'material' ? 'Indica el precio unitario.' : 'Indica el precio por día.')
    if (f.validez_tipo === 'fecha' && !f.validez_fecha) return setErr('Indica hasta cuándo es válida la oferta.')
    if (reqs.some((_, i) => !resp[i])) return setErr('Responde a todos los puntos de «Qué debe incluir la oferta».')
    setBusy(true)
    try {
      const subidos = pend.length ? await uploadFiles(pend, `ofertas/${obra.id}/${user.id}`) : []
      const row = {
        contacto: f.contacto.trim() || null, telefono: f.telefono.trim() || null, comentarios: f.comentarios.trim() || null,
        precio_total: item.tipo === 'material' ? (totalAuto ?? num(f.precio_total)) : num(f.precio_total),
        plazo_dias: item.tipo === 'ejecucion' ? num(f.plazo_dias) : null,
        precio_unitario: item.tipo === 'material' ? num(f.precio_unitario) : null,
        marca_ofertada: item.tipo === 'material' ? (f.marca_ofertada.trim() || null) : null,
        plazo_entrega_dias: item.tipo === 'material' ? num(f.plazo_entrega_dias) : null,
        precio_dia: item.tipo === 'maquinaria' ? num(f.precio_dia) : null,
        precio_semana: item.tipo === 'maquinaria' ? num(f.precio_semana) : null,
        disponibilidad_confirmada: item.tipo === 'maquinaria' ? f.disponibilidad_confirmada : false,
        incluye_operador: item.tipo === 'maquinaria' ? f.incluye_operador : false,
        incluye_transporte: item.tipo === 'maquinaria' ? f.incluye_transporte : false,
        fianza: item.tipo === 'maquinaria' ? num(f.fianza) : null,
        coste_movilizacion: item.tipo === 'maquinaria' ? num(f.coste_movilizacion) : null,
        validez_tipo: f.validez_tipo, validez_fecha: f.validez_tipo === 'fecha' ? f.validez_fecha : null,
        archivos: [...prev, ...subidos],
        respuestas: reqs.length ? resp : {},
      }
      let res
      if (existente) res = await supabase.from('ofertas').update(row).eq('id', existente.id).select().single()
      else res = await supabase.from('ofertas').insert([{ ...row, item_id: item.id, obra_id: obra.id, empresa_id: user.id }]).select().single()
      if (res.error) throw res.error
      onSaved(res.data, !!existente)
    } catch (x) { setErr(errMsg(x)); setBusy(false) }
  }

  const num2 = (k, ph) => <input className="inp mono" inputMode="decimal" placeholder={ph} value={f[k]} onChange={ev => set(k, ev.target.value)} />
  const chk = (k, t) => (
    <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', minHeight: 36 }}>
      <input type="checkbox" checked={f[k]} onChange={ev => set(k, ev.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--acc)' }} /> {t}
    </label>
  )

  return (
    <Modal title={existente ? 'Mejorar oferta' : 'Enviar oferta'} onClose={onClose} width={600}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-a" disabled={busy} onClick={guardar}>{busy ? 'Enviando…' : existente ? 'Guardar cambios' : 'Enviar oferta'}</button></>}>
      <div style={{ background: '#f6f5f1', borderRadius: 10, padding: '10px 14px', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 2 }}><TipoBadge tipo={item.tipo} /><b>{item.nombre}</b></div>
        <div style={{ color: 'var(--mut)', fontSize: 13 }}>{item.cantidad != null && <>{fmtN(item.cantidad)} {item.unidad || 'ud'} · </>}{obra.titulo}</div>
      </div>
      {existente?.feedback && existente.estado === 'rechazada' && (
        <div style={{ background: 'var(--red-l)', border: '1px solid #f0c4c0', borderRadius: 10, padding: '10px 14px', marginBottom: 16 }}>
          <b style={{ color: 'var(--red)' }}>Motivo del rechazo:</b> {existente.feedback}
        </div>
      )}
      <div style={{ display: 'grid', gap: 14 }}>
        {item.tipo === 'ejecucion' && <div className="grid2">
          <Field label="Precio total (€)" req>{num2('precio_total', '0,00')}</Field>
          <Field label="Plazo de ejecución (días)">{num2('plazo_dias', 'p. ej. 30')}</Field>
        </div>}
        {item.tipo === 'material' && <>
          <div className="grid2">
            <Field label={`Precio unitario (€/${item.unidad || 'ud'})`} req>{num2('precio_unitario', '0,00')}</Field>
            <Field label="Plazo de entrega (días)">{num2('plazo_entrega_dias', 'p. ej. 5')}</Field>
          </div>
          <Field label="Marca / referencia ofertada"><input className="inp" value={f.marca_ofertada} onChange={ev => set('marca_ofertada', ev.target.value)} /></Field>
          {totalAuto != null && !isNaN(totalAuto) && <div className="hint" style={{ marginTop: -6 }}>Total estimado para {fmtN(item.cantidad)} {item.unidad || 'ud'}: <b>{fmt(totalAuto)}</b></div>}
        </>}
        {item.tipo === 'maquinaria' && <>
          <div className="grid2">
            <Field label="Precio por día (€)" req>{num2('precio_dia', '0,00')}</Field>
            <Field label="Precio por semana (€)">{num2('precio_semana', '0,00')}</Field>
          </div>
          <div className="grid3">
            <Field label="Total del alquiler (€)">{num2('precio_total', 'opcional')}</Field>
            <Field label="Movilización (€)">{num2('coste_movilizacion', '0,00')}</Field>
            <Field label="Fianza (€)">{num2('fianza', '0,00')}</Field>
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            {chk('disponibilidad_confirmada', 'Disponibilidad confirmada')}
            {chk('incluye_operador', 'Incluye operador')}
            {chk('incluye_transporte', 'Incluye transporte')}
          </div>
        </>}
        {reqs.length > 0 && <Field label="Qué debe incluir la oferta" req hint="El publicador compara todas las ofertas con este mismo alcance. Responde a cada punto con sinceridad: queda registrado.">
          <div style={{ display: 'grid', gap: 8 }}>
            {reqs.map((r, i) => <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 10 }}>
              <span style={{ flex: '1 1 220px', fontSize: 14 }}>{r}</span>
              <span style={{ display: 'flex', gap: 5 }}>{[['si', 'Incluido'], ['parcial', 'Parcial'], ['no', 'No incluido']].map(([v, l]) =>
                <button key={v} type="button" className={'tag-btn' + (resp[i] === v ? ' on' : '')} onClick={() => setResp(p => ({ ...p, [i]: v }))}>{l}</button>)}</span>
            </div>)}
          </div>
        </Field>}
        <div className="grid2">
          <Field label="Persona de contacto"><input className="inp" value={f.contacto} onChange={ev => set('contacto', ev.target.value)} /></Field>
          <Field label="Teléfono"><input className="inp" type="tel" value={f.telefono} onChange={ev => set('telefono', ev.target.value)} /></Field>
        </div>
        <Field label="Comentarios y condiciones"><textarea className="inp" value={f.comentarios} onChange={ev => set('comentarios', ev.target.value)} placeholder="Exclusiones, forma de pago, condiciones particulares…" /></Field>
        <Field label="Validez de la oferta">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className={'tag-btn' + (f.validez_tipo === 'indefinida' ? ' on' : '')} onClick={() => set('validez_tipo', 'indefinida')}>Indefinida</button>
            <button type="button" className={'tag-btn' + (f.validez_tipo === 'fecha' ? ' on' : '')} onClick={() => set('validez_tipo', 'fecha')}>Hasta una fecha</button>
            {f.validez_tipo === 'fecha' && <input className="inp" type="date" style={{ width: 170 }} value={f.validez_fecha} min={new Date().toISOString().slice(0, 10)} onChange={ev => set('validez_fecha', ev.target.value)} />}
          </div>
        </Field>
        <Field label="Documentación"><FilePicker pending={pend} onChange={setPend} existing={prev} onRemoveExisting={i => setPrev(prev.filter((_, k) => k !== i))} /></Field>
        {err && <div role="alert" style={{ color: 'var(--red)', background: 'var(--red-l)', padding: '9px 12px', borderRadius: 10, fontWeight: 600 }}>{err}</div>}
        <div className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Ic n="lock" s={13} /> Solo el publicador de la obra ve tu oferta. Ninguna otra empresa accede a tus precios.</div>
      </div>
    </Modal>
  )
}

/* ───────── Comparador de ofertas (vista del publicador) ───────── */
function Comparador({ item, ofertas, canAct, onReject, onAdjudicar, conf = {} }) {
  const reqs = Array.isArray(item.requisitos) ? item.requisitos : []
  const alcance = o => { const r = o.respuestas || {}; const ok = reqs.filter((_, i) => r[i] === 'si').length; const par = reqs.filter((_, i) => r[i] === 'parcial').length; const no = reqs.map((q, i) => [q, r[i]]).filter(([, v]) => v === 'no' || v === 'parcial'); return { ok, par, no } }
  const vivas = ofertas.filter(o => estadoEfectivo(o) === 'pendiente' || o.estado === 'adjudicada')
  const costes = vivas.map(o => coste(o, item)).filter(x => x != null)
  const plazos = vivas.map(o => plazoDe(o, item)).filter(x => x != null)
  const minC = costes.length ? Math.min(...costes) : null
  const minP = plazos.length ? Math.min(...plazos) : null
  const adj = ofertas.find(o => o.estado === 'adjudicada')
  const sorted = [...ofertas].sort((a, b) => (coste(a, item) ?? 1e15) - (coste(b, item) ?? 1e15))

  return (
    <div className="scrollx">
      <table className="tbl">
        <thead><tr>
          <th>Empresa</th>
          {item.tipo === 'ejecucion' && <><th>Precio</th><th>Plazo</th></>}
          {item.tipo === 'material' && <><th>€/{item.unidad || 'ud'}</th><th>Total</th><th>Marca</th><th>Entrega</th></>}
          {item.tipo === 'maquinaria' && <><th>€/día</th><th>€/semana</th><th>Total</th><th>Condiciones</th></>}
          {reqs.length > 0 && <th>Alcance</th>}
          <th>Estado</th><th></th>
        </tr></thead>
        <tbody>
          {sorted.map(o => {
            const c = coste(o, item), p = plazoDe(o, item), est = estadoEfectivo(o)
            const mejor = est === 'pendiente' && c != null && c === minC && vivas.length > 1
            const rapido = est === 'pendiente' && p != null && p === minP && vivas.length > 1 && minP !== null && plazos.filter(x => x === minP).length < plazos.length
            return (
              <tr key={o.id} style={{ opacity: est === 'rechazada' || est === 'expirada' ? .6 : 1, background: o.estado === 'adjudicada' ? 'var(--grn-l)' : undefined }}>
                <td>
                  <b>{o.empresa_nombre}</b> <Verificada conf={conf[o.empresa_id]} compacto />
                  <Reputacion conf={conf[o.empresa_id]} />
                  <div style={{ fontSize: 12, color: 'var(--mut)' }}>{o.contacto && <>{o.contacto} · </>}{o.telefono}</div>
                  {o.comentarios && <div style={{ fontSize: 12.5, color: 'var(--ink2)', marginTop: 3, maxWidth: 280 }}>{o.comentarios}</div>}
                  {o.archivos?.length > 0 && <div style={{ marginTop: 5 }}><FileChips archivos={o.archivos} /></div>}
                </td>
                {item.tipo === 'ejecucion' && <><td className="mono"><b>{fmt(o.precio_total)}</b></td><td>{o.plazo_dias != null ? o.plazo_dias + ' d' : '—'}</td></>}
                {item.tipo === 'material' && <><td className="mono"><b>{fmt(o.precio_unitario)}</b></td><td className="mono">{fmt(c)}</td><td>{o.marca_ofertada || '—'}</td><td>{o.plazo_entrega_dias != null ? o.plazo_entrega_dias + ' d' : '—'}</td></>}
                {item.tipo === 'maquinaria' && <>
                  <td className="mono"><b>{fmt(o.precio_dia)}</b></td><td className="mono">{fmt(o.precio_semana)}</td><td className="mono">{fmt(o.precio_total)}</td>
                  <td style={{ fontSize: 12.5 }}>
                    {o.incluye_operador ? 'Con operador' : 'Sin operador'} · {o.incluye_transporte ? 'transporte incl.' : 'sin transporte'}
                    {o.coste_movilizacion != null && <> · mov. {fmt(o.coste_movilizacion)}</>}{o.fianza != null && <> · fianza {fmt(o.fianza)}</>}
                    {o.disponibilidad_confirmada && <> · <b style={{ color: 'var(--grn)' }}>disponible</b></>}
                  </td></>}
                {reqs.length > 0 && (() => { const a = alcance(o); const completo = a.ok === reqs.length; return <td style={{ fontSize: 12.5, minWidth: 130 }}>
                  <b style={{ color: completo ? 'var(--grn)' : 'var(--acc-d)' }}>{a.ok}/{reqs.length}</b>{completo ? ' completo' : ' incluidos'}
                  {a.no.map(([q, v], k) => <div key={k} style={{ color: v === 'no' ? 'var(--red)' : '#9a5b00' }}>{v === 'no' ? 'No incluye' : 'Parcial'}: {q}</div>)}
                </td> })()}
                <td>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <EstadoChip estado={est} />
                    {mejor && <span className="chip" style={{ background: 'var(--ink)', color: '#fff' }}>Menor precio</span>}
                    {rapido && <span className="chip" style={{ background: '#e5eef7', color: '#1a4d7a' }}>Más rápida</span>}
                    {o.validez_tipo === 'fecha' && o.validez_fecha && <span className="chip">Válida hasta {new Date(o.validez_fecha).toLocaleDateString('es-ES')}</span>}
                  </div>
                  {o.estado === 'rechazada' && o.feedback && <div style={{ fontSize: 12, color: 'var(--red)', marginTop: 4 }}>Motivo: {o.feedback}{o.puede_actualizar ? ' (puede mejorarla)' : ''}</div>}
                </td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {canAct && est === 'pendiente' && !adj && <>
                    <button className="btn btn-sm btn-a" onClick={() => onAdjudicar(o)}>Adjudicar</button>{' '}
                    <button className="btn btn-sm btn-d" onClick={() => onReject(o)}>Rechazar</button></>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/* ───────── Detalle de obra ───────── */
function ItemDetalle({ item }) {
  const l = []
  if (item.tipo === 'ejecucion') {
    if (item.alcance) l.push(['Alcance', item.alcance]); if (item.plazo_estimado) l.push(['Plazo estimado', item.plazo_estimado + ' días']); if (item.notas_tecnicas) l.push(['Notas técnicas', item.notas_tecnicas])
  } else if (item.tipo === 'material') {
    if (item.especificacion) l.push(['Especificación', item.especificacion]); if (item.marca) l.push(['Marca de referencia', item.marca]); if (item.calidad) l.push(['Calidad', item.calidad]); if (item.plazo_entrega) l.push(['Entrega requerida', item.plazo_entrega + ' días'])
  } else {
    if (item.tipo_maquina) l.push(['Tipo de máquina', item.tipo_maquina]); if (item.modelo) l.push(['Modelo / capacidad', item.modelo])
    if (item.fecha_inicio_alq) l.push(['Periodo', new Date(item.fecha_inicio_alq).toLocaleDateString('es-ES') + (item.fecha_fin_alq ? ' – ' + new Date(item.fecha_fin_alq).toLocaleDateString('es-ES') : '')])
    l.push(['Operador', item.con_operador ? 'Necesario' : 'No necesario']); l.push(['Transporte', item.con_transporte ? 'Necesario' : 'No necesario'])
    if (item.horas_estimadas) l.push(['Horas estimadas', item.horas_estimadas]); if (item.condiciones_esp) l.push(['Condiciones', item.condiciones_esp])
  }
  if (Array.isArray(item.requisitos) && item.requisitos.length) l.push(['Debe incluir', item.requisitos.join(' · ')])
  if (item.descripcion) l.unshift(['Descripción', item.descripcion])
  if (!l.length) return null
  return <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 14px', fontSize: 13.5, margin: 0 }}>
    {l.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt style={{ color: 'var(--mut)' }}>{k}</dt><dd style={{ margin: 0 }}>{v}</dd></div>)}
  </dl>
}

export default function DetalleObra({ obra, capitulos, items, ofertas, compromisos = [], user, isAdmin, refresh, toast, onDeleteObra, company }) {
  const esDueno = obra.empresa_id === user.id
  const gestiona = esDueno || isAdmin
  const [abiertos, setAbiertos] = useState({})
  const [itemAbierto, setItemAbierto] = useState(null)
  const [stats, setStats] = useState({})
  const [ofertando, setOfertando] = useState(null) // {item, existente}
  const [rechazando, setRechazando] = useState(null)
  const [adjudicando, setAdjudicando] = useState(null)
  const [retirando, setRetirando] = useState(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const [emitiendo, setEmitiendo] = useState(null)
  const [verCarta, setVerCarta] = useState(null)

  const misCaps = useMemo(() => capitulos.filter(c => c.obra_id === obra.id).sort((a, b) => a.orden - b.orden), [capitulos, obra.id])
  const misItems = useMemo(() => items.filter(i => i.obra_id === obra.id), [items, obra.id])
  const misOfertas = useMemo(() => ofertas.filter(o => o.obra_id === obra.id), [ofertas, obra.id])
  const cierraEn = daysLeft(obra.fecha_cierre)
  const plazoCerrado = cierraEn !== null && cierraEn < 0
  const admiteOfertas = obra.estado === 'abierta' && !plazoCerrado && !esDueno

  useEffect(() => { setAbiertos(Object.fromEntries(misCaps.map(c => [c.id, true]))) }, [obra.id, misCaps.length])
  useEffect(() => {
    supabase.rpc('increment_obra_views', { p_obra: obra.id }).then(() => {}, () => {})
  }, [obra.id])
  useEffect(() => {
    if (gestiona) return
    let vivo = true
    supabase.rpc('stats_items', { p_obra: obra.id }).then(({ data }) => {
      if (vivo && data) setStats(Object.fromEntries(data.map(r => [r.item_id, r])))
    }, () => {})
    return () => { vivo = false }
  }, [obra.id, gestiona, misOfertas.length])

  const conf = useConfianza(gestiona ? misOfertas.map(o => o.empresa_id) : [])
  const ofertasDe = id => misOfertas.filter(o => o.item_id === id)
  const miOferta = id => misOfertas.find(o => o.item_id === id && o.empresa_id === user.id)

  async function toggleVis(item, campo) {
    const v = !item[campo]
    const { error } = await supabase.from('items').update({ [campo]: v }).eq('id', item.id)
    if (error) return toast(errMsg(error), 'error')
    refresh()
  }
  async function visTodos(campo, v) {
    const { error } = await supabase.from('items').update({ [campo]: v }).eq('obra_id', obra.id)
    if (error) return toast(errMsg(error), 'error')
    refresh(); toast(v ? 'Activado para todos los ítems' : 'Desactivado para todos los ítems')
  }
  async function setEstado(estado) {
    const { error } = await supabase.from('obras').update({ estado }).eq('id', obra.id)
    if (error) return toast(errMsg(error), 'error')
    refresh(); toast(estado === 'abierta' ? 'Obra reabierta' : 'Obra cerrada a nuevas ofertas')
  }

  async function avisar() {
    const { data, error } = await supabase.rpc('avisar_obra', { p_obra: obra.id })
    if (error) return toast(errMsg(error), 'error')
    refresh(); toast(data > 0 ? `Avisadas ${data} ${data === 1 ? 'empresa' : 'empresas'} del sector` : 'No hay empresas a las que avisar todavía')
  }
  // adjudicaciones agrupadas por empresa y tipo de carta
  const gruposCarta = useMemo(() => {
    const m = new Map()
    for (const o of misOfertas) {
      if (o.estado !== 'adjudicada') continue
      const it = misItems.find(i => i.id === o.item_id); if (!it) continue
      const k = o.empresa_id + '|' + grupoDe(it)
      if (!m.has(k)) m.set(k, { empresaId: o.empresa_id, empresaNombre: o.empresa_nombre, tipo: grupoDe(it), partidas: [] })
      m.get(k).partidas.push({ item: it, oferta: o })
    }
    return [...m.values()]
  }, [misOfertas, misItems])
  const cartaDe = (empresaId, tipo) => compromisos.filter(c => c.obra_id === obra.id && c.empresa_id === empresaId && c.tipo === tipo).sort((a, b) => b.revision - a.revision)[0]
  const misCartas = compromisos.filter(c => c.obra_id === obra.id && c.empresa_id === user.id)

  const itemsVisibles = misItems.filter(i => filtro === 'todos' || i.tipo === filtro)
  const total = misOfertas.length
  const nPend = misOfertas.filter(o => estadoEfectivo(o) === 'pendiente').length

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '22px 20px 80px' }} className="pad-m">
      <button className="btn btn-sm" onClick={() => goto('#/')} style={{ marginBottom: 14 }}><Ic n="back" s={14} /> Obras</button>

      <div className="card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0, flex: '1 1 380px' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              <EstadoChip estado={plazoCerrado && obra.estado === 'abierta' ? 'cerrada' : obra.estado} />
              {obra.visibilidad === 'privada' && <span className="chip"><Ic n="lock" s={11} /> Privada</span>}
              {esDueno && <span className="chip" style={{ background: 'var(--acc-l)', color: 'var(--acc-d)' }}>Tu obra</span>}
            </div>
            <h1 style={{ fontSize: 28, marginBottom: 6 }}>{obra.titulo}</h1>
            <div style={{ color: 'var(--ink2)', display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 14 }}>
              <span><b>{obra.empresa_nombre}</b></span>
              {obra.ubicacion && <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Ic n="pin" s={13} />{obra.ubicacion}</span>}
              {obra.fecha_cierre && <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: plazoCerrado ? 'var(--red)' : cierraEn <= 3 ? 'var(--acc-d)' : 'inherit', fontWeight: cierraEn !== null && cierraEn <= 3 ? 700 : 400 }}>
                <Ic n="clock" s={13} />{plazoCerrado ? 'Plazo cerrado' : cierraEn === 0 ? 'Cierra hoy' : `Cierra en ${cierraEn} d (${new Date(obra.fecha_cierre).toLocaleDateString('es-ES')})`}</span>}
              {obra.fecha_inicio && <span>Inicio previsto: {new Date(obra.fecha_inicio).toLocaleDateString('es-ES')}</span>}
            </div>
          </div>
          {gestiona && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {esDueno && !obra.avisada && obra.estado === 'abierta' && <button className="btn btn-sm" onClick={avisar} title="Notifica a las empresas cuya actividad y zona encajan con las partidas">Avisar a empresas del sector</button>}
              {obra.estado === 'abierta'
                ? <button className="btn btn-sm" onClick={() => setEstado('cerrada')}>Cerrar a ofertas</button>
                : <button className="btn btn-sm" onClick={() => setEstado('abierta')}>Reabrir</button>}
              <button className="btn btn-sm btn-d" onClick={() => setConfirmDel(true)}><Ic n="trash" s={13} /> Eliminar</button>
            </div>
          )}
        </div>
        {obra.descripcion && <p style={{ margin: '14px 0 0', color: 'var(--ink2)', whiteSpace: 'pre-wrap', maxWidth: 760 }}>{obra.descripcion}</p>}
        {(obra.responsable_nombre || obra.responsable_email) && (
          <div style={{ marginTop: 14, fontSize: 13.5, color: 'var(--ink2)' }}>
            <b>Responsable de compras:</b> {obra.responsable_nombre} {obra.responsable_email && <>· <a href={`mailto:${obra.responsable_email}`}>{obra.responsable_email}</a></>} {obra.responsable_telefono && <>· {obra.responsable_telefono}</>}
          </div>
        )}
        {obra.archivos?.length > 0 && <div style={{ marginTop: 14 }}><FileChips archivos={obra.archivos} /></div>}
        {gestiona && (
          <div style={{ display: 'flex', gap: 22, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)', flexWrap: 'wrap', fontSize: 14 }}>
            <span><b style={{ fontSize: 20, fontFamily: 'Syne' }}>{total}</b> ofertas recibidas</span>
            <span><b style={{ fontSize: 20, fontFamily: 'Syne' }}>{nPend}</b> pendientes de revisar</span>
            <span><b style={{ fontSize: 20, fontFamily: 'Syne' }}>{obra.views}</b> visitas</span>
          </div>
        )}
      </div>

      {gestiona && (
        <div className="card" style={{ padding: '14px 18px', marginBottom: 16, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 300px' }}>
            <b>Qué ven las demás empresas</b>
            <div className="hint" style={{ marginTop: 0 }}>Los precios nunca se muestran. Puedes dejar visible cuántas ofertas hay y qué empresas han ofertado.</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" onClick={() => visTodos('mostrar_num_ofertas', !misItems.every(i => i.mostrar_num_ofertas))}>Nº de ofertas: {misItems.every(i => i.mostrar_num_ofertas) ? 'visible' : 'oculto'}</button>
            <button className="btn btn-sm" onClick={() => visTodos('mostrar_empresas', !misItems.every(i => i.mostrar_empresas))}>Empresas: {misItems.every(i => i.mostrar_empresas) ? 'visibles' : 'ocultas'}</button>
          </div>
        </div>
      )}


      {gestiona && total > 0 && <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
        <button className="btn btn-sm" onClick={() => exportarComparacion({ obra, items: misItems, ofertas: misOfertas, capitulos: misCaps }).catch(e => toast(errMsg(e), 'error'))}><Ic n="file" s={13} /> Exportar comparación a Excel</button>
      </div>}

      {misCartas.length > 0 && <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Tus cartas de compromiso</h2>
        <ListaCompromisos lista={misCartas} user={user} toast={toast} refresh={refresh} />
      </div>}

      {esDueno && gruposCarta.length > 0 && (
        <div className="card" style={{ padding: 18, marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, marginBottom: 2 }}>Cartas de compromiso</h2>
          <div className="hint" style={{ margin: '0 0 10px' }}>Al adjudicar, emite la carta para que la empresa se comprometa por escrito. Ejecución por un lado; material y maquinaria como servicio.</div>
          <div style={{ display: 'grid', gap: 8 }}>
            {gruposCarta.map(g => {
              const c = cartaDe(g.empresaId, g.tipo)
              const desactualizada = !!c && c.partidas?.length !== g.partidas.length
              return (
                <div key={g.empresaId + g.tipo} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 10 }}>
                  <div style={{ flex: '1 1 240px', minWidth: 0 }}><b>{g.empresaNombre}</b><div className="hint" style={{ margin: 0 }}>{TITULO_CARTA[g.tipo]} · {g.partidas.length} {g.partidas.length === 1 ? 'partida' : 'partidas'}</div></div>
                  {c && <EstadoChip estado={c.estado} />}
                  {desactualizada && <span className="chip" style={{ background: '#fef0d9', color: '#9a5b00' }}>Hay partidas nuevas</span>}
                  {c && <button className="btn btn-sm" onClick={() => setVerCarta(c)}>Ver carta</button>}
                  {(!c || c.estado === 'rechazado' || desactualizada) && <button className="btn btn-sm btn-a" onClick={() => setEmitiendo({ ...g, existente: c })}>{!c ? 'Emitir carta' : c.estado === 'aceptado' ? 'Nueva revisión' : 'Actualizar carta'}</button>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {gestiona && <Historial obraId={obra.id} refreshKey={misOfertas.length + ':' + compromisos.length + ':' + misOfertas.filter(o => o.estado !== 'pendiente').length} />}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className={'tag-btn' + (filtro === 'todos' ? ' on' : '')} onClick={() => setFiltro('todos')}>Todos ({misItems.length})</button>
        {TIPOS.filter(t => misItems.some(i => i.tipo === t)).map(t => (
          <button key={t} className={'tag-btn' + (filtro === t ? ' on' : '')} onClick={() => setFiltro(t)}>{TIPO_LABEL[t]} ({misItems.filter(i => i.tipo === t).length})</button>
        ))}
      </div>

      {misCaps.map(cap => {
        const its = itemsVisibles.filter(i => i.capitulo_id === cap.id).sort((a, b) => a.orden - b.orden)
        if (!its.length) return null
        const open = abiertos[cap.id] !== false
        return (
          <div key={cap.id} className="card" style={{ marginBottom: 12, overflow: 'hidden' }}>
            <button onClick={() => setAbiertos(p => ({ ...p, [cap.id]: !open }))} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', background: '#faf9f5', border: 'none', borderBottom: open ? '1px solid var(--line)' : 'none', cursor: 'pointer', textAlign: 'left' }}>
              <Ic n={open ? 'down' : 'right'} s={16} />
              <span style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: 16, flex: 1 }}>{cap.nombre}</span>
              <span className="chip">{its.length} {its.length === 1 ? 'ítem' : 'ítems'}</span>
            </button>
            {open && its.map(item => {
              const ofs = ofertasDe(item.id), mia = miOferta(item.id), st = stats[item.id]
              const est = mia ? estadoEfectivo(mia) : null
              const abierto = itemAbierto === item.id
              const c = TIPO_COLOR[item.tipo]
              return (
                <div key={item.id} style={{ borderTop: '1px solid var(--line)', borderLeft: `4px solid ${c.fg}` }}>
                  <div style={{ padding: '13px 18px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <TipoBadge tipo={item.tipo} /><b>{item.nombre}</b>
                        {item.cantidad != null && <span style={{ color: 'var(--mut)' }} className="mono">{fmtN(item.cantidad)} {item.unidad || 'ud'}</span>}
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                        {gestiona
                          ? <><span className="chip">{ofs.length} {ofs.length === 1 ? 'oferta' : 'ofertas'}</span>
                            {(() => { const v = ofs.filter(o => estadoEfectivo(o) === 'pendiente' || o.estado === 'adjudicada').length; return v < 3 && obra.estado === 'abierta' ? <span className="chip" style={{ background: '#fef0d9', color: '#9a5b00' }} title="Para comparar con criterio conviene tener al menos 3 ofertas válidas">{v}/3 ofertas válidas</span> : <span className="chip" style={{ background: 'var(--grn-l)', color: 'var(--grn)' }}>{v} ofertas válidas</span> })()}</>
                          : <>
                            {st?.num_ofertas != null && <span className="chip">{st.num_ofertas} {st.num_ofertas === 1 ? 'oferta' : 'ofertas'}</span>}
                            {st?.empresas?.length > 0 && <span className="chip" title={st.empresas.join(', ')}>{st.empresas.slice(0, 3).join(', ')}{st.empresas.length > 3 ? ` +${st.empresas.length - 3}` : ''}</span>}
                          </>}
                        {mia && <EstadoChip estado={est} />}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn btn-sm" onClick={() => setItemAbierto(abierto ? null : item.id)}>{abierto ? 'Ocultar' : gestiona ? 'Ver detalle y ofertas' : 'Ver detalle'}</button>
                      {admiteOfertas && !mia && <button className="btn btn-sm btn-a" onClick={() => setOfertando({ item })}>Ofertar</button>}
                      {mia && (mia.estado === 'pendiente' || (mia.estado === 'rechazada' && mia.puede_actualizar)) && admiteOfertas &&
                        <button className="btn btn-sm btn-a" onClick={() => setOfertando({ item, existente: mia })}>{mia.estado === 'rechazada' ? 'Mejorar oferta' : 'Editar oferta'}</button>}
                    </div>
                  </div>
                  {abierto && (
                    <div style={{ padding: '4px 18px 16px' }}>
                      <ItemDetalle item={item} />
                      {gestiona && (
                        <div style={{ display: 'flex', gap: 18, margin: '12px 0', flexWrap: 'wrap', fontSize: 13.5 }}>
                          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer', minHeight: 32 }}><input type="checkbox" style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} checked={!!item.mostrar_num_ofertas} onChange={() => toggleVis(item, 'mostrar_num_ofertas')} /> Mostrar nº de ofertas a otras empresas</label>
                          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer', minHeight: 32 }}><input type="checkbox" style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} checked={!!item.mostrar_empresas} onChange={() => toggleVis(item, 'mostrar_empresas')} /> Mostrar qué empresas han ofertado</label>
                        </div>
                      )}
                      {gestiona && (ofs.length
                        ? <Comparador item={item} ofertas={ofs} canAct={esDueno} onReject={setRechazando} onAdjudicar={setAdjudicando} conf={conf} />
                        : <div className="hint" style={{ padding: '10px 0' }}>Todavía no hay ofertas para este ítem.</div>)}
                      {!gestiona && mia && (
                        <div style={{ marginTop: 12, background: '#faf9f5', border: '1px solid var(--line)', borderRadius: 10, padding: '12px 14px' }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}><b>Tu oferta</b><EstadoChip estado={est} /><span className="hint" style={{ margin: 0 }}>{timeAgo(mia.updated_at || mia.created_at)}</span></div>
                          <div className="mono">{item.tipo === 'ejecucion' && <>{fmt(mia.precio_total)}{mia.plazo_dias != null && <> · {mia.plazo_dias} días</>}</>}
                            {item.tipo === 'material' && <>{fmt(mia.precio_unitario)}/{item.unidad || 'ud'} · total {fmt(mia.precio_total)}</>}
                            {item.tipo === 'maquinaria' && <>{fmt(mia.precio_dia)}/día{mia.precio_semana != null && <> · {fmt(mia.precio_semana)}/semana</>}</>}</div>
                          {mia.estado === 'rechazada' && <div style={{ color: 'var(--red)', marginTop: 6 }}><b>Motivo:</b> {mia.feedback}{mia.puede_actualizar && ' — puedes mejorar la oferta y volver a enviarla.'}</div>}
                          {mia.estado !== 'adjudicada' && <button className="btn btn-sm btn-d" style={{ marginTop: 10 }} onClick={() => setRetirando(mia)}>Retirar oferta</button>}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
      {!itemsVisibles.length && <Empty title="Sin ítems en este filtro" />}

      {emitiendo && <EmitirCartaModal obra={obra} empresaId={emitiendo.empresaId} empresaNombre={emitiendo.empresaNombre} tipo={emitiendo.tipo} partidas={emitiendo.partidas} existente={emitiendo.existente}
        onClose={() => setEmitiendo(null)} onDone={c => { setEmitiendo(null); refresh(); toast('Carta emitida y empresa avisada'); setVerCarta(c) }} />}
      {verCarta && <CartaViewer c={verCarta} onClose={() => setVerCarta(null)} />}

      {ofertando && <OfertaForm item={ofertando.item} existente={ofertando.existente} obra={obra} user={user} company={company}
        onClose={() => setOfertando(null)}
        onSaved={(row, edit) => { setOfertando(null); refresh(); toast(edit ? 'Oferta actualizada' : 'Oferta enviada') }} />}

      {rechazando && <RechazoModal oferta={rechazando} onClose={() => setRechazando(null)}
        onDone={() => { setRechazando(null); refresh(); toast('Oferta rechazada y empresa avisada') }} />}

      {adjudicando && <Confirm title="Adjudicar oferta" okText="Adjudicar"
        text={<>Vas a adjudicar este ítem a <b>{adjudicando.empresa_nombre}</b>. La empresa recibirá un aviso y no podrá editar su oferta.</>}
        onCancel={() => setAdjudicando(null)}
        onOk={async () => {
          const { error } = await supabase.from('adjudicaciones').insert([{ obra_id: obra.id, item_id: adjudicando.item_id, oferta_id: adjudicando.id }])
          if (error) toast(errMsg(error), 'error'); else toast('Ítem adjudicado')
          setAdjudicando(null); refresh()
        }} />}

      {retirando && <Confirm title="Retirar oferta" danger okText="Retirar oferta" text="La oferta se eliminará y el publicador dejará de verla. Podrás enviar otra mientras la obra siga abierta."
        onCancel={() => setRetirando(null)}
        onOk={async () => {
          const { error } = await supabase.from('ofertas').delete().eq('id', retirando.id)
          if (error) toast(errMsg(error), 'error'); else toast('Oferta retirada')
          setRetirando(null); refresh()
        }} />}

      {confirmDel && <Confirm title="Eliminar obra" danger okText="Eliminar obra" text="Se eliminará la obra con sus ítems y todas las ofertas recibidas. No se puede deshacer."
        onCancel={() => setConfirmDel(false)} onOk={async () => { await onDeleteObra(obra); setConfirmDel(false) }} />}
    </div>
  )
}

function RechazoModal({ oferta, onClose, onDone }) {
  const [motivo, setMotivo] = useState('')
  const [mejora, setMejora] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function ok() {
    if (motivo.trim().length < 3) return setErr('Escribe el motivo del rechazo: es obligatorio y la empresa lo verá.')
    setBusy(true)
    const { error } = await supabase.from('ofertas').update({ estado: 'rechazada', feedback: motivo.trim(), puede_actualizar: mejora }).eq('id', oferta.id)
    if (error) { setErr(errMsg(error)); setBusy(false) } else onDone()
  }
  return (
    <Modal title={`Rechazar oferta de ${oferta.empresa_nombre}`} onClose={onClose} width={480}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-d" disabled={busy} onClick={ok}>{busy ? 'Rechazando…' : 'Rechazar oferta'}</button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <Field label="Motivo del rechazo" req hint="La empresa recibirá este texto. Sé concreto: precio, plazo, alcance…">
          <textarea className="inp" autoFocus value={motivo} onChange={e => { setMotivo(e.target.value); setErr('') }} />
        </Field>
        <label style={{ display: 'flex', gap: 9, alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={mejora} onChange={e => setMejora(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--acc)' }} />
          Permitir que la empresa mejore la oferta y la vuelva a enviar
        </label>
        {err && <div role="alert" style={{ color: 'var(--red)', fontWeight: 600 }}>{err}</div>}
      </div>
    </Modal>
  )
}
