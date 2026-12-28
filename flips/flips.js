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
  // Tablas de flips2.sql: si todavía no se corre, se toma como lista vacía.
  async function opcional(p) { const { data, error } = await p; if (error && /PGRST205|42P01|PGRST204|42703|PGRST200/.test(error.code || '')) { st.faltaSql2 = true; return []; } if (error) throw error; return data; }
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
    ['vendida', 'Vendida', 'terminado'], ['rentada', 'Me la quedé para rentar', 'terminado'], ['descartada', 'Descartada', 'nuevo']];
  const etapa = (k) => ETAPAS.find((e) => e[0] === k) || ETAPAS[0];
  const pillEtapa = (k) => h('span', { class: 'pill ' + etapa(k)[2] }, etapa(k)[1]);
  const EN_CURSO = ['comprada', 'remodelacion', 'venta'];
  const TRATOS = ['prospecto', 'oferta', 'contrato'];
  const TIPOS = { compra: 'Cierre de compra', remodelacion: 'Remodelación', mantener: 'Mantener la casa', venta: 'Venta' };
  const CATS = {
    remodelacion: ['Demolición y basura', 'Techo', 'Cimientos y estructura', 'Plomería', 'Electricidad', 'Aire acondicionado (HVAC)', 'Cocina', 'Baños',
      'Pisos', 'Pintura', 'Ventanas y puertas', 'Jardín y exterior', 'Alberca', 'Permisos', 'Limpieza', 'Imprevistos', 'Otro'],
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
        h('nav', { class: 'tabs', 'aria-label': 'Secciones' }, tab('#', 'Tablero', 'tablero'), tab('#nuevo', '+ Nuevo trato', 'nuevo'), tab('#contratistas', 'Contratistas', 'contratistas'), tab('#precios', 'Precios', 'precios'), tab('#resultados', 'Resultados', 'resultados'))),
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
    st.faltaSql2 = false;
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
      if (r.startsWith('flip/')) { const [fid, pes] = r.slice(5).split('/'); return await pFlip(fid, vigente, pes || 'resumen'); }
      if (r === 'contratistas' || r.startsWith('contratistas/')) return await pContratistas(r.slice(13), vigente);
      if (r === 'precios') return await pPrecios(vigente);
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
      } else if (f.etapa === 'rentada') {
        linea = 'Ahora está en el portal de rentas'; sub = f.precio_compra ? `Compra ${dinero(f.precio_compra)} + remodelación ${dinero(real.porTipo.remodelacion)}` : null;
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
      flips.some((f) => f.etapa === 'rentada') ? grupo(['rentada'], 'Me las quedé para rentar', '') : null,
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
    const casa = { ft2: h('input', { type: 'number', min: '100', max: '30000', step: '1', inputmode: 'numeric', placeholder: 'Ej.: 1450' }),
      recamaras: h('input', { type: 'number', min: '0', max: '20', step: '1', inputmode: 'numeric', placeholder: 'Ej.: 3' }),
      banos: h('input', { type: 'number', min: '0', max: '20', step: '0.5', inputmode: 'decimal', placeholder: 'Ej.: 2' }),
      anio: h('input', { type: 'number', min: '1850', max: '2100', step: '1', inputmode: 'numeric', placeholder: 'Ej.: 1978' }) };
    const msg = h('div'), boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar y calcular la remodelación');
    pinta(pagina('nuevo', h('a', { href: '#' }, '‹ Tablero'), h('h1', {}, 'Nuevo trato'),
      h('form', { class: 'stack', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren();
        if (!direccion.value.trim()) { msg.append(aviso('Escribe la dirección.', true)); return; }
        boton.disabled = true;
        try {
          const datosCasa = Object.fromEntries(Object.entries(casa).map(([k, i]) => [k, i.value === '' ? null : +i.value]).filter(([, v]) => v != null && Number.isFinite(v)));
          const base0 = { direccion: direccion.value.trim(), ciudad: ciudad.value.trim(), fuente: fuente.value.trim(), etapa: etapaSel.value,
            ...Object.fromEntries(Object.entries(calc.valores()).filter(([, v]) => v != null)) };
          let fila;
          try { fila = await q(sb.from('flips').insert({ ...base0, ...datosCasa }).select('id').single()); }
          catch (e1) { if (!/PGRST204|42703/.test(e1.code || '')) throw e1; fila = await q(sb.from('flips').insert(base0).select('id').single()); }
          location.hash = '#flip/' + fila.id + (Object.keys(datosCasa).length ? '/estimado' : '');
        } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
      } },
        h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa'),
          h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Dirección', direccion), h('label', { class: 'campo' }, 'Ciudad', ciudad),
            h('label', { class: 'campo' }, 'De dónde salió', fuente), h('label', { class: 'campo' }, 'Etapa', etapaSel)),
          h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Pies cuadrados', casa.ft2), h('label', { class: 'campo' }, 'Recámaras', casa.recamaras),
            h('label', { class: 'campo' }, 'Baños', casa.banos, h('span', { class: 'muted small', style: 'font-weight:400' }, '1.5 = uno completo y medio baño')), h('label', { class: 'campo' }, 'Año de construcción', casa.anio)),
          h('p', { class: 'muted small', style: 'margin:0' }, 'Con los pies² y los cuartos, el estimador calcula el material y el costo de la remodelación con tu lista de precios.')),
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
  async function pFlip(id, vigente, pes = 'resumen') {
    pinta(pagina('tablero', h('p', { class: 'cargando' }, 'Cargando…')));
    const n0 = Number(id);
    const [f, gastos, partidas, archivos] = Number.isInteger(n0) ? await Promise.all([
      q(sb.from('flips').select('*').eq('id', n0).maybeSingle()),
      q(sb.from('flip_gastos').select('*').eq('flip_id', n0).order('fecha', { ascending: false })),
      q(sb.from('flip_partidas').select('*').eq('flip_id', n0).order('id')),
      q(sb.from('flip_archivos').select('*').eq('flip_id', n0).order('creado'))]) : [null, [], [], []];
    if (!vigente()) return;
    if (!f) { pinta(pagina('tablero', h('a', { href: '#' }, '‹ Tablero'), aviso('No se encontró esa casa.', true))); return; }
    const [trabajos, draws, comps, pendientes, socios, precios, contratistas] = await Promise.all([
      opcional(sb.from('flip_trabajos').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('flip_draws').select('*').eq('flip_id', n0).order('fecha')),
      opcional(sb.from('flip_comps').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('flip_pendientes').select('*').eq('flip_id', n0).order('orden').order('id')),
      opcional(sb.from('flip_socios').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('flip_precios').select('*').order('orden').order('nombre')),
      opcional(sb.from('contratistas').select('*').order('nombre'))]);
    if (!vigente()) return;
    const urls = await enlaces([...archivos.map((a) => a.archivo), ...gastos.filter((g) => g.recibo).map((g) => g.recibo), ...draws.filter((d) => d.lien_waiver).map((d) => d.lien_waiver)]);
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
      prestamo_vence: h('input', { type: 'date', value: f.prestamo_vence || '' }),
    };
    const bCV = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      if (!cv.direccion.value.trim()) { msg.replaceChildren(aviso('Escribe la dirección.', true)); return; }
      if (cv.fecha_venta.value && cv.fecha_compra.value && cv.fecha_venta.value < cv.fecha_compra.value) { msg.replaceChildren(aviso('La fecha de venta no puede ser antes de la compra.', true)); window.scrollTo(0, 0); return; }
      const cambios = { direccion: cv.direccion.value.trim(), ciudad: cv.ciudad.value.trim(), fuente: cv.fuente.value.trim(), prestamista: cv.prestamista.value.trim(),
        precio_compra: num(cv.precio_compra.value), fecha_compra: cv.fecha_compra.value || null, precio_lista_venta: num(cv.precio_lista_venta.value),
        precio_venta: num(cv.precio_venta.value), fecha_venta: cv.fecha_venta.value || null };
      if ('prestamo_vence' in f) cambios.prestamo_vence = cv.prestamo_vence.value || null;
      if (cambios.precio_venta && cambios.fecha_venta && f.etapa !== 'vendida' && confirm('¿Marcar la casa como Vendida?')) cambios.etapa = 'vendida';
      await guardarFlip(cambios, bCV);
    } }, 'Guardar');
    const lbl = (t, i) => h('label', { class: 'campo' }, t, i);
    const secCV = h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa, la compra y la venta'),
      h('div', { class: 'grid2' }, lbl('Dirección', cv.direccion), lbl('Ciudad', cv.ciudad), lbl('De dónde salió', cv.fuente), lbl('Prestamista', cv.prestamista)),
      h('div', { class: 'grid2' }, lbl('Precio de compra ($)', cv.precio_compra), lbl('Fecha de compra', cv.fecha_compra),
        'prestamo_vence' in f ? h('label', { class: 'campo' }, 'El préstamo vence', cv.prestamo_vence, h('span', { class: 'muted small', style: 'font-weight:400' }, 'Te avisamos 30 y 7 días antes.')) : null),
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

    const ctx = { f, gastos, partidas, trabajos, draws, comps, pendientes, socios, precios, contratistas, urls, N, msg, guardarFlip, vigente };
    const borrarCasa = h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
      if (!confirm(`¿Borrar "${f.direccion}" con todos sus gastos, fotos y documentos? Esto no se puede deshacer.\n\nSi solo ya no te interesa, mejor cambia la etapa a "Descartada".`)) return;
      e.target.disabled = true;
      try {
        const rutas = [...archivos.map((a) => a.archivo), ...gastos.filter((x) => x.recibo).map((x) => x.recibo)];
        await q(sb.from('flips').delete().eq('id', f.id));
        if (rutas.length) await sb.storage.from('flips').remove(rutas);
        location.hash = '#';
      } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
    } }, 'Borrar esta casa');
    const PESTANAS = [
      ['resumen', 'Resumen'], ['estimado', 'Estimado de remodelación'], ['obra', `Obra y contratistas${trabajos.length ? ` (${trabajos.length})` : ''}`],
      ['gastos', `Gastos${gastos.length ? ` (${gastos.length})` : ''}`], ['comps', `Comps${comps.length ? ` (${comps.length})` : ''}`],
      ['pendientes', `Pendientes${pendientes.length ? ` (${pendientes.filter((x) => x.hecho).length}/${pendientes.length})` : ''}`],
      ['fotos', `Fotos y documentos${archivos.length ? ` (${archivos.length})` : ''}`], ['socios', `Socios${socios.length ? ` (${socios.length})` : ''}`]];
    if (!PESTANAS.some((x) => x[0] === pes)) pes = 'resumen';
    const nav = h('nav', { class: 'flip-tabs no-print', 'aria-label': 'Partes de la casa' }, PESTANAS.map(([k, t]) => h('a', { href: `#flip/${f.id}/${k}`, 'aria-current': pes === k ? 'page' : null }, t)));
    const faltaSql = st.faltaSql2 ? aviso('Para usar el estimador, contratistas, comps, pendientes y socios, corre el archivo supabase/flips2.sql en Supabase (ver GUIA.md).', true) : null;
    const contenido = {
      resumen: () => [resumen, secRes, secRenta(ctx),
        h('section', { class: 'card stack' }, h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Análisis del trato'),
          h('div', { class: 'row', style: 'gap:10px' }, h('a', { href: `#flip/${f.id}/estimado`, class: 'small' }, 'Calcular remodelación ›'), bAnalisis)), calc.nodo),
        secCV, h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Notas'), notas, h('div', {}, bNotas)), h('div', { class: 'no-print' }, borrarCasa)],
      estimado: () => [secEstimado(ctx)],
      obra: () => [secPres, secObra(ctx)],
      gastos: () => [secGastos],
      comps: () => [secComps(ctx)],
      pendientes: () => [secPendientes(ctx)],
      fotos: () => [secArch],
      socios: () => [secSocios(ctx)],
    }[pes]();
    pinta(pagina('tablero',
      h('a', { href: '#', class: 'no-print' }, '‹ Tablero'),
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px;align-items:flex-start' },
        h('div', { style: 'min-width:0' }, h('h1', { style: 'overflow-wrap:anywhere' }, f.direccion),
          h('div', { class: 'muted' }, [f.ciudad, f.ft2 ? `${Number(f.ft2).toLocaleString('en-US')} pie²` : null, f.recamaras != null ? `${f.recamaras} rec.` : null, f.banos != null ? `${+f.banos} baños` : null,
            f.anio ? `año ${f.anio}` : null, f.fuente && 'vía ' + f.fuente].filter(Boolean).join(' · '))),
        h('label', { class: 'row no-print', style: 'gap:8px;font-weight:600' }, 'Etapa', etapaSel)),
      nav, faltaSql, msg, ...contenido));
    const act = nav.querySelector('[aria-current]'); if (act) nav.scrollLeft = Math.max(0, act.offsetLeft - nav.offsetLeft - 24);
  }

  // =====================================================================
  const rc = (el, ...k) => el.replaceChildren(...k.flat(Infinity).filter((x) => x != null && x !== false));
  // Estimador de remodelación: cantidades de material según la casa × tu lista de precios
  // =====================================================================
  const CAT_PRECIO = { ac: 'Aire acondicionado', techo: 'Techo', cocina: 'Cocina', banos: 'Baños', pisos: 'Pisos', pintura: 'Pintura', ventanas: 'Ventanas',
    puertas: 'Puertas', electrico: 'Electricidad', plomeria: 'Plomería', exterior: 'Exterior', limpieza: 'Limpieza y basura', permisos: 'Permisos', otro: 'Otro' };
  // Categoría del presupuesto (pestaña Obra) donde cae cada categoría de precios.
  const A_PARTIDA = { ac: 'Aire acondicionado (HVAC)', techo: 'Techo', cocina: 'Cocina', banos: 'Baños', pisos: 'Pisos', pintura: 'Pintura', ventanas: 'Ventanas y puertas',
    puertas: 'Ventanas y puertas', electrico: 'Electricidad', plomeria: 'Plomería', exterior: 'Jardín y exterior', limpieza: 'Demolición y basura', permisos: 'Permisos' };
  const TECHOS = { shingle: ['Shingle', 1.15], teja: ['Teja', 1.2], plano: ['Plano (foam o roll)', 1.05] };
  // Valores que se calculan solos a partir de la casa (se pueden cambiar).
  function autoCasa(d) {
    const ft2 = +d.ft2 || 0, rec = +d.recamaras || 0, b = +d.banos || 0;
    const completos = Math.floor(b), medios = Math.round((b - completos) * 2);
    return {
      completos, medios,
      cocina_pl: ft2 < 1100 ? 16 : ft2 < 1600 ? 22 : ft2 < 2400 ? 28 : 34,
      ventanas: rec * 2 + 4 + (ft2 > 2000 ? 2 : 0),
      outlets: Math.round(ft2 / 23),
      puertas: rec * 2 + completos + medios + 2,
      lamparas: rec + completos + medios + 4,
    };
  }
  // Cada renglón: qué precio usa, cómo se calcula la cantidad y qué tan exacto es.
  const RENGLONES = [
    { k: 'ac', p: 'ac_ton', cant: (d) => Math.min(5, Math.max(1.5, Math.ceil((d.ft2 / 450) * 2) / 2)), como: (d) => `${d.ft2} pie² ÷ 450 pie² por tonelada (calor de Arizona)`, exacto: '±½ tonelada. El técnico lo confirma con un cálculo Manual J.' },
    { k: 'ductos', p: 'ductos', cant: (d) => d.ft2, como: () => 'Pies² de la casa', exacto: 'Bueno. Revisa si los ductos están rotos o aplastados.' },
    { k: 'techo', p: (d) => 'techo_' + (d.techo || 'shingle'), cant: (d) => Math.ceil((d.ft2 / (d.pisos || 1)) * TECHOS[d.techo || 'shingle'][1] * 1.1 / 10) / 10, como: (d) => `Planta de ${Math.round(d.ft2 / (d.pisos || 1))} pie² × ${TECHOS[d.techo || 'shingle'][1]} (inclinación y aleros) + 10% desperdicio`, exacto: '±10–15%. Mídelo en Google Earth o pídeselo al roofer.' },
    { k: 'gabinetes', p: 'gabinetes_pl', cant: (d) => d.cocina_pl, como: (d) => `${d.cocina_pl} pies lineales de cocina`, exacto: '±20–30% si sale de las fotos. Para comprar, mide con cinta.' },
    { k: 'cubierta', p: 'cubierta_ft2', cant: (d) => Math.round(d.cocina_pl * 2.15), como: (d) => `${d.cocina_pl} pies lineales × 2.15 pie² (25½" de fondo)`, exacto: 'Igual que los gabinetes. Una isla se agrega aparte.' },
    { k: 'backsplash', p: 'backsplash_ft2', cant: (d) => Math.round(d.cocina_pl * 1.5), como: (d) => `${d.cocina_pl} pies lineales × 18" de alto`, exacto: '±20%.' },
    { k: 'electro', p: 'electro_paq', cant: () => 1, como: () => '1 paquete', exacto: 'Exacto.' },
    { k: 'fregadero', p: 'fregadero', cant: () => 1, como: () => '1 fregadero', exacto: 'Exacto.' },
    { k: 'vanity', p: 'vanity', cant: (d) => d.completos + d.medios, como: (d) => `${d.completos} baños completos + ${d.medios} medios`, exacto: 'Exacto en piezas. El tamaño del vanity puede variar.' },
    { k: 'taza', p: 'taza', cant: (d) => d.completos + d.medios, como: (d) => `${d.completos + d.medios} baños`, exacto: 'Exacto.' },
    { k: 'tina', p: 'tina_regadera', cant: (d) => d.completos, como: (d) => `${d.completos} baños completos`, exacto: 'Exacto.' },
    { k: 'azulejo', p: 'azulejo_ft2', cant: (d) => d.completos * 110 + d.medios * 30, como: (d) => `${d.completos} × 110 pie² (regadera y piso) + ${d.medios} × 30 pie²`, exacto: '±25%. Depende del tamaño de cada baño.' },
    { k: 'piso', p: 'piso_ft2', cant: (d) => Math.round(Math.max(0, d.ft2 - d.completos * 45 - d.medios * 20) * 1.1), como: () => 'Pies² de la casa menos baños + 10% desperdicio', exacto: '±10%.' },
    { k: 'pintura_int', p: 'pintura_int', cant: (d) => d.ft2, como: () => 'Pies² de la casa', exacto: 'Bueno (±10%).' },
    { k: 'pintura_ext', p: 'pintura_ext', cant: (d) => d.ft2, como: () => 'Pies² de la casa', exacto: 'Bueno (±15%).' },
    { k: 'ventanas', p: 'ventana', cant: (d) => d.ventanas, como: (d) => `${d.recamaras || 0} recámaras × 2 + 4`, exacto: '±1–2 ventanas. Cuéntalas en las fotos; el tamaño cambia el precio.' },
    { k: 'puerta_int', p: 'puerta_int', cant: (d) => d.puertas, como: () => 'Recámaras y closets + baños + 2', exacto: '±2 puertas.' },
    { k: 'puerta_ext', p: 'puerta_ext', cant: () => 1, como: () => 'Puerta de entrada', exacto: 'Exacto.' },
    { k: 'outlets', p: 'outlet', cant: (d) => d.outlets, como: (d) => `${d.ft2} pie² ÷ 23 (el código pide un contacto cada 12 pies de pared)`, exacto: '±25%.' },
    { k: 'lamparas', p: 'lampara', cant: (d) => d.lamparas, como: () => 'Una por cuarto y baño + 4 (cocina, sala, comedor, entrada)', exacto: '±3 piezas.' },
    { k: 'panel', p: 'panel', cant: () => 1, como: () => '1 panel', exacto: 'Exacto. Cámbialo si es Federal Pacific, Zinsco o de 100 A.' },
    { k: 'calentador', p: 'calentador', cant: () => 1, como: () => '1 calentador', exacto: 'Exacto.' },
    { k: 'repipe', p: 'repipe', cant: (d) => d.ft2, como: () => 'Pies² de la casa', exacto: '±15%. Solo si tiene tubería galvanizada o polibutileno.' },
    { k: 'jardin', p: 'jardin', cant: () => 1, como: () => '1 casa', exacto: 'Aproximado.' },
    { k: 'dumpster', p: 'dumpster', cant: (d) => Math.max(1, Math.round(d.ft2 / 1200)), como: () => 'Un contenedor por cada 1,200 pie²', exacto: '±1 contenedor.' },
    { k: 'limpieza', p: 'limpieza_final', cant: () => 1, como: () => '1 casa', exacto: 'Exacto.' },
    { k: 'permisos', p: 'permisos', cant: () => 1, como: () => 'Según la ciudad', exacto: 'Aproximado.' },
  ];
  const DEFAULT_SEL = ['pintura_int', 'piso', 'dumpster', 'limpieza'];

  function secEstimado(ctx) {
    const { f, precios, partidas, msg } = ctx;
    const E = f.estimado && typeof f.estimado === 'object' ? f.estimado : {};
    const datos = { techo: 'shingle', pisos: f.pisos || 1, ...(E.datos || {}), ft2: f.ft2 ?? E.datos?.ft2 ?? null, recamaras: f.recamaras ?? E.datos?.recamaras ?? null, banos: f.banos ?? E.datos?.banos ?? null, anio: f.anio ?? E.datos?.anio ?? null };
    const sel = new Set(E.sel || DEFAULT_SEL.concat(+datos.anio && +datos.anio < 1975 ? ['panel', 'repipe'] : []));
    const cantManual = { ...(E.cant || {}) };
    const autoManual = { ...(E.auto || {}) };      // cambios a los valores automáticos (pies de cocina, ventanas…)
    let conting = E.contingencia ?? 10;
    const P = Object.fromEntries(precios.map((x) => [x.clave, x]));
    if (!precios.length) return h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Estimado de remodelación'),
      aviso('Falta la lista de precios: corre el archivo supabase/flips2.sql en Supabase.', true));
    const extras = precios.filter((x) => !RENGLONES.some((r) => (typeof r.p === 'string' ? r.p === x.clave : x.clave.startsWith('techo_'))));

    // ---- Entradas de la casa ----
    const I = {
      ft2: h('input', { type: 'number', min: '100', max: '30000', step: '1', inputmode: 'numeric', value: datos.ft2 ?? '' }),
      recamaras: h('input', { type: 'number', min: '0', max: '20', step: '1', inputmode: 'numeric', value: datos.recamaras ?? '' }),
      banos: h('input', { type: 'number', min: '0', max: '20', step: '0.5', inputmode: 'decimal', value: datos.banos ?? '' }),
      pisos: h('select', {}, [1, 2, 3].map((n) => h('option', { value: String(n), selected: +datos.pisos === n }, n === 1 ? '1 piso' : `${n} pisos`))),
      anio: h('input', { type: 'number', min: '1850', max: '2100', step: '1', inputmode: 'numeric', value: datos.anio ?? '' }),
      techo: h('select', {}, Object.entries(TECHOS).map(([k, [t]]) => h('option', { value: k, selected: datos.techo === k }, t))),
    };
    const AUTO = [['cocina_pl', 'Cocina (pies lineales)'], ['ventanas', 'Ventanas'], ['outlets', 'Contactos y apagadores'], ['puertas', 'Puertas interiores'], ['lamparas', 'Lámparas']];
    const IA = Object.fromEntries(AUTO.map(([k]) => [k, h('input', { type: 'number', min: '0', step: '1', inputmode: 'numeric' })]));
    for (const [k] of AUTO) if (autoManual[k] != null) IA[k].value = String(autoManual[k]);
    const leer = () => {
      const d = { ft2: +I.ft2.value || 0, recamaras: +I.recamaras.value || 0, banos: +I.banos.value || 0, pisos: +I.pisos.value || 1, anio: +I.anio.value || null, techo: I.techo.value };
      const a = autoCasa(d);
      for (const [k] of AUTO) IA[k].placeholder = String(a[k]);
      for (const [k] of AUTO) a[k] = IA[k].value === '' ? a[k] : +IA[k].value;
      return { ...d, ...a };
    };

    // ---- Renglones ----
    const cuerpo = h('tbody'), pie = h('div', { class: 'est-total' });
    const filas = [];
    const claveDe = (r, d) => (typeof r.p === 'function' ? r.p(d) : r.p);
    for (const r of RENGLONES) {
      const chk = h('input', { type: 'checkbox', checked: sel.has(r.k), 'aria-label': 'Cambiar', style: 'width:22px;height:22px' });
      const cant = h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', style: 'max-width:96px;min-height:38px', 'aria-label': 'Cantidad', value: cantManual[r.k] ?? '' });
      const tds = { nombre: h('div'), unidad: h('td', { class: 'muted small' }), precio: h('td', { class: 'num' }), sub: h('td', { class: 'num', style: 'font-weight:600' }), info: h('div', { class: 'muted small' }) };
      const tr = h('tr', {}, h('td', {}, chk), h('td', {}, tds.nombre, tds.info), h('td', { class: 'num' }, cant), tds.unidad, tds.precio, tds.sub);
      chk.addEventListener('change', pintar); cant.addEventListener('input', pintar);
      filas.push({ r, chk, cant, tds, tr }); cuerpo.append(tr);
    }
    for (const x of extras) {
      const chk = h('input', { type: 'checkbox', checked: sel.has('x:' + x.clave), style: 'width:22px;height:22px', 'aria-label': 'Cambiar' });
      const cant = h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', style: 'max-width:96px;min-height:38px', 'aria-label': 'Cantidad', value: cantManual['x:' + x.clave] ?? '1' });
      const tds = { nombre: h('div'), unidad: h('td', { class: 'muted small' }), precio: h('td', { class: 'num' }), sub: h('td', { class: 'num', style: 'font-weight:600' }), info: h('div', { class: 'muted small' }, 'De tu lista de precios') };
      const tr = h('tr', {}, h('td', {}, chk), h('td', {}, tds.nombre, tds.info), h('td', { class: 'num' }, cant), tds.unidad, tds.precio, tds.sub);
      chk.addEventListener('change', pintar); cant.addEventListener('input', pintar);
      filas.push({ r: { k: 'x:' + x.clave, p: x.clave, extra: true, cant: () => 1 }, chk, cant, tds, tr }); cuerpo.append(tr);
    }
    const contIn = h('input', { type: 'number', min: '0', max: '50', step: '1', value: String(conting), style: 'max-width:80px;min-height:38px', 'aria-label': 'Imprevistos (%)' });
    contIn.addEventListener('input', pintar);
    let ultimo = null;
    function pintar() {
      const d = leer(); const sinCasa = !d.ft2;
      const porCat = {}; let total = 0;
      for (const x of filas) {
        const pr = P[claveDe(x.r, d)];
        const auto = x.r.extra ? 1 : sinCasa ? 0 : x.r.cant(d);
        if (!x.r.extra) x.cant.placeholder = String(auto);
        const q0 = x.cant.value === '' ? auto : +x.cant.value;
        const sub = pr ? Math.round(q0 * +pr.precio * 100) / 100 : 0;
        rc(x.tds.nombre, h('span', { style: 'font-weight:600' }, pr ? pr.nombre : x.r.k), pr && pr.ejemplo ? h('span', { class: 'pill nuevo', style: 'margin-left:6px;font-size:11px' }, 'precio de ejemplo') : null);
        if (!x.r.extra) rc(x.tds.info, sinCasa ? 'Escribe los pies² de la casa' : `${x.r.como(d)} · ${x.r.exacto}`);
        x.tds.unidad.textContent = pr ? pr.unidad : '—'; x.tds.precio.textContent = pr ? dinero2(pr.precio) : 'falta precio';
        x.tds.sub.textContent = x.chk.checked ? dinero(sub) : '—';
        x.tr.classList.toggle('est-off', !x.chk.checked);
        if (x.chk.checked && pr) { const c = pr.categoria; porCat[c] = (porCat[c] || 0) + sub; total += sub; }
      }
      conting = Math.max(0, Math.min(50, +contIn.value || 0));
      const imprev = Math.round(total * conting / 100), gran = total + imprev;
      rc(pie, 
        h('div', { class: 'stack', style: 'gap:4px' }, Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => h('div', { class: 'row between small' }, h('span', {}, CAT_PRECIO[c] || c), h('span', { class: 'num' }, dinero(v))))),
        h('div', { class: 'row between', style: 'border-top:1px solid var(--line);padding-top:8px' }, h('span', {}, 'Materiales y trabajo'), h('strong', { class: 'num' }, dinero(total))),
        h('div', { class: 'row between' }, h('label', { class: 'row', style: 'gap:8px' }, 'Imprevistos', contIn, '%'), h('strong', { class: 'num' }, dinero(imprev))),
        h('div', { class: 'row between', style: 'font-size:20px;font-weight:700' }, h('span', {}, 'Total de la remodelación'), h('span', { class: 'num' }, dinero(gran))),
        f.arv ? h('div', { class: 'muted small' }, `Con este total, la oferta máxima (regla del ${+(f.regla_pct || 70)}%) sería ${dinero(+f.arv * (+(f.regla_pct || 70)) / 100 - gran)}.`) : h('div', { class: 'muted small' }, 'Escribe el ARV en Resumen para ver la oferta máxima.'));
      ultimo = { d, porCat, total, imprev, gran };
    }
    for (const i of [...Object.values(I), ...Object.values(IA)]) { i.addEventListener('input', pintar); i.addEventListener('change', pintar); }
    pintar();

    const estimadoAGuardar = () => {
      const d = ultimo.d;
      return { flip: { ft2: d.ft2 || null, recamaras: I.recamaras.value === '' ? null : d.recamaras, banos: I.banos.value === '' ? null : d.banos, pisos: d.pisos, anio: d.anio,
        estimado: { datos: { techo: d.techo, pisos: d.pisos }, sel: filas.filter((x) => x.chk.checked).map((x) => x.r.k),
          cant: Object.fromEntries(filas.filter((x) => x.cant.value !== '' && !(x.r.extra && x.cant.value === '1')).map((x) => [x.r.k, +x.cant.value])),
          auto: Object.fromEntries(AUTO.filter(([k]) => IA[k].value !== '').map(([k]) => [k, +IA[k].value])), contingencia: conting, total: Math.round(ultimo.gran), fecha: hoyISO() } } };
    };
    const bGuardar = h('button', { class: 'btn chico claro', type: 'button', onclick: async () => { await ctx.guardarFlip(estimadoAGuardar().flip, bGuardar); } }, 'Guardar estimado');
    const bPasar = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      const { porCat, imprev, gran } = ultimo;
      const nuevas = {};
      for (const [c, v] of Object.entries(porCat)) { const cat = A_PARTIDA[c] || 'Otro'; nuevas[cat] = (nuevas[cat] || 0) + v; }
      if (imprev) nuevas.Imprevistos = imprev;
      const ya = partidas.filter((p) => +p.estimado > 0);
      if (ya.length && !confirm(`Esto cambia el presupuesto de remodelación de la casa por el del estimado (${dinero(gran)}).\n\nLas categorías que no estén en el estimado se quitan del presupuesto. ¿Seguir?`)) return;
      msg.replaceChildren(); bPasar.disabled = true;
      try {
        await q(sb.from('flips').update(estimadoAGuardar().flip).eq('id', f.id));
        const filasP = Object.entries(nuevas).map(([categoria, v]) => ({ flip_id: f.id, categoria, estimado: Math.round(v * 100) / 100 }));
        if (filasP.length) await q(sb.from('flip_partidas').upsert(filasP, { onConflict: 'flip_id,categoria' }));
        const quitar = partidas.filter((p) => !(p.categoria in nuevas)).map((p) => p.categoria);
        if (quitar.length) await q(sb.from('flip_partidas').delete().eq('flip_id', f.id).in('categoria', quitar));
        await q(sb.from('flips').update({ rehab_estimado: Math.round(gran * 100) / 100 }).eq('id', f.id));
        location.hash = `#flip/${f.id}/obra`;
      } catch (err) { console.error(err); bPasar.disabled = false; msg.append(aviso('No se pudo pasar al presupuesto.', true), detalle(err)); window.scrollTo(0, 0); }
    } }, 'Pasar al presupuesto de la obra');
    const L = (t, i, ayuda) => h('label', { class: 'campo' }, t, i, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    const hayEjemplo = precios.some((x) => x.ejemplo);
    return h('div', { class: 'stack' },
      hayEjemplo ? h('div', { class: 'aviso', style: 'background:var(--warn-bg);color:var(--warn-ink)' }, 'Algunos precios todavía son de ejemplo. Cámbialos por los tuyos en ', h('a', { href: '#precios' }, 'Precios'), ' para que el estimado salga con tus números.') : null,
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa'),
        h('div', { class: 'grid2' }, L('Pies cuadrados', I.ft2), L('Recámaras', I.recamaras), L('Baños', I.banos, '1.5 = uno completo y medio'), L('Pisos', I.pisos), L('Año', I.anio), L('Techo', I.techo)),
        h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, 'Medidas que se calculan solas (cámbialas si mediste)'),
          h('div', { class: 'grid2' }, AUTO.map(([k, t]) => L(t, IA[k], 'Vacío = cálculo automático'))))),
      h('div', { class: 'est-grid' },
        h('section', { class: 'card', style: 'padding:0' },
          h('div', { style: 'padding:16px 16px 4px' }, h('h2', { style: 'margin:0' }, 'Qué se cambia'), h('p', { class: 'muted small', style: 'margin:4px 0 0' }, 'Marca lo que vas a cambiar. La cantidad se calcula sola; escribe otra si ya mediste.')),
          h('div', { class: 'tabla-wrap' }, h('table', { class: 'est-tabla' }, h('thead', {}, h('tr', {}, ['', 'Material o trabajo', 'Cantidad', 'Unidad', 'Precio', 'Subtotal'].map((x, i) => h('th', { class: i >= 2 && i !== 3 ? 'num' : null }, x)))), cuerpo))),
        h('section', { class: 'card stack est-res' }, h('h2', { style: 'margin:0' }, 'Total'), pie,
          h('div', { class: 'stack', style: 'gap:8px' }, bPasar, bGuardar),
          E.fecha ? h('div', { class: 'muted small' }, `Guardado el ${fechaDia(E.fecha)}`) : null,
          h('p', { class: 'muted small', style: 'margin:0' }, 'Sirve para decidir cuánto ofrecer. Antes de comprar material, mide en la casa.'))));
  }

  // =====================================================================
  // Obra: trabajos contratados y pagos por avance (draws)
  // =====================================================================
  const ESTADO_T = { pendiente: ['Por empezar', 'nuevo'], en_proceso: ['En proceso', 'en_proceso'], terminado: ['Terminado', 'terminado'] };
  function secObra(ctx) {
    const { f, trabajos, draws, contratistas, urls, msg } = ctx;
    const lbl = (t, i, ayuda) => h('label', { class: 'campo' }, t, i, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    const nomC = (id) => { const c = contratistas.find((x) => x.id === id); return c ? (c.empresa ? `${c.nombre} · ${c.empresa}` : c.nombre) : 'Sin contratista'; };
    const pagadoDe = (t) => draws.filter((d) => d.trabajo_id === t.id).reduce((a, d) => a + +d.monto, 0);
    const totC = trabajos.reduce((a, t) => a + +t.monto, 0), totP = trabajos.reduce((a, t) => a + pagadoDe(t), 0);

    const tarjeta = (t) => {
      const pagado = pagadoDe(t), pctP = +t.monto ? Math.round(pagado / +t.monto * 100) : 0;
      const atrasado = t.estado !== 'terminado' && t.termina && t.termina < hoyISO();
      const deMas = +t.monto && pctP > (+t.avance || 0) + 10;
      const c = contratistas.find((x) => x.id === t.contratista_id);
      const segMal = c && c.seguro_vence && c.seguro_vence < hoyISO();
      const estado = h('select', { 'aria-label': 'Estado', style: 'width:auto;min-height:40px' }, Object.entries(ESTADO_T).map(([k, [tx]]) => h('option', { value: k, selected: t.estado === k }, tx)));
      const avance = h('select', { 'aria-label': 'Avance', style: 'width:auto;min-height:40px' }, Array.from({ length: 11 }, (_, i) => i * 10).map((v) => h('option', { value: String(v), selected: Math.round((+t.avance || 0) / 10) * 10 === v }, `${v}% hecho`)));
      const termina = h('input', { type: 'date', value: t.termina || '', 'aria-label': 'Debe terminar', style: 'width:auto;min-height:40px' });
      const bG = h('button', { class: 'btn chico claro', type: 'button', onclick: async () => {
        bG.disabled = true;
        try { const av = estado.value === 'terminado' ? 100 : +avance.value; await q(sb.from('flip_trabajos').update({ estado: estado.value, avance: av, termina: termina.value || null }).eq('id', t.id)); render(); }
        catch (err) { console.error(err); bG.disabled = false; alert('No se pudo guardar.'); }
      } }, 'Guardar');
      // Nuevo pago
      const pd = { fecha: h('input', { type: 'date', value: hoyISO(), max: hoyISO() }), monto: h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', placeholder: +t.monto ? `Falta ${dinero2(Math.max(0, +t.monto - pagado))}` : '' }),
        concepto: h('input', { type: 'text', maxlength: '300', placeholder: 'Ej.: 2º pago, 50% de avance' }), metodo: h('select', {}, ['Zelle', 'Cheque', 'Transferencia', 'Efectivo', 'Tarjeta', 'Otro'].map((m) => h('option', { value: m }, m))),
        lien: h('input', { type: 'file', accept: 'image/*,application/pdf' }) };
      const msgP = h('div'), bP = h('button', { class: 'btn chico', type: 'submit' }, 'Anotar pago');
      const formP = h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); msgP.replaceChildren(); const monto = num(pd.monto.value);
        if (!(monto > 0)) { msgP.append(aviso('Escribe el monto.', true)); return; }
        if (+t.monto && pagado + monto > +t.monto + 0.005 && !confirm(`Con este pago llevas ${dinero2(pagado + monto)}, más de lo acordado (${dinero2(t.monto)}). ¿Anotarlo de todos modos?`)) return;
        bP.disabled = true;
        try {
          const lien = pd.lien.files[0] ? await subir(f.id, pd.lien.files[0], 'lien') : null;
          await q(sb.from('flip_draws').insert({ trabajo_id: t.id, flip_id: f.id, fecha: pd.fecha.value || hoyISO(), monto, concepto: pd.concepto.value.trim(), metodo: pd.metodo.value, lien_waiver: lien }));
          if (t.estado === 'pendiente') await q(sb.from('flip_trabajos').update({ estado: 'en_proceso' }).eq('id', t.id));
          render();
        } catch (err) { console.error(err); bP.disabled = false; msgP.append(aviso('No se pudo anotar el pago.', true), detalle(err)); }
      } }, h('div', { class: 'grid2' }, lbl('Fecha', pd.fecha), lbl('Monto ($)', pd.monto), lbl('Cómo se pagó', pd.metodo)),
        h('div', { class: 'grid2' }, lbl('Concepto', pd.concepto), lbl('Lien waiver firmado (opcional)', pd.lien, 'Pídelo en cada pago: te protege si no le paga a sus trabajadores.')), h('div', {}, bP), msgP);
      const mios = draws.filter((d) => d.trabajo_id === t.id);
      return h('div', { class: 'card stack', style: 'gap:10px' + (atrasado ? ';border-color:var(--bad)' : '') },
        h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px;align-items:flex-start' },
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:700' }, t.categoria, ' · ', nomC(t.contratista_id)),
            t.descripcion ? h('div', { class: 'muted small' }, t.descripcion) : null,
            h('div', { class: 'small' }, [t.inicio ? `Empieza ${fechaDia(t.inicio)}` : null, t.termina ? `termina ${fechaDia(t.termina)}` : null].filter(Boolean).join(' · ') || 'Sin fechas')),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, h('span', { class: 'pill ' + ESTADO_T[t.estado][1] }, ESTADO_T[t.estado][0]), atrasado ? h('span', { class: 'pill urgente' }, 'Atrasado') : null,
            segMal ? h('span', { class: 'pill urgente' }, 'Seguro vencido') : null)),
        h('div', { class: 'grid2', style: 'gap:6px 18px' },
          h('div', { class: 'small' }, 'Acordado ', h('strong', { class: 'num' }, dinero2(t.monto))), h('div', { class: 'small' }, 'Pagado ', h('strong', { class: 'num' }, `${dinero2(pagado)} (${pctP}%)`)),
          h('div', { class: 'small' }, 'Falta ', h('strong', { class: 'num' }, dinero2(Math.max(0, +t.monto - pagado))))),
        +t.monto ? h('div', { class: 'stack', style: 'gap:4px' },
          h('div', { class: 'muted small' }, `Avance de la obra: ${+t.avance || 0}% · Pagado: ${pctP}%`),
          h('div', { class: 'barra-doble', title: 'Gris: avance · Verde: pagado' }, h('span', { class: 'av', style: `width:${Math.min(100, +t.avance || 0)}%` }), h('span', { class: 'pg', style: `width:${Math.min(100, pctP)}%;${deMas ? 'background:var(--bad)' : ''}` }))) : null,
        deMas ? aviso(`Has pagado ${pctP}% y la obra va en ${+t.avance || 0}%. No adelantes más de lo que está hecho.`, true) : null,
        mios.length ? h('div', { class: 'lista small' }, mios.map((d) => h('div', { class: 'row between', style: 'gap:8px' },
          h('span', {}, `${fechaDia(d.fecha)} · ${d.concepto || 'Pago'}${d.metodo ? ' · ' + d.metodo : ''}`, d.lien_waiver && urls[d.lien_waiver] ? [' · ', h('a', { href: urls[d.lien_waiver], target: '_blank', rel: 'noopener noreferrer' }, 'lien waiver')] : d.lien_waiver ? null : h('span', { class: 'muted' }, ' · sin lien waiver')),
          h('span', { class: 'row', style: 'gap:10px' }, h('strong', { class: 'num' }, dinero2(d.monto)), h('button', { class: 'link small', type: 'button', onclick: async (e) => {
            if (!confirm(`¿Borrar el pago de ${dinero2(d.monto)}? También se quita de los gastos.`)) return; e.target.disabled = true;
            try { await q(sb.from('flip_draws').delete().eq('id', d.id)); if (d.lien_waiver) await sb.storage.from('flips').remove([d.lien_waiver]); render(); } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
          } }, 'Borrar'))))) : null,
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, estado, avance, termina, bG,
          h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
            if (!confirm(`¿Borrar el trabajo "${t.categoria}"?${mios.length ? ' También se borran sus pagos de los gastos.' : ''}`)) return; e.target.disabled = true;
            try { await q(sb.from('flip_trabajos').delete().eq('id', t.id)); render(); } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
          } }, 'Borrar trabajo')),
        h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:40px;display:flex;align-items:center' }, '+ Anotar un pago (draw)'), formP));
    };

    // Nuevo trabajo
    const nt = { contratista: h('select', {}, h('option', { value: '' }, '— Elige —'), contratistas.filter((c) => c.activo).map((c) => h('option', { value: String(c.id) }, c.empresa ? `${c.nombre} · ${c.empresa}` : c.nombre))),
      categoria: h('select', {}, CATS.remodelacion.map((c) => h('option', { value: c }, c))), descripcion: h('input', { type: 'text', maxlength: '500', placeholder: 'Ej.: Quitar y poner techo de shingle, 18 squares' }),
      monto: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal' }), inicio: h('input', { type: 'date' }), termina: h('input', { type: 'date' }) };
    const msgT = h('div'), bT = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar trabajo');
    const formT = h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
      e.preventDefault(); msgT.replaceChildren();
      if (nt.inicio.value && nt.termina.value && nt.termina.value < nt.inicio.value) { msgT.append(aviso('La fecha de terminar no puede ser antes de empezar.', true)); return; }
      bT.disabled = true;
      try {
        await q(sb.from('flip_trabajos').insert({ flip_id: f.id, contratista_id: nt.contratista.value ? +nt.contratista.value : null, categoria: nt.categoria.value, descripcion: nt.descripcion.value.trim(),
          monto: num(nt.monto.value) || 0, inicio: nt.inicio.value || null, termina: nt.termina.value || null }));
        render();
      } catch (err) { console.error(err); bT.disabled = false; msgT.append(aviso('No se pudo agregar.', true), detalle(err)); }
    } }, h('div', { class: 'grid2' }, lbl('Contratista', nt.contratista, h('a', { href: '#contratistas' }, '+ Agregar contratista')), lbl('Categoría', nt.categoria), lbl('Lo acordado ($)', nt.monto)),
      lbl('Qué va a hacer', nt.descripcion), h('div', { class: 'grid2' }, lbl('Empieza', nt.inicio), lbl('Debe terminar', nt.termina)), h('div', {}, bT), msgT);

    return h('section', { class: 'stack' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'Trabajos y pagos a contratistas'),
        trabajos.length ? h('span', { class: 'pill nuevo' }, `Acordado ${dinero(totC)} · pagado ${dinero(totP)}`) : null),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Cada pago que anotes aquí se suma solo a los gastos de la casa. Paga según el avance y pide un lien waiver en cada pago.'),
      trabajos.length ? trabajos.map(tarjeta) : h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay trabajos contratados.'),
      h('div', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Nuevo trabajo'), formT));
  }

  // =====================================================================
  // Comps: casas vendidas cerca para justificar el ARV
  // =====================================================================
  function secComps(ctx) {
    const { f, comps } = ctx;
    const lbl = (t, i) => h('label', { class: 'campo' }, t, i);
    const usados = comps.filter((c) => c.usar);
    const ppf = (c) => +c.precio / +c.ft2;
    const lista = usados.map(ppf).sort((a, b) => a - b);
    const mediana = lista.length ? (lista.length % 2 ? lista[(lista.length - 1) / 2] : (lista[lista.length / 2 - 1] + lista[lista.length / 2]) / 2) : null;
    const sugerido = mediana && f.ft2 ? Math.round(mediana * +f.ft2 / 1000) * 1000 : null;
    const nc = { direccion: h('input', { type: 'text', maxlength: '200', required: true, placeholder: 'Ej.: 2810 N Saguaro Dr' }), precio: h('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', required: true }),
      ft2: h('input', { type: 'number', min: '100', step: '1', inputmode: 'numeric', required: true }), recamaras: h('input', { type: 'number', min: '0', step: '1' }), banos: h('input', { type: 'number', min: '0', step: '0.5' }),
      vendida: h('input', { type: 'date', max: hoyISO() }), distancia: h('input', { type: 'number', min: '0', step: '0.1', placeholder: 'millas' }),
      remodelada: h('input', { type: 'checkbox', checked: true, style: 'width:22px;height:22px' }), nota: h('input', { type: 'text', maxlength: '300', placeholder: 'Ej.: alberca, cochera doble' }) };
    const msgC = h('div'), bC = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar comp');
    const formC = h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
      e.preventDefault(); msgC.replaceChildren(); bC.disabled = true;
      try {
        await q(sb.from('flip_comps').insert({ flip_id: f.id, direccion: nc.direccion.value.trim(), precio: +nc.precio.value, ft2: Math.round(+nc.ft2.value),
          recamaras: nc.recamaras.value === '' ? null : +nc.recamaras.value, banos: nc.banos.value === '' ? null : +nc.banos.value, vendida: nc.vendida.value || null,
          distancia: nc.distancia.value === '' ? null : +nc.distancia.value, remodelada: nc.remodelada.checked, nota: nc.nota.value.trim() }));
        render();
      } catch (err) { console.error(err); bC.disabled = false; msgC.append(aviso('No se pudo agregar.', true), detalle(err)); }
    } }, h('div', { class: 'grid2' }, lbl('Dirección', nc.direccion), lbl('Precio de venta ($)', nc.precio), lbl('Pies²', nc.ft2), lbl('Fecha de venta', nc.vendida)),
      h('div', { class: 'grid2' }, lbl('Recámaras', nc.recamaras), lbl('Baños', nc.banos), lbl('Distancia (millas)', nc.distancia), lbl('Nota', nc.nota)),
      h('label', { class: 'row', style: 'gap:10px;font-weight:600' }, nc.remodelada, 'Estaba remodelada (como quedará la tuya)'), h('div', {}, bC), msgC);
    const viejo = (c) => c.vendida && c.vendida < (() => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d.toISOString().slice(0, 10); })();
    return h('div', { class: 'stack' },
      h('section', { class: 'card stack' },
        h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'Valor después de remodelar (ARV) según comps'),
          f.arv ? h('span', { class: 'pill nuevo' }, `ARV actual ${dinero(f.arv)}`) : null),
        h('div', { class: 'tiles' },
          h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Precio por pie² (mediana)'), h('div', { class: 'big num' }, mediana ? dinero2(mediana) : '—'), h('div', { class: 'tile-sub small' }, `${usados.length} comps usados`)),
          h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'ARV sugerido'), h('div', { class: 'big num' }, sugerido ? dinero(sugerido) : '—'),
            h('div', { class: 'tile-sub small' }, f.ft2 ? `${dinero2(mediana || 0)} × ${Number(f.ft2).toLocaleString('en-US')} pie²` : 'Escribe los pies² en "Estimado de remodelación"'))),
        sugerido && Math.round(+f.arv || 0) !== sugerido ? h('div', {}, h('button', { class: 'btn chico', type: 'button', onclick: (e) => ctx.guardarFlip({ arv: sugerido }, e.target) }, `Usar ${dinero(sugerido)} como ARV`)) : null,
        h('p', { class: 'muted small', style: 'margin:0' }, 'Busca 3 a 5 casas remodeladas, vendidas en los últimos 6 meses, a menos de 1 milla y con ±20% de pies². Quita la palomita "Usar" a las que no se parezcan.')),
      comps.length ? h('section', { class: 'card', style: 'padding:0' }, h('div', { class: 'tabla-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Usar', 'Casa', 'Vendida', 'Precio', 'Pies²', '$/pie²', 'Rec/Baños', 'Millas', ''].map((x, i) => h('th', { class: i >= 3 && i !== 6 && i < 8 ? 'num' : null }, x)))),
        h('tbody', {}, comps.map((c) => {
          const dif = f.ft2 ? (+c.ft2 - +f.ft2) / +f.ft2 : 0;
          const chk = h('input', { type: 'checkbox', checked: !!c.usar, style: 'width:22px;height:22px', 'aria-label': 'Usar', onchange: async () => { try { await q(sb.from('flip_comps').update({ usar: chk.checked }).eq('id', c.id)); render(); } catch (e) { console.error(e); alert('No se pudo guardar.'); } } });
          return h('tr', { class: c.usar ? null : 'est-off' }, h('td', {}, chk),
            h('td', {}, h('div', { style: 'font-weight:600' }, c.direccion), h('div', { class: 'muted small' }, [c.remodelada ? 'remodelada' : 'sin remodelar', c.nota].filter(Boolean).join(' · '),
              Math.abs(dif) > 0.2 ? h('span', { style: 'color:var(--warn-ink)' }, ` · ${dif > 0 ? 'más grande' : 'más chica'} (${Math.round(dif * 100)}%)`) : null, viejo(c) ? h('span', { style: 'color:var(--warn-ink)' }, ' · vendida hace más de 6 meses') : null)),
            h('td', { style: 'white-space:nowrap' }, c.vendida ? fechaDia(c.vendida) : '—'), h('td', { class: 'num' }, dinero(c.precio)), h('td', { class: 'num' }, Number(c.ft2).toLocaleString('en-US')),
            h('td', { class: 'num', style: 'font-weight:600' }, dinero2(ppf(c))), h('td', {}, [c.recamaras ?? '—', c.banos != null ? +c.banos : '—'].join(' / ')), h('td', { class: 'num' }, c.distancia != null ? +c.distancia : '—'),
            h('td', {}, h('button', { class: 'link small', type: 'button', onclick: async (e) => { if (!confirm('¿Borrar este comp?')) return; e.target.disabled = true; try { await q(sb.from('flip_comps').delete().eq('id', c.id)); render(); } catch (err) { console.error(err); e.target.disabled = false; } } }, 'Borrar')));
        }))))) : null,
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Agregar un comp'), formC));
  }

  // =====================================================================
  // Pendientes por etapa
  // =====================================================================
  const FASES = { compra: 'Para comprar', obra: 'Durante la obra', venta: 'Para vender', otro: 'Otros' };
  const LISTA_SUGERIDA = {
    compra: ['Inspección de la casa', 'Revisar el título y gravámenes (title report)', 'Avalúo o BPO', 'Seguro de casa vacía o builder\'s risk', 'Confirmar el préstamo o los fondos', 'Revisar el HOA y sus reglas', 'Cerrar la compra'],
    obra: ['Cambiar las chapas', 'Poner agua, luz y gas a tu nombre', 'Tomar fotos de antes', 'Sacar los permisos', 'Pedir W-9, licencia ROC y seguro a cada contratista', 'Revisar el avance cada semana', 'Pasar las inspecciones de los permisos', 'Lista final de detalles (punch list)'],
    venta: ['Limpieza final', 'Staging', 'Fotos profesionales', 'Fijar el precio con los comps', 'Listar en el MLS', 'Revisar ofertas', 'Inspección del comprador y reparaciones', 'Cerrar la venta', 'Cancelar el seguro y los servicios'],
  };
  function secPendientes(ctx) {
    const { f, pendientes } = ctx;
    const agregarSugerida = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      agregarSugerida.disabled = true;
      const ya = new Set(pendientes.map((x) => x.texto));
      const filas = []; let orden = 1;
      for (const [fase, xs] of Object.entries(LISTA_SUGERIDA)) for (const texto of xs) { if (!ya.has(texto)) filas.push({ flip_id: f.id, fase, texto, orden }); orden++; }
      try { if (filas.length) await q(sb.from('flip_pendientes').insert(filas)); render(); } catch (err) { console.error(err); agregarSugerida.disabled = false; alert('No se pudo agregar.'); }
    } }, pendientes.length ? 'Agregar lo que falte de la lista sugerida' : 'Usar la lista sugerida');
    const fila = (x) => {
      const chk = h('input', { type: 'checkbox', checked: !!x.hecho, style: 'width:22px;height:22px', onchange: async () => {
        try { await q(sb.from('flip_pendientes').update({ hecho: chk.checked ? hoyISO() : null }).eq('id', x.id)); render(); } catch (e) { console.error(e); alert('No se pudo guardar.'); }
      } });
      return h('div', { class: 'row between', style: 'gap:10px' }, h('label', { class: 'row', style: 'gap:10px;flex:1;min-width:0' }, chk,
        h('span', { style: x.hecho ? 'text-decoration:line-through;color:var(--muted)' : '' }, x.texto, x.hecho ? h('span', { class: 'muted small' }, ` · ${fechaDia(x.hecho)}`) : null)),
        h('button', { class: 'link small', type: 'button', onclick: async (e) => { e.target.disabled = true; try { await q(sb.from('flip_pendientes').delete().eq('id', x.id)); render(); } catch (err) { console.error(err); e.target.disabled = false; } } }, 'Quitar'));
    };
    const texto = h('input', { type: 'text', maxlength: '200', placeholder: 'Ej.: Llamar al de la alberca' });
    const fase = h('select', { style: 'width:auto' }, Object.entries(FASES).map(([k, t]) => h('option', { value: k, selected: k === (['venta', 'vendida'].includes(f.etapa) ? 'venta' : ['comprada', 'remodelacion'].includes(f.etapa) ? 'obra' : 'compra') }, t)));
    const bA = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar');
    const hechos = pendientes.filter((x) => x.hecho).length;
    return h('div', { class: 'stack' },
      h('section', { class: 'card stack' }, h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'Pendientes'),
        pendientes.length ? h('span', { class: 'pill ' + (hechos === pendientes.length ? 'terminado' : 'en_proceso') }, `${hechos} de ${pendientes.length} hechos`) : null),
        pendientes.length ? h('div', { class: 'barra-prog', style: 'margin:0' }, h('span', { style: `width:${Math.round(hechos / pendientes.length * 100)}%` })) : h('p', { class: 'muted', style: 'margin:0' }, 'Usa la lista sugerida para no olvidar nada al comprar, remodelar y vender.'),
        h('div', {}, agregarSugerida)),
      Object.entries(FASES).map(([k, t]) => { const xs = pendientes.filter((x) => x.fase === k); return xs.length ? h('section', { class: 'card stack', style: 'gap:6px' }, h('h2', { style: 'margin:0' }, t), h('div', { class: 'lista' }, xs.map(fila))) : null; }),
      h('form', { class: 'card stack', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); if (!texto.value.trim()) return; bA.disabled = true;
        try { await q(sb.from('flip_pendientes').insert({ flip_id: f.id, fase: fase.value, texto: texto.value.trim(), orden: 1000 })); render(); } catch (err) { console.error(err); bA.disabled = false; alert('No se pudo agregar.'); }
      } }, h('h2', { style: 'margin:0' }, 'Agregar pendiente'), h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('div', { style: 'flex:1;min-width:220px' }, texto), fase, bA)));
  }

  // =====================================================================
  // Socios o inversionistas
  // =====================================================================
  function secSocios(ctx) {
    const { f, socios, N } = ctx;
    const vendida = N.real.vendida, ganancia = vendida ? N.real.ganancia : N.est.ganancia;
    const sumPct = socios.reduce((a, s) => a + +s.porcentaje, 0), sumAp = socios.reduce((a, s) => a + +s.aporte, 0);
    const lbl = (t, i, ayuda) => h('label', { class: 'campo' }, t, i, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    const ns = { nombre: h('input', { type: 'text', maxlength: '120', required: true }), aporte: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal' }),
      porcentaje: h('input', { type: 'number', min: '0', max: '100', step: '0.01', inputmode: 'decimal' }), nota: h('input', { type: 'text', maxlength: '300', placeholder: 'Ej.: le pagamos 10% de interés' }) };
    const msgS = h('div'), bS = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar socio');
    const linea = (t, m, fuerte) => h('div', { class: 'row between', style: fuerte ? 'font-weight:700' : '' }, h('span', {}, t), h('span', { class: 'num' }, m));
    return h('div', { class: 'stack' },
      h('section', { class: 'card stack' },
        h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, vendida ? 'Reparto de la ganancia' : 'Reparto si se vende al ARV'),
          h('button', { class: 'btn chico claro no-print', type: 'button', style: 'width:auto', onclick: () => window.print() }, 'Imprimir reporte')),
        h('div', { class: 'muted small' }, `${f.direccion}${f.ciudad ? ', ' + f.ciudad : ''} · ${etapa(f.etapa)[1]} · ${vendida ? 'ganancia real' : 'ganancia estimada'} ${dinero(ganancia)}`),
        socios.length ? h('div', { class: 'tabla-wrap' }, h('table', {},
          h('thead', {}, h('tr', {}, ['Socio', 'Puso', '% de la ganancia', 'Le toca de ganancia', 'Recibe en total', ''].map((x, i) => h('th', { class: i && i < 5 ? 'num' : null }, x)))),
          h('tbody', {}, socios.map((s) => { const g = Math.round(ganancia * +s.porcentaje) / 100; return h('tr', {}, h('td', {}, h('div', { style: 'font-weight:600' }, s.nombre), s.nota ? h('div', { class: 'muted small' }, s.nota) : null),
            h('td', { class: 'num' }, dinero2(s.aporte)), h('td', { class: 'num' }, `${+s.porcentaje}%`), h('td', { class: 'num' }, dinero2(g)), h('td', { class: 'num', style: 'font-weight:700' }, dinero2(+s.aporte + g)),
            h('td', { class: 'no-print' }, h('button', { class: 'link small', type: 'button', onclick: async (e) => { if (!confirm(`¿Quitar a ${s.nombre}?`)) return; e.target.disabled = true; try { await q(sb.from('flip_socios').delete().eq('id', s.id)); render(); } catch (err) { console.error(err); e.target.disabled = false; } } }, 'Quitar'))); }),
            h('tr', {}, h('td', {}, h('strong', {}, 'Arso Group')), h('td', { class: 'num' }, '—'), h('td', { class: 'num' }, `${Math.max(0, 100 - sumPct)}%`), h('td', { class: 'num' }, dinero2(Math.round(ganancia * Math.max(0, 100 - sumPct)) / 100)), h('td', { class: 'num', style: 'font-weight:700' }, dinero2(Math.round(ganancia * Math.max(0, 100 - sumPct)) / 100)), h('td', { class: 'no-print' }))))) 
          : h('p', { class: 'muted', style: 'margin:0' }, 'No hay socios en esta casa. Si alguien pone dinero, agrégalo para saber cuánto le toca.'),
        sumPct > 100 ? aviso('Los porcentajes suman más de 100%.', true) : null,
        socios.length ? h('div', { class: 'stack', style: 'gap:4px;border-top:1px solid var(--line2);padding-top:10px' },
          linea('Dinero que pusieron los socios', dinero2(sumAp)), linea('Invertido hasta hoy', dinero2(N.real.invertido)), linea(vendida ? 'Ganancia real' : 'Ganancia estimada', dinero2(ganancia), true)) : null,
        h('p', { class: 'muted small', style: 'margin:0' }, 'El reparto es una guía: lo que manda es el acuerdo firmado con cada socio.')),
      h('form', { class: 'card stack no-print', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); msgS.replaceChildren(); bS.disabled = true;
        try { await q(sb.from('flip_socios').insert({ flip_id: f.id, nombre: ns.nombre.value.trim(), aporte: num(ns.aporte.value) || 0, porcentaje: num(ns.porcentaje.value) || 0, nota: ns.nota.value.trim() })); render(); }
        catch (err) { console.error(err); bS.disabled = false; msgS.append(aviso('No se pudo agregar.', true), detalle(err)); }
      } }, h('h2', { style: 'margin:0' }, 'Agregar socio o inversionista'),
        h('div', { class: 'grid2' }, lbl('Nombre', ns.nombre), lbl('Dinero que puso ($)', ns.aporte), lbl('% de la ganancia', ns.porcentaje, 'Si solo le pagas interés, pon 0 y anótalo en la nota.'), lbl('Nota', ns.nota)), h('div', {}, bS), msgS));
  }

  // =====================================================================
  // Pasar la casa a rentas
  // =====================================================================
  function secRenta(ctx) {
    const { f, msg } = ctx;
    if (!('propiedad_id' in f)) return null;
    if (f.propiedad_id) return h('section', { class: 'card row between', style: 'flex-wrap:wrap;gap:10px;border-left:4px solid var(--verde)' },
      h('div', {}, h('div', { style: 'font-weight:700' }, 'Esta casa ya está en el portal de rentas'), h('div', { class: 'muted small' }, 'Ahí le agregas inquilinos, la ficha y sus vencimientos.')),
      h('a', { class: 'btn chico', href: `../#propiedad/${f.propiedad_id}`, style: 'width:auto' }, 'Abrir su ficha ›'));
    if (!['contrato', 'comprada', 'remodelacion', 'venta'].includes(f.etapa)) return null;
    const b = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async () => {
      if (!confirm(`¿Quedarte con "${f.direccion}" para rentarla?\n\nSe crea en el portal de rentas con su ficha (compra, valor y préstamo) y aquí queda como "Me la quedé para rentar". Los gastos de la remodelación se quedan aquí para tu contador.`)) return;
      b.disabled = true; msg.replaceChildren();
      try { await q(sb.rpc('flip_a_renta', { p_flip: f.id })); render(); }
      catch (err) { console.error(err); b.disabled = false; msg.append(aviso('No se pudo pasar a rentas.', true), detalle(err)); window.scrollTo(0, 0); }
    } }, 'Quedármela para rentar');
    return h('section', { class: 'card row between', style: 'flex-wrap:wrap;gap:10px' },
      h('div', {}, h('div', { style: 'font-weight:700' }, '¿Mejor te la quedas para rentar?'), h('div', { class: 'muted small' }, 'Pásala al portal de rentas con un clic, sin volver a escribir nada.')), b);
  }

  // =====================================================================
  // Contratistas (para todas las casas) y total pagado para los 1099
  // =====================================================================
  async function pContratistas(anioTxt, vigente) {
    pinta(pagina('contratistas', h('p', { class: 'cargando' }, 'Cargando…')));
    const anio = /^\d{4}$/.test(anioTxt) ? +anioTxt : new Date().getFullYear();
    const [cs, trabajos, draws, flips] = await Promise.all([
      opcional(sb.from('contratistas').select('*').order('activo', { ascending: false }).order('nombre')),
      opcional(sb.from('flip_trabajos').select('id,flip_id,contratista_id,categoria,estado,termina,monto')),
      opcional(sb.from('flip_draws').select('trabajo_id,monto,fecha').gte('fecha', `${anio}-01-01`).lte('fecha', `${anio}-12-31`)),
      q(sb.from('flips').select('id,direccion,etapa'))]);
    if (!vigente()) return;
    if (st.faltaSql2) { pinta(pagina('contratistas', h('h1', {}, 'Contratistas'), aviso('Falta un paso: corre el archivo supabase/flips2.sql en Supabase (ver GUIA.md).', true))); return; }
    const w9s = cs.filter((c) => c.w9_archivo).map((c) => c.w9_archivo);
    const urls = await enlaces(w9s);
    if (!vigente()) return;
    const trabajoDe = Object.fromEntries(trabajos.map((t) => [t.id, t]));
    const pagadoA = (cid) => draws.filter((d) => trabajoDe[d.trabajo_id]?.contratista_id === cid).reduce((a, d) => a + +d.monto, 0);
    const minimo = anio >= 2026 ? 2000 : 600;
    const enCurso = (cid) => trabajos.filter((t) => t.contratista_id === cid && t.estado !== 'terminado');
    const lbl = (t, i, ayuda) => h('label', { class: 'campo' }, t, i, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);

    function form(c, alTerminar) {
      const I = { nombre: h('input', { type: 'text', maxlength: '120', required: true, value: c?.nombre || '' }), empresa: h('input', { type: 'text', maxlength: '120', value: c?.empresa || '' }),
        oficio: h('input', { type: 'text', maxlength: '80', value: c?.oficio || '', placeholder: 'Ej.: Techos, plomería, handyman' }), telefono: h('input', { type: 'tel', maxlength: '40', value: c?.telefono || '' }),
        email: h('input', { type: 'email', maxlength: '200', value: c?.email || '' }), licencia: h('input', { type: 'text', maxlength: '40', value: c?.licencia || '', placeholder: 'ROC 123456' }),
        seguro_vence: h('input', { type: 'date', value: c?.seguro_vence || '' }), w9: h('input', { type: 'checkbox', checked: !!c?.w9, style: 'width:22px;height:22px' }),
        archivo: h('input', { type: 'file', accept: 'image/*,application/pdf' }), notas: h('input', { type: 'text', maxlength: '2000', value: c?.notas || '' }),
        activo: h('input', { type: 'checkbox', checked: c ? !!c.activo : true, style: 'width:22px;height:22px' }) };
      const msg = h('div'), b = h('button', { class: 'btn chico', type: 'submit' }, c ? 'Guardar' : 'Agregar contratista');
      return h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren(); b.disabled = true;
        try {
          const datos = { nombre: I.nombre.value.trim(), empresa: I.empresa.value.trim(), oficio: I.oficio.value.trim(), telefono: I.telefono.value.trim(), email: I.email.value.trim(),
            licencia: I.licencia.value.trim(), seguro_vence: I.seguro_vence.value || null, w9: I.w9.checked || !!I.archivo.files[0], notas: I.notas.value.trim(), activo: I.activo.checked };
          if (I.archivo.files[0]) datos.w9_archivo = await subir('contratistas', I.archivo.files[0], 'w9');
          if (c) await q(sb.from('contratistas').update(datos).eq('id', c.id)); else await q(sb.from('contratistas').insert(datos));
          if (c && datos.w9_archivo && c.w9_archivo) await sb.storage.from('flips').remove([c.w9_archivo]);
          render();
        } catch (err) { console.error(err); b.disabled = false; msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
      } }, h('div', { class: 'grid2' }, lbl('Nombre', I.nombre), lbl('Empresa', I.empresa), lbl('Oficio', I.oficio), lbl('Teléfono', I.telefono)),
        h('div', { class: 'grid2' }, lbl('Correo', I.email), lbl('Licencia ROC', I.licencia, 'Revísala en roc.az.gov'), lbl('Su seguro vence', I.seguro_vence, 'Te avisamos 30 días antes.'), lbl('W-9 (foto o PDF)', I.archivo)),
        lbl('Notas', I.notas),
        h('div', { class: 'row', style: 'gap:18px;flex-wrap:wrap' }, h('label', { class: 'row', style: 'gap:8px;font-weight:600' }, I.w9, 'Ya me dio su W-9'), c ? h('label', { class: 'row', style: 'gap:8px;font-weight:600' }, I.activo, 'Sigue trabajando conmigo') : null),
        h('div', { class: 'row', style: 'gap:8px' }, b, alTerminar ? h('button', { class: 'btn chico claro', type: 'button', onclick: alTerminar }, 'Cancelar') : null), msg);
    }
    const tarjeta = (c) => {
      const caja = h('div', { class: 'card stack', style: 'gap:6px' + (c.activo ? '' : ';opacity:.65') });
      const pagado = pagadoA(c.id), cur = enCurso(c.id);
      const seg = c.seguro_vence ? (c.seguro_vence < hoyISO() ? ['urgente', 'Seguro vencido'] : dias(hoyISO(), c.seguro_vence) <= 30 ? ['en_proceso', `Seguro vence ${fechaDia(c.seguro_vence)}`] : ['terminado', `Seguro hasta ${fechaDia(c.seguro_vence)}`]) : ['nuevo', 'Sin fecha de seguro'];
      const ver = () => rc(caja, 
        h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px;align-items:flex-start' },
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:700;font-size:17px' }, c.nombre, c.empresa ? h('span', { class: 'muted', style: 'font-weight:500' }, ' · ' + c.empresa) : null),
            h('div', { class: 'muted small' }, [c.oficio, c.telefono, c.email, c.licencia && 'ROC ' + c.licencia.replace(/^ROC\s*/i, '')].filter(Boolean).join(' · ') || 'Sin datos de contacto')),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, h('span', { class: 'pill ' + seg[0] }, seg[1]),
            c.w9 ? (c.w9_archivo && urls[c.w9_archivo] ? h('a', { class: 'pill terminado', href: urls[c.w9_archivo], target: '_blank', rel: 'noopener noreferrer' }, 'W-9 ✓') : h('span', { class: 'pill terminado' }, 'W-9 ✓')) : h('span', { class: 'pill urgente' }, 'Falta W-9'),
            c.activo ? null : h('span', { class: 'pill nuevo' }, 'Ya no trabaja conmigo'))),
        h('div', { class: 'row between small', style: 'flex-wrap:wrap;gap:8px' },
          h('span', {}, `Pagado en ${anio}: `, h('strong', { class: 'num' }, dinero2(pagado)), pagado >= minimo ? h('span', { class: 'pill en_proceso', style: 'margin-left:8px' }, 'Necesita 1099') : null),
          cur.length ? h('span', { class: 'muted' }, 'Trabajando en: ', cur.map((t, i) => [i ? ', ' : '', h('a', { href: `#flip/${t.flip_id}/obra` }, (flips.find((x) => x.id === t.flip_id)?.direccion || 'casa') + ' (' + t.categoria + ')')])) : null),
        c.notas ? h('div', { class: 'small' }, c.notas) : null,
        h('div', {}, h('button', { class: 'link small', type: 'button', onclick: () => rc(caja, form(c, ver)) }, 'Cambiar datos')));
      ver(); return caja;
    };
    const anios = h('select', { 'aria-label': 'Año', style: 'width:auto', onchange: (e) => { location.hash = '#contratistas/' + e.target.value; } },
      [0, 1, 2].map((k) => new Date().getFullYear() - k).map((y) => h('option', { value: String(y), selected: y === anio }, String(y))));
    const csv = () => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const filas = [['Nombre', 'Empresa', 'Correo', 'Teléfono', 'Licencia ROC', 'W-9', `Pagado en ${anio}`, `Necesita 1099 (≥ $${minimo.toLocaleString('en-US')})`],
        ...cs.map((c) => [c.nombre, c.empresa, c.email, c.telefono, c.licencia, c.w9 ? 'Sí' : 'No', pagadoA(c.id).toFixed(2), pagadoA(c.id) >= minimo ? 'Sí' : 'No'])];
      const a = h('a', { href: URL.createObjectURL(new Blob(['\uFEFF' + filas.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: `contratistas-1099-${anio}.csv` });
      document.body.append(a); a.click(); a.remove();
    };
    const sin9 = cs.filter((c) => c.activo && !c.w9 && pagadoA(c.id) > 0);
    pinta(pagina('contratistas',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, 'Contratistas'),
        h('div', { class: 'row', style: 'gap:8px' }, anios, h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: csv }, 'Descargar para 1099 (CSV)'))),
      h('p', { class: 'muted', style: 'margin:0' }, `Lo pagado sale de los pagos (draws) que anotas en cada casa. Desde 2026 el 1099-NEC se manda a quien le pagaste $2,000 o más en el año (antes eran $600); confírmalo con tu contador.`),
      sin9.length ? aviso(`Les has pagado y no tienes su W-9: ${sin9.map((c) => c.nombre).join(', ')}. Pídeselo antes del siguiente pago.`, true) : null,
      cs.length ? cs.map(tarjeta) : h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay contratistas.'),
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Nuevo contratista'), form(null))));
  }

  // =====================================================================
  // Tu lista de precios
  // =====================================================================
  async function pPrecios(vigente) {
    pinta(pagina('precios', h('p', { class: 'cargando' }, 'Cargando…')));
    const precios = await opcional(sb.from('flip_precios').select('*').order('orden').order('nombre'));
    if (!vigente()) return;
    if (st.faltaSql2) { pinta(pagina('precios', h('h1', {}, 'Precios'), aviso('Falta un paso: corre el archivo supabase/flips2.sql en Supabase (ver GUIA.md).', true))); return; }
    const usados = new Set(RENGLONES.map((r) => (typeof r.p === 'string' ? r.p : null)).filter(Boolean).concat(Object.keys(TECHOS).map((k) => 'techo_' + k)));
    const I = {};
    const msg = h('div');
    const filas = precios.map((x) => {
      I[x.clave] = { nombre: h('input', { type: 'text', maxlength: '120', value: x.nombre, 'aria-label': 'Nombre' }), unidad: h('input', { type: 'text', maxlength: '30', value: x.unidad, 'aria-label': 'Unidad', style: 'max-width:150px' }),
        precio: h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(+x.precio), 'aria-label': 'Precio', style: 'max-width:120px' }),
        nota: h('input', { type: 'text', maxlength: '300', value: x.nota || '', 'aria-label': 'Nota' }) };
      return { x, tr: h('tr', {}, h('td', {}, I[x.clave].nombre, x.ejemplo ? h('span', { class: 'pill nuevo', style: 'font-size:11px;margin-top:4px' }, 'precio de ejemplo') : null),
        h('td', {}, I[x.clave].unidad), h('td', { class: 'num' }, I[x.clave].precio), h('td', {}, I[x.clave].nota),
        h('td', {}, usados.has(x.clave) ? null : h('button', { class: 'link small', type: 'button', onclick: async (e) => {
          if (!confirm(`¿Borrar "${x.nombre}" de tu lista?`)) return; e.target.disabled = true;
          try { await q(sb.from('flip_precios').delete().eq('clave', x.clave)); render(); } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
        } }, 'Borrar'))) };
    });
    const bG = h('button', { class: 'btn', type: 'button', style: 'width:auto', onclick: async () => {
      msg.replaceChildren(); bG.disabled = true;
      try {
        const cambios = precios.filter((x) => { const i = I[x.clave]; return i.nombre.value.trim() !== x.nombre || i.unidad.value.trim() !== x.unidad || +i.precio.value !== +x.precio || i.nota.value.trim() !== (x.nota || ''); });
        for (const x of cambios) { const i = I[x.clave]; if (!i.nombre.value.trim() || !i.unidad.value.trim()) throw new Error('Cada precio necesita nombre y unidad.');
          await q(sb.from('flip_precios').update({ nombre: i.nombre.value.trim(), unidad: i.unidad.value.trim(), precio: Math.round((+i.precio.value || 0) * 100) / 100, nota: i.nota.value.trim(), ...(+i.precio.value !== +x.precio ? { ejemplo: false } : {}) }).eq('clave', x.clave)); }
        msg.append(aviso(cambios.length ? `Listo: se guardaron ${cambios.length} ${cambios.length === 1 ? 'precio' : 'precios'}.` : 'No había cambios.'));
        setTimeout(render, 900);
      } catch (err) { console.error(err); bG.disabled = false; msg.append(aviso(err.message && /nombre y unidad/.test(err.message) ? err.message : 'No se pudo guardar.', true), detalle(err)); }
    } }, 'Guardar precios');
    // Nuevo precio
    const nv = { categoria: h('select', {}, Object.entries(CAT_PRECIO).map(([k, t]) => h('option', { value: k }, t))), nombre: h('input', { type: 'text', maxlength: '120', required: true, placeholder: 'Ej.: Alberca: replaster' }),
      unidad: h('input', { type: 'text', maxlength: '30', required: true, placeholder: 'Ej.: pie², pieza, global' }), precio: h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', required: true }) };
    const bN = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar a mi lista');
    const cats = [...new Set(precios.map((x) => x.categoria))];
    const ejemplos = precios.filter((x) => x.ejemplo).length;
    pinta(pagina('precios',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, 'Tu lista de precios'), bG),
      h('p', { class: 'muted', style: 'margin:0' }, 'El estimador de remodelación usa estos precios (material y mano de obra, instalado). Cámbialos cuando suban.'),
      ejemplos ? h('div', { class: 'aviso', style: 'background:var(--warn-bg);color:var(--warn-ink)' }, `${ejemplos} ${ejemplos === 1 ? 'precio es' : 'precios son'} de ejemplo. Escribe los tuyos; al cambiar un precio deja de ser de ejemplo.`) : null,
      msg,
      cats.map((c) => h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:14px 16px 0' }, CAT_PRECIO[c] || c),
        h('div', { class: 'tabla-wrap' }, h('table', { class: 'precios-tabla' }, h('thead', {}, h('tr', {}, ['Material o trabajo', 'Unidad', 'Precio ($)', 'Nota', ''].map((x, i) => h('th', { class: i === 2 ? 'num' : null }, x)))),
          h('tbody', {}, filas.filter((r) => r.x.categoria === c).map((r) => r.tr)))))),
      h('div', {}, bG),
      h('form', { class: 'card stack', onsubmit: async (e) => {
        e.preventDefault(); bN.disabled = true;
        const base = nv.nombre.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'item';
        try { await q(sb.from('flip_precios').insert({ clave: `${base}_${Math.random().toString(36).slice(2, 6)}`, categoria: nv.categoria.value, nombre: nv.nombre.value.trim(), unidad: nv.unidad.value.trim(),
          precio: Math.round((+nv.precio.value || 0) * 100) / 100, ejemplo: false, orden: 500 })); render(); }
        catch (err) { console.error(err); bN.disabled = false; alert('No se pudo agregar.'); }
      } }, h('h2', { style: 'margin:0' }, 'Agregar algo a tu lista'),
        h('p', { class: 'muted small', style: 'margin:0' }, 'Lo que agregues sale en el estimador de cada casa, para que pongas la cantidad.'),
        h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Categoría', nv.categoria), h('label', { class: 'campo' }, 'Nombre', nv.nombre), h('label', { class: 'campo' }, 'Unidad', nv.unidad), h('label', { class: 'campo' }, 'Precio ($)', nv.precio)),
        h('div', {}, bN))));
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
