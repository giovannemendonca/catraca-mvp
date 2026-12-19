# F02 Contrato de avaliação

Pré-requisitos: F01 aplicado; `npm ci`; app rodando localmente (`npm start` com `DB_PATH` apontando a um arquivo novo, ou via `npm run seed` antes).

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | `POST /register` com nome, e-mail novo e senha | Resposta 302 para `/` com cookie `catraca_session`; `GET /` logado mostra o nome. (A02.1) |
| C03 | `POST /logout` com o cookie do item C02, depois `GET /org` sem cookie válido | Cookie invalidado (Max-Age=0); `GET /org` redireciona a `/login`. (A02.1) |
| C04 | `POST /login` com `participante@catraca.test` / `senha-part-123` | 302 com cookie. Senha errada retorna a página de login com erro, sem cookie. (A02.1, R09) |
| C05 | Com cookie do participante, `GET /org` | Código 403. (A02.2, R13) |
| C06 | Sem cookie, `GET /org` | 302 para `/login`. (A02.2, R13) |
| C07 | `POST /login` com `organizador.a@catraca.test` / `senha-org-a-123`, depois `GET /org` | 200. Mesmo para organizador B. (A02.3, R13) |
| C08 | Leitura de `src/auth.js` | Senha armazenada com scrypt, nunca em texto puro. (R09) |
