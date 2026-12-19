'use strict';

/**
 * Escapa texto para HTML.
 * @param {unknown} value
 * @returns {string}
 */
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

/**
 * Monta a pagina padrao com cabecalho conforme o papel do usuario.
 * @param {{title: string, user?: {name: string, role: string} | undefined, body: string}} opts
 * @returns {string}
 */
function layout({ title, user, body }) {
  let nav = '<a href="/">Vitrine</a>';
  if (user) {
    nav += user.role === 'organizer' ? ' | <a href="/org">Meus eventos</a>' : ' | <a href="/meus-ingressos">Meus ingressos</a>';
    nav += ` | <span>Olá, ${esc(user.name)}</span> <form method="post" action="/logout" style="display:inline"><button type="submit">Sair</button></form>`;
  } else {
    nav += ' | <a href="/login">Entrar</a> | <a href="/register">Criar conta</a>';
  }
  return (
    '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">' +
    `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | Catraca</title></head>` +
    `<body><header><strong>Catraca</strong> — ${nav}</header><main>` +
    `<h1>${esc(title)}</h1>${body}</main></body></html>`
  );
}

module.exports = { esc, layout };
