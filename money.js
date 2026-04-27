    /**
 * ============================================================
 * Paisa Planner — script.js
 * Monthly Budget Planner Web App
 * ============================================================
 * How to run:
 *   Open index.html in a modern browser. No server needed.
 *   All data persists via localStorage.
 * ============================================================
 * Structure:
 *   1.  Constants & State
 *   2.  localStorage Helpers
 *   3.  Profile Module
 *   4.  Balance Module
 *   5.  Expense Module
 *   6.  Calendar Module
 *   7.  Chart Module
 *   8.  Category Totals Module
 *   9.  Mascot / Reminder Module
 *   10. Toast Notification
 *   11. Dark Mode
 *   12. Reset
 *   13. Event Listeners
 *   14. App Init
 * ============================================================
 */

'use strict';

// ============================================================
// 1. CONSTANTS & STATE
// ============================================================

/** Keys used for localStorage */
const STORAGE_KEYS = {
  EXPENSES : 'paisaPlanner_expenses',
  PROFILE  : 'paisaPlanner_profile',
  BALANCE  : 'paisaPlanner_balance',
  THEME    : 'paisaPlanner_theme',
  AVATAR   : 'paisaPlanner_avatar',
};

/** Category emoji mapping */
const CATEGORY_EMOJI = {
  Toiletry     : '🧴',
  Hygiene      : '🪥',
  Hobby        : '🎨',
  Interest     : '📚',
  Entertainment: '🎬',
  Food         : '🍜',
  Study        : '✏️',
  Custom       : '✨',
};

/** Bar colors for category totals */
const CATEGORY_COLORS = [
  'linear-gradient(90deg,#8b6bda,#c4aef5)',
  'linear-gradient(90deg,#f4a0c0,#f97bad)',
  'linear-gradient(90deg,#7ecec4,#4db6ac)',
  'linear-gradient(90deg,#f9c784,#f0a500)',
  'linear-gradient(90deg,#9ecde8,#64b5f6)',
  'linear-gradient(90deg,#a5d6a7,#5cb85c)',
  'linear-gradient(90deg,#ffcc80,#ff9800)',
  'linear-gradient(90deg,#ef9a9a,#e57373)',
];

/** App state — kept in memory, synced to localStorage */
const state = {
  expenses : [],   // Array of expense objects
  profile  : {},   // { name, income, savings }
  balance  : 0,    // Starting monthly balance
};

/** Chart.js instance */
let spendingChart = null;

/** Calendar navigation state */
const calendarState = {
  year  : new Date().getFullYear(),
  month : new Date().getMonth(), // 0-indexed
};

// ============================================================
// 2. LOCALSTORAGE HELPERS
// ============================================================

/** Save a value to localStorage as JSON */
function saveLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('localStorage save failed:', e);
  }
}

/** Read a value from localStorage, return fallback if missing */
function loadLS(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

/** Load all persisted data into state */
function loadAllFromStorage() {
  state.expenses = loadLS(STORAGE_KEYS.EXPENSES, []);
  state.profile  = loadLS(STORAGE_KEYS.PROFILE,  { name: 'Your Name', income: 0, savings: 0 });
  state.balance  = loadLS(STORAGE_KEYS.BALANCE,   0);
}

// ============================================================
// 3. PROFILE MODULE
// ============================================================

const profileModal       = document.getElementById('profile-modal');
const profileNameDisplay = document.getElementById('profile-name-display');
const profileSavingsDisp = document.getElementById('profile-savings-display');
const profileAvatar      = document.getElementById('profile-avatar');

/** Render the profile card with current state */
function renderProfile() {
  const { name = 'Your Name', income = 0, savings = 0 } = state.profile;
  profileNameDisplay.textContent = name || 'Your Name';
  profileSavingsDisp.textContent = `Savings Goal: ${formatCurrency(savings)} | Income: ${formatCurrency(income)}`;

  // Load avatar from localStorage
  const savedAvatar = loadLS(STORAGE_KEYS.AVATAR, '');
  if (savedAvatar) {
    profileAvatar.src = savedAvatar;
    profileAvatar.style.background = 'none';
  } else {
    profileAvatar.src = '';
    profileAvatar.style.backgroundImage = 'linear-gradient(135deg,#c4aef5,#f4a0c0)';
  }
}

/** Open the profile edit modal, populated with current data */
function openProfileModal() {
  document.getElementById('p-name').value    = state.profile.name    || '';
  document.getElementById('p-income').value  = state.profile.income  || '';
  document.getElementById('p-savings').value = state.profile.savings || '';
  profileModal.classList.remove('hidden');
}

/** Save profile from modal inputs */
function saveProfile() {
  const name    = document.getElementById('p-name').value.trim();
  const income  = parseFloat(document.getElementById('p-income').value)  || 0;
  const savings = parseFloat(document.getElementById('p-savings').value) || 0;

  state.profile = { name: name || 'Your Name', income, savings };
  saveLS(STORAGE_KEYS.PROFILE, state.profile);

  profileModal.classList.add('hidden');
  renderProfile();
  updateMascot();
  showToast('Profile saved! ✨', 'success');
}

/** Handle profile avatar upload */
function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (evt) {
    const dataUrl = evt.target.result;
    saveLS(STORAGE_KEYS.AVATAR, dataUrl);
    profileAvatar.src = dataUrl;
    profileAvatar.style.background = 'none';
    showToast('Profile picture updated! 📷', 'success');
  };
  reader.readAsDataURL(file);
}

