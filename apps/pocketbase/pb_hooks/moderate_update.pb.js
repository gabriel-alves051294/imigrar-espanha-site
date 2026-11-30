/// <reference path="../pb_data/types.d.ts" />
//
// Fecha brechas da moderação (auditoria 2026-11-30):
//  - Antes, só a CRIAÇÃO passava pela OpenAI. Bastava publicar algo neutro e
//    depois EDITAR para spam/golpe/ofensa. Agora edições também são moderadas.
//  - blog_posts não tinha moderação nenhuma e o HTML era renderizado cru
//    (XSS). Agora: moderação + sanitização no create e no update.
//  - Contador de views do blog: rota server-side (o update direto pelo
//    visitante é bloqueado pelas regras novas).

// ── POSTS (fórum) — update ───────────────────────────────────────────
onRecordUpdateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    const o = e.record.original();
    const text = ((e.record.get("title") || "") + " " + (e.record.get("content") || "")).trim();
    const before = ((o.get("title") || "") + " " + (o.get("content") || "")).trim();
    if (!text) throw new BadRequestError("Conteúdo não pode estar vazio");
    if (text.length > 8000) throw new BadRequestError("Conteúdo excede o limite de 8000 caracteres");
    if (text !== before) sec.moderate(text, e.record.get("author"), "Conteúdo bloqueado pela moderação automática");
    e.next();
}, "posts");

// ── REPLIES — update ─────────────────────────────────────────────────
onRecordUpdateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    const text = (e.record.get("content") || "").trim();
    if (!text) throw new BadRequestError("Resposta não pode estar vazia");
    if (text.length > 8000) throw new BadRequestError("Resposta excede o limite de 8000 caracteres");
    if (text !== (e.record.original().get("content") || "").trim()) sec.moderate(text, e.record.get("author"), "Resposta bloqueada pela moderação automática");
    e.next();
}, "replies");

// ── CHAT — update ────────────────────────────────────────────────────
onRecordUpdateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    const text = (e.record.get("content") || "").trim();
    if (!text) throw new BadRequestError("Mensagem não pode estar vazia");
    if (text.length > 1000) throw new BadRequestError("Mensagem excede 1000 caracteres");
    if (text !== (e.record.original().get("content") || "").trim()) sec.moderate(text, e.record.get("author"), "Mensagem bloqueada pela moderação automática");
    e.next();
}, "chat_messages");

// ── BLOG COMMENTS — update ───────────────────────────────────────────
onRecordUpdateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    const text = (e.record.get("content") || "").trim();
    if (!text) throw new BadRequestError("Comentário não pode estar vazio");
    if (text.length > 8000) throw new BadRequestError("Comentário excede o limite de 8000 caracteres");
    if (text !== (e.record.original().get("content") || "").trim()) sec.moderate(text, e.record.get("author"), "Comentário bloqueado pela moderação automática");
    e.next();
}, "blog_comments");

// ── BLOG POSTS — create ──────────────────────────────────────────────
onRecordCreateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    e.record.set("content", sec.sanitizeHtml(e.record.get("content")));
    const text = ((e.record.get("title") || "") + " " + (e.record.get("excerpt") || "") + " " + sec.stripTags(e.record.get("content"))).trim();
    if (!text) throw new BadRequestError("Artigo não pode estar vazio");
    sec.moderate(text.slice(0, 20000), e.record.get("author"), "Artigo bloqueado pela moderação automática");
    e.next();
}, "blog_posts");

// ── BLOG POSTS — update ──────────────────────────────────────────────
onRecordUpdateRequest((e) => {
    const sec = require(`${__hooks}/_security_utils.js`);
    e.record.set("content", sec.sanitizeHtml(e.record.get("content")));
    const o = e.record.original();
    const text = ((e.record.get("title") || "") + " " + (e.record.get("excerpt") || "") + " " + sec.stripTags(e.record.get("content"))).trim();
    const before = ((o.get("title") || "") + " " + (o.get("excerpt") || "") + " " + sec.stripTags(o.get("content"))).trim();
    if (!text) throw new BadRequestError("Artigo não pode estar vazio");
    if (text !== before) sec.moderate(text.slice(0, 20000), e.record.get("author"), "Artigo bloqueado pela moderação automática");
    e.next();
}, "blog_posts");

// ── BLOG POSTS — contador de visualizações ───────────────────────────
routerAdd("POST", "/api/blog/{id}/view", (e) => {
    const id = e.request.pathValue("id");
    if (!/^[a-z0-9]{15}$/.test(id || "")) return e.json(400, { error: "id inválido" });
    try {
        $app.db()
            .newQuery("UPDATE blog_posts SET views = COALESCE(views, 0) + 1 WHERE id = {:id}")
            .bind({ id: id })
            .execute();
    } catch (err) {
        return e.json(500, { error: "falha ao contar visualização" });
    }
    return e.json(200, { ok: true });
});
