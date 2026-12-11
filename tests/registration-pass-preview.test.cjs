const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sandbox={module:{exports:{}}};vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../web/requirements-review/registration-pass-20261017/pass-model.js'),'utf8'),sandbox);const {create,normalizeLanguage}=sandbox.module.exports;
test('Korean gate requires successful eligible PASS plus mandatory consent',()=>{const model=create('ko');assert.equal(model.canContinue(true,true),false);const ticket=model.start();assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(ticket,'success'),true);assert.equal(model.canContinue(false,true),false);assert.equal(model.canContinue(true,false),true);});
test('provider underage/cancel/fail/expiry never grants eligibility',()=>{for(const result of ['underage','cancelled','failed','expired']){const model=create('ko'),ticket=model.start();assert.equal(model.finish(ticket,result),true);assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(ticket,'success'),false);}});
test('language changes discard proof without changing the selected KR requirement',()=>{const model=create('ko'),old=model.start();assert.equal(model.changeLanguage('en'),true);assert.equal(model.finish(old,'success'),false);assert.equal(model.canContinue(true,true),false);assert.equal(model.snapshot().countryCode,'KR');assert.equal(model.snapshot().method,'phone');assert.equal(model.changeLanguage('ko'),true);assert.equal(model.snapshot().passState,'reconfirm');assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(old,'success'),false);});
test('successful proof is discarded on expiry/reconfirmation or new attempt',()=>{for(const state of ['expired','reconfirm']){const model=create('ko'),ticket=model.start();model.finish(ticket,'success');model.invalidate(state);assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(ticket,'success'),false);}const model=create('ko'),old=model.start();model.finish(old,'success');const next=model.start();assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(old,'success'),false);assert.equal(model.finish(next,'success'),true);assert.equal(model.finish(next,'success'),false);});
test('country rather than language selects phone verification; overseas existing date preview remains',()=>{for(const lang of ['ko','en','de','ar','es','fr','it','ja']){const overseas=create(lang,undefined,'US');assert.equal(overseas.snapshot().method,'birthdate');assert.equal(overseas.start(),null);assert.equal(overseas.canContinue(true,true),true);assert.equal(overseas.canContinue(false,true),false);assert.equal(overseas.canContinue(true,false),false);const kr=create(lang,undefined,'KR');assert.equal(kr.snapshot().method,'phone');assert.equal(kr.canContinue(true,true),false);assert.ok(kr.start());}for(const lang of [null,'','xx','KO','zh'])assert.equal(normalizeLanguage(lang),'ko');});
test('model stores no DOB, name, phone or authentication secrets',()=>{const model=create('ko'),ticket=model.start();model.finish(ticket,'success');const state=Object.keys(model.snapshot());assert.deepEqual(state,['language','countryCode','method','channel','passState','revision','verified']);});
test('both official phone channels share age and mandatory-consent gates',()=>{for(const channel of ['pass-app','sms'])for(const result of ['success','underage','cancelled','failed','expired']){const model=create('ko',channel),ticket=model.start();assert.equal(ticket.channel,channel);assert.equal(model.finish(ticket,result),true);assert.equal(model.snapshot().channel,channel);assert.equal(model.canContinue(true,false),result==='success');assert.equal(model.canContinue(false,true),false);assert.equal(model.finish(ticket,'success'),false);}});
test('pending or successful channel changes invalidate old outcomes including roundtrip replay',()=>{for(const oldResult of [null,'success']){const model=create('ko','pass-app'),old=model.start();if(oldResult)model.finish(old,oldResult);assert.equal(model.changeChannel('sms'),true);assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(old,'success'),false);assert.equal(model.snapshot().channel,'sms');assert.equal(model.changeChannel('pass-app'),true);const current=model.start();assert.equal(model.finish(old,'success'),false);assert.equal(model.finish({...current,channel:'sms'},'success'),false);assert.equal(model.finish(current,'success'),true);}});
test('same/invalid channel does not create requests or force fallback',()=>{for(const channel of ['pass-app','sms']){const model=create('ko',channel),ticket=model.start();assert.equal(model.changeChannel(channel),false);assert.equal(model.changeChannel('otp'),false);assert.equal(model.finish(ticket,'failed'),true);assert.equal(model.snapshot().channel,channel);assert.equal(model.canContinue(true,true),false);const next=model.start();assert.equal(next.channel,channel);}assert.equal(create('en',undefined,'US').changeChannel('sms'),false);});
test('country roundtrips invalidate pending and successful responses; missing country cannot continue',()=>{for(const result of [null,'success']){const model=create('en','sms','KR'),old=model.start();if(result)model.finish(old,result);model.changeCountry('US');assert.equal(model.finish(old,'success'),false);model.changeCountry('KR');assert.equal(model.canContinue(true,true),false);assert.equal(model.finish(old,'success'),false);const next=model.start();assert.equal(model.finish(next,'success'),true);model.changeCountry('');assert.equal(model.canContinue(true,true),false);}assert.equal(create('en','sms','XX').canContinue(true,true),false);});
test('failed/cancelled/expired retries reject late and replayed tickets for both methods and all languages',()=>{for(const lang of ['ko','en','de','ar','es','fr','it','ja'])for(const channel of ['pass-app','sms'])for(const result of ['failed','cancelled','expired']){const model=create(lang,channel,'KR'),old=model.start();model.finish(old,result);assert.equal(model.canContinue(true,true),false);const next=model.start();assert.equal(next.channel,channel);assert.equal(model.finish(old,'success'),false);assert.equal(model.finish(next,'success'),true);assert.equal(model.canContinue(false,true),false);}});
test('phone preview copy has every state in eight languages without Korean fallback',()=>{const context={window:{}};vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../web/requirements-review/registration-pass-20261017/phone-copy.js'),'utf8'),context);for(const lang of ['ko','en','de','ar','es','fr','it','ja']){const copy=context.window.MIQPhonePreviewCopy[lang];for(const value of [...Object.values(copy).filter(value=>typeof value==='string'),...Object.values(copy.states)]){assert.ok(value);if(lang!=='ko')assert.doesNotMatch(value,/[가-힣]/);}}});

const webRoot=path.resolve(__dirname,'../web');

function signupRuntime(web, iso='KR') {
  const source=fs.readFileSync(path.join(web,'_shared/auth-account-enhancements.js'),'utf8');
  const start=source.indexOf('    var identityConfirm = ');
  function listener(selector, event) {
    const line=source.indexOf(selector+".addEventListener('"+event+"', function (",start);
    assert.notEqual(line,-1);
    const indent=source.slice(source.lastIndexOf('\n',line)+1,line).match(/^\s*/)[0];
    const end=source.indexOf('\n'+indent+'});',line);
    assert.notEqual(end,-1);
    return source.slice(line,end+indent.length+4);
  }
  const location={href:'https://example.invalid/machineiq/web/registration/web-registration-tobe-v3.html?lang=en'};
  const email={value:'reviewer@example.invalid',dataset:{}};
  const userId={value:'reviewer@example.invalid',dataset:{verifiedValue:'reviewer@example.invalid'}};
  const country={value:iso};
  const identityDialog={open:false,showModal(){this.open=true;},close(){this.open=false;}};
  const validPassword={value:'FixturePassword123!'};
  const prototypeRegistrations=[],controls={
    '#registrationPassword':validPassword,'#registrationPasswordConfirm':validPassword,
    '#registrationSubmit':{disabled:false},'#registrationName':{value:'Test Fixture'},
  };
  const listeners={};
  const fakeView={set(object,key,value){object[key]=value;},call(){}};
  const context={
    URL,location,email,userId,country,identityDialog,
    form:{addEventListener:(_,fn)=>listeners.submit=fn,removeAttribute(){}},
    identityConfirm:{addEventListener:(_,fn)=>listeners.confirm=fn},
    domestic:iso==='KR',domesticRegistration:()=>country.value==='KR',
    currentStep:'details',requiredTermsAccepted:()=>true,syncWebRegistrationMode(){},isApp:false,registrationStatus:{},
    MIQCommon:{view:fakeView},one:selector=>controls[selector],all:()=>[],
    roleValue:()=>'customer-owner',phone:{value:''},companyInput:{value:'Demo Company'},
    EMAIL_RULE:/^\S+@\S+\.\S+$/,PASSWORD_RULE:/\w{12}/,
    clearErrors(){},errorFor(){},setAlert(){},focusFirstInvalid(){},
    window:{
      MIQI18n:{language:()=>'en'},
      MIQCustomerAccess:{
        register(account){prototypeRegistrations.push(account);return {role:'customer_owner'};},
        url(_,role){return 'https://example.invalid/machineiq/web/registration/registration-complete.html?role='+role;}
      },
      setTimeout:callback=>callback(),
    },
  };
  vm.runInNewContext(listener('identityConfirm','click')+'\n'+listener('form','submit'),context);
  return {location,email,identityDialog,prototypeRegistrations,confirm:listeners.confirm,
    submit:()=>listeners.submit({preventDefault(){}})};
}
test('WEB KR shows the NICE review popup only after email verification; confirming never saves an account',()=>{
  const flow=signupRuntime(webRoot),original=flow.location.href;
  flow.submit();
  assert.equal(flow.identityDialog.open,false);
  flow.confirm();
  assert.equal(flow.location.href,original);
  flow.email.dataset.verifiedValue=flow.email.value;
  flow.submit();
  assert.equal(flow.identityDialog.open,true);
  flow.identityDialog.close();
  flow.confirm();
  assert.equal(flow.location.href,original);
  flow.submit();
  flow.email.value='changed@example.invalid';
  flow.confirm();
  assert.equal(flow.location.href,original);
  flow.email.value=flow.email.dataset.verifiedValue;
  flow.confirm();
  assert.equal(flow.identityDialog.open,false);
  assert.deepEqual(flow.prototypeRegistrations,[]);
  const next=new URL(flow.location.href);
  assert.equal(next.pathname,'/machineiq/web/registration/registration-complete.html');
  assert.deepEqual([...next.searchParams],[['preview','nice'],['lang','en']]);
});
test('WEB non-KR bypasses the NICE preview but still requires verified email',()=>{
  const flow=signupRuntime(webRoot,'US'),original=flow.location.href;
  flow.submit();
  assert.equal(flow.location.href,original);
  flow.email.dataset.verifiedValue=flow.email.value;
  flow.submit();
  assert.equal(flow.identityDialog.open,false);
  assert.equal(flow.prototypeRegistrations.length,1);
  assert.equal(new URL(flow.location.href).searchParams.has('preview'),false);
});
test('WEB NICE review completion explicitly disclaims account creation and offers only login',()=>{
  const source=fs.readFileSync(path.join(webRoot,'registration/registration-complete.html'),'utf8');
  const script=source.match(/<script>\s*([^]*?)<\/script>/)[1];
  const location=new URL('https://example.invalid/web/registration/registration-complete.html?preview=nice&lang=en');
  const nodes=Object.fromEntries(['title','completionTitle','completionMessage','completionHelp','completionNext']
    .map(id=>[id,{dataset:{},hidden:false}]));
  const handlers={};
  let language='en';
  const window={MIQI18n:{language:()=>language},get MIQCustomerAccess(){throw new Error('Cannot access account in review mode');}};
  vm.runInNewContext(script,{
    URL,URLSearchParams,location,window,
    document:{getElementById:id=>nodes[id],querySelector:id=>nodes[id],addEventListener:(event,callback)=>handlers[event]=callback},
    MIQCommon:{view:{set(object,key,value){object[key]=value;}}},
  });
  assert.equal(nodes.completionTitle.dataset.i18nKey,'signup.identityPreviewComplete');
  assert.match(nodes.completionMessage.textContent,/회원가입은 진행되지 않았습니다/);
  assert.equal(nodes.completionHelp.hidden,true);
  assert.equal(nodes.completionNext.href,'https://example.invalid/web/Login/login-tobe.html?lang=en');
  language='ja'; handlers['miq:languagechange']();
  assert.equal(nodes.completionNext.href,'https://example.invalid/web/Login/login-tobe.html?lang=ja');
});
test('WEB NICE demo disclaimer is localized in the eight supported languages',()=>{
  const sandbox={window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(webRoot,'_shared/i18n/messages-en.js'),'utf8'),sandbox);
  assert.equal(sandbox.window.MIQLocales.length,8);
  for(const {code} of sandbox.window.MIQLocales) {
    for(const key of ['signup.identityPreviewNotice','signup.identityPreviewComplete','signup.identityPreviewNoAccount']) {
      const copy=sandbox.window.MIQTranslations[code][key];
      assert.ok(copy,code+'/'+key);
      if(code!=='ko') assert.doesNotMatch(copy,/[가-힣]/);
    }
  }
});
