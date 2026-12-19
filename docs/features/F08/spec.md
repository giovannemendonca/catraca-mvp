# F08 API de parceiros

Provê: `GET /api/partner/events`, `POST /api/partner/events/{eventId}/purchases` e `GET /api/partner/tickets/{ticketId}`, com `X-Api-Key` obrigatório (401 `unauthorized`) e contrato fixo.
Consome: F05 (`purchaseTicket` com a mesma lotação da vitrine), F04 (eventos publicados), F03 (gateway, validação de cartão).
Regras citadas: R02 (só publicado e não cancelado aparece e compra), R05 (availableSeats), R06 (pending e 409 sold_out), R07 (mesma lotação da vitrine), R08 (cartão e gateway).

Critérios de aceite:
- A08.1: sem ou com chave inválida, as três rotas respondem 401 `{"error":"unauthorized"}`.
- A08.2: corpo inválido → 422 `invalid_request`; evento inexistente, rascunho ou cancelado → 404 `event_not_available`; sem vaga → 409 `sold_out`; válido → 202 `pending`.
- A08.3: compra pela API com cartão 0004 fica `declined` em 45 s e libera a vaga (R08, R05).
- Cross X8 (F05→F08): a API usa a mesma função de compra da vitrine (R07).
