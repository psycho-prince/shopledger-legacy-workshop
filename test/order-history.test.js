'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('characterization: date picker input normalizes to the stored date format', () => {
  assert.equal(dates.normalizeDateKey('2022-02-05'), '05/02/2022');
  assert.equal(dates.normalizeDateKey('05/02/2022'), '05/02/2022');
  assert.equal(dates.toComparableDateKey('29/02/2020'), '2020-02-29');
  assert.equal(dates.toComparableDateKey('29/02/2021'), '');
});

test('characterization: order history applies status, search, and same-month date filters', () => {
  const db = { orders: [
    { id: 10, date: '02/02/2022', customer: 'Asha', status: 'completed' },
    { id: 11, date: '10/02/2022', customer: 'Mina', status: 'cancelled' },
    { id: 12, date: '18/02/2022', customer: 'Asha', status: 'completed' }
  ] };

  assert.deepEqual(
    orders.list(db, { status: 'completed', search: 'asha', from: '2022-02-01', to: '2022-02-28' }).map(o => o.id),
    [12, 10]
  );
});

test('characterization: Khata charge, settlement, and order reversal update the balance', () => {
  const db = {
    customers: [{ id: 7, name: 'Test Customer', creditLimit: 500, openingBalance: 20, totalBilled: 0, totalSettled: 0 }],
    settlements: [],
    nextSettlementId: 501
  };

  assert.equal(ledger.chargeOrderToKhata(db, 7, 100).ok, true);
  assert.equal(ledger.listCustomers(db)[0].balance, 120);
  const settled = ledger.recordSettlement(db, 7, '20.00', 'upi', 'test');
  assert.equal(settled.ok, true);
  assert.equal(ledger.listCustomers(db)[0].balance, 100);
  ledger.reverseOrderDebit(db, 7, 100);
  assert.equal(ledger.listCustomers(db)[0].balance, 0);
});

test('REGRESSION: order history sorts across year boundaries by calendar date', () => {
  const db = { orders: [
    { id: 2022, date: '01/01/2022' },
    { id: 2021, date: '31/12/2021' }
  ] };

  assert.deepEqual(orders.list(db).map(o => o.id), [2022, 2021]);
});

test('REGRESSION: from filter excludes earlier dates across a year boundary', () => {
  const db = { orders: [
    { id: 2021, date: '31/12/2021' },
    { id: 2022, date: '01/01/2022' },
    { id: 2023, date: '02/01/2022' }
  ] };

  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map(o => o.id), [2023, 2022]);
});

test('REGRESSION: to filter excludes later dates across a year boundary', () => {
  const db = { orders: [
    { id: 2021, date: '31/12/2021' },
    { id: 2022, date: '01/01/2022' },
    { id: 2023, date: '02/01/2022' }
  ] };

  assert.deepEqual(orders.list(db, { to: '2021-12-31' }).map(o => o.id), [2021]);
});
