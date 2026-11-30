// Módulo compartilhado (NÃO é auto-carregado: não termina em .pb.js).
// Uso dentro de um handler:  const sec = require(`${__hooks}/_security_utils.js`);
//
// require() dentro do handler é o padrão oficial do PocketBase JSVM para
// compartilhar código entre callbacks (evita o problema de closure da v0.38).

module.exports = {
    // Mesma regra do moderate.pb.js: FAIL-CLOSED, strike no perfil, ban ao atingir o limite.
    moderate: (text, profileId, blockedMsg) => {
        const STRICT_THRESHOLD = (function () { const r = $os.getenv("MOD_STRICT_THRESHOLD"); const n = r ? Number(r) : 0.50; return isNaN(n) ? 0.50 : n; })();
        const MAX_STRIKES = (function () { const r = $os.getenv("MOD_MAX_STRIKES"); const n = r ? parseInt(r, 10) : 3; return isNaN(n) || n <= 0 ? 3 : n; })();
        const MODEL = $os.getenv("OPENAI_MOD_MODEL") || "omni-moderation-latest";

        let profile = null;
        if (profileId) {
            try { profile = $app.findRecordById("profiles", profileId); } catch (er) { profile = null; }
            if (profile && profile.get("is_banned")) throw new BadRequestError("Sua conta foi banida pela moderação");
        }

        if (($os.getenv("MODERATION_ENABLED") || "true").toLowerCase() === "false") return;

        const key = ($os.getenv("OPENAI_API_KEY") || "").replace(/[\x00-\x1F\x7F]/g, "").trim();
        if (!key) throw new BadRequestError("Moderação indisponível, tente novamente em instantes");

        let resp;
        try {
            resp = $http.send({
                url: "https://api.openai.com/v1/moderations",
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
                body: JSON.stringify({ model: MODEL, input: text }),
                timeout: 8,
            });
        } catch (er) { throw new BadRequestError("Moderação indisponível, tente novamente em instantes"); }
        if (resp.statusCode !== 200) throw new BadRequestError("Moderação indisponível, tente novamente em instantes");

        const results = (resp.json || {}).results || [];
        if (!results.length) throw new BadRequestError("Moderação indisponível, tente novamente em instantes");

        const r0 = results[0];
        const scores = r0.category_scores || {};
        let maxScore = 0;
        for (const k in scores) { const v = Number(scores[k]) || 0; if (v > maxScore) maxScore = v; }
        const score = r0.flagged === true ? Math.max(maxScore, STRICT_THRESHOLD) : maxScore;

        if (score >= STRICT_THRESHOLD) {
            if (profile) {
                const next = (profile.get("toxic_strikes") || 0) + 1;
                profile.set("toxic_strikes", next);
                if (next >= MAX_STRIKES) profile.set("is_banned", true);
                try { $app.save(profile); } catch (er) {}
            }
            throw new BadRequestError(blockedMsg || "Conteúdo bloqueado pela moderação automática");
        }
    },

    // Defesa em profundidade contra XSS no HTML do blog (o frontend também
    // sanitiza com allowlist antes de renderizar).
    sanitizeHtml: (html) => {
        let s = String(html || "");
        // remove elementos perigosos inteiros (com conteúdo)
        s = s.replace(/<\s*(script|style|iframe|frame|frameset|object|embed|applet|form|base|meta|link|svg|math|template|noscript)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
        // remove tags perigosas soltas / auto-fechadas
        s = s.replace(/<\s*\/?\s*(script|style|iframe|frame|frameset|object|embed|applet|form|input|button|textarea|select|base|meta|link|svg|math|template|noscript)\b[^>]*>/gi, "");
        // remove handlers de evento (onclick=, onerror=...)
        s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
        // neutraliza URLs javascript:/vbscript:/data: (exceto imagens data:image)
        s = s.replace(/\s(href|src|xlink:href|action|formaction)\s*=\s*("|')?\s*(javascript|vbscript|data(?!:image\/(png|jpe?g|gif|webp);))\s*:[^"'\s>]*\2?/gi, ' $1="#"');
        // remove atributos style (evita overlays falsos por CSS)
        s = s.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, "");
        return s;
    },

    stripTags: (html) => String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
};
