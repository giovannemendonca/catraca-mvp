# F02 Contas, sessão e papéis

Provê: cadastro de participante (nome, e-mail, senha), login e logout por sessão em cookie, papéis `organizer` e `participant`, middleware `loadUser`, `requireUser` e `requireRole`, e a rota `/org` (área de organizador, ainda vazia).
Consome: F01 (tabelas `users` e `sessions`, usuários da seed).
Regras citadas: R09 (cadastro, entrar, sair), R13 (área de organizador: participante 403, visitante redireciona ao login, organizador entra com credenciais da seed).

Critérios de aceite:
- A02.1: participante se cadastra, entra e sai (R09).
- A02.2: participante em `/org` recebe 403; visitante recebe redirecionamento para `/login` (R13).
- A02.3: organizador A e B entram com as credenciais da seed e acessam `/org` (R13).
- Cross X1 (F01→F02): a seed de F01 é o que o login usa.
- Cross X3 (F02→F04): `res.locals.user` identifica o dono por `user.id` para F04.