// ============================================================
// 4. BALANCE MODULE
// ============================================================

const balanceModal = document.getElementById('balance-modal');

/** Compute totals from expenses */
function computeTotals() {
  const totalSpent = state.expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const remaining  = state.balance - totalSpent;
  return { totalSpent, remaining };
}

/** Render the three balance cards */
function renderBalanceCards() {
  const { totalSpent, remaining } = computeTotals();

  document.getElementById('total-balance').textContent    = formatCurrency(state.balance);
  document.getElementById('total-spent').textContent      = formatCurrency(totalSpent);
  document.getElementById('remaining-balance').textContent = formatCurrency(remaining);
}

/** Open balance-setting modal */
function openBalanceModal() {
  document.getElementById('balance-input').value = state.balance || '';
  balanceModal.classList.remove('hidden');
}

/** Confirm and save the starting balance */
function confirmBalance() {
  const val = parseFloat(document.getElementById('balance-input').value);
  if (isNaN(val) || val < 0) {
    showToast('Please enter a valid amount.', 'error');
    return;
  }
  state.balance = val;
  saveLS(STORAGE_KEYS.BALANCE, state.balance);
  balanceModal.classList.add('hidden');
  renderBalanceCards();
  updateMascot();
  updateChart();
  showToast(`Balance set to ${formatCurrency(val)} 💼`, 'success');
}

// ============================================================
// 5. EXPENSE MODULE
// ============================================================

