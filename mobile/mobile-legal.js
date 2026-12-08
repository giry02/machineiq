// One read-only document viewer for existing mobile legal entry points.
(function (root, doc) {
  'use strict';
  if (root.CustomerMobileLegal) return;
  const screenIds = Object.freeze({
    terms: 'MHMIQ-COM-008-P01',
    location: 'MHMIQ-COM-008-P02',
    privacy: 'MHMIQ-COM-008-P03'
  });
  let dialog, title, content, notice, opener, previousOverflow;

  function needsLanguageNotice() {
    const requested = new URLSearchParams(root.location.search).get('lang');
    const language = (requested || doc.documentElement.lang || 'ko').toLowerCase().split(/[-_]/)[0];
    return language !== 'ko';
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  function ensureDialog() {
    if (dialog) return;
    dialog = doc.createElement('dialog');
    dialog.id = 'mobile-legal-dialog';
    dialog.className = 'mobile-legal-dialog';
    dialog.setAttribute('aria-labelledby', 'mobile-legal-title');
    dialog.setAttribute('aria-modal', 'true');
    dialog.innerHTML = '<header class="mobile-legal-dialog__header"><h2 id="mobile-legal-title" tabindex="-1" lang="ko" translate="no"></h2><button type="button" class="mobile-legal-dialog__close" data-mobile-legal-close aria-label="약관 닫기">×</button></header>' +
      '<p class="mobile-legal-notice" hidden></p>' +
      '<div class="mobile-legal-document" tabindex="0" role="region" aria-labelledby="mobile-legal-title" lang="ko" dir="ltr" translate="no"></div>';
    title = dialog.querySelector('#mobile-legal-title');
    content = dialog.querySelector('.mobile-legal-document');
    notice = dialog.querySelector('.mobile-legal-notice');
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-mobile-legal-close]')) close();
      if (event.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close();
      }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('close', () => {
      doc.documentElement.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({preventScroll: true});
      opener = null;
    });
    doc.body.appendChild(dialog);
  }

  function open(id, trigger) {
    if (!Object.prototype.hasOwnProperty.call(screenIds, id)) return false;
    const data = root.CustomerMobileLegalData;
    const original = data?.documents?.[id];
    ensureDialog();
    // Missing data never falls back to retired legal copy or a false acceptance.
    title.textContent = original?.title || '약관';
    content.replaceChildren();
    if (original) {
      // Body comes only from the build-validated, hash-checked approved source.
      content.innerHTML = original.html;
      content.dataset.sourceSha256 = original.sha256;
    } else {
      const error = doc.createElement('p');
      error.setAttribute('role', 'status');
      error.textContent = '약관을 불러오지 못했습니다. 화면을 새로고침해 주세요.';
      content.appendChild(error);
      delete content.dataset.sourceSha256;
    }
    content.dataset.document = id;
    dialog.dataset.screenId = screenIds[id];
    notice.textContent = data?.fallbackNotice || '';
    notice.hidden = !needsLanguageNotice() || !data?.fallbackNotice;
    if (!dialog.open) {
      opener = trigger || doc.activeElement;
      previousOverflow = doc.documentElement.style.overflow;
      doc.documentElement.style.overflow = 'hidden';
      dialog.showModal();
    }
    content.scrollTop = 0;
    title.focus({preventScroll: true});
    return Boolean(original);
  }

  doc.addEventListener('click', event => {
    const trigger = event.target.closest('[data-mobile-legal]');
    if (!trigger || trigger.disabled) return;
    event.preventDefault();
    open(trigger.dataset.mobileLegal, trigger);
  });
  // Full-page exits restore scroll state; the app router closes this viewer on render.
  root.addEventListener('pagehide', close);
  root.CustomerMobileLegal = Object.freeze({open, close, needsLanguageNotice});
})(window, document);
