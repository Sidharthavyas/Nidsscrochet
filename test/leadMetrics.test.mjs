import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalisePhone, maskPhone, leadMoney, summariseLeads, leadsBySource, rate, effectiveSource,
} from '../lib/leadMetrics.js';

test('phone numbers normalise to E.164 without guessing foreign countries', () => {
  assert.equal(normalisePhone('98765 43210'), '+919876543210');
  assert.equal(normalisePhone('09876543210'), '+919876543210');
  assert.equal(normalisePhone('919876543210'), '+919876543210');
  assert.equal(normalisePhone('+1 (415) 555-0100'), '+14155550100');
  assert.equal(normalisePhone('0044 20 7946 0958'), '+442079460958');
  assert.equal(normalisePhone('4155550100'), null); // not Indian, no + → refuse to guess
  assert.equal(normalisePhone('12345'), null);
  assert.equal(maskPhone('+919876543210'), '+91 ••••• 43210');
});

test('money: quote is not revenue, advance is not full payment, refunds reduce received', () => {
  const m = leadMoney(1500, [
    { kind: 'advance', amount: 500 },
    { kind: 'payment', amount: 700 },
    { kind: 'refund', amount: 100 },
  ]);
  assert.deepEqual(m, { advance: 500, received: 1100, refunded: 100, orderValue: 1500, outstanding: 400 });
  assert.equal(leadMoney(null, [{ kind: 'advance', amount: 300 }]).outstanding, null);
});

const lead = (id, customer, status, extra = {}) => ({ _id: id, customer, status, statusHistory: [], ...extra });

test('funnel counts statuses reached, not just current status', () => {
  const leads = [
    lead('1', 'c1', 'converted', {
      statusHistory: [{ status: 'new' }, { status: 'quotation_sent' }],
      orderValue: 1000, enquiryAt: '2026-11-01', convertedAt: '2026-11-03',
    }),
    lead('2', 'c2', 'lost', { statusHistory: [{ status: 'qualified' }] }),
    lead('3', 'c1', 'new'),
    lead('4', 'c3', 'negotiating', { quotedAmount: 800 }),
  ];
  const payments = new Map([['1', [{ kind: 'advance', amount: 400 }]]]);
  const s = summariseLeads(leads, payments);
  assert.equal(s.leads, 4);
  assert.equal(s.customers, 3); // c1 enquired twice → one customer
  assert.equal(s.repeatCustomers, 1);
  assert.equal(s.qualified, 3); // 1 (converted), 2 (history), 4 (negotiating)
  assert.equal(s.quoted, 2); // 1 and 4
  assert.equal(s.converted, 1);
  assert.equal(s.lost, 1);
  assert.equal(s.bookedValue, 1000);
  assert.equal(s.received, 400);
  assert.equal(s.outstanding, 600);
  assert.equal(s.avgDaysToConvert, 2);
  assert.equal(s.rates.converted, 25);
  assert.equal(s.rates.lost, 25);
});

test('converted without payments is not counted as money received', () => {
  const s = summariseLeads([lead('1', 'c1', 'converted', { orderValue: 900 })], new Map());
  assert.equal(s.bookedValue, 900);
  assert.equal(s.received, 0);
  assert.equal(s.outstanding, 900);
});

test('rates are null (not 0) when there is no denominator', () => {
  assert.equal(rate(0, 0), null);
  assert.equal(summariseLeads([]).rates.converted, null);
});

test('source: manual correction wins, then first touch, else Unknown', () => {
  assert.equal(effectiveSource({}).group, 'unknown');
  assert.equal(effectiveSource({ attribution: { firstTouch: { group: 'ai', name: 'ChatGPT' } } }).name, 'ChatGPT');
  assert.equal(effectiveSource({
    attribution: { firstTouch: { group: 'ai', name: 'ChatGPT' }, manualSource: { group: 'social', name: 'Instagram' } },
  }).name, 'Instagram');
  const rows = leadsBySource([
    lead('1', 'c1', 'converted', { orderValue: 500, attribution: { firstTouch: { group: 'ai', name: 'ChatGPT' } } }),
    lead('2', 'c2', 'new', { attribution: { firstTouch: { group: 'ai', name: 'ChatGPT' } } }),
    lead('3', 'c3', 'new'),
  ]);
  const gpt = rows.find((r) => r.name === 'ChatGPT');
  assert.equal(gpt.leads, 2);
  assert.equal(gpt.converted, 1);
  assert.equal(gpt.conversionRate, 50);
  assert.equal(rows.find((r) => r.group === 'unknown').leads, 1);
});