/** Generate a simple unique ID */
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Format a number as Indian currency string */
function formatCurrency(n) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Format a date string (YYYY-MM-DD) to readable form */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d} ${months[parseInt(m,10)-1]} ${y}`;
}

/** Add an expense from the form */
function handleExpenseSubmit(e) {
  e.preventDefault();

  const dateEl   = document.getElementById('exp-date');
  const amtEl    = document.getElementById('exp-amount');
  const catEl    = document.getElementById('exp-category');
  const descEl   = document.getElementById('exp-desc');
  const customEl = document.getElementById('exp-custom-cat');

  // — Validation —
  let valid = true;

  [dateEl, amtEl, catEl].forEach(el => el.classList.remove('invalid'));

  if (!dateEl.value)              { dateEl.classList.add('invalid');  valid = false; }
  if (!amtEl.value || +amtEl.value <= 0) { amtEl.classList.add('invalid');   valid = false; }
  if (!catEl.value)               { catEl.classList.add('invalid');   valid = false; }

  if (!valid) {
    showToast('Please fill in all required fields.', 'error');
    return;
  }

  // Determine actual category name
  let category = catEl.value;
  if (category === 'Custom') {
    const custom = customEl.value.trim();
    category = custom || 'Custom';
  }

  const expense = {
    id         : genId(),
    date       : dateEl.value,
    amount     : parseFloat(amtEl.value),
    category,
    description: descEl.value.trim() || category,
  };

  // Check if expense would exceed balance
  const { totalSpent } = computeTotals();
  if (totalSpent + expense.amount > state.balance && state.balance > 0) {
    showToast('⚠️ This expense exceeds your remaining balance!', 'error');
    // Allow adding anyway — just warn
  }

  state.expenses.push(expense);
  saveLS(STORAGE_KEYS.EXPENSES, state.expenses);

  // Reset form
  e.target.reset();
  document.getElementById('custom-cat-group').style.display = 'none';
  setTodayAsDefault();

  // Update UI
  renderExpenses();
  renderBalanceCards();
  renderCalendar();
  updateChart();
  updateCategoryTotals();
  updateMascot();

  showToast(`Added: ${expense.description} — ${formatCurrency(expense.amount)} 🐷`, 'success');
}

/** Delete an expense by id */
function deleteExpense(id) {
  state.expenses = state.expenses.filter(exp => exp.id !== id);
  saveLS(STORAGE_KEYS.EXPENSES, state.expenses);

  renderExpenses();
  renderBalanceCards();
  renderCalendar();
  updateChart();
  updateCategoryTotals();
  updateMascot();

  showToast('Expense removed 🗑️', 'info');
}

/** Render the expense list, optionally filtered by category */
function renderExpenses(filterCat = 'all') {
  const list      = document.getElementById('expense-list');
  const emptyEl   = document.getElementById('empty-state');
  const filterSel = document.getElementById('filter-category');

  // Pick active filter from the dropdown if not passed
  const activeCat = filterCat !== 'all' ? filterCat : (filterSel ? filterSel.value : 'all');

  // Filter + sort newest first
  let filtered = [...state.expenses];
  if (activeCat !== 'all') {
    filtered = filtered.filter(exp => {
      if (activeCat === 'Custom') {
        return !Object.keys(CATEGORY_EMOJI).slice(0, -1).includes(exp.category);
      }
      return exp.category === activeCat;
    });
  }
  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

  // Clear existing items (keep empty-state el)
  const items = list.querySelectorAll('.expense-item');
  items.forEach(el => el.remove());

  if (filtered.length === 0) {
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  filtered.forEach(exp => {
    const emoji = CATEGORY_EMOJI[exp.category] || '✨';
    const item  = document.createElement('div');
    item.className = 'expense-item';
    item.dataset.id = exp.id;
    item.innerHTML = `
      <div class="expense-icon" title="${exp.category}">${emoji}</div>
      <div class="expense-details">
        <div class="expense-desc">${sanitize(exp.description)}</div>
        <div class="expense-meta">${exp.category} • ${formatDate(exp.date)}</div>
      </div>
      <div class="expense-amount">-${formatCurrency(exp.amount)}</div>
      <button class="expense-delete" data-id="${exp.id}" title="Delete expense" aria-label="Delete ${sanitize(exp.description)}">🗑️</button>
    `;
    list.appendChild(item);
  });
}

/** Sanitize strings to prevent XSS */
function sanitize(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/** Set today as the default date for the expense form */
function setTodayAsDefault() {
  const today = new Date();
  const yyyy  = today.getFullYear();
  const mm    = String(today.getMonth() + 1).padStart(2, '0');
  const dd    = String(today.getDate()).padStart(2, '0');
  const dateEl = document.getElementById('exp-date');
  if (dateEl) dateEl.value = `${yyyy}-${mm}-${dd}`;
}

// ============================================================
// 6. CALENDAR MODULE
// ============================================================

/** Build the calendar grid for calendarState.year / month */
function renderCalendar() {
  const { year, month } = calendarState;
  const grid = document.getElementById('calendar-grid');
  const label = document.getElementById('cal-month-label');

  // Update header label
  const monthNames = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  label.textContent = `${monthNames[month]} ${year}`;

  // Get first weekday and total days in month
  const firstDay    = new Date(year, month, 1).getDay();       // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays    = new Date(year, month, 0).getDate();      // days in prev month

  const today    = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

  // Build set of dates that have expenses
  const datesWithExpenses = new Set(state.expenses.map(e => e.date));

  grid.innerHTML = '';

  // Leading days from previous month
  for (let i = firstDay - 1; i >= 0; i--) {
    const day = document.createElement('div');
    day.className = 'cal-day cal-day--other-month';
    day.textContent = prevDays - i;
    grid.appendChild(day);
  }

  // Days of current month
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const day     = document.createElement('div');
    day.className = 'cal-day';
    day.setAttribute('role', 'gridcell');
    day.setAttribute('aria-label', dateStr);
    day.setAttribute('tabindex', '0');

    day.textContent = d;

    if (dateStr === todayStr) day.classList.add('cal-day--today');

    // Dot indicator for expenses on that date
    if (datesWithExpenses.has(dateStr)) {
      const dot = document.createElement('span');
      dot.className = 'cal-dot';
      dot.setAttribute('aria-hidden', 'true');
      day.appendChild(dot);
    }

    // Click → set date in the expense form and scroll to form
    day.addEventListener('click', () => {
      document.getElementById('exp-date').value = dateStr;
      document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Highlight selected date
      document.querySelectorAll('.cal-day--selected').forEach(el => el.classList.remove('cal-day--selected'));
      day.classList.add('cal-day--selected');
    });

    // Keyboard accessibility
    day.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') day.click();
    });

    grid.appendChild(day);
  }

  // Trailing days to complete the last row
  const total = firstDay + daysInMonth;
  const trailing = total % 7 === 0 ? 0 : 7 - (total % 7);
  for (let d = 1; d <= trailing; d++) {
    const day = document.createElement('div');
    day.className = 'cal-day cal-day--other-month';
    day.textContent = d;
    grid.appendChild(day);
  }
}

// ============================================================
// 7. CHART MODULE
// ============================================================

/** Build or update the daily spending line chart */
function updateChart() {
  const { year, month } = calendarState;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Build daily totals array
  const dailyTotals = Array(daysInMonth).fill(0);
  state.expenses.forEach(exp => {
    const d = new Date(exp.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      dailyTotals[d.getDate() - 1] += exp.amount;
    }
  });

  const labels = Array.from({ length: daysInMonth }, (_, i) => `${i + 1}`);

  const ctx = document.getElementById('spending-chart').getContext('2d');

  if (spendingChart) {
    // Update existing chart data
    spendingChart.data.labels = labels;
    spendingChart.data.datasets[0].data = dailyTotals;
    spendingChart.update();
    return;
  }

  // Create gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 220);
  gradient.addColorStop(0, 'rgba(139,107,218,.35)');
  gradient.addColorStop(1, 'rgba(139,107,218,0)');

  spendingChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label        : 'Spending (₹)',
        data         : dailyTotals,
        borderColor  : '#8b6bda',
        borderWidth  : 2.5,
        borderDash   : [6, 4],          // dotted line ✓
        pointBackgroundColor : '#f4a0c0',
        pointBorderColor     : '#8b6bda',
        pointRadius          : 5,
        pointHoverRadius     : 7,
        tension              : 0.4,     // smooth curve
        fill                 : true,
        backgroundColor      : gradient,
      }],
    },
    options: {
      responsive : true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ₹${ctx.parsed.y.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
          },
          backgroundColor : '#2d1f5e',
          titleColor      : '#f4a0c0',
          bodyColor       : '#ece6ff',
          padding         : 10,
          cornerRadius    : 10,
        },
      },
      scales: {
        x: {
          grid  : { color: 'rgba(139,107,218,.08)' },
          ticks : { color: '#7a6999', font: { size: 10, family: "'Nunito',sans-serif" } },
        },
        y: {
          grid  : { color: 'rgba(139,107,218,.08)' },
          ticks : {
            color: '#7a6999',
            font : { size: 10, family: "'Nunito',sans-serif" },
            callback: (v) => '₹' + v.toLocaleString('en-IN'),
          },
          beginAtZero: true,
        },
      },
    },
  });
}

// ============================================================
// 8. CATEGORY TOTALS MODULE
// ============================================================

/** Render category-wise spending totals with progress bars */
function updateCategoryTotals() {
  const container = document.getElementById('category-totals-list');
  const { year, month } = calendarState;

  // Filter expenses for the viewed month
  const monthExp = state.expenses.filter(exp => {
    const d = new Date(exp.date);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  if (monthExp.length === 0) {
    container.innerHTML = '<p class="empty-cat">No expenses this month yet 🌸</p>';
    return;
  }

  // Aggregate by category
  const totals = {};
  monthExp.forEach(exp => {
    totals[exp.category] = (totals[exp.category] || 0) + exp.amount;
  });

  const max = Math.max(...Object.values(totals));

  // Sort by amount desc
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  container.innerHTML = sorted.map(([cat, amt], i) => {
    const pct   = max > 0 ? (amt / max) * 100 : 0;
    const emoji = CATEGORY_EMOJI[cat] || '✨';
    const color = CATEGORY_COLORS[i % CATEGORY_COLORS.length];
    return `
      <div class="cat-total-item">
        <span class="cat-total-label" title="${sanitize(cat)}">${emoji} ${sanitize(cat)}</span>
        <div class="cat-total-bar-wrap">
          <div class="cat-total-bar" style="width:${pct}%;background:${color}"></div>
        </div>
        <span class="cat-total-amt">${formatCurrency(amt)}</span>
      </div>
    `;
  }).join('');
}

// ============================================================
// 9. MASCOT / REMINDER MODULE
// ============================================================

/** Update mascot message and mood based on spending vs income */
function updateMascot() {
  const section  = document.getElementById('mascot-section');
  const message  = document.getElementById('mascot-message');
  const art      = document.getElementById('mascot-art');

  const { totalSpent } = computeTotals();
  const income  = state.profile.income  || 0;
  const savings = state.profile.savings || 0;

  // Remove all mood classes
  section.classList.remove('mood-good', 'mood-warn', 'mood-danger');

  if (income === 0) {
    // No income set — neutral message
    message.textContent = 'Hi there! Set your balance & profile income so I can give you budget tips! 🌟';
    art.textContent = '🐷';
    return;
  }

  const pct = totalSpent / income;

  if (pct >= 1) {
    // Exceeded budget
    section.classList.add('mood-danger');
    art.textContent = '😰';
    message.textContent = "You exceeded your budget! Time to control spending! 🚨 Take a step back and review your expenses.";
  } else if (pct >= 0.8) {
    // Close to limit
    section.classList.add('mood-warn');
    art.textContent = '😬';
    message.textContent = "Hey! You're close to your budget limit. Let's slow down! 🛑 Only " + formatCurrency(income - totalSpent) + " remaining.";
  } else if (totalSpent > 0 && (income - totalSpent) >= savings) {
    // On track for savings goal
    section.classList.add('mood-good');
    art.textContent = '🐷';
    message.textContent = "Great job! You're managing your money wisely! 🌟 Keep it up and you'll hit your savings goal!";
  } else if (totalSpent === 0) {
    // Nothing spent yet
    art.textContent = '🐷';
    message.textContent = "Hi there! Set your balance and start tracking expenses. I'll keep an eye on your budget! 🌟";
  } else {
    // Normal range
    section.classList.add('mood-good');
    art.textContent = '🐷';
    message.textContent = `You're doing great! ${formatCurrency(totalSpent)} spent so far. ${formatCurrency(income - totalSpent)} left for the rest of the month. 💪`;
  }
}

