# Avaliação F02 — Contas, sessão e papéis

- Data: 2026-12-19
- Commit avaliado: `fcb5ddee95fbe31f25aa73afe3c2052702cfdf29` (branch `feat/f02-contas-sessao`)
- Contrato: `docs/features/F02/contract.md`
- Spec: `docs/features/F02/spec.md`
- Ferramenta: Claude Code, subagente general-purpose
- Modelo do avaliador: Haiku 5.5 (`claude-haiku-5-5`)
- Ambiente: Windows 11, Node v22.23.2. Docker não disponível (nenhum item depende dele).
- App de teste: porta 3102, banco novo `f02-eval.sqlite` na scratchpad da sessão, seed executada antes do start (`npm run seed`). O `npm start` não faz seed automaticamente.

## Veredito global: APROVADO

Todos os itens C01 a C08 têm veredito PASS.

## Itens

### C01 — `npm test`: PASS
- `npm ci`: 174 pacotes instalados, 0 vulnerabilidades, saída 0.
- `npm test` (lint, typecheck e testes unitários), saída 0.
- Testes unitários: 8/8 passam, 0 falhas. Inclui "A02.1", "login com senha errada nao cria sessao", "A02.2", "A02.3" e "senha e armazenada com scrypt".

### C02 — Cadastro com cookie e nome logado: PASS
- `POST /register` (nome, e-mail novo, senha): `HTTP/1.1 302 Found`, `Location: /`, `Set-Cookie: catraca_session=<64 hex>; Path=/; HttpOnly; SameSite=Lax`.
- `GET /` com o cookie: `200 OK`, corpo contém "Avaliador Teste".

### C03 — Logout invalida a sessão: PASS
- `POST /logout` com o cookie: `302 Found`, `Location: /`, `Set-Cookie: catraca_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`.
- `GET /org` com o cookie antigo (já invalidado): `302 Found`, `Location: /login`.
- `GET /org` sem cookie: `302 Found`, `Location: /login`.

### C04 — Login do participante e senha errada: PASS
- `POST /login` com `participante@catraca.test` / `senha-part-123`: `302 Found`, `Location: /`, com `Set-Cookie: catraca_session=...`.
- Senha errada: `401 Unauthorized`, corpo com o formulário de login e a mensagem "E-mail ou senha invalidos.", sem `Set-Cookie`.
- Observação: o contrato não fixa o código do erro. O 401 é aceito como "página de login com erro".

### C05 — Participante em `/org` recebe 403: PASS
- `GET /org` com cookie do participante: `403 Forbidden`, corpo "Acesso negado".

### C06 — Visitante em `/org` é redirecionado: PASS
- `GET /org` sem cookie: `302 Found`, `Location: /login`.

### C07 — Organizadores A e B acessam `/org`: PASS
- `organizador.a@catraca.test` / `senha-org-a-123`: login `302` com cookie; `GET /org` `200 OK`, corpo "Nenhum evento ainda."
- `organizador.b@catraca.test` / `senha-org-b-123`: login `302` com cookie; `GET /org` `200 OK`, corpo "Nenhum evento ainda."

### C08 — Senha com scrypt, nunca em texto puro: PASS
- `src/auth.js` (função `verifyPassword`, linhas 31 a 38): confere o formato `scrypt$salt$hash` com `crypto.scryptSync` e `timingSafeEqual`.
- A geração do hash está em `src/seed.js` (`hashPassword`, `crypto.scryptSync(password, salt, 64)`), que é importada por `src/routes/auth.js` no cadastro. O `auth.js` só verifica; a criação do hash fica em outro arquivo.
- Banco de teste: as 4 linhas de `users.password_hash` começam com `scrypt`, têm 3 partes separadas por `$`, e nenhuma contém a senha em claro (checado por regex sobre `senha-` e `eval-12345`).

## Notas do avaliador
- Não foram feitas alterações de código, spec ou contrato. O único arquivo criado é este relatório.
- O contrato pede `npm start` com `DB_PATH` novo, ou `npm run seed` antes. Foi usado o segundo caminho, pois o start não semeia.
