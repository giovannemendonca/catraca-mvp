# F02 Plano

1. `src/auth.js`: `verifyPassword` (scrypt, comparação em tempo constante), `createSession`, `findSessionUser`, cookie `catraca_session` (HttpOnly, SameSite=Lax), middlewares `loadUser`, `requireUser` (visitante → 302 `/login`), `requireRole(role)` (papel errado → 403).
2. `src/views.js`: helpers `esc` (escapa HTML) e `layout` (página HTML mínima com menu conforme o papel).
3. `src/routes/auth.js`: `GET/POST /register` (participante), `GET/POST /login`, `POST /logout`.
4. `src/app.js`: monta `loadUser` e as rotas; `GET /org` exige papel organizador.
5. Testes em `tests/f02-auth.test.js` cobrem cadastro, login, logout, 403 e redirecionamento.
