// Teste de ponta a ponta da API: sobe o servidor numa porta livre e faz requisições de verdade.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { criarApp } from '../src/app.js';

let servidor;
let base;
let servidorCancelamento;
let baseCancelamento;
const AGORA_CANCELAMENTO = new Date('2026-12-01T08:00:00-03:00');

before(async () => {
  servidor = createServer(criarApp({ agora: () => new Date('2026-12-01T08:00:00-03:00') }));
  await new Promise((ok) => servidor.listen(0, ok));
  base = `http://localhost:${servidor.address().port}`;
});

before(async () => {
  servidorCancelamento = createServer(criarApp({
    agora: () => AGORA_CANCELAMENTO,
    reservasIniciais: [{
      id: 100,
      sala: 'lab-1',
      inicio: '2026-12-01T07:00:00-03:00',
      fim: '2026-12-01T09:00:00-03:00',
      responsavel: 'prof.passado',
    }],
  }));
  await new Promise((ok) => servidorCancelamento.listen(0, ok));
  baseCancelamento = `http://localhost:${servidorCancelamento.address().port}`;
});

after(() => servidor.close());
after(() => servidorCancelamento.close());

test('GET /salas lista as salas', async () => {
  const resp = await fetch(`${base}/salas`);
  assert.equal(resp.status, 200);
  const salas = await resp.json();
  assert.ok(salas.length >= 1);
});

test('POST /reservas cria e GET /reservas mostra a reserva', async () => {
  const criar = await fetch(`${base}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sala: 'auditorio', inicio: '2026-12-02T09:00:00-03:00', fim: '2026-12-02T11:00:00-03:00', responsavel: 'prof.bruno' }),
  });
  assert.equal(criar.status, 201);
  const lista = await (await fetch(`${base}/reservas`)).json();
  assert.ok(lista.some((r) => r.responsavel === 'prof.bruno'));
});

test('JSON inválido devolve 400', async () => {
  const resp = await fetch(`${base}/reservas`, { method: 'POST', body: '{isso não é json' });
  assert.equal(resp.status, 400);
});

const pedidoHttp = (extra = {}) => ({
  sala: 'lab-2',
  inicio: '2026-12-03T14:00:00-03:00',
  fim: '2026-12-03T16:00:00-03:00',
  responsavel: 'prof.http',
  ...extra,
});

async function criarReservaHttp(pedido) {
  const resp = await fetch(`${baseCancelamento}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(pedido),
  });
  assert.equal(resp.status, 201);
  return resp.json();
}

test('CA-1 (SPEC-002): DELETE /reservas/:id remove e GET não lista', async () => {
  const criada = await criarReservaHttp(pedidoHttp({ responsavel: 'prof.ca1' }));
  const resposta = await fetch(`${baseCancelamento}/reservas/${criada.id}`, { method: 'DELETE' });

  assert.equal(resposta.status, 200);
  const cancelada = await resposta.json();
  assert.equal(cancelada.id, criada.id);
  const lista = await (await fetch(`${baseCancelamento}/reservas`)).json();
  assert.ok(!lista.some((r) => r.id === criada.id));
});

test('CA-2 (SPEC-002): após DELETE, POST no mesmo horário devolve 201', async () => {
  const pedido = pedidoHttp({
    sala: 'auditorio',
    inicio: '2026-12-04T14:00:00-03:00',
    fim: '2026-12-04T16:00:00-03:00',
    responsavel: 'prof.ca2a',
  });
  const criada = await criarReservaHttp(pedido);
  const exclusao = await fetch(`${baseCancelamento}/reservas/${criada.id}`, { method: 'DELETE' });
  assert.equal(exclusao.status, 200);

  const nova = await fetch(`${baseCancelamento}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...pedido, responsavel: 'prof.ca2b' }),
  });

  assert.equal(nova.status, 201);
});

test('CA-3 (SPEC-002): DELETE de reserva no passado devolve 400', async () => {
  const resposta = await fetch(`${baseCancelamento}/reservas/100`, { method: 'DELETE' });

  assert.equal(resposta.status, 400);
  const corpo = await resposta.json();
  assert.match(corpo.erro, /passado/i);
});

test('CA-4 (SPEC-002): DELETE com id inexistente devolve 404', async () => {
  const resposta = await fetch(`${baseCancelamento}/reservas/9999`, { method: 'DELETE' });

  assert.equal(resposta.status, 404);
  const corpo = await resposta.json();
  assert.match(corpo.erro, /reserva/i);
});

test('CA-5 (SPEC-002): DELETE de reserva que começa exatamente agora é aceito', async () => {
  const criada = await criarReservaHttp(pedidoHttp({
    inicio: '2026-12-01T08:00:00-03:00',
    fim: '2026-12-01T10:00:00-03:00',
    responsavel: 'prof.ca5',
  }));
  const resposta = await fetch(`${baseCancelamento}/reservas/${criada.id}`, { method: 'DELETE' });

  assert.equal(resposta.status, 200);
});
