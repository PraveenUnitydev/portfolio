/* i18n.js — language switching.
   English is the markup itself. Every other language is a dictionary in
   translations.js, keyed by the data-i18n attributes in index.html. */
(function () {
  'use strict';

  var DICT = window.PK_I18N || {};
  var CODES = { en: 'EN', de: 'DE', ja: 'JA', zh: 'ZH', fr: 'FR' };
  var root = document.documentElement;
  var current = 'en';

  /* Keep the English text so switching back (or a missing key) restores it. */
  var textNodes = Array.prototype.slice.call(document.querySelectorAll('[data-i18n]'));
  var attrNodes = Array.prototype.slice.call(document.querySelectorAll('[data-i18n-attr]'));
  textNodes.forEach(function (el) { el._en = el.innerHTML; });
  attrNodes.forEach(function (el) {
    el._enAttr = {};
    el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
      var name = pair.split(':')[0];
      el._enAttr[name] = el.getAttribute(name);
    });
  });

  var metaEls = {
    desc: document.querySelector('meta[name="description"]'),
    ogTitle: document.querySelector('meta[property="og:title"]'),
    ogDesc: document.querySelector('meta[property="og:description"]')
  };
  var metaEn = {
    title: document.title,
    desc: metaEls.desc && metaEls.desc.getAttribute('content'),
    ogDesc: metaEls.ogDesc && metaEls.ogDesc.getAttribute('content')
  };

  function pick(lang, key, fallback) {
    var d = lang !== 'en' && DICT[lang];
    return d && d[key] != null ? d[key] : fallback;
  }

  function apply(lang) {
    if (lang !== 'en' && !DICT[lang]) lang = 'en';
    current = lang;
    root.lang = lang === 'zh' ? 'zh-Hans' : lang;

    textNodes.forEach(function (el) {
      el.innerHTML = pick(lang, el.getAttribute('data-i18n'), el._en);
    });
    attrNodes.forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var bits = pair.split(':');
        el.setAttribute(bits[0], pick(lang, bits[1], el._enAttr[bits[0]]));
      });
    });

    document.title = pick(lang, 'meta.title', metaEn.title);
    if (metaEls.desc) metaEls.desc.setAttribute('content', pick(lang, 'meta.desc', metaEn.desc));
    if (metaEls.ogTitle) metaEls.ogTitle.setAttribute('content', document.title);
    if (metaEls.ogDesc) metaEls.ogDesc.setAttribute('content', pick(lang, 'meta.ogdesc', metaEn.ogDesc));

    var cur = document.getElementById('lang-cur');
    if (cur) cur.textContent = CODES[lang];
    Array.prototype.forEach.call(document.querySelectorAll('#lang-list button'), function (b) {
      if (b.getAttribute('data-lang') === lang) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });

    root.className = root.className.replace(' i18n-pending', '');
    document.dispatchEvent(new CustomEvent('pk:lang', { detail: { lang: lang } }));
  }

  apply(window.__pkLang || 'en');

  /* ── the switcher ── */
  var box = document.getElementById('lang');
  var btn = document.getElementById('lang-btn');
  var list = document.getElementById('lang-list');
  if (!box || !btn || !list) return;

  function setOpen(open) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    list.hidden = !open;
  }

  btn.addEventListener('click', function () { setOpen(list.hidden); });
  list.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-lang]') : null;
    if (!b) return;
    var lang = b.getAttribute('data-lang');
    apply(lang);
    try { localStorage.setItem('pk-lang', lang); } catch (err) {}
    setOpen(false);
    btn.focus();
  });
  document.addEventListener('click', function (e) { if (!box.contains(e.target)) setOpen(false); });
  document.addEventListener('focusin', function (e) { if (!box.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !list.hidden) { setOpen(false); btn.focus(); }
  });

  window.PK_LANG = function () { return current; };
}());
