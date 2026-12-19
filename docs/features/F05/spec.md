# F05 Vitrine e compra

Provê: vitrine pública com disponibilidade ("Ingressos esgotados" quando não há vaga), página do evento, compra pelo participante com transação `BEGIN IMMEDIATE` (R07), resposta 202 imediata com ingresso `pending` e código de 8 caracteres, e a página "Meus ingressos".
Consome: F03 (`createGateway`, `validateCardNumber`), F04 (`occupiedCount`, eventos publicados), F02 (sessão e papel participante).
Regras citadas: R02 (só publicado aparece e compra), R05 (disponíveis), R06 (pending, sem esperar gateway, sold_out), R07 (nunca passa da lotação), R08 (cartão de 16 dígitos antes de criar ingresso), R09 (código de 8 caracteres e Meus ingressos), R10 (status).

Critérios de aceite:
- A05.1: vitrine não mostra rascunho nem cancelado (R02).
- A05.2: compra com cartão final 0001 fica `confirmed` em até 5 s e aparece em Meus ingressos com código (R09, R10).
- A05.3: 30 compras simultâneas com lotação 5 resultam em exatamente 5 × 202 e 25 × 409 (R07, R06).
- A05.4: evento lotado mostra "Ingressos esgotados" na vitrine (R06).
- Cross X4 (F03→F05): a compra cria `pending` e o gateway resolve sem bloquear.
- Cross X5 (F04→F05): só eventos publicados aceitam compra.
