(function(root){
  'use strict';
  var legacy = [{"kind": "error", "vin": "FBA32_224250271", "model": "B30S-7", "date": "2026-07-25", "dateTime": "2026-07-25 08:12", "errorState": "current", "category": "차량", "code": "P0003", "level": "a", "spn": "523", "fmi": "3", "description": "연료량 조절 밸브 회로 이상", "completedAt": "", "hasDocument": true}, {"kind": "error", "vin": "FBA32_032068", "model": "B30S-7", "date": "2026-07-20", "dateTime": "2026-07-20 13:40", "errorState": "past", "category": "차량", "code": "P0191", "level": "b", "spn": "157", "fmi": "2", "description": "연료 레일 압력 센서 범위 이상", "completedAt": "2026-07-21 13:40", "hasDocument": true}, {"kind": "error", "vin": "FBA32_224250271", "model": "B30S-7", "date": "2026-07-24", "dateTime": "2026-07-24 10:30", "errorState": "current", "category": "차량", "code": "A7", "level": "b", "spn": "-", "fmi": "-", "description": "주행 제어 시스템 경고", "completedAt": "", "hasDocument": false}, {"kind": "error", "vin": "FBA32_032042", "model": "B18S-7", "date": "2026-07-15", "dateTime": "2026-07-15 10:05", "errorState": "past", "category": "차량", "code": "51", "level": "c", "spn": "-", "fmi": "-", "description": "유압 온도 경고", "completedAt": "2026-07-16 10:05", "hasDocument": false}, {"kind": "error", "vin": "FBA32_032068", "model": "B30S-7", "date": "2026-07-12", "dateTime": "2026-07-12 09:15", "errorState": "past", "category": "차량", "code": "A", "level": "c", "spn": "-", "fmi": "-", "description": "시트 안전벨트 미착용", "completedAt": "2026-07-13 09:15", "hasDocument": false}, {"kind": "error", "vin": "FBA32_224250383", "model": "B30S-7", "date": "2026-07-26", "dateTime": "2026-07-26 09:30", "errorState": "current", "category": "배터리", "code": "16", "level": "a", "spn": "-", "fmi": "-", "description": "셀 밸런싱 이상", "completedAt": "", "hasDocument": false}];
  function esc(value){return String(value == null ? '' : value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function sampleDocumentLink(item){
    var base=root.document&&root.document.body?root.document.body.getAttribute('data-base')||'../':'../';
    // Prototype-only user-provided sample. Live development resolves documents from the DB.
    return '<a class="pdf" data-error-pdf data-prototype-sample="P02E0.pdf" href="'+esc(base+'_shared/sample-documents/P02E0.pdf')+'" download="P02E0.pdf" aria-label="'+esc(MIQCommon.vehicle.serial(item.vin)+' '+item.code+' PDF · sample P02E0.pdf')+'">PDF</a>';
  }
  function cells(item){
    return [
      '<span class="state '+(item.errorState==='current'?'now':'past')+'">'+(item.errorState==='current'?'현재':'과거')+'</span>',
      '<span class="type'+(item.category==='배터리'?' battery':'')+'">'+esc(item.category||'차량')+'</span>',
      '<div class="errcode"><span class="errcode__main">'+esc(item.code)+' <span class="level '+esc(item.level)+'">'+esc((item.level||'').toUpperCase())+'</span></span><span class="errcode__sub">'+esc(item.spn == null || item.spn === '' ? '—' : item.spn)+' / '+esc(item.fmi == null || item.fmi === '' ? '—' : item.fmi)+'</span></div>',
      esc(item.description),
      '<div class="meta-stack"><strong>'+esc(item.dateTime||item.date)+'</strong><span>완료 '+esc(item.completedAt||'-')+'</span></div>',
      item.hasDocument===false?'-':sampleDocumentLink(item)
    ];
  }
  function enrich(){
    if(!root.MIQServiceRecords)return;
    root.MIQServiceRecords.records.forEach(function(row){if(row.kind!=='error')return;var info=legacy.find(function(item){return item.vin===row.vin&&item.date===row.date;});if(info)Object.assign(row,info);});
  }
  root.MIQServiceErrors={legacy:legacy,cells:cells,enrich:enrich};
  enrich();
})(window);
