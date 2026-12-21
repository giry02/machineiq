// Published customer registration parity: local fixtures only (no API, camera, or browser).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(app,file),'utf8');
const load=name=>{const c={module:{exports:{}}};vm.runInNewContext(read(name),c);return c.module.exports;};
const R=load('vehicle-registration.js'),O=load('onboarding.js');
const fdb={plate:'FDB19-5127-00000',canonical:'FDB19-000000',legacy:'FDB19-00000',terminal:100};
const fbh={plate:'FBH28-3314-70052',canonical:'FBH28-070052',legacy:'FBH28-331470052',terminal:331470052};
const examples=[fdb,fbh],sample='FBA32_LOCAL_001';
const missing='등록 가능한 차량 정보를 찾을 수 없습니다. 일련번호를 다시 확인해 주세요. 현재 지원하지 않는 기종은 추후 지원될 예정입니다.';
const guide='등록 전까지의 누적거리를 입력해 주세요. 입력한 값은 차량의 누적거리 기준으로 사용됩니다.';
const field='#registration-initial-distance';
const timeGuide='등록 전까지의 누적시간을 입력해 주세요. 입력한 값은 차량의 누적시간 기준으로 사용됩니다.';
const timeField='#registration-initial-time';
for(const [km,m] of [['0',0],['1234.56',1234560],['0.0004',0],['0.0005',1],['9007199254740',9007199254740000]])
  assert.equal(R.initialDistanceMeters(km),m);
for(const bad of ['',null,undefined,' ','-1','1e3','1,234.56','Infinity','9007199254741',NaN])
  assert.equal(R.initialDistanceMeters(bad),null);
for(const [hours,seconds] of [['0',0],['1.5',5400],['12.5',45000],['0.001',4],['0.0001',0],['2501999792983',9007199254738800]])
  assert.equal(R.initialTimeSeconds(hours),seconds);
for(const bad of ['',null,undefined,' ','-1','-0.001','1e3','1,234.56','Infinity','2501999792984',NaN])
  assert.equal(R.initialTimeSeconds(bad),null);
for(const [raw,expected] of [
  ...examples.flatMap(e=>[[e.plate,e.canonical],[e.canonical,e.canonical]]),
  ['fdb19-5127-00000','fdb19-000000'],['A1B23-1234-98765','A1B23-098765'],
  ['FDB1-5127-00000','FDB1-00000'],['FDB190-5127-00000','FDB190-00000'],
  ['FDB19-512-00000','FDB19-00000'],['FDB19-51270-00000','FDB19-00000'],
  ['FDB19-5127-0000','FDB19-0000'],['FDB19-5127-000000','FDB19-000000'],
  ['FDB19-5127-00000-01','FDB19-00000-01'],['FDB19-00000','FDB19-00000'],['FBH28-331470052','FBH28-331470052'],
])
  assert.equal(R.normalizeEquipmentNumber(raw),expected);
