import { useState, useEffect, useRef } from 'react'
import { supabase } from './lib/supabase'
import { fmt, TIPOS, TIPO_LABEL, TIPO_COLOR, TIPOS_MAQUINA, Ic, TipoBadge, Field, FilePicker, uploadFiles, loadSheetJS, rid, slugify, num, goto, errMsg, fmtN } from './ui.jsx'

const DRAFT_KEY = 'obralicit_borrador_v1'
const itemVacio = (tipo = 'ejecucion') => ({ id: rid('I'), tipo, nombre: '', unidad: '', cantidad: '', descripcion: '', det: {} })
const capVacio = () => ({ id: rid('C'), nombre: '', items: [itemVacio()] })
const obraVacia = { titulo: '', ubicacion: '', descripcion: '', fecha_cierre: '', fecha_inicio: '', visibilidad: 'publica', invitados: '', resp_nombre: '', resp_email: '', resp_tel: '' }

function loadDraft() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') } catch { return null } }
function saveDraft(d) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) } catch {} }
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY) } catch {} }

const normTipo = t => {
  const s = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return s.startsWith('mat') ? 'material' : s.startsWith('maq') ? 'maquinaria' : 'ejecucion'
}

const PRESETS = {
  ejecucion: ['Mano de obra y medios auxiliares', 'Maquinaria necesaria', 'Materiales', 'Gestión de residuos', 'Seguridad y salud / PRL', 'Replanteo y control de calidad'],
  material: ['Transporte a obra', 'Descarga', 'Certificados de calidad', 'Corte o doblado a medida', 'IVA excluido'],
  maquinaria: ['Operador', 'Combustible', 'Transporte de ida y vuelta', 'Seguro', 'Mantenimiento durante el alquiler'],
}
export const parseReq = t => String(t || '').split('\n').map(x => x.trim().slice(0, 150)).filter(Boolean).slice(0, 15)

function PrecioRef({ item }) {
  const [r, setR] = useState(undefined)
  async function ver() {
    setR(null)
    const { data } = await supabase.rpc('precios_referencia', { p_tipo: item.tipo, p_nombre: item.nombre.trim(), p_unidad: item.unidad.trim() })
    setR(data?.[0] || false)
  }
  return <div>
    <button className="btn btn-sm" type="button" disabled={item.nombre.trim().length < 4 || r === null} onClick={ver}>{r === null ? 'Consultando…' : 'Ver precio de referencia'}</button>
    {r === false && <span className="hint" style={{ marginLeft: 8 }}>Todavía no hay datos suficientes para dar una referencia anónima (mínimo 3 obras y 3 empresas).</span>}
    {r && <span style={{ marginLeft: 8, fontSize: 13.5 }}>Adjudicado en {r.n_obras} obras: <b className="mono">{fmt(r.minimo)}</b> – <b className="mono">{fmt(r.maximo)}</b> · media <b className="mono">{fmt(r.media)}</b> {item.tipo === 'maquinaria' ? '/día' : item.unidad ? '/' + item.unidad : ''}</span>}
  </div>
}

