import { useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from './lib/supabase'
import { fmt, fmtN, errMsg, Ic, Modal, Field, Confirm, EstadoChip, Empty, TipoBadge, timeAgo } from './ui.jsx'
import { ValorarModal } from './Confianza.jsx'

export const grupoDe = item => item.tipo === 'ejecucion' ? 'ejecucion' : 'servicio'
export const TITULO_CARTA = { ejecucion: 'Carta de compromiso de ejecución', servicio: 'Carta de compromiso de servicio' }
const fecha = d => d ? new Date(d).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''
const fechaHora = d => d ? new Date(d).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

function detalle(x) {
  const p = []
  if (x.tipo === 'ejecucion' && x.plazo_dias != null) p.push(`Plazo de ejecución: ${x.plazo_dias} días`)
  if (x.tipo === 'material') {
    if (x.precio_unitario != null) p.push(`${fmt(x.precio_unitario)}/${x.unidad || 'ud'}`)
    if (x.marca) p.push(`Marca: ${x.marca}`)
    if (x.plazo_entrega_dias != null) p.push(`Entrega: ${x.plazo_entrega_dias} días`)
  }
  if (x.tipo === 'maquinaria') {
    if (x.precio_dia != null) p.push(`${fmt(x.precio_dia)}/día`)
    if (x.precio_semana != null) p.push(`${fmt(x.precio_semana)}/semana`)
    p.push(x.operador ? 'con operador' : 'sin operador'); p.push(x.transporte ? 'con transporte' : 'sin transporte')
    if (x.movilizacion != null) p.push(`movilización ${fmt(x.movilizacion)}`)
    if (x.fianza != null) p.push(`fianza ${fmt(x.fianza)}`)
    if (x.periodo_inicio) p.push(`periodo ${fecha(x.periodo_inicio)}${x.periodo_fin ? ' – ' + fecha(x.periodo_fin) : ''}`)
  }
  if (x.comentarios) p.push(x.comentarios)
  return p.join(' · ')
}

/* ───────── La carta (vista e impresión) ───────── */
export function CartaViewer({ c, onClose }) {
  const d = c.datos || {}; const pub = d.publicador || {}; const emp = d.empresa || {}; const ob = d.obra || {}
  const ejec = c.tipo === 'ejecucion'
  const hayTarifas = (c.partidas || []).some(x => x.importe == null)
  const P = { margin: '0 0 12px', textAlign: 'justify' }
  return createPortal(
    <div id="carta-overlay" style={{ position: 'fixed', inset: 0, zIndex: 700, background: '#d9d6cc', overflow: 'auto', padding: '16px 12px 40px' }}>
      <div className="no-print" style={{ maxWidth: 794, margin: '0 auto 12px', display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-sm" onClick={onClose}><Ic n="back" s={14} /> Cerrar</button>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><EstadoChip estado={c.estado} /><button className="btn btn-sm btn-p" onClick={() => window.print()}>Imprimir o guardar en PDF</button></div>
      </div>
      <article id="carta-hoja" style={{ maxWidth: 794, margin: '0 auto', background: '#fff', padding: '52px 56px', boxShadow: '0 6px 30px rgba(0,0,0,.18)', color: '#14130d', fontSize: 13.5, lineHeight: 1.55, fontFamily: "'Barlow',system-ui,sans-serif" }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: '2px solid #14130d', paddingBottom: 12, marginBottom: 20 }}>
          <div><div style={{ fontFamily: 'Syne,sans-serif', fontWeight: 800, fontSize: 20, letterSpacing: '-.02em' }}>{TITULO_CARTA[c.tipo]}</div>
            <div style={{ color: '#555' }}>Obra: {ob.titulo}{ob.ubicacion ? ` · ${ob.ubicacion}` : ''}</div></div>
          <div style={{ textAlign: 'right', whiteSpace: 'nowrap', color: '#555' }}>Nº {c.numero}{c.revision > 1 ? ` · rev. ${c.revision}` : ''}<br />Emitida el {fecha(c.created_at)}{c.updated_at && fecha(c.updated_at) !== fecha(c.created_at) ? <><br />Actualizada el {fecha(c.updated_at)}</> : null}</div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 18 }}><tbody><tr>
          <td style={{ width: '50%', verticalAlign: 'top', paddingRight: 12 }}><b>Empresa contratante</b><br />{pub.nombre}{pub.cif ? <><br />CIF {pub.cif}</> : null}{pub.telefono ? <><br />Tel. {pub.telefono}</> : null}</td>
          <td style={{ width: '50%', verticalAlign: 'top' }}><b>Empresa adjudicataria</b><br />{emp.nombre}{emp.cif ? <><br />CIF {emp.cif}</> : null}{emp.telefono ? <><br />Tel. {emp.telefono}</> : null}</td>
        </tr></tbody></table>

        <p style={P}><b>Primero.</b> La empresa contratante adjudica a la empresa adjudicataria, sobre la base de la oferta presentada a través de ObraLicit, las siguientes partidas de {ejec ? 'ejecución' : 'suministro de material y alquiler de maquinaria'}{ob.fecha_inicio ? `, con inicio de obra previsto el ${fecha(ob.fecha_inicio)}` : ''}:</p>

        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 6, fontSize: 12.5 }}>
          <thead><tr style={{ background: '#f1efe8' }}>
            {['Partida', 'Cantidad', 'Condiciones ofertadas', 'Importe'].map((h, i) => <th key={h} style={{ textAlign: i === 3 ? 'right' : 'left', padding: '7px 8px', border: '1px solid #cfcabd' }}>{h}</th>)}
          </tr></thead>
          <tbody>{(c.partidas || []).map(x => (
            <tr key={x.item_id}>
              <td style={{ padding: '7px 8px', border: '1px solid #cfcabd', verticalAlign: 'top' }}><b>{x.nombre}</b><div style={{ color: '#666', fontSize: 11 }}>{x.tipo === 'ejecucion' ? 'Ejecución' : x.tipo === 'material' ? 'Material' : 'Maquinaria'}</div></td>
              <td style={{ padding: '7px 8px', border: '1px solid #cfcabd', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{x.cantidad != null ? `${fmtN(x.cantidad)} ${x.unidad || 'ud'}` : '—'}</td>
              <td style={{ padding: '7px 8px', border: '1px solid #cfcabd', verticalAlign: 'top' }}>{detalle(x) || '—'}</td>
              <td style={{ padding: '7px 8px', border: '1px solid #cfcabd', verticalAlign: 'top', textAlign: 'right', whiteSpace: 'nowrap' }}>{x.importe != null ? fmt(x.importe) : 'Según tarifa'}</td>
            </tr>))}
          </tbody>
          <tfoot><tr><td colSpan={3} style={{ padding: '7px 8px', border: '1px solid #cfcabd', textAlign: 'right', fontWeight: 700 }}>Importe total de las partidas con precio total</td>
            <td style={{ padding: '7px 8px', border: '1px solid #cfcabd', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{c.importe_total != null ? fmt(c.importe_total) : '—'}</td></tr></tfoot>
        </table>
        <p style={{ margin: '0 0 14px', fontSize: 11.5, color: '#555' }}>Impuestos no incluidos salvo indicación expresa en la oferta.{hayTarifas ? ' Las partidas «según tarifa» se facturarán según las tarifas ofertadas y el uso real.' : ''}</p>

        <p style={P}><b>Segundo. Compromisos de la empresa adjudicataria.</b> {ejec
          ? 'Ejecutar los trabajos descritos conforme a su oferta, en los plazos indicados y con la calidad exigida en la documentación de la obra; aportar antes del inicio la documentación de prevención de riesgos laborales y de coordinación de actividades empresariales que se le requiera; y no subcontratar la ejecución sin autorización previa de la empresa contratante.'
          : 'Suministrar el material o prestar el servicio conforme a las especificaciones, cantidades, plazos y condiciones ofertados; entregar el material con albarán; y poner la maquinaria a disposición en condiciones de uso, con su documentación y mantenimiento al día y con operador cualificado cuando esté incluido en la oferta.'}</p>
        <p style={P}><b>Tercero. Compromisos de la empresa contratante.</b> Facilitar el acceso y la información necesarios para la prestación, y abonar el importe en la forma y plazos pactados, dentro de los límites legales de pago. La empresa contratante no renegociará a la baja los precios adjudicados, salvo cambio de alcance aceptado por escrito por ambas partes.</p>
        {c.condiciones && <p style={P}><b>Cuarto. Condiciones particulares.</b><br /><span style={{ whiteSpace: 'pre-wrap' }}>{c.condiciones}</span></p>}
        <p style={P}><b>{c.condiciones ? 'Quinto' : 'Cuarto'}.</b> Esta carta recoge el compromiso de las partes sobre la oferta adjudicada y se formaliza con la aceptación de la empresa adjudicataria en ObraLicit, donde quedan registrados la fecha, la hora y el usuario. No sustituye al contrato o pedido formal que las partes puedan firmar.</p>

        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 34 }}><tbody><tr>
          <td style={{ width: '50%', verticalAlign: 'top', paddingRight: 16 }}>
            <div style={{ borderTop: '1px solid #14130d', paddingTop: 6, minHeight: 70 }}><b>Empresa contratante</b><br />{pub.nombre}<br /><span style={{ color: '#555' }}>Emitida a través de ObraLicit el {fecha(c.created_at)}</span></div></td>
          <td style={{ width: '50%', verticalAlign: 'top' }}>
            <div style={{ borderTop: '1px solid #14130d', paddingTop: 6, minHeight: 70 }}><b>Empresa adjudicataria</b><br />{emp.nombre}<br />
              {c.estado === 'aceptado' ? <span style={{ color: '#1a6b3a', fontWeight: 600 }}>Aceptada digitalmente por {c.aceptado_por} el {fechaHora(c.aceptado_at)}</span>
                : c.estado === 'rechazado' ? <span style={{ color: '#b3261e', fontWeight: 600 }}>Rechazada: {c.motivo_rechazo}</span>
                  : <span style={{ color: '#9a5b00' }}>Pendiente de aceptación</span>}</div></td>
        </tr></tbody></table>
      </article>
    </div>, document.body)
}

