// Isolated prototype regression: no account API, storage writes or actual withdrawal.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const defaultApp=fs.existsSync(path.join(__dirname,'../signup.html'))?path.resolve(__dirname,'..'):path.resolve(__dirname,'../html/customer/mobile-prototype');
const app=path.resolve(process.argv[2]||defaultApp),read=file=>fs.readFileSync(path.join(app,file),'utf8');
const modelContext=vm.createContext({window:{},sessionStorage:{getItem:()=>null},Intl});
for(const file of ['web-contracts.generated.js','demo-data.generated.js','model.js'])vm.runInContext(read(file),modelContext);
const M=modelContext.window.CustomerPrototype,fleet=modelContext.window.MIQ_MOCK_DATA.fleet;
const rawHarness=fs.readFileSync(path.join(__dirname,'helpers/customer-mobile-harness.js'),'utf8');
// Expose this fixture's existing event registry only; production has no test hooks.
const harnessBody=rawHarness.slice(rawHarness.indexOf('function harness(')).replace('listeners};','listeners,fireWindow:type=>windowEvents[type]?.()};');
assert.notEqual(harnessBody,rawHarness.slice(rawHarness.indexOf('function harness(')));
const harness=vm.runInNewContext('('+harnessBody+')',{vm,URL,URLSearchParams,M,fleet,read});
const source=read('customer.js'),withdrawalSource=source.slice(source.indexOf('  function withdrawalPreview()'),source.indexOf('  function vehicleRequired()'));
assert.doesNotMatch(withdrawalSource,/fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|setItem|console\.|location|history|JSON\.stringify|CustomerOnboarding/,'Preview must not transmit, persist, navigate or change an account');
assert.doesNotMatch(withdrawalSource,/<input[^>]*\bname=/,'No native form-encoded password field');
assert.match(source,/window\.addEventListener\('pagehide',\(\)=>clearWithdrawalPreview\(\)\)/);
const pushKeys=['pushAlarmYn',...(M.SHOW_SHOCK?['shockWarningYn']:[]),'vehicleWarningYn','batteryWarningYn','suppliesWarningYn'];
const registrationPushKey='vehicleRegistrationResultYn',registrationPushLabel='차량등록 승인/반려';
const pushKeysFor=role=>role==='customer_owner'?[...pushKeys,registrationPushKey]:pushKeys;
const toggleMarkup=(html,key)=>html.match(new RegExp('<input[^>]*data-push-setting="'+key+'"[^>]*>'))?.[0];
const changePush=(h,key,checked)=>h.listeners.change({target:{dataset:{pushSetting:key},checked}});
const pushLabels=['PUSH 알림 받기',...(M.SHOW_SHOCK?['실시간 충격']:[]),'실시간 차량 에러','실시간 배터리 경고','소모품 교체 안내'];
const dataBefore=JSON.stringify(fleet);
function controls(h,role){
  const form=h.node('#withdrawal-preview-form');
  // The shared harness intentionally does not parse markup. Hydrate just these existing controls.
  form.id='withdrawal-preview-form';form.dataset.withdrawalRole=role;form.hidden=true;
  const password=h.node('#withdrawal-preview-password'),agreement=h.node('#withdrawal-preview-agree');
  password.id='withdrawal-preview-password';agreement.id='withdrawal-preview-agree';
  return {form,password,agreement,status:h.node('#withdrawal-preview-message'),trigger:h.node('[data-withdrawal-preview-open]'),submit:h.node('[data-withdrawal-preview-submit]')};
}
function passwordInput(h,c,value){c.password.value=value;h.listeners.input({target:c.password});}
function agreementChange(h,c,checked){c.agreement.checked=checked;h.listeners.change({target:c.agreement});}
function submit(h,form){let prevented=false;h.listeners.submit({target:form,preventDefault(){prevented=true;}});assert(prevented,'Every preview submit prevents navigation');}
function noMutation(h,url){
  assert.equal(h.url(),url,'Preview never changes a URL or login route');
  assert.equal(h.context.sessionStorage.getItem('linq-customer-prototype-authenticated-role'),'customer_owner');
  assert.equal(h.context.sessionStorage.getItem('linq-customer-prototype-pending-signup'),'preserved');
  assert.equal(h.context.sessionStorage.getItem('unrelated-key'),'preserved');
  assert.equal(JSON.stringify(fleet),dataBefore);
}
let cases=0;
for(const role of ['customer_owner','customer_staff'])for(const route of ['settings','account']){
  const h=harness('#'+route+'?role='+role),html=h.html(),label=role==='customer_owner'?'고객사 전체 탈퇴':'직원 탈퇴';
  assert.equal(html.includes('<small>차량 일련번호로 조회·신청</small>'),role==='customer_owner');
  assert.doesNotMatch(html,/시리얼\s*번호/);
  const account=html.match(/<section class="detail-card" data-screen-id="LQ-ACC-001">[\s\S]*?<\/section>/)?.[0];
  assert(account&&account.includes('<h2>내 정보</h2>'));
  assert.doesNotMatch(account,/<button|내 정보 수정/,'Keep the existing definition-only account card');
  assert.doesNotMatch(html,/추가 알림 설정|추가알림설정/);
  assert.deepEqual([...html.matchAll(/data-push-setting="([^"]+)"/g)].map(match=>match[1]),pushKeysFor(role),'Keep existing options and add registration results only for owner');
  assert.equal(html.includes('<strong>'+registrationPushLabel+'</strong>'),role==='customer_owner');
  if(role==='customer_owner')assert.match(toggleMarkup(html,registrationPushKey),/\bdisabled\b/,'Master off disables the registration setting');
  if(!M.SHOW_SHOCK)assert.doesNotMatch(html,/충격|shockWarningYn/,'No paused warning copy or control');
  assert.deepEqual([...html.matchAll(/<strong>([^<]+)<\/strong><\/span><input type="checkbox" data-push-setting=/g)].map(match=>match[1]),role==='customer_owner'?[...pushLabels,registrationPushLabel]:pushLabels,'Keep PUSH labels and order');
  assert.doesNotMatch(html,/공지사항\/마케팅 알림|data-push-setting="marketingYn"/);
  assert.match(html,/알림 내역은 발생 이력이며 PUSH 수신 설정과 구분됩니다/);
  h.listeners.change({target:{dataset:{pushSetting:'pushAlarmYn'},checked:true}});
  if(!M.SHOW_SHOCK){
    const afterMaster=h.html();
    h.listeners.change({target:{dataset:{pushSetting:'shockWarningYn'},checked:true}});
    assert.equal(h.html(),afterMaster,'Paused PUSH preference cannot be changed');
  }
  h.listeners.change({target:{dataset:{pushSetting:'vehicleWarningYn'},checked:true}});
  assert.match(h.html(),/data-push-setting="vehicleWarningYn" checked/);
  h.listeners.change({target:{dataset:{pushSetting:'pushAlarmYn'},checked:false}});
  for(const key of pushKeysFor(role).slice(1))assert.match(h.html(),new RegExp('data-push-setting="'+key+'"\\s+disabled'));
  assert.equal((html.match(/data-withdrawal-preview-open/g)||[]).length,1);
  assert.match(html,new RegExp('<strong>'+label+'<\\/strong>'));
  assert.match(html,/실제 비밀번호를 입력하지 마세요/);
  assert.match(html,/본인 확인·탈퇴 가능 조건 확인·계정 탈퇴·데이터 삭제는 실행되지 않습니다/);
  if(role==='customer_owner')for(const copy of ['대표·회사 소속 계정의 개인정보 정리','차량 조회 관계 중지','다른 대표가 있으면 진행할 수 없습니다','차량 이력은 보존됩니다'])assert(html.includes(copy));
  else assert.match(html,/대상은 본인 직원 계정이며 고객사 전체 탈퇴와 구분/);
  assert.match(html,/<input id="withdrawal-preview-password" type="password" autocomplete="off"/);
  assert.match(html,/<button type="submit"[^>]*data-withdrawal-preview-submit disabled>/);
  assert.equal(html.includes('data-route="approvals"'),role==='customer_owner');
  const c=controls(h,role),url=h.url();
  c.password.value='test-only-before-open';c.agreement.checked=true;submit(h,c.form);
  assert.equal(c.password.value,'');assert(!c.agreement.checked&&c.form.hidden);
  h.click({},'data-withdrawal-preview-open');assert(!c.form.hidden&&c.submit.disabled);assert.equal(c.trigger['aria-expanded'],'true');
  submit(h,c.form);assert.match(c.status.textContent,/임의의 테스트 문자열/);assert(!c.form.hidden);
  passwordInput(h,c,'test-only-not-a-real-password');assert(c.submit.disabled,'Password alone cannot enable confirmation');
  submit(h,c.form);assert.match(c.status.textContent,/동의에 체크/);
  passwordInput(h,c,'');agreementChange(h,c,true);assert(c.submit.disabled,'Consent alone cannot enable confirmation');
  passwordInput(h,c,'test-only-not-a-real-password');assert(!c.submit.disabled,'Both fields enable only the preview confirmation');
  agreementChange(h,c,false);assert(c.submit.disabled,'Revoking consent immediately disables confirmation');
  agreementChange(h,c,true);assert(!c.submit.disabled);
  passwordInput(h,c,'   ');assert(c.submit.disabled,'Whitespace is not a preview password');
  passwordInput(h,c,'test-only-not-a-real-password');assert(!c.submit.disabled);
  h.click({},'data-withdrawal-preview-cancel');assert(c.form.hidden&&!c.agreement.checked&&c.submit.disabled);assert.equal(c.password.value,'');assert.match(c.status.textContent,/시연을 취소/);
  noMutation(h,url);
  h.click({},'data-withdrawal-preview-open');assert(!c.form.hidden&&c.status.hidden&&!c.agreement.checked&&c.submit.disabled);assert.equal(c.password.value,'');
  passwordInput(h,c,'<script>test-only</script>');agreementChange(h,c,true);assert(!c.submit.disabled);submit(h,c.form);
  assert(c.form.hidden&&!c.agreement.checked&&c.submit.disabled);assert.equal(c.password.value,'');assert.equal(c.trigger['aria-expanded'],'false');
  assert.match(c.status.textContent,/시연 확인이 완료/);assert.match(c.status.textContent,/실제 계정은 탈퇴되지 않았으며 데이터도 삭제되지 않았습니다/);
  assert(!c.status.textContent.includes('<script>'));
  noMutation(h,url);
  h.click({},'data-withdrawal-preview-open');c.password.value='test-only-before-leaving';c.agreement.checked=true;
  h.open('home?role='+role);assert.equal(c.password.value,'');assert(!c.agreement.checked&&c.form.hidden);
  c.form.hidden=false;c.password.value='stale-test-only';c.agreement.checked=true;submit(h,c.form);
  assert.equal(c.password.value,'');assert(c.form.hidden,'An out-of-view submit cannot complete');
  h.open(route+'?role='+role);c.form.dataset.withdrawalRole=role;
  h.click({},'data-withdrawal-preview-open');c.password.value='test-only-before-pagehide';c.agreement.checked=true;
  h.fireWindow('pagehide');assert.equal(c.password.value,'');assert(!c.agreement.checked&&c.form.hidden&&c.status.hidden&&c.submit.disabled);
  h.click({},'data-withdrawal-preview-open');c.password.value='test-only-before-role-change';c.agreement.checked=true;
  const nextRole=role==='customer_owner'?'customer_staff':'customer_owner';
  h.listeners.change({target:{dataset:{control:'role'},value:nextRole}});
  assert.equal(c.password.value,'');assert(!c.agreement.checked&&c.form.hidden);
  assert(h.html().includes(nextRole==='customer_owner'?'고객사 전체 탈퇴':'직원 탈퇴'));
  c.form.hidden=false;c.password.value='stale-role-test-only';c.agreement.checked=true;submit(h,c.form);
  assert.equal(c.password.value,'');assert(c.form.hidden,'Stale role form cannot complete');
  cases++;
}
const publicFixtures=M.registrationPushExamples();
const publicResults=M.recentNotifications(M.registrationPushHistory(publicFixtures,M.REGISTRATION_PREVIEW_APPLICANT));
assert.equal(publicResults.length,2);
assert.deepEqual(Array.from(publicResults,item=>M.pushPresentation(item).label).sort(),['차량등록 반려','차량등록 승인']);
assert(publicResults.every(item=>!item.equipmentId),'Result history is independent of the approved vehicle roster');
assert.equal(M.registrationPushHistory(publicFixtures,'new-owner').length,0,'Public examples do not belong to a signed-up owner');
const [fixture]=publicFixtures;
const ownId='qa-owner';
const records=[
  {id:'qa-approved',requestedById:ownId,status:'APRV',vehicle:'TEST_APPROVED',processedAt:fixture.processedAt},
  {id:'qa-rejected',requestedById:ownId,status:'RJCT',vehicle:'TEST_REJECTED',processedAt:fixture.processedAt,reason:'<재신청 안내>'},
  {id:'qa-pending',requestedById:ownId,status:'REQ',vehicle:'TEST_PENDING',processedAt:fixture.processedAt},
  {id:'qa-foreign',requestedById:'different-owner',status:'APRV',vehicle:'TEST_FOREIGN',processedAt:fixture.processedAt},
  {id:'qa-unstamped',requestedById:ownId,status:'APRV',vehicle:'TEST_UNSTAMPED',processedAt:''}
];
const ownAlerts=M.registrationPushHistory([...records,{...records[0]}],ownId);
assert.deepEqual(Array.from(ownAlerts,item=>item.pushType).sort(),['vehicle-registration-approved','vehicle-registration-rejected'],'Deduplicate terminal results; ignore pending, other owner and unprocessed rows');
for(const role of ['customer_owner','customer_staff']){
  const h=harness('#settings?role='+role),owner=role==='customer_owner';
  changePush(h,registrationPushKey,true);
  if(owner)assert.doesNotMatch(toggleMarkup(h.html(),registrationPushKey),/\bchecked\b/,'Master off blocks individual preference changes');
  changePush(h,'pushAlarmYn',true);
  changePush(h,registrationPushKey,true);
  if(owner)assert.match(toggleMarkup(h.html(),registrationPushKey),/\bchecked\b/);
  else assert.equal(toggleMarkup(h.html(),registrationPushKey),undefined,'Staff cannot turn on an owner-only preference');
  changePush(h,'pushAlarmYn',false);
  if(owner){assert.match(toggleMarkup(h.html(),registrationPushKey),/\bdisabled\b/);assert.doesNotMatch(toggleMarkup(h.html(),registrationPushKey),/\bchecked\b/);}
  h.open('notifications?notificationCategory=other&role='+role);
  for(const word of ['차량등록 승인','차량등록 반려'])assert.equal(h.html().includes(word),owner,'Public result history is per demo role even with PUSH off');
  if(owner)assert.match(h.html(),/기타 알림 2건/);
  let applicantId=ownId;
  h.context.window.CustomerOnboarding={current:()=>({userId:applicantId,name:'가입 시연',company:'시연 업체',email:'fixture@example.invalid',role}),requiresVehicle:()=>true,requests:()=>records};
  h.open('settings?role='+role);
  assert.match(h.html(),/시연 업체/);assert.match(h.html(),/data-withdrawal-preview-open/);
  assert(h.html().includes(owner?'고객사 전체 탈퇴':'직원 탈퇴'));
  assert.deepEqual([...h.html().matchAll(/data-push-setting="([^"]+)"/g)].map(match=>match[1]),owner?['pushAlarmYn',registrationPushKey]:[],'Vehicle-required onboarding exposes only the owner registration PUSH');
  if(owner){
    changePush(h,'pushAlarmYn',true);changePush(h,registrationPushKey,true);
    assert.match(toggleMarkup(h.html(),registrationPushKey),/\bchecked\b/);
  }
  h.open('notifications?notificationCategory=other&role='+role);
  if(owner){
    assert.match(h.url(),/#notifications\?/,'Approval/rejection are readable before a vehicle is registered');
    assert.equal(Number(h.node('#notification-count').textContent),2);
    assert.match(h.html(),/차량등록 승인/);assert.match(h.html(),/차량등록 반려/);
    assert.match(h.html(),/TEST_APPROVED/);assert.match(h.html(),/TEST_REJECTED/);
    for(const hidden of ['TEST_PENDING','TEST_FOREIGN','TEST_UNSTAMPED'])assert(!h.html().includes(hidden));
    for(const sample of publicFixtures)assert(!h.html().includes(sample.vehicle),'Signed-up owner must not see combined public fixtures');
    applicantId='unrelated-owner';
    h.open('settings?role='+role);
    assert.doesNotMatch(toggleMarkup(h.html(),registrationPushKey),/\bchecked\b/,'Different owner identity must not inherit a prior preference');
    h.open('notifications?notificationCategory=other&role='+role);
    assert.equal(h.node('#notification-count').textContent,'');
    assert.doesNotMatch(h.html(),/TEST_APPROVED|TEST_REJECTED/);
  }else{
    assert.match(h.url(),/#vehicleRequired\?/);
    assert.equal(h.node('#notification-count').textContent,'');
    assert.doesNotMatch(h.html(),/TEST_APPROVED|TEST_REJECTED/);
  }
}
new vm.Script(source);
console.log('PASS mobile settings: '+cases+' role/routes, definition-only profile, role-scoped registration PUSH setting and results, owner inbox before vehicle approval, inline withdrawal and secret clearing, no actual account or storage mutation.');
