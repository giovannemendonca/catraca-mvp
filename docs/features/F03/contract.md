# F03 Contrato de avaliação

Pré-requisitos: F01 aplicado; `npm ci`.

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | `validateCardNumber` com 15 dígitos, 17 dígitos, letras e 16 dígitos com hífens | 15, 17 e letras são rejeitados; 16 dígitos (com ou sem hífens) são aceitos com `last4`. (A03.1, R08) |
| C03 | `decide` para finais 0001, 0002, 0003, 0004 e 9999 | 0001 aprova 2000–5000 ms; 0002 recusa 2000–5000; 0003 aprova 30000–40000; 0004 recusa 30000–40000; 9999 recusa 2000–5000. (R08) |
| C04 | `submit` de um ingresso com final 0001, medindo o tempo até `confirmed` | Status vira `confirmed` entre 2 e 5 s. (A03.2, R08) |
| C05 | `submit` com final 0004 | Status vira `declined` entre 30 e 40 s (pode ser verificado com teste de atraso reduzido e leitura do código, `scale`). (A03.2) |
| C06 | `submit` retorna antes da resolução | `submit` retorna em menos de 50 ms com ingresso ainda `pending`. (A03.3, R06) |
| C07 | `resolveTicket` em ingresso `cancelled` ou `refunded` | Status não muda. (R10, X2) |
| C08 | `resumePending` com um ingresso pendente antigo | Ingresso é resolvido após a subida. (R08) |
