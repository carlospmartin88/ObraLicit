import { useState, useEffect, useMemo } from 'react'
import { supabase } from './lib/supabase'
import {
  EMPRESA_TIPOS, TIPOS_MAQUINA, ZONAS, TIPOS, TIPO_LABEL, fmt, fmtN, timeAgo, goto, errMsg, estadoEfectivo, daysLeft,
  Ic, Field, Empty, Confirm, EstadoChip, TipoBadge, Spinner,
} from './ui.jsx'
import { ListaCompromisos } from './Compromisos.jsx'
import { Documentacion, VerificarDocs, useConfianza, useAvisoDocs, Verificada, Reputacion } from './Confianza.jsx'

const rolesDe = c => (c?.role || '').split(',').map(x => x.trim()).filter(Boolean)
const etiquetaRol = r => (EMPRESA_TIPOS.find(([k]) => k === r) || [r, r])[1]

/* ───────── Notificaciones ───────── */
export function PanelNotifs({ user, onClose, onRead, toast }) {
  const [list, setList] = useState(null)
  useEffect(() => {
    let vivo = true
    supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => { if (vivo) setList(data || []) })
    return () => { vivo = false }
  }, [user.id])

  async function abrir(n) {
    if (!n.leida) {
      await supabase.from('notifications').update({ leida: true }).eq('id', n.id)
      setList(l => l.map(x => x.id === n.id ? { ...x, leida: true } : x)); onRead()
    }
    onClose()
    if (n.data?.obra_id) goto('#/obra/' + n.data.obra_id)
    else if (n.tipo === 'seguidor') goto('#/perfil/red')
  }
  async function leerTodas() {
    await supabase.from('notifications').update({ leida: true }).eq('user_id', user.id).eq('leida', false)
    setList(l => l.map(x => ({ ...x, leida: true }))); onRead()
  }
  const sinLeer = (list || []).filter(n => !n.leida).length
  return (
    <div onMouseDown={e => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(20,19,13,.35)', zIndex: 400 }}>
      <aside aria-label="Notificaciones" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 'min(420px,100vw)', background: '#fff', display: 'flex', flexDirection: 'column', boxShadow: '-12px 0 40px rgba(0,0,0,.15)' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: 18, flex: 1 }}>Notificaciones {sinLeer > 0 && <span className="chip" style={{ background: 'var(--acc)', color: '#fff' }}>{sinLeer}</span>}</h3>
          {sinLeer > 0 && <button className="btn btn-sm" onClick={leerTodas}>Marcar todas como leídas</button>}
          <button className="btn btn-sm" style={{ width: 32, padding: 0 }} onClick={onClose} aria-label="Cerrar"><Ic n="x" s={15} /></button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {list === null ? <div style={{ padding: 30, textAlign: 'center' }}><Spinner /></div>
            : !list.length ? <Empty icon="bell" title="Sin notificaciones" text="Aquí aparecerán las ofertas recibidas, rechazos, adjudicaciones y solicitudes de seguimiento." />
              : list.map(n => (
                <button key={n.id} onClick={() => abrir(n)} className="row-h" style={{ display: 'block', width: '100%', textAlign: 'left', padding: '13px 20px', border: 'none', borderBottom: '1px solid var(--line)', background: n.leida ? '#fff' : 'var(--acc-l)', cursor: 'pointer' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}><b>{n.titulo}</b><span className="hint" style={{ margin: 0, whiteSpace: 'nowrap' }}>{timeAgo(n.created_at)}</span></div>
                  {n.mensaje && <div style={{ color: 'var(--ink2)', fontSize: 14 }}>{n.mensaje}</div>}
                  {n.data?.obra_id && <div style={{ fontSize: 12.5, color: 'var(--acc-d)', marginTop: 3, fontWeight: 600 }}>Ver obra</div>}
                </button>
              ))}
        </div>
      </aside>
    </div>
  )
}

