(function () {
  'use strict';
  var from = document.getElementById('smartFrom');
  var to = document.getElementById('smartTo');
  var sw = document.getElementById('smartSw');
  var save = document.getElementById('smartSave');
  var readback = document.getElementById('smartReadback');
  var host = document.getElementById('smartSchedule');
  var status = document.getElementById('smartFeedback');
  if (!from || !to || !sw || !save || !readback || !host || !status) return;

  var options = '<option value="" disabled></option>' + Array.from({ length: 24 }, function (_, hour) {
    return '<option value="' + hour + '">' + String(hour).padStart(2, '0') + '시</option>';
  }).join('');
  [from, to].forEach(function (select) { MIQCommon.view.set(select, 'innerHTML', options); });

  var key, available, confirmed, draft, pendingOff, feedbackTimer;
  function clearSaveFeedback() {
    clearTimeout(feedbackTimer);
    MIQCommon.view.set(status, 'textContent', '');
    status.classList.remove('smart-feedback-popup');
  }

  function showSaveFeedback(message, duration) {
    clearSaveFeedback();
    status.classList.add('smart-feedback-popup');
    MIQCommon.view.set(status, 'textContent', message);
    feedbackTimer = setTimeout(clearSaveFeedback, duration);
  }

  function validSetting(setting) {
    return !!(setting && typeof setting.on === 'boolean' && MIQMeeting.chargeWindow(setting.from, setting.to));
  }

  function loadVehicle() {
    var vin = sw.dataset.smartVin;
    var role = sw.dataset.smartRole || document.body.dataset.managementRole || 'internal';
    key = 'linq.smartCharge.v1:' + role + ':' + vin;
    available = !!vin && sw.dataset.smartAvailable === 'true';
    confirmed = { on: true, from: 22, to: 6 };
    pendingOff = false;
    draft = Object.assign({}, confirmed);
    if (available) {
      try {
        var stored = JSON.parse(localStorage.getItem(key));
        if (validSetting(stored)) {
          confirmed = { on: stored.on, from: stored.from, to: stored.to };
          pendingOff = confirmed.on && validSetting(stored.pendingOff) && stored.pendingOff.on === false;
          draft = Object.assign({}, pendingOff ? stored.pendingOff : confirmed);
        }
      } catch (error) {
        // Preserve the existing sample when a saved setting cannot be read.
      }
    }
    clearSaveFeedback();
    paint();
  }

  function paint() {
    var on = available && draft.on;
    var window = on ? MIQMeeting.chargeWindow(draft.from, draft.to) : null;
    var placeholder = on ? '' : available ? '예약 없음' : '수집 전';
    [from, to].forEach(function (select, index) {
      MIQCommon.view.set(select.options[0], 'textContent', placeholder);
      select.value = on ? String(index === 0 ? draft.from : draft.to) : '';
      select.disabled = !on || pendingOff;
    });
    sw.disabled = !available || pendingOff;
    sw.title = available ? '' : '스마트 충전 설정 수집 전';
    sw.classList.toggle('on', on);
    MIQCommon.view.call(sw, 'setAttribute', ['aria-pressed', String(on)]);
    save.disabled = !available || pendingOff || (!draft.on && !confirmed.on);
    readback.hidden = !pendingOff;

    var summary = '충전 설정 수집 전';
    if (available) {
      if (pendingOff) summary = '끄기 적용 확인 전';
      else if (window) summary = window.startLabel + ' → ' + window.endLabel + ' · ' + window.duration + '시간';
      else summary = confirmed.on ? '스마트 충전 끄기 · 저장 전' : '스마트 충전 꺼짐';
    }
    var hours = Array.from({ length: 24 }, function (_, hour) {
      var charging = window && (hour - window.start + 24) % 24 < window.duration;
      var label = String(hour).padStart(2, '0');
      var end = String(hour + 1).padStart(2, '0');
      var detail = label + ':00 ~ ' + end + ':00 · ' + (!available ? '수집 전' : charging ? '충전' : '비충전');
      return '<div class="smart-schedule__hour' + (charging ? ' is-charging' : '') + '" role="listitem" aria-label="' + detail + '" title="' + detail + '">'
        + '<span class="smart-schedule__cell" aria-hidden="true"></span><span class="smart-schedule__time" aria-hidden="true">' + label + '</span></div>';
    }).join('');
    MIQCommon.view.set(host, 'innerHTML', '<div class="smart-schedule__label"><strong>' + summary + '</strong><span>차량 시간 · Asia/Seoul</span></div>'
      + '<div class="smart-schedule__hours" role="list" aria-label="00시부터 23시까지, 한 칸은 1시간. ' + summary + '">' + hours + '</div>'
      + '<div class="smart-schedule__key"><span class="smart-schedule__legend"><span><i class="is-charging" aria-hidden="true"></i>충전</span><span><i aria-hidden="true"></i>' + (!available ? '수집 전' : '비충전') + '</span></span><span>00~23시 · 1칸 = 1시간</span></div>');
    if (!available) MIQCommon.view.set(status, 'textContent', '선택 차량의 스마트 충전 설정은 수집 전입니다.');
  }

  function showDraft() {
    clearSaveFeedback();
    MIQCommon.view.set(status, 'textContent', '변경 후 저장해 주세요.');
    paint();
  }

  from.addEventListener('change', function () { draft.from = Number(from.value); showDraft(); });
  to.addEventListener('change', function () { draft.to = Number(to.value); showDraft(); });
  sw.addEventListener('click', function () { draft.on = !draft.on; showDraft(); });

  save.addEventListener('click', function () {
    if (save.disabled || !validSetting(draft)) return;
    try {
      if (draft.on) {
        localStorage.setItem(key, JSON.stringify(draft));
        confirmed = Object.assign({}, draft);
        showSaveFeedback('저장했습니다.', 2000);
      } else {
        // The preview stores the mock device reply separately from the verified state.
        localStorage.setItem(key, JSON.stringify(Object.assign({}, confirmed, { pendingOff: draft })));
        pendingOff = true;
        showSaveFeedback('장비가 스마트 충전 끄기 요청에 응답했습니다. 실제 적용 상태는 다시 조회해 주세요.', 4000);
      }
      paint();
      if (pendingOff) readback.focus();
    } catch (error) {
      showSaveFeedback('설정을 저장하지 못했습니다. 다시 시도해 주세요.', 4000);
    }
  });

  readback.addEventListener('click', function () {
    if (!pendingOff) return;
    try {
      var stored = JSON.parse(localStorage.getItem(key));
      var setting = stored && stored.pendingOff;
      if (!validSetting(setting) || setting.on !== false) throw new Error('Missing OFF readback');
      localStorage.setItem(key, JSON.stringify(setting));
      confirmed = setting;
      draft = Object.assign({}, setting);
      pendingOff = false;
      clearSaveFeedback();
      paint();
      sw.focus();
    } catch (error) {
      showSaveFeedback('충전 설정을 확인하지 못했습니다. 다시 조회해 주세요.', 4000);
    }
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && status.classList.contains('smart-feedback-popup')) clearSaveFeedback();
  });
  document.addEventListener('miq:lithium-smart-vehicle', loadVehicle);
  loadVehicle();
})();
