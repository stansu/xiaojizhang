(() => {
  'use strict';

  const STORE_KEY = 'xiaojizhang.v1';
  const CURRENCY_OPTIONS = [
    { value: 'NT$', label: 'NT$（新台幣）' },
    { value: 'HK$', label: 'HK$（港幣）' },
    { value: '¥', label: '¥（人民幣／日圓）' },
    { value: '$', label: '$（美元）' },
    { value: '€', label: '€（歐元）' },
    { value: '£', label: '£（英鎊）' },
  ];
  const CURRENCY_SYMBOLS = CURRENCY_OPTIONS.map((o) => o.value);
  const PALETTE = [
    '#0f9d76', '#f2a65a', '#5b8def', '#e8604c', '#9b7ede', '#22b8cf',
    '#e6b31e', '#ec6f9b', '#7fb069', '#b08968', '#8896a6', '#3aa6a0',
  ];
  const ACCOUNT_TYPES = {
    cash: { label: '現金', icon: '💵' },
    bank: { label: '銀行', icon: '🏦' },
    credit: { label: '信用卡', icon: '💳' },
    other: { label: '其他', icon: '👛' },
  };
  const DEFAULT_ACCOUNTS = [
    { id: 'acc-cash', name: '現金', type: 'cash', initial: 0 },
    { id: 'acc-bank', name: '銀行', type: 'bank', initial: 0 },
    { id: 'acc-credit', name: '信用卡', type: 'credit', initial: 0 },
  ];
  const DEFAULT_CATEGORIES = [
    { id: 'cat-food', name: '飲食', emoji: '🍜', type: 'expense' },
    { id: 'cat-transport', name: '交通', emoji: '🚇', type: 'expense' },
    { id: 'cat-shopping', name: '購物', emoji: '🛍️', type: 'expense' },
    { id: 'cat-daily', name: '日常用品', emoji: '🧻', type: 'expense' },
    { id: 'cat-fun', name: '娛樂', emoji: '🎮', type: 'expense' },
    { id: 'cat-health', name: '醫療', emoji: '💊', type: 'expense' },
    { id: 'cat-learn', name: '學習', emoji: '📚', type: 'expense' },
    { id: 'cat-home', name: '居住', emoji: '🏠', type: 'expense' },
    { id: 'cat-phone', name: '通訊', emoji: '📱', type: 'expense' },
    { id: 'cat-gift', name: '人情禮物', emoji: '🎁', type: 'expense' },
    { id: 'cat-other', name: '其他', emoji: '📦', type: 'expense' },
    { id: 'cat-salary', name: '薪水', emoji: '💰', type: 'income' },
    { id: 'cat-bonus', name: '獎金', emoji: '🎉', type: 'income' },
    { id: 'cat-invest', name: '投資', emoji: '📈', type: 'income' },
    { id: 'cat-side', name: '兼職', emoji: '💼', type: 'income' },
    { id: 'cat-other-income', name: '其他收入', emoji: '🪙', type: 'income' },
  ];

  const numberFormatter = new Intl.NumberFormat('zh-Hant-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const weekdayFormatter = new Intl.DateTimeFormat('zh-Hant-TW', { weekday: 'short' });

  let state;
  let activeTab = 'home';
  let uiMonth;
  let statsType = 'expense';
  const detailFilter = { type: 'all', month: 'all', query: '' };
  let editingTxId = null;
  let entryType = 'expense';
  let entryCategoryId = null;
  let entryAccountId = null;
  let editingAccountId = null;
  let editingCategoryId = null;
  let deferredInstallPrompt = null;
  let confirmResolver = null;
  let toastTimer = null;
  let lastDetailMonthsSignature = '';
  const modalStack = [];

  const $ = (id) => document.getElementById(id);

  /* ---------------- 基本工具 ---------------- */
  function uid(prefix = 'id') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}-${window.crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  function toCentsFromNumber(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n);
  }

  function cleanAmountText(raw) {
    return String(raw ?? '').trim()
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/[．。]/g, '.')
      .replace(/[，,\s]/g, '')
      .replace(/[−–—－]/g, '-');
  }

  function parseSignedCents(raw) {
    let s = cleanAmountText(raw);
    if (!s) return 0;
    let negative = false;
    if (s[0] === '-') {
      negative = true;
      s = s.slice(1);
    } else if (s[0] === '+') {
      s = s.slice(1);
    }
    if (s.startsWith('.')) s = `0${s}`;
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const [intPart, fracPart = ''] = s.split('.');
    if (intPart.length > 10) return null;
    const cents = parseInt(intPart, 10) * 100 + parseInt((fracPart + '00').slice(0, 2), 10);
    if (!Number.isSafeInteger(cents)) return null;
    return negative ? -cents : cents;
  }

  function parseAmountCents(raw) {
    const cents = parseSignedCents(raw);
    if (cents === null || cents <= 0) return null;
    return cents;
  }

  function centsToInput(cents) {
    const abs = Math.abs(cents);
    const text = (abs / 100)
      .toFixed(2)
      .replace(/\.00$/, '')
      .replace(/(\.\d)0$/, '$1');
    return (cents < 0 ? '-' : '') + text;
  }

  function fmtMoney(cents) {
    const value = Number.isFinite(cents) ? cents : 0;
    const abs = Math.abs(value);
    return `${value < 0 ? '−' : ''}${state.currency}${numberFormatter.format(abs / 100)}`;
  }

  function fmtAmount(cents) {
    const value = Number.isFinite(cents) ? cents : 0;
    return `${value < 0 ? '−' : ''}${numberFormatter.format(Math.abs(value) / 100)}`;
  }

  function todayStr() {
    return ymd(new Date());
  }

  function ymd(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function currentMonth() {
    return todayStr().slice(0, 7);
  }

  function isValidDateString(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }

  function dateLabel(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return `${m}月${d}日 ${weekdayFormatter.format(date)}`;
  }

  function monthLabel(month) {
    const [y, m] = month.split('-').map(Number);
    return `${y}年${m}月`;
  }

  function shiftMonth(month, delta) {
    const [y, m] = month.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function daysInMonth(month) {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function monthTransactions(month) {
    return state.transactions.filter((t) => t.date.slice(0, 7) === month);
  }

  function sumTotals(list) {
    let income = 0;
    let expense = 0;
    for (const t of list) {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, balance: income - expense };
  }

  function accountBalances() {
    const balances = new Map(state.accounts.map((a) => [a.id, a.initial]));
    for (const t of state.transactions) {
      if (!balances.has(t.accountId)) continue;
      balances.set(t.accountId, balances.get(t.accountId) + (t.type === 'income' ? t.amount : -t.amount));
    }
    return balances;
  }

  function sortedTransactions(list) {
    return [...list].sort((a, b) =>
      b.date.localeCompare(a.date) ||
      (b.createdAt || '').localeCompare(a.createdAt || '') ||
      b.id.localeCompare(a.id));
  }

  function groupByDate(list) {
    const groups = [];
    for (const tx of sortedTransactions(list)) {
      const last = groups[groups.length - 1];
      if (last && last.date === tx.date) last.items.push(tx);
      else groups.push({ date: tx.date, items: [tx] });
    }
    return groups;
  }

  function getCategory(id) {
    return state.categories.find((c) => c.id === id) || null;
  }

  function getAccount(id) {
    return state.accounts.find((a) => a.id === id) || null;
  }

  function firstCategoryOfType(type) {
    return state.categories.find((c) => c.type === type) || null;
  }

  /* ---------------- 資料存取 ---------------- */
  function defaultState() {
    return {
      version: 1,
      currency: 'NT$',
      accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      transactions: [],
    };
  }

  function sanitizeState(raw) {
    let src = raw;
    if (raw && typeof raw === 'object' && raw.data && typeof raw.data === 'object') src = raw.data;
    if (!src || typeof src !== 'object') return null;
    if (!Array.isArray(src.accounts) && !Array.isArray(src.categories) && !Array.isArray(src.transactions)) {
      return null;
    }

    const accounts = [];
    if (Array.isArray(src.accounts)) {
      for (const item of src.accounts) {
        if (!item || typeof item !== 'object' || typeof item.name !== 'string') continue;
        accounts.push({
          id: typeof item.id === 'string' && item.id ? item.id : uid('acc'),
          name: item.name.slice(0, 30) || '帳戶',
          type: ACCOUNT_TYPES[item.type] ? item.type : 'other',
          initial: toCentsFromNumber(item.initial),
        });
      }
    }
    if (accounts.length === 0) accounts.push({ ...DEFAULT_ACCOUNTS[0] });

    const categories = [];
    if (Array.isArray(src.categories)) {
      for (const item of src.categories) {
        if (!item || typeof item !== 'object' || typeof item.name !== 'string') continue;
        categories.push({
          id: typeof item.id === 'string' && item.id ? item.id : uid('cat'),
          name: item.name.slice(0, 20) || '分類',
          emoji: typeof item.emoji === 'string' && item.emoji ? item.emoji.slice(0, 8) : '🏷️',
          type: item.type === 'income' ? 'income' : 'expense',
        });
      }
    }
    if (!categories.some((c) => c.type === 'expense')) {
      categories.push({ id: uid('cat'), name: '其他', emoji: '📦', type: 'expense' });
    }
    if (!categories.some((c) => c.type === 'income')) {
      categories.push({ id: uid('cat'), name: '其他收入', emoji: '🪙', type: 'income' });
    }

    const transactions = [];
    if (Array.isArray(src.transactions)) {
      for (const item of src.transactions) {
        if (!item || typeof item !== 'object') continue;
        const amount = toCentsFromNumber(item.amount);
        if (amount <= 0) continue;
        if (!isValidDateString(item.date)) continue;
        if (item.type !== 'expense' && item.type !== 'income') continue;
        if (typeof item.accountId !== 'string' || typeof item.categoryId !== 'string') continue;
        transactions.push({
          id: typeof item.id === 'string' && item.id ? item.id : uid('tx'),
          type: item.type,
          amount,
          categoryId: item.categoryId,
          accountId: item.accountId,
          note: typeof item.note === 'string' ? item.note.slice(0, 120) : '',
          date: item.date,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
        });
      }
    }

    return {
      version: 1,
      currency: CURRENCY_SYMBOLS.includes(src.currency) ? src.currency : 'NT$',
      accounts,
      categories,
      transactions,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const sanitized = sanitizeState(parsed);
      return sanitized || defaultState();
    } catch (error) {
      console.warn('讀取記帳資料失敗', error);
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('儲存記帳資料失敗', error);
      toast('儲存失敗：瀏覽器空間不足或隱私模式');
    }
  }

  /* ---------------- 通用 UI ---------------- */
  function toast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-show'), 2300);
  }

  function openModal(id) {
    const el = $(id);
    if (!el) return;
    if (!modalStack.includes(id)) modalStack.push(id);
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    const index = modalStack.indexOf(id);
    if (index !== -1) modalStack.splice(index, 1);
    if (modalStack.length === 0) document.body.classList.remove('modal-open');
  }

  function resolveConfirm(result) {
    if (!confirmResolver) return;
    const resolver = confirmResolver;
    confirmResolver = null;
    closeModal('confirm-modal');
    resolver(result);
  }

  function askConfirm(title, message, confirmLabel = '確定') {
    return new Promise((resolve) => {
      $('confirm-title').textContent = title;
      $('confirm-message').textContent = message;
      $('confirm-ok').textContent = confirmLabel;
      confirmResolver = resolve;
      openModal('confirm-modal');
      $('confirm-ok').focus();
    });
  }

  function handleCloseRequest(id) {
    if (id === 'confirm-modal') {
      resolveConfirm(false);
      return;
    }
    closeModal(id);
  }

  function emptyHTML(emoji, title, description) {
    return `<li class="empty"><span class="empty__emoji">${emoji}</span>${esc(title)}${description ? `<br>${esc(description)}` : ''}</li>`;
  }

  function renderEmptyBlock(emoji, title, description) {
    return `<div class="empty empty--plain"><span class="empty__emoji">${emoji}</span>${esc(title)}${description ? `<br>${esc(description)}` : ''}</div>`;
  }

  function txRowHTML(tx) {
    const category = getCategory(tx.categoryId);
    const account = getAccount(tx.accountId);
    const categoryName = category ? category.name : '未分類';
    const accountName = account ? account.name : '未知帳戶';
    const title = tx.note ? tx.note : categoryName;
    const amount = `${tx.type === 'expense' ? '−' : '+'}${fmtMoney(tx.amount)}`;
    return `<li>
      <button type="button" class="tx-row" data-tx-id="${esc(tx.id)}" aria-label="${esc(title)}，${esc(amount)}，${esc(dateLabel(tx.date))}">
        <span class="tx-row__icon" aria-hidden="true">${esc(category ? category.emoji : '❔')}</span>
        <span class="tx-row__body">
          <span class="tx-row__title">${esc(title)}</span>
          <span class="tx-row__sub">${esc(categoryName)} · ${esc(accountName)}</span>
        </span>
        <span class="tx-row__amt ${tx.type}">${esc(amount)}</span>
      </button>
    </li>`;
  }

  function txGroupsHTML(list) {
    return groupByDate(list).map((group) => {
      const totals = sumTotals(group.items);
      const parts = [];
      if (totals.expense > 0) parts.push(`支 ${fmtMoney(totals.expense)}`);
      if (totals.income > 0) parts.push(`收 ${fmtMoney(totals.income)}`);
      return `<li class="tx-group">
        <div class="tx-date">
          <span>${esc(dateLabel(group.date))}</span>
          <span class="tx-date__total">${esc(parts.join(' · '))}</span>
        </div>
        <ul class="tx-card">${group.items.map(txRowHTML).join('')}</ul>
      </li>`;
    }).join('');
  }

  /* ---------------- 頁面：總覽 ---------------- */
  function renderHome() {
    const monthTx = monthTransactions(uiMonth);
    const totals = sumTotals(monthTx);
    $('home-month-label').textContent = monthLabel(uiMonth);
    $('home-expense').textContent = fmtMoney(totals.expense);
    $('home-income').textContent = fmtMoney(totals.income);
    $('home-balance').textContent = fmtMoney(totals.balance);
    $('home-count').textContent = `${monthTx.length} 筆`;
    $('home-currency').textContent = state.currency;
    $('home-expense').title = fmtMoney(totals.expense);
    $('home-income').title = fmtMoney(totals.income);
    $('home-balance').title = fmtMoney(totals.balance);

    const balances = accountBalances();
    $('home-accounts').innerHTML = state.accounts.map((account) => {
      const meta = ACCOUNT_TYPES[account.type] || ACCOUNT_TYPES.other;
      const balance = balances.get(account.id) || 0;
      return `<div class="account-card">
        <div class="account-card__name"><span aria-hidden="true">${meta.icon}</span><span>${esc(account.name)}</span></div>
        <div class="account-card__bal ${balance < 0 ? 'is-negative' : ''}" title="${esc(fmtMoney(balance))}">${esc(fmtAmount(balance))}</div>
      </div>`;
    }).join('');

    const recent = sortedTransactions(monthTx).slice(0, 5);
    $('home-recent').innerHTML = recent.length
      ? txGroupsHTML(recent)
      : emptyHTML('🧾', '這個月還沒有紀錄', '按右下角「記一筆」開始吧');
  }

  /* ---------------- 頁面：明細 ---------------- */
  function syncDetailMonths() {
    const months = new Set(state.transactions.map((t) => t.date.slice(0, 7)));
    months.add(currentMonth());
    months.add(uiMonth);
    if (detailFilter.month !== 'all') months.add(detailFilter.month);
    const sorted = [...months].sort().reverse();
    const signature = sorted.join(',');
    if (signature !== lastDetailMonthsSignature) {
      lastDetailMonthsSignature = signature;
      const select = $('detail-month');
      select.innerHTML = `<option value="all">全部月份</option>${sorted.map((m) =>
        `<option value="${m}">${esc(monthLabel(m))}</option>`).join('')}`;
    }
  }

  function syncDetailControls() {
    document.querySelectorAll('#detail-type-chips [data-detail-type]').forEach((button) => {
      const active = button.dataset.detailType === detailFilter.type;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const monthSelect = $('detail-month');
    const valid = [...monthSelect.options].some((o) => o.value === detailFilter.month);
    if (!valid) {
      detailFilter.month = 'all';
    }
    monthSelect.value = detailFilter.month;
  }

  function renderDetailList() {
    const query = detailFilter.query.trim().toLowerCase();
    const filtered = state.transactions.filter((tx) => {
      if (detailFilter.type !== 'all' && tx.type !== detailFilter.type) return false;
      if (detailFilter.month !== 'all' && tx.date.slice(0, 7) !== detailFilter.month) return false;
      if (!query) return true;
      const category = getCategory(tx.categoryId);
      const account = getAccount(tx.accountId);
      const haystack = [
        tx.note,
        category ? category.name : '未分類',
        account ? account.name : '',
        tx.type === 'expense' ? '支出' : '收入',
        (tx.amount / 100).toFixed(2),
        fmtMoney(tx.amount),
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(query)) return false;
      return true;
    });

    $('detail-count').textContent = `${filtered.length} 筆`;
    if (filtered.length === 0) {
      $('detail-list').innerHTML = state.transactions.length
        ? emptyHTML('🔎', '找不到符合的紀錄', '試試換個關鍵字或篩選條件')
        : emptyHTML('🧾', '還沒有紀錄', '按右下角「記一筆」開始吧');
      return;
    }
    $('detail-list').innerHTML = txGroupsHTML(filtered);
  }

  function renderDetail() {
    syncDetailMonths();
    syncDetailControls();
    renderDetailList();
  }

  /* ---------------- 頁面：統計 ---------------- */
  function pctLabel(ratio) {
    const value = ratio * 100;
    if (value >= 10) return `${value.toFixed(0)}%`;
    return `${value.toFixed(1)}%`;
  }

  function renderStats() {
    $('stats-month-label').textContent = monthLabel(uiMonth);
    document.querySelectorAll('#stats-type [data-stats-type]').forEach((button) => {
      const active = button.dataset.statsType === statsType;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const list = state.transactions.filter((t) => t.date.slice(0, 7) === uiMonth && t.type === statsType);
    const total = list.reduce((sum, t) => sum + t.amount, 0);
    const typeLabel = statsType === 'expense' ? '支出' : '收入';

    if (total === 0) {
      $('stats-chart').innerHTML = renderEmptyBlock(statsType === 'expense' ? '🍜' : '💰', `這個月還沒有${typeLabel}`, '記幾筆之後，這裡會顯示分類佔比');
      $('stats-legend').innerHTML = '';
      $('stats-bars').innerHTML = renderEmptyBlock('📊', `還沒有${typeLabel}資料`, '');
      $('stats-bars-caption').textContent = '';
    } else {
      const totals = new Map();
      for (const tx of list) {
        totals.set(tx.categoryId, (totals.get(tx.categoryId) || 0) + tx.amount);
      }
      const items = [...totals.entries()].map(([categoryId, amount]) => {
        const category = getCategory(categoryId);
        return {
          id: categoryId,
          name: category ? category.name : '未分類',
          emoji: category ? category.emoji : '❔',
          amount,
        };
      }).sort((a, b) => b.amount - a.amount);

      let cursor = 0;
      const gradient = items.map((item, index) => {
        const start = cursor;
        cursor += (item.amount / total) * 100;
        const end = index === items.length - 1 ? 100 : cursor;
        return `${PALETTE[index % PALETTE.length]} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
      }).join(', ');

      $('stats-chart').innerHTML = `<div class="donut" style="background: conic-gradient(${gradient})" role="img" aria-label="${typeLabel}分類佔比">
        <div class="donut__hole">
          <span class="donut__label">總${typeLabel}</span>
          <strong class="donut__value" title="${esc(fmtMoney(total))}">${esc(fmtMoney(total))}</strong>
        </div>
      </div>`;

      $('stats-legend').innerHTML = items.map((item, index) => `<li>
        <span class="legend__dot" style="background:${PALETTE[index % PALETTE.length]}" aria-hidden="true"></span>
        <span class="legend__name">${esc(item.emoji)} ${esc(item.name)}</span>
        <span class="legend__amt">${esc(fmtMoney(item.amount))}</span>
        <span class="legend__pct">${pctLabel(item.amount / total)}</span>
      </li>`).join('');

      const days = daysInMonth(uiMonth);
      const dayTotals = new Array(days + 1).fill(0);
      for (const tx of list) {
        const day = Number(tx.date.slice(8, 10));
        if (day >= 1 && day <= days) dayTotals[day] += tx.amount;
      }
      let max = 0;
      let maxDay = 1;
      for (let d = 1; d <= days; d += 1) {
        if (dayTotals[d] > max) {
          max = dayTotals[d];
          maxDay = d;
        }
      }
      const labelDays = new Set([1, Math.round(days / 3), Math.round((days * 2) / 3), days]);
      $('stats-bars').innerHTML = Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const value = dayTotals[day];
        const height = max > 0 ? (value / max) * 100 : 0;
        const [year, month] = uiMonth.split('-').map(Number);
        const tip = `${year}/${month}/${day}：${fmtMoney(value)}`;
        return `<div class="bar" title="${esc(tip)}" aria-label="${esc(tip)}">
          <div class="bar__track">${value > 0 ? `<div class="bar__fill" style="height:${height.toFixed(1)}%"></div>` : ''}</div>
          <div class="bar__label">${labelDays.has(day) ? day : ''}</div>
        </div>`;
      }).join('');
      $('stats-bars-caption').textContent = max > 0 ? `${maxDay} 日最高 · ${fmtMoney(max)}` : '';

      const average = Math.round(total / list.length);
      $('stats-mini').innerHTML = `
        <div class="metric"><div class="metric__label">筆數</div><div class="metric__value">${list.length} 筆</div></div>
        <div class="metric"><div class="metric__label">平均每筆</div><div class="metric__value">${esc(fmtMoney(average))}</div></div>
        <div class="metric"><div class="metric__label">最大一筆</div><div class="metric__value">${esc(fmtMoney(Math.max(...list.map((t) => t.amount))))}</div></div>`;
    }

    if (total === 0) {
      $('stats-mini').innerHTML = `
        <div class="metric"><div class="metric__label">筆數</div><div class="metric__value">0 筆</div></div>
        <div class="metric"><div class="metric__label">平均每筆</div><div class="metric__value">${esc(fmtMoney(0))}</div></div>
        <div class="metric"><div class="metric__label">最大一筆</div><div class="metric__value">${esc(fmtMoney(0))}</div></div>`;
    }
  }

  /* ---------------- 頁面：設定 ---------------- */
  const ICON_PENCIL = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"></path><path d="m14.5 6.5 3 3"></path></svg>';
  const ICON_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"></path></svg>';

  function renderSettings() {
    const balances = accountBalances();
    $('settings-accounts').innerHTML = state.accounts.map((account) => {
      const meta = ACCOUNT_TYPES[account.type] || ACCOUNT_TYPES.other;
      const balance = balances.get(account.id) || 0;
      return `<div class="manage-row">
        <span class="manage-row__icon" aria-hidden="true">${meta.icon}</span>
        <span class="manage-row__body">
          <span class="manage-row__title">${esc(account.name)}</span>
          <span class="manage-row__sub">${meta.label === account.name ? '' : `${esc(meta.label)} · `}初始 ${esc(fmtMoney(account.initial))}</span>
        </span>
        <span class="manage-row__bal ${balance < 0 ? 'is-negative' : ''}">${esc(fmtMoney(balance))}</span>
        <span class="manage-actions">
          <button type="button" class="mini-btn" data-account-edit="${esc(account.id)}" aria-label="編輯帳戶 ${esc(account.name)}">${ICON_PENCIL}</button>
          <button type="button" class="mini-btn" data-account-delete="${esc(account.id)}" aria-label="刪除帳戶 ${esc(account.name)}">${ICON_TRASH}</button>
        </span>
      </div>`;
    }).join('');

    const catGroups = ['expense', 'income'].map((type) => {
      const list = state.categories.filter((c) => c.type === type);
      if (list.length === 0) return '';
      return `<div class="cat-group">
        <div class="cat-group__title">${type === 'expense' ? '支出分類' : '收入分類'}</div>
        <div class="cat-chips">${list.map((cat) => `<span class="cat-manage">
          <button type="button" class="cat-manage__edit" data-cat-edit="${esc(cat.id)}" aria-label="編輯分類 ${esc(cat.name)}"><span aria-hidden="true">${esc(cat.emoji)}</span><span>${esc(cat.name)}</span></button>
          <button type="button" class="cat-manage__del" data-cat-delete="${esc(cat.id)}" aria-label="刪除分類 ${esc(cat.name)}">×</button>
        </span>`).join('')}</div>
      </div>`;
    }).join('');
    $('settings-cats').innerHTML = catGroups;

    const currencySelect = $('currency-select');
    currencySelect.innerHTML = CURRENCY_OPTIONS.map((option) =>
      `<option value="${esc(option.value)}">${esc(option.label)}</option>`).join('');
    currencySelect.value = state.currency;

    const scopeSelect = $('export-scope');
    if (scopeSelect.options.length > 1) {
      scopeSelect.options[1].textContent = `本月（${monthLabel(uiMonth)}）`;
    }
    updateInstallUI();
  }

  function updateInstallUI() {
    const card = $('install-card');
    const button = $('install-btn');
    const hint = $('install-hint');
    if (!card || !button || !hint) return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    if (standalone) {
      button.hidden = true;
      hint.textContent = '已安裝完成，正在以 App 模式使用。';
      return;
    }
    if (deferredInstallPrompt) {
      button.hidden = false;
      hint.textContent = '點下方按鈕，把「小記帳」安裝到主畫面。';
      return;
    }
    button.hidden = true;
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) {
      hint.textContent = '在 Safari 點「分享」圖示，選「加入主畫面」。加入後可全螢幕、離線使用。';
    } else {
      hint.textContent = '在瀏覽器選單點「安裝應用程式」或「加到主畫面」。加入後可全螢幕、離線使用。';
    }
  }

  /* ---------------- 切換頁面與月份 ---------------- */
  function renderTab(tab) {
    if (tab === 'home') renderHome();
    else if (tab === 'detail') renderDetail();
    else if (tab === 'stats') renderStats();
    else if (tab === 'settings') renderSettings();
  }

  function switchTab(tab) {
    if (!document.querySelector(`[data-view="${tab}"]`)) return;
    activeTab = tab;
    document.querySelectorAll('.view').forEach((view) => {
      view.classList.toggle('is-active', view.dataset.view === tab);
    });
    document.querySelectorAll('.tab').forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    renderTab(tab);
    window.scrollTo(0, 0);
  }

  function shiftUiMonth(delta) {
    uiMonth = shiftMonth(uiMonth, delta);
    renderHome();
    renderStats();
  }

  /* ---------------- 記一筆 ---------------- */
  function syncEntryTypeUI() {
    document.querySelectorAll('#entry-type [data-entry-type]').forEach((button) => {
      const active = button.dataset.entryType === entryType;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const editing = Boolean(editingTxId);
    $('entry-title').textContent = `${editing ? '編輯' : '新增'}${entryType === 'expense' ? '支出' : '收入'}`;
    $('entry-save').textContent = editing ? '更新' : '儲存';
    $('entry-currency').textContent = state.currency;
  }

  function renderEntryCategories() {
    let categories = state.categories.filter((c) => c.type === entryType);
    if (!categories.some((c) => c.id === entryCategoryId)) {
      entryCategoryId = categories[0] ? categories[0].id : null;
    }
    $('entry-cats').innerHTML = categories.length
      ? categories.map((cat) => {
        const active = cat.id === entryCategoryId;
        return `<button type="button" class="cat-pick ${active ? 'is-active' : ''}" data-pick-cat="${esc(cat.id)}" aria-pressed="${active}">
          <span class="cat-pick__emoji" aria-hidden="true">${esc(cat.emoji)}</span>
          <span>${esc(cat.name)}</span>
        </button>`;
      }).join('')
      : '<div class="cat-grid__empty">目前沒有分類，請先到設定新增。</div>';
  }

  function renderEntryAccounts() {
    if (!state.accounts.some((a) => a.id === entryAccountId)) {
      entryAccountId = state.accounts[0] ? state.accounts[0].id : null;
    }
    $('entry-accounts').innerHTML = state.accounts.map((account) => {
      const meta = ACCOUNT_TYPES[account.type] || ACCOUNT_TYPES.other;
      const active = account.id === entryAccountId;
      return `<button type="button" class="chip ${active ? 'is-active' : ''}" data-pick-account="${esc(account.id)}" aria-pressed="${active}">${meta.icon} ${esc(account.name)}</button>`;
    }).join('');
  }

  function setEntryType(type) {
    if (type !== 'expense' && type !== 'income') return;
    entryType = type;
    if (!state.categories.some((c) => c.id === entryCategoryId && c.type === entryType)) {
      const first = firstCategoryOfType(type);
      entryCategoryId = first ? first.id : null;
    }
    renderEntryCategories();
    syncEntryTypeUI();
  }

  function openEntryModal(txId = null) {
    editingTxId = txId || null;
    const tx = txId ? state.transactions.find((item) => item.id === txId) : null;
    if (tx) {
      entryType = tx.type;
      entryCategoryId = tx.categoryId;
      entryAccountId = tx.accountId;
      $('entry-amount').value = centsToInput(tx.amount);
      $('entry-date').value = tx.date;
      $('entry-note').value = tx.note || '';
    } else {
      entryType = 'expense';
      const first = firstCategoryOfType('expense');
      entryCategoryId = first ? first.id : null;
      entryAccountId = state.accounts[0] ? state.accounts[0].id : null;
      $('entry-amount').value = '';
      $('entry-date').value = todayStr();
      $('entry-note').value = '';
    }
    $('entry-error').textContent = '';
    $('entry-delete').hidden = !editingTxId;
    renderEntryCategories();
    renderEntryAccounts();
    syncEntryTypeUI();
    openModal('entry-modal');
    const sheet = document.querySelector('#entry-modal .sheet');
    if (sheet) sheet.scrollTop = 0;
  }

  function showEntryError(message) {
    $('entry-error').textContent = message;
  }

  function saveEntry() {
    const amount = parseAmountCents($('entry-amount').value);
    if (amount === null) {
      showEntryError('請輸入大於 0 的正確金額（最多兩位小數）');
      $('entry-amount').focus();
      return;
    }
    const date = $('entry-date').value;
    if (!isValidDateString(date)) {
      showEntryError('請選擇有效的日期');
      $('entry-date').focus();
      return;
    }
    if (!entryCategoryId || !state.categories.some((c) => c.id === entryCategoryId && c.type === entryType)) {
      showEntryError('請選擇分類');
      return;
    }
    if (!entryAccountId || !state.accounts.some((a) => a.id === entryAccountId)) {
      showEntryError('請選擇帳戶');
      return;
    }
    const note = $('entry-note').value.trim().slice(0, 120);
    if (editingTxId) {
      const existing = state.transactions.find((item) => item.id === editingTxId);
      if (!existing) {
        showEntryError('找不到這筆紀錄，請關閉後重試');
        return;
      }
      existing.type = entryType;
      existing.amount = amount;
      existing.categoryId = entryCategoryId;
      existing.accountId = entryAccountId;
      existing.note = note;
      existing.date = date;
      saveState();
      renderAll();
      closeModal('entry-modal');
      toast('已更新紀錄');
      return;
    }
    state.transactions.push({
      id: uid('tx'),
      type: entryType,
      amount,
      categoryId: entryCategoryId,
      accountId: entryAccountId,
      note,
      date,
      createdAt: new Date().toISOString(),
    });
    saveState();
    renderAll();
    closeModal('entry-modal');
    toast('已記下一筆');
  }

  async function deleteEditingTransaction() {
    if (!editingTxId) return;
    const tx = state.transactions.find((item) => item.id === editingTxId);
    if (!tx) return;
    const ok = await askConfirm(
      '刪除這筆紀錄？',
      `${dateLabel(tx.date)}的${tx.type === 'expense' ? '支出' : '收入'} ${fmtMoney(tx.amount)}，刪除後無法復原。`,
      '刪除'
    );
    if (!ok) return;
    state.transactions = state.transactions.filter((item) => item.id !== tx.id);
    saveState();
    renderAll();
    editingTxId = null;
    closeModal('entry-modal');
    toast('已刪除紀錄');
  }

  /* ---------------- 帳戶管理 ---------------- */
  function openAccountModal(accountId = null) {
    editingAccountId = accountId || null;
    const account = accountId ? getAccount(accountId) : null;
    $('account-title').textContent = account ? '編輯帳戶' : '新增帳戶';
    $('account-name').value = account ? account.name : '';
    $('account-type').value = account ? account.type : 'cash';
    $('account-initial').value = account ? centsToInput(account.initial) : '';
    $('account-error').textContent = '';
    openModal('account-modal');
    window.setTimeout(() => $('account-name').focus(), 60);
  }

  function saveAccount() {
    const name = $('account-name').value.trim().slice(0, 30);
    if (!name) {
      $('account-error').textContent = '請輸入帳戶名稱';
      $('account-name').focus();
      return;
    }
    if (state.accounts.some((a) => a.name === name && a.id !== editingAccountId)) {
      $('account-error').textContent = '已經有同名帳戶';
      $('account-name').focus();
      return;
    }
    const initial = parseSignedCents($('account-initial').value);
    if (initial === null) {
      $('account-error').textContent = '初始餘額格式不正確';
      $('account-initial').focus();
      return;
    }
    const type = $('account-type').value;
    if (editingAccountId) {
      const account = getAccount(editingAccountId);
      if (!account) return;
      account.name = name;
      account.type = normalizeAccountType(type);
      account.initial = initial;
    } else {
      state.accounts.push({ id: uid('acc'), name, type: normalizeAccountType(type), initial });
    }
    saveState();
    renderAll();
    closeModal('account-modal');
    toast(editingAccountId ? '已更新帳戶' : '已新增帳戶');
  }

  function normalizeAccountType(type) {
    return ACCOUNT_TYPES[type] ? type : 'other';
  }

  async function deleteAccount(accountId) {
    const account = getAccount(accountId);
    if (!account) return;
    if (state.accounts.length <= 1) {
      toast('至少保留一個帳戶');
      return;
    }
    if (state.transactions.some((t) => t.accountId === accountId)) {
      toast('這個帳戶還有紀錄，請先修改或刪除那些紀錄');
      return;
    }
    const ok = await askConfirm('刪除帳戶？', `確定要刪除「${account.name}」嗎？`, '刪除');
    if (!ok) return;
    state.accounts = state.accounts.filter((a) => a.id !== accountId);
    saveState();
    renderAll();
    toast('已刪除帳戶');
  }

  /* ---------------- 分類管理 ---------------- */
  function openCategoryModal(categoryId = null) {
    editingCategoryId = categoryId || null;
    const category = categoryId ? getCategory(categoryId) : null;
    $('category-title').textContent = category ? '編輯分類' : '新增分類';
    $('category-name').value = category ? category.name : '';
    $('category-emoji').value = category ? category.emoji : '';
    $('category-type').value = category ? category.type : 'expense';
    $('category-error').textContent = '';
    const used = category ? state.transactions.some((t) => t.categoryId === category.id) : false;
    $('category-type').disabled = used;
    openModal('category-modal');
    window.setTimeout(() => $('category-name').focus(), 60);
  }

  function saveCategory() {
    const name = $('category-name').value.trim().slice(0, 20);
    if (!name) {
      $('category-error').textContent = '請輸入分類名稱';
      $('category-name').focus();
      return;
    }
    const emoji = $('category-emoji').value.trim().slice(0, 8) || '🏷️';
    const type = $('category-type').value === 'income' ? 'income' : 'expense';
    if (state.categories.some((c) => c.name === name && c.type === type && c.id !== editingCategoryId)) {
      $('category-error').textContent = '同類型中已經有同名分類';
      $('category-name').focus();
      return;
    }
    if (editingCategoryId) {
      const category = getCategory(editingCategoryId);
      if (!category) return;
      category.name = name;
      category.emoji = emoji;
      category.type = type;
    } else {
      state.categories.push({ id: uid('cat'), name, emoji, type });
    }
    saveState();
    renderAll();
    closeModal('category-modal');
    toast(editingCategoryId ? '已更新分類' : '已新增分類');
  }

  async function deleteCategory(categoryId) {
    const category = getCategory(categoryId);
    if (!category) return;
    const sameType = state.categories.filter((c) => c.type === category.type);
    if (sameType.length <= 1) {
      toast('每種收支類型至少保留一個分類');
      return;
    }
    if (state.transactions.some((t) => t.categoryId === categoryId)) {
      toast('這個分類還有紀錄，請先修改或刪除那些紀錄');
      return;
    }
    const ok = await askConfirm('刪除分類？', `確定要刪除「${category.emoji} ${category.name}」嗎？`, '刪除');
    if (!ok) return;
    state.categories = state.categories.filter((c) => c.id !== categoryId);
    saveState();
    renderAll();
    toast('已刪除分類');
  }

  /* ---------------- 匯出與備份 ---------------- */
  function downloadBlob(filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  }

  function exportCSV() {
    const scope = $('export-scope').value;
    const list = state.transactions
      .filter((tx) => scope === 'all' || tx.date.slice(0, 7) === uiMonth)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id));
    if (list.length === 0) {
      toast(scope === 'month' ? '這個月沒有可匯出的紀錄' : '目前沒有可匯出的紀錄');
      return;
    }
    const rows = [['日期', '類型', '分類', '帳戶', '備註', '金額']];
    for (const tx of list) {
      const category = getCategory(tx.categoryId);
      const account = getAccount(tx.accountId);
      rows.push([
        tx.date,
        tx.type === 'expense' ? '支出' : '收入',
        category ? category.name : '未分類',
        account ? account.name : '未知帳戶',
        tx.note || '',
        (tx.amount / 100).toFixed(2),
      ]);
    }
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    downloadBlob(
      `xiaojizhang-${scope === 'month' ? uiMonth : 'all'}.csv`,
      new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }),
      'text/csv;charset=utf-8'
    );
    toast('已匯出 CSV');
  }

  function backupJSON() {
    const payload = {
      app: 'xiaojizhang',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    downloadBlob(
      `xiaojizhang-backup-${todayStr().replace(/-/g, '')}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    toast('已備份 JSON');
  }

  async function restoreFromFile(file) {
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      toast('無法讀取這份備份檔');
      return;
    }
    const restored = sanitizeState(parsed);
    if (!restored) {
      toast('備份檔格式不正確');
      return;
    }
    const ok = await askConfirm(
      '還原備份？',
      `這會用備份檔覆蓋目前的 ${state.transactions.length} 筆紀錄、${state.accounts.length} 個帳戶與分類設定，無法復原。`,
      '還原'
    );
    if (!ok) return;
    state = restored;
    saveState();
    uiMonth = currentMonth();
    const months = [...new Set(state.transactions.map((t) => t.date.slice(0, 7)))].sort().reverse();
    if (months.length) uiMonth = months[0];
    detailFilter.type = 'all';
    detailFilter.month = 'all';
    detailFilter.query = '';
    $('detail-search').value = '';
    statsType = 'expense';
    lastDetailMonthsSignature = '';
    renderAll();
    toast('已還原備份');
  }

  async function clearAllData() {
    const ok = await askConfirm(
      '清除所有資料？',
      '所有帳戶、分類和收支紀錄都會刪除且無法復原。建議先備份。',
      '全部清除'
    );
    if (!ok) return;
    state = defaultState();
    saveState();
    uiMonth = currentMonth();
    detailFilter.type = 'all';
    detailFilter.month = 'all';
    detailFilter.query = '';
    $('detail-search').value = '';
    statsType = 'expense';
    lastDetailMonthsSignature = '';
    renderAll();
    toast('已清除所有資料');
  }

  /* ---------------- 全域渲染 ---------------- */
  function renderAll() {
    renderHome();
    renderDetail();
    renderStats();
    renderSettings();
  }

  /* ---------------- 事件 ---------------- */
  function handleClick(event) {
    const target = event.target;

    const closeEl = target.closest('[data-close]');
    if (closeEl) {
      handleCloseRequest(closeEl.dataset.close);
      return;
    }
    if (target.closest('#fab')) {
      openEntryModal();
      return;
    }
    const tabEl = target.closest('[data-tab]');
    if (tabEl) {
      switchTab(tabEl.dataset.tab);
      return;
    }
    const goEl = target.closest('[data-go]');
    if (goEl) {
      switchTab(goEl.dataset.go);
      return;
    }
    const stepEl = target.closest('[data-month-step]');
    if (stepEl) {
      shiftUiMonth(Number(stepEl.dataset.monthStep));
      return;
    }
    const txEl = target.closest('[data-tx-id]');
    if (txEl) {
      openEntryModal(txEl.dataset.txId);
      return;
    }
    const entryTypeEl = target.closest('[data-entry-type]');
    if (entryTypeEl) {
      setEntryType(entryTypeEl.dataset.entryType);
      return;
    }
    const pickCategoryEl = target.closest('[data-pick-cat]');
    if (pickCategoryEl) {
      entryCategoryId = pickCategoryEl.dataset.pickCat;
      renderEntryCategories();
      return;
    }
    const pickAccountEl = target.closest('[data-pick-account]');
    if (pickAccountEl) {
      entryAccountId = pickAccountEl.dataset.pickAccount;
      renderEntryAccounts();
      return;
    }
    const statsTypeEl = target.closest('[data-stats-type]');
    if (statsTypeEl) {
      statsType = statsTypeEl.dataset.statsType;
      renderStats();
      return;
    }
    const detailTypeEl = target.closest('[data-detail-type]');
    if (detailTypeEl) {
      detailFilter.type = detailTypeEl.dataset.detailType;
      renderDetail();
      return;
    }
    const accountEditEl = target.closest('[data-account-edit]');
    if (accountEditEl) {
      openAccountModal(accountEditEl.dataset.accountEdit);
      return;
    }
    const accountDeleteEl = target.closest('[data-account-delete]');
    if (accountDeleteEl) {
      deleteAccount(accountDeleteEl.dataset.accountDelete);
      return;
    }
    const catEditEl = target.closest('[data-cat-edit]');
    if (catEditEl) {
      openCategoryModal(catEditEl.dataset.catEdit);
      return;
    }
    const catDeleteEl = target.closest('[data-cat-delete]');
    if (catDeleteEl) {
      deleteCategory(catDeleteEl.dataset.catDelete);
      return;
    }
    if (target.closest('#add-account')) {
      openAccountModal();
      return;
    }
    if (target.closest('#add-category')) {
      openCategoryModal();
      return;
    }
    if (target.closest('#export-csv')) {
      exportCSV();
      return;
    }
    if (target.closest('#backup-json')) {
      backupJSON();
      return;
    }
    if (target.closest('#clear-data')) {
      clearAllData();
      return;
    }
    if (target.closest('#install-btn')) {
      installApp();
      return;
    }
  }

  function installApp() {
    if (!deferredInstallPrompt) return;
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    promptEvent.prompt();
    promptEvent.userChoice.then((choice) => {
      if (choice && choice.outcome === 'accepted') toast('正在安裝小記帳');
      updateInstallUI();
    }).catch(() => updateInstallUI());
  }

  function bindEvents() {
    document.addEventListener('click', handleClick);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || modalStack.length === 0) return;
      const top = modalStack[modalStack.length - 1];
      if (top === 'confirm-modal') resolveConfirm(false);
      else closeModal(top);
    });

    $('entry-form').addEventListener('submit', (event) => {
      event.preventDefault();
      saveEntry();
    });
    $('entry-delete').addEventListener('click', deleteEditingTransaction);
    $('entry-amount').addEventListener('input', () => {
      if ($('entry-error').textContent) showEntryError('');
    });

    $('account-form').addEventListener('submit', (event) => {
      event.preventDefault();
      saveAccount();
    });
    $('category-form').addEventListener('submit', (event) => {
      event.preventDefault();
      saveCategory();
    });

    $('confirm-ok').addEventListener('click', () => resolveConfirm(true));
    $('confirm-cancel').addEventListener('click', () => resolveConfirm(false));

    $('detail-search').addEventListener('input', (event) => {
      detailFilter.query = event.target.value;
      renderDetailList();
    });
    $('detail-month').addEventListener('change', (event) => {
      detailFilter.month = event.target.value;
      renderDetailList();
    });

    $('currency-select').addEventListener('change', (event) => {
      const next = CURRENCY_SYMBOLS.includes(event.target.value) ? event.target.value : 'NT$';
      state.currency = next;
      saveState();
      renderAll();
      toast(`貨幣已改為 ${next}（金額數字不變）`);
    });

    $('restore-input').addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      await restoreFromFile(file);
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallUI();
      toast('已安裝小記帳');
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((error) => {
        console.warn('Service Worker 註冊失敗', error);
      });
    });
  }

  function init() {
    state = loadState();
    uiMonth = currentMonth();
    bindEvents();
    renderAll();
    updateInstallUI();
    registerServiceWorker();
    // 避免 iOS 舊版 Web App 的過度縮放
    document.documentElement.addEventListener('gesturestart', (event) => event.preventDefault());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