/* ───────── Mensajes ───────── */
export function Mensajes({ user, company, initialTarget, onClose, onRead }) {
  const [msgs, setMsgs] = useState(null)
  const [conv, setConv] = useState(initialTarget || null)
  const [texto, setTexto] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let vivo = true
    supabase.from('messages').select('*').or(`from_user_id.eq.${user.id},to_user_id.eq.${user.id}`).order('created_at', { ascending: true })
      .then(({ data }) => { if (vivo) setMsgs(data || []) })
    const ch = supabase.channel('msgs-' + user.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => {
      if (p.new.to_user_id === user.id || p.new.from_user_id === user.id) setMsgs(prev => (prev || []).some(m => m.id === p.new.id) ? prev : [...(prev || []), p.new])
    }).subscribe()
    return () => { vivo = false; supabase.removeChannel(ch) }
  }, [user.id])

  const convs = useMemo(() => {
    const m = {}
    for (const x of msgs || []) {
      const otro = x.from_user_id === user.id ? x.to_user_id : x.from_user_id
      const nombre = x.from_user_id === user.id ? x.to_empresa : x.from_empresa
      if (!m[otro]) m[otro] = { id: otro, name: nombre || 'Empresa', msgs: [] }
      m[otro].msgs.push(x)
    }
    if (initialTarget && !m[initialTarget.id]) m[initialTarget.id] = { id: initialTarget.id, name: initialTarget.name, msgs: [] }
    return Object.values(m).sort((a, b) => new Date(b.msgs.at(-1)?.created_at || Date.now()) - new Date(a.msgs.at(-1)?.created_at || Date.now()))
  }, [msgs, user.id, initialTarget])

  async function abrir(c) {
    setConv(c)
    const sin = (msgs || []).filter(m => m.from_user_id === c.id && m.to_user_id === user.id && !m.leido)
    if (sin.length) {
      await supabase.from('messages').update({ leido: true }).eq('to_user_id', user.id).eq('from_user_id', c.id).eq('leido', false)
      setMsgs(p => p.map(m => m.from_user_id === c.id && m.to_user_id === user.id ? { ...m, leido: true } : m)); onRead()
    }
  }
  useEffect(() => { if (conv && msgs) { const c = convs.find(x => x.id === conv.id); if (c && c.msgs.some(m => m.to_user_id === user.id && !m.leido)) abrir(c) } }, [msgs?.length])

  async function enviar() {
    const t = texto.trim(); if (!t || !conv || busy) return
    setBusy(true)
    const { data, error } = await supabase.from('messages').insert([{ from_user_id: user.id, to_user_id: conv.id, from_empresa: company?.name, to_empresa: conv.name, asunto: 'Mensaje', contenido: t }]).select().single()
    if (!error && data) setMsgs(p => p.some(m => m.id === data.id) ? p : [...p, data]); else if (error) alert(errMsg(error))
    setTexto(''); setBusy(false)
  }
  const actual = conv ? convs.find(c => c.id === conv.id) || { ...conv, msgs: [] } : null

  return (
    <div onMouseDown={e => e.target === e.currentTarget && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(20,19,13,.35)', zIndex: 400 }}>
      <aside aria-label="Mensajes" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 'min(720px,100vw)', background: '#fff', display: 'flex', flexDirection: 'column', boxShadow: '-12px 0 40px rgba(0,0,0,.15)' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
          {actual && <button className="btn btn-sm show-m" onClick={() => setConv(null)} aria-label="Volver"><Ic n="back" s={14} /></button>}
          <h3 style={{ fontSize: 18, flex: 1 }}>{actual ? actual.name : 'Mensajes'}</h3>
          <button className="btn btn-sm" style={{ width: 32, padding: 0 }} onClick={onClose} aria-label="Cerrar"><Ic n="x" s={15} /></button>
        </div>
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          <div className={actual ? 'hide-m' : ''} style={{ width: 250, minWidth: 250, borderRight: '1px solid var(--line)', overflowY: 'auto', flex: actual ? undefined : 1 }}>
            {msgs === null ? <div style={{ padding: 24, textAlign: 'center' }}><Spinner /></div>
              : !convs.length ? <Empty icon="msg" title="Sin conversaciones" text="Escribe a una empresa desde el directorio." />
                : convs.map(c => {
                  const sin = c.msgs.filter(m => m.to_user_id === user.id && !m.leido).length
                  return <button key={c.id} onClick={() => abrir(c)} className="row-h" style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 16px', border: 'none', borderBottom: '1px solid var(--line)', background: actual?.id === c.id ? '#f1efe8' : '#fff', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</b>{sin > 0 && <span className="chip" style={{ background: 'var(--acc)', color: '#fff' }}>{sin}</span>}</div>
                    <div className="hint" style={{ margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.msgs.at(-1)?.contenido || 'Nueva conversación'}</div>
                  </button>
                })}
          </div>
          {actual ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }} ref={el => el && (el.scrollTop = el.scrollHeight)}>
                {!actual.msgs.length && <div className="hint" style={{ textAlign: 'center', marginTop: 30 }}>Escribe el primer mensaje a {actual.name}.</div>}
                {actual.msgs.map(m => {
                  const mio = m.from_user_id === user.id
                  return <div key={m.id} style={{ alignSelf: mio ? 'flex-end' : 'flex-start', maxWidth: '82%', background: mio ? 'var(--ink)' : '#f1efe8', color: mio ? '#fff' : 'var(--ink)', padding: '8px 13px', borderRadius: 14, whiteSpace: 'pre-wrap' }}>
                    {m.contenido}<div style={{ fontSize: 11, opacity: .6, marginTop: 2 }}>{timeAgo(m.created_at)}</div></div>
                })}
              </div>
              <form onSubmit={e => { e.preventDefault(); enviar() }} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--line)' }}>
                <input className="inp" autoFocus placeholder="Escribe un mensaje…" value={texto} onChange={e => setTexto(e.target.value)} />
                <button className="btn btn-a" disabled={!texto.trim() || busy} aria-label="Enviar"><Ic n="send" s={16} /></button>
              </form>
            </div>
          ) : <div className="hide-m" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--mut)' }}>Selecciona una conversación</div>}
        </div>
      </aside>
      <style>{`.show-m{display:none}@media(max-width:760px){.show-m{display:inline-flex}}`}</style>
    </div>
  )
}

