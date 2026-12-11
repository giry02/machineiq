/* WEB consent labels are localizable. The expanded agreement bodies use the supplied Korean text. */
(function (root, doc) {
  'use strict';
  var host = doc.querySelector('[data-registration-terms]');
  if (!host || doc.body.dataset.registrationMode !== 'web') return;
  var data = root.MIQRegistrationTermsData;
  if (!data) throw new Error('Registration terms data is required');
  var copy = data.locales.ko;
  function original(element) {
    element.setAttribute('translate', 'no');
    element.setAttribute('lang', 'ko');
    element.setAttribute('dir', 'ltr');
    return element;
  }
  host.dataset.termsLanguage = 'ko';
  host.dataset.termsVersion = data.version;
  doc.querySelector('[data-registration-terms-intro]').textContent = copy.intro;
  doc.querySelector('[data-registration-terms-confirmation]').textContent = copy.confirmation;
  var agreeAll = doc.querySelector('[data-registration-agree-all-text]');
  var prefixEnd = copy.agreeAll.indexOf(']') + 1;
  var prefix = doc.createElement('strong');
  prefix.textContent = copy.agreeAll.slice(0, prefixEnd);
  agreeAll.append(prefix, doc.createTextNode(copy.agreeAll.slice(prefixEnd)));

  copy.items.forEach(function (term, index) {
    var article = doc.createElement('article');
    article.className = 'aae-agreement';
    var head = doc.createElement('div');
    head.className = 'aae-agreement__head';
    var label = doc.createElement('label');
    label.className = 'aae-check';
    var checkbox = doc.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.setAttribute('data-term', term.id);
    if (term.required) checkbox.setAttribute('data-term-required', 'true');
    var title = doc.createElement('span');
    title.textContent = term.title;
    label.append(checkbox, title);
    var button = doc.createElement('button');
    button.className = 'aae-agreement-toggle';
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'webTerm' + (index + 1));
    button.textContent = '열기';
    var content = original(doc.createElement('div'));
    content.className = 'aae-agreement__content';
    content.id = 'webTerm' + (index + 1);
    content.hidden = true;
    // Trusted, build-validated source markup only; no runtime user input.
    content.innerHTML = term.html;
    head.append(label, button);
    article.append(head, content);
    host.append(article);
  });

  var foreignLanguageNote = doc.querySelector('[data-registration-terms-language-note]');
  function updateLanguageNote() {
    foreignLanguageNote.hidden = doc.documentElement.lang === 'ko';
  }
  updateLanguageNote();
  doc.addEventListener('miq:languagechange', updateLanguageNote);

}(window, document));
