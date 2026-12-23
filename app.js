// Сайт для гравців. Новини, правила, Discord і стан сервера ті самі, що в лаунчері:
// їх змінюють на сайті-адмінці, а лежать вони у launcher.json репозиторію гри.
import { startFireflies } from './fireflies.js';
import { reveal, startMotion } from './motion.js';

const GAME = 'wxsdr/kurahivka-game';
const LAUNCHER = 'wxsdr/kurahivka-launcher';
const RAW = `https://raw.githubusercontent.com/${GAME}/main/`;
const TAGS = { News: 'Новина', Event: 'Подія', Update: 'Оновлення' };
const STATES = { Maintenance: 'На сервері техроботи.', Updating: 'Сервер зараз оновлюється.', Offline: 'Сервер зараз вимкнено.' };
const SHOWN = 4;
const $ = id => document.getElementById(id);
const text = value => typeof value === 'string' ? value : value?.uk ?? '';
let news = [];
let all = false;

/** GitHub без входу дозволяє 60 запитів на годину. Коли вони скінчилися, беремо копію, яка відстає до 5 хвилин. */
async function load() {
  for (const [url, headers] of [[`https://api.github.com/repos/${GAME}/contents/launcher.json`, { Accept: 'application/vnd.github.raw+json' }], [RAW + 'launcher.json', {}]]) {
    try {
      const response = await fetch(url, { headers });
      if (response.ok) return JSON.parse((await response.text()).replace(/^\uFEFF/, ''));
    } catch { /* пробуємо наступну адресу */ }
  }
  return null;
}

export function show(content) {
  if (!content) {
    if (!news.length) $('news-list').replaceChildren(element('p', 'muted', 'Новини не завантажилися. Оновіть сторінку трохи пізніше.'));
    return;
  }
  news = (Array.isArray(content.news) ? content.news : [])
    .filter(n => n?.published && text(n.title))
    .sort((a, b) => !!b.pinned - !!a.pinned || String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)));
  renderNews();
  const state = STATES[content.state];
  $('state').hidden = !state;
  $('state').textContent = state ?? '';
  const rules = text(content.rules).trim();
  $('rules').hidden = !rules;
  $('rules-text').textContent = rules;
  const discord = /^https:\/\/(discord\.gg|(www\.)?discord\.com)\//.test(content.discord ?? '');
  $('discord').hidden = !discord;
  if (discord) $('discord').href = content.discord;
  openFromAddress();
}

function renderNews() {
  const list = all ? news : news.slice(0, SHOWN);
  $('news-list').replaceChildren(...(list.length ? list.map(card) : [element('p', 'muted', 'Новин ще немає. Щойно вони з’являться, ви побачите їх тут і в лаунчері.')]));
  $('more').hidden = all || news.length <= SHOWN;
  reveal($('news-list').children);
}

function card(item, index) {
  const button = element('button', index ? 'card' : 'card first');
  button.type = 'button';
  const picture = image(item);
  if (picture) button.append(picture);
  const body = element('span');
  body.append(element('span', 'meta', meta(item)), element('b', '', text(item.title)));
  const summary = text(item.summary) || text(item.body);
  if (summary) body.append(element('span', 'text', summary));
  button.append(body);
  button.addEventListener('click', () => { location.hash = 'news-' + item.id; });
  return button;
}

function image(item) {
  if (!/^[0-9a-f-]{8,64}\.(jpg|png)$/.test(item.image ?? '')) return null;
  const picture = element('img');
  picture.src = RAW + 'news/' + item.image;
  picture.alt = '';
  picture.loading = 'lazy';
  picture.addEventListener('error', () => picture.remove());
  return picture;
}

function meta(item) {
  const date = new Date(item.date + 'T12:00:00');
  const when = isNaN(date) ? '' : date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  return [item.pinned ? 'Закріплено' : '', TAGS[item.tag] ?? '', when].filter(Boolean).join(', ');
}

/** Кожна новина має власну адресу: її можна надіслати другові. */
function openFromAddress() {
  const item = news.find(n => location.hash === '#news-' + n.id);
  const dialog = $('story');
  if (!item) { if (dialog.open) dialog.close(); return; }
  $('story-title').textContent = text(item.title);
  $('story-meta').textContent = meta(item);
  $('story-text').textContent = text(item.body) || text(item.summary);
  const picture = image(item);
  $('story-image').hidden = !picture;
  if (picture) $('story-image').src = picture.src;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function element(tag, className = '', content = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

async function showVersion() {
  try {
    const response = await fetch(`https://api.github.com/repos/${LAUNCHER}/releases/latest`);
    const { tag_name: tag } = await response.json();
    if (/^v[\d.]+$/.test(tag)) $('version').textContent = `, лаунчер ${tag.slice(1)}`;
  } catch { /* без номера версії кнопка працює так само */ }
}

$('more').addEventListener('click', () => { all = true; renderNews(); });
const forgetStory = () => { if (location.hash.startsWith('#news-')) history.replaceState(null, '', location.pathname + location.search); };
for (const name of ['cancel', 'close']) $('story').addEventListener(name, forgetStory); // cancel: клавіша Esc
$('story').addEventListener('click', e => {
  if (e.target === $('story') || e.target.closest('.close')) { $('story').close(); forgetStory(); }
});
addEventListener('hashchange', openFromAddress);

let checked = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && Date.now() - checked > 120000) { checked = Date.now(); show(await load()); }
});
startMotion();
startFireflies($('fireflies'));
showVersion();
show(await load());
