# F06 Check-in e painel

Provê: check-in na página de gestão com as cinco mensagens de R11 (ordem de prioridade fixa), e painel com Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados.
Consome: F05 (ingressos criados pela compra), F04 (página de gestão, dono), F02 (sessão).
Regras citadas: R11 (check-in), R13 (painel e acesso), R05 (vagas), R10 (status e checkedIn), R04 (gestão tem check-in e painel).

Critérios de aceite:
- A06.1: cada uma das cinco mensagens aparece na condição correta, na ordem de R11.
- A06.2: painel mostra os números esperados (R13, R05, R10).
- Cross X6 (F05→F06): ingressos confirmados de F05 aparecem no painel e no check-in.
