/// <reference path="../pb_data/types.d.ts" />
//
// Endurecimento de segurança das regras de API (auditoria 2026-11-30).
//
// Problemas corrigidos:
//  1. profiles.updateRule permitia ao dono alterar QUALQUER campo, inclusive
//     has_purchased (vira "Cidadão Europeu"), points, toxic_strikes e is_banned
//     (um usuário banido podia se desbanir sozinho).
//  2. profiles.createRule permitia criar perfis extras arbitrários. Perfis são
//     criados só pelo hook sync_profile (server-side), então o create via API
//     fica restrito a superusers.
//  3. createRule de posts/replies/chat/blog/comentários/imagens não conferia o
//     autor: era possível publicar em nome de outra pessoa (e fazer a
//     moderação aplicar strikes/ban na vítima).
//  4. updateRule permitia trocar o autor e mexer em contadores
//     (replies_count, views).
//  5. Qualquer usuário logado podia criar categorias do fórum.
//  6. toxic_strikes / is_banned ficavam públicos na API — agora são "hidden"
//     (continuam acessíveis para hooks e superusers).
//  7. Alerta de login novo para superusers estava desligado — reativado.

migrate((app) => {
    const OWNER_BODY = (field) =>
        "(@request.body." + field + ":isset = false || @request.body." + field + " = @request.auth.id)";

    // ── profiles ────────────────────────────────────────────────────
    const profiles = app.findCollectionByNameOrId("profiles");
    profiles.createRule = null; // só hooks/superusers
    profiles.updateRule =
        "id = @request.auth.id" +
        " && @request.body.has_purchased:isset = false" +
        " && @request.body.points:isset = false" +
        " && @request.body.toxic_strikes:isset = false" +
        " && @request.body.is_banned:isset = false";
    for (const name of ["toxic_strikes", "is_banned"]) {
        const f = profiles.fields.getByName(name);
        if (f) f.hidden = true;
    }
    app.save(profiles);

    // ── coleções com campo "author" ─────────────────────────────────
    const authored = {
        posts: ["replies_count"],
        replies: [],
        chat_messages: [],
        blog_posts: ["views"],
        blog_comments: [],
    };
    for (const name in authored) {
        const c = app.findCollectionByNameOrId(name);
        const locked = authored[name]
            .map((f) => " && @request.body." + f + ":isset = false")
            .join("");
        c.createRule = "@request.auth.id != '' && @request.body.author = @request.auth.id" + locked;
        c.updateRule = "author.id = @request.auth.id && " + OWNER_BODY("author") + locked;
        app.save(c);
    }

    // ── images (campo "uploader") ───────────────────────────────────
    const images = app.findCollectionByNameOrId("images");
    images.createRule = "@request.auth.id != '' && @request.body.uploader = @request.auth.id";
    images.updateRule = "uploader.id = @request.auth.id && " + OWNER_BODY("uploader");
    app.save(images);

    // ── categories: só superuser cria/edita/apaga ───────────────────
    const categories = app.findCollectionByNameOrId("categories");
    categories.createRule = null;
    categories.updateRule = null;
    categories.deleteRule = null;
    app.save(categories);

    // ── alerta de novo login para superusers ────────────────────────
    // (best-effort: requer SMTP configurado em Settings > Mail; se o template
    //  tiver sido apagado pela migration antiga, não bloqueia o boot)
    try {
        const superusers = app.findCollectionByNameOrId("_superusers");
        superusers.authAlert.enabled = true;
        app.save(superusers);
    } catch (err) {
        console.log("[security_hardening] não foi possível reativar authAlert de superusers: " + err);
    }
}, (app) => {
    // Rollback deliberadamente no-op: reabrir essas regras reintroduz as falhas.
});
