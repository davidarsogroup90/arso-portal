// Arso Group · Función "stripe-webhook" (Supabase Edge Function)
// Stripe la llama cuando un pago se completa, falla o vence. Revisa la firma de Stripe y,
// si el pago llegó, lo anota en el portal (pagos de renta y de servicios) una sola vez.
// Necesita los secretos STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET. Al crearla, apaga "Verify JWT".
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("método", { status: 405 });
  const claveStripe = Deno.env.get("STRIPE_SECRET_KEY"), secreto = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!claveStripe || !secreto) return new Response("faltan secretos", { status: 500 });
  const stripe = new Stripe(claveStripe);

  let evento: Stripe.Event;
  try {
    const cuerpo = await req.text();
    evento = await stripe.webhooks.constructEventAsync(cuerpo, req.headers.get("stripe-signature") || "", secreto, undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) {
    console.error("Firma inválida", e);
    return new Response("firma inválida", { status: 400 });
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const sesion = evento.data.object as Stripe.Checkout.Session;
  const id = sesion?.metadata?.pago_online;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return new Response("sin pago_online", { status: 200 });

  // El pago debe ser el que abrió el portal: misma sesión y mismo total.
  const { data: po } = await db.from("pagos_online").select("*").eq("id", id).maybeSingle();
  if (!po || (po.sesion && po.sesion !== sesion.id)) return new Response("no coincide", { status: 200 });
  if (sesion.amount_total != null && sesion.amount_total !== Math.round(+po.total * 100)) {
    console.error("Total distinto", id, sesion.amount_total, po.total);
    return new Response("total distinto", { status: 200 });
  }

  try {
    switch (evento.type) {
      case "checkout.session.completed":
        if (sesion.payment_status === "paid") await aplicar(id);
        else await db.from("pagos_online").update({ estado: "procesando" }).eq("id", id).in("estado", ["abierto"]);
        break;
      case "checkout.session.async_payment_succeeded":
        await aplicar(id);
        break;
      case "checkout.session.async_payment_failed":
        await db.from("pagos_online").update({ estado: "fallido" }).eq("id", id).in("estado", ["abierto", "procesando"]);
        break;
      case "checkout.session.expired":
        await db.from("pagos_online").update({ estado: "vencido" }).eq("id", id).eq("estado", "abierto");
        break;
    }
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });   // Stripe lo vuelve a intentar
  }
  return new Response("ok", { status: 200 });

  async function aplicar(pid: string) {
    const { error } = await db.rpc("aplicar_pago_online", { p_id: pid });
    if (error) throw error;
  }
});
