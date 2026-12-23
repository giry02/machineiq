const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../web/_shared');

function newRecords() {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'service-records.js'), 'utf8'), { module });
  return module.exports;
}

const july = { companyId: '1933', from: '2026-07-01', to: '2026-07-31' };

test('service totals count only unresolved errors while history retains valid current and past entries', () => {
  const service = newRecords();
  assert.deepEqual({ ...service.totals(july) }, { maintenance: 6, supply: 8, error: 3 });
  assert.equal(service.count('error', july), 6);
  assert.equal(service.totals({ ...july, vehicle: 'FBA32-032068' }).error, 0);
  assert.equal(service.totals({ ...july, vehicle: 'FBA32-224250383' }).error, 1);
  assert.equal(service.totals({ ...july, group: '테스트그룹' }).error, 0);
  assert.equal(service.totals({ ...july, companyId: 'other' }).error, 0);
  assert.equal(service.totals({ ...july, from: '2026-07-25' }).error, 2);
  assert.equal(service.totals({ ...july, errorState: 'past' }).error, 3);
});

test('only explicit vehicle SPN and FMI zero pairs are invalid; metadata survives row replacement', () => {
  const service = newRecords();
  const base = { companyId: '1933', vin: 'test-vin', date: '2026-07-25', group: '기본그룹', category: '차량', errorState: 'current' };
  const sources = [
    { ...base, spn: 0, fmi: 0 },
    { ...base, spn: '0', fmi: '0', errorState: 'past' },
    { ...base, spn: 0, fmi: 0, category: '배터리' },
    { ...base, spn: 0, fmi: null },
    { ...base, spn: '', fmi: 0 },
    { ...base, spn: '—', fmi: '-' },
    { ...base, spn: 0, fmi: 3 },
    { ...base, spn: false, fmi: 0 },
    { ...base, spn: 3, fmi: 0, errorState: 'past' },
    { ...base, spn: undefined, fmi: undefined }
  ];
  service.replace('error', sources);
  const errors = service.records.filter(row => row.kind === 'error');
  assert.deepEqual(Array.from(errors, service.isValidError), [false, false, true, true, true, true, true, true, true, true]);
  assert.equal(service.totals(july).error, 7);
  assert.equal(service.count('error', july), 10);
});

test('fault cells preserve numeric zero and visibly distinguish absent codes', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'service-error-view.js'), 'utf8'), { window });
  const record = { category: '차량', errorState: 'current', spn: 0, fmi: 0, hasDocument: false };
  assert.match(window.MIQServiceErrors.cells(record)[2], />0 \/ 0</);
  assert.match(window.MIQServiceErrors.cells({ ...record, fmi: null })[2], />0 \/ —</);
});
