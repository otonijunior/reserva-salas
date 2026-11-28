// Regras de reserva de salas (SPEC-001).
// Funções puras: recebem os dados e devolvem um resultado { status, reserva | erro }.
// Não leem relógio nem banco por conta própria, por isso são fáceis de testar.
import { salaExiste } from './salas.js';

const CAMPOS_OBRIGATORIOS = ['sala', 'inicio', 'fim', 'responsavel'];

/**
 * Tenta criar uma reserva.
 * @param {Array} reservas  reservas que já existem
 * @param {object} pedido   { sala, inicio, fim, responsavel } com datas em ISO 8601
 * @param {Date} agora      momento atual (injetado para o teste controlar o tempo)
 */
export function criarReserva(reservas, pedido, agora = new Date(), proximoId = reservas.length + 1) {
  const faltando = CAMPOS_OBRIGATORIOS.filter((campo) => !pedido?.[campo]);
  if (faltando.length) return { status: 400, erro: `Campos obrigatórios: ${faltando.join(', ')}` };

  if (!salaExiste(pedido.sala)) return { status: 404, erro: `Sala não encontrada: ${pedido.sala}` };

  const inicio = new Date(pedido.inicio);
  const fim = new Date(pedido.fim);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
    return { status: 400, erro: 'Datas inválidas: use ISO 8601, ex.: 2026-12-01T14:00:00-03:00' };
  }
  if (fim <= inicio) return { status: 400, erro: 'O fim precisa ser depois do início' };
  if (inicio < agora) return { status: 400, erro: 'Não é possível reservar no passado' };

  const conflito = reservas.some((existente) => {
    if (existente.sala !== pedido.sala) return false;
    const inicioExistente = new Date(existente.inicio);
    const fimExistente = new Date(existente.fim);
    return inicio < fimExistente && fim > inicioExistente;
  });
  if (conflito) return { status: 409, erro: `Conflito de horário na sala ${pedido.sala}` };

  const reserva = {
    id: proximoId,
    sala: pedido.sala,
    inicio: inicio.toISOString(),
    fim: fim.toISOString(),
    responsavel: pedido.responsavel,
  };
  return { status: 201, reserva };
}

export function cancelarReserva(reservas, id, agora = new Date()) {
  const reserva = reservas.find((existente) => existente.id === Number(id));
  if (!reserva) return { status: 404, erro: `Reserva não encontrada: ${id}` };

  const inicio = new Date(reserva.inicio);
  if (inicio < agora) return { status: 400, erro: 'Não é possível cancelar uma reserva que começa no passado' };

  return {
    status: 200,
    reserva,
    reservas: reservas.filter((existente) => existente.id !== reserva.id),
  };
}
