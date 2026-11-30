// Sanitizador por allowlist para o HTML dos artigos do blog.
//
// Qualquer usuário logado pode publicar no blog, e o conteúdo é renderizado
// com dangerouslySetInnerHTML. Sem isto, um <img onerror=...> enviado direto
// pela API rodaria JavaScript no domínio de vendas (roubo de sessão, troca do
// link de checkout por um falso, etc.).
//
// Usa DOMParser (documento inerte: nada executa durante o parse) e mantém só
// as tags/atributos que o editor TipTap produz.

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'sub', 'sup', 'small',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'span',
  'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

const ALLOWED_ATTRS = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  th: ['colspan', 'rowspan'],
  td: ['colspan', 'rowspan'],
  ol: ['start'],
};

const SAFE_URL = /^(https?:|mailto:|\/(?!\/)|#)/i;
const SAFE_IMG = /^(https?:|\/(?!\/)|data:image\/(png|jpe?g|gif|webp);base64,)/i;

function cleanNode(node, doc) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) continue; // texto
    if (child.nodeType !== 1) { child.remove(); continue; } // comentários etc.

    const tag = child.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      // tags de "conteúdo perigoso" somem com tudo; as demais são desembrulhadas
      if (['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'form', 'textarea', 'select'].includes(tag)) {
        child.remove();
      } else {
        cleanNode(child, doc);
        child.replaceWith(...Array.from(child.childNodes));
      }
      continue;
    }

    const allowed = ALLOWED_ATTRS[tag] || [];
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      if (!allowed.includes(name)) { child.removeAttribute(attr.name); continue; }
      if (name === 'href' && !SAFE_URL.test(value)) child.removeAttribute(attr.name);
      if (name === 'src' && !SAFE_IMG.test(value)) child.removeAttribute(attr.name);
    }

    if (tag === 'a') {
      child.setAttribute('rel', 'nofollow noopener noreferrer ugc');
      child.setAttribute('target', '_blank');
    }
    if (tag === 'img') child.setAttribute('loading', 'lazy');

    cleanNode(child, doc);
  }
}

export function sanitizeHtml(html) {
  if (!html || typeof window === 'undefined' || typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(`<body>${String(html)}</body>`, 'text/html');
  cleanNode(doc.body, doc);
  return doc.body.innerHTML;
}

export default sanitizeHtml;
