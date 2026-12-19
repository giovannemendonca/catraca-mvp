# F04 Eventos do organizador

Provê: criação, listagem, edição, publicação de evento pelo organizador, página de gestão com URL própria (`/org/events/:id`), regras de lotação e preço (R03), validação de data futura (R01), e isolamento por dono (404 para evento de outro organizador).
Consome: F02 (`res.locals.user`, `requireRole('organizer')`).
Regras citadas: R01 (campos, lotação >= 1, preço > 0, data futura na criação e na edição, nasce rascunho), R02 (publicar torna visível na vitrine, que vem em F05), R03 (lotação não abaixo das ocupadas; preço só vale para compras posteriores), R04 (página de gestão própria), R05 (função `occupiedCount` = pendentes + confirmados), R13 (organizador só vê e opera os próprios eventos; 404 para evento de outro).

Regras de formulário:
- Data e hora informadas no horário de Fortaleza (UTC-3), convertidas para ISO em UTC.
- Preço em reais aceita `25`, `25.5` ou `25,50`; vira centavos inteiros; precisa ser > 0.
- Lotação: inteiro >= 1.

Critérios de aceite:
- A04.1: criação com data passada, lotação 0 ou preço 0 é rejeitada; evento criado nasce `draft` (R01).
- A04.2: edição que reduz lotação abaixo das ocupadas é rejeitada; aumento é aceito; a mudança de preço não altera o preço de compras já feitas (R03, R05).
- A04.3: organizador B recebe 404 ao abrir a gestão de evento do organizador A; participante recebe 403 (R13, R04).
- A04.4: publicar um rascunho muda o status para `published` (R02).
- Cross X3 (F02→F04): o dono do evento é `res.locals.user.id` vindo da sessão de F02 (R13).
- Cross X5 (F04→F05): `occupiedCount` e `status` ficam disponíveis para a vitrine (R02).