// ============================================================
// 10. TOAST NOTIFICATION
// ============================================================

let toastTimer = null;

/**
 * Show a temporary toast notification.
 * @param {string} msg   - Message text
 * @param {string} type  - 'success' | 'error' | 'info'
 * @param {number} duration - ms to show (default 2800)
 */
function showToast(msg, type = 'info', duration = 2800) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className   = `toast toast-${type} show`;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.classList.add('hidden'), 400);
  }, duration);

  toast.classList.remove('hidden');
}

// ============================================================
// 11. DARK MODE
// ============================================================

/** Toggle light / dark theme */
function toggleDarkMode() {
  const html     = document.documentElement;
  const isDark   = html.getAttribute('data-theme') === 'dark';
  const newTheme = isDark ? 'light' : 'dark';
  html.setAttribute('data-theme', newTheme);
  document.getElementById('dark-icon').textContent = isDark ? '🌙' : '☀️';
  saveLS(STORAGE_KEYS.THEME, newTheme);

  // Rebuild chart so colors update properly
  if (spendingChart) {
    spendingChart.destroy();
    spendingChart = null;
    updateChart();
  }
}

/** Apply saved theme on load */
function applySavedTheme() {
  const saved = loadLS(STORAGE_KEYS.THEME, 'light');
  document.documentElement.setAttribute('data-theme', saved);
  document.getElementById('dark-icon').textContent = saved === 'dark' ? '☀️' : '🌙';
}

