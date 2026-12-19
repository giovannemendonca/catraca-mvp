# F04 Plano

1. `src/events.js`: `parseEventInput` (validação e conversão), `createEvent`, `listOwnEvents`, `getOwnEvent` (undefined se o dono for outro), `updateEvent` (bloqueia cancelado e lotação abaixo das ocupadas), `publishEvent` (só rascunho com data futura), `occupiedCount` (R05).
2. `src/routes/organizer.js`: router montado em `/org` com `requireRole('organizer')`. Rotas: `GET /org` (lista), `GET /org/events/new`, `POST /org/events`, `GET /org/events/:id` (gestão), `POST /org/events/:id` (edição), `POST /org/events/:id/publish`. Evento inexistente ou de outro dono → 404.
3. `src/app.js`: troca a rota placeholder de F02 pelo router.
4. Testes em `tests/f04-eventos.test.js` cobrindo A04.1 a A04.4 com banco em memória e sessões reais.
