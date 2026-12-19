# F07 Contrato de avaliação

Pré-requisitos: F01 a F05 aplicados; `npm ci`; app em porta e banco próprios (`PORT=3107 DB_PATH=<arquivo novo> node src/server.js`) após `npm run seed`; evento publicado de A com ao menos 2 ingressos confirmados (compra com cartão 0001) e 1 pendente (cartão 0003).

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | Como organizador A, `POST /org/events/<id>/cancel`; cronometrar e consultar o banco | Em até 10 s: evento `cancelled`, confirmados `refunded`, pendentes `cancelled`. (A07.1, R12) |
| C03 | Aguardar 45 s após C02 e consultar o banco de novo | Status dos ingressos continuam `refunded`/`cancelled` (resposta tardia do gateway não os altera). (A07.2, R12, R08) |
| C04 | Após C02: `GET /` e compra com cartão 0001 no evento | Evento fora da vitrine; compra rejeitada (404 event_not_available). (A07.3, R02, R12) |
| C05 | Após C02: `POST /org/events/<id>` (edição) e `POST /org/events/<id>/publish` | Ambos rejeitados (422); status segue `cancelled`. (A07.3, R12) |
| C06 | Após C02: `POST /org/events/<id>/cancel` de novo | Rejeitado; nada muda. (R12) |
| C07 | Organizador B: `POST /org/events/<id>/cancel` do evento de A | 404; evento segue publicado. (R13) |
