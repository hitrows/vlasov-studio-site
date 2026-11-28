// Перевод сайта на английский. Русский текст живёт в HTML, английский — в i18n-en.js.
// Язык выбирает скрипт в <head> (сохранённый выбор → ?lang= → язык браузера) и пишет его в <html lang>.
// Ключ словаря — хеш русского текста блока. Если русский текст поменяли, а перевод нет,
// блок просто останется на русском. Список таких блоков: в консоли __i18nMissing (на английской версии)
// или __i18nUnits() — все блоки страницы с хешами.
(() => {
  const root = document.documentElement;
  const lang = root.lang === 'en' ? 'en' : 'ru';
  const dict = lang === 'en' ? (window.I18N_EN || {}) : {};
  const strings = dict.strings || {};
  const blocks = dict.blocks || {};
  const patterns = (dict.patterns || []).map(([source, replacement]) => [new RegExp(source), replacement]);
  const translate = source => {
    const direct = blocks[hash(source)];
    if (direct != null) return direct;
    for (const [pattern, replacement] of patterns) if (pattern.test(source)) return source.replace(pattern, replacement);
    return null;
  };

  const CYR = /[А-Яа-яЁё]/;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
  const ATTRS = ['alt', 'aria-label', 'title', 'placeholder', 'data-request', 'data-owner'];
  const norm = s => s.replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ').trim();
  const hash = s => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  };
  // Короткие слова не должны повисать в конце строки — как и в русской версии
  const glue = text => text.replace(/(^|[\s(«“])(a|an|the|of|to|in|on|at|by|or|&amp;|&)\s+(?=\S)/gi, '$1$2 ');
  const glueHtml = html => html.split(/(<[^>]+>)/).map(part => part.startsWith('<') ? part : glue(part)).join('');

  // Блок перевода — элемент, у которого есть собственный текст; переводится целиком вместе с вложенными тегами
  function collect() {
    const list = [];
    (function visit(el) {
      if (SKIP.has(el.tagName)) return;
      for (const attr of ATTRS) {
        const value = el.getAttribute(attr);
        if (value && CYR.test(value)) list.push({ el, attr, source: norm(value) });
      }
      if (el.tagName === 'META') {
        const value = el.getAttribute('content');
        if (value && CYR.test(value)) list.push({ el, attr: 'content', source: norm(value) });
        return;
      }
      const ownText = [...el.childNodes].some(node => node.nodeType === 3 && node.nodeValue.trim());
      if (ownText && CYR.test(el.innerHTML)) { list.push({ el, attr: null, source: norm(el.innerHTML) }); return; }
      [...el.children].forEach(visit);
    })(root);
    return list;
  }

  window.t = text => strings[text] ?? text;
  window.__i18nUnits = () => collect().map(unit => [hash(unit.source), unit.attr || '', unit.source]);

  if (lang === 'en') {
    const missing = [];
    for (const unit of collect()) {
      const translated = translate(unit.source);
      if (translated == null) { missing.push([hash(unit.source), unit.attr || '', unit.source]); continue; }
      if (unit.attr) unit.el.setAttribute(unit.attr, translated);
      else if (unit.el.tagName === 'TITLE') unit.el.textContent = glue(translated);
      else unit.el.innerHTML = glueHtml(translated);
    }
    window.__i18nMissing = missing;
  }
  root.classList.remove('i18n-pending');

  document.querySelectorAll('.lang-switch [data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    button.addEventListener('click', () => {
      if (button.dataset.lang === lang) return;
      try { localStorage.setItem('lang', button.dataset.lang); } catch (error) {}
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      if (url.href === location.href) location.reload(); else location.replace(url.href);
    });
  });
  try { const forced = new URLSearchParams(location.search).get('lang'); if (forced === 'ru' || forced === 'en') localStorage.setItem('lang', forced); } catch (error) {}
})();
