// Arso Group · Flips (sistema interno: comprar, remodelar y vender casas)
// Solo para administradores. Usa la misma cuenta de Supabase y la misma contraseña que el portal.
(() => {
  'use strict';

  const C = window.ARSO_CONFIG || {};
  const app = document.getElementById('app');
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
  const st = { session: null, admin: false, renderId: 0 };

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
  const pinta = (...n) => app.replaceChildren(...n);
  const aviso = (texto, error) => h('div', { class: 'aviso' + (error ? ' error' : ''), role: error ? 'alert' : 'status' }, texto);
  const detalle = (e) => h('p', { class: 'muted small', style: 'margin:0;overflow-wrap:anywhere' }, 'Detalle: ' + [e && (e.code || e.name), e && (e.message || String(e))].filter(Boolean).join(' · '));
  async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const dinero = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(n) >= 1000 || Number.isInteger(+n || 0) ? 0 : 2 }).format(+n || 0);
  const dinero2 = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(+n || 0);
  const pct = (n) => (Number.isFinite(n) ? (Math.round(n * 1000) / 10).toLocaleString('es-MX') + '%' : '—');
  const fechaDia = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  function hoyISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  const dias = (a, b) => (a ? Math.max(0, Math.round((Date.parse((b || hoyISO()) + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 864e5)) : null);
  const num = (v) => (v === '' || v == null || !Number.isFinite(+v) ? null : r2(+v));
  const ruta = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const marca = () => h('img', { src: '../img/logo-horizontal-claro.png', alt: C.empresa || 'Arso Group', style: 'height:32px;width:auto;display:block' });

  // ---------- Etapas y categorías ----------
  const ETAPAS = [
    ['prospecto', 'Prospecto', 'nuevo'], ['oferta', 'Oferta enviada', 'nuevo'], ['contrato', 'Bajo contrato', 'en_proceso'],
    ['comprada', 'Comprada', 'en_proceso'], ['remodelacion', 'En remodelación', 'en_proceso'], ['venta', 'A la venta', 'en_proceso'],
    ['vendida', 'Vendida', 'terminado'], ['descartada', 'Descartada', 'nuevo']];
  const etapa = (k) => ETAPAS.find((e) => e[0] === k) || ETAPAS[0];
  const pillEtapa = (k) => h('span', { class: 'pill ' + etapa(k)[2] }, etapa(k)[1]);
  const EN_CURSO = ['comprada', 'remodelacion', 'venta'];
  const TRATOS = ['prospecto', 'oferta', 'contrato'];
  const TIPOS = { compra: 'Cierre de compra', remodelacion: 'Remodelación', mantener: 'Mantener la casa', venta: 'Venta' };
  const CATS = {
    remodelacion: ['Demolición y basura', 'Techo', 'Cimientos y estructura', 'Plomería', 'Electricidad', 'Aire acondicionado (HVAC)', 'Cocina', 'Baños',
      'Pisos', 'Pintura', 'Ventanas y puertas', 'Jardín y exterior', 'Alberca', 'Permisos', 'Limpieza', 'Otro'],
    mantener: ['Intereses del préstamo', 'Seguro', 'Servicios (agua, luz, gas)', 'Impuesto de la propiedad', 'HOA', 'Otro'],
    compra: ['Título y escrow', 'Puntos del préstamo', 'Inspección', 'Avalúo', 'Otro'],
    venta: ['Comisión de agentes', 'Título y escrow', 'Concesiones al comprador', 'Staging y fotos', 'Otro'],
  };

  // ---------- Números de cada flip ----------
  // Lo estimado sale del análisis; lo real, de la compra, la venta y los gastos anotados.
  function numeros(f, gastos = [], partidas = []) {
    const n = (v) => +v || 0;
    const precio = n(f.precio_compra ?? f.oferta ?? f.precio_lista);
    const rehab = partidas.length ? partidas.reduce((a, p) => a + n(p.estimado), 0) : n(f.rehab_estimado);
    const meses = n(f.meses_estimados), prestamo = n(f.prestamo_monto);
    const interes = prestamo * n(f.prestamo_tasa) / 100 / 12 * meses, puntos = prestamo * n(f.prestamo_puntos) / 100;
    const mantener = n(f.mantener_mensual) * meses;
    const ventaBase = n(f.arv);
    const costosVenta = ventaBase * (n(f.comision_venta_pct) + n(f.cierre_venta_pct)) / 100;
    const est = { precio, cierre: n(f.cierre_compra), rehab, interes, puntos, mantener, costosVenta, venta: n(f.arv) };
    est.costo = est.precio + est.cierre + est.rehab + est.interes + est.puntos + est.mantener + est.costosVenta;
    est.ganancia = est.venta - est.costo;
    est.tuDinero = Math.max(0, est.precio + est.cierre + est.rehab + est.interes + est.puntos + est.mantener - prestamo);
    est.roi = est.tuDinero > 0 ? est.ganancia / est.tuDinero : NaN;
    est.margen = est.venta > 0 ? est.ganancia / est.venta : NaN;
    est.maxOferta = n(f.arv) * n(f.regla_pct || 70) / 100 - rehab;
    const porTipo = { compra: 0, remodelacion: 0, mantener: 0, venta: 0 };
    for (const g of gastos) porTipo[g.tipo] = (porTipo[g.tipo] || 0) + n(g.monto);
    const real = { porTipo, compra: n(f.precio_compra) };
    real.gastado = porTipo.compra + porTipo.remodelacion + porTipo.mantener + porTipo.venta;
    real.invertido = real.compra + porTipo.compra + porTipo.remodelacion + porTipo.mantener;
    real.vendida = n(f.precio_venta) > 0 && !!f.fecha_venta;
    real.ganancia = real.vendida ? n(f.precio_venta) - real.compra - real.gastado : null;
    real.dias = f.fecha_compra ? dias(f.fecha_compra, f.fecha_venta) : null;
    real.roi = real.vendida && real.invertido > 0 ? real.ganancia / real.invertido : NaN;
    return { est, real, rehab };
  }

  // ---------- Entrada ----------
  function encabezado(activa) {
    const tab = (href, txt, clave) => h('a', { href, 'aria-current': activa === clave ? 'page' : null }, txt);
    return h('header', { class: 'top oscuro flips-top' },
      h('div', { class: 'row', style: 'gap:18px;min-width:0;flex-wrap:wrap' },
        h('a', { href: '#', class: 'row', style: 'gap:10px', 'aria-label': 'Tablero de flips' }, marca(), h('span', { class: 'flips-sello' }, 'FLIPS')),
        h('nav', { class: 'tabs', 'aria-label': 'Secciones' }, tab('#', 'Tablero', 'tablero'), tab('#nuevo', '+ Nuevo trato', 'nuevo'), tab('#resultados', 'Resultados', 'resultados'))),
      h('div', { class: 'row', style: 'gap:16px' },
        h('a', { href: '../', class: 'link', style: 'white-space:nowrap' }, 'Portal de rentas ›'),
        h('button', { class: 'link', type: 'button', onclick: async () => { await sb.auth.signOut(); location.hash = ''; render(); } }, 'Salir')));
  }
  const pagina = (activa, ...c) => h('div', {}, encabezado(activa), h('main', { class: 'wrap ancho stack', style: 'padding-top:24px' }, ...c));

  function pantallaEntrar() {
    const email = h('input', { type: 'email', id: 'email', autocomplete: 'username', required: true });
    const clave = h('input', { type: 'password', id: 'clave', autocomplete: 'current-password', required: true });
    const msg = h('div'), boton = h('button', { class: 'btn', type: 'submit' }, 'Entrar');
    pinta(h('div', { class: 'wrap', style: 'padding-top:48px' }, h('div', { class: 'card stack', style: 'padding:28px' },
      h('div', { class: 'row', style: 'gap:10px;background:var(--ink);padding:14px 16px;border-radius:12px' }, marca(), h('span', { class: 'flips-sello' }, 'FLIPS')),
      h('h1', {}, 'Sistema de flips'), h('p', { class: 'muted', style: 'margin:0' }, 'Solo para Arso Group. Entra con el mismo correo y contraseña del portal.'),
      h('form', { class: 'stack', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren(); boton.disabled = true;
        const { error } = await sb.auth.signInWithPassword({ email: email.value.trim().toLowerCase(), password: clave.value });
        boton.disabled = false;
        if (error) { msg.append(aviso(error.status === 400 ? 'Correo o contraseña incorrectos.' : 'No se pudo entrar. Inténtalo otra vez.', true)); return; }
        render();
      } }, h('label', { class: 'campo', for: 'email' }, 'Correo', email), h('label', { class: 'campo', for: 'clave' }, 'Contraseña', clave), boton, msg),
      h('a', { href: '../' }, '‹ Ir al portal de rentas'))));
  }

  // ---------- Router ----------
  async function render() {
    const id = ++st.renderId, vigente = () => id === st.renderId;
    try {
      const { data } = await sb.auth.getSession();
      st.session = data.session;
      if (!st.session) { pantallaEntrar(); return; }
      if (!st.admin) st.admin = !!(await q(sb.rpc('es_admin')));
      if (!vigente()) return;
      if (!st.admin) {
        pinta(h('div', { class: 'wrap', style: 'padding-top:48px' }, h('div', { class: 'card stack' }, h('h1', {}, 'Solo para Arso Group'),
          h('p', { class: 'muted', style: 'margin:0' }, 'Esta página es solo para administradores.'), h('a', { href: '../' }, '‹ Ir al portal'))));
        return;
      }
      const r = ruta();
      if (r === 'nuevo') return await pNuevo(vigente);
      if (r.startsWith('flip/')) return await pFlip(r.slice(5), vigente);
      if (r === 'resultados' || r.startsWith('resultados/')) return await pResultados(r.slice(11), vigente);
      return await pTablero(vigente);
    } catch (e) {
      console.error(e);
      if (!vigente()) return;
      const falta = /PGRST205|42P01/.test((e && e.code) || '');
      pinta(h('div', { class: 'wrap stack', style: 'padding-top:40px' },
        aviso(falta ? 'Falta un paso: corre el archivo supabase/flips.sql en Supabase (ver GUIA.md, "Flips").' : 'Algo falló. Revisa tu conexión e inténtalo otra vez.', true),
        detalle(e), h('button', { class: 'btn claro', onclick: render }, 'Reintentar')));
    }
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { st.admin = false; } });

  // ---------- Tablero ----------
  async function pTablero(vigente) {
    pinta(pagina('tablero', h('p', { class: 'cargando' }, 'Cargando…')));
    const [flips, gastos, partidas] = await Promise.all([
      q(sb.from('flips').select('*').order('actualizado', { ascending: false })),
      q(sb.from('flip_gastos').select('flip_id,tipo,monto')),
      q(sb.from('flip_partidas').select('flip_id,estimado'))]);
    if (!vigente()) return;
    const de = (lista, id) => lista.filter((x) => x.flip_id === id);
    const N = Object.fromEntries(flips.map((f) => [f.id, numeros(f, de(gastos, f.id), de(partidas, f.id))]));
    const anio = String(new Date().getFullYear());
    const enCurso = flips.filter((f) => EN_CURSO.includes(f.etapa));
    const vendidasAnio = flips.filter((f) => f.etapa === 'vendida' && (f.fecha_venta || '').startsWith(anio));
    const tile = (titulo, valor, sub, tono) => h('div', { class: 'card tile' }, h('div', { class: 'muted small', style: 'font-weight:600' }, titulo),
      h('div', { class: 'big num', style: tono ? `color:${tono}` : null }, valor), sub ? h('div', { class: 'tile-sub small' }, sub) : null);
    const gananciaAnio = vendidasAnio.reduce((a, f) => a + N[f.id].real.ganancia, 0);
    const tiles = h('div', { class: 'tiles' },
      tile('Casas en curso', String(enCurso.length), `${flips.filter((f) => TRATOS.includes(f.etapa)).length} tratos por cerrar`),
      tile('Dinero invertido ahora', dinero(enCurso.reduce((a, f) => a + N[f.id].real.invertido, 0)), 'compra + gastos de las casas en curso'),
      tile('Ganancia estimada en curso', dinero(enCurso.reduce((a, f) => a + N[f.id].est.ganancia, 0)), 'si se venden al ARV'),
      tile(`Ganancia ${anio}`, dinero(gananciaAnio), `${vendidasAnio.length} ${vendidasAnio.length === 1 ? 'casa vendida' : 'casas vendidas'}`, gananciaAnio < 0 ? 'var(--bad)' : null));

    const tarjeta = (f) => {
      const { est, real } = N[f.id];
      let linea, sub = null, barra = null;
      if (TRATOS.includes(f.etapa)) {
        linea = `ARV ${f.arv ? dinero(f.arv) : '—'} · oferta máx. ${f.arv ? dinero(est.maxOferta) : '—'}`;
        sub = f.arv ? `Ganancia estimada ${dinero(est.ganancia)}` : 'Falta el análisis';
      } else if (f.etapa === 'vendida' || f.etapa === 'descartada') {
        linea = real.vendida ? `Ganancia ${dinero(real.ganancia)} · ${pct(real.roi)}` : f.etapa === 'descartada' ? (f.notas || '').slice(0, 60) || 'Descartada' : 'Falta precio y fecha de venta';
        sub = real.dias != null && real.vendida ? `${real.dias} días` : null;
      } else {
        const tope = est.rehab || 0, usado = real.porTipo.remodelacion;
        linea = `Invertido ${dinero(real.invertido)} · ${real.dias != null ? real.dias + ' días' : 'sin fecha de compra'}`;
        sub = tope ? `Remodelación ${dinero(usado)} de ${dinero(tope)}` : 'Sin presupuesto de remodelación';
        if (tope) barra = h('div', { class: 'barra-prog', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.min(100, usado / tope * 100)}%;${usado > tope ? 'background:var(--bad)' : ''}` }));
      }
      return h('a', { class: 'card flip-card', href: '#flip/' + f.id },
        h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, f.direccion), f.ciudad ? h('div', { class: 'muted small' }, f.ciudad) : null,
        h('div', { class: 'small', style: 'margin-top:8px' }, linea), sub ? h('div', { class: 'muted small' }, sub) : null, barra);
    };
    const grupo = (claves, titulo, vacio) => {
      const fs = flips.filter((f) => claves.includes(f.etapa));
      return h('section', { class: 'stack', style: 'gap:10px' },
        h('div', { class: 'row', style: 'gap:10px' }, h('h2', { style: 'margin:0' }, titulo), h('span', { class: 'pill nuevo' }, String(fs.length))),
        fs.length ? h('div', { class: 'flip-grid' }, claves.map((k) => fs.filter((f) => f.etapa === k).map((f) => h('div', { class: 'flip-col' },
          claves.length > 1 ? h('div', { class: 'muted small', style: 'font-weight:600;margin-bottom:6px' }, etapa(k)[1]) : null, tarjeta(f)))))
          : h('p', { class: 'muted', style: 'margin:0' }, vacio));
    };
    const descartadas = flips.filter((f) => f.etapa === 'descartada');
    pinta(pagina('tablero',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h1', {}, 'Tablero de flips'), h('a', { class: 'btn', href: '#nuevo', style: 'width:auto' }, '+ Nuevo trato')),
      tiles,
      !flips.length ? h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Empieza aquí'),
        h('p', { style: 'margin:0' }, 'Toca "+ Nuevo trato" para analizar una casa: escribe el precio, el valor después de remodelar (ARV) y el costo de remodelación, y el sistema te dice cuánto ofrecer y cuánto ganarías.')) : null,
      grupo(['remodelacion', 'comprada', 'venta'], 'En curso', 'No hay casas en curso.'),
      grupo(['contrato', 'oferta', 'prospecto'], 'Tratos', 'No hay tratos por cerrar. Agrega uno con "+ Nuevo trato".'),
      grupo(['vendida'], 'Vendidas', 'Todavía no hay casas vendidas.'),
      descartadas.length ? h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, `Descartadas (${descartadas.length})`),
        h('div', { class: 'flip-grid' }, descartadas.map((f) => h('div', { class: 'flip-col' }, tarjeta(f))))) : null));
  }

  // ---------- Calculadora (nuevo trato y análisis de cada casa) ----------
  const CAMPOS_ANALISIS = [
    ['precio_lista', 'Precio de lista ($)', '$'], ['oferta', 'Tu oferta ($)', '$'], ['arv', 'Valor después de remodelar · ARV ($)', '$'],
    ['rehab_estimado', 'Remodelación estimada ($)', '$'], ['meses_estimados', 'Meses hasta vender', 'n'], ['cierre_compra', 'Cierre al comprar ($)', '$'],
    ['comision_venta_pct', 'Comisión de venta (%)', '%'], ['cierre_venta_pct', 'Cierre al vender (%)', '%'], ['mantener_mensual', 'Mantener la casa por mes ($)', '$', 'Seguro, servicios, impuestos y HOA'],
    ['prestamo_monto', 'Préstamo ($)', '$'], ['prestamo_tasa', 'Interés del préstamo (% al año)', '%'], ['prestamo_puntos', 'Puntos del préstamo (%)', '%'],
    ['regla_pct', 'Regla para la oferta máxima (%)', '%', 'Normalmente 70%'],
  ];
  function calculadora(f, { partidas = [], alCambiar } = {}) {
    const inputs = {};
    const campo = ([k, etq, tipo, ayuda]) => {
      inputs[k] = h('input', { type: 'number', min: '0', step: tipo === 'n' ? '0.5' : '0.01', inputmode: 'decimal', value: k === 'rehab_estimado' && partidas.length ? String(partidas.reduce((a, p) => a + +p.estimado, 0)) : f[k] == null ? '' : String(+f[k]),
        disabled: k === 'rehab_estimado' && partidas.length ? true : null });
      return h('label', { class: 'campo' }, etq, inputs[k],
        k === 'rehab_estimado' && partidas.length ? h('span', { class: 'muted small', style: 'font-weight:400' }, 'Viene del presupuesto por categoría (abajo).') : ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    };
    const resultado = h('div', { class: 'calc-res' });
    const valores = () => { const v = {}; for (const [k] of CAMPOS_ANALISIS) v[k] = num(inputs[k].value); return v; };
    const pintar = () => {
      const v = { ...f, ...valores() };
      const { est } = numeros(v, [], partidas);
      const linea = (txt, monto, fuerte) => h('div', { class: 'row between', style: fuerte ? 'font-weight:600' : null }, h('span', {}, txt), h('span', { class: 'num' }, monto));
      const ok = est.ganancia > 0;
      resultado.replaceChildren(
        h('div', { class: 'calc-max' }, h('div', { class: 'small', style: 'opacity:.8' }, `Oferta máxima (regla del ${+(v.regla_pct || 70)}%)`),
          h('div', { class: 'big num' }, v.arv ? dinero(est.maxOferta) : '—'),
          v.arv && v.oferta ? h('div', { class: 'small', style: `margin-top:4px;color:${v.oferta <= est.maxOferta ? '#A8D5AF' : '#F2B45A'}` },
            v.oferta <= est.maxOferta ? `Tu oferta está ${dinero(est.maxOferta - v.oferta)} abajo del máximo ✓` : `Tu oferta está ${dinero(v.oferta - est.maxOferta)} arriba del máximo`) : null),
        h('div', { class: 'stack', style: 'gap:6px' },
          linea('Venta (ARV)', dinero(est.venta)),
          linea('− Compra', dinero(est.precio)), linea('− Cierre al comprar', dinero(est.cierre)), linea('− Remodelación', dinero(est.rehab)),
          linea('− Intereses y puntos', dinero(est.interes + est.puntos)), linea('− Mantener la casa', dinero(est.mantener)), linea('− Comisión y cierre al vender', dinero(est.costosVenta)),
          h('div', { style: 'border-top:1px solid var(--line);margin:4px 0' }),
          h('div', { class: 'row between', style: `font-weight:700;font-size:18px;color:${ok ? 'var(--verde-ink)' : 'var(--bad)'}` }, h('span', {}, 'Ganancia estimada'), h('span', { class: 'num' }, dinero(est.ganancia))),
          linea('Tu dinero (sin el préstamo)', dinero(est.tuDinero)),
          linea('Rendimiento sobre tu dinero', pct(est.roi)), linea('Margen sobre la venta', pct(est.margen))));
      if (alCambiar) alCambiar();
    };
    const nodo = h('div', { class: 'calc' },
      h('div', { class: 'calc-campos' }, CAMPOS_ANALISIS.map(campo)), resultado);
    for (const [k] of CAMPOS_ANALISIS) inputs[k].addEventListener('input', pintar);
    pintar();
    return { nodo, valores };
  }

  async function pNuevo(vigente) {
    if (!vigente()) return;
    const base = { meses_estimados: 6, comision_venta_pct: 6, cierre_venta_pct: 2, regla_pct: 70, prestamo_tasa: null, prestamo_puntos: null };
    const calc = calculadora(base);
    const direccion = h('input', { type: 'text', maxlength: '200', required: true, placeholder: 'Ej.: 1234 E Main St', autocomplete: 'off' });
    const ciudad = h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: Tucson, AZ' });
    const fuente = h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: MLS, wholesaler, letrero' });
    const etapaSel = h('select', {}, ETAPAS.filter((e) => TRATOS.includes(e[0])).map(([k, t]) => h('option', { value: k }, t)));
    const msg = h('div'), boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar trato');
    pinta(pagina('nuevo', h('a', { href: '#' }, '‹ Tablero'), h('h1', {}, 'Nuevo trato'),
      h('form', { class: 'stack', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren();
        if (!direccion.value.trim()) { msg.append(aviso('Escribe la dirección.', true)); return; }
        boton.disabled = true;
        try {
          const fila = await q(sb.from('flips').insert({ direccion: direccion.value.trim(), ciudad: ciudad.value.trim(), fuente: fuente.value.trim(), etapa: etapaSel.value,
            ...Object.fromEntries(Object.entries(calc.valores()).filter(([, v]) => v != null)) }).select('id').single());
          location.hash = '#flip/' + fila.id;
        } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
      } },
        h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa'),
          h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Dirección', direccion), h('label', { class: 'campo' }, 'Ciudad', ciudad),
            h('label', { class: 'campo' }, 'De dónde salió', fuente), h('label', { class: 'campo' }, 'Etapa', etapaSel))),
        h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Calculadora del trato'),
          h('p', { class: 'muted small', style: 'margin:0' }, 'Llena lo que sepas; los números se calculan solos. Puedes cambiarlos después.'), calc.nodo),
        h('div', {}, boton), msg)));
    direccion.focus();
  }

  // ---------- Archivos ----------
  async function enlaces(rutas) {
    if (!rutas.length) return {};
    const { data } = await sb.storage.from('flips').createSignedUrls(rutas, 3600);
    return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  }
  async function subir(flipId, archivo, carpeta) {
    if (archivo.size > 25 * 1024 * 1024) throw new Error('El archivo pesa más de 25 MB.');
    const ext = (archivo.name.match(/\.([a-z0-9]{1,5})$/i) || [, 'jpg'])[1].toLowerCase();
    const ruta = `${flipId}/${carpeta}/${crypto.randomUUID()}.${ext}`;
    await q(sb.storage.from('flips').upload(ruta, archivo, { contentType: archivo.type || 'application/octet-stream', upsert: false }));
    return ruta;
  }

  // ---------- Una casa ----------
  async function pFlip(id, vigente) {
    pinta(pagina('tablero', h('p', { class: 'cargando' }, 'Cargando…')));
    const n0 = Number(id);
    const [f, gastos, partidas, archivos] = Number.isInteger(n0) ? await Promise.all([
      q(sb.from('flips').select('*').eq('id', n0).maybeSingle()),
      q(sb.from('flip_gastos').select('*').eq('flip_id', n0).order('fecha', { ascending: false })),
      q(sb.from('flip_partidas').select('*').eq('flip_id', n0).order('id')),
      q(sb.from('flip_archivos').select('*').eq('flip_id', n0).order('creado'))]) : [null, [], [], []];
    if (!vigente()) return;
    if (!f) { pinta(pagina('tablero', h('a', { href: '#' }, '‹ Tablero'), aviso('No se encontró esa casa.', true))); return; }
    const urls = await enlaces([...archivos.map((a) => a.archivo), ...gastos.filter((g) => g.recibo).map((g) => g.recibo)]);
    if (!vigente()) return;
    const N = numeros(f, gastos, partidas);
    const msg = h('div');
    const guardarFlip = async (cambios, boton, ok = 'Guardado.') => {
      msg.replaceChildren(); if (boton) boton.disabled = true;
      try { await q(sb.from('flips').update(cambios).eq('id', f.id)); Object.assign(f, cambios); render(); }
      catch (err) { console.error(err); if (boton) boton.disabled = false; msg.append(aviso('No se pudo guardar.', true), detalle(err)); window.scrollTo(0, 0); return false; }
      return ok;
    };

    // Encabezado: etapa
    const etapaSel = h('select', { 'aria-label': 'Etapa', class: 'etapa-sel', onchange: async () => {
      const cambios = { etapa: etapaSel.value };
      if (etapaSel.value === 'comprada' && !f.fecha_compra) cambios.fecha_compra = hoyISO();
      if (etapaSel.value === 'comprada' && f.precio_compra == null && f.oferta != null) cambios.precio_compra = f.oferta;
      if (etapaSel.value === 'vendida' && !f.fecha_venta) cambios.fecha_venta = hoyISO();
      await guardarFlip(cambios);
    } }, ETAPAS.map(([k, t]) => h('option', { value: k, selected: f.etapa === k }, t)));

    // Resumen arriba
    const tile = (titulo, valor, sub, color) => h('div', { class: 'card tile' }, h('div', { class: 'muted small', style: 'font-weight:600' }, titulo),
      h('div', { class: 'big num', style: color ? `color:${color}` : null }, valor), sub ? h('div', { class: 'tile-sub small' }, sub) : null);
    const resumen = h('div', { class: 'tiles' },
      N.real.vendida ? tile('Ganancia real', dinero(N.real.ganancia), `Estimada: ${dinero(N.est.ganancia)}`, N.real.ganancia < 0 ? 'var(--bad)' : 'var(--verde-ink)')
        : tile('Ganancia estimada', dinero(N.est.ganancia), f.arv ? `Si se vende en ${dinero(f.arv)}` : 'Falta el ARV', N.est.ganancia < 0 ? 'var(--bad)' : null),
      tile('Invertido', dinero(N.real.invertido), f.precio_compra ? `Compra ${dinero(f.precio_compra)} + gastos ${dinero(N.real.invertido - N.real.compra)}` : 'Todavía no se compra'),
      tile('Remodelación', dinero(N.real.porTipo.remodelacion), N.rehab ? `de ${dinero(N.rehab)} presupuestado` : 'Sin presupuesto'),
      tile('Días', N.real.dias != null ? String(N.real.dias) : '—', f.fecha_compra ? `Desde la compra (${fechaDia(f.fecha_compra)})` : 'Sin fecha de compra'));

    // Análisis
    const calc = calculadora(f, { partidas });
    const bAnalisis = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      const v = calc.valores(); if (partidas.length) delete v.rehab_estimado;
      for (const k of ['meses_estimados', 'comision_venta_pct', 'cierre_venta_pct', 'regla_pct']) if (v[k] == null) delete v[k];
      await guardarFlip(v, bAnalisis);
    } }, 'Guardar análisis');

    // Compra y venta
    const cv = {
      precio_compra: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: f.precio_compra ?? '' }),
      fecha_compra: h('input', { type: 'date', value: f.fecha_compra || '' }),
      prestamista: h('input', { type: 'text', maxlength: '120', value: f.prestamista || '' }),
      precio_lista_venta: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: f.precio_lista_venta ?? '' }),
      precio_venta: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: f.precio_venta ?? '' }),
      fecha_venta: h('input', { type: 'date', value: f.fecha_venta || '' }),
      direccion: h('input', { type: 'text', maxlength: '200', value: f.direccion }),
      ciudad: h('input', { type: 'text', maxlength: '120', value: f.ciudad || '' }),
      fuente: h('input', { type: 'text', maxlength: '120', value: f.fuente || '' }),
    };
    const bCV = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      if (!cv.direccion.value.trim()) { msg.replaceChildren(aviso('Escribe la dirección.', true)); return; }
      if (cv.fecha_venta.value && cv.fecha_compra.value && cv.fecha_venta.value < cv.fecha_compra.value) { msg.replaceChildren(aviso('La fecha de venta no puede ser antes de la compra.', true)); window.scrollTo(0, 0); return; }
      const cambios = { direccion: cv.direccion.value.trim(), ciudad: cv.ciudad.value.trim(), fuente: cv.fuente.value.trim(), prestamista: cv.prestamista.value.trim(),
        precio_compra: num(cv.precio_compra.value), fecha_compra: cv.fecha_compra.value || null, precio_lista_venta: num(cv.precio_lista_venta.value),
        precio_venta: num(cv.precio_venta.value), fecha_venta: cv.fecha_venta.value || null };
      if (cambios.precio_venta && cambios.fecha_venta && f.etapa !== 'vendida' && confirm('¿Marcar la casa como Vendida?')) cambios.etapa = 'vendida';
      await guardarFlip(cambios, bCV);
    } }, 'Guardar');
    const lbl = (t, i) => h('label', { class: 'campo' }, t, i);
    const secCV = h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa, la compra y la venta'),
      h('div', { class: 'grid2' }, lbl('Dirección', cv.direccion), lbl('Ciudad', cv.ciudad), lbl('De dónde salió', cv.fuente), lbl('Prestamista', cv.prestamista)),
      h('div', { class: 'grid2' }, lbl('Precio de compra ($)', cv.precio_compra), lbl('Fecha de compra', cv.fecha_compra)),
      h('div', { class: 'grid2' }, lbl('Precio de lista para vender ($)', cv.precio_lista_venta), lbl('Precio de venta ($)', cv.precio_venta), lbl('Fecha de venta', cv.fecha_venta)),
      h('div', {}, bCV));

    // Presupuesto por categoría
    const gastadoCat = (cat) => gastos.filter((g) => g.tipo === 'remodelacion' && g.categoria === cat).reduce((a, g) => a + +g.monto, 0);
    const catsUsadas = [...new Set([...partidas.map((p) => p.categoria), ...gastos.filter((g) => g.tipo === 'remodelacion').map((g) => g.categoria || 'Otro')])];
    const inPart = {};
    const filaCat = (cat) => {
      const p = partidas.find((x) => x.categoria === cat), est = p ? +p.estimado : 0, usado = gastadoCat(cat);
      inPart[cat] = h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: p ? String(+p.estimado) : '', 'aria-label': 'Estimado de ' + cat, style: 'max-width:140px;min-height:40px' });
      const dif = est - usado;
      return h('tr', {}, h('td', {}, cat), h('td', { class: 'num' }, inPart[cat]), h('td', { class: 'num' }, dinero2(usado)),
        h('td', { class: 'num', style: dif < 0 ? 'color:var(--bad);font-weight:600' : null }, est ? (dif < 0 ? '− ' : '') + dinero2(Math.abs(dif)) : '—'),
        h('td', { style: 'min-width:120px' }, est ? h('div', { class: 'barra-prog', style: 'margin:0', title: pct(usado / est) }, h('span', { style: `width:${Math.min(100, usado / est * 100)}%;${usado > est ? 'background:var(--bad)' : ''}` })) : null));
    };
    const nuevaCat = h('select', { 'aria-label': 'Categoría para agregar' }, h('option', { value: '' }, '— Agregar categoría —'), CATS.remodelacion.filter((c) => !catsUsadas.includes(c)).map((c) => h('option', { value: c }, c)));
    const cuerpoCats = h('tbody', {}, catsUsadas.map(filaCat));
    nuevaCat.addEventListener('change', () => { if (!nuevaCat.value) return; cuerpoCats.append(filaCat(nuevaCat.value)); catsUsadas.push(nuevaCat.value); nuevaCat.querySelector(`option[value="${CSS.escape(nuevaCat.value)}"]`).remove(); nuevaCat.value = ''; });
    const bPres = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      msg.replaceChildren(); bPres.disabled = true;
      try {
        const filas = Object.entries(inPart).map(([categoria, i]) => ({ flip_id: f.id, categoria, estimado: num(i.value) || 0 }));
        const conValor = filas.filter((x) => x.estimado > 0), sinValor = filas.filter((x) => !(x.estimado > 0)).map((x) => x.categoria);
        if (conValor.length) await q(sb.from('flip_partidas').upsert(conValor, { onConflict: 'flip_id,categoria' }));
        if (sinValor.length) await q(sb.from('flip_partidas').delete().eq('flip_id', f.id).in('categoria', sinValor));
        render();
      } catch (err) { console.error(err); bPres.disabled = false; msg.append(aviso('No se pudo guardar el presupuesto.', true), detalle(err)); window.scrollTo(0, 0); }
    } }, 'Guardar presupuesto');
    const totEst = partidas.reduce((a, p) => a + +p.estimado, 0), totUsado = N.real.porTipo.remodelacion;
    const secPres = h('section', { class: 'card stack' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Presupuesto de remodelación contra lo gastado'),
        totEst ? h('span', { class: 'pill ' + (totUsado > totEst ? 'urgente' : 'terminado') }, `${dinero(totUsado)} de ${dinero(totEst)}`) : null),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Escribe lo que planeas gastar en cada parte. Lo gastado sale de los gastos de remodelación que anotes abajo.'),
      h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Categoría', 'Presupuesto', 'Gastado', 'Queda', ''].map((x, i) => h('th', { class: i && i < 4 ? 'num' : null }, x)))), cuerpoCats,
        h('tfoot', {}, h('tr', {}, h('th', {}, 'Total'), h('th', { class: 'num' }, dinero2(totEst)), h('th', { class: 'num' }, dinero2(totUsado)), h('th', { class: 'num' }, totEst ? dinero2(totEst - totUsado) : '—'), h('th'))))),
      h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, h('div', { style: 'min-width:220px' }, nuevaCat), bPres));

    // Gastos
    const g = {
      fecha: h('input', { type: 'date', value: hoyISO(), max: hoyISO(), required: true }),
      tipo: h('select', {}, Object.entries(TIPOS).map(([k, t]) => h('option', { value: k, selected: k === (f.etapa === 'venta' || f.etapa === 'vendida' ? 'venta' : 'remodelacion') }, t))),
      categoria: h('select', {}),
      descripcion: h('input', { type: 'text', maxlength: '300', placeholder: 'Ej.: Gabinetes y cubierta' }),
      proveedor: h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: Home Depot, Juan (plomero)' }),
      monto: h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', required: true }),
      recibo: h('input', { type: 'file', accept: 'image/*,application/pdf' }),
    };
    const pintarCats = () => g.categoria.replaceChildren(...CATS[g.tipo.value].map((c) => h('option', { value: c }, c)));
    g.tipo.addEventListener('change', pintarCats); pintarCats();
    const msgG = h('div'), bG = h('button', { class: 'btn chico', type: 'submit' }, 'Anotar gasto');
    const formG = h('form', { class: 'stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); msgG.replaceChildren();
      const monto = num(g.monto.value);
      if (!(monto > 0)) { msgG.append(aviso('Escribe el monto.', true)); return; }
      bG.disabled = true;
      try {
        const recibo = g.recibo.files[0] ? await subir(f.id, g.recibo.files[0], 'recibos') : null;
        await q(sb.from('flip_gastos').insert({ flip_id: f.id, fecha: g.fecha.value || hoyISO(), tipo: g.tipo.value, categoria: g.categoria.value,
          descripcion: g.descripcion.value.trim(), proveedor: g.proveedor.value.trim(), monto, recibo }));
        render();
      } catch (err) { console.error(err); bG.disabled = false; msgG.append(aviso(err.message && /25 MB/.test(err.message) ? err.message : 'No se pudo anotar el gasto.', true), detalle(err)); }
    } },
      h('div', { class: 'grid2' }, lbl('Fecha', g.fecha), lbl('Tipo', g.tipo), lbl('Categoría', g.categoria), lbl('Monto ($)', g.monto)),
      h('div', { class: 'grid2' }, lbl('Descripción', g.descripcion), lbl('Proveedor o tienda', g.proveedor), lbl('Recibo (foto o PDF, opcional)', g.recibo)),
      h('div', {}, bG), msgG);
    const totTipo = Object.entries(TIPOS).map(([k, t]) => h('div', { class: 'row between small' }, h('span', { class: 'muted' }, t), h('strong', { class: 'num' }, dinero2(N.real.porTipo[k]))));
    const secGastos = h('section', { class: 'card stack' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Gastos'), h('span', { class: 'pill nuevo' }, `Total ${dinero2(N.real.gastado)}`)),
      h('details', { open: !gastos.length ? true : null }, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, '+ Anotar un gasto'), formG),
      gastos.length ? h('div', { class: 'grid2', style: 'gap:6px 24px' }, totTipo) : null,
      gastos.length ? h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto', ''].map((x, i) => h('th', { class: i === 4 ? 'num' : null }, x)))),
        h('tbody', {}, gastos.map((x) => h('tr', {}, h('td', { style: 'white-space:nowrap' }, fechaDia(x.fecha)), h('td', {}, TIPOS[x.tipo]), h('td', {}, x.categoria),
          h('td', {}, [x.descripcion, x.proveedor].filter(Boolean).join(' · ') || '—', x.recibo && urls[x.recibo] ? [' · ', h('a', { href: urls[x.recibo], target: '_blank', rel: 'noopener noreferrer' }, 'recibo')] : null),
          h('td', { class: 'num' }, dinero2(x.monto)),
          h('td', {}, h('button', { class: 'link small', type: 'button', 'aria-label': 'Borrar gasto', onclick: async (e) => {
            if (!confirm(`¿Borrar el gasto de ${dinero2(x.monto)}?`)) return; e.target.disabled = true;
            try { await q(sb.from('flip_gastos').delete().eq('id', x.id)); if (x.recibo) await sb.storage.from('flips').remove([x.recibo]); render(); }
            catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
          } }, 'Borrar')))))))
        : h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay gastos.'));

    // Fotos y documentos
    const tipoA = h('select', {}, [['antes', 'Foto de antes'], ['durante', 'Foto durante la obra'], ['despues', 'Foto de después'], ['documento', 'Documento (contrato, título, inspección…)']]
      .map(([k, t]) => h('option', { value: k, selected: k === (f.etapa === 'remodelacion' ? 'durante' : f.etapa === 'venta' || f.etapa === 'vendida' ? 'despues' : 'antes') }, t)));
    const nombreA = h('input', { type: 'text', maxlength: '200', placeholder: 'Ej.: Contrato de compra (opcional)' });
    const archivoA = h('input', { type: 'file', multiple: true, accept: 'image/*,application/pdf' });
    const msgA = h('div'), bA = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      msgA.replaceChildren();
      const files = [...archivoA.files]; if (!files.length) { msgA.append(aviso('Elige uno o más archivos.', true)); return; }
      bA.disabled = true; bA.textContent = 'Subiendo…';
      try {
        for (const file of files) {
          const ruta = await subir(f.id, file, tipoA.value);
          await q(sb.from('flip_archivos').insert({ flip_id: f.id, tipo: tipoA.value, nombre: nombreA.value.trim() || file.name.slice(0, 200), archivo: ruta }));
        }
        render();
      } catch (err) { console.error(err); bA.disabled = false; bA.textContent = 'Subir'; msgA.append(aviso(err.message && /25 MB/.test(err.message) ? err.message : 'No se pudo subir.', true), detalle(err)); }
    } }, 'Subir');
    const borrarA = (a) => h('button', { class: 'link small', type: 'button', onclick: async (e) => {
      if (!confirm('¿Borrar este archivo?')) return; e.target.disabled = true;
      try { await q(sb.from('flip_archivos').delete().eq('id', a.id)); await sb.storage.from('flips').remove([a.archivo]); render(); }
      catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
    } }, 'Borrar');
    const esImagen = (a) => /\.(jpe?g|png|webp|heic|heif)$/i.test(a.archivo);
    const galeria = (tipo, titulo) => {
      const xs = archivos.filter((a) => a.tipo === tipo); if (!xs.length) return null;
      return h('div', { class: 'stack', style: 'gap:8px' }, h('div', { style: 'font-weight:600' }, `${titulo} (${xs.length})`),
        h('div', { class: 'galeria' }, xs.map((a) => h('figure', {},
          esImagen(a) && urls[a.archivo] ? h('a', { href: urls[a.archivo], target: '_blank', rel: 'noopener noreferrer' }, h('img', { src: urls[a.archivo], alt: a.nombre || titulo, loading: 'lazy' }))
            : h('a', { href: urls[a.archivo] || '#', target: '_blank', rel: 'noopener noreferrer', class: 'galeria-doc' }, 'Abrir archivo'),
          h('figcaption', { class: 'row between small' }, h('span', { class: 'muted', style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, a.nombre), borrarA(a))))));
    };
    const docs = archivos.filter((a) => a.tipo === 'documento');
    const secArch = h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Fotos y documentos'),
      galeria('antes', 'Antes'), galeria('durante', 'Durante la obra'), galeria('despues', 'Después'),
      docs.length ? h('div', { class: 'stack', style: 'gap:6px' }, h('div', { style: 'font-weight:600' }, `Documentos (${docs.length})`),
        h('div', { class: 'lista' }, docs.map((a) => h('div', { class: 'row between' }, urls[a.archivo] ? h('a', { href: urls[a.archivo], target: '_blank', rel: 'noopener noreferrer', style: 'overflow-wrap:anywhere' }, a.nombre || 'Documento') : h('span', {}, a.nombre), borrarA(a))))) : null,
      !archivos.length ? h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay fotos ni documentos.') : null,
      h('div', { class: 'grid2', style: 'border-top:1px solid var(--line2);padding-top:12px' }, lbl('Qué es', tipoA), lbl('Nombre', nombreA), lbl('Archivos', archivoA)),
      h('div', {}, bA), msgA);

    // Resultado final
    const secRes = N.real.vendida ? (() => {
      const l = (t, m, fuerte) => h('div', { class: 'row between', style: fuerte ? 'font-weight:700;font-size:18px' : null }, h('span', {}, t), h('span', { class: 'num' }, m));
      return h('section', { class: 'card stack', style: 'gap:8px;border:2px solid var(--verde)' }, h('h2', { style: 'margin:0' }, 'Resultado final'),
        l('Venta', dinero2(f.precio_venta)), l('− Compra', dinero2(f.precio_compra)),
        ...Object.entries(TIPOS).map(([k, t]) => l('− ' + t, dinero2(N.real.porTipo[k]))),
        h('div', { style: 'border-top:1px solid var(--line);margin:4px 0' }),
        l('Ganancia', dinero2(N.real.ganancia), true),
        h('div', { class: 'muted small' }, `${N.real.dias} días · rendimiento ${pct(N.real.roi)} sobre lo invertido · estimada era ${dinero(N.est.ganancia)}`));
    })() : null;

    // Notas
    const notas = h('textarea', { maxlength: '5000', style: 'min-height:90px', value: f.notas || '' });
    const bNotas = h('button', { class: 'btn chico claro', type: 'button', onclick: () => guardarFlip({ notas: notas.value }, bNotas) }, 'Guardar notas');

    pinta(pagina('tablero',
      h('a', { href: '#' }, '‹ Tablero'),
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px;align-items:flex-start' },
        h('div', { style: 'min-width:0' }, h('h1', { style: 'overflow-wrap:anywhere' }, f.direccion), h('div', { class: 'muted' }, [f.ciudad, f.fuente && 'vía ' + f.fuente].filter(Boolean).join(' · '))),
        h('label', { class: 'row', style: 'gap:8px;font-weight:600' }, 'Etapa', etapaSel)),
      msg, resumen, secRes,
      h('section', { class: 'card stack' }, h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Análisis del trato'), bAnalisis), calc.nodo),
      secCV, secPres, secGastos, secArch,
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Notas'), notas, h('div', {}, bNotas)),
      h('div', { class: 'row', style: 'gap:12px' }, h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
        if (!confirm(`¿Borrar "${f.direccion}" con todos sus gastos, fotos y documentos? Esto no se puede deshacer.\n\nSi solo ya no te interesa, mejor cambia la etapa a "Descartada".`)) return;
        e.target.disabled = true;
        try {
          const rutas = [...archivos.map((a) => a.archivo), ...gastos.filter((x) => x.recibo).map((x) => x.recibo)];
          await q(sb.from('flips').delete().eq('id', f.id));
          if (rutas.length) await sb.storage.from('flips').remove(rutas);
          location.hash = '#';
        } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
      } }, 'Borrar esta casa'))));
  }

  // ---------- Resultados del año ----------
  async function pResultados(anioTxt, vigente) {
    pinta(pagina('resultados', h('p', { class: 'cargando' }, 'Cargando…')));
    const [flips, gastos] = await Promise.all([
      q(sb.from('flips').select('*').order('fecha_venta', { ascending: true })),
      q(sb.from('flip_gastos').select('*'))]);
    if (!vigente()) return;
    const anios = [...new Set([String(new Date().getFullYear()), ...flips.filter((f) => f.fecha_venta).map((f) => f.fecha_venta.slice(0, 4)), ...gastos.map((g) => g.fecha.slice(0, 4))])].sort().reverse();
    const anio = /^\d{4}$/.test(anioTxt) ? anioTxt : anios[0];
    const vendidas = flips.filter((f) => (f.fecha_venta || '').startsWith(anio) && +f.precio_venta > 0);
    const N = Object.fromEntries(flips.map((f) => [f.id, numeros(f, gastos.filter((g) => g.flip_id === f.id))]));
    const tot = vendidas.reduce((a, f) => ({ venta: a.venta + +f.precio_venta, compra: a.compra + +(f.precio_compra || 0), gastos: a.gastos + N[f.id].real.gastado, ganancia: a.ganancia + N[f.id].real.ganancia }), { venta: 0, compra: 0, gastos: 0, ganancia: 0 });
    const gastosAnio = gastos.filter((g) => g.fecha.startsWith(anio));
    const porCat = {};
    for (const x of gastosAnio) { const k = `${TIPOS[x.tipo]} · ${x.categoria || 'Otro'}`; porCat[k] = (porCat[k] || 0) + +x.monto; }
    const selAnio = h('select', { 'aria-label': 'Año', onchange: () => { location.hash = '#resultados/' + selAnio.value; } }, anios.map((a) => h('option', { value: a, selected: a === anio }, a)));
    const csv = () => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const filas = [['Dirección', 'Ciudad', 'Fecha de compra', 'Fecha de venta', 'Días', 'Precio de compra', 'Precio de venta', 'Cierre de compra', 'Remodelación', 'Mantener', 'Venta (comisiones y cierre)', 'Ganancia']];
      for (const f of vendidas) { const r = N[f.id].real; filas.push([f.direccion, f.ciudad, f.fecha_compra, f.fecha_venta, r.dias, r2(f.precio_compra), r2(f.precio_venta), r2(r.porTipo.compra), r2(r.porTipo.remodelacion), r2(r.porTipo.mantener), r2(r.porTipo.venta), r2(r.ganancia)]); }
      filas.push([]); filas.push(['Gastos del año por tipo y categoría (todas las casas)']);
      for (const [k, v] of Object.entries(porCat).sort()) filas.push([k, r2(v)]);
      const blob = new Blob(['\uFEFF' + filas.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `flips-${anio}.csv` }); document.body.append(a); a.click(); a.remove();
    };
    const tile = (t, v, color) => h('div', { class: 'card tile' }, h('div', { class: 'muted small', style: 'font-weight:600' }, t), h('div', { class: 'big num', style: color ? `color:${color}` : null }, v));
    const promDias = vendidas.length ? Math.round(vendidas.reduce((a, f) => a + (N[f.id].real.dias || 0), 0) / vendidas.length) : null;
    pinta(pagina('resultados',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h1', {}, 'Resultados'), h('div', { class: 'row', style: 'gap:10px' }, selAnio,
        h('button', { class: 'btn chico claro', type: 'button', onclick: csv }, 'Descargar para impuestos (CSV)'))),
      h('div', { class: 'tiles' }, tile('Casas vendidas', String(vendidas.length)), tile('Ventas', dinero(tot.venta)),
        tile('Ganancia', dinero(tot.ganancia), tot.ganancia < 0 ? 'var(--bad)' : 'var(--verde-ink)'), tile('Días promedio', promDias != null ? String(promDias) : '—')),
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, `Casas vendidas en ${anio}`),
        vendidas.length ? h('div', { class: 'tabla-wrap' }, h('table', {},
          h('thead', {}, h('tr', {}, ['Casa', 'Vendida', 'Días', 'Compra', 'Venta', 'Gastos', 'Ganancia', 'Rendimiento'].map((x, i) => h('th', { class: i > 1 ? 'num' : null }, x)))),
          h('tbody', {}, vendidas.map((f) => { const r = N[f.id].real; return h('tr', {}, h('td', {}, h('a', { href: '#flip/' + f.id }, f.direccion)), h('td', { style: 'white-space:nowrap' }, fechaDia(f.fecha_venta)),
            h('td', { class: 'num' }, r.dias ?? '—'), h('td', { class: 'num' }, dinero(f.precio_compra)), h('td', { class: 'num' }, dinero(f.precio_venta)), h('td', { class: 'num' }, dinero(r.gastado)),
            h('td', { class: 'num', style: `font-weight:600;color:${r.ganancia < 0 ? 'var(--bad)' : 'var(--verde-ink)'}` }, dinero(r.ganancia)), h('td', { class: 'num' }, pct(r.roi))); })),
          h('tfoot', {}, h('tr', {}, h('th', {}, 'Total'), h('th'), h('th'), h('th', { class: 'num' }, dinero(tot.compra)), h('th', { class: 'num' }, dinero(tot.venta)), h('th', { class: 'num' }, dinero(tot.gastos)), h('th', { class: 'num' }, dinero(tot.ganancia)), h('th')))))
          : h('p', { class: 'muted', style: 'margin:0' }, `No hay casas vendidas en ${anio}.`)),
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, `Gastos de ${anio} por categoría (todas las casas)`),
        Object.keys(porCat).length ? h('div', { class: 'lista' }, Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('div', { class: 'row between' }, h('span', {}, k), h('strong', { class: 'num' }, dinero2(v)))))
          : h('p', { class: 'muted', style: 'margin:0' }, 'No hay gastos anotados este año.'),
        h('p', { class: 'muted small', style: 'margin:0' }, 'Dale el CSV a tu contador. Esto no es asesoría de impuestos: tu contador decide cómo se declara cada gasto.'))));
  }

  render();
})();
