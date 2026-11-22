const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(process.argv[2] || (fs.existsSync(path.join(__dirname, '../signup.html')) ? path.join(__dirname, '..') : path.join(__dirname, '../html/customer/mobile-prototype')));
const html = fs.readFileSync(path.join(root, 'signup.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'signup.js'), 'utf8');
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
if (country) assert(country.includes('type="hidden"') && country.includes('value="KR"'), 'Published review keeps only its original internal KR context');
assert(/id="signup-phone-prefix">\+82<\/span>/.test(account), 'Existing Korean prefix is unchanged');
assert(/id="signup-phone"[^>]*name="phone"[^>]*type="tel"[^>]*autocomplete="tel-national"[^>]*data-required/.test(account));
assert(account.includes('data-error-for="signup-phone"'), 'Phone error feedback remains associated');
assert(address.includes('id="signup-state"') && address.includes('id="signup-city"') && address.includes('id="signup-address"'));
assert(!script.includes("$('#signup-country')"), 'Removed selector has no dangling form handler');
assert(script.includes("errorFor(phone, '국가번호를 제외한 숫자 6~15자를 입력해 주세요.')"), 'Existing phone validation remains');
new vm.Script(script);
console.log('PASS signup layout: one account-section phone, no country selector, unchanged prefix/validation/address fields');
