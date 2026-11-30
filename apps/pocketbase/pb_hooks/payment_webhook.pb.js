/// <reference path="../pb_data/types.d.ts" />
//
// Webhook de pagamento — POST /api/webhooks/payment
//
// Body esperado (JSON):
//   {
//     "email": "user@example.com",
//     "event": "approved" | "refunded" | "chargeback"
//   }
//
// Header obrigatorio:
//   X-Webhook-Secret: <valor do env PAYMENT_WEBHOOK_SECRET>
//
// Setar segredo:
//   flyctl secrets set PAYMENT_WEBHOOK_SECRET=<aleatorio-32-chars> -a imigrar-espanha-pb
//
// Comportamento:
//   approved             → profile.has_purchased = true
//   refunded|chargeback  → profile.has_purchased = false
//
// Resposta:
//   200 { ok:true, profileId, has_purchased }
//   401 secret invalido
//   400 payload malformado
//   404 user/profile nao encontrado pelo email

//
// Compatível também com o Webhook 2.0 nativo da Hotmart:
//   header  X-HOTMART-HOTTOK: <hottok da sua conta>  (setar o mesmo valor em PAYMENT_WEBHOOK_SECRET)
//   body    { "event": "PURCHASE_APPROVED" | "PURCHASE_COMPLETE" | "PURCHASE_REFUNDED" |
//             "PURCHASE_CHARGEBACK" | "PURCHASE_PROTEST", "data": { "buyer": { "email": "..." } } }

routerAdd("POST", "/api/webhooks/payment", (e) => {
    // ─── Auth (comparação em tempo constante) ────────────────
    const expected = ($os.getenv("PAYMENT_WEBHOOK_SECRET") || "").trim();
    const received = (e.request.header.get("X-Webhook-Secret") || e.request.header.get("X-HOTMART-HOTTOK") || "").trim();
    if (!expected) {
        return e.json(500, { error: "webhook nao configurado" });
    }
    let diff = expected.length ^ received.length;
    for (let i = 0; i < expected.length; i++) {
        diff |= expected.charCodeAt(i) ^ (received.charCodeAt(i) || 0);
    }
    if (diff !== 0) {
        return e.json(401, { error: "nao autorizado" });
    }

    // ─── Parse body ──────────────────────────────────────────
    let body;
    try {
        body = $apis.requestInfo(e).body || {};
    } catch (err) {
        return e.json(400, { error: "body invalido" });
    }
    const data = body.data || {};
    const email = String(body.email || (data.buyer && data.buyer.email) || "").trim().toLowerCase();
    const rawEvent = String(body.event || "").trim().toLowerCase();
    const MAP = {
        approved: "approved", purchase_approved: "approved", purchase_complete: "approved",
        refunded: "refunded", purchase_refunded: "refunded",
        chargeback: "chargeback", purchase_chargeback: "chargeback", purchase_protest: "chargeback",
    };
    const event = MAP[rawEvent];
    if (!email || !rawEvent) {
        return e.json(400, { error: "email e event sao obrigatorios" });
    }
    if (!event) {
        // Evento que não nos interessa (ex.: PURCHASE_BILLET_PRINTED) — 200 para a Hotmart não reenviar.
        return e.json(200, { ok: true, ignored: rawEvent });
    }

    // ─── Localiza user pelo email ────────────────────────────
    // Comprador que ainda não criou conta na comunidade: responde 200 (sem
    // revelar se o e-mail existe) para a plataforma não ficar reenviando.
    let user;
    try {
        user = $app.findFirstRecordByFilter("users", "email = {:e}", { e: email });
    } catch (err) {
        console.log("[payment_webhook] sem conta para o comprador, event=" + event);
        return e.json(200, { ok: true, matched: false });
    }

    // ─── Localiza profile (mesmo id do user) ─────────────────
    let profile;
    try {
        profile = $app.findRecordById("profiles", user.id);
    } catch (err) {
        return e.json(200, { ok: true, matched: false });
    }

    // ─── Aplica flag ─────────────────────────────────────────
    const newValue = event === "approved";
    profile.set("has_purchased", newValue);

    try {
        $app.save(profile);
    } catch (err) {
        return e.json(500, { error: "falha ao salvar" });
    }

    console.log("[payment_webhook] profile=" + profile.id + " event=" + event + " has_purchased=" + newValue);

    return e.json(200, { ok: true, matched: true, event: event });
});
