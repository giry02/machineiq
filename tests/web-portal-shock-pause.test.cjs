const test = require('node:test');
const assert = require('node:assert/strict');
const { roles } = require('../web/_shared/common-logic.js');

test('the WEB prototype pauses shock only for the non-admin internal Portal', () => {
  assert.equal(roles.canShowShock('?role=internal'), false);
  assert.equal(roles.canShowShock('?role=internal&companyId=1933&lang=en'), false);
  assert.equal(roles.canShowShock('?role=internal&portal=admin'), true);
  for (const role of ['customer_owner', 'customer_staff', 'dealer_owner', 'dealer_staff']) {
    assert.equal(roles.canShowShock('?role=' + role), true, role);
  }
  assert.equal(roles.canShowShock(''), true);
});

test('the four WEB areas pause shock for Fleet customers and Portal, not dealers or admin', () => {
  assert.equal(roles.canShowOperationsShock(''), false);
  for (const role of ['customer_owner', 'customer_staff', 'internal']) {
    for (const lang of ['ko', 'en']) {
      assert.equal(roles.canShowOperationsShock(`?role=${role}&lang=${lang}&companyId=1933`), false, role + ':' + lang);
    }
  }
  for (const role of ['dealer_owner', 'dealer_staff']) {
    assert.equal(roles.canShowOperationsShock('?role=' + role), true, role);
  }
  assert.equal(roles.canShowOperationsShock('?role=internal&portal=admin'), true);
});

test('restoring Fleet or Portal shock does not restore the other channel', () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const source = fs.readFileSync(require.resolve('../web/_shared/common-logic.js'), 'utf8');
  for (const [flag, restored, stillPaused] of [
    ['fleetCustomerShowsShock', 'customer_owner', 'internal'],
    ['portalShowsShock', 'internal', 'customer_owner'],
  ]) {
    const activation = '// ' + flag + ' = true;';
    assert.equal(source.split(activation).length, 2);
    const sandbox = { module: { exports: {} }, URLSearchParams };
    vm.runInNewContext(source.replace(activation, activation.slice(3)), sandbox);
    const restoredRoles = sandbox.module.exports.roles;
    assert.equal(restoredRoles.canShowOperationsShock('?role=' + restored), true);
    assert.equal(restoredRoles.canShowOperationsShock('?role=' + stillPaused), false);
  }
});
