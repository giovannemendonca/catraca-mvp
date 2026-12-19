# F07 Cancelamento de evento

Provê: cancelamento irreversível de evento publicado pela página de gestão. Em uma transação: evento vira `cancelled`, confirmados viram `refunded`, pendentes viram `cancelled`. Congelamento dos status diante de respostas tardias do gateway.
Consome: F05 (ingressos e compra), F03 (`resolveTicket` só altera pending), F04 (gestão).
Regras citadas: R12 (cancelamento, 10 s, congelamento), R02 (sai da vitrine e da API), R08 (resposta tardia), R10 (status).

Critérios de aceite:
- A07.1: após cancelamento, confirmados viram `refunded` e pendentes `cancelled` (R12).
- A07.2: resposta tardia do gateway não altera status congelados (R12, R08).
- A07.3: evento cancelado não aceita compra, não edita, não republica e sai da vitrine (R12, R02).
- Cross X7 (F05→F07): o cancelamento altera os ingressos criados por F05 e congela status.
