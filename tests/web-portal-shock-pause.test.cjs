const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = { window: {}, Intl };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/_shared/common-logic.js'), 'utf8'), context);
const { roles } = context.MIQCommon;

test('WEB shock is excluded from every customer, dealer and internal role', () => {
  for (const role of ['customer_owner', 'customer_staff', 'dealer_owner', 'dealer_staff', 'internal']) {
    for (const lang of ['ko', 'en']) {
      const query = '?role=' + role + '&lang=' + lang + '&companyId=1933';
      assert.equal(roles.canShowShock(query), false, query);
      assert.equal(roles.canShowOperationsShock(query), false, query);
    }
  }
  for (const query of ['', '?role=internal&portal=admin']) {
    assert.equal(roles.canShowShock(query), false, query);
    assert.equal(roles.canShowOperationsShock(query), false, query);
  }
});