/* ───────── Emitir / actualizar carta (publicador) ───────── */
export function EmitirCartaModal({ obra, empresaId, empresaNombre, tipo, partidas, existente, onClose, onDone }) {
  const [cond, setCond] = useState(existente?.condiciones || '')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const importe = ({ item, oferta }) => oferta.precio_total != null ? Number(oferta.precio_total) : (item.tipo === 'material' && oferta.precio_unitario != null ? Number(oferta.precio_unitario) * Number(item.cantidad || 1) : null)
  const total = partidas.reduce((s, p) => s + (importe(p) || 0), 0)
  const nueva = existente?.estado === 'aceptado'
  async function emitir() {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('emitir_compromiso', { p_obra: obra.id, p_empresa: empresaId, p_tipo: tipo, p_condiciones: cond })
    if (error) { setErr(errMsg(error)); setBusy(false) } else onDone(data)
  }
  return (
    <Modal title={existente ? (nueva ? 'Nueva revisión de la carta' : 'Actualizar carta de compromiso') : 'Emitir carta de compromiso'} onClose={onClose} width={560}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-a" disabled={busy} onClick={emitir}>{busy ? 'Emitiendo…' : existente ? 'Emitir de nuevo' : 'Emitir carta'}</button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div style={{ background: '#f6f5f1', borderRadius: 10, padding: '10px 14px' }}>
          <b>{TITULO_CARTA[tipo]}</b> para <b>{empresaNombre}</b>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{partidas.map(p => <li key={p.item.id}>{p.item.nombre} <span style={{ color: 'var(--mut)' }}>{importe(p) != null ? '· ' + fmt(importe(p)) : '· según tarifa'}</span></li>)}</ul>
          {total > 0 && <div style={{ marginTop: 6 }}>Importe total: <b>{fmt(total)}</b></div>}
        </div>
        <Field label="Condiciones particulares (opcional)" hint="Forma y plazo de pago, penalizaciones, garantías, fecha de inicio… Aparecen en la carta.">
          <textarea className="inp" value={cond} onChange={e => setCond(e.target.value)} maxLength={4000} />
        </Field>
        <div className="hint">Los importes y plazos se toman de las ofertas adjudicadas; no se pueden modificar a mano. La empresa recibirá un aviso para aceptar o rechazar la carta.{nueva && ' La carta aceptada anterior se conserva y esta será una nueva revisión.'}</div>
        {err && <div role="alert" style={{ color: 'var(--red)', background: 'var(--red-l)', padding: '9px 12px', borderRadius: 10, fontWeight: 600 }}>{err}</div>}
      </div>
    </Modal>
  )
}

