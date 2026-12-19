# F04 Contrato de avaliação

Pré-requisitos: F01 e F02 aplicados; `npm ci`; app rodando em porta e banco próprios (`PORT=3104 DB_PATH=<arquivo novo> node src/server.js`) após `npm run seed` com o mesmo banco.

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | Login como organizador A; `POST /org/events` com data passada | Rejeitado (422 ou página de erro); nenhum evento criado. (A04.1, R01) |
| C03 | Login como organizador A; `POST /org/events` com lotação `0`, depois preço `0` | Ambos rejeitados. (A04.1, R01) |
| C04 | Login como organizador A; `POST /org/events` com dados válidos (data futura) | Evento criado com status `draft` (visível na gestão). (A04.1, R01) |
| C05 | Gestão do evento do item C04: `POST` com lotação menor que ocupadas (criar ocupação inserindo ingressos pending/confirmed no banco, ou com compras de F05 se já disponível) | Rejeitado, lotação mantida. (A04.2, R03) |
| C06 | Mesmo evento: `POST` aumentando lotação | Aceito. (A04.2, R03) |
| C07 | Mesmo evento: `POST` mudando preço | Aceito; ingressos já existentes mantêm o `price_cents` original no banco. (A04.2, R03) |
| C08 | Login como organizador B; `GET /org/events/<id do A>` | 404. (A04.3, R13) |
| C09 | Login como participante; `GET /org/events/<id>` | 403. (A04.3, R13) |
| C10 | `POST /org/events/<id>/publish` como organizador A | Status vira `published` no banco. (A04.4, R02) |
| C11 | `GET /org` como organizador A | Lista somente eventos de A; eventos de B não aparecem. (R13) |
