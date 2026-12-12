import { createStore, emptyDay, todayString, formatDateJa, currentSlotIndex, previousBad } from './store.js';

const store = createStore(localStorage);
const state = { tab: 'today', date: todayString() };
const $app = document.getElementById('app');
const $warn = document.getElementById('warn');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let day = null;
let timer = null;

function flush() {
  clearTimeout(timer); timer = null;
  if (!day) return;
  $warn.hidden = store.saveDay(day);
}
function scheduleSave() {
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

function renderToday() {
  flush();
  const settings = store.getSettings();
  day = store.getDay(state.date);
  const isToday = state.date === todayString();
  const open = isToday ? currentSlotIndex(new Date(), settings.times) : 0;

  const slots = day.slots.map((s, i) => `
    <details class="card" data-i="${i}" ${i === open ? 'open' : ''}>
      <summary><span>${i + 1}回目 (${esc(settings.times[i])})</span><span class="sum" data-sum="${i}">${esc(s.theme)}</span></summary>
      <div class="body">
        <div class="hint" data-hint="${i}">${i > 0 && previousBad(day, i) ? '前回の悪い種：' + esc(previousBad(day, i)) : ''}</div>
        <label>観察内容（良い種TOP10から）</label>
        <input type="text" class="pick" data-f="theme" readonly value="${esc(s.theme)}" placeholder="タップして選ぶ">
        <label>＋ 良い種</label>
        <textarea data-f="good">${esc(s.good)}</textarea>
        <label>－ 悪い種</label>
        <textarea data-f="bad">${esc(s.bad)}</textarea>
        <label>To Do（改善点）</label>
        <textarea data-f="todo">${esc(s.todo)}</textarea>
      </div>
    </details>`).join('');

  $app.innerHTML = `
    <div class="row"><h1>6 TIME BOOK</h1>
      ${isToday ? '' : '<button class="btn" id="goToday">今日に戻る</button>'}</div>
    <div class="dateline">${esc(formatDateJa(state.date))}</div>
    <div class="card">
      <label>今日の意図や目的</label>
      <textarea data-d="intention">${esc(day.intention)}</textarea>
    </div>
    ${slots}
    <div class="card">
      <h2>1日の振り返り：コーヒー瞑想</h2>
      <div class="dateline">今日1日を振り返り、感謝できたこと・誰かを助けた良い行動を思い出しましょう。</div>
      <textarea data-d="reflection" style="min-height:140px">${esc(day.reflection)}</textarea>
    </div>`;
  const g = document.getElementById('goToday');
  if (g) g.onclick = () => { state.date = todayString(); render(); };
}

$app.addEventListener('input', (e) => {
  if (state.tab === 'today') {
    const t = e.target;
    if (t.dataset.d) {
      day[t.dataset.d] = t.type === 'checkbox' ? t.checked : t.value;
    } else if (t.dataset.f) {
      const i = Number(t.closest('details').dataset.i);
      day.slots[i][t.dataset.f] = t.value;
      if (t.dataset.f === 'theme') $app.querySelector(`[data-sum="${i}"]`).textContent = t.value;
      if (t.dataset.f === 'bad' && i < 5) {
        const h = $app.querySelector(`[data-hint="${i + 1}"]`);
        h.textContent = t.value ? '前回の悪い種：' + t.value : '';
      }
    } else return;
    scheduleSave();
  } else if (state.tab === 'settings') {
    saveSettingsFromForm();
  }
});


// 観察内容のピッカー（下から出る一覧）
function setTheme(input, value) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function closeSheet() {
  const el = document.getElementById('sheet');
  if (el) el.remove();
}
function openSheet(input) {
  closeSheet();
  const seeds = store.getSettings().seeds;
  const el = document.createElement('div');
  el.id = 'sheet';
  el.innerHTML = `<div class="sheet-bg"></div><div class="sheet-body" role="dialog" aria-label="観察内容を選ぶ">
    <h2>観察内容を選ぶ</h2>
    ${seeds.map((x, i) => `<button type="button" class="opt${x === input.value ? ' on' : ''}" data-v="${i}"><b>${i + 1}</b>${esc(x)}</button>`).join('')}
    <button type="button" class="opt free" data-free>✎ 自由に入力する</button>
    ${input.value ? '<button type="button" class="opt free" data-clear>選択を消す</button>' : ''}
    <button type="button" class="btn" data-close>閉じる</button></div>`;
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button, .sheet-bg');
    if (!t) return;
    if (t.dataset.v !== undefined) { setTheme(input, seeds[Number(t.dataset.v)]); closeSheet(); }
    else if (t.dataset.clear !== undefined) { setTheme(input, ''); closeSheet(); }
    else if (t.dataset.free !== undefined) { closeSheet(); input.readOnly = false; input.focus(); }
    else closeSheet();
  });
  document.body.appendChild(el);
}
$app.addEventListener('click', (e) => {
  const t = e.target;
  if (t.matches && t.matches('input.pick') && t.readOnly) openSheet(t);
});
$app.addEventListener('focusout', (e) => {
  if (e.target.matches && e.target.matches('input.pick')) e.target.readOnly = true;
});

function renderHistory() {
  flush();
  const dates = store.listDates();
  $app.innerHTML = `<h1>履歴</h1>` + (dates.length
    ? `<div class="list">${dates.map((d) => {
        const x = store.getDay(d);
        return `<button data-date="${d}"><div class="d">${esc(formatDateJa(d))}　${esc(d.slice(0, 4))}</div><div class="s">${esc(x.intention || x.reflection || '（意図の記入なし）')}</div></button>`;
      }).join('')}</div>`
    : '<div class="empty">まだ記録がありません</div>');
  $app.querySelectorAll('[data-date]').forEach((b) => {
    b.onclick = () => { state.date = b.dataset.date; state.tab = 'today'; render(); };
  });
}

function renderSettings() {
  flush();
  const s = store.getSettings();
  $app.innerHTML = `
    <h1>設定</h1>
    <div class="card">
      <h2>良い種TOP10</h2>
      <div class="dateline">1行に1つ。観察内容を入力するときの候補になります。</div>
      <textarea id="seedsText" style="min-height:220px">${esc(s.seeds.join('\n'))}</textarea>
    </div>
    <div class="card">
      <h2>6回の時刻</h2>
      <div class="times">${s.times.map((t, i) => `<label>${i + 1}回目<input type="time" data-time="${i}" value="${esc(t)}"></label>`).join('')}</div>
    </div>
    <div class="card">
      <h2>バックアップ</h2>
      <div class="dateline">記録はこの端末の中だけに保存されています。</div>
      <p><button class="btn primary" id="export">データを書き出す</button></p>
    </div>`;
  document.getElementById('export').onclick = () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `6timebook-backup-${todayString()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

function saveSettingsFromForm() {
  const seeds = document.getElementById('seedsText').value.split('\n').map((x) => x.trim()).filter(Boolean);
  const cur = store.getSettings();
  const times = [...$app.querySelectorAll('[data-time]')].map((el, i) => el.value || cur.times[i]);
  $warn.hidden = store.saveSettings({ times, seeds });
}

function render() {
  closeSheet();
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tab === state.tab)));
  ({ today: renderToday, history: renderHistory, settings: renderSettings })[state.tab]();
  window.scrollTo(0, 0);
}

document.getElementById('tabs').addEventListener('click', (e) => {
  const t = e.target.dataset && e.target.dataset.tab;
  if (!t) return;
  if (t === 'today') state.date = todayString();
  state.tab = t;
  render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
