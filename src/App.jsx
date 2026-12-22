import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { supabase, ADMIN_ID, BUCKET } from './lib/supabase'
import {
  TIPOS, TIPO_LABEL, TIPO_COLOR, EMPRESA_TIPOS, fmt, daysLeft, goto, errMsg, estadoEfectivo,
  GlobalStyle, Ic, Field, Empty, Confirm, Toast, Spinner, EstadoChip, TipoBadge,
} from './ui.jsx'
import DetalleObra from './Obra.jsx'
import PublicarObra from './Publicar.jsx'
import Perfil, { PanelNotifs, Mensajes, Directorio } from './Perfil.jsx'

/* ════════════════ Marca ════════════════ */
function Logo({ light, onClick }) {
  return (
    <button onClick={onClick} aria-label="ObraLicit, inicio" style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 9, padding: 0, color: light ? '#f6f5f1' : 'var(--ink)' }}>
      <span style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--acc)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6" /></svg>
      </span>
      <span style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 19, letterSpacing: '-.03em' }}>ObraLicit</span>
    </button>
  )
}

/* ════════════════ Home pública ════════════════ */
function ComparadorEjemplo() {
  const filas = [
    ['Excavaciones Norte', 612, 'Con operador · transporte incl.', true],
    ['Maquinaria Hermanos Ruiz', 645, 'Con operador · sin transporte', false],
    ['Alquileres del Centro', 690, 'Sin operador · transporte incl.', false],
  ]
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.35)', border: 'none', color: 'var(--ink)' }} aria-label="Ejemplo de comparación">
      <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--line)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <TipoBadge tipo="maquinaria" /><b>Excavadora 20 t</b><span style={{ color: 'var(--mut)', fontSize: 13 }}>30 días · Getafe</span>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--mut)' }}>Ejemplo ilustrativo</span>
      </div>
      {filas.map(([n, p, c, mejor], k) => (
        <div key={n} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '13px 18px', borderTop: k ? '1px solid var(--line)' : 'none', background: mejor ? '#fbf6f1' : '#fff' }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600 }}>{n}</div><div style={{ fontSize: 12.5, color: 'var(--mut)' }}>{c}</div></div>
          {mejor && <span className="chip" style={{ background: 'var(--ink)', color: '#fff' }}>Menor precio</span>}
          <div className="mono" style={{ fontWeight: 700, fontFamily: 'Syne', fontSize: 18 }}>{p} €<span style={{ fontSize: 12, fontWeight: 500, color: 'var(--mut)' }}>/día</span></div>
        </div>
      ))}
      <div style={{ padding: '11px 18px', background: '#faf9f5', borderTop: '1px solid var(--line)', fontSize: 12.5, color: 'var(--mut)', display: 'flex', gap: 6, alignItems: 'center' }}><Ic n="lock" s={13} /> Solo el publicador ve esta tabla. Cada empresa solo ve su propia oferta.</div>
    </div>
  )
}