// ============================================================
// 12. RESET
// ============================================================

/** Reset all monthly data (expenses + balance). Profile kept. */
function resetMonthlyData() {
  const confirmed = window.confirm(
    '⚠️ Are you sure you want to reset all monthly data?\n' +
    'This will delete all expenses and clear the balance.\n' +
    '(Your profile will be kept.)'
  );
  if (!confirmed) return;

  state.expenses = [];
  state.balance  = 0;
  saveLS(STORAGE_KEYS.EXPENSES, []);
  saveLS(STORAGE_KEYS.BALANCE,  0);

  renderAll();
  showToast('Monthly data reset 🗑️', 'info');
}

// ============================================================
// 13. FULL RENDER ORCHESTRATOR
// ============================================================

/** Re-render every UI component */
function renderAll() {
  renderProfile();
  renderBalanceCards();
  renderExpenses();
  renderCalendar();
  updateChart();
  updateCategoryTotals();
  updateMascot();
}

// ============================================================
// 14. EVENT LISTENERS
// ============================================================

function attachEventListeners() {

  // — Navbar —
  document.getElementById('btn-dark-mode').addEventListener('click', toggleDarkMode);
  document.getElementById('btn-reset').addEventListener('click', resetMonthlyData);

  // — Profile —
  document.getElementById('btn-edit-profile').addEventListener('click', openProfileModal);
  document.getElementById('btn-save-profile').addEventListener('click', saveProfile);
  document.getElementById('btn-cancel-profile').addEventListener('click', () => {
    document.getElementById('profile-modal').classList.add('hidden');
  });
  document.getElementById('avatar-upload').addEventListener('change', handleAvatarUpload);

  // — Balance —
  document.getElementById('btn-set-balance').addEventListener('click', openBalanceModal);
  document.getElementById('btn-confirm-balance').addEventListener('click', confirmBalance);
  document.getElementById('btn-cancel-balance').addEventListener('click', () => {
    document.getElementById('balance-modal').classList.add('hidden');
  });

  // — Balance modal: Enter key —
  document.getElementById('balance-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmBalance();
  });

  // — Expense Form —
  document.getElementById('expense-form').addEventListener('submit', handleExpenseSubmit);

  // — Category dropdown → show/hide custom input —
  document.getElementById('exp-category').addEventListener('change', function () {
    const customGroup = document.getElementById('custom-cat-group');
    customGroup.style.display = this.value === 'Custom' ? 'block' : 'none';
  });

  // — Expense list: delete (event delegation) —
  document.getElementById('expense-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.expense-delete');
    if (btn) deleteExpense(btn.dataset.id);
  });

  // — Filter by category —
  document.getElementById('filter-category').addEventListener('change', function () {
    renderExpenses(this.value);
  });

  // — Calendar navigation —
  document.getElementById('cal-prev').addEventListener('click', () => {
    calendarState.month--;
    if (calendarState.month < 0) {
      calendarState.month = 11;
      calendarState.year--;
    }
    renderCalendar();
    updateChart();
    updateCategoryTotals();
  });

  document.getElementById('cal-next').addEventListener('click', () => {
    calendarState.month++;
    if (calendarState.month > 11) {
      calendarState.month = 0;
      calendarState.year++;
    }
    renderCalendar();
    updateChart();
    updateCategoryTotals();
  });

  // — Close modals on overlay click —
  document.getElementById('profile-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
  });
  document.getElementById('balance-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
  });

  // — Escape key closes modals —
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.getElementById('profile-modal').classList.add('hidden');
      document.getElementById('balance-modal').classList.add('hidden');
    }
  });
}

// ============================================================
// 15. APP INIT
// ============================================================

/** Entry point — runs on DOMContentLoaded */
function initApp() {
  applySavedTheme();
  loadAllFromStorage();
  setTodayAsDefault();
  attachEventListeners();
  renderAll();

  // Welcome toast
  const name = state.profile.name || '';
  if (name && name !== 'Your Name') {
    showToast(`Welcome back, ${name}! 🐷`, 'success', 3000);
  } else {
    showToast('Welcome to Paisa Planner! 🎉 Set your balance to get started.', 'info', 4000);
  }
}

// Run when DOM is ready
document.addEventListener('DOMContentLoaded', initApp);
