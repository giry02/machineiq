/* Account closure form preview only. No account API, storage mutation or logout. */
(function (root, doc) {
  'use strict';
  if (root.MIQ_ACCOUNT_WITHDRAWAL_PREVIEW) return;

  function scopeForRole() {
    var role = MIQCommon.roles.resolve(doc.body.dataset.managementRole || new URLSearchParams(location.search).get('role'));
    return role === 'customer_owner' ? 'COMPANY' : role === 'customer_staff' || role === 'dealer_staff' ? 'ACCOUNT' : null;
  }
  function mount(layer) {
    layer = layer || doc.getElementById('myAccountModal');
    var form = layer && layer.querySelector('#accountForm');
    var host = form && form.querySelector('.aae-account-form');
    var scope = scopeForRole();
    if (!host || !scope) return null;
    var existing = host.querySelector('[data-account-withdrawal-preview]');
    if (existing) return existing._miqWithdrawalPreview;

    var title = scope === 'COMPANY' ? '고객사 전체 탈퇴' : '회원 탈퇴';
    var description = scope === 'COMPANY'
      ? '대표와 회사 소속 계정의 개인정보를 정리하고 차량 조회 관계를 중지합니다. 다른 대표가 있으면 처리할 수 없습니다. 차량 이력은 보존합니다.'
      : '본인 개인정보와 인증·개인 알림을 정리합니다. 회사와 차량 이력은 보존합니다.';
    var section = doc.createElement('section');
    section.className = 'aae-account-section';
    section.dataset.accountWithdrawalPreview = scope;
    section.setAttribute('aria-labelledby', 'accountManagementTitle');
    MIQCommon.view.set(section, 'innerHTML',
      '<h3 id="accountManagementTitle">계정 관리</h3>' +
      '<button class="aae-button aae-button--danger" type="button" data-withdrawal-open aria-expanded="false" aria-controls="accountWithdrawalFields">' + title + '</button>' +
      '<div class="aae-account-grid aae-hidden" id="accountWithdrawalFields" role="group" aria-labelledby="accountWithdrawalTitle" hidden>' +
        '<div class="aae-field aae-span-2"><h3 id="accountWithdrawalTitle">' + title + '</h3><p class="aae-help" id="accountWithdrawalDescription">' + description + '</p>' +
          '<p class="aae-help">확인 시 탈퇴 요청은 전송되지 않습니다.</p></div>' +
        '<div class="aae-field aae-span-2"><label class="aae-label" for="accountWithdrawalPassword">실행자 본인의 현재 비밀번호</label>' +
          '<input class="aae-control" id="accountWithdrawalPassword" data-withdrawal-password type="password" autocomplete="current-password" maxlength="255" aria-describedby="accountWithdrawalDescription"/></div>' +
        '<div class="aae-field aae-span-2"><label class="aae-check"><input data-withdrawal-confirm type="checkbox"/><span>위 처리 범위를 확인했으며 탈퇴에 동의합니다.</span></label></div>' +
        '<div class="aae-field aae-span-2"><div class="aae-alert" data-withdrawal-status role="status" aria-live="polite" hidden></div></div>' +
        '<div class="aae-field aae-span-2 aae-actions"><button class="aae-button aae-button--danger" data-withdrawal-submit type="button" disabled>' + title + '</button><button class="aae-button" data-withdrawal-cancel type="button">취소</button></div>' +
      '</div>');
    host.appendChild(section);

    var openButton = section.querySelector('[data-withdrawal-open]');
    var fields = section.querySelector('#accountWithdrawalFields');
    var password = section.querySelector('[data-withdrawal-password]');
    var confirmation = section.querySelector('[data-withdrawal-confirm]');
    var submit = section.querySelector('[data-withdrawal-submit]');
    var status = section.querySelector('[data-withdrawal-status]');
    function reset() {
      password.value = '';
      confirmation.checked = false;
      submit.disabled = true;
      MIQCommon.view.set(status, 'textContent', '');
      status.hidden = true;
      fields.hidden = true;
      fields.classList.add('aae-hidden');
      openButton.hidden = false;
      openButton.classList.remove('aae-hidden');
      openButton.setAttribute('aria-expanded', 'false');
    }
    function update() { submit.disabled = !password.value.trim() || !confirmation.checked; }
    openButton.addEventListener('click', function () {
      reset();
      fields.hidden = false;
      fields.classList.remove('aae-hidden');
      openButton.hidden = true;
      openButton.classList.add('aae-hidden');
      openButton.setAttribute('aria-expanded', 'true');
      password.focus();
    });
    section.addEventListener('input', function (event) { event.stopPropagation(); update(); });
    section.addEventListener('change', function (event) { event.stopPropagation(); update(); });
    section.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') {
        event.preventDefault();
        event.stopPropagation();
      }
    });
    section.querySelector('[data-withdrawal-cancel]').addEventListener('click', function () { reset(); openButton.focus(); });
    submit.addEventListener('click', function () {
      if (submit.disabled) return;
      password.value = '';
      confirmation.checked = false;
      update();
      MIQCommon.view.set(status, 'textContent', '탈퇴 요청을 전송하지 않았으며 실제 탈퇴는 처리되지 않았습니다.');
      status.hidden = false;
    });
    // Observe only the modal's open/close attributes to discard sensitive draft
    // inputs. No subtree observation, polling, renderer replacement or API call.
    var lastOpen = layer.classList.contains('open') && layer.getAttribute('aria-hidden') !== 'true';
    var observer = new MutationObserver(function () {
      var isOpen = layer.classList.contains('open') && layer.getAttribute('aria-hidden') !== 'true';
      if (isOpen !== lastOpen) reset();
      lastOpen = isOpen;
    });
    observer.observe(layer, { attributes: true, attributeFilter: ['class', 'aria-hidden'] });
    form.addEventListener('reset', reset);
    section._miqWithdrawalPreview = { reset: reset };
    return section._miqWithdrawalPreview;
  }
  function initialiseStandalone() {
    var layer = doc.getElementById('myAccountModal');
    if (!layer || layer.dataset.accountInline === 'true') return;
    if (root.MIQ_ACCOUNT_ENHANCEMENTS) root.MIQ_ACCOUNT_ENHANCEMENTS.initAccount();
    mount(layer);
  }
  root.MIQ_ACCOUNT_WITHDRAWAL_PREVIEW = { mount: mount };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', initialiseStandalone, { once: true });
  else initialiseStandalone();
})(window, document);
