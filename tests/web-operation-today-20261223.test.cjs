const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = { window: {}, Intl };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/_shared/common-logic.js'), 'utf8'), context);
const { dates } = context.MIQCommon;
const plain = value => JSON.parse(JSON.stringify(value));

test('operation date follows selected timezone and Seoul fixture fallback', () => {
  const instant = new Date('2026-12-31T16:15:00Z');
  assert.equal(dates.format(dates.operationToday(instant)), '2027-01-01');
  assert.equal(dates.format(dates.operationToday(instant, 'UTC')), '2026-12-31');
  assert.equal(dates.format(dates.operationToday(instant, 'America/Los_Angeles')), '2026-12-31');
  assert.equal(dates.format(dates.operationToday(instant, 'unknown-zone')), '2027-01-01');
});

test('operation presets include today and month starts in the new month', () => {
  const today = dates.operationToday(new Date('2026-12-31T16:15:00Z'), 'Asia/Seoul');
  assert.deepEqual(plain(dates.operatingRange('d', today)), { from: '2027-01-01', to: '2027-01-01' });
  assert.deepEqual(plain(dates.operatingRange('w', today)), { from: '2026-12-26', to: '2027-01-01' });
  assert.deepEqual(plain(dates.operatingRange('m', today)), { from: '2027-01-01', to: '2027-01-01' });
  assert.equal(dates.format(dates.yesterday(today)), '2026-12-31');
});

test('operation direct links preserve past and today, and cap future dates', () => {
  const today = dates.operationToday(new Date('2026-12-23T04:00:00Z'), 'Asia/Seoul');
  for (const range of [
    { period: 'd', from: '2026-12-23', to: '2026-12-23' },
    { period: 'm', from: '2026-11-01', to: '2026-11-30' },
    { period: 'c', from: '2026-12-05', to: '2026-12-18' }
  ]) assert.strictEqual(dates.limitOperationRange(range, today), range);
  assert.deepEqual(plain(dates.limitOperationRange({ period: 'm', from: '2026-12-01', to: '2026-12-31' }, today)),
    { period: 'm', from: '2026-12-01', to: '2026-12-23' });
  assert.deepEqual(plain(dates.limitOperationRange({ period: 'w', from: '2026-12-21', to: '2026-12-27' }, today)),
    { period: 'w', from: '2026-12-17', to: '2026-12-23' });
  assert.deepEqual(plain(dates.limitOperationRange({ period: 'd', from: '2026-12-24', to: '2026-12-24' }, today)),
    { period: 'd', from: '2026-12-23', to: '2026-12-23' });
});
