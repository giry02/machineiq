const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(__dirname,'..'),shared=path.resolve(app,'../../final-implementation/fleet-customer-requested-260813');
const packaged=fs.existsSync(path.join(app,'data/fleet.generated.js'));
const fleetSource=fs.readFileSync(packaged?path.join(app,'data/fleet.generated.js'):path.join(shared,'_mock-data/generated/fleet.generated.js'),'utf8');
const ctx=vm.createContext({window:{},Date});vm.runInContext(fleetSource,ctx);vm.runInContext(fs.readFileSync(path.join(app,'web-contracts.generated.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(app,'model.js'),'utf8'),ctx);
assert.equal(ctx.window.CustomerWebContracts.lithium,ctx.window.MIQLithiumListModel,'One shared battery model, no stale second copy');
const M=ctx.window.CustomerPrototype,fleet=ctx.window.MIQ_MOCK_DATA.fleet,rows=M.buildVehicles(fleet);
for(const [g,key] of [[1.19,null],[1.2,'s3'],[1.79,'s3'],[1.8,'s4'],[2.49,'s4'],[2.5,'s5'],[8,'s5'],[null,null],[NaN,null]])assert.equal(M.shockLevel(g),key);
for(const [from,to,hours] of [[22,6,8],[8,18,10],[0,0,24],[23,23,24],[23,22,23]])assert.equal(M.chargeWindow(from,to).duration,hours);
for(const value of [null,'',undefined,true,-1,24,1.5,'bad'])assert.equal(M.chargeWindow(value,6),null);
for(const v of rows){
  const month=M.metrics(v,'2026-08-01','2026-08-31'),sum={s3:0,s4:0,s5:0};
  if(!month)continue;
  if(!M.SHOW_SHOCK){
    assert.equal(month.shock,null);assert.equal(month.shockBands,null);
    continue;
  }
  assert.equal(Object.values(month.shockBands).reduce((a,b)=>a+b,0),month.shock);
  const web=M.web.shocks([v],'m','2026-08-01','2026-08-31');
  for(const key of Object.keys(sum))sum[key]=web.series[key].reduce((a,b)=>a+b,0);
  assert.equal(JSON.stringify(sum),JSON.stringify(month.shockBands),'Use the web period series, not a separate mobile allocation');
  const current=M.metrics(v,M.dates('m')[0],M.TODAY);
  if(current)assert.equal(Object.values(current.shockBands).reduce((a,b)=>a+b,0),current.shock);
}
const harnessSource=fs.readFileSync(path.join(__dirname,'helpers/customer-mobile-harness.js'),'utf8');
const start=harnessSource.indexOf('function harness('),end=harnessSource.length;
const read=f=>fs.readFileSync(path.join(app,f),'utf8');
const harness=vm.runInNewContext('('+harnessSource.slice(start,end<0?undefined:end)+')',{vm,URL,URLSearchParams,M,fleet,read});
const h=harness('#detail?equipmentId=demo-equipment-01');
if(M.SHOW_SHOCK){
  assert.match(h.html(),/<h2>충격<\/h2><button[^>]*shock-level-help-trigger/);
  assert.equal((h.html().match(/id="shock-level-help-trigger"/g)||[]).length,1);
  assert(h.html().includes('충격 강도별 건수'));
}
assert.equal((h.html().match(/class="source-note charge-feedback"/g)||[]).length,1);
assert.match(h.html(),/<div class="charge-save-row"><p class="source-note charge-feedback"/);
assert(h.html().includes('lithium-state-item is-danger'));assert(h.html().includes('전일 22:00 → 금일 06:00 · 8시간'));
const store=new Map();h.context.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
const hour=(name,value)=>h.listeners.change({target:{dataset:{chargeHour:name},value:String(value),hasAttribute:()=>false}});
const enabled=on=>h.listeners.change({target:{dataset:{},checked:on,hasAttribute:k=>k==='data-charge-enabled'}});
hour('from',8);hour('to',18);assert(h.html().includes('금일 08:00 → 금일 18:00 · 10시간'));assert.equal(store.size,0);
h.click({},'data-save-charge');assert.equal(store.size,1);assert(h.html().includes('저장했습니다.'));
hour('to',8);assert(h.html().includes('24시간'));h.click({},'data-save-charge');
enabled(false);
assert.equal((h.html().match(/<option value="" selected>예약 없음<\/option>/g)||[]).length,2);
assert.equal((h.html().match(/<select data-charge-hour="[^"]+" aria-label="[^"]+" disabled>/g)||[]).length,2);
assert(!h.html().includes('스마트 충전 꺼짐'),'An off draft has not been read back');
enabled(true);assert(h.html().includes('24시간'),'Returning to ON restores the current draft hours');
enabled(false);
const setItem=h.context.localStorage.setItem,readSetting=()=>JSON.parse([...store.values()][0]);
h.context.localStorage.setItem=()=>{throw Error('blocked');};
h.click({},'data-save-charge');
assert(h.html().includes('저장하지 못했습니다.'));
assert(!h.html().includes('스마트 충전 꺼짐'));
assert.equal(readSetting().on,true);
h.context.localStorage.setItem=setItem;
h.click({},'data-save-charge');
const offAck='장비가 스마트 충전 끄기 요청에 응답했습니다. 실제 적용 상태는 다시 조회해 주세요.';
assert(h.html().includes(offAck));
assert(h.html().includes('data-reload-charge'));
assert(!h.html().includes('스마트 충전 꺼짐'),'The simulated acknowledgment cannot establish OFF');
assert.equal(readSetting().on,true);
assert.equal(readSetting().pendingOff.on,false);
h.open('detail?equipmentId=demo-equipment-04');assert(h.html().includes('전일 22:00 → 금일 06:00'));
h.open('battery?equipmentId=demo-equipment-01');assert(h.html().includes(offAck),'Pending response remains isolated to the same vehicle');
const [storageKey,persisted]=[...store.entries()][0];
for(const invalid of [null,'{',JSON.stringify({...readSetting(),pendingOff:{on:true,from:8,to:8}})]){
  if(invalid===null)store.delete(storageKey);else store.set(storageKey,invalid);
  h.click({},'data-reload-charge');
  assert(h.html().includes('설정을 다시 조회하지 못했습니다.'));
  assert(!h.html().includes('스마트 충전 꺼짐'),'Readback cannot confirm a missing or altered persisted OFF request');
  assert.equal(store.get(storageKey)??null,invalid);
  store.set(storageKey,persisted);
}
h.context.localStorage.setItem=()=>{throw Error('blocked');};
h.click({},'data-reload-charge');assert(h.html().includes('설정을 다시 조회하지 못했습니다.'));
assert(!h.html().includes('스마트 충전 꺼짐'),'A failed readback cannot establish OFF');
h.context.localStorage.setItem=setItem;
h.click({},'data-reload-charge');assert(h.html().includes('스마트 충전 꺼짐'));
assert.equal(readSetting().on,false);
assert.equal(readSetting().pendingOff,undefined);
h.open('detail?equipmentId=demo-equipment-01');assert(h.html().includes('스마트 충전 꺼짐'));
enabled(true);assert(h.html().includes('24시간'));h.click({},'data-save-charge');assert(h.html().includes('저장했습니다.'));
assert.equal(readSetting().on,true);
const memoryOnly=harness('#detail?equipmentId=demo-equipment-01');
memoryOnly.listeners.change({target:{dataset:{},checked:false,hasAttribute:k=>k==='data-charge-enabled'}});
memoryOnly.click({},'data-save-charge');assert(memoryOnly.html().includes(offAck));
memoryOnly.click({},'data-reload-charge');assert(memoryOnly.html().includes('스마트 충전 꺼짐'),'In-memory readback works when Storage is unavailable');
for(const id of ['demo-equipment-02','demo-equipment-03','demo-equipment-12']){
  const non=harness('#detail?equipmentId='+id);assert(!non.html().includes('data-save-charge'));assert(!non.html().includes('lithium-state-grid'));non.click({},'data-save-charge');
}
for(const soc of [null,NaN,-1,101]){const missing=harness('#detail?equipmentId=demo-equipment-01',{'demo-equipment-01':{soc}});assert(missing.html().includes('lithium-state-item is-unknown'));assert(missing.html().includes('data-save-charge disabled'));assert.match(missing.html(),/<option value="" selected>수집 전<\/option>/);assert(!missing.html().includes('예약 없음'));}
const chargeFault=harness('#detail?equipmentId=demo-equipment-07');assert(chargeFault.html().includes('이상'));assert(chargeFault.html().includes('주의'));assert(chargeFault.html().includes('마지막 수신'));
const outside=harness('#detail?equipmentId=demo-equipment-08&role=customer_staff');assert(!outside.html().includes('data-save-charge'));
const battery=harness('#battery?equipmentId=demo-equipment-01');assert(battery.html().includes('data-save-charge'));assert(battery.html().includes('리튬 배터리 상태'));
const lead=harness('#battery?equipmentId=demo-equipment-12');assert(lead.html().includes('충전 예약'));assert(!lead.html().includes('data-save-charge'));
if(M.SHOW_SHOCK){
  const shock=harness('#shock?equipmentId=demo-equipment-04&period=m&from=2026-08-01&to=2026-08-31');
  for(const key of ['is-s3','is-s4','is-s5'])assert(shock.html().includes(key));
}else for(const role of Object.keys(M.ROLE_LABELS)){
  const scoped=M.scope(rows,{role}),id=scoped[0].equipmentId;
  const range={role,equipmentId:id,period:'m',from:'2026-08-01',to:'2026-08-31'};
  const visibleShock=/충격|shock-level-help|shock-breakdown|LQ-OPS-005|data-(?:route|kind|slot|notification-category|push-category)="shock"|shockWarningYn/;
  for(const [view,extra] of [['home'],['summary'],['detail'],['operation'],['engine'],['battery'],['services'],['supplies'],['reports'],['efficiency',{efficiencyMode:'daily'}],['efficiency',{efficiencyMode:'vehicle'}],['notifications',{notificationCategory:'shock'}],['settings'],['account']]){
    const route=harness('#'+view+'?'+new URLSearchParams({...range,...extra}));
    assert.doesNotMatch(route.html(),visibleShock,'No active shock UI: '+role+' '+view);
    if(view==='notifications')assert.equal(route.html(),harness('#notifications?'+new URLSearchParams({...range,notificationCategory:'all'})).html(),'Legacy category is standard inbox');
  }
  const old=harness('#shock?'+new URLSearchParams(range));
  assert.match(old.html(),/data-screen-id="LQ-OPS-002"/);
  assert.doesNotMatch(old.html(),visibleShock);
  assert(old.html().includes(M.vehicleNumberText(scoped[0].equipmentNumber)),'Legacy link opens the same authorized vehicle');
  for(const [key,value] of Object.entries(range))assert.equal(new URLSearchParams(new URL(old.url()).hash.split('?')[1]).get(key),value);
  const noVehicle=harness('#shock?role='+role);
  assert.equal(noVehicle.node('#header-title').textContent,'요약정보');
  const outside=rows.find(v=>!scoped.some(other=>other.equipmentId===v.equipmentId));
  if(outside){
    const denied=harness('#shock?'+new URLSearchParams({...range,equipmentId:outside.equipmentId}));
    assert.equal(denied.node('#header-title').textContent,'요약정보');
    assert(!denied.html().includes(M.vehicleNumberText(outside.equipmentNumber)),'Legacy link cannot disclose another group');
  }
}
console.log('PASS: battery/charge controls, shock route and model/UI behavior, customer roles and scope.');