function DetallesItem({ item, set }) {
  const d = item.det || {}
  const sd = (k, v) => set({ det: { ...d, [k]: v } })
  const inp = (k, ph, type = 'text') => <input className="inp" type={type} placeholder={ph} value={d[k] ?? ''} onChange={e => sd(k, e.target.value)} />
  return (
    <div style={{ display: 'grid', gap: 10, padding: '12px 0 4px' }}>
      <Field label="Qué debe incluir la oferta" hint="Un punto por línea (máx. 15). Cada empresa responderá si lo incluye, y podrás comparar todas con el mismo alcance.">
        <textarea className="inp" style={{ minHeight: 70 }} placeholder={'Mano de obra y medios auxiliares\nGestión de residuos'} value={item.reqTxt || ''} onChange={e => set({ reqTxt: e.target.value })} />
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
          {(PRESETS[item.tipo] || []).filter(x => !parseReq(item.reqTxt).includes(x)).map(x => <button key={x} type="button" className="tag-btn" onClick={() => set({ reqTxt: (item.reqTxt ? item.reqTxt.replace(/\s+$/, '') + '\n' : '') + x })}>+ {x}</button>)}
        </div>
      </Field>
      <PrecioRef item={item} />
      <Field label="Descripción"><textarea className="inp" style={{ minHeight: 60 }} value={item.descripcion} onChange={e => set({ descripcion: e.target.value })} /></Field>
      {item.tipo === 'ejecucion' && <div className="grid2"><Field label="Alcance">{inp('alcance', 'Qué incluye / excluye')}</Field><Field label="Plazo estimado (días)">{inp('plazo_estimado', '', 'number')}</Field></div>}
      {item.tipo === 'material' && <>
        <div className="grid2"><Field label="Especificación técnica">{inp('especificacion', 'Norma, dimensiones…')}</Field><Field label="Marca de referencia">{inp('marca')}</Field></div>
        <div className="grid2"><Field label="Calidad exigida">{inp('calidad', 'p. ej. B500SD')}</Field><Field label="Entrega requerida (días)">{inp('plazo_entrega', '', 'number')}</Field></div></>}
      {item.tipo === 'maquinaria' && <>
        <div className="grid2">
          <Field label="Tipo de máquina"><select className="inp" value={d.tipo_maquina ?? ''} onChange={e => sd('tipo_maquina', e.target.value)}><option value="">Selecciona…</option>{TIPOS_MAQUINA.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Modelo / capacidad">{inp('modelo', 'p. ej. 20 t')}</Field>
        </div>
        <div className="grid2"><Field label="Inicio del alquiler">{inp('fecha_inicio_alq', '', 'date')}</Field><Field label="Fin del alquiler">{inp('fecha_fin_alq', '', 'date')}</Field></div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={!!d.con_operador} onChange={e => sd('con_operador', e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Con operador</label>
          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={!!d.con_transporte} onChange={e => sd('con_transporte', e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Con transporte</label>
        </div>
        <div className="grid2"><Field label="Horas estimadas">{inp('horas_estimadas', '', 'number')}</Field><Field label="Condiciones especiales">{inp('condiciones_esp')}</Field></div></>}
    </div>
  )
}

export default function PublicarObra({ user, company, toast, refresh }) {
  const draft = useRef(loadDraft()).current
  const [step, setStep] = useState(0)
  const [obra, setObra] = useState(draft?.obra || obraVacia)
  const [caps, setCaps] = useState(draft?.caps || [capVacio()])
  const [vis, setVis] = useState(draft?.vis || { num: false, empresas: false })
  const [files, setFiles] = useState([])
  const [abiertoItem, setAbiertoItem] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [restaurado] = useState(!!draft)
  const fileRef = useRef()

  useEffect(() => {
    if (!obra.resp_nombre && !draft) setObra(o => ({ ...o, resp_nombre: company?.name || '' }))
  }, [])
  useEffect(() => { saveDraft({ obra, caps, vis }) }, [obra, caps, vis])

  const so = (k, v) => { setObra(o => ({ ...o, [k]: v })); setErr('') }
  const setCap = (id, p) => setCaps(cs => cs.map(c => c.id === id ? { ...c, ...p } : c))
  const setItem = (cid, iid, p) => setCaps(cs => cs.map(c => c.id === cid ? { ...c, items: c.items.map(i => i.id === iid ? { ...i, ...p } : i) } : c))
  const totalItems = caps.reduce((n, c) => n + c.items.length, 0)
  const porTipo = t => caps.reduce((n, c) => n + c.items.filter(i => i.tipo === t).length, 0)

  function validar(s) {
    if (s === 0) {
      if (obra.titulo.trim().length < 3) return 'Pon un nombre a la obra (mínimo 3 letras).'
      if (!obra.fecha_cierre) return 'Indica hasta cuándo se admiten ofertas.'
      if (new Date(obra.fecha_cierre + 'T23:59:59') < new Date()) return 'La fecha de cierre ya ha pasado.'
      if (obra.visibilidad === 'privada') {
        const em = obra.invitados.split(/[\s,;]+/).filter(Boolean)
        if (!em.length) return 'En una obra privada, añade al menos un email de empresa invitada.'
        if (em.some(x => !/^\S+@\S+\.\S+$/.test(x))) return 'Hay un email de invitación con formato incorrecto.'
      }
    }
    if (s === 1) {
      if (!caps.length) return 'Añade al menos un capítulo.'
      for (const c of caps) {
        if (!c.nombre.trim()) return 'Todos los capítulos necesitan nombre.'
        if (!c.items.length) return `El capítulo «${c.nombre}» no tiene ítems.`
        for (const i of c.items) if (!i.nombre.trim()) return `Hay un ítem sin nombre en «${c.nombre}».`
      }
    }
    return ''
  }
  function siguiente() { const e = validar(step); if (e) return setErr(e); setErr(''); setStep(step + 1); window.scrollTo(0, 0) }

  /* ── Excel ── */
  async function plantilla() {
    try {
      const X = await loadSheetJS()
      const ws = X.utils.aoa_to_sheet([
        ['Capítulo', 'Tipo (ejecución / material / maquinaria)', 'Nombre', 'Unidad', 'Cantidad', 'Descripción'],
        ['Movimiento de tierras', 'ejecución', 'Excavación en zanja', 'm3', 1200, 'Terreno medio'],
        ['Movimiento de tierras', 'maquinaria', 'Excavadora 20 t', 'día', 30, 'Con operador'],
        ['Estructura', 'material', 'Acero corrugado B500SD', 'kg', 25000, ''],
      ])
      ws['!cols'] = [{ wch: 26 }, { wch: 36 }, { wch: 34 }, { wch: 10 }, { wch: 10 }, { wch: 40 }]
      const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Ítems'); X.writeFile(wb, 'plantilla-obralicit.xlsx')
    } catch (e) { toast(errMsg(e), 'error') }
  }
  async function importar(ev) {
    const f = ev.target.files[0]; ev.target.value = ''
    if (!f) return
    try {
      const X = await loadSheetJS()
      const wb = X.read(await f.arrayBuffer(), { type: 'array' })
      const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).slice(1).filter(r => String(r[2]).trim())
      if (!rows.length) return toast('El Excel no tiene filas con nombre de ítem', 'error')
      const mapa = new Map()
      for (const r of rows) {
        const cn = String(r[0]).trim() || 'General'
        if (!mapa.has(cn)) mapa.set(cn, { id: rid('C'), nombre: cn, items: [] })
        mapa.get(cn).items.push({ id: rid('I'), tipo: normTipo(r[1]), nombre: String(r[2]).trim(), unidad: String(r[3]).trim(), cantidad: r[4] === '' ? '' : String(r[4]), descripcion: String(r[5] || '').trim(), det: {} })
      }
      const nuevos = [...mapa.values()]
      setCaps(cs => [...cs.filter(c => c.nombre.trim() || c.items.some(i => i.nombre.trim())), ...nuevos])
      toast(`Importados ${rows.length} ítems en ${nuevos.length} capítulos`)
    } catch (e) { toast('No se pudo leer el Excel: ' + errMsg(e), 'error') }
  }

  /* ── Publicar ── */
  async function publicar() {
    const e = validar(0) || validar(1); if (e) return setErr(e)
    setBusy(true); setErr('')
    const id = rid('O')
    try {
      const { error: eo } = await supabase.from('obras').insert([{
        id, slug: slugify(obra.titulo) + '-' + id.slice(1, 5), titulo: obra.titulo.trim(), empresa_id: user.id,
        descripcion: obra.descripcion.trim() || null, ubicacion: obra.ubicacion.trim() || null,
        fecha_cierre: obra.fecha_cierre, fecha_inicio: obra.fecha_inicio || null, visibilidad: obra.visibilidad,
        empresas_invitadas: obra.visibilidad === 'privada' ? obra.invitados.split(/[\s,;]+/).filter(Boolean).map(x => x.toLowerCase()) : [],
        responsable_nombre: obra.resp_nombre.trim() || null, responsable_email: obra.resp_email.trim() || null, responsable_telefono: obra.resp_tel.trim() || null,
        tags: [...new Set(caps.flatMap(c => c.items.map(i => TIPO_LABEL[i.tipo])))],
      }])
      if (eo) throw eo
      const { error: ec } = await supabase.from('capitulos').insert(caps.map((c, k) => ({ id: c.id, obra_id: id, nombre: c.nombre.trim(), orden: k })))
      if (ec) throw ec
      const rows = caps.flatMap(c => c.items.map((i, k) => {
        const d = i.det || {}
        return {
          id: i.id, obra_id: id, capitulo_id: c.id, tipo: i.tipo, nombre: i.nombre.trim(), descripcion: i.descripcion.trim() || null,
          unidad: i.unidad.trim() || null, cantidad: num(i.cantidad), orden: k,
          alcance: d.alcance || null, plazo_estimado: num(d.plazo_estimado),
          especificacion: d.especificacion || null, marca: d.marca || null, calidad: d.calidad || null, plazo_entrega: num(d.plazo_entrega),
          tipo_maquina: d.tipo_maquina || null, modelo: d.modelo || null, fecha_inicio_alq: d.fecha_inicio_alq || null, fecha_fin_alq: d.fecha_fin_alq || null,
          con_operador: !!d.con_operador, con_transporte: !!d.con_transporte, horas_estimadas: num(d.horas_estimadas), condiciones_esp: d.condiciones_esp || null,
          mostrar_num_ofertas: vis.num, mostrar_empresas: vis.empresas, requisitos: parseReq(i.reqTxt),
        }
      }))
      const { error: ei } = await supabase.from('items').insert(rows)
      if (ei) throw ei
      if (files.length) {
        const subidos = await uploadFiles(files, `obras/${id}`)
        const { error: ea } = await supabase.from('obras').update({ archivos: subidos }).eq('id', id)
        if (ea) throw ea
      }
      let avisadas = 0
      try { const { data } = await supabase.rpc('avisar_obra', { p_obra: id }); avisadas = data || 0 } catch {}
      clearDraft(); await refresh()
      toast(avisadas > 0 ? `Obra publicada. Hemos avisado a ${avisadas} ${avisadas === 1 ? 'empresa' : 'empresas'} del sector` : 'Obra publicada'); goto('#/obra/' + id)
    } catch (x) {
      await supabase.from('obras').delete().eq('id', id)
      setErr('No se ha publicado: ' + errMsg(x)); setBusy(false)
    }
  }

  const pasos = ['Datos de la obra', 'Capítulos e ítems', 'Visibilidad', 'Revisar']

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '22px 20px 90px' }} className="pad-m">
      <button className="btn btn-sm" onClick={() => goto('#/')} style={{ marginBottom: 14 }}><Ic n="back" s={14} /> Cancelar</button>
      <h1 style={{ fontSize: 28, marginBottom: 4 }}>Publicar obra</h1>
      {restaurado && <div className="hint" style={{ marginBottom: 10 }}>Hemos recuperado tu borrador. <button onClick={() => { clearDraft(); setObra(obraVacia); setCaps([capVacio()]); setVis({ num: false, empresas: false }); setStep(0) }} style={{ background: 'none', border: 'none', color: 'var(--acc-d)', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>Empezar de cero</button></div>}

      <ol style={{ display: 'flex', gap: 6, listStyle: 'none', padding: 0, margin: '14px 0 20px', flexWrap: 'wrap' }}>
        {pasos.map((p, k) => (
          <li key={p}><button disabled={k > step} onClick={() => setStep(k)} className="tag-btn" style={{ background: k === step ? 'var(--ink)' : k < step ? 'var(--grn-l)' : '#fff', color: k === step ? '#fff' : 'inherit', cursor: k > step ? 'default' : 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            {k < step ? <Ic n="check" s={13} /> : <b>{k + 1}</b>} {p}</button></li>
        ))}
      </ol>

      <div className="card" style={{ padding: 22 }}>
        {step === 0 && (
          <div style={{ display: 'grid', gap: 16 }}>
            <Field label="Nombre de la obra" req><input className="inp" autoFocus value={obra.titulo} onChange={e => so('titulo', e.target.value)} placeholder="p. ej. Cimentación nave logística Getafe" /></Field>
            <div className="grid2">
              <Field label="Ubicación"><input className="inp" value={obra.ubicacion} onChange={e => so('ubicacion', e.target.value)} placeholder="Municipio, provincia" /></Field>
              <Field label="Inicio previsto de la obra"><input className="inp" type="date" value={obra.fecha_inicio} onChange={e => so('fecha_inicio', e.target.value)} /></Field>
            </div>
            <Field label="Se admiten ofertas hasta" req><input className="inp" type="date" style={{ maxWidth: 220 }} min={new Date().toISOString().slice(0, 10)} value={obra.fecha_cierre} onChange={e => so('fecha_cierre', e.target.value)} /></Field>
            <Field label="Descripción"><textarea className="inp" value={obra.descripcion} onChange={e => so('descripcion', e.target.value)} placeholder="Alcance general, condiciones de contratación, forma de pago…" /></Field>
            <div className="grid3">
              <Field label="Responsable de compras"><input className="inp" value={obra.resp_nombre} onChange={e => so('resp_nombre', e.target.value)} /></Field>
              <Field label="Email del responsable"><input className="inp" type="email" value={obra.resp_email} onChange={e => so('resp_email', e.target.value)} /></Field>
              <Field label="Teléfono"><input className="inp" type="tel" value={obra.resp_tel} onChange={e => so('resp_tel', e.target.value)} /></Field>
            </div>
            <Field label="Quién puede ver la obra">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className={'tag-btn' + (obra.visibilidad === 'publica' ? ' on' : '')} onClick={() => so('visibilidad', 'publica')}>Pública: cualquier empresa registrada</button>
                <button type="button" className={'tag-btn' + (obra.visibilidad === 'privada' ? ' on' : '')} onClick={() => so('visibilidad', 'privada')}><Ic n="lock" s={12} /> Privada: solo empresas invitadas</button>
              </div>
            </Field>
            {obra.visibilidad === 'privada' && <Field label="Emails de las empresas invitadas" hint="Separados por coma o salto de línea. Deben coincidir con el email con el que se registraron.">
              <textarea className="inp" value={obra.invitados} onChange={e => so('invitados', e.target.value)} placeholder="compras@empresa.es, obras@otra.com" /></Field>}
            <Field label="Documentación de la obra" hint="Pliegos, planos, mediciones. Solo la ven quienes tienen acceso a la obra.">
              <FilePicker pending={files} onChange={setFiles} max={25 * 1048576} />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
              <button className="btn btn-sm" onClick={plantilla}><Ic n="dl" s={14} /> Descargar plantilla Excel</button>
              <button className="btn btn-sm" onClick={() => fileRef.current.click()}><Ic n="up" s={14} /> Importar Excel</button>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={importar} />
              <span className="hint" style={{ margin: 0 }}>{totalItems} ítems en {caps.length} capítulos</span>
            </div>
            {caps.map((c, ci) => (
              <div key={c.id} style={{ border: '1px solid var(--line)', borderRadius: 12, marginBottom: 14, overflow: 'hidden' }}>
                <div style={{ display: 'flex', gap: 8, padding: 10, background: '#faf9f5', borderBottom: '1px solid var(--line)' }}>
                  <input className="inp" aria-label="Nombre del capítulo" style={{ fontWeight: 700, fontFamily: 'Syne' }} placeholder={`Capítulo ${ci + 1}: p. ej. Movimiento de tierras`} value={c.nombre} onChange={e => setCap(c.id, { nombre: e.target.value })} />
                  <button className="btn btn-sm btn-d" aria-label="Eliminar capítulo" disabled={caps.length === 1} onClick={() => setCaps(cs => cs.filter(x => x.id !== c.id))}><Ic n="trash" s={14} /></button>
                </div>
                <div style={{ padding: 10 }}>
                  {c.items.map(i => (
                    <div key={i.id} style={{ borderLeft: `4px solid ${TIPO_COLOR[i.tipo].fg}`, background: '#fff', border: '1px solid var(--line)', borderLeftWidth: 4, borderLeftColor: TIPO_COLOR[i.tipo].fg, borderRadius: 8, padding: 10, marginBottom: 8 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '130px minmax(160px,1fr) 90px 80px auto', gap: 8, alignItems: 'center' }} className="item-grid">
                        <select className="inp" aria-label="Tipo de ítem" value={i.tipo} onChange={e => setItem(c.id, i.id, { tipo: e.target.value, det: {} })}>{TIPOS.map(t => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select>
                        <input className="inp" aria-label="Nombre del ítem" placeholder="Nombre del ítem" value={i.nombre} onChange={e => setItem(c.id, i.id, { nombre: e.target.value })} />
                        <input className="inp mono" aria-label="Cantidad" inputMode="decimal" placeholder="Cant." value={i.cantidad} onChange={e => setItem(c.id, i.id, { cantidad: e.target.value })} />
                        <input className="inp" aria-label="Unidad" placeholder="Ud." value={i.unidad} onChange={e => setItem(c.id, i.id, { unidad: e.target.value })} />
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-sm" onClick={() => setAbiertoItem(abiertoItem === i.id ? null : i.id)}>{abiertoItem === i.id ? 'Cerrar' : 'Detalles'}</button>
                          <button className="btn btn-sm btn-d" aria-label="Eliminar ítem" disabled={c.items.length === 1} onClick={() => setCap(c.id, { items: c.items.filter(x => x.id !== i.id) })}><Ic n="x" s={13} /></button>
                        </div>
                      </div>
                      {abiertoItem === i.id && <DetallesItem item={i} set={p => setItem(c.id, i.id, p)} />}
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {TIPOS.map(t => <button key={t} className="btn btn-sm" onClick={() => setCap(c.id, { items: [...c.items, itemVacio(t)] })}><Ic n="plus" s={13} /> {TIPO_LABEL[t]}</button>)}
                  </div>
                </div>
              </div>
            ))}
            <button className="btn" onClick={() => setCaps(cs => [...cs, capVacio()])}><Ic n="plus" s={14} /> Añadir capítulo</button>
            <style>{`@media(max-width:760px){.item-grid{grid-template-columns:1fr 1fr!important}}`}</style>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>Las ofertas son ciegas</h3>
              <p style={{ color: 'var(--ink2)', maxWidth: 600 }}>Solo tú (y el administrador) veréis precios, empresas y ofertas recibidas. Las demás empresas nunca ven precios. Decide qué más pueden ver; podrás cambiarlo ítem a ítem después.</p>
              <p style={{ color: 'var(--ink2)', maxWidth: 600, marginTop: 8 }}>Al publicar, avisamos a las empresas cuya actividad y zona encajan con tus partidas: subcontratas para ejecución, proveedores para material y alquiladores para maquinaria. En obras privadas, solo a las invitadas.</p>
            </div>
            {[['num', 'Mostrar cuántas ofertas lleva cada ítem', 'Ayuda a las empresas a saber si merece la pena ofertar.'], ['empresas', 'Mostrar qué empresas han ofertado', 'Aparece el nombre de la empresa, nunca su precio.']].map(([k, t, h]) => (
              <label key={k} className="card" style={{ display: 'flex', gap: 12, padding: 16, cursor: 'pointer', alignItems: 'flex-start', borderColor: vis[k] ? 'var(--ink)' : 'var(--line)' }}>
                <input type="checkbox" checked={vis[k]} onChange={e => setVis(v => ({ ...v, [k]: e.target.checked }))} style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--acc)' }} />
                <span><b>{t}</b><div className="hint" style={{ marginTop: 2 }}>{h}</div></span>
              </label>
            ))}
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <h2 style={{ fontSize: 24 }}>{obra.titulo}</h2>
              <div style={{ color: 'var(--ink2)' }}>{obra.ubicacion || 'Sin ubicación'} · cierre {new Date(obra.fecha_cierre).toLocaleDateString('es-ES')} · {obra.visibilidad === 'privada' ? 'privada' : 'pública'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{TIPOS.map(t => porTipo(t) > 0 && <span key={t} className="chip" style={{ background: TIPO_COLOR[t].bg, color: TIPO_COLOR[t].fg }}>{porTipo(t)} {TIPO_LABEL[t].toLowerCase()}</span>)}</div>
            {caps.map(c => (
              <div key={c.id}><b style={{ fontFamily: 'Syne' }}>{c.nombre}</b>
                <ul style={{ margin: '4px 0 0', paddingLeft: 20, color: 'var(--ink2)' }}>{c.items.map(i => <li key={i.id}>{i.nombre} <span style={{ color: 'var(--mut)' }}>{i.cantidad && `· ${fmtN(num(i.cantidad) || 0)} ${i.unidad}`}</span> <TipoBadge tipo={i.tipo} /></li>)}</ul></div>
            ))}
            <div className="hint">Ofertas ciegas · nº de ofertas {vis.num ? 'visible' : 'oculto'} · empresas {vis.empresas ? 'visibles' : 'ocultas'} · {files.length} archivos adjuntos</div>
          </div>
        )}

        {err && <div role="alert" style={{ marginTop: 16, color: 'var(--red)', background: 'var(--red-l)', padding: '10px 14px', borderRadius: 10, fontWeight: 600 }}>{err}</div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" disabled={step === 0 || busy} onClick={() => { setStep(step - 1); setErr('') }}><Ic n="back" s={14} /> Atrás</button>
          {step < 3 ? <button className="btn btn-p" onClick={siguiente}>Continuar</button>
            : <button className="btn btn-a btn-lg" disabled={busy} onClick={publicar}>{busy ? 'Publicando…' : 'Publicar obra'}</button>}
        </div>
      </div>
    </div>
  )
}
