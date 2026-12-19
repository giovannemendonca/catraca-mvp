# F06 Contrato de avaliação

Pré-requisitos: F01 a F05 aplicados; `npm ci`; app em porta e banco próprios (`PORT=3106 DB_PATH=<arquivo novo> node src/server.js`) após `npm run seed` com o mesmo banco; evento publicado de A com ingressos confirmados criados pela compra (cartão final 0001).

| Item | Verificação | Critério |
|------|-------------|----------|
| C01 | `npm test` | Sai com código 0. |
| C02 | Check-in com código inexistente, e com código de ingresso de outro evento | Mensagem "Ingresso inválido para este evento" nos dois casos. (A06.1, R11) |
| C03 | Check-in com ingresso pendente do evento | "Ingresso não confirmado". (A06.1, R11) |
| C04 | Check-in com ingresso confirmado | "Entrada liberada"; `checked_in=1` no banco. (A06.1, R11) |
| C05 | Mesmo código do C04 novamente | "Ingresso já utilizado". (A06.1, R11) |
| C06 | Evento cancelado (após F07, ou com status alterado no banco para teste) e check-in de código confirmado | "Evento cancelado". (A06.1, R11) |
| C07 | Painel de gestão do evento com 3 confirmados (1 com check-in), 1 pendente, 1 estornado, receita conforme preços | Painel mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados com esses valores. (A06.2, R13) |
| C08 | Painel exibido a organizador B para evento de A | 404 (não exibe). (R13) |
