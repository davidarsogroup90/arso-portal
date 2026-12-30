// Arso Group · Flips (sistema interno: comprar, remodelar y vender casas)
// Solo para administradores. Usa la misma cuenta de Supabase y la misma contraseña que el portal.
(() => {
  'use strict';

  const C = window.ARSO_CONFIG || {};
  const app = document.getElementById('app');
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
  const st = { session: null, admin: false, renderId: 0, gruposAbiertos: new Set() };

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
        h('nav', { class: 'tabs', 'aria-label': 'Secciones' }, tab('#', 'Tablero', 'tablero'), tab('#propiedades', 'Propiedades', 'propiedades'), tab('#nuevo', '+ Nuevo trato', 'nuevo'), tab('#gasto', '+ Gasto', 'gasto'), tab('#costos', 'Mis costos', 'costos'), tab('#resultados', 'Resultados', 'resultados'))),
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
      if (r === 'propiedades' || r.startsWith('propiedades/')) return await pPropiedades(r.slice(12), vigente);
      if (r === 'costos') return await pCostos(vigente);
      if (r === 'gasto') return await pGasto(vigente);
      if (r === 'importar') return await pImportar(vigente);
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
        k === 'rehab_estimado' && partidas.length ? h('span', { class: 'muted small', style: 'font-weight:400' }, 'Es la suma del presupuesto que ya tenías por categoría.') : ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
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
    const msg = h('div'), boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar trato');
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
          location.hash = '#flip/' + fila.id;
        } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
      } },
        h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa'),
          h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Dirección', direccion), h('label', { class: 'campo' }, 'Ciudad', ciudad),
            h('label', { class: 'campo' }, 'De dónde salió', fuente), h('label', { class: 'campo' }, 'Etapa', etapaSel)),
          h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Pies cuadrados', casa.ft2), h('label', { class: 'campo' }, 'Recámaras', casa.recamaras),
            h('label', { class: 'campo' }, 'Baños', casa.banos, h('span', { class: 'muted small', style: 'font-weight:400' }, '1.5 = uno completo y medio baño')), h('label', { class: 'campo' }, 'Año de construcción', casa.anio)),
          h('p', { class: 'muted small', style: 'margin:0' }, 'Los pies² sirven para comparar con los comps y sacar el ARV.')),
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
    pinta(pagina('propiedades', h('p', { class: 'cargando' }, 'Cargando…')));
    const n0 = Number(id);
    const [f, gastos, partidas, archivos] = Number.isInteger(n0) ? await Promise.all([
      q(sb.from('flips').select('*').eq('id', n0).maybeSingle()),
      q(sb.from('flip_gastos').select('*').eq('flip_id', n0).order('fecha', { ascending: false })),
      q(sb.from('flip_partidas').select('*').eq('flip_id', n0).order('id')),
      q(sb.from('flip_archivos').select('*').eq('flip_id', n0).order('creado'))]) : [null, [], [], []];
    if (!vigente()) return;
    if (!f) { pinta(pagina('propiedades', h('a', { href: '#propiedades' }, '‹ Propiedades'), aviso('No se encontró esa casa.', true))); return; }
    const [trabajos, draws, comps, pendientes, socios, contratistas] = await Promise.all([
      opcional(sb.from('flip_trabajos').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('flip_draws').select('*').eq('flip_id', n0).order('fecha')),
      opcional(sb.from('flip_comps').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('flip_pendientes').select('*').eq('flip_id', n0).order('orden').order('id')),
      opcional(sb.from('flip_socios').select('*').eq('flip_id', n0).order('id')),
      opcional(sb.from('contratistas').select('*').order('nombre'))]);
    const CR = await leerCostos(f.id).catch((e) => { console.error(e); return null; });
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

    // Con presupuesto por categoría, el estimado no se puede escribir: este botón lo deja en un solo número.
    const bUnSolo = partidas.length ? h('button', { class: 'btn chico claro', type: 'button', onclick: async () => {
      const tot = partidas.reduce((a, p) => a + +p.estimado, 0);
      if (!confirm(`La remodelación estimada quedará en ${dinero(tot)} como un solo número que puedes cambiar, y se borra el desglose del presupuesto por categoría. Tus gastos no cambian. ¿Seguir?`)) return;
      bUnSolo.disabled = true;
      try { await q(sb.from('flips').update({ rehab_estimado: tot }).eq('id', f.id)); await q(sb.from('flip_partidas').delete().eq('flip_id', f.id)); render(); }
      catch (err) { console.error(err); bUnSolo.disabled = false; msg.replaceChildren(aviso('No se pudo cambiar.', true), detalle(err)); window.scrollTo(0, 0); }
    } }, 'Cambiar remodelación estimada') : null;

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
      ft2: h('input', { type: 'number', min: '100', max: '30000', step: '1', inputmode: 'numeric', value: f.ft2 ?? '' }),
      recamaras: h('input', { type: 'number', min: '0', max: '20', step: '1', inputmode: 'numeric', value: f.recamaras ?? '' }),
      banos: h('input', { type: 'number', min: '0', max: '20', step: '0.5', inputmode: 'decimal', value: f.banos ?? '' }),
      anio: h('input', { type: 'number', min: '1850', max: '2100', step: '1', inputmode: 'numeric', value: f.anio ?? '' }),
    };
    const bCV = h('button', { class: 'btn chico', type: 'button', onclick: async () => {
      if (!cv.direccion.value.trim()) { msg.replaceChildren(aviso('Escribe la dirección.', true)); return; }
      if (cv.fecha_venta.value && cv.fecha_compra.value && cv.fecha_venta.value < cv.fecha_compra.value) { msg.replaceChildren(aviso('La fecha de venta no puede ser antes de la compra.', true)); window.scrollTo(0, 0); return; }
      const cambios = { direccion: cv.direccion.value.trim(), ciudad: cv.ciudad.value.trim(), fuente: cv.fuente.value.trim(), prestamista: cv.prestamista.value.trim(),
        precio_compra: num(cv.precio_compra.value), fecha_compra: cv.fecha_compra.value || null, precio_lista_venta: num(cv.precio_lista_venta.value),
        precio_venta: num(cv.precio_venta.value), fecha_venta: cv.fecha_venta.value || null };
      if ('prestamo_vence' in f) cambios.prestamo_vence = cv.prestamo_vence.value || null;
      if ('ft2' in f) for (const k of ['ft2', 'recamaras', 'banos', 'anio']) cambios[k] = cv[k].value === '' ? null : +cv[k].value;
      if (cambios.precio_venta && cambios.fecha_venta && f.etapa !== 'vendida' && confirm('¿Marcar la casa como Vendida?')) cambios.etapa = 'vendida';
      await guardarFlip(cambios, bCV);
    } }, 'Guardar');
    const lbl = (t, i) => h('label', { class: 'campo' }, t, i);
    const secCV = h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'La casa, la compra y la venta'),
      h('div', { class: 'grid2' }, lbl('Dirección', cv.direccion), lbl('Ciudad', cv.ciudad), lbl('De dónde salió', cv.fuente), lbl('Prestamista', cv.prestamista)),
      'ft2' in f ? h('div', { class: 'grid2' }, lbl('Pies cuadrados', cv.ft2), lbl('Recámaras', cv.recamaras), lbl('Baños', cv.banos), lbl('Año de construcción', cv.anio)) : null,
      h('div', { class: 'grid2' }, lbl('Precio de compra ($)', cv.precio_compra), lbl('Fecha de compra', cv.fecha_compra),
        'prestamo_vence' in f ? h('label', { class: 'campo' }, 'El préstamo vence', cv.prestamo_vence, h('span', { class: 'muted small', style: 'font-weight:400' }, 'Te avisamos 30 y 7 días antes.')) : null),
      h('div', { class: 'grid2' }, lbl('Precio de lista para vender ($)', cv.precio_lista_venta), lbl('Precio de venta ($)', cv.precio_venta), lbl('Fecha de venta', cv.fecha_venta)),
      h('div', {}, bCV));

    // Gastos
    const g = {
      grupo: h('select', {}, h('option', { value: '' }, 'Automático'), GRUPOS_GASTO.filter((x) => x[0] !== 'otros').map(([k, t]) => h('option', { value: k }, t))),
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
        const arch = g.recibo.files[0] || reciboLeido, recibo = arch ? await subir(f.id, arch, 'recibos') : null;
        await q(sb.from('flip_gastos').insert({ flip_id: f.id, fecha: g.fecha.value || hoyISO(), tipo: g.tipo.value, categoria: g.categoria.value,
          ...ponerEnGrupo({ descripcion: g.descripcion.value.trim(), proveedor: g.proveedor.value.trim() }, g.grupo.value), monto, recibo }));
        render();
      } catch (err) { console.error(err); bG.disabled = false; msgG.append(aviso(err.message && /25 MB/.test(err.message) ? err.message : 'No se pudo anotar el gasto.', true), detalle(err)); }
    } },
      h('div', { class: 'grid2' }, lbl('Grupo', g.grupo), lbl('Fecha', g.fecha), lbl('Tipo', g.tipo), lbl('Categoría', g.categoria), lbl('Monto ($)', g.monto)),
      h('div', { class: 'grid2' }, lbl('Descripción', g.descripcion), lbl('Proveedor o tienda', g.proveedor), lbl('Recibo (foto o PDF, opcional)', g.recibo)),
      h('div', {}, bG), msgG);
    const llenarVoz = (t) => {
      const r = entenderNota(t, []);
      g.tipo.value = r.cat ? r.cat[1] : 'remodelacion'; pintarCats(); g.categoria.value = r.cat ? r.cat[2] : 'Otro';
      g.grupo.value = r.grupo || (r.tienda ? GRUPOS_GASTO.find((x) => x[1] === r.tienda)?.[0] || '' : '');
      g.monto.value = r.monto ? String(r.monto) : ''; g.fecha.value = r.fecha;
      g.proveedor.value = r.tienda || r.persona; g.descripcion.value = t.slice(0, 300);
      const que = [g.grupo.value ? 'grupo ' + g.grupo.selectedOptions[0].textContent : r.tienda, 'categoría ' + g.categoria.value, fechaDia(r.fecha)].filter(Boolean).join(', ');
      formG.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return r.varios ? avisoVarios() : !r.monto ? aviso(`Llené lo que entendí (${que}). Falta el monto: escríbelo abajo.`, true)
        : h('div', { class: 'aviso' }, `Entendí ${dinero2(r.monto)}, ${que}. Revisa abajo y toca "Anotar gasto".`);
    };
    // Foto o PDF: se lee, llena el gasto y queda como recibo.
    let reciboLeido = null, turno = 0;
    const inFoto = h('input', { type: 'file', accept: 'image/*,application/pdf', hidden: true, 'aria-label': 'Foto o PDF del recibo' });
    const msgF = h('div', { class: 'small', 'aria-live': 'polite' }), bFoto = h('button', { class: 'btn mic', type: 'button', onclick: () => inFoto.click() }, '📷  Foto o PDF del recibo');
    inFoto.addEventListener('change', async () => {
      const a = inFoto.files[0]; inFoto.value = ''; if (!a) return;
      if (a.size > 25 * 1024 * 1024) { rc(msgF, aviso('El archivo pesa más de 25 MB.', true)); return; }
      if (!/^image\//.test(a.type) && !/\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(a.name)) { rc(msgF, aviso('Solo puedo leer fotos y PDF.', true)); return; }
      const mio = ++turno, estado = h('span', {}, 'Leyendo el recibo… la primera vez tarda un poco más.');
      reciboLeido = a; g.recibo.value = ''; bFoto.disabled = bG.disabled = true; rc(msgF, h('div', { class: 'aviso' }, estado));
      const pie = h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap;margin-top:8px' }, h('span', { class: 'muted', style: 'overflow-wrap:anywhere' }, `📎 ${a.name} se guardará como recibo.`),
        h('button', { class: 'link small', type: 'button', onclick: () => { reciboLeido = null; pie.remove(); } }, 'Quitar'));
      let r = null;
      try { r = entenderRecibo(await leerArchivo(a, (p) => { estado.textContent = `Leyendo el recibo… ${p}%`; })); } catch (err) { console.error(err); }
      if (mio !== turno) return;
      bFoto.disabled = bG.disabled = false;
      g.monto.value = r?.monto ? r.monto.toFixed(2) : ''; g.fecha.value = r?.fecha || hoyISO(); g.proveedor.value = r?.tienda || '';
      g.tipo.value = r?.cat ? r.cat[0] : 'remodelacion'; pintarCats(); g.categoria.value = r?.cat ? r.cat[1] : 'Otro';
      g.grupo.value = r?.grupo || (r?.tienda && GRUPOS_GASTO.find((x) => x[1] === r.tienda)?.[0]) || '';
      g.descripcion.value = r?.tienda ? `Compra en ${r.tienda}${r.cat ? ': ' + r.cat[1] : ''}` : '';
      if (!r || (!r.monto && !r.devolucion && !r.tienda && !r.fecha)) { rc(msgF, aviso('No pude leer este recibo. Toma la foto de cerca, derecha y con buena luz, o llena los datos abajo.', true), pie); return; }
      const revisar = [r.dudoso && r.monto ? 'el monto (vi más de un total)' : null, !r.fecha ? 'la fecha (no la encontré y puse hoy)' : null, !r.tienda ? 'de quién es' : null, !r.cat ? 'la categoría' : null].filter(Boolean);
      const igual = r.monto && gastos.find((x) => Math.abs(+x.monto - r.monto) < 0.005 && ((r.tienda && grupoGasto(x) === grupoGasto({ proveedor: r.tienda })) || x.fecha === g.fecha.value));
      rc(msgF, r.devolucion ? aviso('Parece una devolución. No llené el monto para no sumarla como gasto.', true)
        : !r.monto ? aviso('No encontré el total. Escribe el monto abajo.', true)
          : h('div', { class: 'aviso' }, `Leí ${dinero2(r.monto)}${r.tienda ? ' en ' + r.tienda : ''}, ${fechaDia(g.fecha.value)}, categoría ${g.categoria.value}. Compáralo con el recibo y toca "Anotar gasto".`),
        igual ? aviso(`Ojo: ya hay un gasto de ${dinero2(igual.monto)} del ${fechaDia(igual.fecha)} en esta casa. Puede ser el mismo.`, true) : null,
        revisar.length ? h('p', { class: 'muted', style: 'margin:8px 0 0' }, `Revisa ${revisar.join(', ')}.`) : null, pie);
      formG.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    g.recibo.addEventListener('change', () => { if (g.recibo.files[0] && reciboLeido) { reciboLeido = null; msgF.querySelector('.row')?.remove(); } });
    const fotoG = h('div', { class: 'voz-casa' }, h('div', { style: 'font-weight:600' }, 'Mándalo con una foto'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Toma o sube la foto del recibo, o un PDF. Yo leo el total, la fecha y la tienda, y tú solo revisas.'), bFoto, inFoto, msgF);
    const vozG = h('div', { class: 'voz-casa' }, h('div', { style: 'font-weight:600' }, 'Dilo con tu voz'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Di cuánto fue, dónde y en qué. Yo lleno el gasto y tú solo revisas.'),
      notaDeVoz('Ayer gasté 245 dólares en Home Depot en pintura', llenarVoz));
    const totTipo = Object.entries(TIPOS).map(([k, t]) => h('div', { class: 'row between small' }, h('span', { class: 'muted' }, t), h('strong', { class: 'num' }, dinero2(N.real.porTipo[k]))));
    const tablaGastos = (xs) => h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto', ''].map((x, i) => h('th', { class: i === 4 ? 'num' : null }, x)))),
      h('tbody', {}, xs.map((x) => h('tr', {}, h('td', { style: 'white-space:nowrap' }, fechaDia(x.fecha)), h('td', {}, TIPOS[x.tipo]), h('td', {}, x.categoria),
        h('td', {}, [x.descripcion, x.proveedor].filter(Boolean).join(' · ') || '—', x.recibo && urls[x.recibo] ? [' · ', h('a', { href: urls[x.recibo], target: '_blank', rel: 'noopener noreferrer' }, 'recibo')] : null),
        h('td', { class: 'num' }, dinero2(x.monto)),
        h('td', {}, h('button', { class: 'link small', type: 'button', 'aria-label': 'Borrar gasto', onclick: async (e) => {
          if (!confirm(`¿Borrar el gasto de ${dinero2(x.monto)}?`)) return; e.target.disabled = true;
          try { await q(sb.from('flip_gastos').delete().eq('id', x.id)); if (x.recibo) await sb.storage.from('flips').remove([x.recibo]); render(); }
          catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
        } }, 'Borrar')))))));
    // Cada grupo se abre y se cierra; se recuerda cuáles están abiertos al volver a dibujar la página.
    const grupoNodo = ([k, nombre]) => {
      const xs = gastos.filter((x) => grupoGasto(x) === k), clave = f.id + '|' + k;
      const cabeza = [h('span', { class: 'grupo-nombre' }, nombre), h('span', { class: 'muted small' }, xs.length ? `${xs.length} ${xs.length === 1 ? 'gasto' : 'gastos'}` : 'Sin gastos'),
        h('strong', { class: 'num' }, dinero2(xs.reduce((a, x) => a + +x.monto, 0)))];
      if (!xs.length) return h('div', { class: 'grupo-gasto vacio' }, h('div', { class: 'grupo-cabeza' }, cabeza));
      const d = h('details', { class: 'grupo-gasto', open: st.gruposAbiertos.has(clave) ? true : null }, h('summary', { class: 'grupo-cabeza' }, cabeza), tablaGastos(xs));
      d.addEventListener('toggle', () => { if (d.open) st.gruposAbiertos.add(clave); else st.gruposAbiertos.delete(clave); });
      return d;
    };
    const secGastos = h('section', { class: 'card stack' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Gastos'), h('span', { class: 'pill nuevo' }, `Total ${dinero2(N.real.gastado)}`)),
      h('details', { open: !gastos.length ? true : null }, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, '+ Anotar un gasto'), h('div', { class: 'formas-gasto' }, vozG, fotoG), formG),
      gastos.length ? h('div', { class: 'grid2', style: 'gap:6px 24px' }, totTipo) : null,
      gastos.length ? h('div', { class: 'grupos-gasto' }, GRUPOS_GASTO.map(grupoNodo))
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

    const ctx = { f, gastos, partidas, trabajos, draws, comps, pendientes, socios, contratistas, urls, N, msg, guardarFlip, vigente };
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
      ['resumen', 'Resumen'],
      ['gastos', `Gastos${gastos.length ? ` (${gastos.length})` : ''}`], ['comps', `Comps${comps.length ? ` (${comps.length})` : ''}`],
      ['fotos', `Fotos y documentos${archivos.length ? ` (${archivos.length})` : ''}`]];
    if (!PESTANAS.some((x) => x[0] === pes)) pes = 'resumen';
    const nav = h('nav', { class: 'flip-tabs no-print', 'aria-label': 'Partes de la casa' }, PESTANAS.map(([k, t]) => h('a', { href: `#flip/${f.id}/${k}`, 'aria-current': pes === k ? 'page' : null }, t)));
    const faltaSql = st.faltaSql2 ? aviso('Para usar comps, corre el archivo supabase/flips2.sql en Supabase (ver GUIA.md).', true) : null;
    const contenido = {
      resumen: () => [resumen, secRes, secRenta(ctx), secCostosReales(ctx, CR),
        h('section', { class: 'card stack' }, h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, 'Análisis del trato'),
          h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, bUnSolo, bAnalisis)), calc.nodo),
        secCV, h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Notas'), notas, h('div', {}, bNotas)), h('div', { class: 'no-print' }, borrarCasa)],
      gastos: () => [secGastos, gastosPorCategoria(f, gastos, partidas)],
      comps: () => [secComps(ctx)],
      fotos: () => [secArch],
    }[pes]();
    pinta(pagina('propiedades',
      h('a', { href: '#propiedades', class: 'no-print' }, '‹ Propiedades'),
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px;align-items:flex-start' },
        h('div', { style: 'min-width:0' }, h('h1', { style: 'overflow-wrap:anywhere' }, f.direccion),
          h('div', { class: 'muted' }, [f.ciudad, f.ft2 ? `${Number(f.ft2).toLocaleString('en-US')} pie²` : null, f.recamaras != null ? `${f.recamaras} rec.` : null, f.banos != null ? `${+f.banos} baños` : null,
            f.anio ? `año ${f.anio}` : null, f.fuente && 'vía ' + f.fuente].filter(Boolean).join(' · '))),
        h('label', { class: 'row no-print', style: 'gap:8px;font-weight:600' }, 'Etapa', etapaSel)),
      nav, faltaSql, msg, ...contenido));
    const act = nav.querySelector('[aria-current]'); if (act) nav.scrollLeft = Math.max(0, act.offsetLeft - nav.offsetLeft - 24);
  }

  const rc = (el, ...k) => el.replaceChildren(...k.flat(Infinity).filter((x) => x != null && x !== false));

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
            h('div', { class: 'tile-sub small' }, f.ft2 ? `${dinero2(mediana || 0)} × ${Number(f.ft2).toLocaleString('en-US')} pie²` : 'Escribe los pies² en Resumen'))),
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
          cur.length ? h('span', { class: 'muted' }, 'Trabajando en: ', cur.map((t, i) => [i ? ', ' : '', h('a', { href: `#flip/${t.flip_id}/gastos` }, (flips.find((x) => x.id === t.flip_id)?.direccion || 'casa') + ' (' + t.categoria + ')')])) : null),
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
  // Gasto rápido: flips y rentas en una sola lista, con nota de voz y factura
  // =====================================================================
  const CAT_RENTA = {
    reparaciones: 'Reparaciones y mantenimiento', servicios: 'Servicios (agua, luz, gas)', impuestos: 'Impuestos de propiedad',
    seguro: 'Seguro', hipoteca: 'Hipoteca / intereses', hoa: 'HOA', jardineria: 'Jardinería', limpieza: 'Limpieza', plagas: 'Control de plagas',
    administracion: 'Administración', legal: 'Legal y contabilidad', publicidad: 'Publicidad', electrodomesticos: 'Electrodomésticos y muebles', otro: 'Otro',
  };
  const TIENDAS = [[/windows?\s*depot/, 'Window Depot'], [/home\s*depot|homedepot|depot/, 'Home Depot'], [/lowe'?s|lowes|\blows\b|\blowe\b/, "Lowe's"], [/ferguson/, 'Ferguson'], [/floor\s*(and|&|y)\s*decor/, 'Floor & Decor'],
    [/sherwin/, 'Sherwin-Williams'], [/harbor\s*freight/, 'Harbor Freight'], [/amazon/, 'Amazon'], [/walmart/, 'Walmart'], [/costco/, 'Costco'], [/\bace\b/, 'Ace Hardware'], [/menards/, 'Menards']];
  // Palabras que dicen qué categoría es. [regex, tipo de flip, categoría de flip, categoría de renta]
  const PALABRAS = [
    [/interes/, 'mantener', 'Intereses del préstamo', 'hipoteca'], [/seguro|insurance/, 'mantener', 'Seguro', 'seguro'],
    [/\bhoa\b/, 'mantener', 'HOA', 'hoa'], [/impuesto|tax/, 'mantener', 'Impuesto de la propiedad', 'impuestos'],
    [/recibo de (agua|luz|gas)|pago de (agua|luz|gas)|\b(srp|aps|tep|southwest gas)\b/, 'mantener', 'Servicios (agua, luz, gas)', 'servicios'],
    [/comision|agente|realtor/, 'venta', 'Comisión de agentes', 'administracion'], [/staging|fotos? profesional/, 'venta', 'Staging y fotos', 'publicidad'],
    [/inspeccion/, 'compra', 'Inspección', 'otro'], [/avaluo|appraisal/, 'compra', 'Avalúo', 'otro'], [/titulo|escrow/, 'compra', 'Título y escrow', 'legal'],
    [/pintura|pintar|paint|primer|behr|valspar|eggshell|satin|semi.?gloss|roller|rodillo|brocha|brush|caulk|masking|spackle/, 'remodelacion', 'Pintura', 'reparaciones'], [/piso|lvp|laminado|alfombra|carpet|floor|vinyl plank|underlayment|baseboard|zoclo/, 'remodelacion', 'Pisos', 'reparaciones'],
    [/techo|roof|shingle|teja/, 'remodelacion', 'Techo', 'reparaciones'], [/aire|a\/c|\bac\b|hvac|mini ?split|evaporativo|cooler|ducto/, 'remodelacion', 'Aire acondicionado (HVAC)', 'reparaciones'],
    [/gabinete|cubierta|countertop|cocina|fregadero|backsplash|cabinet|kitchen sink/, 'remodelacion', 'Cocina', 'reparaciones'],
    [/bano|vanity|taza|toilet|regadera|tina|bathtub|shower|azulejo|tile|grout|thinset/, 'remodelacion', 'Baños', 'reparaciones'],
    [/plomer|tubo|tuberia|llave de agua|calentador|water heater|pex|drenaje|faucet|valve|pipe|fitting|p.?trap|supply line|moen|delta|pfister/, 'remodelacion', 'Plomería', 'reparaciones'],
    [/electric|cable|contacto|outlet|apagador|breaker|panel|lampara|foco|switch|gfci|romex|wire|light fixture|bulb|led|ceiling fan/, 'remodelacion', 'Electricidad', 'reparaciones'],
    [/ventana|window|puerta|door|chapa|cerradura|deadbolt|lockset|hinge|kwikset|schlage/, 'remodelacion', 'Ventanas y puertas', 'reparaciones'],
    [/jardin|grava|plantas|pasto|arbol|riego|landscap/, 'remodelacion', 'Jardín y exterior', 'jardineria'], [/alberca|pool/, 'remodelacion', 'Alberca', 'reparaciones'],
    [/permiso|permit/, 'remodelacion', 'Permisos', 'legal'], [/limpieza|limpiar|cleaning/, 'remodelacion', 'Limpieza', 'limpieza'],
    [/basura|dumpster|contenedor|demolicion/, 'remodelacion', 'Demolición y basura', 'reparaciones'],
    [/refri|estufa|lavadora|secadora|lavaplatos|microondas|electrodomestico/, 'remodelacion', 'Cocina', 'electrodomesticos'],
    [/fumiga|plaga|pest|termita/, 'remodelacion', 'Otro', 'plagas'],
  ];
  const sinAcentos = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const COMUNES = new Set(['north', 'south', 'east', 'west', 'street', 'drive', 'avenue', 'lane', 'road', 'calle', 'place', 'court', 'circle', 'tucson', 'phoenix', 'mesa', 'tempe', 'chandler', 'gilbert', 'arizona', 'casa', 'unidad']);
  const fichas = (txt) => sinAcentos(txt).split(/[^a-z0-9]+/).filter((w) => (/^\d{2,6}$/.test(w)) || (w.length >= 4 && !COMUNES.has(w)));
  // Busca la casa por número o nombre de la calle que aparezca en el texto.
  function buscarCasa(texto, opciones) {
    const s = ' ' + sinAcentos(texto).replace(/[^a-z0-9]+/g, ' ') + ' ';
    let mejor = null, punt = 0, empate = false;
    for (const o of opciones) {
      const pts = fichas(o.nombre).reduce((a, w) => a + (s.includes(' ' + w + ' ') ? (/^\d/.test(w) ? 2 : 1) : 0), 0);
      if (pts > punt) { mejor = o; punt = pts; empate = false; } else if (pts && pts === punt) empate = true;
    }
    return punt && !empate ? mejor : null;
  }
  function categoriaDe(texto) { const s = sinAcentos(texto); return PALABRAS.find(([re]) => re.test(s)) || null; }
  function tiendaDe(texto) { const s = sinAcentos(texto); const t = TIENDAS.find(([re]) => re.test(s)); return t ? t[1] : ''; }
  const MESES_V = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS_V = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  // Fecha dicha: "ayer", "antier", "el viernes" (el último que pasó) o "el 15 de diciembre". Nunca queda en el futuro.
  function fechaDicha(s) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    const m = s.match(new RegExp(`\\b(\\d{1,2}|primero) de (${MESES_V.join('|')})(?: del? (20\\d\\d))?\\b`)), dia = s.match(new RegExp(`\\b(?:el|este) (?:pasado )?(${DIAS_V.join('|')})\\b`));
    if (m) {
      const n = m[1] === 'primero' ? 1 : +m[1], mes = MESES_V.indexOf(m[2]);
      const x = new Date(m[3] ? +m[3] : d.getFullYear(), mes, n, 12);
      if (!m[3] && x > d) x.setFullYear(x.getFullYear() - 1);
      if (x.getDate() === n && x <= d) d.setTime(x.getTime());
    } else if (/\b(anteayer|antier)\b/.test(s)) d.setDate(d.getDate() - 2);
    else if (/\bayer\b/.test(s)) d.setDate(d.getDate() - 1);
    else if (dia) d.setDate(d.getDate() - (d.getDay() - DIAS_V.indexOf(dia[1]) + 7) % 7);
    return { fecha: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, resto: m ? s.replace(m[0], ' ') : s };
  }
  // Entiende una nota como "gasté 245 con 30 en Home Depot en pintura para la Saguaro, ayer".
  // Si oye varias cantidades y ninguna es el total, no adivina: monto queda vacío y varios = true.
  function entenderNota(texto, opciones) {
    const { fecha, resto } = fechaDicha(sinAcentos(texto).replace(/(\d),(\d{3})/g, '$1$2'));
    const s = resto.replace(/\b(\d{1,3}|un) mil(?: (\d{1,3}))?\b/g, (_, a, b) => String((a === 'un' ? 1 : +a) * 1000 + +(b || 0)))
      .replace(/(\d+)\s*(?:dolares|dls|dlls|usd|bucks)?\s*con\s*(\d{1,2})\b(?:\s*centavos)?/g, (_, a, b) => `${a}.${b.padStart(2, '0')} dolares`);
    const N = '(\\d+(?:\\.\\d{1,2})?)\\b', todos = (re) => [...new Set([...s.matchAll(re)].map((x) => +(x[1] || x[2])))].filter((x) => x > 0);
    const casa = buscarCasa(texto, opciones);
    const total = s.match(new RegExp(`\\btotal(?: (?:de|fue|fueron|es|son))*\\s*(?:us)?\\$?\\s*${N}`));
    let xs = total ? [+total[1]] : todos(new RegExp(`\\$\\s*${N}|${N}\\s*(?:dolares|dls|dlls|usd|bucks)`, 'g'));
    if (!xs.length) xs = todos(new RegExp(`\\b(?:gast[eo]|gastamos|pag[ueo]+|pagamos|cost[oa]|costaron|fueron|por)\\s+${N}`, 'g'));
    if (!xs.length) xs = [...s.matchAll(/\b\d+(?:\.\d{1,2})?\b/g)].map((x) => x[0]).filter((x) => !(casa && fichas(casa.nombre).includes(x))).map(Number);
    const monto = xs.length === 1 && xs[0] > 0 ? xs[0] : null;
    const grupo = /\b(nomina|payroll|sueldos?|salarios?|la raya)\b/.test(s) ? 'nomina' : /\b(contratos?|contratistas?)\b/.test(s) ? 'contratos' : '';
    const persona = grupo ? (texto.match(/(?:^|\s)(?:a|al|de|con)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)(?=[\s,.]|$)/) || [])[1] || '' : '';
    return { monto, varios: xs.length > 1, tienda: tiendaDe(texto), casa, cat: grupo === 'nomina' ? ['', 'remodelacion', 'Otro', 'reparaciones'] : categoriaDe(texto), fecha, grupo, persona };
  }
  // Micrófono y nota: escucha, escribe lo que oyó y llama a llenar(texto), que devuelve el aviso para mostrar.
  function notaDeVoz(ejemplo, llenar) {
    const nota = h('textarea', { maxlength: '1000', rows: '3', 'aria-label': 'Lo que dijiste', placeholder: 'Ej.: ' + ejemplo, style: 'min-height:84px' });
    const msgV = h('div', { class: 'small', 'aria-live': 'polite' });
    const usar = () => { const t = nota.value.trim(); rc(msgV, t ? llenar(t) : aviso('Primero di o escribe el gasto.', true)); };
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null;
    const bMic = h('button', { class: 'btn mic', type: 'button', 'aria-label': 'Hablar' }, '🎤  Toca y di el gasto');
    if (SR) bMic.addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'es-MX'; rec.interimResults = true; rec.continuous = false;
      const antes = nota.value.trim();
      rec.onresult = (e) => { nota.value = [antes, [...e.results].map((x) => x[0].transcript).join(' ')].filter(Boolean).join(' '); };
      rec.onerror = (e) => { rc(msgV, aviso(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Tu teléfono no dio permiso para usar el micrófono. Permítelo en la configuración del navegador, o usa el micrófono del teclado.' : 'No se escuchó bien. Inténtalo otra vez.', true)); };
      rec.onend = () => { rec = null; bMic.classList.remove('grabando'); bMic.textContent = '🎤  Toca y di el gasto'; if (nota.value.trim() && nota.value.trim() !== antes) usar(); };
      rec.start(); bMic.classList.add('grabando'); bMic.textContent = '● Escuchando… toca para terminar'; rc(msgV);
    });
    return [SR ? bMic : h('p', { class: 'small', style: 'margin:0' }, 'En este navegador usa el micrófono 🎤 de tu teclado para dictar aquí:'),
      nota, h('div', {}, h('button', { class: 'btn chico claro', type: 'button', onclick: usar }, 'Llenar el gasto con esto')), msgV];
  }
  // ---------- Leer un recibo (foto o PDF) en el navegador ----------
  const LECTURA = new URL('../vendor/lectura/', location.href.split('#')[0]).href;
  let cargaOCR = null;
  const cargarOCR = () => (cargaOCR ||= new Promise((ok, mal) => {
    const e = h('script', { src: LECTURA + 'tesseract.min.js' });
    e.onload = () => ok(window.Tesseract); e.onerror = () => { cargaOCR = null; e.remove(); mal(new Error('No se pudo cargar el lector.')); };
    document.head.append(e);
  }));
  // Pasa la imagen a grises y le quita las sombras para que las letras se lean mejor.
  function limpiarImagen(img, w0, h0) {
    const k = Math.min(2400 / Math.max(w0, h0), Math.max(1, 1100 / w0)), w = Math.round(w0 * k), al = Math.round(h0 * k);
    const nuevo = (a, b) => { const c = document.createElement('canvas'); c.width = Math.max(1, a); c.height = Math.max(1, b); return c; };
    const c = nuevo(w, al), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, al); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, al);
    const chico = nuevo(Math.round(w / 40), Math.round(al / 40)), xc = chico.getContext('2d'); xc.imageSmoothingQuality = 'high'; xc.drawImage(c, 0, 0, chico.width, chico.height);
    const fondo = nuevo(w, al), xf = fondo.getContext('2d', { willReadFrequently: true }); xf.imageSmoothingQuality = 'high'; xf.drawImage(chico, 0, 0, w, al);
    const d = x.getImageData(0, 0, w, al), f = xf.getImageData(0, 0, w, al).data, a = d.data, gris = (q, i) => q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11;
    for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, gris(a, i) / Math.max(30, gris(f, i)) * 235); a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; }
    x.putImageData(d, 0, 0); return c;
  }
  async function leerImagenes(canvases, avance) {
    const T = await cargarOCR();
    const w = await T.createWorker('eng+spa', 1, { workerPath: LECTURA + 'worker.min.js', corePath: LECTURA.replace(/\/$/, ''), langPath: LECTURA.replace(/\/$/, ''), workerBlobURL: false,
      logger: (m) => { if (m.status === 'recognizing text') avance(Math.round(m.progress * 100)); } });
    try {
      await w.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
      const t = []; for (const c of canvases) t.push((await w.recognize(c)).data.text); return t.join('\n');
    } finally { w.terminate(); }
  }
  async function leerArchivo(archivo, avance) {
    if (archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name)) {
      const pdf = await import(LECTURA + 'pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = LECTURA + 'pdf.worker.min.mjs';
      const tarea = pdf.getDocument({ data: await archivo.arrayBuffer(), isEvalSupported: false }), doc = await tarea.promise;
      try {
        const lineas = [];
        for (let n = 1; n <= Math.min(doc.numPages, 8); n++) {
          const filas = [];
          for (const it of (await (await doc.getPage(n)).getTextContent()).items) {
            if (!it.str?.trim()) continue; const y = it.transform[5];
            let f = filas.find((z) => Math.abs(z.y - y) < 3); if (!f) filas.push(f = { y, xs: [] }); f.xs.push([it.transform[4], it.str]);
          }
          lineas.push(...filas.sort((a, b) => b.y - a.y).map((f) => f.xs.sort((a, b) => a[0] - b[0]).map((z) => z[1]).join(' ')));
        }
        if (lineas.join('').length > 40) return lineas.join('\n');
        const cs = []; // PDF escaneado: se lee como foto
        for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
          const pag = await doc.getPage(n), v0 = pag.getViewport({ scale: 1 }), v = pag.getViewport({ scale: 2000 / Math.max(v0.width, v0.height) });
          const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
          await pag.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; cs.push(limpiarImagen(c, c.width, c.height));
        }
        return await leerImagenes(cs, avance);
      } finally { tarea.destroy(); }
    }
    const url = URL.createObjectURL(archivo);
    try { const img = new Image(); img.src = url; await img.decode(); return await leerImagenes([limpiarImagen(img, img.naturalWidth, img.naturalHeight)], avance); }
    finally { URL.revokeObjectURL(url); }
  }
  // Saca monto, fecha, tienda y categoría del texto de un recibo. Lo que no está claro queda vacío.
  function entenderRecibo(texto) {
    const L = texto.split('\n').map((x) => sinAcentos(x).trim()).filter(Boolean);
    const montos = (l) => [...l.matchAll(/(-\s*)?\$?\s*(-\s*)?((?:\d{1,3}(?:[,.]\s?\d{3})+|\d+))\s?[.,]\s?(\d{2})(?![\d%])(\s*-)?/g)].map((m) => (m[1] || m[2] || m[5] ? -1 : 1) * +(m[3].replace(/\D/g, '') + '.' + m[4]));
    const enLinea = (re, no) => L.flatMap((l, i) => { if (!re.test(l) || (no && no.test(l))) return []; const a = montos(l), b = a.length ? a : montos(L[i + 1] || ''); return b.length ? [b.at(-1)] : []; }).filter((v) => v);
    const NO = /sub\s*-?\s*total|sav(ed|ings)|ahorr|discount|descuento|items?\b|articulos|total\s+(sales\s+)?tax|points|before|year to date|ytd/;
    const fuertes = enLinea(/grand\s*total|(amount|balance|total)\s*due|(invoice|order)\s*total|total\s*a\s*pagar|total\s*(amount|paid|usd)|net pay/, NO), simples = enLinea(/(^|[^a-z])t[o0]ta[l1i]\b/, NO);
    const sub = enLinea(/sub\s*-?\s*total/).at(-1), imp = enLinea(/\btax\b|impuesto|\biva\b/, /total\s*(due|a)/).at(-1);
    const cand = [...fuertes, ...simples], cuadra = sub && cand.find((v) => Math.abs(v - sub - (imp || 0)) < 0.015);
    let monto = cuadra || fuertes.at(-1) || simples.at(-1) || null;
    const devolucion = monto != null && monto < 0;
    if (devolucion) monto = null;
    const dudoso = !cuadra && new Set(cand.map(Math.abs)).size > 1;
    // Fecha: primero la que está junto a la palabra fecha o a una hora; nunca la de vencimiento ni una futura.
    const MES = ['jan|ene', 'feb', 'mar', 'apr|abr', 'may', 'jun', 'jul', 'aug|ago', 'sep', 'oct', 'nov', 'dec|dic'], hoy = hoyISO(), fechas = [];
    L.forEach((l) => {
      if (/expir|\bdue\b|venc|vence|valid|return|devol/.test(l) && !/invoice date|order date|fecha de compra/.test(l)) return;
      const pon = (a, m, d) => { a = +a; if (a < 100) a += 2000; const x = new Date(a, m - 1, +d, 12), iso = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (x.getMonth() === m - 1 && x.getDate() === +d && iso <= hoy && a >= +hoy.slice(0, 4) - 5) fechas.push([/date|fecha|\d:\d\d/.test(l) ? 0 : 1, iso]); };
      for (const m of l.matchAll(/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/g)) pon(m[1], +m[2], m[3]);
      for (const m of l.matchAll(/(?<![\d/-])(\d{1,2})[/-](\d{1,2})[/-](20\d\d|\d\d)(?!\d)/g)) pon(m[3], +m[1], m[2]);
      MES.forEach((n, i) => {
        for (const m of l.matchAll(new RegExp(`\\b(?:${n})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)\\b`, 'g'))) pon(m[2], i + 1, m[1]);
        for (const m of l.matchAll(new RegExp(`\\b(\\d{1,2})\\s+(?:de\\s+)?(?:${n})[a-z]*\\.?,?\\s+(?:de\\s+|del\\s+)?(20\\d\\d)\\b`, 'g'))) pon(m[2], i + 1, m[1]);
      });
    });
    const fecha = fechas.sort((a, b) => a[0] - b[0])[0]?.[1] || null;
    const todo = L.join('\n'), tienda = tiendaDe(L.slice(0, 12).join('\n')) || tiendaDe(todo);
    let cat = null;
    if (!tienda) cat = /tucson electric|southwest gas|tucson water|utility bill|\bkwh\b/.test(todo) ? ['mantener', 'Servicios (agua, luz, gas)'] : /insurance|\bpremium\b|poliza/.test(todo) ? ['mantener', 'Seguro'] : null;
    if (!cat) { // la categoría con más renglones de productos
      const items = L.filter((l) => !/total|\btax\b|depot|lowe|decor|visa|master|return|policy|www|\.com|phone|store|thank|gracias|cashier|survey/.test(l));
      const votos = PALABRAS.filter((x) => x[1] === 'remodelacion' && x[2] !== 'Otro').map((x) => [x[2], items.filter((l) => x[0].test(l)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      cat = votos.length ? ['remodelacion', votos[0][0]] : null;
    }
    const grupo = tienda ? '' : /\b(payroll|nomina|pay stub|earnings statement)\b/.test(todo) ? 'nomina' : /\b(contrato|contract|contractor)\b/.test(todo) ? 'contratos' : '';
    return { monto, devolucion, dudoso, fecha, tienda, cat: grupo === 'nomina' ? ['remodelacion', 'Otro'] : cat, grupo };
  }
  const avisoVarios = () => aviso('Oí varias cantidades y no sé cuál es el total. Escribe el monto abajo, o borra la nota y di un gasto a la vez.', true);
  async function opcionesCasas() {
    const [flips, props] = await Promise.all([q(sb.from('flips').select('id,direccion,ciudad,etapa').order('direccion')), opcional(sb.from('propiedades').select('id,nombre').order('nombre'))]);
    const orden = (e) => (EN_CURSO.includes(e) ? 0 : TRATOS.includes(e) ? 1 : 2);
    return [
      ...flips.filter((f) => f.etapa !== 'descartada' && f.etapa !== 'rentada').sort((a, b) => orden(a.etapa) - orden(b.etapa)).map((f) => ({ v: 'f:' + f.id, tipo: 'flip', id: f.id, nombre: f.direccion, sub: etapa(f.etapa)[1], etapa: f.etapa })),
      ...props.map((p) => ({ v: 'r:' + p.id, tipo: 'renta', id: p.id, nombre: p.nombre, sub: 'Renta' })),
    ];
  }
  const selectCasas = (opts, valor) => h('select', { 'aria-label': 'Propiedad' }, h('option', { value: '' }, '— ¿De qué propiedad? —'),
    h('optgroup', { label: 'Flips' }, opts.filter((o) => o.tipo === 'flip').map((o) => h('option', { value: o.v, selected: o.v === valor }, `${o.nombre} (${o.sub})`))),
    opts.some((o) => o.tipo === 'renta') ? h('optgroup', { label: 'Rentas' }, opts.filter((o) => o.tipo === 'renta').map((o) => h('option', { value: o.v, selected: o.v === valor }, o.nombre))) : null);
  async function subirRecibo(casa, archivo, fecha) {
    if (casa.tipo === 'flip') return subir(casa.id, archivo, 'recibos');
    if (archivo.size > 20 * 1024 * 1024) throw new Error('El archivo pesa más de 20 MB.');
    const ext = (archivo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
    const ruta = `${fecha.slice(0, 4)}/${crypto.randomUUID()}.${ext}`;
    await q(sb.storage.from('recibos').upload(ruta, archivo, { contentType: archivo.type || 'application/octet-stream' }));
    return ruta;
  }
  // Guarda un gasto en la tabla que le toca (flip_gastos o gastos de rentas).
  async function guardarGasto(casa, g) {
    if (casa.tipo === 'flip') return q(sb.from('flip_gastos').insert({ flip_id: casa.id, fecha: g.fecha, tipo: g.tipo, categoria: g.categoria, descripcion: g.descripcion.slice(0, 300), proveedor: g.proveedor.slice(0, 120), monto: g.monto, recibo: g.recibo || null }));
    return q(sb.from('gastos').insert({ propiedad_id: casa.id, fecha: g.fecha, categoria: g.categoria, monto: g.monto, descripcion: [g.proveedor, g.descripcion].filter(Boolean).join(' · ').slice(0, 500), recibo: g.recibo || null }));
  }
  async function totalDe(casa) {
    if (casa.tipo === 'flip') return (await q(sb.from('flip_gastos').select('monto').eq('flip_id', casa.id))).reduce((a, x) => a + +x.monto, 0);
    const y = new Date().getFullYear();
    return (await q(sb.from('gastos').select('monto').eq('propiedad_id', casa.id).gte('fecha', `${y}-01-01`))).reduce((a, x) => a + +x.monto, 0);
  }

  async function pGasto(vigente) {
    pinta(pagina('gasto', h('p', { class: 'cargando' }, 'Cargando…')));
    const opts = await opcionesCasas();
    const [ultF, ultR] = await Promise.all([q(sb.from('flip_gastos').select('*').order('creado', { ascending: false }).limit(8)), opcional(sb.from('gastos').select('*').order('creado', { ascending: false }).limit(8))]);
    if (!vigente()) return;
    const nombreDe = (v) => opts.find((o) => o.v === v)?.nombre || '—';
    const ultimos = [...ultF.map((g) => ({ ...g, v: 'f:' + g.flip_id, cat: g.categoria })), ...ultR.map((g) => ({ ...g, v: 'r:' + g.propiedad_id, cat: CAT_RENTA[g.categoria] || g.categoria }))]
      .sort((a, b) => (a.creado < b.creado ? 1 : -1)).slice(0, 8);

    const I = {
      casa: selectCasas(opts, localStorage.getItem('flips-ultima-casa') || ''),
      fecha: h('input', { type: 'date', value: hoyISO(), max: hoyISO() }),
      monto: h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', placeholder: '0.00', style: 'font-size:22px;font-weight:700' }),
      proveedor: h('input', { type: 'text', maxlength: '120', list: 'tiendas', placeholder: 'Ej.: Home Depot, Juan (plomero)' }),
      tipo: h('select', { 'aria-label': 'Tipo de gasto' }), categoria: h('select', { 'aria-label': 'Categoría' }),
      descripcion: h('input', { type: 'text', maxlength: '300', placeholder: 'Ej.: Pintura y rodillos' }),
      factura: h('input', { type: 'file', accept: 'image/*,application/pdf' }),
    };
    const datalist = h('datalist', { id: 'tiendas' }, TIENDAS.map(([, t]) => h('option', { value: t })));
    const casaSel = () => opts.find((o) => o.v === I.casa.value) || null;
    const lblTipo = h('label', { class: 'campo' }, 'Tipo', I.tipo);
    const pintarCats = (prefer) => {
      const c = casaSel();
      if (!c || c.tipo === 'flip') {
        lblTipo.hidden = false;
        if (!I.tipo.options.length) I.tipo.replaceChildren(...Object.entries(TIPOS).map(([k, t]) => h('option', { value: k }, t)));
        if (prefer?.tipo) I.tipo.value = prefer.tipo;
        else if (c && !prefer) I.tipo.value = c.etapa === 'venta' || c.etapa === 'vendida' ? 'venta' : TRATOS.includes(c.etapa) ? 'compra' : 'remodelacion';
        I.categoria.replaceChildren(...CATS[I.tipo.value].map((x) => h('option', { value: x, selected: x === prefer?.cat }, x)));
      } else {
        lblTipo.hidden = true;
        I.categoria.replaceChildren(...Object.entries(CAT_RENTA).map(([k, t]) => h('option', { value: k, selected: k === (prefer?.renta || 'reparaciones') }, t)));
      }
    };
    I.casa.addEventListener('change', () => { pintarCats(); localStorage.setItem('flips-ultima-casa', I.casa.value); pintarTotal(); });
    I.tipo.addEventListener('change', () => pintarCats({ tipo: I.tipo.value }));
    pintarCats();
    const total = h('div', { class: 'muted small' });
    async function pintarTotal() { const c = casaSel(); if (!c) { total.textContent = ''; return; } try { const t = await totalDe(c); total.textContent = c.tipo === 'flip' ? `Esta casa lleva ${dinero2(t)} en gastos.` : `Esta propiedad lleva ${dinero2(t)} en gastos este año.`; } catch { total.textContent = ''; } }
    pintarTotal();

    // ---- Nota de voz ----
    const llenar = (t) => {
      const r = entenderNota(t, opts), faltan = [];
      if (r.casa) { I.casa.value = r.casa.v; localStorage.setItem('flips-ultima-casa', r.casa.v); } else if (!I.casa.value) faltan.push('la propiedad');
      const c = casaSel();
      pintarCats(r.cat ? { tipo: c && c.tipo === 'flip' ? r.cat[1] : undefined, cat: r.cat[2], renta: r.cat[3] } : undefined);
      I.monto.value = r.monto ? String(r.monto) : ''; if (!r.monto && !r.varios) faltan.push('el monto');
      I.proveedor.value = r.tienda || r.persona;
      I.fecha.value = r.fecha; I.descripcion.value = ponerEnGrupo({ descripcion: t, proveedor: '' }, r.grupo).descripcion.slice(0, 300);
      pintarTotal();
      I.monto.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return [r.varios ? avisoVarios() : null, faltan.length ? aviso(`Llené lo que entendí. Falta ${faltan.join(' y ')}: escríbelo abajo.`, true)
        : r.varios ? null : h('div', { class: 'aviso' }, `Entendí ${dinero2(r.monto)}${r.tienda ? ' en ' + r.tienda : ''} para ${c ? c.nombre : '—'}. Revisa abajo y dale Guardar.`)];
    };
    const secVoz = h('section', { class: 'card stack', style: 'gap:10px' },
      h('h2', { style: 'margin:0' }, 'Dilo con tu voz'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Di cuánto, dónde y para qué casa. Ej.: "245 dólares en Home Depot, pintura, para la Saguaro". Lo lleno yo y tú solo revisas.'),
      notaDeVoz('Gasté 245 dólares en Home Depot en pintura para la Saguaro', llenar));

    // ---- Formulario ----
    const msg = h('div'), bG = h('button', { class: 'btn', type: 'submit' }, 'Guardar gasto');
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); rc(msg);
      const c = casaSel(), monto = num(I.monto.value);
      if (!c) { rc(msg, aviso('Elige de qué propiedad fue el gasto.', true)); I.casa.focus(); return; }
      if (!(monto > 0)) { rc(msg, aviso('Escribe el monto.', true)); I.monto.focus(); return; }
      bG.disabled = true; bG.textContent = 'Guardando…';
      let recibo = null;
      try {
        const fecha = I.fecha.value || hoyISO();
        if (I.factura.files[0]) recibo = await subirRecibo(c, I.factura.files[0], fecha);
        await guardarGasto(c, { fecha, tipo: I.tipo.value, categoria: I.categoria.value, descripcion: I.descripcion.value.trim(), proveedor: I.proveedor.value.trim(), monto, recibo });
        const t = await totalDe(c).catch(() => null);
        sessionStorage.setItem('flips-gasto-ok', `Listo: ${dinero2(monto)} para ${c.nombre}.${t != null ? (c.tipo === 'flip' ? ` Ya lleva ${dinero2(t)} en gastos.` : ` Lleva ${dinero2(t)} este año.`) : ''}`);
        render(); window.scrollTo(0, 0);
      } catch (err) {
        console.error(err); bG.disabled = false; bG.textContent = 'Guardar gasto';
        if (recibo) await sb.storage.from(c.tipo === 'flip' ? 'flips' : 'recibos').remove([recibo]).catch(() => {});
        rc(msg, aviso(err.message && /MB/.test(err.message) ? err.message : 'No se pudo guardar el gasto.', true), detalle(err));
      }
    } }, h('h2', { style: 'margin:0' }, 'El gasto'),
      h('label', { class: 'campo' }, 'Propiedad', I.casa, total),
      h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Monto ($)', I.monto), h('label', { class: 'campo' }, 'Fecha', I.fecha)),
      h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Tienda o proveedor', I.proveedor, datalist), lblTipo, h('label', { class: 'campo' }, 'Categoría', I.categoria)),
      h('label', { class: 'campo' }, 'Qué fue', I.descripcion),
      h('label', { class: 'campo' }, 'Factura o recibo (foto o PDF)', I.factura, h('span', { class: 'muted small', style: 'font-weight:400' }, 'En el teléfono puedes tomarle foto en ese momento.')),
      bG, msg);
    const ok = sessionStorage.getItem('flips-gasto-ok'); sessionStorage.removeItem('flips-gasto-ok');
    pinta(pagina('gasto',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, 'Anotar un gasto'), h('a', { href: '#importar' }, "Importar compras de Home Depot o Lowe's ›")),
      ok ? h('div', { class: 'aviso', style: 'background:var(--verde-bg);color:var(--verde-ink);font-weight:600' }, '✓ ' + ok) : null,
      !opts.length ? aviso('Todavía no tienes casas. Agrega una en "+ Nuevo trato" o una propiedad en el portal de rentas.', true) : null,
      h('div', { class: 'gasto-grid' }, secVoz, form),
      ultimos.length ? h('section', { class: 'card stack', style: 'gap:6px' }, h('h2', { style: 'margin:0' }, 'Últimos gastos anotados'),
        h('div', { class: 'lista' }, ultimos.map((g) => h('div', { class: 'row between', style: 'gap:10px' },
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, nombreDe(g.v)),
            h('div', { class: 'muted small' }, [fechaDia(g.fecha), g.cat, g.proveedor, g.descripcion].filter(Boolean).join(' · ').slice(0, 140), g.recibo ? ' · 📎' : '')),
          h('strong', { class: 'num', style: 'white-space:nowrap' }, dinero2(g.monto)))))) : null));
    if (!ok && !I.casa.value) I.casa.focus();
  }

  // =====================================================================
  // Importar compras de Home Depot o Lowe's (archivo CSV de su historial)
  // =====================================================================
  function leerCSV(texto) {
    const filas = []; let fila = [], campo = '', comillas = false;
    texto = texto.replace(/^\uFEFF/, '');
    const sep = (texto.split('\n').slice(0, 20).join('\n').match(/\t/g) || []).length > (texto.split('\n').slice(0, 20).join('\n').match(/,/g) || []).length ? '\t' : ',';
    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      if (comillas) { if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += ch; }
      else if (ch === '"') comillas = true;
      else if (ch === sep) { fila.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
      else campo += ch;
    }
    if (campo || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.map((f) => f.map((x) => x.trim())).filter((f) => f.some(Boolean));
  }
  const fechaCSV = (t) => {
    t = String(t || '').trim(); let m;
    if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; }
    const d = new Date(t); return Number.isNaN(+d) ? null : d.toISOString().slice(0, 10);
  };
  const montoCSV = (t) => { const s = String(t || '').trim(); if (!s) return null; const neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/[$\s]/g, '')); const n = parseFloat(s.replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? (neg ? -n : n) : null; };
  const COLS = [
    ['fecha', 'Fecha', /date|fecha/],
    ['monto', 'Monto', /extended|total|amount|net|importe|monto|price|precio/],
    ['orden', 'Número de compra', /transaction|order|receipt|invoice|ticket|pedido|recibo|factura/],
    ['proyecto', 'Proyecto o Job name', /job|project|proyecto|po\b|p\.o|purchase order|reference/],
    ['desc', 'Descripción', /description|descripcion|item|product|articulo|sku desc/],
  ];
  async function pImportar(vigente) {
    pinta(pagina('gasto', h('p', { class: 'cargando' }, 'Cargando…')));
    const opts = await opcionesCasas();
    if (!vigente()) return;
    const zona = h('div', { class: 'stack' });
    const archivo = h('input', { type: 'file', accept: '.csv,text/csv,text/plain,.txt,.tsv' });
    const tiendaSel = h('select', { style: 'width:auto' }, ['Home Depot', "Lowe's", 'Otra tienda'].map((t) => h('option', { value: t }, t)));
    archivo.addEventListener('change', async () => {
      const f = archivo.files[0]; if (!f) return;
      if (/\.xlsx?$/i.test(f.name)) { rc(zona, aviso('Ese archivo es de Excel. Descárgalo en formato CSV, o ábrelo en Excel y guárdalo como "CSV".', true)); return; }
      const t = await f.text(); const filas = leerCSV(t);
      const det = tiendaDe(f.name + ' ' + t.slice(0, 3000)); if (det === 'Home Depot' || det === "Lowe's") tiendaSel.value = det;
      armar(filas);
    });
    function armar(filas) {
      // La fila de títulos: la primera que tenga fecha y monto.
      let hi = filas.findIndex((r) => r.some((c) => COLS[0][2].test(sinAcentos(c))) && r.some((c) => COLS[1][2].test(sinAcentos(c))));
      if (hi < 0) hi = 0;
      const tit = filas[hi] || [], datos = filas.slice(hi + 1).filter((r) => r.length > 1);
      if (!datos.length) { rc(zona, aviso('No encontré compras en ese archivo.', true)); return; }
      const elegir = (re, evita = []) => { const i = tit.findIndex((c, k) => re.test(sinAcentos(c)) && !evita.includes(k)); return i; };
      const auto = {}; for (const [k, , re] of COLS) auto[k] = elegir(re, Object.values(auto));
      // Prefiere "total" o "extended" para el monto.
      const iTot = tit.findIndex((c) => /extended|total/.test(sinAcentos(c))); if (iTot >= 0) auto.monto = iTot;
      const S = {};
      for (const [k, t] of COLS) S[k] = h('select', { 'aria-label': t }, h('option', { value: '-1' }, k === 'fecha' || k === 'monto' ? '— Elige —' : '— No tiene —'), tit.map((c, i) => h('option', { value: String(i), selected: auto[k] === i }, c || `Columna ${i + 1}`)));
      const lista = h('div', { class: 'stack' });
      const pintar = () => preparar(datos, Object.fromEntries(Object.entries(S).map(([k, s]) => [k, +s.value])), lista);
      Object.values(S).forEach((s) => s.addEventListener('change', pintar));
      rc(zona, h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Columnas del archivo'),
        h('p', { class: 'muted small', style: 'margin:0' }, 'Ya las elegí solas. Cámbialas solo si algo no sale bien.'),
        h('div', { class: 'grid2' }, COLS.map(([k, t]) => h('label', { class: 'campo' }, t, S[k])))), lista);
      pintar();
    }
    async function preparar(datos, c, lista) {
      if (c.fecha < 0 || c.monto < 0) { rc(lista, aviso('Elige qué columna es la fecha y cuál el monto.', true)); return; }
      // Junta los artículos de una misma compra.
      const grupos = new Map();
      datos.forEach((r, n) => {
        const fecha = fechaCSV(r[c.fecha]), monto = montoCSV(r[c.monto]); if (!fecha || monto == null) return;
        const clave = c.orden >= 0 && r[c.orden] ? r[c.orden] : 'fila' + n;
        const g = grupos.get(clave) || { orden: c.orden >= 0 ? r[c.orden] : '', fecha, monto: 0, items: [], proyecto: '' };
        g.monto += monto; if (c.desc >= 0 && r[c.desc]) g.items.push(r[c.desc]); if (c.proyecto >= 0 && r[c.proyecto]) g.proyecto = g.proyecto || r[c.proyecto];
        grupos.set(clave, g);
      });
      const compras = [...grupos.values()].map((g) => ({ ...g, monto: Math.round(g.monto * 100) / 100 })).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
      if (!compras.length) { rc(lista, aviso('No pude leer fechas y montos con esas columnas.', true)); return; }
      const desde = compras[compras.length - 1].fecha;
      const [yaF, yaR] = await Promise.all([q(sb.from('flip_gastos').select('fecha,monto,descripcion,proveedor').gte('fecha', desde)), opcional(sb.from('gastos').select('fecha,monto,descripcion').gte('fecha', desde))]);
      const ya = [...yaF, ...yaR];
      const tienda = tiendaSel.value === 'Otra tienda' ? '' : tiendaSel.value;
      const filasUI = compras.map((g) => {
        const desc = (g.items.length ? g.items.slice(0, 3).join(', ') + (g.items.length > 3 ? ` y ${g.items.length - 3} más` : '') : 'Compra') + (g.orden ? ` (#${g.orden})` : '');
        const repetida = (g.orden && ya.some((x) => String(x.descripcion || '').includes('#' + g.orden))) || ya.some((x) => x.fecha === g.fecha && Math.abs(+x.monto - g.monto) < 0.005);
        const casa = buscarCasa(g.proyecto + ' ' + g.items.join(' '), opts) || (g.proyecto ? buscarCasa(g.proyecto, opts) : null);
        const sel = selectCasas(opts, casa ? casa.v : ''); sel.style.minWidth = '200px';
        const cat = h('select', { 'aria-label': 'Categoría', style: 'min-width:170px' });
        const pc = () => { const o = opts.find((x) => x.v === sel.value); const k = categoriaDe(g.items.join(' ')); cat.replaceChildren(...(o && o.tipo === 'renta' ? Object.entries(CAT_RENTA).map(([v, t]) => h('option', { value: v, selected: v === (k ? k[3] : 'reparaciones') }, t)) : CATS.remodelacion.map((v) => h('option', { value: v, selected: v === (k && k[1] === 'remodelacion' ? k[2] : 'Otro') }, v)))); };
        sel.addEventListener('change', () => { pc(); chk.checked = !!sel.value && g.monto > 0; cuenta(); }); pc();
        const chk = h('input', { type: 'checkbox', checked: !!casa && !repetida && g.monto > 0, disabled: g.monto <= 0, style: 'width:22px;height:22px', 'aria-label': 'Importar' });
        chk.addEventListener('change', cuenta);
        const tr = h('tr', {}, h('td', {}, chk), h('td', { style: 'white-space:nowrap' }, fechaDia(g.fecha)),
          h('td', {}, h('div', { style: 'overflow-wrap:anywhere' }, desc), g.proyecto ? h('div', { class: 'muted small' }, 'Proyecto: ' + g.proyecto) : null,
            repetida ? h('div', { class: 'small', style: 'color:var(--warn-ink)' }, 'Parece que ya está anotado') : null, g.monto <= 0 ? h('div', { class: 'small muted' }, 'Devolución: no se importa') : null),
          h('td', { class: 'num', style: 'font-weight:600' }, dinero2(g.monto)), h('td', {}, sel), h('td', {}, cat));
        return { g, desc, chk, sel, cat, tr };
      });
      const bI = h('button', { class: 'btn', type: 'button', style: 'width:auto' }), msgI = h('div');
      function cuenta() { const xs = filasUI.filter((x) => x.chk.checked); bI.textContent = `Importar ${xs.length} ${xs.length === 1 ? 'compra' : 'compras'} (${dinero2(xs.reduce((a, x) => a + x.g.monto, 0))})`; bI.disabled = !xs.length; }
      cuenta();
      bI.addEventListener('click', async () => {
        const xs = filasUI.filter((x) => x.chk.checked); rc(msgI);
        const sinCasa = xs.filter((x) => !x.sel.value); if (sinCasa.length) { rc(msgI, aviso(`Elige la propiedad de ${sinCasa.length === 1 ? 'una compra' : sinCasa.length + ' compras'}.`, true)); return; }
        bI.disabled = true; let n = 0;
        try {
          for (const x of xs) { const casa = opts.find((o) => o.v === x.sel.value); await guardarGasto(casa, { fecha: x.g.fecha, tipo: 'remodelacion', categoria: x.cat.value, descripcion: x.desc, proveedor: tienda, monto: x.g.monto }); n++; x.chk.checked = false; x.chk.disabled = true; x.tr.classList.add('est-off'); }
          rc(msgI, h('div', { class: 'aviso', style: 'font-weight:600' }, `✓ Listo: se importaron ${n} ${n === 1 ? 'compra' : 'compras'}. Ya aparecen en los gastos de cada propiedad.`)); cuenta();
        } catch (err) { console.error(err); rc(msgI, aviso(`Se importaron ${n}; las demás no se pudieron guardar.`, true), detalle(err)); cuenta(); }
      });
      rc(lista, h('section', { class: 'card', style: 'padding:0' },
        h('div', { style: 'padding:16px 16px 4px' }, h('h2', { style: 'margin:0' }, `${compras.length} ${compras.length === 1 ? 'compra' : 'compras'} en el archivo`),
          h('p', { class: 'muted small', style: 'margin:4px 0 0' }, 'Marca las que quieres importar y elige de qué propiedad es cada una. Las que ya estaban anotadas vienen sin palomita.')),
        h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['', 'Fecha', 'Compra', 'Monto', 'Propiedad', 'Categoría'].map((x, i) => h('th', { class: i === 3 ? 'num' : null }, x)))), h('tbody', {}, filasUI.map((x) => x.tr))))),
        h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, bI), msgI);
    }
    pinta(pagina('gasto', h('a', { href: '#gasto' }, '‹ Anotar un gasto'), h('h1', {}, "Importar compras de Home Depot o Lowe's"),
      h('section', { class: 'card stack' },
        h('p', { style: 'margin:0' }, 'Home Depot y Lowe\'s no dejan que otro sistema entre a tu cuenta, pero sí te dejan descargar tu historial de compras. Así se hace:'),
        h('ol', { class: 'stack', style: 'gap:6px;margin:0;padding-left:22px' },
          h('li', {}, h('strong', {}, 'Home Depot: '), 'entra a tu cuenta (Pro Xtra) en homedepot.com, ve a Purchase History (historial de compras), elige las fechas y descarga el archivo (Export / Download, en CSV).'),
          h('li', {}, h('strong', {}, "Lowe's: "), "entra a tu cuenta (MyLowe's Pro) en lowes.com, ve a Purchases (compras), elige las fechas y descarga el archivo en CSV."),
          h('li', {}, 'Súbelo aquí abajo. Yo junto los artículos de cada compra, busco a qué casa es y tú solo revisas.')),
        h('div', { class: 'aviso' }, h('strong', {}, 'Truco: '), 'cuando pagues en la caja, da como "Job name" o "PO" el nombre de la calle de la casa (por ejemplo "Saguaro"). Así cada compra se asigna sola a su casa.'),
        h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Tienda', tiendaSel), h('label', { class: 'campo' }, 'Archivo (CSV)', archivo))),
      zona));
  }

  // =====================================================================
  // Propiedades: todas las casas con sus gastos, y agregar una rápido
  // =====================================================================
  async function pPropiedades(filtro, vigente) {
    pinta(pagina('propiedades', h('p', { class: 'cargando' }, 'Cargando…')));
    const [flips, gastos, partidas] = await Promise.all([
      q(sb.from('flips').select('*').order('direccion')),
      q(sb.from('flip_gastos').select('flip_id,tipo,categoria,monto,fecha')),
      q(sb.from('flip_partidas').select('flip_id,estimado'))]);
    if (!vigente()) return;
    const de = (lista, id) => lista.filter((x) => x.flip_id === id);
    const FILTROS = [['activas', 'En remodelación y a la venta', (f) => EN_CURSO.includes(f.etapa)], ['tratos', 'Tratos', (f) => TRATOS.includes(f.etapa)],
      ['vendidas', 'Vendidas', (f) => f.etapa === 'vendida'], ['rentadas', 'Para rentar', (f) => f.etapa === 'rentada'], ['todas', 'Todas', (f) => f.etapa !== 'descartada']];
    const fx = FILTROS.find((x) => x[0] === filtro) || FILTROS[0];
    const lista = flips.filter(fx[2]);

    // ---- Agregar propiedad ----
    const A = {
      direccion: h('input', { type: 'text', maxlength: '200', required: true, placeholder: 'Ej.: 1234 E Main St', autocomplete: 'off' }),
      ciudad: h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: Tucson, AZ' }),
      etapa: h('select', {}, ETAPAS.filter((e) => !['rentada', 'descartada'].includes(e[0])).map(([k, t]) => h('option', { value: k, selected: k === 'remodelacion' }, t))),
      precio_compra: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal' }),
      fecha_compra: h('input', { type: 'date', max: hoyISO() }),
      arv: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal' }),
      ft2: h('input', { type: 'number', min: '100', max: '30000', step: '1', inputmode: 'numeric' }),
    };
    const msgA = h('div'), bA = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar propiedad');
    const formA = h('form', { class: 'stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); rc(msgA);
      if (!A.direccion.value.trim()) { rc(msgA, aviso('Escribe la dirección.', true)); return; }
      bA.disabled = true;
      const fila = { direccion: A.direccion.value.trim(), ciudad: A.ciudad.value.trim(), etapa: A.etapa.value, precio_compra: num(A.precio_compra.value), fecha_compra: A.fecha_compra.value || null, arv: num(A.arv.value) };
      if (['comprada', 'remodelacion', 'venta', 'vendida'].includes(fila.etapa) && !fila.fecha_compra) fila.fecha_compra = null;
      try {
        let r;
        try { r = await q(sb.from('flips').insert({ ...fila, ...(A.ft2.value ? { ft2: +A.ft2.value } : {}) }).select('id').single()); }
        catch (e1) { if (!/PGRST204|42703/.test(e1.code || '')) throw e1; r = await q(sb.from('flips').insert(fila).select('id').single()); }
        location.hash = '#flip/' + r.id + '/gastos';
      } catch (err) { console.error(err); bA.disabled = false; rc(msgA, aviso('No se pudo agregar.', true), detalle(err)); }
    } },
      h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Dirección', A.direccion), h('label', { class: 'campo' }, 'Ciudad', A.ciudad), h('label', { class: 'campo' }, 'En qué va', A.etapa)),
      h('div', { class: 'grid2' }, h('label', { class: 'campo' }, 'Precio de compra ($)', A.precio_compra), h('label', { class: 'campo' }, 'Fecha de compra', A.fecha_compra),
        h('label', { class: 'campo' }, 'Valor después de remodelar · ARV ($)', A.arv), h('label', { class: 'campo' }, 'Pies cuadrados', A.ft2)),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Solo la dirección es obligatoria. Sirve también para casas que ya remodelaste o vendiste: agrégala y anota sus gastos para ver cómo te fue.'),
      h('div', {}, bA), msgA);

    // ---- Tabla ----
    const filas = lista.map((f) => {
      const gs = de(gastos, f.id), N = numeros(f, gs, de(partidas, f.id));
      const ultimo = gs.reduce((a, g) => (g.fecha > a ? g.fecha : a), '');
      const top = Object.entries(gs.filter((g) => g.tipo === 'remodelacion').reduce((a, g) => { a[g.categoria || 'Otro'] = (a[g.categoria || 'Otro'] || 0) + +g.monto; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 2);
      return { f, gs, N, ultimo, top };
    }).sort((a, b) => (b.ultimo || '').localeCompare(a.ultimo || '') || a.f.direccion.localeCompare(b.f.direccion));
    const tot = filas.reduce((a, x) => ({ compra: a.compra + (+x.f.precio_compra || 0), remo: a.remo + x.N.real.porTipo.remodelacion, gastado: a.gastado + x.N.real.gastado, inv: a.inv + x.N.real.invertido }), { compra: 0, remo: 0, gastado: 0, inv: 0 });
    const tabla = filas.length ? h('section', { class: 'card props-tablacard', style: 'padding:0' }, h('div', { class: 'tabla-wrap' }, h('table', { class: 'props-tabla' },
      h('thead', {}, h('tr', {}, ['Propiedad', 'Etapa', 'Compra', 'Remodelación', 'Todos los gastos', 'Invertido', ''].map((x, i) => h('th', { class: i >= 2 && i <= 5 ? 'num' : null }, x)))),
      h('tbody', {}, filas.map(({ f, gs, N, ultimo, top }) => {
        const pres = N.rehab, usado = N.real.porTipo.remodelacion;
        return h('tr', {},
          h('td', {}, h('a', { href: `#flip/${f.id}/gastos`, style: 'font-weight:700;overflow-wrap:anywhere' }, f.direccion),
            h('div', { class: 'muted small' }, [f.ciudad, gs.length ? `${gs.length} ${gs.length === 1 ? 'gasto' : 'gastos'}` : 'Sin gastos', ultimo ? `último ${fechaDia(ultimo)}` : null].filter(Boolean).join(' · ')),
            top.length ? h('div', { class: 'muted small' }, 'Lo más caro: ' + top.map(([c, v]) => `${c} ${dinero(v)}`).join(', ')) : null),
          h('td', {}, pillEtapa(f.etapa)),
          h('td', { class: 'num' }, f.precio_compra ? dinero(f.precio_compra) : '—'),
          h('td', { class: 'num' }, h('div', { style: 'font-weight:600' }, dinero(usado)),
            pres ? h('div', { class: 'small', style: usado > pres ? 'color:var(--bad);font-weight:600' : 'color:var(--muted)' }, `de ${dinero(pres)}`) : null,
            pres ? h('div', { class: 'barra-prog', style: 'margin:4px 0 0;min-width:90px' }, h('span', { style: `width:${Math.min(100, usado / pres * 100)}%;${usado > pres ? 'background:var(--bad)' : ''}` })) : null),
          h('td', { class: 'num' }, dinero(N.real.gastado)),
          h('td', { class: 'num', style: 'font-weight:700' }, dinero(N.real.invertido)),
          h('td', {}, h('a', { href: `#flip/${f.id}/gastos`, class: 'small', style: 'white-space:nowrap' }, 'Ver gastos ›')));
      })),
      h('tfoot', {}, h('tr', {}, h('th', {}, `Total (${filas.length})`), h('th'), h('th', { class: 'num' }, dinero(tot.compra)), h('th', { class: 'num' }, dinero(tot.remo)),
        h('th', { class: 'num' }, dinero(tot.gastado)), h('th', { class: 'num' }, dinero(tot.inv)), h('th')))))) 
      : h('p', { class: 'muted', style: 'margin:0' }, 'No hay propiedades aquí.');
    const tarjetas = filas.length ? h('div', { class: 'props-cards stack', style: 'gap:10px' }, filas.map(({ f, gs, N, ultimo, top }) => {
      const pres = N.rehab, usado = N.real.porTipo.remodelacion;
      const l = (t, v, fuerte) => h('div', { class: 'row between small' }, h('span', { class: 'muted' }, t), h('span', { class: 'num', style: fuerte ? 'font-weight:700' : 'font-weight:600' }, v));
      return h('a', { class: 'card stack flip-card', href: `#flip/${f.id}/gastos`, style: 'gap:6px' },
        h('div', { class: 'row between', style: 'gap:8px;align-items:flex-start' }, h('strong', { style: 'overflow-wrap:anywhere' }, f.direccion), pillEtapa(f.etapa)),
        h('div', { class: 'muted small' }, [f.ciudad, gs.length ? `${gs.length} ${gs.length === 1 ? 'gasto' : 'gastos'}` : 'Sin gastos', ultimo ? `último ${fechaDia(ultimo)}` : null].filter(Boolean).join(' · ')),
        l('Compra', f.precio_compra ? dinero(f.precio_compra) : '—'), l('Remodelación', dinero(usado) + (pres ? ` de ${dinero(pres)}` : '')),
        pres ? h('div', { class: 'barra-prog', style: 'margin:0' }, h('span', { style: `width:${Math.min(100, usado / pres * 100)}%;${usado > pres ? 'background:var(--bad)' : ''}` })) : null,
        l('Todos los gastos', dinero(N.real.gastado)), l('Invertido', dinero(N.real.invertido), true),
        top.length ? h('div', { class: 'muted small' }, 'Lo más caro: ' + top.map(([c, v]) => `${c} ${dinero(v)}`).join(', ')) : null);
    }), h('div', { class: 'card row between', style: 'font-weight:700' }, h('span', {}, `Total (${filas.length}) invertido`), h('span', { class: 'num' }, dinero(tot.inv)))) : null;
    const nuevaAbierta = !flips.length;
    pinta(pagina('propiedades',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, 'Propiedades'), h('a', { class: 'btn chico', href: '#gasto', style: 'width:auto' }, '+ Anotar un gasto')),
      h('p', { class: 'muted', style: 'margin:0' }, 'Todas tus casas de flips con lo que llevas gastado. Toca una para ver sus gastos por categoría.'),
      h('details', { class: 'card', open: nuevaAbierta ? true : null }, h('summary', { style: 'cursor:pointer;font-weight:700;color:var(--verde);min-height:44px;display:flex;align-items:center' }, '+ Agregar una propiedad'), formA),
      h('nav', { class: 'chips', 'aria-label': 'Filtro' }, FILTROS.map(([k, t, fn]) => h('a', { href: '#propiedades/' + k, class: 'chip normal', 'aria-current': fx[0] === k ? 'page' : null }, `${t} (${flips.filter(fn).length})`))),
      tabla, tarjetas));
  }

  // Grupos de la lista de gastos. El grupo sale de lo que dice el gasto: primero nómina y contratos, luego la tienda.
  const GRUPOS_GASTO = [
    ['nomina', 'Nómina', (x) => /^\s*(n[oó]mina|payroll)\b/i.test(x.descripcion)],
    ['contratos', 'Contratos', (x) => /^\s*(contrato\b|pago a contratista)/i.test(x.descripcion)],
    ['homedepot', 'Home Depot', (x) => /home\s*depot/i.test(x.proveedor + ' ' + x.descripcion)],
    ['lowes', "Lowe's", (x) => /\blowe[’'`]?s\b/i.test(x.proveedor + ' ' + x.descripcion)],
    ['windowdepot', 'Window Depot', (x) => /windows?\s*depot/i.test(x.proveedor + ' ' + x.descripcion)],
    ['otros', 'Otros', () => true],
  ];
  const grupoGasto = (x) => GRUPOS_GASTO.find((g) => g[2]({ descripcion: x.descripcion || '', proveedor: x.proveedor || '' }))[0];
  // Escribe el gasto de forma que quede en el grupo elegido.
  function ponerEnGrupo(x, grupo) {
    if (!grupo || grupoGasto(x) === grupo) return x;
    if (grupo === 'nomina' || grupo === 'contratos') {
      const pre = grupo === 'nomina' ? 'Nómina' : 'Contrato';
      return { ...x, descripcion: (pre + (x.descripcion ? ': ' + x.descripcion : '')).slice(0, 300) };
    }
    return grupo === 'otros' ? x : { ...x, proveedor: GRUPOS_GASTO.find((g) => g[0] === grupo)[1] };
  }

  // Resumen de gastos por categoría de una casa (para la pestaña Gastos).
  function gastosPorCategoria(f, gastos, partidas) {
    if (!gastos.length) return null;
    const grupos = {};
    for (const g of gastos) { const k = g.tipo + '|' + (g.categoria || 'Otro'); grupos[k] = (grupos[k] || 0) + +g.monto; }
    const total = gastos.reduce((a, g) => a + +g.monto, 0);
    const porTipo = Object.entries(TIPOS).map(([t, nombre]) => [t, nombre, Object.entries(grupos).filter(([k]) => k.startsWith(t + '|')).map(([k, v]) => [k.split('|')[1], v]).sort((a, b) => b[1] - a[1])]).filter((x) => x[2].length);
    const presDe = (cat) => { const p = partidas.find((x) => x.categoria === cat); return p ? +p.estimado : 0; };
    const csv = () => {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const filas = [['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Proveedor', 'Monto'], ...gastos.map((g) => [g.fecha, TIPOS[g.tipo], g.categoria, g.descripcion, g.proveedor, (+g.monto).toFixed(2)])];
      const a = h('a', { href: URL.createObjectURL(new Blob(['\uFEFF' + filas.map((r) => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: `gastos-${f.direccion.replace(/[^\w]+/g, '-').toLowerCase()}.csv` });
      document.body.append(a); a.click(); a.remove();
    };
    return h('section', { class: 'card stack' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'En qué se fue el dinero'),
        h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: csv }, 'Descargar gastos (CSV)')),
      porTipo.map(([t, nombre, cats]) => h('div', { class: 'stack', style: 'gap:6px' },
        h('div', { class: 'row between', style: 'font-weight:700' }, h('span', {}, nombre), h('span', { class: 'num' }, dinero2(cats.reduce((a, c) => a + c[1], 0)))),
        cats.map(([c, v]) => { const p = t === 'remodelacion' ? presDe(c) : 0; return h('div', { class: 'cat-fila' },
          h('span', { class: 'small' }, c, p ? h('span', { class: 'muted' }, ` · de ${dinero(p)}`) : null),
          h('div', { class: 'barra-prog', style: 'margin:0' }, h('span', { style: `width:${Math.max(2, v / total * 100)}%;${p && v > p ? 'background:var(--bad)' : ''}` })),
          h('span', { class: 'num small', style: 'font-weight:600;text-align:right' }, dinero2(v))); }))),
      h('div', { class: 'row between', style: 'border-top:1px solid var(--line);padding-top:10px;font-weight:700;font-size:18px' }, h('span', {}, 'Total gastado'), h('span', { class: 'num' }, dinero2(total))));
  }

  // =====================================================================
  // Tus costos reales: lo que de verdad te costó cada cosa, por pie², en tus casas terminadas
  // =====================================================================
  const TERMINADAS = ['venta', 'vendida', 'rentada'];
  const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const redondea = (v, paso = 50) => Math.round(v / paso) * paso;
  const sinCostos = (f) => !!(f.estimado && typeof f.estimado === 'object' && f.estimado.sin_costos);
  function costosReales(flips, gastos, excluir) {
    const candidatas = flips.filter((f) => TERMINADAS.includes(f.etapa) && f.id !== excluir);
    const casas = [], faltan = [];
    for (const f of candidatas) {
      const gs = gastos.filter((g) => g.flip_id === f.id);
      const remo = gs.filter((g) => g.tipo === 'remodelacion');
      const total = remo.reduce((a, g) => a + +g.monto, 0);
      if (!(+f.ft2 > 0) || !total) { faltan.push({ f, motivo: !(+f.ft2 > 0) ? 'Le faltan los pies²' : 'No tiene gastos de remodelación' }); continue; }
      const porCat = {}; for (const g of remo) { const c = g.categoria || 'Otro'; porCat[c] = (porCat[c] || 0) + +g.monto; }
      const mant = gs.filter((g) => g.tipo === 'mantener').reduce((a, g) => a + +g.monto, 0);
      const meses = f.fecha_compra && f.etapa !== 'rentada' ? Math.max(1, dias(f.fecha_compra, f.fecha_venta) / 30.4) : null;
      const venta = gs.filter((g) => g.tipo === 'venta').reduce((a, g) => a + +g.monto, 0);
      const compra = gs.filter((g) => g.tipo === 'compra').reduce((a, g) => a + +g.monto, 0);
      casas.push({ f, total, porCat, ppf: total / +f.ft2, usar: !sinCostos(f),
        mantMes: meses && mant ? mant / meses : null, meses,
        ventaPct: f.etapa === 'vendida' && +f.precio_venta > 0 && venta ? venta / +f.precio_venta * 100 : null,
        compraPct: +f.precio_compra > 0 && compra ? compra / +f.precio_compra * 100 : null });
    }
    const us = casas.filter((c) => c.usar), n = us.length;
    const porCat = {};
    for (const cat of CATS.remodelacion) {
      const vals = us.map((c) => (c.porCat[cat] || 0) / +c.f.ft2).filter((v) => v > 0);
      if (vals.length) porCat[cat] = { med: mediana(vals), min: Math.min(...vals), max: Math.max(...vals), k: vals.length, freq: vals.length / n };
    }
    const m = (k) => mediana(us.map((c) => c[k]).filter((v) => v != null));
    return { casas, faltan, n, porCat, ppf: m('ppf'), mantMes: m('mantMes'), ventaPct: m('ventaPct'), compraPct: m('compraPct'), meses: m('meses') };
  }
  const leerCostos = async (excluir) => {
    const [flips, gastos] = await Promise.all([
      q(sb.from('flips').select('*').in('etapa', TERMINADAS)),
      q(sb.from('flip_gastos').select('flip_id,tipo,categoria,monto'))]);
    return costosReales(flips, gastos, excluir);
  };

  async function pCostos(vigente) {
    pinta(pagina('costos', h('p', { class: 'cargando' }, 'Cargando…')));
    const CR = await leerCostos(null);
    if (!vigente()) return;
    const tile = (titulo, valor, sub) => h('div', { class: 'card tile' }, h('div', { class: 'muted small', style: 'font-weight:600' }, titulo), h('div', { class: 'big num' }, valor), sub ? h('div', { class: 'tile-sub small' }, sub) : null);
    const ft2In = h('input', { type: 'number', min: '100', max: '30000', step: '1', inputmode: 'numeric', value: localStorage.getItem('flips-ft2-ejemplo') || '1500', style: 'width:110px;min-height:40px', 'aria-label': 'Pies² para calcular' });
    const cuerpo = h('tbody'), pieTot = h('tfoot');
    const cats = Object.entries(CR.porCat).sort((a, b) => b[1].med * b[1].freq - a[1].med * a[1].freq);
    const pintar = () => {
      const ft2 = Math.max(0, +ft2In.value || 0); localStorage.setItem('flips-ft2-ejemplo', String(ft2));
      rc(cuerpo, cats.map(([c, x]) => h('tr', {}, h('td', { style: 'font-weight:600' }, c),
        h('td', {}, `${x.k} de ${CR.n}`, h('div', { class: 'barra-prog', style: 'margin:4px 0 0;max-width:120px' }, h('span', { style: `width:${x.freq * 100}%` }))),
        h('td', { class: 'num', style: 'font-weight:700' }, dinero2(x.med)), h('td', { class: 'num muted small' }, x.k > 1 ? `${dinero2(x.min)} – ${dinero2(x.max)}` : '—'),
        h('td', { class: 'num', style: 'font-weight:600' }, dinero(redondea(x.med * ft2))))));
      const tipico = cats.filter(([, x]) => x.freq >= 0.5).reduce((a, [, x]) => a + x.med * ft2, 0);
      rc(pieTot, h('tr', {}, h('th', {}, 'Remodelación típica'), h('th', { class: 'small' }, 'lo que más de la mitad de tus casas necesitó'), h('th', { class: 'num' }, dinero2(cats.filter(([, x]) => x.freq >= 0.5).reduce((a, [, x]) => a + x.med, 0))), h('th'), h('th', { class: 'num' }, dinero(redondea(tipico, 100)))));
    };
    ft2In.addEventListener('input', pintar);
    if (CR.n) pintar();
    const guardarUsar = async (c, chk) => {
      chk.disabled = true;
      try { await q(sb.from('flips').update({ estimado: { ...(c.f.estimado && typeof c.f.estimado === 'object' ? c.f.estimado : {}), sin_costos: !chk.checked } }).eq('id', c.f.id)); render(); }
      catch (err) { console.error(err); chk.disabled = false; chk.checked = !chk.checked; alert('No se pudo guardar.'); }
    };
    const casasUI = CR.casas.length ? h('section', { class: 'card', style: 'padding:0' }, h('div', { style: 'padding:16px 16px 4px' }, h('h2', { style: 'margin:0' }, 'Casas que se usan para el cálculo'),
      h('p', { class: 'muted small', style: 'margin:4px 0 0' }, 'Quita la palomita a una casa que fue muy diferente (por ejemplo, una que solo pintaste) para que no mueva los números.')),
      h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Usar', 'Casa', 'Pies²', 'Remodelación', 'Por pie²', 'Lo más caro'].map((x, i) => h('th', { class: i >= 2 && i <= 4 ? 'num' : null }, x)))),
        h('tbody', {}, CR.casas.map((c) => { const chk = h('input', { type: 'checkbox', checked: c.usar, style: 'width:22px;height:22px', 'aria-label': 'Usar ' + c.f.direccion }); chk.addEventListener('change', () => guardarUsar(c, chk));
          const top = Object.entries(c.porCat).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${dinero(v)}`).join(', ');
          return h('tr', { class: c.usar ? null : 'est-off' }, h('td', {}, chk), h('td', {}, h('a', { href: `#flip/${c.f.id}/gastos`, style: 'font-weight:600' }, c.f.direccion), h('div', { class: 'small' }, pillEtapa(c.f.etapa))),
            h('td', { class: 'num' }, Number(c.f.ft2).toLocaleString('en-US')), h('td', { class: 'num' }, dinero(c.total)), h('td', { class: 'num', style: 'font-weight:700' }, dinero2(c.ppf)), h('td', { class: 'small muted' }, top)); }))))) : null;
    const faltanUI = CR.faltan.length ? h('section', { class: 'card stack', style: 'gap:6px' }, h('h2', { style: 'margin:0' }, 'Casas terminadas que no se pueden usar todavía'),
      h('div', { class: 'lista' }, CR.faltan.map(({ f, motivo }) => h('div', { class: 'row between', style: 'gap:8px' }, h('a', { href: `#flip/${f.id}/${motivo.includes('pies') ? 'resumen' : 'gastos'}`, style: 'font-weight:600' }, f.direccion), h('span', { class: 'small', style: 'color:var(--warn-ink)' }, motivo + ' ›'))))) : null;
    pinta(pagina('costos', h('h1', {}, 'Tus costos reales'),
      h('p', { class: 'muted', style: 'margin:0' }, 'Lo que de verdad te costó cada parte de la remodelación, por pie², en tus casas terminadas (A la venta, Vendida o Para rentar). Sale solo de los gastos que anotas. Cuando analizas una casa nueva, en su Resumen te sugiere cuánto vas a gastar con estos números.'),
      !CR.n ? h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Todavía no hay casas para aprender'),
        h('p', { style: 'margin:0' }, 'Para empezar necesitas al menos una casa terminada con sus pies² y sus gastos de remodelación anotados.'),
        h('ol', { class: 'stack', style: 'gap:4px;margin:0;padding-left:22px' }, h('li', {}, 'En ', h('a', { href: '#propiedades' }, 'Propiedades'), ' agrega las casas que ya remodelaste (ponles etapa Vendida o A la venta).'),
          h('li', {}, 'Escribe sus pies² en el Resumen de cada casa.'), h('li', {}, 'Anota sus gastos de remodelación con su categoría (cocina, baños, pisos…).'))) : null,
      CR.n ? h('div', { class: 'tiles' },
        tile('Casas usadas', String(CR.n), CR.n < 3 ? 'Con pocas casas, tómalo como guía' : 'Entre más casas, más exacto'),
        tile('Remodelación por pie²', dinero2(CR.ppf), 'mediana de tus casas'),
        tile('Mantener por mes', CR.mantMes ? dinero(CR.mantMes) : '—', CR.meses ? `intereses, seguro, servicios · ${Math.round(CR.meses * 10) / 10} meses en promedio` : 'intereses, seguro, servicios'),
        tile('Venta: comisiones y cierre', CR.ventaPct ? `${Math.round(CR.ventaPct * 10) / 10}%` : '—', CR.compraPct ? `Cierre de compra ${Math.round(CR.compraPct * 10) / 10}%` : 'del precio de venta')) : null,
      CR.n ? h('section', { class: 'card', style: 'padding:0' },
        h('div', { class: 'row between', style: 'padding:16px 16px 4px;flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'Por categoría'),
          h('label', { class: 'row small', style: 'gap:8px;font-weight:600' }, 'Calcular para', ft2In, 'pie²')),
        h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Categoría', 'Casas que lo necesitaron', 'Por pie² (típico)', 'Rango', 'Para esa casa'].map((x, i) => h('th', { class: i >= 2 ? 'num' : null }, x)))), cuerpo, pieTot))) : null,
      casasUI, faltanUI));
  }

  // Tarjeta en el Resumen de una casa: remodelación sugerida con tus costos reales.
  function secCostosReales(ctx, CR) {
    const { f, partidas, msg } = ctx;
    if (!CR || !CR.n) return null;
    if (!['prospecto', 'oferta', 'contrato', 'comprada', 'remodelacion'].includes(f.etapa)) return null;
    const cab = h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', { style: 'margin:0' }, 'Remodelación según tus costos reales'),
      h('a', { href: '#costos', class: 'small' }, `Con ${CR.n} ${CR.n === 1 ? 'casa tuya' : 'casas tuyas'} ›`));
    if (!(+f.ft2 > 0)) return h('section', { class: 'card stack', style: 'gap:8px' }, cab, h('p', { class: 'muted', style: 'margin:0' }, 'Escribe los pies² de esta casa (abajo, en "La casa, la compra y la venta") y aquí te digo cuánto te costaría remodelarla según tus casas anteriores.'));
    const ft2 = +f.ft2;
    const cats = Object.entries(CR.porCat).sort((a, b) => b[1].med * b[1].freq - a[1].med * a[1].freq);
    const yaPart = new Set(partidas.map((p) => p.categoria));
    const filas = cats.map(([c, x]) => {
      const chk = h('input', { type: 'checkbox', checked: yaPart.size ? yaPart.has(c) : x.freq >= 0.5, style: 'width:22px;height:22px', 'aria-label': c });
      const monto = h('input', { type: 'number', min: '0', step: '50', inputmode: 'numeric', value: String(redondea(x.med * ft2)), style: 'width:110px;min-height:38px', 'aria-label': 'Monto de ' + c });
      return { c, x, chk, monto, tr: h('div', { class: 'cr-fila' }, h('label', { class: 'row', style: 'gap:10px;min-width:0' }, chk, h('span', {}, h('span', { style: 'font-weight:600' }, c),
        h('span', { class: 'muted small' }, ` · ${dinero2(x.med)}/pie² · ${x.k} de ${CR.n} casas`))), monto) };
    });
    const contIn = h('input', { type: 'number', min: '0', max: '50', step: '1', value: '10', style: 'width:70px;min-height:38px', 'aria-label': 'Imprevistos (%)' });
    const totalEl = h('div', { class: 'stack', style: 'gap:4px' });
    const calcula = () => { const sub = filas.filter((x) => x.chk.checked).reduce((a, x) => a + (+x.monto.value || 0), 0); const imp = Math.round(sub * (+contIn.value || 0) / 100); return { sub, imp, total: sub + imp }; };
    const pintar = () => { const { sub, imp, total } = calcula();
      rc(totalEl, h('div', { class: 'row between small' }, h('span', {}, 'Lo marcado'), h('span', { class: 'num' }, dinero(sub))),
        h('div', { class: 'row between small' }, h('label', { class: 'row', style: 'gap:6px' }, 'Imprevistos', contIn, '%'), h('span', { class: 'num' }, dinero(imp))),
        h('div', { class: 'row between', style: 'font-weight:700;font-size:20px' }, h('span', {}, 'Remodelación'), h('span', { class: 'num' }, dinero(total))),
        f.arv ? h('div', { class: 'muted small' }, `Con esto, la oferta máxima (regla del ${+(f.regla_pct || 70)}%) sería ${dinero(+f.arv * +(f.regla_pct || 70) / 100 - total)}.`) : null); };
    filas.forEach((x) => { x.chk.addEventListener('change', pintar); x.monto.addEventListener('input', pintar); }); contIn.addEventListener('input', pintar); pintar();
    const bUsar = h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: async () => {
      const { imp, total } = calcula(); const marcadas = filas.filter((x) => x.chk.checked && +x.monto.value > 0);
      if (!marcadas.length) { rc(msg, aviso('Marca al menos una categoría.', true)); window.scrollTo(0, 0); return; }
      if (partidas.some((p) => +p.estimado > 0) && !confirm(`Esto cambia el presupuesto de remodelación de la casa por ${dinero(total)}. ¿Seguir?`)) return;
      bUsar.disabled = true; rc(msg);
      try {
        const nuevas = marcadas.map((x) => ({ flip_id: f.id, categoria: x.c, estimado: +x.monto.value }));
        if (imp) nuevas.push({ flip_id: f.id, categoria: 'Imprevistos', estimado: imp });
        await q(sb.from('flip_partidas').upsert(nuevas, { onConflict: 'flip_id,categoria' }));
        const quitar = partidas.filter((p) => !nuevas.some((n) => n.categoria === p.categoria)).map((p) => p.categoria);
        if (quitar.length) await q(sb.from('flip_partidas').delete().eq('flip_id', f.id).in('categoria', quitar));
        const cambios = { rehab_estimado: total };
        if (!(+f.mantener_mensual > 0) && CR.mantMes) cambios.mantener_mensual = Math.round(CR.mantMes);
        await q(sb.from('flips').update(cambios).eq('id', f.id));
        render();
      } catch (err) { console.error(err); bUsar.disabled = false; rc(msg, aviso('No se pudo guardar.', true), detalle(err)); window.scrollTo(0, 0); }
    } }, 'Usar como presupuesto de la obra');
    return h('section', { class: 'card stack' }, cab,
      h('p', { class: 'muted small', style: 'margin:0' }, `Para ${ft2.toLocaleString('en-US')} pie². Ya vienen marcadas las cosas que más de la mitad de tus casas necesitaron; marca o quita según lo que veas en esta casa, y cambia el monto si ya tienes cotización.`),
      h('div', { class: 'stack', style: 'gap:6px' }, filas.map((x) => x.tr)), totalEl,
      h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, bUsar),
      CR.mantMes && !(+f.mantener_mensual > 0) ? h('p', { class: 'muted small', style: 'margin:0' }, `También se llena "Mantener la casa por mes" con ${dinero(CR.mantMes)}, lo que te cuestan tus casas en promedio.`) : null,
      CR.n < 3 ? h('p', { class: 'small', style: 'margin:0;color:var(--warn-ink)' }, 'Todavía son pocas casas: tómalo como guía. Se va haciendo más exacto con cada casa que termines.') : null);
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
