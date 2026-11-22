const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(process.argv[2] || (fs.existsSync(path.join(__dirname, '../signup.html')) ? path.join(__dirname, '..') : path.join(__dirname, '../html/customer/mobile-prototype')));
const html = fs.readFileSync(path.join(root, 'signup.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'signup.js'), 'utf8');
const onboardingSource = fs.readFileSync(path.join(root, 'onboarding.js'), 'utf8');
const account = html.match(/<section class="signup-card" aria-labelledby="account-section-title">([\s\S]*?)<\/section>/)?.[1];
const address = html.slice(html.indexOf('<section class="signup-card" aria-labelledby="contact-section-title">'), html.indexOf('<section class="signup-card" aria-labelledby="role-section-title">'));

assert(account, 'The existing account card remains');
assert(address, 'Existing address inputs remain separate');
assert(account.includes('id="signup-phone"'), 'Phone belongs to account information');
assert(!address.includes('id="signup-phone"'), 'No duplicate phone field in address card');
assert.equal((html.match(/id="signup-phone"/g) || []).length, 1);
assert.equal((html.match(/id="signup-phone-prefix"/g) || []).length, 1);
assert(!/<select\b[^>]*id="signup-country"/.test(html), 'There is no country selector');
const country = html.match(/<input\b[^>]*id="signup-country"[^>]*>/)?.[0];
assert(country && country.includes('type="hidden"') && country.includes('value="KR"') && country.includes('name="country"'), 'One mandatory hidden KR field preserves the domestic context without a selector');
assert.equal((html.match(/id="signup-country"/g) || []).length, 1);
assert(/id="signup-phone-prefix">\+82<\/span>/.test(account), 'Existing Korean prefix is unchanged');
assert(/id="signup-phone"[^>]*name="phone"[^>]*type="tel"[^>]*autocomplete="tel-national"[^>]*data-required/.test(account));
assert(account.includes('data-error-for="signup-phone"'), 'Phone error feedback remains associated');
assert(address.includes('id="signup-state"') && address.includes('id="signup-city"') && address.includes('id="signup-address"'));
assert(!/countryData|applyCountry|country\s*\.\s*addEventListener\s*\(\s*['"]change/.test(script), 'No country selector data or change handler remains');
assert(script.includes("errorFor(phone, '국가번호를 제외한 숫자 6~15자를 입력해 주세요.')"), 'Existing phone validation remains');
new vm.Script(script);
assert(!/fetch\s*\(|XMLHttpRequest/.test(script + onboardingSource), 'This isolated registration must not contact any API');

const onboardingContext = {module: {exports: {}}};
vm.runInNewContext(onboardingSource, onboardingContext);
const {create, key} = onboardingContext.module.exports;
for (const role of ['customer_owner', 'customer_staff']) {
  for (const supplied of [{countryCode: 'US', country: 'JP'}, {countryCode: 'JP', country: 'US'}, {}]) {
    const values = new Map();
    const api = create({getItem: name => values.get(name) || null, setItem: (name, value) => values.set(name, value)});
    assert(api.register({userId: 'country.fixture', email: 'fixture@example.invalid', name: '국가 시험', company: '시연 업체', role, password: 'NeverPersist123!', phone: '01000000000', ...supplied}));
    const saved = JSON.parse(values.get(key));
    assert.equal(saved.profile.countryCode, 'KR', 'Direct callers cannot select a foreign stored country');
    assert.equal(saved.profile.role, role, 'Country normalization does not change the requested role');
    assert.equal(saved.profile.approvedVehicleCount, 0);
    assert.equal(saved.profile.country, undefined, 'The foreign alias is not persisted');
    assert.equal(api.current().countryCode, 'KR');
    assert(!values.get(key).includes('NeverPersist123!') && !values.get(key).includes('01000000000'), 'Neither passwords nor phone input is stored');
  }
}

// Reuse the existing isolated signup VM fixture, without running its login/recovery tests.
// A successful PASS is available only as an explicit test-only stub, never in production.
const authFixturePath = fs.existsSync(path.join(__dirname, 'auth.cjs')) ? path.join(__dirname, 'auth.cjs') : path.join(__dirname, 'customer-mobile-auth.cjs');
const authFixture = fs.readFileSync(authFixturePath, 'utf8');
const fixtureStart = authFixture.indexOf('function page(');
const fixtureEnd = authFixture.indexOf("\nfor(const role of ['customer_owner','customer_staff','dealer_owner']){", fixtureStart);
assert(fixtureStart >= 0 && fixtureEnd > fixtureStart, 'The existing signup fixture must remain discoverable');
let pageSource = authFixture.slice(fixtureStart, fixtureEnd);
const signupExecution = "  vm.runInContext(read(file==='signup.html'?'signup.js':file==='login.html'?'login.js':'find-password.js'),context);";
assert(pageSource.includes(signupExecution) && pageSource.includes('setTimeout(fn){fn();}') && pageSource.includes('return {node:id=>'), 'Do not silently skip the actual signup script');
pageSource = pageSource.replace('  const nodes=[]', '  const pendingSignup=[];\n  const nodes=[]')
  .replace('setTimeout(fn){fn();}', 'setTimeout(fn){pendingSignup.push(fn);}')
  .replace(signupExecution, "  if(file==='signup.html'){window.MobileSecurityPreview={passState:country=>({verified:country==='KR'})};document.getElementById('signup-country').value='US';document.getElementById('signup-phone-prefix').textContent='+1';}\n" + signupExecution)
  .replace('return {node:id=>', 'return {window,flushSignup(){for(const fn of pendingSignup.splice(0))fn();},node:id=>');
const stores = () => Object.fromEntries(['localStorage', 'sessionStorage'].map(name => {
  const values = new Map();
  return [name, {values, getItem: k => values.get(k) || null, setItem: (k, v) => values.set(k, String(v)), removeItem: k => values.delete(k)}];
}));
const page = vm.runInNewContext('(' + pageSource + ')', {vm, assert, stores, URLSearchParams, read: file => fs.readFileSync(path.join(root, file), 'utf8')});
for (const role of ['customer_owner', 'customer_staff']) {
  const p = page('signup.html', '?role=' + role + '&country=US&countryCode=JP'), n = p.node;
  assert.equal(n('signup-country').value, 'KR', 'Initialization resets a changed hidden country');
  assert.equal(n('signup-phone-prefix').textContent, '+82', 'Initialization resets a changed prefix');
  n('signup-agree-all').checked = true; n('signup-agree-all').fire('change'); n('signup-continue').fire('click');
  assert(!n('signup-details').hidden);
  for (const field of n('signup-form').querySelectorAll('[data-required]')) if (field.id !== 'signup-country' && !field.closest('[hidden]')) field.value = 'filled';
  n('signup-user-id').value = role === 'customer_owner' ? 'new.owner' : 'new.staff'; n('signup-check-id').fire('click');
  n('signup-name').value = '가입 시험'; n('signup-email').value = role + '@example.invalid'; n('signup-send-email').fire('click');
  n('signup-email-code').value = '123456'; n('signup-verify-email').fire('click');
  n('signup-phone').value = '01012345678'; n('signup-password').value = 'NeverPersist123!'; n('signup-password-confirm').value = 'NeverPersist123!';
  n('signup-company').value = role === 'customer_owner' ? '국내 시험 업체' : '세종'; n('signup-company').fire('input');
  if (role === 'customer_staff') n('signup-company-list').children.find(el => el.tagName === 'BUTTON').fire('click');
  let registerRequest;
  const register = p.window.CustomerOnboarding.register;
  p.window.CustomerOnboarding.register = request => {registerRequest = {...request}; return register.call(p.window.CustomerOnboarding, request);};
  n('signup-country').value = 'US'; n('signup-phone-prefix').textContent = '+1';
  n('signup-form').fire('submit');
  assert.equal(n('signup-country').value, 'KR', 'Submit immediately discards foreign hidden input');
  assert.equal(n('signup-phone-prefix').textContent, '+82');
  assert.equal(registerRequest, undefined, 'Completion remains the existing delayed step');
  n('signup-country').value = 'JP'; n('signup-phone-prefix').textContent = '+81';
  p.flushSignup();
  assert(!n('signup-complete').hidden, 'The existing mock signup reaches completion');
  assert.equal(n('signup-country').value, 'KR', 'Completion rechecks the fixed country after callback-time tampering');
  assert.equal(n('signup-phone-prefix').textContent, '+82');
  assert.equal(registerRequest.countryCode, 'KR', 'The constructed registration request explicitly carries KR');
  assert.equal(registerRequest.role, role);
  assert.equal(registerRequest.password, undefined);
  const saved = JSON.parse(p.storage.sessionStorage.getItem(key));
  assert.equal(saved.profile.countryCode, 'KR'); assert.equal(saved.profile.role, role);
  assert.equal(n('signup-password').value, ''); assert.equal(n('signup-password-confirm').value, '');
  for (const store of Object.values(p.storage)) for (const value of store.values.values()) assert(!value.includes('NeverPersist123!'));
}
console.log('PASS signup layout and country: one account-section +82 phone, mandatory hidden KR, no selector/change handler, fixed initial/submit/completion context and explicit KR request, direct onboarding normalization, preserved roles and no password persistence; VM-only signup.');
