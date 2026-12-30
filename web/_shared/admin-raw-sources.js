/* GitHub review only: query isolated synthetic data, never a server endpoint. */
(function (root) {
  'use strict';

  var O = root.MIQOps;
  var view = root.MIQCommon.view;
  var e = O.esc;
  var fixtures = root.MIQAdminRawSourceFixtures;
  var schema = root.MIQAdminRawSourceSchema;
  var rawDetails = root.MIQAdminRawSourceDetails;
  var fields = {
    terminalId: '단말 ID', vehicleId: '차량 ID', workingSeconds: '작업시간 (초)', idleSeconds: '대기시간 (초)',
    travelSeconds: '주행시간 (초)', distanceMeters: '이동거리 (m)',
    soc: '배터리 잔량 (%)', packVoltage: '팩 전압 (V)', packCurrent: '팩 전류 (A)',
    minTemperature: '최저 온도 (°C)', maxTemperature: '최고 온도 (°C)',
    eventCode: '이벤트', keyOnAt: '시동 시각 (UTC)', processStatus: '처리 상태 (원시값)'
  };
  var tabSpecs = [
    {key:'hour', title:'차량 시간별 운행', source:'equipment_hour_data', time:'수집 시각 (UTC)', screen:'T01',
      list:['workingSeconds','idleSeconds','travelSeconds','distanceMeters']},
    {key:'lithium', title:'리튬 배터리 시간별 기록', source:'lithium_hour_data', time:'측정 시각 (UTC)', screen:'T02',
      list:['soc','packVoltage','packCurrent','minTemperature','maxTemperature']},
    {key:'events', title:'차량 가동 이벤트', source:'equipment_working', time:'이벤트 시각 (UTC)', screen:'T03',
      list:['eventCode','keyOnAt','processStatus']}
  ];
  var eventLabels = {KEYON:'시동 (KEYON)', TEN:'10분 수집 (TEN)', KEYOFF:'시동 종료 (KEYOFF)'};

  function format(key, value) {
    if (value == null || value === '') return '—';
    if (key === 'utcTime' || key === 'keyOnAt') return value.replace('T',' ').replace(/Z$/,'');
    if (key === 'eventCode') return Object.hasOwn(eventLabels, value) ? eventLabels[value] : value;
    return typeof value === 'number' ? value.toLocaleString('ko-KR') : value;
  }

  function columns(spec) {
    return ['utcTime','terminalId','vehicleId'].concat(spec.list).map(function (key) {
      return {key:key, label:key === 'utcTime' ? spec.time : fields[key], render:function (row) { return e(format(key, row[key])); }};
    }).concat({key:'detail', label:'상세', sortable:false, render:function () {
      return '<button class="btn btn--sm" type="button" data-action="detail">상세 보기</button>';
    }});
  }

  function showDetail(spec, row) {
    var values = rawDetails(spec.key, row);
    var body = '<div class="tbl-wrap"><table class="tbl raw-source-detail-table"><caption class="ops-sr-only">' +
      e(spec.source) + ' 원천 컬럼</caption><colgroup><col style="width:31%"><col style="width:29%"><col style="width:25%"><col style="width:15%"></colgroup>' +
      '<thead><tr><th scope="col">물리 컬럼명</th><th scope="col">논리 컬럼명</th><th scope="col">값</th><th scope="col">단위</th></tr></thead><tbody>' +
      schema[spec.key].map(function (column) {
        var name = column[0], value = values[name];
        var rawValue = value === null ? 'NULL' : value === '' ? '""' : String(value);
        return '<tr><th scope="row"><code>' + e(name) + '</code></th><td>' + e(column[2]) + '</td><td>' + e(rawValue) + '</td><td>' + e(column[1]) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var detail = O.modal({title:spec.title + ' 상세', body:body, submitLabel:'닫기', wide:true});
    if (detail) detail.form.dataset.screenId = 'MHMIQ-ADM-019-P01';
  }

  O.register('raw-sources', function (ctx) {
    var index = 0;
    var query = {terminal:'', from:'2026-12-29', to:'2026-12-30'};
    view.set(ctx.el,'innerHTML', '<div class="tabs" role="tablist" aria-label="수집 원천 데이터 종류">' +
      tabSpecs.map(function (spec, i) {
        return '<button type="button" id="raw-source-' + spec.key + '" role="tab" aria-controls="rawSourcePanel"' +
          ' aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? '0' : '-1') + '"' +
          (i === 0 ? ' class="active"' : '') + '>' + e(spec.title) + '</button>';
      }).join('') + '</div><section id="rawSourcePanel" role="tabpanel" aria-labelledby="raw-source-hour" tabindex="0">' +
      '<form class="ops-filters" aria-label="수집 원천 데이터 조회">' +
      '<label class="ops-field"><span>단말 ID</span><input class="inp" type="search" name="terminal" inputmode="numeric" maxlength="20" placeholder="단말 ID"/></label>' +
      '<label class="ops-field"><span>시작일</span><input class="inp" type="date" name="from" value="' + query.from + '" required/></label>' +
      '<label class="ops-field"><span>종료일</span><input class="inp" type="date" name="to" value="' + query.to + '" required/></label>' +
      '<button class="btn-search" type="submit">조회</button></form>' +
      '<p class="ops-inline-message" data-query-error role="alert" hidden></p>' +
      '<p data-source-caption></p><div data-results></div></section>');

    var tabList = ctx.el.querySelector('[role="tablist"]');
    var tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
    var panel = ctx.el.querySelector('#rawSourcePanel');
    var form = panel.querySelector('form');
    var error = panel.querySelector('[data-query-error]');
    var source = panel.querySelector('[data-source-caption]');
    var result = panel.querySelector('[data-results]');

    function render() {
      var spec = tabSpecs[index];
      panel.dataset.screenId = 'MHMIQ-ADM-019-' + spec.screen;
      view.call(panel,'setAttribute',['aria-labelledby',tabs[index].id]);
      view.set(source,'textContent',spec.source + ' · 시연 데이터');
      var rows = fixtures[spec.key].filter(function (row) {
        var day = row.utcTime.slice(0,10);
        return (!query.terminal || row.terminalId === query.terminal) && day >= query.from && day <= query.to;
      });
      O.grid(result,{rows:rows, columns:columns(spec), caption:spec.title + ' 조회 결과', pageSize:15, export:false,
        defaultSort:{key:'utcTime',dir:'desc'}, onAction:function (action, row) {
          if (action === 'detail' && row) showDetail(spec, row);
        }});
    }

    function select(next) {
      if (next === index) return;
      index = next;
      tabs.forEach(function (tab, i) {
        view.call(tab,'setAttribute',['aria-selected',String(i === index)]);
        tab.classList.toggle('active',i === index);
        tab.tabIndex = i === index ? 0 : -1;
      });
      render();
    }

    tabs.forEach(function (tab, i) { tab.addEventListener('click',function () { select(i); }); });
    tabList.addEventListener('keydown',function (event) {
      var next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });

    form.addEventListener('submit',function (event) {
      event.preventDefault();
      var values = new FormData(form);
      var next = {terminal:values.get('terminal').trim(),from:values.get('from'),to:values.get('to')};
      var message = next.from > next.to ? '종료일은 시작일보다 빠를 수 없습니다.' :
        next.terminal && !/^\d+$/.test(next.terminal) ? '단말 ID는 숫자로 입력해 주세요.' : '';
      view.set(error,'textContent',message);
      error.hidden = !message;
      if (!message) { query = next; render(); }
    });
    render();
  });
})(window);
