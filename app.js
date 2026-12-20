// Arso Group · Portal de inquilinos
// Una sola página: el inquilino ve su vista y Arso Group ve la de administración.
(() => {
  'use strict';

  const C = window.ARSO_CONFIG || {};
  const app = document.getElementById('app');
  const configurado = /^https:\/\//.test(C.supabaseUrl || '') && !/PEGA_AQUI/.test(C.supabaseAnonKey || '');
  const sb = configurado ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;

  const st = { session: null, rol: null, yo: null, timer: null, renderId: 0 };

  // ---------- Textos (español / inglés para inquilinos) ----------
  const T = {
    es: {
      otroIdioma: 'English', entrarTitulo: 'Portal de inquilinos', entrarTexto: 'Escribe tu correo y te enviaremos un enlace para entrar. No necesitas contraseña.',
      correo: 'Correo electrónico', enviarEnlace: 'Enviarme el enlace', enlaceEnviado: 'Listo. Revisa tu correo y toca el enlace para entrar. Si no lo ves, busca en "Spam".',
      enlaceVencido: 'Ese enlace ya no sirve. Pide uno nuevo.', noRegistrado: 'Tu correo no está registrado en el portal. Pide a Arso Group que te agregue.',
      salir: 'Salir', hola: 'Hola', rentaDe: 'Renta de', venceDia: 'vence el día', pagarRenta: 'Pagar renta', pagada: 'pagada',
      sinLink: 'Paga como siempre lo haces. Arso Group marcará tu pago aquí cuando lo reciba.', reportar: 'Reportar un problema', mensaje: 'Enviar un mensaje',
      misReportes: 'Mis reportes', sinReportes: 'No tienes reportes.', pagosAnt: 'Pagos registrados', sinPagos: 'Todavía no hay pagos registrados.',
      volver: 'Volver', quePaso: '¿Qué pasó?', ejemplo: 'Ej.: El lavabo del baño gotea desde ayer.', agregarFoto: 'Agregar foto (opcional)', fotoLista: 'Foto lista:',
      urgente: 'Es urgente', urgenteHint: 'Fuga grande, sin luz, sin agua o sin A/C', enviarReporte: 'Enviar reporte', enviando: 'Enviando…',
      emergencia: '¿Emergencia de gas o fuego? Llama al 911.', otras: 'Otras emergencias:', reporteEnviado: 'Reporte enviado',
      reporteTexto: 'Arso Group ya lo recibió. Te avisaremos por mensaje.', alInicio: 'Volver al inicio', escribe: 'Escribe un mensaje…', enviar: 'Enviar',
      sinMensajes: 'Escríbenos aquí cualquier duda.', fotoGrande: 'La foto pesa más de 10 MB. Elige otra.', error: 'Algo falló. Revisa tu conexión e inténtalo otra vez.',
      estados: { nuevo: 'Recibido', en_proceso: 'En proceso', terminado: 'Terminado' }, ahora: 'Ahora',
      miContrato: 'Mi contrato', contratoTermina: 'Tu contrato termina el', contratoDesde: 'Empezó el', contratoVencido: 'Tu contrato terminó el',
      contratoRenovar: 'Si quieres renovar, mándanos un mensaje.', misDocumentos: 'Mis documentos', contratoYDocs: 'Contrato y documentos', abrir: 'Abrir', contrato: 'Contrato',
    },
    en: {
      otroIdioma: 'Español', entrarTitulo: 'Tenant portal', entrarTexto: 'Enter your email and we will send you a link to sign in. No password needed.',
      correo: 'Email', enviarEnlace: 'Send me the link', enlaceEnviado: 'Done. Check your email and tap the link to sign in. If you don\'t see it, check "Spam".',
      enlaceVencido: 'That link no longer works. Request a new one.', noRegistrado: 'Your email is not registered in the portal. Ask Arso Group to add you.',
      salir: 'Sign out', hola: 'Hi', rentaDe: 'Rent for', venceDia: 'due on day', pagarRenta: 'Pay rent', pagada: 'paid',
      sinLink: 'Pay the way you usually do. Arso Group will mark your payment here once received.', reportar: 'Report a problem', mensaje: 'Send a message',
      misReportes: 'My reports', sinReportes: 'You have no reports.', pagosAnt: 'Recorded payments', sinPagos: 'No payments recorded yet.',
      volver: 'Back', quePaso: 'What happened?', ejemplo: 'E.g.: The bathroom sink has been leaking since yesterday.', agregarFoto: 'Add a photo (optional)', fotoLista: 'Photo ready:',
      urgente: 'It\'s urgent', urgenteHint: 'Big leak, no power, no water or no A/C', enviarReporte: 'Send report', enviando: 'Sending…',
      emergencia: 'Gas or fire emergency? Call 911.', otras: 'Other emergencies:', reporteEnviado: 'Report sent',
      reporteTexto: 'Arso Group received it. We will message you.', alInicio: 'Back to home', escribe: 'Write a message…', enviar: 'Send',
      sinMensajes: 'Write to us here with any question.', fotoGrande: 'The photo is larger than 10 MB. Choose another one.', error: 'Something went wrong. Check your connection and try again.',
      estados: { nuevo: 'Received', en_proceso: 'In progress', terminado: 'Done' }, ahora: 'Now',
      miContrato: 'My lease', contratoTermina: 'Your lease ends on', contratoDesde: 'Started on', contratoVencido: 'Your lease ended on',
      contratoRenovar: 'If you want to renew, send us a message.', misDocumentos: 'My documents', contratoYDocs: 'Lease and documents', abrir: 'Open', contrato: 'Lease',
    },
  };
  let lang = localStorage.getItem('arso-lang') || (navigator.language || 'es').slice(0, 2);
  if (!T[lang]) lang = 'es';
  const t = (k) => T[lang][k];

  // ---------- Utilidades ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : String(kid));
    }
    return el;
  }
  const ICONOS = {
    llave: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    flecha: '<path d="M9 6l6 6-6 6"/>', atras: '<path d="M15 18l-6-6 6-6"/>',
    camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    check: '<path d="M5 12l5 5L20 7"/>', doc: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>', enviar: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  function icono(nombre, color = 'currentColor', size = 24) {
    const s = document.createElement('span');
    s.setAttribute('aria-hidden', 'true');
    s.style.display = 'inline-flex';
    // Solo dibujos fijos de este archivo, nunca datos.
    s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONOS[nombre]}</svg>`;
    return s;
  }
  const dinero = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(+n || 0);
  const loc = () => (lang === 'en' ? 'en-US' : 'es-MX');
  const fecha = (iso) => new Date(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  const fechaHora = (iso) => new Date(iso).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const nombreMes = (isoMes) => new Date(isoMes + 'T12:00:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' });
  // Fechas sin hora (AAAA-MM-DD), como las del contrato.
  const fechaDia = (d) => new Date(d + 'T12:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
  function hoyISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  const diasHasta = (d) => Math.round((new Date(d + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 86400000);
  function faltan(d) {
    const n = diasHasta(d);
    if (n < 0) return `venció hace ${-n} ${-n === 1 ? 'día' : 'días'}`;
    if (n === 0) return 'vence hoy';
    return `en ${n} ${n === 1 ? 'día' : 'días'}`;
  }
  // Enlaces temporales (1 hora) para abrir archivos privados.
  async function enlacesDocs(docs) {
    if (!docs.length) return {};
    const { data, error } = await sb.storage.from('documentos').createSignedUrls(docs.map((d) => d.archivo), 3600);
    if (error) { console.error(error); return {}; }
    return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  }
  function mesActual() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }
  const linkSeguro = (u) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : null);
  function ruta() {
    const r = location.hash.replace(/^#\/?/, '');
    return /access_token|error=|type=/.test(r) ? '' : r;
  }
  function marca(version) {
    const src = { completo: 'img/logo.png', claro: 'img/logo-horizontal-claro.png' }[version] || 'img/logo-horizontal.png';
    const alto = version === 'completo' ? 120 : 36;
    return h('img', { src, alt: C.empresa, style: `height:${alto}px;width:auto;display:block` });
  }
  function pinta(...nodos) { app.replaceChildren(...nodos); }
  function aviso(texto, error) { return h('div', { class: 'aviso' + (error ? ' error' : ''), role: error ? 'alert' : 'status' }, texto); }
  async function q(promesa) {
    const { data, error } = await promesa;
    if (error) throw error;
    return data;
  }
  // Para tablas nuevas: si todavía no se corrió su archivo SQL, se toma como lista vacía.
  async function opcional(promesa) {
    const { data, error } = await promesa;
    if (error && /PGRST205|42P01|PGRST204|42703/.test(error.code || '')) { console.warn('Falta correr un archivo SQL:', error.message); return []; }
    if (error) throw error;
    return data;
  }
  const detalle = (e) => h('p', { class: 'muted small', style: 'margin:0;overflow-wrap:anywhere' }, 'Detalle: ' + [e && e.status, e && (e.code || e.name), e && (e.message || String(e))].filter(Boolean).join(' · '));
  function fallo(e) {
    console.error(e);
    pinta(h('div', { class: 'wrap stack', style: 'padding-top:40px' }, aviso(t('error'), true), detalle(e),
      h('button', { class: 'btn claro', onclick: () => render() }, 'Reintentar / Retry')));
  }
  function cambiarIdioma() { lang = lang === 'es' ? 'en' : 'es'; localStorage.setItem('arso-lang', lang); document.documentElement.lang = lang; render(); }
  async function salir() { await sb.auth.signOut(); location.hash = ''; }

  // ---------- Arranque ----------
  async function init() {
    document.documentElement.lang = lang;
    if (!configurado) return pantallaConfig();
    const errorEnlace = /error_code=otp_expired|error=access_denied/.test(location.hash);
    const { data } = await sb.auth.getSession();
    st.session = data.session;
    sb.auth.onAuthStateChange((evento, session) => {
      const antes = st.session?.user?.id, ahora = session?.user?.id;
      st.session = session;
      if (antes !== ahora) setTimeout(() => cargarRol().then(render).catch(fallo), 0);
    });
    await cargarRol();
    if (errorEnlace) history.replaceState(null, '', location.pathname);
    render(errorEnlace);
    window.addEventListener('hashchange', () => render());
  }

  async function cargarRol() {
    st.rol = null; st.yo = null;
    if (!st.session) return;
    if (await q(sb.rpc('es_admin'))) { st.rol = 'admin'; return; }
    st.yo = await q(sb.from('inquilinos').select('*').eq('email', st.session.user.email.toLowerCase()).maybeSingle());
    st.rol = st.yo ? 'inquilino' : 'ninguno';
  }

  function render(errorEnlace) {
    clearInterval(st.timer); st.timer = null;
    const id = ++st.renderId;
    const vigente = () => id === st.renderId;
    let p;
    if (!st.session) p = pantallaEntrar(errorEnlace);
    else if (st.rol === 'admin') p = rutaAdmin(vigente);
    else if (st.rol === 'inquilino') p = rutaInquilino(vigente);
    else p = pantallaNoRegistrado();
    Promise.resolve(p).catch(fallo);
    window.scrollTo(0, 0);
  }

  function pantallaConfig() {
    pinta(h('div', { class: 'wrap stack', style: 'padding-top:40px' },
      h('h1', {}, 'Falta un paso'),
      h('p', {}, 'Abre el archivo config.js y pega ahí el Project URL y la anon public key de tu proyecto de Supabase.')));
  }

  // ---------- Entrar ----------
  function pantallaEntrar(errorEnlace) {
    const msg = h('div');
    if (errorEnlace) msg.append(aviso(t('enlaceVencido'), true));
    const email = h('input', { type: 'email', id: 'email', required: true, autocomplete: 'email', inputmode: 'email' });
    const boton = h('button', { class: 'btn', type: 'submit' }, t('enviarEnlace'));
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault();
      boton.disabled = true; msg.replaceChildren();
      const { error } = await sb.auth.signInWithOtp({ email: email.value.trim().toLowerCase(), options: { emailRedirectTo: location.origin + location.pathname } });
      boton.disabled = false;
      if (error) console.error(error);
      msg.replaceChildren(...(error ? [aviso(error.status === 429 ? 'Espera un minuto antes de pedir otro enlace.' : t('error'), true), detalle(error)] : [aviso(t('enlaceEnviado'))]));
    } },
      h('label', { class: 'campo', for: 'email' }, t('correo'), email), boton);
    pinta(h('div', { class: 'wrap' },
      h('header', { class: 'top', style: 'justify-content:flex-end' }, h('button', { class: 'link', onclick: cambiarIdioma }, t('otroIdioma'))),
      h('div', { style: 'display:flex;justify-content:center;padding:8px 0 16px' }, marca('completo')),
      h('main', { class: 'stack', style: 'padding-top:8px' }, h('h1', {}, t('entrarTitulo')), h('p', { class: 'muted', style: 'margin:0' }, t('entrarTexto')), form, msg)));
  }

  function pantallaNoRegistrado() {
    pinta(h('div', { class: 'wrap' },
      h('header', { class: 'top' }, marca(), h('button', { class: 'link', onclick: salir }, t('salir'))),
      h('main', { class: 'stack', style: 'padding-top:24px' }, aviso(t('noRegistrado'), true), h('p', { class: 'muted' }, st.session.user.email))));
  }

  // ---------- Inquilino ----------
  function rutaInquilino(vigente) {
    const r = ruta();
    if (r === 'reportar') return inqReportar();
    if (r === 'mensajes') return inqMensajes(vigente);
    return inqInicio(vigente);
  }

  function encabezadoInq() {
    return h('header', { class: 'top' }, marca(),
      h('div', { class: 'row' }, h('button', { class: 'link', onclick: cambiarIdioma }, t('otroIdioma')), h('button', { class: 'link', onclick: salir }, t('salir'))));
  }
  function encabezadoVolver(titulo) {
    return h('header', { class: 'top', style: 'justify-content:flex-start' },
      h('a', { href: '#', 'aria-label': t('volver'), style: 'width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:inherit' }, icono('atras')),
      h('h1', { style: 'font-size:21px' }, titulo));
  }

  async function inqInicio(vigente) {
    const yo = st.yo;
    pinta(h('div', { class: 'wrap' }, encabezadoInq(), h('p', { class: 'cargando' }, '…')));
    const [pagos, reportes, docs] = await Promise.all([
      q(sb.from('pagos').select('mes,monto').eq('inquilino_id', yo.id).order('mes', { ascending: false }).limit(6)),
      q(sb.from('reportes').select('id,descripcion,estado,creado,urgente').eq('inquilino_id', yo.id).order('creado', { ascending: false }).limit(5)),
      opcional(sb.from('documentos').select('id,nombre,es_contrato,archivo,creado').eq('inquilino_id', yo.id).order('creado', { ascending: false })),
    ]);
    const urls = await enlacesDocs(docs);
    if (!vigente()) return;
    const mes = mesActual();
    const pagado = pagos.some((p) => p.mes === mes);
    const link = linkSeguro(yo.link_pago);

    const tarjeta = h('section', { class: 'card oscura stack', style: 'gap:12px' });
    if (pagado) {
      tarjeta.append(h('div', { class: 'row' }, h('span', { style: 'width:44px;height:44px;border-radius:50%;background:#3B7A44;display:flex;align-items:center;justify-content:center' }, icono('check', '#fff')),
        h('div', { style: 'font-size:18px;font-weight:600' }, `${t('rentaDe')} ${nombreMes(mes)} ${t('pagada')}`)));
    } else {
      tarjeta.append(h('div', { class: 'muted small', style: 'font-size:14px' }, `${t('rentaDe')} ${nombreMes(mes)} · ${t('venceDia')} ${yo.dia_pago}`),
        h('div', { class: 'big' }, dinero(yo.renta)),
        link ? h('a', { class: 'btn oro', href: link, target: '_blank', rel: 'noopener noreferrer' }, t('pagarRenta'))
             : h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, t('sinLink')));
    }

    pinta(h('div', { class: 'wrap' }, encabezadoInq(),
      h('main', { class: 'stack' },
        h('div', {}, h('h1', {}, `${t('hola')}, ${yo.nombre.split(' ')[0]}`), yo.propiedad ? h('p', { class: 'muted', style: 'margin:4px 0 0' }, yo.propiedad) : null),
        tarjeta,
        h('a', { class: 'accion', href: '#reportar' }, icono('llave', '#3B7A44'), h('span', { class: 'txt' }, t('reportar')), icono('flecha', '#5A6270', 20)),
        h('a', { class: 'accion', href: '#mensajes' }, icono('chat', '#3B7A44'), h('span', { class: 'txt' }, t('mensaje')), icono('flecha', '#5A6270', 20)),
        seccionContrato(yo, docs, urls),
        h('section', {}, h('h2', {}, t('misReportes')),
          h('div', { class: 'card lista', style: 'padding:4px 16px' },
            reportes.length ? reportes.map((r) => h('div', { class: 'row between' },
              h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:500;overflow-wrap:anywhere' }, r.descripcion.length > 60 ? r.descripcion.slice(0, 60) + '…' : r.descripcion), h('div', { class: 'muted small' }, fecha(r.creado))),
              h('span', { class: 'pill ' + r.estado }, t('estados')[r.estado])))
              : h('div', { class: 'muted' }, t('sinReportes')))),
        h('section', {}, h('h2', {}, t('pagosAnt')),
          h('div', { class: 'card lista', style: 'padding:4px 16px' },
            pagos.length ? pagos.map((p) => h('div', { class: 'row between' }, h('span', {}, nombreMes(p.mes)), h('span', { style: 'font-variant-numeric:tabular-nums' }, dinero(p.monto) + ' ✓')))
              : h('div', { class: 'muted' }, t('sinPagos')))))));
  }

  function seccionContrato(yo, docs, urls) {
    if (!yo.contrato_fin && !docs.length) return null;
    const partes = [];
    if (yo.contrato_fin) {
      const n = diasHasta(yo.contrato_fin);
      partes.push(h('div', { style: 'padding:12px 0' },
        h('div', { style: 'font-weight:600' }, `${t(n < 0 ? 'contratoVencido' : 'contratoTermina')} ${fechaDia(yo.contrato_fin)}`),
        yo.contrato_inicio ? h('div', { class: 'muted small' }, `${t('contratoDesde')} ${fechaDia(yo.contrato_inicio)}`) : null,
        n <= 60 ? h('div', { class: 'muted small' }, h('a', { href: '#mensajes' }, t('contratoRenovar'))) : null));
    }
    for (const d of docs) {
      const url = urls[d.archivo];
      partes.push(h('div', { class: 'row between' },
        h('div', { class: 'row', style: 'min-width:0;gap:10px' }, icono('doc', '#3B7A44', 22),
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:500;overflow-wrap:anywhere' }, d.nombre),
            h('div', { class: 'muted small' }, (d.es_contrato ? t('contrato') + ' · ' : '') + fecha(d.creado)))),
        url ? h('a', { class: 'btn chico claro', href: url, target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, t('abrir')) : null));
    }
    return h('section', {}, h('h2', {}, t(!docs.length ? 'miContrato' : yo.contrato_fin ? 'contratoYDocs' : 'misDocumentos')),
      h('div', { class: 'card lista', style: 'padding:4px 16px' }, partes));
  }

  function inqReportar() {
    const yo = st.yo;
    const msg = h('div');
    const desc = h('textarea', { id: 'desc', required: true, maxlength: '4000', placeholder: t('ejemplo') });
    const nombreFoto = h('span', {}, t('agregarFoto'));
    const foto = h('input', { type: 'file', accept: 'image/*', 'aria-label': t('agregarFoto'), onchange: () => {
      const f = foto.files[0];
      nombreFoto.textContent = f ? `${t('fotoLista')} ${f.name}` : t('agregarFoto');
    } });
    const urg = h('input', { type: 'checkbox', id: 'urg' });
    const boton = h('button', { class: 'btn', type: 'submit' }, t('enviarReporte'));
    const form = h('form', { class: 'stack', style: 'gap:20px', onsubmit: async (e) => {
      e.preventDefault();
      msg.replaceChildren();
      const f = foto.files[0];
      if (f && f.size > 10 * 1024 * 1024) { msg.append(aviso(t('fotoGrande'), true)); return; }
      boton.disabled = true; boton.textContent = t('enviando');
      try {
        let ruta = null;
        if (f) {
          const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
          ruta = `${yo.id}/${crypto.randomUUID()}.${ext}`;
          await q(sb.storage.from('fotos').upload(ruta, f, { contentType: f.type || 'image/jpeg' }));
        }
        await q(sb.from('reportes').insert({ inquilino_id: yo.id, descripcion: desc.value.trim(), urgente: urg.checked, foto: ruta }));
        pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('reportar')),
          h('div', { class: 'ok' }, h('div', { class: 'circ' }, icono('check', '#23502A', 30)), h('h1', { style: 'font-size:22px' }, t('reporteEnviado')),
            h('p', { class: 'muted', style: 'margin:0' }, t('reporteTexto')), h('a', { class: 'btn', href: '#', style: 'margin-top:12px' }, t('alInicio')))));
      } catch (err) {
        console.error(err);
        boton.disabled = false; boton.textContent = t('enviarReporte');
        msg.append(aviso(t('error'), true));
      }
    } },
      h('label', { class: 'campo', for: 'desc' }, t('quePaso'), desc),
      h('div', { class: 'foto' }, icono('camara', 'currentColor', 22), nombreFoto, foto),
      h('label', { class: 'check', for: 'urg' }, urg, h('span', {}, h('span', { style: 'display:block;font-weight:600' }, t('urgente')), h('span', { class: 'muted small' }, t('urgenteHint')))),
      boton, msg,
      h('p', { class: 'muted small', style: 'text-align:center;margin:0;line-height:1.6' }, t('emergencia'), h('br'), t('otras'), ' ', C.telefono ? h('a', { href: 'tel:+1' + C.telefono.replace(/\D/g, '').slice(-10) }, C.telefono) : ''));
    pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('reportar')), h('main', {}, form)));
  }

  async function inqMensajes(vigente) {
    await vistaChat({ inquilinoId: st.yo.id, soyAdmin: false, vigente,
      cabecera: encabezadoVolver(C.empresa), contenedor: (chat) => h('div', { class: 'wrap' }, chat) });
  }

  // ---------- Chat (lo usan los dos lados) ----------
  async function vistaChat({ inquilinoId, soyAdmin, vigente, cabecera, contenedor, encima }) {
    const lista = h('div', { class: 'chat', role: 'log' });
    const texto = h('textarea', { rows: '1', maxlength: '4000', placeholder: t('escribe'), 'aria-label': t('escribe') });
    const boton = h('button', { class: 'enviar', type: 'submit', 'aria-label': t('enviar') }, icono('enviar', '#fff', 20));
    let ultimo = '';
    async function cargar() {
      const msgs = await q(sb.from('mensajes').select('id,de_admin,texto,creado,leido').eq('inquilino_id', inquilinoId).order('creado').limit(300));
      if (!vigente()) return;
      const firma = msgs.map((m) => m.id).join(',');
      if (firma === ultimo) return;
      ultimo = firma;
      lista.replaceChildren(...(msgs.length ? msgs.flatMap((m) => {
        const mio = m.de_admin === soyAdmin;
        return [h('div', { class: 'burbuja ' + (mio ? 'yo' : 'ellos') }, m.texto),
          h('div', { class: 'meta' + (mio ? ' yo-m' : '') }, (m.de_admin && !soyAdmin ? C.empresa + ' · ' : '') + fechaHora(m.creado))];
      }) : [h('p', { class: 'muted', style: 'text-align:center' }, t('sinMensajes'))]));
      lista.lastElementChild?.scrollIntoView({ block: 'end' });
      if (soyAdmin && msgs.some((m) => !m.de_admin && !m.leido)) {
        await sb.from('mensajes').update({ leido: true }).eq('inquilino_id', inquilinoId).eq('de_admin', false).eq('leido', false);
      }
    }
    const form = h('form', { class: 'escribir', onsubmit: async (e) => {
      e.preventDefault();
      const v = texto.value.trim();
      if (!v) return;
      boton.disabled = true;
      try {
        await q(sb.from('mensajes').insert({ inquilino_id: inquilinoId, texto: v, de_admin: soyAdmin }));
        texto.value = '';
        await cargar();
      } catch (err) { console.error(err); alert(t('error')); }
      boton.disabled = false; texto.focus();
    } }, texto, boton);
    texto.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
    pinta(contenedor(h('div', {}, cabecera, encima || null, h('main', { class: 'stack' }, lista, form))));
    await cargar();
    if (vigente()) st.timer = setInterval(() => cargar().catch(console.error), 10000);
  }

  // ---------- Administración ----------
  function rutaAdmin(vigente) {
    lang = 'es';
    const r = ruta();
    if (r === 'inquilinos') return admInquilinos(vigente);
    if (r === 'nuevo') return admNuevo(vigente);
    if (r === 'propiedades') return admPropiedades(vigente);
    if (r.startsWith('inquilino/')) return admInquilino(r.slice(10), vigente);
    if (r.startsWith('reporte/')) return admReporte(r.slice(8), vigente);
    return admResumen(vigente);
  }

  function barraAdmin(activa, nuevos) {
    const tab = (href, txt, clave, extra) => h('a', { href, 'aria-current': activa === clave ? 'page' : null }, txt, extra || null);
    return h('header', { class: 'top oscuro' },
      h('div', { class: 'row', style: 'gap:20px;flex-wrap:wrap' }, marca('claro'),
        h('nav', { class: 'tabs', 'aria-label': 'Secciones' }, tab('#', 'Resumen', 'resumen', nuevos ? h('span', { class: 'badge' }, nuevos) : null), tab('#inquilinos', 'Inquilinos', 'inquilinos'), tab('#propiedades', 'Propiedades', 'propiedades'))),
      h('button', { class: 'link', onclick: salir }, 'Salir'));
  }
  const paginaAdmin = (activa, ...contenido) => h('div', {}, barraAdmin(activa), h('main', { class: 'wrap ancho stack', style: 'padding-top:24px' }, ...contenido));

  async function admResumen(vigente) {
    pinta(paginaAdmin('resumen', h('p', { class: 'cargando' }, 'Cargando…')));
    const mes = mesActual();
    const [inqs, pagos, reps, msgs] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('activo', true).order('nombre')),
      q(sb.from('pagos').select('id,inquilino_id').eq('mes', mes)),
      q(sb.from('reportes').select('id,inquilino_id,descripcion,urgente,estado,creado').neq('estado', 'terminado').order('urgente', { ascending: false }).order('creado')),
      q(sb.from('mensajes').select('inquilino_id,texto,creado').eq('de_admin', false).eq('leido', false).order('creado', { ascending: false })),
    ]);
    if (!vigente()) return;
    const porId = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const pagoDe = Object.fromEntries(pagos.map((p) => [p.inquilino_id, p.id]));
    const ultimoMsg = new Map();
    for (const m of msgs) if (!ultimoMsg.has(m.inquilino_id)) ultimoMsg.set(m.inquilino_id, m);
    const nombre = (id) => porId[id]?.nombre || '—';
    const porVencer = inqs.filter((i) => i.contrato_fin && diasHasta(i.contrato_fin) <= 60).sort((a, b) => a.contrato_fin.localeCompare(b.contrato_fin));

    const filasPago = inqs.map((i) => {
      const pid = pagoDe[i.id];
      const boton = h('button', { class: 'btn chico ' + (pid ? 'claro' : ''), onclick: async () => {
        boton.disabled = true;
        try {
          if (pid) await q(sb.from('pagos').delete().eq('id', pid));
          else await q(sb.from('pagos').insert({ inquilino_id: i.id, mes, monto: i.renta }));
          render();
        } catch (e) { console.error(e); boton.disabled = false; alert('No se pudo guardar. Inténtalo otra vez.'); }
      } }, pid ? 'Deshacer' : 'Marcar pagado');
      return h('tr', {},
        h('td', {}, h('a', { href: '#inquilino/' + i.id }, i.nombre)), h('td', {}, i.propiedad), h('td', { class: 'num' }, dinero(i.renta)), h('td', { class: 'num' }, i.dia_pago),
        h('td', {}, h('span', { class: 'pill ' + (pid ? 'pagado' : 'pendiente') }, pid ? 'Pagado' : 'Pendiente')), h('td', {}, boton));
    });

    pinta(paginaAdmin('resumen',
      h('div', { class: 'tiles' },
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, `Pagaron en ${nombreMes(mes)}`), h('div', { class: 'big' }, `${pagos.filter((p) => porId[p.inquilino_id]).length} de ${inqs.length}`)),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Reportes abiertos'), h('div', { class: 'big' }, reps.length)),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Mensajes nuevos'), h('div', { class: 'big' }, msgs.length))),
      h('div', { class: 'grid' },
        h('section', { class: 'card' }, h('h2', {}, 'Reportes de mantenimiento'),
          h('div', { class: 'lista' }, reps.length ? reps.map((r) => h('a', { href: '#reporte/' + r.id, class: 'row between', style: 'color:inherit;font-weight:400' },
            h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, r.urgente ? h('span', { class: 'urg' }, 'Urgente · ') : null, r.descripcion.slice(0, 70)),
              h('div', { class: 'muted small' }, `${nombre(r.inquilino_id)} · ${porId[r.inquilino_id]?.propiedad || ''} · ${fecha(r.creado)}`)),
            h('span', { class: 'pill ' + r.estado }, T.es.estados[r.estado]))) : h('div', { class: 'muted' }, 'No hay reportes abiertos.'))),
        h('section', { class: 'card' }, h('h2', {}, 'Mensajes nuevos'),
          h('div', { class: 'lista' }, ultimoMsg.size ? [...ultimoMsg.values()].map((m) => h('a', { href: '#inquilino/' + m.inquilino_id, style: 'display:block;color:inherit;font-weight:400' },
            h('div', { style: 'font-weight:600' }, nombre(m.inquilino_id)), h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, m.texto.slice(0, 90)))) : h('div', { class: 'muted' }, 'No hay mensajes sin leer.'))),
        h('section', { class: 'card' }, h('h2', {}, 'Contratos por vencer'),
          h('div', { class: 'lista' }, porVencer.length ? porVencer.map((i) => h('a', { href: '#inquilino/' + i.id, class: 'row between', style: 'color:inherit;font-weight:400' },
            h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, i.nombre), h('div', { class: 'muted small' }, `${i.propiedad || ''} · termina el ${fechaDia(i.contrato_fin)}`)),
            h('span', { class: 'pill ' + (diasHasta(i.contrato_fin) <= 30 ? 'urgente' : 'pendiente') }, faltan(i.contrato_fin))))
            : h('div', { class: 'muted' }, 'Ningún contrato termina en los próximos 60 días.')))),
      h('section', { class: 'card', style: 'padding:0' },
        h('h2', { style: 'padding:16px 16px 4px' }, `Pagos de ${nombreMes(mes)}`),
        inqs.length ? h('div', { class: 'tabla-box' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Inquilino'), h('th', { scope: 'col' }, 'Propiedad'), h('th', { scope: 'col', class: 'num' }, 'Renta'), h('th', { scope: 'col', class: 'num' }, 'Día'), h('th', { scope: 'col' }, 'Estado'), h('th', { scope: 'col' }, h('span', { class: 'muted' }, 'Acción')))),
          h('tbody', {}, filasPago)))
          : h('p', { style: 'padding:0 16px 16px' }, 'Todavía no hay inquilinos. ', h('a', { href: '#nuevo' }, 'Agrega el primero'), '.'))));
  }

  async function admInquilinos(vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const inqs = await q(sb.from('inquilinos').select('*').order('activo', { ascending: false }).order('nombre'));
    if (!vigente()) return;
    pinta(paginaAdmin('inquilinos',
      h('div', { class: 'row between' }, h('h1', {}, 'Inquilinos'), h('a', { class: 'btn chico', href: '#nuevo' }, 'Agregar inquilino')),
      h('section', { class: 'card', style: 'padding:0' }, h('div', { class: 'tabla-box' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Nombre'), h('th', { scope: 'col' }, 'Correo'), h('th', { scope: 'col' }, 'Propiedad'), h('th', { scope: 'col', class: 'num' }, 'Renta'), h('th', { scope: 'col' }, 'Enlace de pago'), h('th', { scope: 'col' }, 'Contrato hasta'), h('th', { scope: 'col' }, 'Estado'))),
        h('tbody', {}, inqs.length ? inqs.map((i) => h('tr', {},
          h('td', {}, h('a', { href: '#inquilino/' + i.id }, i.nombre)), h('td', {}, i.email), h('td', {}, i.propiedad), h('td', { class: 'num' }, dinero(i.renta)),
          h('td', {}, linkSeguro(i.link_pago) ? 'Sí' : h('span', { class: 'muted' }, 'No')),
          h('td', {}, i.contrato_fin ? h('span', { class: i.activo && diasHasta(i.contrato_fin) <= 60 ? 'urg' : '' }, fechaDia(i.contrato_fin)) : h('span', { class: 'muted' }, '—')), h('td', {}, i.activo ? 'Activo' : h('span', { class: 'muted' }, 'Inactivo'))))
          : h('tr', {}, h('td', { colspan: '7', class: 'muted' }, 'Todavía no hay inquilinos.'))))))));
  }

  const listaPropiedades = () => opcional(sb.from('propiedades').select('id,nombre,unidades').order('nombre'));
  async function admNuevo(vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const props = await listaPropiedades();
    if (!vigente()) return;
    pinta(paginaAdmin('inquilinos', h('a', { href: '#inquilinos' }, '‹ Inquilinos'), h('h1', {}, 'Agregar inquilino'), admFormInquilino(null, props)));
  }

  function admFormInquilino(inq, props) {
    const nuevo = !inq;
    const campo = (etq, input) => h('label', { class: 'campo' }, etq, input);
    const f = {
      nombre: h('input', { type: 'text', required: true, value: inq?.nombre || '' }),
      email: h('input', { type: 'email', required: true, value: inq?.email || '' }),
      propiedad_id: h('select', {}, h('option', { value: '' }, props.length ? '— Elige una propiedad —' : '— Primero agrega propiedades —'),
        props.map((p) => h('option', { value: String(p.id), selected: inq?.propiedad_id === p.id }, p.nombre + (p.unidades ? ` (unidades ${p.unidades})` : '')))),
      unidad: h('input', { type: 'text', maxlength: '20', value: inq?.unidad || '', placeholder: 'Ej.: 1 (opcional)' }),
      renta: h('input', { type: 'number', min: '0', step: '0.01', required: true, value: inq?.renta ?? '' }),
      dia_pago: h('input', { type: 'number', min: '1', max: '31', required: true, value: inq?.dia_pago ?? 1 }),
      link_pago: h('input', { type: 'url', value: inq?.link_pago || '', placeholder: 'https://… (opcional)' }),
      contrato_inicio: h('input', { type: 'date', value: inq?.contrato_inicio || '' }),
      contrato_fin: h('input', { type: 'date', value: inq?.contrato_fin || '' }),
      activo: h('input', { type: 'checkbox', checked: inq ? inq.activo : true, style: 'width:22px;height:22px' }),
    };
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, nuevo ? 'Guardar inquilino' : 'Guardar cambios');
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const link = f.link_pago.value.trim();
      if (link && !linkSeguro(link)) { msg.append(aviso('El enlace de pago debe empezar con https://', true)); return; }
      const ini = f.contrato_inicio.value || null, fin = f.contrato_fin.value || null;
      if (ini && fin && fin < ini) { msg.append(aviso('El contrato no puede terminar antes de empezar.', true)); return; }
      if (!f.propiedad_id.value && !inq?.propiedad) { msg.append(aviso('Elige la propiedad.', true)); return; }
      const datos = { nombre: f.nombre.value.trim(), email: f.email.value.trim().toLowerCase(),
        propiedad_id: f.propiedad_id.value ? +f.propiedad_id.value : null, unidad: f.unidad.value.trim(),
        renta: +f.renta.value, dia_pago: +f.dia_pago.value, link_pago: link || null, contrato_inicio: ini, contrato_fin: fin, activo: f.activo.checked };
      boton.disabled = true;
      try {
        const fila = nuevo ? await q(sb.from('inquilinos').insert(datos).select().single())
                           : await q(sb.from('inquilinos').update(datos).eq('id', inq.id).select().single());
        location.hash = '#inquilino/' + fila.id;
        if (!nuevo) render();
      } catch (err) {
        console.error(err); boton.disabled = false;
        msg.append(aviso(err.code === '23505' ? 'Ya existe un inquilino con ese correo.' : 'No se pudo guardar. Revisa los datos.', true), err.code === '23505' ? null : detalle(err));
      }
    } },
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(240px,1fr))' },
        campo('Nombre', f.nombre), campo('Correo', f.email), campo('Propiedad', f.propiedad_id), campo('Unidad', f.unidad), campo('Renta mensual ($)', f.renta), campo('Día de pago', f.dia_pago), campo('Enlace para pagar', f.link_pago),
        campo('Contrato empieza', f.contrato_inicio), campo('Contrato termina', f.contrato_fin)),
      h('label', { class: 'row', style: 'font-weight:600' }, f.activo, 'Activo (puede entrar al portal)'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'El inquilino entra escribiendo este correo en el portal. Si quitas "Activo", ya no podrá entrar. Con la fecha de fin del contrato te avisamos por correo 60, 30 y 7 días antes.'),
      inq && !inq.propiedad_id && inq.propiedad ? h('p', { class: 'muted small', style: 'margin:0' }, `Dirección escrita antes: "${inq.propiedad}". Elige la propiedad de la lista para ligarlo.`) : null,
      h('div', { class: 'row' }, boton), msg);
    return form;
  }

  async function admInquilino(id, vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [inq, reps, pagos, docs, props] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('id', id).maybeSingle()),
      q(sb.from('reportes').select('id,descripcion,estado,creado,urgente').eq('inquilino_id', id).order('creado', { ascending: false }).limit(20)),
      q(sb.from('pagos').select('mes,monto').eq('inquilino_id', id).order('mes', { ascending: false }).limit(12)),
      opcional(sb.from('documentos').select('*').eq('inquilino_id', id).order('creado', { ascending: false })),
      listaPropiedades(),
    ]);
    const urls = await enlacesDocs(docs);
    if (!vigente()) return;
    if (!inq) { pinta(paginaAdmin('inquilinos', aviso('No se encontró ese inquilino.', true))); return; }
    const lado = h('div', { class: 'stack' },
      h('details', { class: 'card' }, h('summary', { style: 'font-weight:600;cursor:pointer;min-height:32px' }, 'Datos del inquilino'), h('div', { style: 'margin-top:12px' }, admFormInquilino(inq, props))),
      admDocumentos(inq, docs, urls),
      h('section', { class: 'card' }, h('h2', {}, 'Reportes'), h('div', { class: 'lista' }, reps.length ? reps.map((r) => h('a', { href: '#reporte/' + r.id, class: 'row between', style: 'color:inherit;font-weight:400' },
        h('span', { style: 'overflow-wrap:anywhere' }, r.urgente ? h('span', { class: 'urg' }, 'Urgente · ') : null, r.descripcion.slice(0, 60), h('span', { class: 'muted small' }, ' · ' + fecha(r.creado))),
        h('span', { class: 'pill ' + r.estado }, T.es.estados[r.estado]))) : h('div', { class: 'muted' }, 'Sin reportes.'))),
      h('section', { class: 'card' }, h('h2', {}, 'Pagos registrados'), h('div', { class: 'lista' }, pagos.length ? pagos.map((p) => h('div', { class: 'row between' }, h('span', {}, nombreMes(p.mes)), h('span', {}, dinero(p.monto)))) : h('div', { class: 'muted' }, 'Sin pagos registrados.'))));
    await vistaChat({ inquilinoId: id, soyAdmin: true, vigente,
      cabecera: h('div', { class: 'stack', style: 'gap:4px;margin-bottom:12px' }, h('a', { href: '#inquilinos' }, '‹ Inquilinos'), h('h1', {}, inq.nombre), h('div', { class: 'muted' }, `${inq.propiedad} · ${inq.email}`),
        inq.contrato_fin ? h('div', { class: 'muted small' }, `Contrato hasta el ${fechaDia(inq.contrato_fin)} (${faltan(inq.contrato_fin)})`) : null, h('h2', { style: 'margin-top:16px' }, 'Conversación')),
      contenedor: (chat) => paginaAdmin('inquilinos', h('div', { class: 'grid', style: 'align-items:start' }, chat, lado)) });
  }

  async function admPropiedades(vigente) {
    pinta(paginaAdmin('propiedades', h('p', { class: 'cargando' }, 'Cargando…')));
    const [props, inqs] = await Promise.all([
      listaPropiedades(),
      q(sb.from('inquilinos').select('*').eq('activo', true).order('nombre')),
    ]);
    if (!vigente()) return;
    const deProp = (id) => inqs.filter((i) => i.propiedad_id === id);

    // Formulario para agregar o cambiar una propiedad.
    function formProp(p, alTerminar) {
      const nombre = h('input', { type: 'text', required: true, maxlength: '200', value: p?.nombre || '', placeholder: 'Ej.: 123 E Main St', 'aria-label': 'Nombre o dirección' });
      const unidades = h('input', { type: 'text', maxlength: '200', value: p?.unidades || '', placeholder: 'Ej.: 1 y 2 (opcional)', 'aria-label': 'Unidades' });
      const msg = h('div');
      const boton = h('button', { class: 'btn chico', type: 'submit' }, p ? 'Guardar' : 'Agregar propiedad');
      return h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren(); boton.disabled = true;
        const datos = { nombre: nombre.value.trim(), unidades: unidades.value.trim() };
        try {
          if (p) await q(sb.from('propiedades').update(datos).eq('id', p.id));
          else await q(sb.from('propiedades').insert(datos));
          render();
        } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar. Inténtalo otra vez.', true), detalle(err)); }
      } },
        h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px' },
          h('label', { class: 'campo' }, 'Nombre o dirección', nombre), h('label', { class: 'campo' }, 'Unidades', unidades)),
        h('div', { class: 'row', style: 'gap:8px' }, boton, alTerminar ? h('button', { class: 'btn chico claro', type: 'button', onclick: alTerminar }, 'Cancelar') : null), msg);
    }

    const filas = props.map((p) => {
      const suyos = deProp(p.id);
      const fila = h('div', { class: 'row between', style: 'align-items:flex-start' });
      const ver = () => fila.replaceChildren(
        h('div', { style: 'min-width:0' },
          h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, p.nombre),
          h('div', { class: 'muted small' }, [p.unidades ? `Unidades ${p.unidades}` : null,
            suyos.length ? suyos.map((i) => i.nombre + (i.unidad ? ` (${i.unidad})` : '')).join(', ') : 'Sin inquilinos'].filter(Boolean).join(' · '))),
        h('div', { class: 'row', style: 'gap:8px' },
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: editar }, 'Cambiar'),
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async (e) => {
            const aviso2 = suyos.length ? `\n\n${suyos.length === 1 ? 'Tiene 1 inquilino' : `Tiene ${suyos.length} inquilinos`}. Seguirán en el portal con la dirección escrita, pero sin ligarse a la lista.` : '';
            if (!confirm(`¿Borrar "${p.nombre}" de la lista?${aviso2}`)) return;
            e.target.disabled = true;
            try { await q(sb.from('propiedades').delete().eq('id', p.id)); render(); }
            catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar. Inténtalo otra vez.'); }
          } }, 'Borrar')));
      function editar() { fila.replaceChildren(h('div', { style: 'flex:1' }, formProp(p, ver))); }
      ver();
      return fila;
    });

    pinta(paginaAdmin('propiedades',
      h('div', { class: 'row between' }, h('h1', {}, 'Propiedades'), h('span', { class: 'muted' }, `${props.length} en total`)),
      h('section', { class: 'card' }, h('h2', {}, 'Nueva propiedad'), formProp(null)),
      h('section', { class: 'card' }, h('div', { class: 'lista' }, filas.length ? filas : h('div', { class: 'muted' }, 'Todavía no hay propiedades.'))),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Si cambias el nombre de una propiedad, también se cambia en sus inquilinos. Los inquilinos no ven esta lista.')));
  }

  function admDocumentos(inq, docs, urls) {
    const lista = docs.map((d) => {
      const borrar = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async () => {
        if (!confirm(`¿Borrar "${d.nombre}"? ${inq.nombre} ya no lo podrá ver.`)) return;
        borrar.disabled = true;
        try {
          await q(sb.from('documentos').delete().eq('id', d.id));
          const { error } = await sb.storage.from('documentos').remove([d.archivo]);
          if (error) console.error(error);
          render();
        } catch (e) { console.error(e); borrar.disabled = false; alert('No se pudo borrar. Inténtalo otra vez.'); }
      } }, 'Borrar');
      const url = urls[d.archivo];
      return h('div', { class: 'row between' },
        h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, d.nombre),
          h('div', { class: 'muted small' }, (d.es_contrato ? 'Contrato · ' : '') + fecha(d.creado))),
        h('div', { class: 'row', style: 'gap:8px' },
          url ? h('a', { class: 'btn chico claro', href: url, target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, 'Abrir') : null, borrar));
    });

    const nombre = h('input', { type: 'text', required: true, maxlength: '200', placeholder: 'Ej.: Contrato 2026-2027' });
    const archivo = h('input', { type: 'file', required: true, accept: 'application/pdf,image/*', onchange: () => {
      const f = archivo.files[0];
      if (f && !nombre.value.trim()) nombre.value = f.name.replace(/\.[^.]+$/, '').slice(0, 200);
    } });
    const esContrato = h('input', { type: 'checkbox', style: 'width:22px;height:22px' });
    const msg = h('div');
    const boton = h('button', { class: 'btn chico', type: 'submit' }, 'Subir documento');
    const form = h('form', { class: 'stack', style: 'gap:12px;margin-top:16px', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const f = archivo.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { msg.append(aviso('El archivo pesa más de 20 MB. Elige otro.', true)); return; }
      const ext = (f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
      const ruta = `${inq.id}/${crypto.randomUUID()}.${ext}`;
      boton.disabled = true; boton.textContent = 'Subiendo…';
      try {
        await q(sb.storage.from('documentos').upload(ruta, f, { contentType: f.type || 'application/pdf' }));
        try { await q(sb.from('documentos').insert({ inquilino_id: inq.id, nombre: nombre.value.trim(), es_contrato: esContrato.checked, archivo: ruta })); }
        catch (err) { await sb.storage.from('documentos').remove([ruta]); throw err; }
        render();
      } catch (err) {
        console.error(err); boton.disabled = false; boton.textContent = 'Subir documento';
        msg.append(aviso(/mime|type/i.test(err.message || '') ? 'Ese tipo de archivo no se puede subir. Usa PDF o foto.' : 'No se pudo subir. Inténtalo otra vez.', true), detalle(err));
      }
    } },
      h('label', { class: 'campo' }, 'Archivo (PDF o foto)', archivo),
      h('label', { class: 'campo' }, 'Nombre', nombre),
      h('label', { class: 'row', style: 'font-weight:600' }, esContrato, 'Es el contrato'),
      h('div', {}, boton), msg);

    return h('section', { class: 'card' }, h('h2', {}, 'Documentos'),
      h('p', { class: 'muted small', style: 'margin:0 0 4px' }, `${inq.nombre} puede ver y descargar estos documentos desde su portal.`),
      h('div', { class: 'lista' }, lista.length ? lista : h('div', { class: 'muted' }, 'Todavía no hay documentos.')),
      form);
  }

  async function admReporte(id, vigente) {
    pinta(paginaAdmin('resumen', h('p', { class: 'cargando' }, 'Cargando…')));
    const num = Number(id);
    const r = Number.isInteger(num) ? await q(sb.from('reportes').select('*, inquilinos(id,nombre,propiedad)').eq('id', num).maybeSingle()) : null;
    if (!vigente()) return;
    if (!r) { pinta(paginaAdmin('resumen', aviso('No se encontró ese reporte.', true))); return; }
    let foto = null;
    if (r.foto) {
      const { data } = await sb.storage.from('fotos').createSignedUrl(r.foto, 3600);
      if (data?.signedUrl) foto = h('img', { class: 'foto-rep', src: data.signedUrl, alt: 'Foto del reporte' });
    }
    if (!vigente()) return;
    const sel = h('select', { id: 'estado' }, Object.entries(T.es.estados).map(([v, txt]) => h('option', { value: v, selected: v === r.estado }, txt)));
    const msg = h('div');
    const boton = h('button', { class: 'btn chico', type: 'submit' }, 'Guardar estado');
    pinta(paginaAdmin('resumen',
      h('a', { href: '#' }, '‹ Resumen'),
      h('div', { class: 'grid', style: 'align-items:start' },
        h('section', { class: 'card stack' },
          h('div', { class: 'row between' }, h('h1', { style: 'font-size:22px' }, `Reporte #${r.id}`), r.urgente ? h('span', { class: 'pill urgente' }, 'Urgente') : null),
          h('div', { class: 'muted' }, `${r.inquilinos?.nombre || ''} · ${r.inquilinos?.propiedad || ''} · ${fechaHora(r.creado)}`),
          h('p', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:17px' }, r.descripcion),
          foto),
        h('form', { class: 'card stack', onsubmit: async (e) => {
          e.preventDefault(); boton.disabled = true; msg.replaceChildren();
          try { await q(sb.from('reportes').update({ estado: sel.value }).eq('id', r.id)); msg.append(aviso('Guardado.')); }
          catch (err) { console.error(err); msg.append(aviso('No se pudo guardar.', true)); }
          boton.disabled = false;
        } },
          h('label', { class: 'campo', for: 'estado' }, 'Estado', sel), h('div', {}, boton), msg,
          h('a', { href: '#inquilino/' + r.inquilino_id }, `Escribirle a ${r.inquilinos?.nombre || 'el inquilino'} ›`)))));
  }

  init().catch(fallo);
})();
