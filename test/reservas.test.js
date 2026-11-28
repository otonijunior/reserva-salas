// Testes das regras de reserva. Cada teste cita o critério de aceite (CA) da SPEC que ele prova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarReserva, cancelarReserva } from '../src/reservas.js';

const AGORA = new Date('2026-12-01T08:00:00-03:00');
const pedido = (extra = {}) => ({
  sala: 'lab-1',
  inicio: '2026-12-01T14:00:00-03:00',
  fim: '2026-12-01T16:00:00-03:00',
  responsavel: 'prof.ana',
  ...extra,
});

test('CA-1: sala livre é reservada', () => {
  const r = criarReserva([], pedido(), AGORA);
  assert.equal(r.status, 201);
  assert.equal(r.reserva.sala, 'lab-1');
  assert.equal(r.reserva.responsavel, 'prof.ana');
});

test('campo obrigatório ausente devolve 400 dizendo qual falta', () => {
  const r = criarReserva([], pedido({ responsavel: '' }), AGORA);
  assert.equal(r.status, 400);
  assert.match(r.erro, /responsavel/);
});

test('sala inexistente devolve 404', () => {
  const r = criarReserva([], pedido({ sala: 'sala-que-nao-existe' }), AGORA);
  assert.equal(r.status, 404);
});

test('fim antes do início devolve 400', () => {
  const r = criarReserva([], pedido({ fim: '2026-12-01T13:00:00-03:00' }), AGORA);
  assert.equal(r.status, 400);
});

test('CA-3: reserva que começa no passado devolve 400', () => {
  const r = criarReserva([], pedido({ inicio: '2026-12-01T07:00:00-03:00' }), AGORA);
  assert.equal(r.status, 400);
});

test('CA-3: reserva que começa exatamente agora é aceita', () => {
  const r = criarReserva([], pedido({ inicio: '2026-12-01T08:00:00-03:00' }), AGORA);
  assert.equal(r.status, 201);
});

const RESERVA_EXISTENTE = {
  id: 1,
  sala: 'lab-1',
  inicio: '2026-12-01T14:00:00-03:00',
  fim: '2026-12-01T16:00:00-03:00',
  responsavel: 'prof.ana',
};

test('CA-2: conflito na mesma sala é 409; encostado e outra sala são 201', async (t) => {
  await t.test('CA-2: sobreposição parcial devolve 409 com mensagem de conflito', () => {
    const r = criarReserva(
      [RESERVA_EXISTENTE],
      pedido({
        inicio: '2026-12-01T15:00:00-03:00',
        fim: '2026-12-01T17:00:00-03:00',
        responsavel: 'prof.bia',
      }),
      AGORA,
    );

    assert.equal(r.status, 409);
    assert.match(r.erro, /conflito/i);
  });

  await t.test('CA-2: reserva por dentro de outra devolve 409 com mensagem de conflito', () => {
    const r = criarReserva(
      [RESERVA_EXISTENTE],
      pedido({
        inicio: '2026-12-01T14:30:00-03:00',
        fim: '2026-12-01T15:30:00-03:00',
        responsavel: 'prof.bia',
      }),
      AGORA,
    );

    assert.equal(r.status, 409);
    assert.match(r.erro, /conflito/i);
  });

  await t.test('CA-2: horário encostado não é conflito', () => {
    const r = criarReserva(
      [RESERVA_EXISTENTE],
      pedido({
        inicio: '2026-12-01T16:00:00-03:00',
        fim: '2026-12-01T18:00:00-03:00',
        responsavel: 'prof.bia',
      }),
      AGORA,
    );

    assert.equal(r.status, 201);
  });

  await t.test('CA-2: outra sala no mesmo horário não é conflito', () => {
    const r = criarReserva(
      [RESERVA_EXISTENTE],
      pedido({
        sala: 'lab-2',
        inicio: '2026-12-01T15:00:00-03:00',
        fim: '2026-12-01T17:00:00-03:00',
        responsavel: 'prof.bia',
      }),
      AGORA,
    );

    assert.equal(r.status, 201);
  });
});

test('CA-1 (SPEC-002): cancelar pelo id remove da agenda e devolve 200', () => {
  const existentes = [RESERVA_EXISTENTE];
  const r = cancelarReserva(existentes, RESERVA_EXISTENTE.id, AGORA);

  assert.equal(r.status, 200);
  assert.equal(r.reserva.id, RESERVA_EXISTENTE.id);
  assert.deepEqual(r.reservas, []);
  assert.equal(existentes.length, 1);
});

test('CA-3 (SPEC-002): cancelar reserva que começa no passado devolve 400', () => {
  const passada = {
    ...RESERVA_EXISTENTE,
    inicio: '2026-12-01T07:00:00-03:00',
    fim: '2026-12-01T09:00:00-03:00',
  };
  const r = cancelarReserva([passada], passada.id, AGORA);

  assert.equal(r.status, 400);
  assert.match(r.erro, /passado/i);
});

test('CA-4 (SPEC-002): cancelar id inexistente devolve 404', () => {
  const r = cancelarReserva([RESERVA_EXISTENTE], 999, AGORA);

  assert.equal(r.status, 404);
  assert.match(r.erro, /999/);
});

test('CA-5 (SPEC-002): cancelar reserva que começa exatamente agora é aceito', () => {
  const agoraReserva = {
    ...RESERVA_EXISTENTE,
    inicio: AGORA.toISOString(),
    fim: '2026-12-01T10:00:00-03:00',
  };
  const r = cancelarReserva([agoraReserva], agoraReserva.id, AGORA);

  assert.equal(r.status, 200);
  assert.deepEqual(r.reservas, []);
});

test('CA-2 (SPEC-002): sala cancelada pode ser reservada de novo', () => {
  const cancelado = cancelarReserva([RESERVA_EXISTENTE], RESERVA_EXISTENTE.id, AGORA);
  const r = criarReserva(cancelado.reservas, pedido({ responsavel: 'prof.bia' }), AGORA);

  assert.equal(cancelado.status, 200);
  assert.equal(r.status, 201);
  assert.equal(r.reserva.sala, 'lab-1');
  assert.equal(r.reserva.responsavel, 'prof.bia');
});
