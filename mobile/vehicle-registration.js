// Local registration preview. No API request, fleet mutation, or persistent storage.
(function(root){
  'use strict';
  const fields={vehicle:'차량 일련번호'};
  const catalog=Object.freeze({
    vehicles:[{serial:'FBA32_LOCAL_001',model:'B30S-7',dealerId:'local-a'},{serial:'FBA32_LOCAL_002',model:'B30S-7',dealerId:'local-b'},{serial:'FBA32_LOCAL_USED',model:'B30S-7',dealerId:'local-a',registered:true},{serial:'FDB19-000000',model:'D50EV-9',dealerId:'local-a',terminalId:100},{serial:'FBA32-224250533',model:'B30S-7',dealerId:'local-a',terminalId:224250533},{serial:'FBH28-070052',model:'B28S-7',dealerId:'151',terminalId:331470052}],
    dealers:{'local-a':'로컬 확인 딜러 A','local-b':'로컬 확인 딜러 B','151':'밥캣코리아 중부딜러'}
  });
  const normalize=value=>String(value??'').trim().toUpperCase();
  // Match WEB's nameplate typing; this is display editing, not lookup normalization.
  function formatNameplateInput(value,typing){
    const input=String(value??'');
    const compact=/^([A-Z0-9]{5})([0-9]{4})([0-9]{5})$/i.exec(input);
    if(compact)return compact.slice(1).join('-');
    if(!typing)return input;
    const boundary=/^([A-Z0-9]{5}(?:-[0-9]{4})?)-{0,2}$/i.exec(input);
    return boundary?boundary[1]+'-':input;
  }
  function normalizeEquipmentNumber(value){
    const serial=String(value??'').trim();
    const [prefix,middle,...suffix]=serial.split('-');
    const model=prefix.trim(),batch=middle?.trim()??'';
    const tail=suffix.join('-').trim();
    if(!model||!/^\d+$/.test(batch)||!tail)return serial;
    const nameplate=/^[A-Z0-9]{5}$/i.test(model)&&/^\d{4}$/.test(batch)&&/^\d{5}$/.test(tail);
    return model+'-'+(nameplate?'0'+tail:tail);
  }
  const valid=value=>/^[A-Z0-9][A-Z0-9_-]{2,63}$/.test(normalize(value));
  // WEB vehicle registration stores decimal km/H as whole metres/seconds.
  function initialMetricValue(value,multiplier){
    const text=String(value??'').trim();
    if(!/^\d+(?:\.\d+)?$/.test(text))return null;
    const total=Math.round(Number(text)*multiplier);
    return Number.isSafeInteger(total)&&total>=0?total:null;
  }
  const initialDistanceMeters=value=>initialMetricValue(value,1000);
  const initialTimeSeconds=value=>initialMetricValue(value,3600);
  const notFoundMessage='등록 가능한 차량 정보를 찾을 수 없습니다. 일련번호를 다시 확인해 주세요. 현재 지원하지 않는 기종은 추후 지원될 예정입니다.';
  const failure=(code,error,field='vehicle')=>({code,error,field});
  // Vue handoff: preserve strict validation. Replace this fixture catalog with
  // authoritative API data and revalidate at save; never use preview() in production.
  // Only the two corrected preview fixtures are legacy aliases; other short serials remain distinct.
  const legacyFixtureAliases=Object.freeze({'FDB19-00000':'FDB19-000000','FBH28-331470052':'FBH28-070052'});
  const duplicate=(equipmentNumber,records)=>Array.isArray(records)&&records.some(item=>{
    const target=normalize(equipmentNumber),raw=normalize(item?.vehicle),saved=normalize(item?.equipmentNumber);
    const keys=[raw,saved];
    const fullNameplate=/^[A-Z0-9]{5}-\d{4}-\d{5}$/;
    if(!saved||fullNameplate.test(raw))keys.push(normalize(normalizeEquipmentNumber(raw)));
    if(fullNameplate.test(saved))keys.push(normalize(normalizeEquipmentNumber(saved)));
    return keys.some(key=>key&&(key===target||legacyFixtureAliases[key]===target));
  });
  const matchedTerminal=record=>Number.isSafeInteger(record?.terminalId)&&record.terminalId>0?{terminalId:record.terminalId}:{};
  function lookup(vehicle,records=[],fixtures=catalog){
    const equipmentNumber=normalizeEquipmentNumber(vehicle);
    vehicle=normalize(vehicle);
    if(!vehicle)return failure('SERIAL_REQUIRED','차량 일련번호를 입력해 주세요.');
    if(!valid(vehicle))return failure('INVALID_SERIAL','차량 일련번호를 확인해 주세요. 영문·숫자·밑줄·하이픈 3~64자로 입력합니다.');
    if(!Array.isArray(fixtures?.vehicles)||!fixtures?.dealers||!Array.isArray(records))return failure('UNAVAILABLE','차량 정보를 조회하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    const matches=fixtures.vehicles.filter(item=>item?.serial===normalize(equipmentNumber));
    if(!matches.length)return failure('NOT_FOUND',notFoundMessage);
    if(matches.length!==1)return failure('AMBIGUOUS','차량 정보가 중복되어 담당 딜러를 확인할 수 없습니다. 관리자에게 문의해 주세요.');
    const v=matches[0];
    if(v.registered)return failure('REGISTERED','이미 등록된 차량입니다. 기존 등록 정보를 확인해 주세요.');
    if(duplicate(equipmentNumber,records))return failure('PENDING','이미 신청한 차량입니다. 기존 신청 정보를 확인해 주세요.');
    if(v.supported===false)return failure('UNSUPPORTED',notFoundMessage);
    const dealer=Object.hasOwn(fixtures.dealers,v.dealerId)?fixtures.dealers[v.dealerId]:null;
    if(!v.model||!dealer)return failure('INCOMPLETE','차량 기종 또는 담당 딜러 정보가 없습니다. 관리자에게 문의해 주세요.');
    return {vehicle,equipmentNumber:v.serial,model:v.model,dealer,dealerId:v.dealerId,...matchedTerminal(v)};
  }
  // These are known local fixtures only; no unknown serial is given fake vehicle data.
  function preview(vehicle,records=[],fixtures=catalog){
    const found=lookup(vehicle,records,fixtures);
    if(found.error)return found;
    return {...found,vehicle:String(vehicle??'').trim(),model:found.model+' (예시)',dealer:found.dealer+' (예시)'};
  }
  const dateText=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(date);
  let requestSequence=0;
  function createRequestRecord(result,role,distanceKm='0',timeHours='0'){
    if(role!=='customer_owner'||!result||result.error||typeof result.vehicle!=='string'||!result.vehicle.trim()||!result.model||!result.dealer)return null;
    const equipmentNumber=normalize(result.equipmentNumber??normalizeEquipmentNumber(result.vehicle));
    if(!valid(equipmentNumber))return null;
    const cumulativeDistance=initialDistanceMeters(distanceKm);if(cumulativeDistance===null)return null;
    const cumulativeTimeVal=initialTimeSeconds(timeHours);if(cumulativeTimeVal===null)return null;
    return {vehicle:equipmentNumber,equipmentNumber,model:result.model,dealer:result.dealer,...(result.dealerId?{dealerId:result.dealerId}:{}),...matchedTerminal(result),cumulativeDistance,cumulativeTimeVal,id:'local-request-'+Date.now()+'-'+(++requestSequence),role,status:'REQ',requestedBy:'고객 대표',registeredAt:dateText(new Date()),processedAt:'',processedBy:'',company:'(주)세종물류중부지점',reasonType:'',reason:''};
  }
  if(typeof module==='object'&&module.exports)module.exports={normalize,formatNameplateInput,normalizeEquipmentNumber,initialDistanceMeters,initialTimeSeconds,valid,lookup,catalog,preview,createRequestRecord,isDuplicate:duplicate};
  if(!root.document)return;
  const doc=root.document,$=s=>doc.querySelector(s),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let role='',draft={vehicle:''},result=null,contextKey='',resultOwner='',distanceValue='0',distanceError='',timeValue='0',timeError='';
  const previewRequests=[];
  const identity=()=>{const profile=root.CustomerOnboarding?.current();return profile?'account:'+profile.role+':'+profile.userId:'preview:'+role;};
  const canRequest=()=>{const profile=root.CustomerOnboarding?.current();return role==='customer_owner'&&(!profile||profile.role==='customer_owner');};
  const records=()=>root.CustomerOnboarding?.current()?(root.CustomerOnboarding.requests?.()||[]):previewRequests;
  const active=()=>!!$('#vehicle-registration-form');
  const definition=rows=>'<dl class="detail-definition">'+rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value||'—')}</dd></div>`).join('')+'</dl>';
  const details=(r,showTerminal=false)=>definition([['차량 일련번호',root.CustomerPrototype?.vehicleNumberText(r.equipmentNumber??r.vehicle)??(r.equipmentNumber??r.vehicle)],...(showTerminal?[['단말기 ID',r.terminalId]]:[]),['기종',r.model],['담당 딜러',r.dealer]]);
  function resetInitialMetrics(){distanceValue='0';distanceError='';timeValue='0';timeError='';}
  function enter(context){
    role=context.role;
    const key=identity();
    if(contextKey!==key){draft={vehicle:''};result=null;resultOwner='';resetInitialMetrics();contextKey=key;}
  }
  function resultMarkup(){
    if(result?.submitted)return `<section class="detail-card registration-result" tabindex="-1"><h2>신청 접수 완료</h2>${details(result)}<p class="source-note" role="status">신청이 접수되었습니다. 담당 딜러 승인 대기 중입니다.</p></section>`;
    if(result?.qrNotice)return `<section class="detail-card registration-result"><p class="source-note" role="status">${esc(result.qrNotice)}</p></section>`;
    if(result?.error)return `<section class="detail-card registration-result"><p class="error-note" role="alert">${esc(result.error)}</p></section>`;
    if(!result)return '';
    const distance=`<label class="registration-field registration-distance" for="registration-initial-distance"><strong>최초 누적거리</strong><span class="registration-input-row"><input id="registration-initial-distance" name="initialDistance" type="number" inputmode="decimal" min="0" step="any" value="${esc(distanceValue)}" aria-required="true" aria-describedby="registration-initial-distance-guide registration-initial-distance-error"${distanceError?' aria-invalid="true"':''}><span>km</span></span></label><p id="registration-initial-distance-guide" class="source-note">등록 전까지의 누적거리를 입력해 주세요. 입력한 값은 차량의 누적거리 기준으로 사용됩니다.</p><p id="registration-initial-distance-error" class="error-note" role="status" aria-live="polite"${distanceError?'':' hidden'}>${esc(distanceError)}</p>`;
    const time=`<label class="registration-field registration-time" for="registration-initial-time"><strong>최초 누적시간</strong><span class="registration-input-row"><input id="registration-initial-time" name="initialTime" type="number" inputmode="decimal" min="0" step="any" value="${esc(timeValue)}" aria-required="true" aria-describedby="registration-initial-time-guide registration-initial-time-error"${timeError?' aria-invalid="true"':''}><span>H</span></span></label><p id="registration-initial-time-guide" class="source-note">등록 전까지의 누적시간을 입력해 주세요. 입력한 값은 차량의 누적시간 기준으로 사용됩니다.</p><p id="registration-initial-time-error" class="error-note" role="status" aria-live="polite"${timeError?'':' hidden'}>${esc(timeError)}</p>`;
    return `<section class="detail-card registration-result" tabindex="-1"><h2>조회 결과</h2>${details(result,true)}${distance}${time}<p class="source-note">다음을 누르면 담당 딜러에게 차량 등록을 신청합니다.</p><button type="button" class="report-primary-action" data-registration-next>다음</button></section>`;
  }
  function refresh(){
    if($('#vehicle-registration-result'))$('#vehicle-registration-result').innerHTML=resultMarkup();
  }
  function set(field,value,check=false){
    if(!active()||!canRequest()||!Object.hasOwn(fields,field))return false;
    // QR values remain identifiers; never interpret a URL, JSON, or executable content.
    if(check&&!String(value??'').trim())return false;
    draft[field]=String(value??'');result=null;resultOwner='';resetInitialMetrics();
    const input=$('#registration-'+field);if(input&&input.value!==draft[field])input.value=draft[field];
    refresh();return true;
  }
  function render(context){
    enter(context);
    if(!canRequest())return '<div class="vehicle-registration" data-screen-id="LQ-MGT-008"><div class="snapshot"><h1>차량 등록</h1></div><section class="detail-card"><h2>차량 등록 신청은 고객 대표만 가능합니다.</h2><p class="source-note">소속 업체 대표에게 차량 등록을 요청해 주세요.</p></section></div>';
    const input=(key)=>`<label class="registration-field" for="registration-${key}"><strong>${fields[key]} <span aria-hidden="true">*</span></strong><span class="registration-input-row"><input id="registration-${key}" name="${key}" type="text" value="${esc(draft[key])}" placeholder="${fields[key]} 입력" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${fields[key]}" aria-required="true" aria-describedby="registration-nameplate-guide">${root.CustomerRegistrationScanner?.button(key)||`<button type="button" class="detail-secondary-button registration-scan-button" data-registration-scan="${key}" aria-label="${fields[key]} QR 촬영"><i data-lucide="scan-line" aria-hidden="true"></i>QR 촬영</button>`}</span></label>`;
    const guide='<figure class="registration-nameplate"><div class="registration-nameplate-image" role="img" aria-label="명판의 일련번호 예시 FDB19-5127-00000"></div><figcaption id="registration-nameplate-guide" class="source-note">명판의 일련번호를 - 포함하여 그대로 입력해 주세요.</figcaption></figure>';
    return `<div class="vehicle-registration" data-screen-id="LQ-MGT-008"><div class="snapshot"><h1>차량 등록</h1></div><form id="vehicle-registration-form" class="detail-card" novalidate><h2>차량 정보</h2><p class="source-note">차량 일련번호를 입력하고 조회해 주세요.</p>${input('vehicle')}${guide}<button type="submit" class="report-primary-action" data-registration-lookup>조회</button></form><div id="vehicle-registration-result" aria-live="polite">${resultMarkup()}</div></div>`;
  }
  doc.addEventListener('input',e=>{
    const input=e.target,key=input.name;
    if(input.id==='registration-initial-distance'&&active()&&canRequest()&&result&&!result.error&&!result.submitted&&resultOwner===identity()){
      distanceValue=input.value;distanceError='';input.removeAttribute('aria-invalid');
      const feedback=$('#registration-initial-distance-error');if(feedback){feedback.textContent='';feedback.hidden=true;}
      return;
    }
    if(input.id==='registration-initial-time'&&active()&&canRequest()&&result&&!result.error&&!result.submitted&&resultOwner===identity()){
      timeValue=input.value;timeError='';input.removeAttribute('aria-invalid');
      const feedback=$('#registration-initial-time-error');if(feedback){feedback.textContent='';feedback.hidden=true;}
      return;
    }
    if(input.form?.id!=='vehicle-registration-form'||!Object.hasOwn(fields,key))return;
    if(e.isComposing){set(key,input.value);return;}
    const raw=input.value,typing=e.inputType==='insertText';
    // Never move the caret or put back a manually deleted separator during an edit.
    const append=input.selectionStart===raw.length&&(typing||e.inputType==='insertFromPaste');
    set(key,append?formatNameplateInput(raw,typing):raw);
  });
  doc.addEventListener('compositionend',e=>{if(e.target.form?.id==='vehicle-registration-form')set(e.target.name,e.target.value);});
  doc.addEventListener('submit',e=>{
    if(e.target.id!=='vehicle-registration-form')return;e.preventDefault();
    if(!canRequest()||!active())return;
    resetInitialMetrics();result=preview(draft.vehicle,records());resultOwner=identity();refresh();
    if(result.error){$('#registration-'+result.field)?.focus();return;}
    $('.registration-result')?.focus();
  });
  doc.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.registrationScan&&!root.CustomerRegistrationScanner&&active()&&Object.hasOwn(fields,b.dataset.registrationScan)){
      resetInitialMetrics();result={qrNotice:'QR 촬영은 테스트 앱에서 사용할 수 있습니다. HTML 화면에서는 '+fields[b.dataset.registrationScan]+'를 직접 입력해 주세요.'};resultOwner='';refresh();$('#registration-'+b.dataset.registrationScan)?.focus();return;
    }
    if(b.hasAttribute('data-registration-next')&&active()){
      if(!canRequest())return;
      if(!result||result.submitted||result.error||resultOwner!==identity()||result.vehicle!==draft.vehicle.trim())return;
      const refreshed=preview(draft.vehicle,records());
      if(refreshed.error){result=refreshed;resetInitialMetrics();refresh();return;}
      const distanceInput=$('#registration-initial-distance'),timeInput=$('#registration-initial-time');if(!distanceInput||!timeInput)return;
      distanceValue=distanceInput.value;
      if(initialDistanceMeters(distanceValue)===null){
        distanceError='최초 누적거리는 0 이상의 숫자로 입력해 주세요.';
        distanceInput.setAttribute('aria-invalid','true');
        const feedback=$('#registration-initial-distance-error');if(feedback){feedback.textContent=distanceError;feedback.hidden=false;}
        distanceInput.focus();return;
      }
      timeValue=timeInput.value;
      if(initialTimeSeconds(timeValue)===null){
        timeError='최초 누적시간은 0 이상의 숫자로 입력해 주세요.';
        timeInput.setAttribute('aria-invalid','true');
        const feedback=$('#registration-initial-time-error');if(feedback){feedback.textContent=timeError;feedback.hidden=false;}
        timeInput.focus();return;
      }
      const record=createRequestRecord(refreshed,role,distanceValue,timeValue);if(!record)return;
      if(root.CustomerOnboarding?.current()){
        if(!root.CustomerOnboarding.addRequest?.(record,duplicate)){result=failure('UNAVAILABLE','신청을 저장하지 못했습니다. 저장소 설정을 확인하고 다시 조회해 주세요.');resetInitialMetrics();refresh();return;}
      }else previewRequests.push(record);
      result={...record,submitted:true};draft={vehicle:''};resetInitialMetrics();
      $('#registration-vehicle').value='';
      refresh();$('.registration-result')?.focus();return;
    }
  });
  root.CustomerVehicleRegistration={render,set,lookup,leave(){root.CustomerRegistrationScanner?.close();}};
})(typeof window==='undefined'?globalThis:window);
