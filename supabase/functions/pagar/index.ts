// Arso Group · Función "pagar" (Supabase Edge Function)
// Calcula lo que debe el inquilino que la llama (renta, cargos por atraso y servicios), le suma el fee
// del método que eligió y abre el pago en Stripe por ese monto exacto.
// El monto lo calcula este servidor; el navegador solo dice "tarjeta" o "banco".
// Necesita el secreto STRIPE_SECRET_KEY en Supabase › Edge Functions › Secrets. Ver GUIA.md, "Pagos en línea".
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// ---------- Fechas (zona de Arizona, igual que el portal) ----------
const TZ = "America/Phoenix";
const isoPhx = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const r2 = (n: number) => Math.round((+n || 0) * 100) / 100;
const centavos = (n: number) => Math.round(r2(n) * 100);
const sumaDias = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const entreDias = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
function venceRenta(mes: string, dia: number) {
  const [y, m] = mes.split("-").map(Number); const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return mes.slice(0, 8) + String(Math.min(+dia || 1, ultimo)).padStart(2, "0");
}

// ---------- Mismo cálculo que app.js (mesesCobro, estadoMes, repartirPago) ----------
// deno-lint-ignore no-explicit-any
type Fila = any;
function calcularRenta(inq: Fila, pagos: Fila[], hoy: string) {
  const fechaDePago = (p: Fila) => p.fecha || (p.registrado ? isoPhx(new Date(p.registrado)) : hoy);
  const ordenPagos = (a: Fila, b: Fila) => fechaDePago(a).localeCompare(fechaDePago(b)) || String(a.registrado || "").localeCompare(String(b.registrado || ""));
  const esLiquidado = (p: Fila) => p.liquidado !== false;
  const tieneCargos = inq.dias_gracia != null;
  const cargoAtraso = (vence: string, al: string) => {
    if (!tieneCargos || !(+inq.cargo_tardio || +inq.cargo_diario)) return 0;
    const dias = entreDias(sumaDias(vence, +inq.dias_gracia || 0), al);
    return dias < 0 ? 0 : r2((+inq.cargo_tardio || 0) + (+inq.cargo_diario || 0) * dias);
  };
  const meses: string[] = [];
  if (+inq.renta > 0) {
    const actual = hoy.slice(0, 8) + "01", alta = inq.creado ? isoPhx(new Date(inq.creado)) : "";
    const [ya, ma] = actual.split("-").map(Number);
    for (let k = 11; k >= 0; k--) {
      const d = new Date(Date.UTC(ya, ma - 1 - k, 1));
      const mes = d.toISOString().slice(0, 8) + "01";
      const vence = venceRenta(mes, inq.dia_pago);
      if (alta && vence < alta) continue;
      if (inq.contrato_inicio && inq.contrato_inicio > vence) continue;
      if (inq.contrato_fin && inq.contrato_fin < mes) continue;
      meses.push(mes);
    }
  }
  const filas: { mes: string; monto: number; cargo: number; liquidado: boolean }[] = [];
  for (const mes of meses) {
    const vence = venceRenta(mes, inq.dia_pago), renta = +inq.renta;
    const del = pagos.filter((p) => p.mes === mes).sort(ordenPagos);
    if (del.some(esLiquidado)) continue;
    const abonado = r2(del.reduce((a, p) => a + (+p.monto || 0), 0)), cargoPagado = r2(del.reduce((a, p) => a + (+p.cargo || 0), 0));
    let acum = 0, cubierta: string | null = null;
    for (const p of del) { acum += (+p.monto || 0) - (+p.cargo || 0); if (acum >= renta - 0.005) { cubierta = fechaDePago(p); break; } }
    const cargo = cargoAtraso(vence, cubierta && cubierta < hoy ? cubierta : hoy);
    // Lo que falta del mes = renta + cargo − abonado (igual que el total que ve el inquilino).
    const necesita = r2(Math.max(0, renta + cargo - abonado));
    if (necesita <= 0.005) continue;
    filas.push({ mes, monto: necesita, cargo: r2(Math.min(necesita, Math.max(0, cargo - cargoPagado))), liquidado: true });
  }
  return filas;
}
function calcularServicios(cobros: Fila[], pagosServ: Fila[]) {
  return cobros
    .slice().sort((a, b) => a.vence.localeCompare(b.vence) || a.periodo.localeCompare(b.periodo) || (a.id - b.id))
    .map((c) => ({ cobro_id: c.id, monto: r2(Math.max(0, +c.monto - r2(pagosServ.filter((p) => p.cobro_id === c.id).reduce((a, p) => a + (+p.monto || 0), 0)))) }))
    .filter((x) => x.monto > 0.005);
}
function feeDe(metodo: string, deuda: number, cfg: Fila) {
  if (metodo === "tarjeta") return r2(deuda * (+cfg.pct_tarjeta || 0) / 100);
  return r2(Math.min(deuda * (+cfg.pct_banco || 0) / 100, +cfg.tope_banco || 0));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "método" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const claveStripe = Deno.env.get("STRIPE_SECRET_KEY");
    if (!claveStripe) return responder({ error: "falta_stripe" }, 500);
    const auth = req.headers.get("Authorization") || "";
    const usuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: quien } = await usuario.auth.getUser();
    const correo = quien?.user?.email?.toLowerCase();
    if (!correo) return responder({ error: "sesion" }, 401);

    const { metodo, idioma } = await req.json().catch(() => ({}));
    if (metodo !== "tarjeta" && metodo !== "banco") return responder({ error: "metodo" }, 400);

    const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: inq } = await db.from("inquilinos").select("*").eq("email", correo).eq("activo", true).maybeSingle();
    if (!inq) return responder({ error: "inquilino" }, 403);
    const { data: cfg } = await db.from("pago_config").select("*").eq("id", 1).maybeSingle();
    if (!cfg?.online) return responder({ error: "apagado" }, 400);
    const { data: avisos } = await db.from("avisos_config").select("portal_url").eq("id", 1).maybeSingle();
    const portal = String(avisos?.portal_url || "").replace(/[#?].*$/, "");
    if (!/^https:\/\//.test(portal)) return responder({ error: "portal_url" }, 500);

    // No abrir otro si ya hay un pago con cuenta bancaria en proceso.
    const { data: enProceso } = await db.from("pagos_online").select("id").eq("inquilino_id", inq.id).eq("estado", "procesando").limit(1);
    if (enProceso?.length) return responder({ error: "en_proceso" }, 409);

    const hoy = isoPhx(new Date());
    const desde = (() => { const [y, m] = hoy.split("-").map(Number); return new Date(Date.UTC(y, m - 12, 1)).toISOString().slice(0, 10); })();
    const { data: pagos } = await db.from("pagos").select("*").eq("inquilino_id", inq.id).gte("mes", desde);
    const { data: cobros } = await db.from("servicio_cobros").select("*").eq("inquilino_id", inq.id);
    const { data: pagosServ } = await db.from("servicio_pagos").select("*").eq("inquilino_id", inq.id);
    const renta = calcularRenta(inq, pagos || [], hoy);
    const servicios = calcularServicios(cobros || [], pagosServ || []);
    const deuda = r2(renta.reduce((a, x) => a + x.monto, 0) + servicios.reduce((a, x) => a + x.monto, 0));
    if (deuda < 1) return responder({ error: "nada" }, 400);
    const fee = feeDe(metodo, deuda, cfg);
    const total = r2(deuda + fee);

    const { data: fila, error: e1 } = await db.from("pagos_online")
      .insert({ inquilino_id: inq.id, metodo, deuda, fee, total, detalle: { renta, servicios } }).select("id").single();
    if (e1) throw e1;

    const en = idioma === "en";
    const stripe = new Stripe(claveStripe);
    // Cierra los pagos que dejó abiertos antes, para que no pueda pagar dos veces lo mismo.
    const { data: abiertos } = await db.from("pagos_online").select("id,sesion").eq("inquilino_id", inq.id).eq("estado", "abierto").neq("id", fila.id);
    for (const a of abiertos || []) {
      if (a.sesion) { try { await stripe.checkout.sessions.expire(a.sesion); } catch (_) { /* ya vencida o pagada */ } }
    }
    const lineas = [{ price_data: { currency: "usd", unit_amount: centavos(deuda),
      product_data: { name: en ? "Rent and charges" : "Renta y cargos", description: [inq.propiedad, inq.unidad && (en ? "Unit " : "Unidad ") + inq.unidad].filter(Boolean).join(" · ") || undefined } }, quantity: 1 }];
    if (fee > 0) lineas.push({ price_data: { currency: "usd", unit_amount: centavos(fee),
      product_data: { name: metodo === "tarjeta" ? (en ? "Card processing fee" : "Cargo por pago con tarjeta") : (en ? "Bank payment fee" : "Cargo por pago con cuenta bancaria"), description: undefined } }, quantity: 1 });
    const sesion = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: metodo === "tarjeta" ? ["card"] : ["us_bank_account"],
      line_items: lineas,
      customer_email: correo,
      client_reference_id: fila.id,
      metadata: { pago_online: fila.id, inquilino: inq.id },
      payment_intent_data: { metadata: { pago_online: fila.id, inquilino: inq.id }, description: `Arso Group · ${inq.nombre} · ${inq.propiedad || ""}` },
      locale: en ? "en" : "es",
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      success_url: portal + "#pago/listo",
      cancel_url: portal + "#",
    });
    await db.from("pagos_online").update({ sesion: sesion.id }).eq("id", fila.id);
    return responder({ url: sesion.url });
  } catch (e) {
    console.error(e);
    return responder({ error: "fallo", detalle: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