function Home() {
  const pasos = [
    ['Publica la obra', 'Divídela en capítulos e ítems de ejecución, material o maquinaria. También puedes importarla desde Excel.'],
    ['Recibe ofertas ciegas', 'Cada empresa oferta solo los ítems que le interesan. Ninguna ve el precio de las demás.'],
    ['Compara con los mismos criterios', 'Precio, plazo, marca, operador, transporte o fianza en una tabla por ítem.'],
    ['Adjudica y deja constancia', 'Cada rechazo lleva un motivo y cada adjudicación queda registrada.'],
  ]
  return (
    <div>
      <header style={{ background: 'var(--ink)', color: '#f6f5f1' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Logo light onClick={() => goto('#/')} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" style={{ background: 'transparent', color: '#f6f5f1', borderColor: 'rgba(255,255,255,.3)' }} onClick={() => goto('#/acceso')}>Entrar</button>
            <button className="btn btn-sm btn-a" onClick={() => goto('#/acceso/registro')}>Crear cuenta</button>
          </div>
        </div>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 20px 72px', display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)', gap: 48, alignItems: 'center' }} className="hero-grid">
          <div>
            <h1 style={{ fontSize: 'clamp(34px,5vw,56px)', lineHeight: 1.04, marginBottom: 18, maxWidth: 620 }}>Compara ofertas de obra, material y maquinaria con los mismos criterios</h1>
            <p style={{ fontSize: 18, color: 'rgba(246,245,241,.75)', maxWidth: 540, marginBottom: 28 }}>Publica tu obra por capítulos e ítems, recibe ofertas ciegas y adjudica con la información ordenada. Pensado para constructoras, subcontratas, proveedores y empresas de alquiler de maquinaria.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn btn-a btn-lg" onClick={() => goto('#/acceso/registro')}>Crear cuenta de empresa</button>
              <button className="btn btn-lg" style={{ background: 'transparent', color: '#f6f5f1', borderColor: 'rgba(255,255,255,.3)' }} onClick={() => goto('#/acceso')}>Ya tengo cuenta</button>
            </div>
          </div>
          <ComparadorEjemplo />
        </div>
      </header>
      <style>{`@media(max-width:860px){.hero-grid{grid-template-columns:1fr!important;gap:32px!important}}`}</style>

      <main>
        <section style={{ maxWidth: 1120, margin: '0 auto', padding: '64px 20px 24px' }}>
          <h2 style={{ fontSize: 32, marginBottom: 8 }}>Tres tipos de ítem, una sola forma de comparar</h2>
          <p style={{ color: 'var(--ink2)', maxWidth: 620, marginBottom: 26 }}>Cada tipo pide los datos que de verdad importan al decidir.</p>
          <div className="grid3">
            {[['ejecucion', 'Partidas de ejecución', 'Precio total y plazo de ejecución. Para subcontratas de cimentación, estructura, movimiento de tierras o instalaciones.'],
              ['material', 'Materiales', 'Precio unitario, total sobre la medición, marca ofertada y plazo de entrega.'],
              ['maquinaria', 'Alquiler de maquinaria', 'Precio por día y semana, operador, transporte, movilización, fianza y disponibilidad confirmada.']].map(([t, h, p]) => (
              <div key={t} className="card" style={{ padding: 20, borderTop: `4px solid ${TIPO_COLOR[t].fg}` }}>
                <TipoBadge tipo={t} /><h3 style={{ fontSize: 19, margin: '10px 0 6px' }}>{h}</h3><p style={{ color: 'var(--ink2)' }}>{p}</p></div>
            ))}
          </div>
        </section>

        <section style={{ maxWidth: 1120, margin: '0 auto', padding: '56px 20px' }}>
          <h2 style={{ fontSize: 32, marginBottom: 24 }}>Cómo funciona</h2>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14 }}>
            {pasos.map(([h, p], k) => (
              <li key={h} className="card" style={{ padding: 20 }}>
                <div style={{ fontFamily: 'Syne', fontWeight: 800, fontSize: 30, color: 'var(--acc)' }}>{k + 1}</div>
                <h3 style={{ fontSize: 17, margin: '4px 0 6px' }}>{h}</h3><p style={{ color: 'var(--ink2)', fontSize: 14.5 }}>{p}</p></li>
            ))}
          </ol>
        </section>

        <section style={{ background: '#fff', borderTop: '1px solid var(--line)', borderBottom: '1px solid var(--line)' }}>
          <div style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 20px', display: 'grid', gap: 32, gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
            <div><h3 style={{ fontSize: 20, marginBottom: 6 }}>Control del proceso</h3><p style={{ color: 'var(--ink2)' }}>Las ofertas son ciegas: solo el publicador y el administrador ven precios, empresas y número de ofertas. El publicador decide si las demás empresas ven cuántas ofertas hay y quién ha ofertado, nunca los precios.</p></div>
            <div><h3 style={{ fontSize: 20, marginBottom: 6 }}>Rechazos con motivo</h3><p style={{ color: 'var(--ink2)' }}>El publicador no borra ofertas: las rechaza explicando por qué y puede permitir que la empresa las mejore y las vuelva a enviar.</p></div>
            <div><h3 style={{ fontSize: 20, marginBottom: 6 }}>Obras públicas o privadas</h3><p style={{ color: 'var(--ink2)' }}>Abre la obra a todas las empresas registradas o invita solo a las que elijas.</p></div>
          </div>
        </section>

        <section style={{ maxWidth: 1120, margin: '0 auto', padding: '60px 20px 80px', textAlign: 'center' }}>
          <h2 style={{ fontSize: 32, marginBottom: 10 }}>Publica tu primera obra en unos minutos</h2>
          <p style={{ color: 'var(--ink2)', marginBottom: 22 }}>El registro pide nombre de empresa, CIF y tipo de actividad.</p>
          <button className="btn btn-a btn-lg" onClick={() => goto('#/acceso/registro')}>Crear cuenta de empresa</button>
        </section>
      </main>
      <footer style={{ borderTop: '1px solid var(--line)', padding: 24, textAlign: 'center', color: 'var(--mut)', fontSize: 13 }}>ObraLicit · Contratación de obra civil</footer>
    </div>
  )
}

