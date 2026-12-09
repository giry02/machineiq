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