for(const lookup of [R.lookup,R.preview]){
  assert.equal(lookup('UNKNOWN').error,missing);
  assert.equal(lookup('UNKNOWN').code,'NOT_FOUND');
  assert.equal(lookup('FBA32_LOCAL_USED').code,'REGISTERED');
  assert.equal(lookup(sample,[{vehicle:sample}]).code,'PENDING');
  const known=R.catalog.vehicles.find(row=>row.serial===sample),dealers=R.catalog.dealers;
  for(const [fixtures,code] of [
    [null,'UNAVAILABLE'],[{vehicles:[known,known],dealers},'AMBIGUOUS'],
    [{vehicles:[known],dealers:{}},'INCOMPLETE'],[{vehicles:[{...known,supported:false}],dealers},'UNSUPPORTED'],
  ]){
    const failure=lookup(sample,[],fixtures);assert.equal(failure.code,code);
    assert.equal(failure.error.includes('추후 지원'),code==='UNSUPPORTED');
  }
  for(const e of examples){
    for(const input of [e.plate,e.plate.toLowerCase(),e.canonical]){
      const result=lookup(input);
      assert(!result.error);
      assert.equal(result.equipmentNumber,e.canonical);assert.equal(result.terminalId,e.terminal);
      const request=R.createRequestRecord(result,'customer_owner','12.345','1.5');
      assert.equal(request.vehicle,e.canonical);assert.equal(request.equipmentNumber,e.canonical);
      assert.equal(request.terminalId,e.terminal);assert.equal(request.cumulativeDistance,12345);
      assert.equal(request.cumulativeTimeVal,5400);
      assert.equal(request.status,'REQ');
      assert.equal(R.createRequestRecord(result,'customer_staff','0'),null);
      for(const invalid of ['','-1','9007199254741'])
        assert.equal(R.createRequestRecord(result,'customer_owner',invalid),null);
      for(const invalid of ['','-1','2501999792984'])
        assert.equal(R.createRequestRecord(result,'customer_owner','0',invalid),null);
      for(const retained of [e.plate,e.canonical,e.legacy])for(const fieldName of ['vehicle','equipmentNumber'])
        assert.equal(lookup(input,[{vehicle:'OTHER',[fieldName]:retained}]).code,'PENDING');
    }
    assert.equal(lookup(e.legacy).code,'NOT_FOUND','Previous fixture aliases only prevent duplicate requests');
  }
}
const profile={role:'customer_owner',userId:'owner.fixture',email:'owner@example.invalid',name:'시연 고객',company:'시연 업체'};
function store(legacy){
  const values=new Map();
  let writes=0;
  const storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>{writes++;values.set(key,value);}};
  const api=O.create(storage);assert(api.register(profile));
  if(legacy)values.set(O.key,JSON.stringify({...JSON.parse(values.get(O.key)),requests:[legacy]}));
  return {api,storage,serialized:()=>values.get(O.key),writes:()=>writes};
}
for(const e of examples)for(const status of ['REQ','APRV','RJCT'])for(const retained of [e.plate,e.canonical,e.legacy])for(const key of ['vehicle','equipmentNumber']){
  const state=store({id:'legacy',status,vehicle:'OTHER',[key]:retained,extra:{preserve:true}});
  const before=state.serialized(),writes=state.writes(),request=R.createRequestRecord(R.lookup(e.plate),'customer_owner',0);
  assert.equal(state.api.addRequest(request,R.isDuplicate),false);
  assert.equal(state.serialized(),before);assert.equal(state.writes(),writes);
}
{
  const state=store(),before=state.serialized(),writes=state.writes();
  for(const cumulativeTimeVal of [null,'','1.5',-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    assert.equal(state.api.addRequest({vehicle:sample,cumulativeDistance:1234,cumulativeTimeVal},R.isDuplicate),false);
    assert.equal(state.serialized(),before);assert.equal(state.writes(),writes);
  }
}

// Isolated controller DOM stub; rebuild dynamic result fields from the actual returned markup.
function controller(account){
  const nodes=new Map(),events={};let markup='';
  function node(key){
    if(!nodes.has(key)){
      let value='',html='';
      nodes.set(key,{attributes:{},focusCount:0,hidden:false,selectionStart:0,
        get value(){return value;},set value(next){value=String(next);this.selectionStart=value.length;},
        setAttribute(k,v){this.attributes[k]=String(v);},removeAttribute(k){delete this.attributes[k];},
        focus(){this.focusCount++;},get innerHTML(){return html;},set innerHTML(next){
          html=String(next);
          if(key==='#vehicle-registration-result'){
            for(const id of [field,timeField]){
              nodes.delete(id);nodes.delete(id+'-error');
              const rendered=html.match(new RegExp('<input\\b[^>]*id="'+id.slice(1)+'"[^>]*>'))?.[0];
              if(rendered)node(id).value=rendered.match(/\bvalue="([^"]*)"/)?.[1]||'';
            }
          }
        }
      });
    }
    return nodes.get(key);
  }
  const query=key=>[field,field+'-error',timeField,timeField+'-error'].includes(key)
    ? node('#vehicle-registration-result').innerHTML.includes('id="'+key.slice(1)+'"')?node(key):null
    : key.startsWith('#')?markup.includes('id="'+key.slice(1)+'"')?node(key):null:node(key);
  const document={querySelector:query,addEventListener:(name,fn)=>events[name]=fn};
  const window={document,CustomerOnboarding:account};
  vm.runInNewContext(read('vehicle-registration.js'),{window,document});
  const api=window.CustomerVehicleRegistration;
  function render(role){
    markup=api.render({role});
    node('#vehicle-registration-result').innerHTML=/<div id="vehicle-registration-result"[^>]*>([\s\S]*)<\/div><\/div>$/.exec(markup)?.[1]||'';
    return markup;
  }
  const lookup=()=>events.submit({target:{id:'vehicle-registration-form'},preventDefault(){}});
  const next=()=>events.click({target:{closest:()=>({dataset:{},hasAttribute:attr=>attr==='data-registration-next'})}});
  const input=(value,inputType='insertText')=>{
    const target=Object.assign(node('#registration-vehicle'),{value,name:'vehicle',form:{id:'vehicle-registration-form'}});
    events.input({target,inputType});return target.value;
  };
  const km=value=>{const target=query(field);assert(target);Object.assign(target,{id:field.slice(1),name:'initialDistance',value});events.input({target});};
  const hours=value=>{const target=query(timeField);assert(target);Object.assign(target,{id:timeField.slice(1),name:'initialTime',value});events.input({target});};
  const result=()=>node('#vehicle-registration-result').innerHTML;
  return {api,render,lookup,next,input,km,hours,result,query,node};
}
for(const e of examples){
  const state=store(),h=controller(state.api),initial=h.render(profile.role);
  assert.equal((initial.match(/<input\b/g)||[]).length,1);
  assert(!initial.includes(field.slice(1)));
  assert(!initial.includes(timeField.slice(1)));
  assert.equal(h.input(e.plate.replaceAll('-',''),'insertFromPaste'),e.plate);
  h.lookup();
  assert.equal(h.node('#registration-vehicle').value,e.plate);
  assert(h.result().includes('<dt>차량 일련번호</dt><dd>'+e.canonical+'</dd>'));
  assert(h.result().includes('<dt>단말기 ID</dt><dd>'+e.terminal+'</dd>'));
  assert(h.result().includes(guide));assert.equal(h.query(field).value,'0');
  assert(h.result().includes(timeGuide));assert.equal(h.query(timeField).value,'0');
  assert(h.result().indexOf(field.slice(1))<h.result().indexOf(timeField.slice(1)));
  assert(h.result().indexOf(timeField.slice(1))<h.result().indexOf('data-registration-next'));
  assert.match(h.result(),/<input[^>]*id="registration-initial-time"[^>]*inputmode="decimal"[^>]*min="0"[^>]*step="any"[^>]*>\s*<span>H<\/span>/);
  h.km('7.25');h.hours('8.5');h.input(e.canonical);assert.equal(h.query(field),null);assert.equal(h.query(timeField),null);h.next();
  assert.equal(state.api.requests().length,0);h.lookup();assert.equal(h.query(field).value,'0');
  assert.equal(h.query(timeField).value,'0');
  h.km('99');h.hours('10.5');h.input('UNKNOWN');h.lookup();assert(h.result().includes(missing));assert.equal(h.query(field),null);assert.equal(h.query(timeField),null);h.next();
  assert.equal(state.api.requests().length,0);
  h.input(e.plate);h.lookup();assert.equal(h.query(field).value,'0');
  assert.equal(h.query(timeField).value,'0');
  for(const invalid of ['','-0.1','9007199254741']){
    h.km(invalid);h.next();assert.equal(state.api.requests().length,0);
    assert.equal(h.query(field).attributes['aria-invalid'],'true');
    assert(h.query(field+'-error').textContent);assert(h.query(field).focusCount>0);
  }
  h.km('1234.56');assert(!h.query(field).attributes['aria-invalid']);
  for(const invalid of ['','-0.1','2501999792984']){
    h.hours(invalid);h.next();assert.equal(state.api.requests().length,0);
    assert.equal(h.query(timeField).attributes['aria-invalid'],'true');
    assert(h.query(timeField+'-error').textContent);assert(h.query(timeField).focusCount>0);
    assert.equal(h.query(field).value,'1234.56');
  }
  h.hours('1.5');assert(!h.query(timeField).attributes['aria-invalid']);h.next();
  assert(h.result().includes('신청 접수 완료'));
  assert(h.result().includes('<dt>차량 일련번호</dt><dd>'+e.canonical+'</dd>'));
  assert(!h.result().includes(e.plate));assert.equal(h.query(field),null);
  assert.equal(h.query(timeField),null);
  const saved=state.api.requests()[0];
  assert.equal(saved.vehicle,e.canonical);assert.equal(saved.equipmentNumber,e.canonical);
  assert.equal(saved.cumulativeDistance,1234560);assert.equal(saved.status,'REQ');assert(state.api.requiresVehicle());
  assert.equal(saved.cumulativeTimeVal,5400);
  assert(!Object.hasOwn(saved,'initialTime'),'Persistent units are seconds, not displayed hours');
  assert.equal(O.create(state.storage).requests()[0].cumulativeDistance,1234560);
  assert.equal(O.create(state.storage).requests()[0].cumulativeTimeVal,5400);
  for(const input of [e.canonical,e.plate]){h.input(input);h.lookup();assert(h.result().includes('이미 신청한 차량'));assert(!h.result().includes('추후 지원'));assert.equal(h.query(field),null);assert.equal(h.query(timeField),null);}
  h.next();assert.equal(state.api.requests().length,1);
}
const defaultState=store(),defaultController=controller(defaultState.api);
defaultController.render(profile.role);assert(defaultController.api.set('vehicle',sample,true));defaultController.lookup();
assert.equal(defaultController.query(field).value,'0');assert.equal(defaultController.query(timeField).value,'0');defaultController.next();assert.equal(defaultState.api.requests()[0].cumulativeDistance,0);assert.equal(defaultState.api.requests()[0].cumulativeTimeVal,0);
const denied=store();assert(denied.api.register({...profile,role:'customer_staff'}));const staff=controller(denied.api);
assert(!staff.render('customer_staff').includes('vehicle-registration-form'));assert.equal(staff.query(field),null);
assert.equal(staff.query(timeField),null);
assert.equal(denied.api.addRequest(R.createRequestRecord(R.lookup(fbh.plate),'customer_owner','0'),R.isDuplicate),false);

