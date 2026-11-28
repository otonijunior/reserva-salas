# SPEC-002 · Cancelar reserva

- **Situação:**  revisado 
- **Dono:** Otoni Cardoso do Vale Júnior (aluno do curso)

## Problema
Professores cancelam reservas de salas por e-mail com a secretaria. Toda semana há salas desocupadas e professores sem salas disponíveis para suas aulas.

## Quem usa
Professores (fazem o cancelamento da reserva) e secretaria (consulta a agenda). Cerca de 80 professores, 3 salas.

## Critérios de aceite
Um critério por comportamento. Sempre no formato Dado / Quando / Então, com o resultado observável.
- **CA-1** · Dado uma reserva existente no lab-1 das 14h às 16h, quando envio o cancelamento pelo id dessa reserva, então ela é removida da agenda (200) retornando a reserva cancelada e GET /reservas não a lista mais.
- **CA-2** · Dado uma reserva cancelada no lab-1 das 14h às 16h, quando outra pessoa reserva o lab-1 das 14h às 16h, então a reserva é criada (201).
- **CA-3** · Dado o horário atual, quando peço o cancelamento de uma reserva de uma sala que começa no passado, então recebo 400.
- **CA-4** · Dado um id que não existe, quando peço o cancelamento, então recebo 404.
- **CA-5** · Dado o horário atual, quando cancelo uma reserva que começa exatamente agora, então o cancelamento é aceito (não é passado, pois inicio < agora).



## Fora de escopo
Reserva (SPEC-001), reserva recorrente, aprovação, notificação por e-mail, login.

## Riscos e perguntas
- Fuso horário: todas as datas em ISO 8601 com fuso (ex.: `-03:00`).

---
Conferência antes de aprovar (ou rode `/revisar-spec` no Claude Code):
- [ ] Todo critério vira um teste automático sem interpretação
- [ ] Há pelo menos um caso de erro e um caso de borda
- [ ] "Fora de escopo" tem pelo menos um item
- [ ] Nenhuma pergunta aberta bloqueia o primeiro critério