/* ───────── Seguidores ───────── */
function Seguidores({ user, toast }) {
  const [pend, setPend] = useState([]); const [sigo, setSigo] = useState([]); const [meSiguen, setMeSiguen] = useState([])
  const cargar = () => supabase.from('follows').select('*').or(`follower_id.eq.${user.id},following_id.eq.${user.id}`).then(({ data }) => {
    const d = data || []
    setPend(d.filter(f => f.following_id === user.id && f.estado === 'pendiente'))
    setMeSiguen(d.filter(f => f.following_id === user.id && f.estado === 'confirmado'))
    setSigo(d.filter(f => f.follower_id === user.id))
  })
  useEffect(() => { cargar() }, [])
  async function responder(f, ok) {
    const { error } = ok ? await supabase.from('follows').update({ estado: 'confirmado' }).eq('id', f.id) : await supabase.from('follows').delete().eq('id', f.id)
    if (error) return toast(errMsg(error), 'error'); toast(ok ? 'Seguidor confirmado' : 'Solicitud rechazada'); cargar()
  }
  async function dejar(f) { const { error } = await supabase.from('follows').delete().eq('id', f.id); if (error) return toast(errMsg(error), 'error'); cargar() }
  const Lista = ({ t, l, render, vacio }) => (
    <div className="card" style={{ marginBottom: 14 }}>
      <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--line)', fontFamily: 'Syne', fontWeight: 700 }}>{t} <span className="chip">{l.length}</span></div>
      {l.length ? l.map(render) : <div className="hint" style={{ padding: '14px 18px', margin: 0 }}>{vacio}</div>}
    </div>
  )
  return <>
    <Lista t="Solicitudes pendientes" l={pend} vacio="Nadie ha pedido seguirte." render={f => (
      <div key={f.id} style={{ padding: '10px 18px', display: 'flex', gap: 8, alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
        <b style={{ flex: 1 }}>{f.follower_name}</b><button className="btn btn-sm btn-a" onClick={() => responder(f, true)}>Aceptar</button><button className="btn btn-sm" onClick={() => responder(f, false)}>Rechazar</button></div>)} />
    <Lista t="Te siguen" l={meSiguen} vacio="Aún no tienes seguidores confirmados." render={f => (
      <div key={f.id} style={{ padding: '10px 18px', display: 'flex', gap: 8, alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
        <b style={{ flex: 1 }}>{f.follower_name}</b><button className="btn btn-sm btn-d" onClick={() => dejar(f)}>Quitar</button></div>)} />
    <Lista t="Sigues a" l={sigo} vacio="No sigues a ninguna empresa. Búscalas en el directorio." render={f => (
      <div key={f.id} style={{ padding: '10px 18px', display: 'flex', gap: 8, alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
        <b style={{ flex: 1 }}>{f.following_name}</b><EstadoChip estado={f.estado === 'confirmado' ? 'abierta' : 'pendiente'} /><button className="btn btn-sm" onClick={() => dejar(f)}>Dejar de seguir</button></div>)} />
  </>
}

/* ───────── Directorio de empresas ───────── */
export function Directorio({ user, company, toast, onMensaje }) {
  const [emp, setEmp] = useState(null)
  const [follows, setFollows] = useState({})
  const [q, setQ] = useState(''); const [rol, setRol] = useState(''); const [zona, setZona] = useState('')
  const [maq, setMaq] = useState(''); const [conOp, setConOp] = useState(false); const [conTr, setConTr] = useState(false)

  const conf = useConfianza((emp || []).map(e => e.id))
  useEffect(() => {
    supabase.from('companies').select('*').order('name').then(({ data }) => setEmp(data || []))
    supabase.from('follows').select('*').eq('follower_id', user.id).then(({ data }) => setFollows(Object.fromEntries((data || []).map(f => [f.following_id, f.estado]))))
  }, [user.id])

  async function seguir(e) {
    if (follows[e.id]) {
      const { error } = await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', e.id)
      if (error) return toast(errMsg(error), 'error'); setFollows(f => { const n = { ...f }; delete n[e.id]; return n })
    } else {
      const { error } = await supabase.from('follows').insert([{ follower_id: user.id, following_id: e.id }])
      if (error) return toast(errMsg(error), 'error'); setFollows(f => ({ ...f, [e.id]: 'pendiente' })); toast('Solicitud enviada. La empresa debe confirmarla.')
    }
  }
  const esMaq = rol === 'maquinaria'
  const lista = (emp || []).filter(e => e.id !== user.id && !/admin/.test(e.role || '')).filter(e => {
    const s = q.trim().toLowerCase()
    if (s && !(e.name || '').toLowerCase().includes(s) && !(e.descripcion || '').toLowerCase().includes(s)) return false
    if (rol && !rolesDe(e).includes(rol)) return false
    if (zona && !(e.zonas || []).includes(zona) && !(e.zonas || []).includes('Toda España')) return false
    if (esMaq && maq && !(e.especialidades || []).includes(maq)) return false
    if (esMaq && conOp && !e.con_operador) return false
    if (esMaq && conTr && !e.con_transporte) return false
    return true
  })
  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '22px 20px 80px' }} className="pad-m">
      <h1 style={{ fontSize: 28, marginBottom: 14 }}>Directorio de empresas</h1>
      <div className="card" style={{ padding: 14, marginBottom: 16, display: 'grid', gap: 10 }}>
        <div className="grid3">
          <input className="inp" placeholder="Buscar por nombre o descripción" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" />
          <select className="inp" value={rol} onChange={e => setRol(e.target.value)} aria-label="Tipo de empresa"><option value="">Todos los tipos</option>{EMPRESA_TIPOS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select className="inp" value={zona} onChange={e => setZona(e.target.value)} aria-label="Zona"><option value="">Cualquier zona</option>{ZONAS.map(z => <option key={z}>{z}</option>)}</select>
        </div>
        {esMaq && <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="inp" style={{ maxWidth: 220 }} value={maq} onChange={e => setMaq(e.target.value)} aria-label="Tipo de máquina"><option value="">Cualquier máquina</option>{TIPOS_MAQUINA.map(t => <option key={t}>{t}</option>)}</select>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={conOp} onChange={e => setConOp(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Con operador</label>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={conTr} onChange={e => setConTr(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Con transporte</label>
        </div>}
      </div>
      {emp === null ? <div style={{ textAlign: 'center', padding: 40 }}><Spinner /></div>
        : !lista.length ? <Empty icon="users" title="Ninguna empresa coincide" text="Prueba con menos filtros." />
          : <div className="grid2">{lista.map(e => (
            <div key={e.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><b style={{ fontFamily: 'Syne', fontSize: 16 }}>{e.name}</b><Verificada conf={conf[e.id]} compacto /></div>
              <Reputacion conf={conf[e.id]} />
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', margin: '6px 0' }}>{rolesDe(e).map(r => <span key={r} className="chip">{etiquetaRol(r)}</span>)}</div>
              {e.descripcion && <p style={{ margin: '4px 0 8px', color: 'var(--ink2)', fontSize: 14 }}>{e.descripcion}</p>}
              {e.zonas?.length > 0 && <div className="hint" style={{ margin: '0 0 3px' }}><Ic n="pin" s={12} /> {e.zonas.join(', ')}</div>}
              {rolesDe(e).includes('maquinaria') && <div className="hint" style={{ margin: '0 0 3px' }}>{(e.especialidades || []).join(', ')}{e.con_operador ? ' · con operador' : ''}{e.con_transporte ? ' · con transporte' : ''}</div>}
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button className={'btn btn-sm' + (follows[e.id] ? '' : ' btn-p')} onClick={() => seguir(e)}>{follows[e.id] === 'confirmado' ? 'Siguiendo' : follows[e.id] === 'pendiente' ? 'Solicitud enviada' : 'Seguir'}</button>
                <button className="btn btn-sm" onClick={() => onMensaje({ id: e.id, name: e.name })}><Ic n="msg" s={13} /> Mensaje</button>
              </div>
            </div>))}</div>}
    </div>
  )
}

/* ───────── Perfil ───────── */
function EditarPerfil({ company, toast, onSaved }) {
  const [f, setF] = useState({
    name: company?.name || '', telefono: company?.telefono || '', descripcion: company?.descripcion || '', web: company?.web || '',
    roles: rolesDe(company), zonas: company?.zonas || [], especialidades: company?.especialidades || [],
    con_operador: !!company?.con_operador, con_transporte: !!company?.con_transporte, flota: company?.flota || '',
    avisos: company?.avisos !== false, avisos_tipos: company?.avisos_tipos || [],
  })
  const [busy, setBusy] = useState(false)
  const tog = (k, v) => setF(p => ({ ...p, [k]: p[k].includes(v) ? p[k].filter(x => x !== v) : [...p[k], v] }))
  async function guardar() {
    if (f.name.trim().length < 2) return toast('El nombre de la empresa es obligatorio', 'error')
    if (!f.roles.length) return toast('Elige al menos un tipo de empresa', 'error')
    setBusy(true)
    const upd = { name: f.name.trim(), telefono: f.telefono.trim(), descripcion: f.descripcion.trim() || null, web: f.web.trim() || null, role: f.roles.join(','), zonas: f.zonas, especialidades: f.especialidades, con_operador: f.con_operador, con_transporte: f.con_transporte, flota: f.flota.trim() || null, avisos: f.avisos, avisos_tipos: f.avisos_tipos }
    const { error } = await supabase.from('companies').update(upd).eq('id', company.id)
    setBusy(false)
    if (error) return toast(errMsg(error), 'error'); onSaved(upd); toast('Perfil guardado')
  }
  const esMaq = f.roles.includes('maquinaria')
  return (
    <div className="card" style={{ padding: 20, display: 'grid', gap: 16 }}>
      <div className="grid2">
        <Field label="Nombre de la empresa" req><input className="inp" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Teléfono"><input className="inp" type="tel" value={f.telefono} onChange={e => setF({ ...f, telefono: e.target.value })} /></Field>
      </div>
      <Field label="CIF" hint="No se puede cambiar una vez registrado."><input className="inp" disabled value={company?.cif || ''} /></Field>
      <Field label="Tipo de empresa" req>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{EMPRESA_TIPOS.map(([k, v]) => <button type="button" key={k} className={'tag-btn' + (f.roles.includes(k) ? ' on' : '')} onClick={() => tog('roles', k)}>{v}</button>)}</div>
      </Field>
      <Field label="Descripción"><textarea className="inp" value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} placeholder="A qué se dedica la empresa" /></Field>
      <Field label="Web"><input className="inp" value={f.web} onChange={e => setF({ ...f, web: e.target.value })} placeholder="https://" /></Field>
      <Field label="Zonas de trabajo"><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{ZONAS.map(z => <button type="button" key={z} className={'tag-btn' + (f.zonas.includes(z) ? ' on' : '')} onClick={() => tog('zonas', z)}>{z}</button>)}</div></Field>
      {esMaq && <>
        <Field label="Maquinaria que alquilas"><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{TIPOS_MAQUINA.map(z => <button type="button" key={z} className={'tag-btn' + (f.especialidades.includes(z) ? ' on' : '')} onClick={() => tog('especialidades', z)}>{z}</button>)}</div></Field>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.con_operador} onChange={e => setF({ ...f, con_operador: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Ofrezco operador</label>
          <label style={{ display: 'flex', gap: 7, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.con_transporte} onChange={e => setF({ ...f, con_transporte: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Ofrezco transporte</label>
        </div>
        <Field label="Flota"><input className="inp" value={f.flota} onChange={e => setF({ ...f, flota: e.target.value })} placeholder="p. ej. 12 excavadoras, 4 grúas torre" /></Field></>}
      <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16, display: 'grid', gap: 10 }}>
        <b style={{ fontFamily: 'Syne', fontSize: 16 }}>Avisos de obras nuevas</b>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.avisos} onChange={e => setF({ ...f, avisos: e.target.checked })} style={{ width: 17, height: 17, accentColor: 'var(--acc)' }} /> Avisarme cuando se publique una obra que encaje conmigo</label>
        {f.avisos && <Field label="Partidas que me interesan" hint="Si no eliges ninguna, usamos tu tipo de empresa: subcontrata → ejecución, proveedor → material, alquiler → maquinaria. Las constructoras solo reciben avisos si eligen tipos aquí. Filtramos también por tus zonas de trabajo.">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{TIPOS.map(t => <button type="button" key={t} className={'tag-btn' + (f.avisos_tipos.includes(t) ? ' on' : '')} aria-pressed={f.avisos_tipos.includes(t)} onClick={() => tog('avisos_tipos', t)}>{TIPO_LABEL[t]}</button>)}</div></Field>}
      </div>
      <div><button className="btn btn-p" disabled={busy} onClick={guardar}>{busy ? 'Guardando…' : 'Guardar cambios'}</button></div>
    </div>
  )
}

function StatsAdmin({ obras, ofertas, items }) {
  const [empresas, setEmpresas] = useState(null)
  useEffect(() => { supabase.from('companies').select('id,name,role,created_at').then(({ data }) => setEmpresas(data || [])) }, [])
  const K = ({ n, t }) => <div className="card" style={{ padding: 16 }}><div style={{ fontFamily: 'Syne', fontSize: 28, fontWeight: 800 }}>{n}</div><div className="hint" style={{ margin: 0 }}>{t}</div></div>
  const porRol = {}; (empresas || []).forEach(e => rolesDe(e).forEach(r => { porRol[r] = (porRol[r] || 0) + 1 }))
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="grid3">
        <K n={obras.length} t="Obras" /><K n={ofertas.length} t="Ofertas" /><K n={empresas?.length ?? '…'} t="Empresas registradas" />
        <K n={obras.filter(o => o.estado === 'abierta').length} t="Obras abiertas" /><K n={ofertas.filter(o => o.estado === 'adjudicada').length} t="Ofertas adjudicadas" /><K n={ofertas.filter(o => o.estado === 'rechazada').length} t="Ofertas rechazadas" />
      </div>
      <div className="card" style={{ padding: 16 }}>
        <b>Ítems por tipo</b>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>{TIPOS.map(t => <span key={t} className="chip">{TIPO_LABEL[t]}: {items.filter(i => i.tipo === t).length}</span>)}</div>
        <b style={{ display: 'block', marginTop: 14 }}>Empresas por tipo</b>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>{Object.entries(porRol).map(([r, n]) => <span key={r} className="chip">{etiquetaRol(r)}: {n}</span>)}</div>
      </div>
    </div>
  )
}

export default function Perfil({ tab, user, company, isAdmin, obras, items, ofertas, compromisos = [], refresh, toast, onCompanyUpdate, onDeleteObra }) {
  const [t, setT] = useState(tab || 'obras')
  useEffect(() => { if (tab) setT(tab) }, [tab])
  const [delObra, setDelObra] = useState(null)
  const [retirar, setRetirar] = useState(null)
  const mias = obras.filter(o => o.empresa_id === user.id)
  const misOf = ofertas.filter(o => o.empresa_id === user.id)
  const obraDe = id => obras.find(o => o.id === id)
  const itemDe = id => items.find(i => i.id === id)
  const misComp = compromisos.filter(c => c.empresa_id === user.id || c.publicador_id === user.id)
  const pendComp = compromisos.filter(c => c.empresa_id === user.id && c.estado === 'emitido').length
  const avisoDocs = useAvisoDocs(user)
  const tabs = [['obras', `Mis obras (${mias.length})`], ['ofertas', `Mis ofertas (${misOf.length})`], ['compromisos', `Cartas de compromiso (${misComp.length})${pendComp ? ' ·' + pendComp + ' por aceptar' : ''}`], ['docs', `Documentación${avisoDocs ? ' ·' + avisoDocs + ' a revisar' : ''}`], ['red', 'Seguidores'], ['datos', 'Datos de la empresa'], ...(isAdmin ? [['verif', 'Verificar documentos'], ['stats', 'Estadísticas']] : [])]

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '22px 20px 80px' }} className="pad-m">
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18, flexWrap: 'wrap' }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--ink)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Syne', fontWeight: 800, fontSize: 22 }}>{(company?.name || '?')[0].toUpperCase()}</div>
        <div><h1 style={{ fontSize: 26 }}>{company?.name}</h1>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>{isAdmin && <span className="chip" style={{ background: 'var(--acc)', color: '#fff' }}>Administrador</span>}{rolesDe(company).filter(r => r !== 'admin').map(r => <span key={r} className="chip">{etiquetaRol(r)}</span>)}{company?.cif && <span className="chip mono">CIF {company.cif}</span>}</div></div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {tabs.map(([k, l]) => <button key={k} className={'tag-btn' + (t === k ? ' on' : '')} onClick={() => setT(k)}>{l}</button>)}
      </div>

      {t === 'obras' && (!mias.length
        ? <div className="card"><Empty icon="list" title="Aún no has publicado obras" text="Publica una obra con sus capítulos e ítems y recibe ofertas comparables." action={<button className="btn btn-a" onClick={() => goto('#/publicar')}><Ic n="plus" s={14} /> Publicar obra</button>} /></div>
        : <div style={{ display: 'grid', gap: 10 }}>{mias.map(o => {
          const n = ofertas.filter(x => x.obra_id === o.id).length, p = ofertas.filter(x => x.obra_id === o.id && estadoEfectivo(x) === 'pendiente').length
          return <div key={o.id} className="card row-h" style={{ padding: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0, cursor: 'pointer' }} onClick={() => goto('#/obra/' + o.id)}>
              <b style={{ fontFamily: 'Syne', fontSize: 16 }}>{o.titulo}</b>
              <div className="hint" style={{ margin: '2px 0 0' }}>{o.ubicacion} · {n} ofertas · {p} pendientes</div></div>
            <EstadoChip estado={o.estado} />
            <button className="btn btn-sm" onClick={() => goto('#/obra/' + o.id)}>Abrir</button>
            <button className="btn btn-sm btn-d" onClick={() => setDelObra(o)} aria-label="Eliminar obra"><Ic n="trash" s={13} /></button>
          </div>
        })}</div>)}

      {t === 'ofertas' && (!misOf.length
        ? <div className="card"><Empty icon="list" title="Todavía no has enviado ofertas" text="Entra en una obra y pulsa Ofertar en el ítem que te interese." action={<button className="btn btn-p" onClick={() => goto('#/')}>Ver obras</button>} /></div>
        : <div style={{ display: 'grid', gap: 10 }}>{misOf.map(o => {
          const ob = obraDe(o.obra_id), it = itemDe(o.item_id), est = estadoEfectivo(o)
          return <div key={o.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{it && <TipoBadge tipo={it.tipo} />}<b>{it?.nombre || 'Ítem'}</b></div>
                <div className="hint" style={{ margin: '2px 0 0' }}>{ob?.titulo} · {timeAgo(o.created_at)}</div></div>
              <b className="mono">{fmt(o.precio_total ?? o.precio_unitario ?? o.precio_dia)}</b><EstadoChip estado={est} />
              <button className="btn btn-sm" onClick={() => goto('#/obra/' + o.obra_id)}>{est === 'rechazada' && o.puede_actualizar ? 'Mejorar' : 'Abrir obra'}</button>
              {o.estado !== 'adjudicada' && <button className="btn btn-sm btn-d" onClick={() => setRetirar(o)}>Retirar</button>}
            </div>
            {o.estado === 'rechazada' && o.feedback && <div style={{ color: 'var(--red)', marginTop: 8, fontSize: 14 }}><b>Motivo:</b> {o.feedback}{o.puede_actualizar && ' — puedes mejorarla y volver a enviarla.'}</div>}
          </div>
        })}</div>)}

      {t === 'compromisos' && (!misComp.length
        ? <div className="card"><Empty icon="file" title="Todavía no hay cartas de compromiso" text="Cuando adjudiques ítems podrás emitir la carta, y si te adjudican a ti, la recibirás aquí para aceptarla." /></div>
        : <>
          {misComp.some(c => c.empresa_id === user.id) && <><h2 style={{ fontSize: 17, margin: '0 0 8px' }}>Recibidas</h2><ListaCompromisos lista={misComp.filter(c => c.empresa_id === user.id)} user={user} toast={toast} refresh={refresh} obras={obras} /></>}
          {misComp.some(c => c.publicador_id === user.id) && <><h2 style={{ fontSize: 17, margin: '18px 0 8px' }}>Emitidas</h2><ListaCompromisos lista={misComp.filter(c => c.publicador_id === user.id)} user={user} toast={toast} refresh={refresh} obras={obras} /></>}
        </>)}
      {t === 'docs' && <Documentacion user={user} toast={toast} />}
      {t === 'verif' && isAdmin && <VerificarDocs toast={toast} />}
      {t === 'red' && <Seguidores user={user} toast={toast} />}
      {t === 'datos' && <EditarPerfil company={company} toast={toast} onSaved={onCompanyUpdate} />}
      {t === 'stats' && isAdmin && <StatsAdmin obras={obras} ofertas={ofertas} items={items} />}

      {delObra && <Confirm title="Eliminar obra" danger okText="Eliminar obra" text={<>Se eliminará <b>{delObra.titulo}</b> con sus ítems y ofertas. No se puede deshacer.</>} onCancel={() => setDelObra(null)} onOk={async () => { await onDeleteObra(delObra); setDelObra(null) }} />}
      {retirar && <Confirm title="Retirar oferta" danger okText="Retirar" text="La oferta se eliminará y el publicador dejará de verla." onCancel={() => setRetirar(null)}
        onOk={async () => { const { error } = await supabase.from('ofertas').delete().eq('id', retirar.id); toast(error ? errMsg(error) : 'Oferta retirada', error ? 'error' : undefined); setRetirar(null); refresh() }} />}
    </div>
  )
}