// Published role/vehicle screens must not acquire registration-only distance/time edit fields.
const context=vm.createContext({window:{},Intl});
for(const file of ['web-contracts.generated.js','demo-data.generated.js','model.js'])vm.runInContext(read(file),context);
const M=context.window.CustomerPrototype,fleet=context.window.MIQ_MOCK_DATA.fleet,vehicle=M.buildVehicles(fleet)[0];
const harnessSource=fs.readFileSync(path.join(__dirname,'helpers/customer-mobile-harness.js'),'utf8');
const harness=vm.runInNewContext('('+harnessSource.slice(harnessSource.indexOf('function harness('))+')',{vm,URL,URLSearchParams,M,fleet,read});
for(const role of ['customer_owner','customer_staff'])for(const route of ['settings?role='+role,'detail?role='+role+'&equipmentId='+vehicle.equipmentId]){
  assert(!harness('#'+route).html().includes(field.slice(1)));assert(!harness('#'+route).html().includes('최초 누적거리'));
  assert(!harness('#'+route).html().includes(timeField.slice(1)));assert(!harness('#'+route).html().includes('최초 누적시간'));
}
console.log('PASS published mobile registration: real local catalog, canonical 5-4-5 serials, legacy duplicate scope, initial km→m and H→seconds validation and storage, owner-only controls, no account approval or actual transport.');