/* ───────── Lista con acciones (ambos lados) ───────── */
export function ListaCompromisos({ lista, user, toast, refresh, obras, vacio }) {
  const [valorar, setValorar] = useState(null)
  const [ver, setVer] = useState(null); const [aceptar, setAceptar] = useState(null); const [rechazar, setRechazar] = useState(null)
  const [motivo, setMotivo] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  async function responder(c, acepta) {
    if (!acepta && motivo.trim().length < 3) return setErr('Indica el motivo del rechazo.')
    setBusy(true)
    const { error } = await supabase.rpc('responder_compromiso', { p_id: c.id, p_acepta: acepta, p_motivo: motivo })
    setBusy(false)
    if (error) { setErr(errMsg(error)); toast(errMsg(error), 'error'); return false }
    toast(acepta ? 'Carta aceptada' : 'Carta rechazada y publicador avisado'); setRechazar(null); setAceptar(null); setMotivo(''); setErr(''); refresh(); return true
  }
  if (!lista.length) return vacio || null
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {lista.map(c => {
        const soyEmpresa = c.empresa_id === user.id
        const otro = soyEmpresa ? c.datos?.publicador?.nombre : c.datos?.empresa?.nombre
        return (
          <div key={c.id} className="card" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b>{TITULO_CARTA[c.tipo]}</b><EstadoChip estado={c.estado} />{c.revision > 1 && <span className="chip">rev. {c.revision}</span>}</div>
              <div className="hint" style={{ margin: '2px 0 0' }}>{c.numero} · {obras ? (obras.find(o => o.id === c.obra_id)?.titulo || c.datos?.obra?.titulo) : c.datos?.obra?.titulo} · {soyEmpresa ? 'de ' : 'para '}{otro} · {c.importe_total != null ? fmt(c.importe_total) : 'según tarifa'} · {timeAgo(c.updated_at)}</div>
              {c.estado === 'rechazado' && c.motivo_rechazo && <div style={{ color: 'var(--red)', fontSize: 13, marginTop: 3 }}>Motivo: {c.motivo_rechazo}</div>}
            </div>
            <button className="btn btn-sm" onClick={() => setVer(c)}>Ver carta</button>
            {c.estado === 'aceptado' && <button className="btn btn-sm" onClick={() => setValorar({ c, otro })}>Valorar a {otro}</button>}
            {soyEmpresa && c.estado === 'emitido' && <><button className="btn btn-sm btn-a" onClick={() => setAceptar(c)}>Aceptar</button><button className="btn btn-sm btn-d" onClick={() => { setRechazar(c); setMotivo(''); setErr('') }}>Rechazar</button></>}
          </div>
        )
      })}
      {ver && <CartaViewer c={ver} onClose={() => setVer(null)} />}
      {valorar && <ValorarModal carta={valorar.c} destino={valorar.otro} toast={toast} onClose={() => setValorar(null)} onDone={() => setValorar(null)} />}
      {aceptar && <Confirm title="Aceptar carta de compromiso" okText="Aceptar y comprometerme" text={<>Al aceptar te comprometes a ejecutar o servir las partidas de la carta <b>{aceptar.numero}</b> en las condiciones ofertadas. Quedarán registrados tu usuario, la fecha y la hora.</>}
        onCancel={() => setAceptar(null)} onOk={async () => { await responder(aceptar, true) }} />}
      {rechazar && <Modal title="Rechazar carta de compromiso" onClose={() => setRechazar(null)} width={460}
        footer={<><button className="btn" onClick={() => setRechazar(null)}>Cancelar</button><button className="btn btn-d" disabled={busy} onClick={() => responder(rechazar, false)}>{busy ? 'Enviando…' : 'Rechazar carta'}</button></>}>
        <Field label="Motivo del rechazo" req hint="El publicador lo verá y podrá corregir la carta."><textarea className="inp" autoFocus value={motivo} onChange={e => { setMotivo(e.target.value); setErr('') }} /></Field>
        {err && <div role="alert" style={{ color: 'var(--red)', fontWeight: 600, marginTop: 10 }}>{err}</div>}
      </Modal>}
    </div>
  )
}
