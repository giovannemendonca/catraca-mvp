# F03 Gateway simulado

Provê: módulo `src/gateway.js` com (a) validação do número do cartão (16 dígitos), (b) decisão pelo final do cartão conforme R08, (c) submissão assíncrona que resolve o ingresso `pending` para `confirmed` ou `declined` após o atraso simulado, (d) reenfileiramento dos pendentes na subida do servidor.
Consome: F01 (tabela `tickets` com status e `card_last4`).
Regras citadas: R08 (tabela de decisões e atrasos), R06 (a resposta da compra não espera o gateway), R10 (transições de status).

Tabela (R08): final 0001 aprova em 2–5 s; 0002 recusa 2–5 s; 0003 aprova 30–40 s; 0004 recusa 30–40 s; outro final recusa 2–5 s.

Critérios de aceite:
- A03.1: cartão sem exatamente 16 dígitos é rejeitado por `validateCardNumber` antes de qualquer criação (R08).
- A03.2: final 0001 → `confirmed` em 2–5 s; 0004 → `declined` em 30–40 s (R08, R10).
- A03.3: `submit` retorna imediatamente, sem esperar a resolução (R06).
- Cross X2 (F01→F03): a atualização de status usa a tabela `tickets` de F01 e só altera ingressos ainda `pending` (R10).
