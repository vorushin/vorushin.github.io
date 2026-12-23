// Magic cats — the reading page. The page itself is plain HTML (paintings and text) and this script gives it its languages and tonight's
// tale. Where there is a graphics chip (`mb-live`, decided in the head) it then raises the paper stage behind it: theatre.js.

import { Story, LANGS } from './story.js';
import { taleForTonight } from './tales.js';

const root = document.documentElement, $ = (id) => document.getElementById(id); let lang = root.getAttribute('data-lang') || 'en', page = null;
const story = new Story({ langs: LANGS, scenes: [] }, (() => { const d = () => document.createElement('div'); return { caption: d(), paper: d(), text: d(), hint: d() }; })());

function tonight() { const t = taleForTonight(); $('mb-tonight-title').textContent = t.title[lang]; $('mb-tonight-first').textContent = t.first[lang]; $('mb-tonight').hidden = false; }
function setLang(l, first) {
  if (LANGS.indexOf(l) < 0) return; lang = l; root.setAttribute('data-lang', l); root.setAttribute('lang', l); story.setLang(l); if (!first) { try { localStorage.setItem('magic-cats-lang', l); } catch (e) {} }
  const h1 = document.querySelector('.mb-title [lang="' + l + '"]'); if (h1) document.title = h1.textContent + ' | Roman Vorushin';
  document.querySelectorAll('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === l ? 'true' : 'false')); document.querySelectorAll('img[data-alt-' + l + ']').forEach((i) => { i.alt = i.getAttribute('data-alt-' + l); });
  tonight(); if (page) { page.keepPlace(() => page.measure()); if (page.reader.on) page.reader.stop(); }
}
document.querySelectorAll('[data-set-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.getAttribute('data-set-lang'))));
setLang(lang, true);

// if the stage cannot be raised, the page is a page
if (root.classList.contains('mb-live')) import('./theatre.js').then((t) => { page = new t.Page(story); t.hooks(page); }).catch((e) => { console.error(e); root.classList.remove('mb-live'); });