/* ════════════════ Acceso ════════════════ */
function Acceso({ inicial }) {
  const [modo, setModo] = useState(inicial)
  const [f, setF] = useState({ email: '', pass: '', empresa: '', cif: '', tel: '', roles: ['subcontrata'] })
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [info, setInfo] = useState('')
  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setErr('') }
  const tog = r => setF(p => ({ ...p, roles: p.roles.includes(r) ? p.roles.filter(x => x !== r) : [...p.roles, r] }))

  async function entrar() {
    setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.pass })
    if (error) { setErr(/invalid login/i.test(error.message) ? 'Email o contraseña incorrectos.' : errMsg(error)); setBusy(false) }
    else goto('#/')
  }
  async function registrar() {
    const cif = f.cif.trim().toUpperCase().replace(/[\s-]/g, '')
    if (f.empresa.trim().length < 2) return setErr('Indica el nombre de la empresa.')
    if (!/^[A-Z0-9]{8,10}$/.test(cif)) return setErr('El CIF no tiene un formato válido (8 a 10 caracteres).')
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Revisa el email.')
    if (f.pass.length < 8) return setErr('La contraseña necesita al menos 8 caracteres.')
    if (!f.roles.length) return setErr('Elige al menos un tipo de empresa.')
    setBusy(true); setErr('')
    try {
      const { data: existe } = await supabase.rpc('cif_existe', { p_cif: cif })
      if (existe) throw new Error('Ya existe una empresa registrada con ese CIF. Si es la tuya, entra con tu cuenta.')
      const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.pass })
      if (error) throw error
      if (!data.session) { setInfo('Cuenta creada. Confirma tu email desde el mensaje que te hemos enviado y vuelve a entrar.'); setModo('login'); setBusy(false); return }
      const { error: ec } = await supabase.from('companies').insert([{ id: data.user.id, name: f.empresa.trim(), role: f.roles.join(','), telefono: f.tel.trim(), cif }])
      if (ec) throw ec
      goto('#/')
    } catch (x) { setErr(errMsg(x)); setBusy(false) }
  }
  const reg = modo === 'registro'
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '16px 20px' }}><Logo onClick={() => goto('#/')} /></div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '10px 16px 50px' }}>
        <form className="card" style={{ width: '100%', maxWidth: 480, padding: 26, display: 'grid', gap: 14 }} onSubmit={e => { e.preventDefault(); reg ? registrar() : entrar() }}>
          <h1 style={{ fontSize: 26 }}>{reg ? 'Crear cuenta de empresa' : 'Entrar'}</h1>
          {info && <div role="status" style={{ background: 'var(--grn-l)', color: 'var(--grn)', padding: '10px 12px', borderRadius: 10, fontWeight: 600 }}>{info}</div>}
          {reg && <>
            <Field label="Nombre de la empresa" req><input className="inp" autoComplete="organization" value={f.empresa} onChange={e => set('empresa', e.target.value)} /></Field>
            <div className="grid2">
              <Field label="CIF" req hint="Una cuenta por CIF."><input className="inp" value={f.cif} onChange={e => set('cif', e.target.value)} /></Field>
              <Field label="Teléfono"><input className="inp" type="tel" autoComplete="tel" value={f.tel} onChange={e => set('tel', e.target.value)} /></Field>
            </div>
            <Field label="Qué hace tu empresa" req>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{EMPRESA_TIPOS.map(([k, v]) => <button type="button" key={k} className={'tag-btn' + (f.roles.includes(k) ? ' on' : '')} aria-pressed={f.roles.includes(k)} onClick={() => tog(k)}>{v}</button>)}</div>
            </Field></>}
          <Field label="Email" req><input className="inp" type="email" autoComplete="email" autoFocus={!reg} value={f.email} onChange={e => set('email', e.target.value)} /></Field>
          <Field label="Contraseña" req hint={reg ? 'Mínimo 8 caracteres.' : undefined}><input className="inp" type="password" autoComplete={reg ? 'new-password' : 'current-password'} value={f.pass} onChange={e => set('pass', e.target.value)} /></Field>
          {err && <div role="alert" style={{ color: 'var(--red)', background: 'var(--red-l)', padding: '10px 12px', borderRadius: 10, fontWeight: 600 }}>{err}</div>}
          <button className="btn btn-a btn-lg" disabled={busy}>{busy ? 'Un momento…' : reg ? 'Crear cuenta' : 'Entrar'}</button>
          <div style={{ textAlign: 'center', color: 'var(--ink2)' }}>
            {reg ? '¿Ya tienes cuenta? ' : '¿Aún no tienes cuenta? '}
            <button type="button" onClick={() => { setModo(reg ? 'login' : 'registro'); setErr('') }} style={{ background: 'none', border: 'none', color: 'var(--acc-d)', fontWeight: 700, cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>{reg ? 'Entrar' : 'Crear cuenta'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ════════════════ Feed de obras ════════════════ */
function Feed({ obras, items, ofertas, user, isAdmin, onDelete }) {
  const [q, setQ] = useState(''); const [tipo, setTipo] = useState(''); const [est, setEst] = useState('abiertas'); const [orden, setOrden] = useState('recientes')
  const [del, setDel] = useState(null)
  const lista = useMemo(() => {
    const s = q.trim().toLowerCase()
    let l = obras.filter(o => {
      const cerrada = o.estado !== 'abierta' || (daysLeft(o.fecha_cierre) ?? 1) < 0
      if (est === 'abiertas' && cerrada) return false
      if (est === 'cerradas' && !cerrada) return false
      if (tipo && !items.some(i => i.obra_id === o.id && i.tipo === tipo)) return false
      if (s && ![o.titulo, o.empresa_nombre, o.ubicacion, o.descripcion].some(x => (x || '').toLowerCase().includes(s))) return false
      return true
    })
    if (orden === 'cierre') l = [...l].sort((a, b) => (a.fecha_cierre || '9') < (b.fecha_cierre || '9') ? -1 : 1)
    return l
  }, [obras, items, q, tipo, est, orden])

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 20px 80px' }} className="pad-m">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div><h1 style={{ fontSize: 30 }}>Obras</h1><div className="hint" style={{ margin: 0 }}>{lista.length} {lista.length === 1 ? 'obra' : 'obras'}</div></div>
        <button className="btn btn-a" onClick={() => goto('#/publicar')}><Ic n="plus" s={15} /> Publicar obra</button>
      </div>
      <div className="card" style={{ padding: 12, marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <span style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mut)' }}><Ic n="search" s={16} /></span>
          <input className="inp" style={{ paddingLeft: 36 }} placeholder="Buscar por obra, empresa o lugar" aria-label="Buscar" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <select className="inp" style={{ width: 'auto' }} aria-label="Estado" value={est} onChange={e => setEst(e.target.value)}><option value="abiertas">Abiertas</option><option value="cerradas">Cerradas</option><option value="todas">Todas</option></select>
        <select className="inp" style={{ width: 'auto' }} aria-label="Ordenar" value={orden} onChange={e => setOrden(e.target.value)}><option value="recientes">Más recientes</option><option value="cierre">Cierre más próximo</option></select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className={'tag-btn' + (!tipo ? ' on' : '')} onClick={() => setTipo('')}>Todos</button>
          {TIPOS.map(t => <button key={t} className={'tag-btn' + (tipo === t ? ' on' : '')} onClick={() => setTipo(tipo === t ? '' : t)}>{TIPO_LABEL[t]}</button>)}
        </div>
      </div>
      {!lista.length
        ? <div className="card"><Empty icon="search" title={obras.length ? 'Ninguna obra coincide' : 'Todavía no hay obras publicadas'} text={obras.length ? 'Cambia los filtros o la búsqueda.' : 'Publica la primera obra para empezar a recibir ofertas.'} action={!obras.length && <button className="btn btn-a" onClick={() => goto('#/publicar')}>Publicar obra</button>} /></div>
        : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 14 }}>
          {lista.map(o => {
            const its = items.filter(i => i.obra_id === o.id); const d = daysLeft(o.fecha_cierre)
            const cerrada = o.estado !== 'abierta' || (d ?? 1) < 0
            const mia = o.empresa_id === user.id; const nOf = ofertas.filter(x => x.obra_id === o.id && x.empresa_id === user.id).length
            return (
              <article key={o.id} className="card" style={{ display: 'flex', flexDirection: 'column', opacity: cerrada ? .75 : 1, position: 'relative' }}>
                <a href={'#/obra/' + o.id} style={{ color: 'inherit', textDecoration: 'none', padding: 18, flex: 1, display: 'block' }}>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                    {mia && <span className="chip" style={{ background: 'var(--acc-l)', color: 'var(--acc-d)' }}>Tu obra</span>}
                    {o.visibilidad === 'privada' && <span className="chip"><Ic n="lock" s={11} /> Privada</span>}
                    {cerrada && <EstadoChip estado="cerrada" />}
                    {nOf > 0 && !mia && <span className="chip" style={{ background: 'var(--grn-l)', color: 'var(--grn)' }}>{nOf} {nOf === 1 ? 'oferta tuya' : 'ofertas tuyas'}</span>}
                  </div>
                  <h2 style={{ fontSize: 18, marginBottom: 4 }}>{o.titulo}</h2>
                  <div style={{ color: 'var(--ink2)', fontSize: 14 }}>{o.empresa_nombre}</div>
                  {o.ubicacion && <div className="hint" style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Ic n="pin" s={12} />{o.ubicacion}</div>}
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 12 }}>
                    {TIPOS.map(t => { const n = its.filter(i => i.tipo === t).length; return n > 0 && <span key={t} className="chip" style={{ background: TIPO_COLOR[t].bg, color: TIPO_COLOR[t].fg }}>{n} {TIPO_LABEL[t].toLowerCase()}</span> })}
                  </div>
                </a>
                <div style={{ padding: '10px 18px', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center', color: !cerrada && d !== null && d <= 3 ? 'var(--acc-d)' : 'var(--mut)', fontWeight: !cerrada && d !== null && d <= 3 ? 700 : 500 }}>
                    <Ic n="clock" s={13} />{cerrada ? 'Plazo cerrado' : d === null ? 'Sin fecha' : d === 0 ? 'Cierra hoy' : `Cierra en ${d} d`}</span>
                  {isAdmin && <button className="btn btn-sm btn-d" onClick={() => setDel(o)} aria-label={'Eliminar ' + o.titulo}><Ic n="trash" s={13} /></button>}
                </div>
              </article>
            )
          })}
        </div>}
      {del && <Confirm title="Eliminar obra" danger okText="Eliminar obra" text={<>Como administrador vas a eliminar <b>{del.titulo}</b> de {del.empresa_nombre}, con todas sus ofertas.</>} onCancel={() => setDel(null)} onOk={async () => { await onDelete(del); setDel(null) }} />}
    </div>
  )
}

/* ════════════════ App ════════════════ */
export default function App() {
  const [session, setSession] = useState(undefined)
  const [company, setCompany] = useState(null)
  const [hash, setHash] = useState(window.location.hash)
  const [compromisos, setCompromisos] = useState([]); const [obras, setObras] = useState([]); const [caps, setCaps] = useState([]); const [items, setItems] = useState([]); const [ofertas, setOfertas] = useState([])
  const [cargado, setCargado] = useState(false)
  const [nNotif, setNNotif] = useState(0); const [nMsg, setNMsg] = useState(0)
  const [panel, setPanel] = useState(null) // 'notifs' | {msg: target|null}
  const [menu, setMenu] = useState(false)
  const [toast, setToastS] = useState(null)
  const tt = useRef()
  const user = session?.user || null
  const isAdmin = user?.id === ADMIN_ID

  const showToast = useCallback((msg, type) => { setToastS({ msg, type }); clearTimeout(tt.current); tt.current = setTimeout(() => setToastS(null), type === 'error' ? 4500 : 2600) }, [])

  /* sesión: callback NO async (si no, la recarga se queda colgada) */
  useEffect(() => {
    let vivo = true
    supabase.auth.getSession().then(({ data }) => vivo && setSession(data.session || null), () => vivo && setSession(null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s || null) })
    const t = setTimeout(() => setSession(s => s === undefined ? null : s), 8000)
    const h = () => { setHash(window.location.hash); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', h)
    return () => { vivo = false; subscription.unsubscribe(); clearTimeout(t); window.removeEventListener('hashchange', h) }
  }, [])

  const cargarDatos = useCallback(async () => {
    const [o, c, i, f, k] = await Promise.all([
      supabase.from('obras').select('*').order('created_at', { ascending: false }),
      supabase.from('capitulos').select('*'), supabase.from('items').select('*'), supabase.from('ofertas').select('*').order('created_at', { ascending: false }),
      supabase.from('compromisos').select('*').order('created_at', { ascending: false }),
    ])
    if (!o.error) setObras(o.data); if (!c.error) setCaps(c.data); if (!i.error) setItems(i.data); if (!f.error) setOfertas(f.data); if (!k.error) setCompromisos(k.data)
    if (o.error) showToast('No se pudieron cargar las obras: ' + errMsg(o.error), 'error')
    setCargado(true)
  }, [showToast])

  const cargarContadores = useCallback(async (uid) => {
    const a = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('leida', false)
    const b = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('to_user_id', uid).eq('leido', false)
    setNNotif(a.count || 0); setNMsg(b.count || 0)
  }, [])

  /* empresa + datos al tener sesión */
  useEffect(() => {
    if (!user) { setCompany(null); setObras([]); setCaps([]); setItems([]); setOfertas([]); setCompromisos([]); setCargado(false); return }
    let vivo = true
    ;(async () => {
      let co = null
      for (let k = 0; k < 4 && !co && vivo; k++) {
        const { data } = await supabase.from('companies').select('*').eq('id', user.id).maybeSingle()
        co = data; if (!co) await new Promise(r => setTimeout(r, 600))
      }
      if (!co && vivo) {
        const base = { id: user.id, name: (user.email || 'Empresa').split('@')[0], role: 'subcontrata' }
        const { data } = await supabase.from('companies').insert([base]).select().single()
        co = data || base; showToast('Completa los datos de tu empresa en el perfil')
      }
      if (vivo) setCompany(co)
    })()
    cargarDatos(); cargarContadores(user.id)
    return () => { vivo = false }
  }, [user?.id])

  /* tiempo real (respeta RLS en servidor) */
  useEffect(() => {
    if (!user) return
    let t
    const recargar = () => { clearTimeout(t); t = setTimeout(cargarDatos, 500) }
    const ch = supabase.channel('rt-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'obras' }, recargar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, recargar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ofertas' }, recargar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'compromisos' }, recargar)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, p => { setNNotif(n => n + 1); showToast(p.new.titulo) })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `to_user_id=eq.${user.id}` }, () => setNMsg(n => n + 1))
      .subscribe()
    return () => { clearTimeout(t); supabase.removeChannel(ch) }
  }, [user?.id, cargarDatos, showToast])

  async function salir() { setMenu(false); await supabase.auth.signOut(); goto('#/') }
  async function borrarObra(o) {
    const rutas = (o.archivos || []).map(a => a.path).filter(Boolean)
    const { error } = await supabase.from('obras').delete().eq('id', o.id)
    if (error) return showToast(errMsg(error), 'error')
    if (rutas.length) supabase.storage.from(BUCKET).remove(rutas).then(() => {}, () => {})
    setObras(l => l.filter(x => x.id !== o.id)); showToast('Obra eliminada'); goto('#/')
  }

  /* ── pantallas ── */
  if (session === undefined) return <><GlobalStyle /><div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}><Spinner s={28} /><div style={{ color: 'var(--mut)' }}>Cargando ObraLicit…</div></div></>

  if (!user) {
    const acceso = hash.startsWith('#/acceso')
    return <><GlobalStyle />{acceso ? <Acceso inicial={hash.includes('registro') ? 'registro' : 'login'} key={hash} /> : <Home />}<Toast toast={toast} /></>
  }
  if (hash.startsWith('#/acceso')) { goto('#/'); return null }

  const partes = hash.replace(/^#\/?/, '').split('/')
  const ruta = partes[0] || 'feed'
  const nav = (r, label, ic) => <a href={'#/' + (r === 'feed' ? '' : r)} aria-current={ruta === r ? 'page' : undefined} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '8px 12px', borderRadius: 9, color: 'var(--ink)', textDecoration: 'none', fontWeight: 600, background: ruta === r ? '#ece9df' : 'transparent' }}><Ic n={ic} s={16} /><span className="hide-m">{label}</span></a>
  const obraSel = ruta === 'obra' ? obras.find(o => o.id === partes[1]) : null

  return (
    <>
      <GlobalStyle />
      <nav style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(246,245,241,.9)', backdropFilter: 'blur(10px)', borderBottom: '1px solid var(--line)' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '9px 20px', display: 'flex', alignItems: 'center', gap: 6 }} className="pad-m">
          <Logo onClick={() => goto('#/')} />
          <div style={{ display: 'flex', gap: 2, marginLeft: 14 }}>{nav('feed', 'Obras', 'list')}{nav('directorio', 'Empresas', 'users')}</div>
          <div style={{ flex: 1 }} />
          {ruta !== 'feed' && <button className="btn btn-sm btn-p hide-m" onClick={() => goto('#/publicar')}><Ic n="plus" s={14} /> Publicar obra</button>}
          <button className="btn btn-sm" style={{ position: 'relative', width: 36, padding: 0 }} aria-label={`Notificaciones${nNotif ? `, ${nNotif} sin leer` : ''}`} onClick={() => setPanel('notifs')}><Ic n="bell" s={16} />{nNotif > 0 && <span style={{ position: 'absolute', top: -6, right: -6, background: 'var(--acc)', color: '#fff', borderRadius: 99, minWidth: 18, height: 18, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{nNotif > 99 ? '99+' : nNotif}</span>}</button>
          <button className="btn btn-sm" style={{ position: 'relative', width: 36, padding: 0 }} aria-label={`Mensajes${nMsg ? `, ${nMsg} sin leer` : ''}`} onClick={() => setPanel({ msg: null })}><Ic n="msg" s={16} />{nMsg > 0 && <span style={{ position: 'absolute', top: -6, right: -6, background: 'var(--acc)', color: '#fff', borderRadius: 99, minWidth: 18, height: 18, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{nMsg}</span>}</button>
          <div style={{ position: 'relative' }}>
            <button className="btn btn-sm" onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu}><Ic n="user" s={15} /><span className="hide-m" style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis' }}>{company?.name || 'Cuenta'}</span></button>
            {menu && <>
              <div onClick={() => setMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 150 }} />
              <div role="menu" className="card" style={{ position: 'absolute', right: 0, top: 42, minWidth: 210, zIndex: 160, padding: 6, boxShadow: '0 12px 36px rgba(0,0,0,.15)' }}>
                {[['Mis obras', '#/perfil/obras'], ['Mis ofertas', '#/perfil/ofertas'], ['Cartas de compromiso', '#/perfil/compromisos'], ['Seguidores', '#/perfil/red'], ['Datos de la empresa', '#/perfil/datos'], ...(isAdmin ? [['Estadísticas', '#/perfil/stats']] : [])].map(([l, h]) => (
                  <a key={h} role="menuitem" href={h} onClick={() => setMenu(false)} className="row-h" style={{ display: 'block', padding: '9px 12px', borderRadius: 8, color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{l}</a>))}
                <button role="menuitem" onClick={salir} className="row-h" style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%', textAlign: 'left', padding: '9px 12px', borderRadius: 8, border: 'none', borderTop: '1px solid var(--line)', background: 'none', cursor: 'pointer', color: 'var(--red)', fontWeight: 600, marginTop: 4 }}><Ic n="out" s={14} /> Cerrar sesión</button>
              </div></>}
          </div>
        </div>
      </nav>

      {!cargado && ruta !== 'publicar' ? <div style={{ textAlign: 'center', padding: 80 }}><Spinner s={26} /></div> : <>
        {ruta === 'feed' && <Feed obras={obras} items={items} ofertas={ofertas} user={user} isAdmin={isAdmin} onDelete={borrarObra} />}
        {ruta === 'obra' && (obraSel
          ? <DetalleObra obra={obraSel} capitulos={caps} items={items} ofertas={ofertas} compromisos={compromisos} user={user} company={company} isAdmin={isAdmin} refresh={cargarDatos} toast={showToast} onDeleteObra={borrarObra} />
          : <div style={{ maxWidth: 560, margin: '40px auto' }} className="card"><Empty icon="lock" title="Obra no disponible" text="No existe, se ha eliminado o es privada y no estás invitado." action={<button className="btn btn-p" onClick={() => goto('#/')}>Volver a las obras</button>} /></div>)}
        {ruta === 'publicar' && <PublicarObra user={user} company={company} toast={showToast} refresh={cargarDatos} />}
        {ruta === 'directorio' && <Directorio user={user} company={company} toast={showToast} onMensaje={t => setPanel({ msg: t })} />}
        {ruta === 'perfil' && <Perfil tab={partes[1]} user={user} company={company} isAdmin={isAdmin} obras={obras} items={items} ofertas={ofertas} compromisos={compromisos} refresh={cargarDatos} toast={showToast} onCompanyUpdate={p => setCompany(c => ({ ...c, ...p }))} onDeleteObra={borrarObra} />}
        {!['feed', 'obra', 'publicar', 'directorio', 'perfil'].includes(ruta) && <div style={{ maxWidth: 560, margin: '40px auto' }} className="card"><Empty title="Página no encontrada" action={<button className="btn btn-p" onClick={() => goto('#/')}>Ir a las obras</button>} /></div>}
      </>}

      {panel === 'notifs' && <PanelNotifs user={user} toast={showToast} onClose={() => setPanel(null)} onRead={() => cargarContadores(user.id)} />}
      {panel?.msg !== undefined && panel !== 'notifs' && <Mensajes user={user} company={company} initialTarget={panel.msg} onClose={() => { setPanel(null); cargarContadores(user.id) }} onRead={() => cargarContadores(user.id)} />}
      <Toast toast={toast} />
    </>
  )
}
