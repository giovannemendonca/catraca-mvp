# F03 Plano

1. `src/gateway.js`:
   - `validateCardNumber(raw)`: remove espaços e hífens; aceita somente 16 dígitos; devolve `{ok, last4}`.
   - `decide(last4)`: tabela R08 → `{approve, minMs, maxMs}`.
   - `resolveTicket(db, ticketId, approve)`: `UPDATE tickets SET status=... WHERE id=? AND status='pending'`. Se o ingresso já foi cancelado ou estornado, nada muda.
   - `createGateway({db, scale, random})`: `submit(ticketId, last4)` agenda com `setTimeout` (atraso = intervalo × `scale`) e retorna sem esperar. `scale` é 1 em produção e menor em testes.
   - `resumePending(db, gateway)`: reagenda os ingressos `pending` ao subir o servidor, já que timers não sobrevivem a reinício.
2. Testes em `tests/f03-gateway.test.js`: validação de cartão, tabela de decisões, transições, não-alteração de status fora de `pending`, e atraso real com `scale=1` para 0001 (2–5 s) e checagem do intervalo sem espera longa.
