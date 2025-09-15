// Loan Management System - Main Application Script
// Version 4.0.2 - All Functions Included and Verified
// =====================================================================

// ===================== CONFIG & STATE =====================
const USER_ROLES = { admin: { name: 'អ្នកគ្រប់គ្រង', icon: 'fas fa-user-shield' }, manager: { name: 'អ្នកគ្រប់គ្រងកម្ចី', icon: 'fas fa-user-tie' }, officer: { name: 'មន្ត្រីឥណទាន', icon: 'fas fa-user-edit' }, viewer: { name: 'អ្នកមើល', icon: 'fas fa-user-secret' } };
const DEFAULT_USERS_PLAINTEXT = [ { username: 'sopheak', password: '0795', fullName: 'អ្នកគ្រប់គ្រង', role: 'admin', pin: '1111', createdAt: new Date().toISOString(), isFrozen: false }, { username: 'manager', password: '1234', fullName: 'អ្នកគ្រប់គ្រងកម្ចី', role: 'manager', pin: '2222', createdAt: new Date().toISOString(), isFrozen: false }, { username: 'officer', password: '1234', fullName: 'មន្ត្រីឥណទាន', role: 'officer', pin: '3333', createdAt: new Date().toISOString(), isFrozen: false }, { username: 'viewer', password: '1234', fullName: 'អ្នកមើល', role: 'viewer', pin: '4444', createdAt: new Date().toISOString(), isFrozen: false } ];
const LS_KEYS = {
    loans: 'lms_loans_v3', loggedIn: 'lms_loggedIn', currentUser: 'lms_currentUser', users: 'lms_users_v3',
    exRate: 'lms_exchangeRate', exDate: 'lms_exchangeRateDate', payments: 'lms_payments_v3',
    refinances: 'lms_refinances_v3', lastBackup: 'lms_lastBackupDate', holidays: 'lms_holidays_v3',
    collaterals: 'lms_collaterals_v3', guarantors: 'lms_guarantors_v3', loanIdCounter: 'lms_loanIdCounter_v3',
    loanHistory: 'lms_loanHistory_v3', expenses: 'lms_expenses_v1', notifications: 'lms_notifications_v1',
    savingsAccounts: 'lms_savingsAccounts_v1', savingsTransactions: 'lms_savingsTransactions_v1',
    loanProducts: 'lms_loanProducts_v1', appSettings: 'lms_appSettings_v1',
    customers: 'lms_customers_v1',
    migrationVersion: 'lms_migration_version',
    theme: 'lms_theme_v1'
};
const DEFAULT_AVATAR_SRC = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2NjYyI+PHBhdGggZD0iTTEyIDEyYzIuMjEgMCA0LTEuNzkgNC00cy0xLjc5LTQtNC00LTQgMS43OS00IDQgMS43OSA0IDQgNHptMCAyYy0yLjY3IDAtOCAxLjM0LTggNHYyaDE2di0yYzAtMi42Ni01LjMzLTQtOC00eiIvPjwvc3ZnPg==';
const PERMISSIONS = {
  admin:   { canManageUsers: true, canDeleteLoan: true, canArchiveLoan: true, canEditLoan: true, canRefinanceLoan: true, canViewAllLoans: true, canManageSystem: true, canManagePayments: true, canWriteOff: true, canApproveLoan: true },
  manager: { canManageUsers: false, canDeleteLoan: false, canArchiveLoan: true, canEditLoan: true, canRefinanceLoan: true, canViewAllLoans: true, canManageSystem: false, canManagePayments: true, canWriteOff: true, canApproveLoan: true },
  officer: { canManageUsers: false, canDeleteLoan: false, canArchiveLoan: false, canEditLoan: false, canRefinanceLoan: false, canViewAllLoans: false, canManageSystem: false, canManagePayments: true, canWriteOff: false, canApproveLoan: false },
  viewer:  { canManageUsers: false, canDeleteLoan: false, canArchiveLoan: false, canEditLoan: false, canRefinanceLoan: false, canViewAllLoans: true, canManageSystem: false, canManagePayments: false, canWriteOff: false, canApproveLoan: false }
};
const ROWS_PER_PAGE = 25;
const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes

let loans = [];
let customers = [];
let payments = {};
let refinances = [];
let holidays = [];
let collaterals = [];
let guarantors = [];
let loanHistory = {};
let expenses = [];
let notifications = [];
let savingsAccounts = [];
let savingsTransactions = {};
let loanProducts = [];
let appSettings = {};
let currentSavingsAccount = null;

let currentUser = null;
let currentLoan = null;
let currentPayment = { loanId: null, installmentIndex: null };
let charts = {};
let attachmentDB;
let currentPage = 1;
let scheduleCache = {};
let inactivityTimer;
let mapInstance = null;

// ===================== DARK MODE THEME =====================
function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
        document.getElementById('darkModeToggle').checked = true;
    } else {
        document.body.classList.remove('dark-mode');
        document.getElementById('darkModeToggle').checked = false;
    }
    updateChartTheme(theme);
}

function toggleTheme() {
    const isDark = document.getElementById('darkModeToggle').checked;
    const newTheme = isDark ? 'dark' : 'light';
    localStorage.setItem(LS_KEYS.theme, newTheme);
    applyTheme(newTheme);
}

function initTheme() {
    const savedTheme = localStorage.getItem(LS_KEYS.theme) || 'light';
    applyTheme(savedTheme);
    document.getElementById('darkModeToggle').addEventListener('change', toggleTheme);
}

function updateChartTheme(theme) {
    if (!window.Chart) return;
    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const textColor = isDark ? '#e0e0e0' : '#333';

    Chart.defaults.color = textColor;
    Chart.defaults.borderColor = gridColor;

    // Force-update any existing charts
    Object.values(charts).forEach(chart => {
        if (chart.options) {
            if(chart.options.scales && chart.options.scales.x) {
                chart.options.scales.x.grid.color = gridColor;
                chart.options.scales.x.ticks.color = textColor;
            }
            if(chart.options.scales && chart.options.scales.y) {
                chart.options.scales.y.grid.color = gridColor;
                chart.options.scales.y.ticks.color = textColor;
            }
            chart.update();
        }
    });
}

// ===================== PERMISSIONS & NOTIFICATIONS =====================
function hasPermission(action) {
  if (!currentUser || !currentUser.role) return false;
  const userPermissions = PERMISSIONS[currentUser.role];
  return userPermissions ? userPermissions[action] === true : false;
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-triangle' : 'fa-info-circle';
    toast.innerHTML = `<i class="fas ${icon}"></i> ${message}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'toast-out 0.5s forwards';
        setTimeout(() => toast.remove(), 500);
    }, 4000);
}

// ===================== DATA PERSISTENCE & HELPERS =====================
function persistData(key, data) { try { localStorage.setItem(key, JSON.stringify(data)); } catch(e) { console.error("Error saving to localStorage", e); showToast("Error saving data.", "error"); } }

function loadData(key, isObject = false) {
  const defaultData = isObject ? {} : [];
  try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : defaultData;
  } catch (error) {
      console.error(`Error parsing data from localStorage for key "${key}":`, error);
      showToast(`Could not load data for ${key}. Data might be corrupt.`, 'error');
      return defaultData;
  }
}

function getOfficerFullName(username) {
    const users = getUsers();
    const user = users.find(u => u.username === username);
    return user ? user.fullName : (username || 'N/A');
}
function getCustomer(customerId) {
    return customers.find(c => c.id === customerId) || { id: null, name: 'អតិថិជនមិនស្គាល់', gender: 'ប្រុស', phone: '', village: '', commune: '', district: '', province: '', residency: 'resident' };
}

function populateOfficerDropdown(selectElementId, includeAll = true, selectedUser = null) {
    const select = document.getElementById(selectElementId);
    if (!select) return;
    const users = getUsers();
    const officers = users.filter(u => u.role === 'officer' || u.role === 'manager' || u.role === 'admin');
    select.innerHTML = includeAll ? '<option value="all">ទាំងអស់</option>' : '';

    officers.sort((a,b) => a.fullName.localeCompare(b.fullName)).forEach(o => {
        select.innerHTML += `<option value="${o.username}">${o.fullName}</option>`;
    });

    if (selectedUser) {
        select.value = selectedUser;
    }

    if (!hasPermission('canViewAllLoans') && !includeAll) {
       select.value = currentUser.username;
       select.disabled = true;
    }
}

// ===================== AUDIT LOG =====================
function logChange(loanId, action, details = {}) {
    if (!loanId && action !== 'Expense Action' && action !== 'System Event' && action !== 'Savings Monthly Closing') return;
    const key = loanId || 'system';
    if (!loanHistory[key]) {
        loanHistory[key] = [];
    }
    const logEntry = {
        ts: new Date().toISOString(),
        user: currentUser ? currentUser.username : 'System',
        action,
        details: JSON.stringify(details)
    };
    loanHistory[key].unshift(logEntry);
    persistData(LS_KEYS.loanHistory, loanHistory);
}
function openHistoryModal() {
  if(!currentLoan) return;
  document.getElementById('historyLoanId').textContent = currentLoan.loanId;
  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = '';
  const history = loanHistory[currentLoan.loanId] || [];
  if(history.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="center">No history recorded.</td></tr>`;
  } else {
      const fragment = document.createDocumentFragment();
      history.forEach(log => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
              <td>${new Date(log.ts).toLocaleString('en-GB')}</td>
              <td>${getOfficerFullName(log.user)}</td>
              <td>${log.action}</td>
              <td><pre style="white-space:pre-wrap; max-width:300px; margin:0; font-size:11px;">${JSON.stringify(JSON.parse(log.details), null, 2)}</pre></td>
          `;
          fragment.appendChild(tr);
      });
      tbody.appendChild(fragment);
  }
  document.getElementById('historyModal').style.display = 'flex';
}
function closeHistoryModal() { document.getElementById('historyModal').style.display = 'none'; }


// ===================== UTILITY FUNCTIONS =====================
function getExchangeRate(){const t=Number(localStorage.getItem(LS_KEYS.exRate));return Number.isFinite(t)&&t>0?t:4100}
function setExchangeRate(t){localStorage.setItem(LS_KEYS.exRate,String(t)),localStorage.setItem(LS_KEYS.exDate,(new Date).toLocaleDateString("en-GB")),updateExchangeUI(),logChange(null,'System Event',{event:'Exchange Rate Updated',newRate:t})}
function updateExchangeUI(){
    document.getElementById("exchangeRateInput").value=getExchangeRate();
    document.getElementById("exDateTag").textContent=localStorage.getItem(LS_KEYS.exDate)||(new Date).toLocaleDateString("en-GB");
    const displayRateEl = document.getElementById('exchangeRateDisplay');
    if (displayRateEl) {
        displayRateEl.innerHTML = `<i class="fas fa-dollar-sign"></i> 1 = <span style="font-family: sans-serif;">${getExchangeRate().toLocaleString()}</span> ៛`;
    }
}
function formatDateDMY(t){if(!t)return"";try{const e=parseDate(t),n=String(e.getDate()).padStart(2,"0"),a=String(e.getMonth()+1).padStart(2,"0");return`${n}/${a}/${e.getFullYear()}`}catch(e){return "Invalid Date"}}
function formatDateISO(t){if(!t)return"";try{const e=parseDate(t);return new Date(e.getTime()-(e.getTimezoneOffset()*6e4)).toISOString().split("T")[0]}catch(e){return""}}
function parseDate(t){if(t instanceof Date&&!isNaN(t))return new Date(t);if(typeof t==="string"){const e=new Date(t);if(!isNaN(e.getTime()))return e;const n=t.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(n)return new Date(n[1],n[2]-1,n[3])}return new Date(NaN)}
function convertCurrency(t,e,n){const a=Number(t)||0,o=getExchangeRate();return e===n?a:"USD"===e&&"KHR"===n?Math.round(a*o):"KHR"===e&&"USD"===n?parseFloat((a/o).toFixed(2)):a}
function fmtMoney(t,e){const n=Number(t)||0;return"USD"===e?"$"+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}):n.toLocaleString("en-US",{maximumFractionDigits:0})+"៛"}
function genId(){return Date.now().toString(36) + Math.random().toString(36).substr(2);}
function daysInMonth(t,e){return new Date(t,e+1,0).getDate()}
function addMonthsClamped(t,e,n){const a=parseDate(t),o=a.getFullYear(),r=a.getMonth(),l=new Date(o,r+e,1),s=daysInMonth(l.getFullYear(),l.getMonth()),i=Math.min(n??a.getDate(),s);return l.setDate(i),l.setHours(0,0,0,0),l}
function addDays(t,e){const n=parseDate(t);return n.setDate(n.getDate()+e),n.setHours(0,0,0,0),n}
function debounce(func, delay) {let timeout; return function(...args) { clearTimeout(timeout); timeout = setTimeout(() => func.apply(this, args), delay); };}
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                document.getElementById('latitude').value = position.coords.latitude.toFixed(6);
                document.getElementById('longitude').value = position.coords.longitude.toFixed(6);
                showToast('Location captured!', 'success');
            },
            (error) => {
                showToast(`Error getting location: ${error.message}`, 'error');
            }
        );
    } else {
        showToast('Geolocation is not supported by this browser.', 'error');
    }
}
function setDualCurrencyText(elementId, amount, currency) {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    const primaryAmount = fmtMoney(amount, currency);
    const secondaryCurrency = currency === 'USD' ? 'KHR' : 'USD';
    const secondaryAmount = fmtMoney(convertCurrency(amount, currency, secondaryCurrency), secondaryCurrency);
    
    el.innerHTML = `<div>${primaryAmount}</div><div class="secondary-amount">${secondaryAmount}</div>`;
}

// ===================== INACTIVITY LOCK =====================
function lockSession() {
    const pinOverlay = document.getElementById('pinLockOverlay');
    if (currentUser && currentUser.pin && pinOverlay.style.display === 'none') {
        pinOverlay.style.display = 'flex';
        document.getElementById('pinInput').value = '';
        document.getElementById('pinInput').focus();
    }
}

function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(lockSession, INACTIVITY_TIMEOUT);
}

function checkPin() {
    const pinInput = document.getElementById('pinInput').value;
    if (currentUser && pinInput === currentUser.pin) {
        document.getElementById('pinLockOverlay').style.display = 'none';
        resetInactivityTimer();
    } else {
        showToast('Incorrect PIN.', 'error');
        document.getElementById('pinInput').value = '';
    }
}


// ===================== SECURITY & USER MANAGEMENT =====================
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function initializeUsers() {
  if (!localStorage.getItem(LS_KEYS.users)) {
      const hashedUsers = [];
      for (const user of DEFAULT_USERS_PLAINTEXT) {
          const passwordHash = await hashPassword(user.password);
          delete user.password;
          user.passwordHash = passwordHash;
          hashedUsers.push(user);
      }
      persistData(LS_KEYS.users, hashedUsers);
  } else {
      let users = getUsers();
      let needsUpdate = false;
      for (const user of users) {
          if (user.password) {
              user.passwordHash = await hashPassword(user.password);
              delete user.password;
              needsUpdate = true;
          }
      }
      if (needsUpdate) {
          persistData(LS_KEYS.users, users);
      }
  }
}

function getUsers() { return loadData(LS_KEYS.users); }

function showUserForm(username = null) {
  if (!hasPermission('canManageUsers')) return;
  const users = getUsers();
  const user = username ? users.find(u => u.username === username) : null;
  document.getElementById('userAvatarInput').value = '';
  if (user) {
      document.getElementById('userFormTitle').innerHTML = `<i class="fas fa-user-edit"></i> កែប្រែព័ត៌មានអ្នកប្រើប្រាស់`;
      document.getElementById('editUsername').value = user.username;
      document.getElementById('newUsername').value = user.username;
      document.getElementById('newUsername').disabled = true;
      document.getElementById('passwordField').style.display = 'none';
      document.getElementById('resetPasswordField').style.display = 'block';
      document.getElementById('resetPassword').value = '';
      document.getElementById('newFullName').value = user.fullName;
      document.getElementById('newRole').value = user.role;
      document.getElementById('frozenAccount').checked = user.isFrozen || false;
      document.getElementById('avatarPreview').src = user.avatar || DEFAULT_AVATAR_SRC;
  } else {
      document.getElementById('userFormTitle').innerHTML = `<i class="fas fa-user-plus"></i> បន្ថែមអ្នកប្រើប្រាស់ថ្មី`;
      document.getElementById('editUsername').value = '';
      document.getElementById('newUsername').value = '';
      document.getElementById('newUsername').disabled = false;
      document.getElementById('passwordField').style.display = 'block';
      document.getElementById('newPassword').value = '';
      document.getElementById('resetPasswordField').style.display = 'none';
      document.getElementById('newFullName').value = '';
      document.getElementById('newRole').value = 'officer';
      document.getElementById('frozenAccount').checked = false;
      document.getElementById('avatarPreview').src = DEFAULT_AVATAR_SRC;
  }
  updatePasswordStrength(document.getElementById('newPassword').value, 'passwordStrengthBar', 'passwordStrengthText');
  updatePasswordStrength(document.getElementById('resetPassword').value, 'resetPasswordStrengthBar', 'resetPasswordStrengthText');
  document.getElementById('userFormCard').style.display = 'block';
}

function hideUserForm() { document.getElementById('userFormCard').style.display = 'none'; }

async function saveUser() {
  if (!hasPermission('canManageUsers')) return;
  const users = getUsers();
  const usernameToEdit = document.getElementById('editUsername').value;
  const newAvatarData = document.getElementById('avatarPreview').src.startsWith('data:image') ? document.getElementById('avatarPreview').src : null;
  const newFullName = document.getElementById('newFullName').value.trim();

  if (usernameToEdit) {
      const userIndex = users.findIndex(u => u.username === usernameToEdit);
      if (userIndex > -1) {
          users[userIndex].fullName = newFullName;
          users[userIndex].role = document.getElementById('newRole').value;
          users[userIndex].isFrozen = document.getElementById('frozenAccount').checked;
          if (newAvatarData) { users[userIndex].avatar = newAvatarData; }
          const newPassword = document.getElementById('resetPassword').value.trim();
          if (newPassword) {
              users[userIndex].passwordHash = await hashPassword(newPassword);
          }
      }
  } else {
      const newUsername = document.getElementById('newUsername').value.trim();
      const newPassword = document.getElementById('newPassword').value.trim();
      if (!newUsername || !newPassword || !newFullName) { showToast("សូមបំពេញគ្រប់ផ្នែក", "error"); return; }
      if (users.some(u => u.username === newUsername)) { showToast("ឈ្មោះអ្នកប្រើនេះមានរួចហើយ", "error"); return; }

      const passwordHash = await hashPassword(newPassword);
      const newUser = {
          username: newUsername,
          passwordHash,
          fullName: newFullName,
          role: document.getElementById('newRole').value,
          isFrozen: document.getElementById('frozenAccount').checked,
          pin: '1234',
          createdAt: new Date().toISOString()
      };
      if (newAvatarData) { newUser.avatar = newAvatarData; }
      users.push(newUser);
  }
  persistData(LS_KEYS.users, users);
  hideUserForm();
  renderUsersTable();
  showToast('រក្សាទុកព័ត៌មានបានជោគជ័យ!', 'success');
}

function deleteUser(username) {
    if (!hasPermission('canManageUsers')) return;
    if (username === currentUser.username) { showToast('មិនអាចលុបគណនីផ្ទាល់ខ្លួនបានទេ', 'error'); return; }

    const loansAssigned = loans.filter(l => l.creditOfficer === username).length;

    if (loansAssigned > 0) {
        const newOfficer = prompt(`${username} មាន ${loansAssigned} កម្ចីដែលបានផ្ដល់ឱ្យ។ សូមបញ្ចូលឈ្មោះអ្នកប្រើប្រាស់របស់មន្ត្រីថ្មីដើម្បីផ្ទេរកម្ចីទាំងនេះទៅ (ត្រូវតែបញ្ចូល)`);
        
        if (newOfficer) {
            const officerExists = getUsers().some(u => u.username === newOfficer && u.username !== username);
            if (officerExists) {
                loans.forEach(loan => {
                    if (loan.creditOfficer === username) {
                        loan.creditOfficer = newOfficer;
                    }
                });
                persistData(LS_KEYS.loans, loans);
                showToast(`កម្ចីត្រូវបានផ្ទេរទៅឱ្យ ${newOfficer}`, 'success');
            } else {
                showToast('រកមិនឃើញមន្ត្រីថ្មី ឬអ្នកបានបញ្ចូលឈ្មោះដដែល។ ការលុបត្រូវបានបោះបង់។', 'error');
                return;
            }
        } else {
            showToast('ការលុបត្រូវបានបោះបង់។ អ្នកត្រូវតែផ្ទេរកម្ចីជាមុនសិន។', 'info');
            return;
        }
    }

    if (confirm(`តើអ្នកប្រាកដទេថាចង់លុបអ្នកប្រើប្រាស់ "${username}"? សកម្មភាពនេះមិនអាចមិនធ្វើវិញបានទេ។`)) {
        let users = getUsers();
        users = users.filter(u => u.username !== username);
        persistData(LS_KEYS.users, users);
        renderUsersTable();
        displayLoans();
        showToast(`អ្នកប្រើប្រាស់ ${username} ត្រូវបានលុប។`, 'success');
    }
}


function renderUsersTable() {
  const users = getUsers();
  const tbody = document.getElementById('usersTableBody');
  tbody.innerHTML = "";
  const fragment = document.createDocumentFragment();
  users.forEach((user, index) => {
      const tr = document.createElement('tr');
      const roleInfo = USER_ROLES[user.role] || USER_ROLES.viewer;
      const statusText = user.isFrozen ? 'បានបង្កក' : 'សកម្ម';
      const isCurrentUser = user.username === currentUser.username;

      const statusCell = `<td class="status-cell"><span class="status-badge ${user.isFrozen ? 'status-unpaid' : 'status-paid'}">${statusText}</span></td>`;
      const actionButtons = `<td class="actions">
          <button class="btn btn-info btn-sm" onclick="showUserForm('${user.username}')"><i class="fas fa-edit"></i> កែប្រែ</button>
          <button class="btn btn-danger btn-sm" onclick="deleteUser('${user.username}')" ${isCurrentUser ? 'disabled' : ''}><i class="fas fa-trash-alt"></i> លុប</button>
      </td>`;

      tr.innerHTML = `<td><img src="${user.avatar || DEFAULT_AVATAR_SRC}" class="avatar"></td><td>${index + 1}</td><td>${user.username}</td><td>${user.fullName}</td><td><span class="role-badge role-${user.role}"><i class="${roleInfo.icon}"></i> ${roleInfo.name}</span></td>${statusCell}${actionButtons}`;
      fragment.appendChild(tr);
  });
  tbody.appendChild(fragment);
}

function updatePasswordStrength(password, barId, textId) {
    const bar = document.getElementById(barId);
    const text = document.getElementById(textId);
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    const width = (score / 5) * 100;
    let color = '#dc3545';
    let strengthText = 'ខ្សោយ';
    if (score >= 3) { color = '#fd7e14'; strengthText = 'មធ្យម'; }
    if (score >= 4) { color = '#28a745'; strengthText = 'ខ្លាំង'; }

    bar.style.width = `${width}%`;
    bar.style.backgroundColor = color;
    text.textContent = password.length > 0 ? `កម្លាំង: ${strengthText}` : '';
}
function openProfileModal() {
  document.getElementById('profileFullName').value = currentUser.fullName;
  document.getElementById('profileNewPassword').value = '';
  document.getElementById('profilePin').value = currentUser.pin || '';
  document.getElementById('profileModal').style.display = 'flex';
}
function closeProfileModal() {
  document.getElementById('profileModal').style.display = 'none';
}
async function saveProfile() {
    const newFullName = document.getElementById('profileFullName').value.trim();
    const newPassword = document.getElementById('profileNewPassword').value.trim();
    const newPin = document.getElementById('profilePin').value.trim();

    if (!newFullName) { showToast('ឈ្មោះពេញមិនអាចទទេបានទេ', 'error'); return; }
    if (newPin && (newPin.length !== 4 || !/^\d{4}$/.test(newPin))) {
        showToast('PIN ត្រូវតែជាលេខ 4 ខ្ទង់', 'error'); return;
    }

    const users = getUsers();
    const userIndex = users.findIndex(u => u.username === currentUser.username);
    if (userIndex > -1) {
        users[userIndex].fullName = newFullName;
        if (newPassword) {
            users[userIndex].passwordHash = await hashPassword(newPassword);
        }
        if (newPin) { users[userIndex].pin = newPin; }

        persistData(LS_KEYS.users, users);
        currentUser.fullName = newFullName;
        currentUser.pin = newPin;
        localStorage.setItem(LS_KEYS.currentUser, JSON.stringify(currentUser));

        updateUserInfoHeader();
        showToast('បានធ្វើបច្ចុប្បន្នភាពប្រវត្តិរូប!', 'success');
        closeProfileModal();
    } else {
        showToast('រកមិនឃើញទិន្នន័យអ្នកប្រើប្រាស់', 'error');
    }
}

// ===================== CUSTOMER (CRM) FUNCTIONS =====================
function clearCustomerForm() {
    document.getElementById('customerForm').reset();
    document.getElementById('customerId').value = '';
    document.getElementById('customerFormTitle').innerHTML = '<i class="fas fa-user-plus"></i> បន្ថែមអតិថិជនថ្មី';
}

function showCustomerForm(customerId = null) {
    if (customerId) {
        const canEdit = currentUser.role === 'admin' || currentUser.role === 'manager';
        if (!canEdit) {
            showToast('Permission Denied.', 'error');
            return;
        }
        loadCustomerIntoForm(customerId);
    } else {
        clearCustomerForm();
    }
    document.getElementById('customerFormCard').style.display = 'block';
    document.getElementById('custName').focus();
}

function hideCustomerForm() {
    document.getElementById('customerFormCard').style.display = 'none';
    clearCustomerForm();
}

function saveCustomer(e) {
    if (e) e.preventDefault();
    const customerId = document.getElementById('customerId').value;

    if (customerId && currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied: You cannot update an existing customer.', 'error');
        return;
    }

    const isNewCustomer = !customerId;

    const customerData = {
        id: customerId || 'CUST-' + Date.now(),
        name: document.getElementById('custName').value.trim(),
        gender: document.getElementById('custGender').value,
        phone: document.getElementById('custPhone').value.trim(),
        village: document.getElementById('custVillage').value.trim(),
        commune: document.getElementById('custCommune').value.trim(),
        district: document.getElementById('custDistrict').value.trim(),
        province: document.getElementById('custProvince').value.trim(),
        residency: document.getElementById('custResidency').value,
        isBlacklisted: document.getElementById('custBlacklisted').checked,
    };

    if (isNewCustomer) {
        customerData.createdAt = new Date().toISOString();
    }


    if (!customerData.name) {
        showToast('សូមបញ្ចូលឈ្មោះអតិថិជន', 'error');
        return;
    }

    if (customerId) {
        const index = customers.findIndex(c => c.id === customerId);
        if (index > -1) {
            customers[index] = { ...customers[index], ...customerData };
        }
    } else {
        const existingCustomer = customers.find(c => c.name.toLowerCase() === customerData.name.toLowerCase());
        if (existingCustomer) {
            showToast('អតិថិជនដែលមានឈ្មោះនេះមានរួចហើយ។', 'error');
            return;
        }
        customers.push(customerData);
    }

    persistData(LS_KEYS.customers, customers);
    showToast('រក្សាទុកព័ត៌មានអតិថិជនបានជោគជ័យ!', 'success');
    hideCustomerForm();
    renderCustomersListTable();
    populateCustomerDropdowns();

    if (isNewCustomer) {
        switchTab('loans');
        document.getElementById('customerSelect').value = customerData.id;
        displaySelectedCustomerInfo();
        showToast('អតិថិជនថ្មីត្រូវបានជ្រើសរើស។ សូមបន្តបំពេញព័ត៌មានកម្ចី។', 'info');
    }
}


function loadCustomerIntoForm(customerId) {
    const customer = customers.find(c => c.id === customerId);
    if (customer) {
        document.getElementById('customerFormCard').style.display = 'block';
        document.getElementById('customerId').value = customer.id;
        document.getElementById('custName').value = customer.name;
        document.getElementById('custGender').value = customer.gender;
        document.getElementById('custPhone').value = customer.phone;
        document.getElementById('custVillage').value = customer.village;
        document.getElementById('custCommune').value = customer.commune;
        document.getElementById('custDistrict').value = customer.district;
        document.getElementById('custProvince').value = customer.province;
        document.getElementById('custResidency').value = customer.residency || 'resident';
        document.getElementById('custBlacklisted').checked = customer.isBlacklisted || false;
        document.getElementById('customerFormTitle').innerHTML = '<i class="fas fa-user-edit"></i> កែប្រែព័ត៌មានអតិថិជន';
    }
}

function deleteCustomer(customerId) {
    if (currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied.', 'error');
        return;
    }
    const hasLoans = loans.some(l => l.customerId === customerId && l.status !== 'completed' && l.status !== 'refinanced');
    if (hasLoans) {
        showToast('មិនអាចលុបអតិថិជននេះបានទេ ព្រោះអតិថិជនមានកម្ចីដែលកំពុងដំណើរការ។', 'error');
        return;
    }
    if (confirm('តើអ្នកពិតជាចង់លុបអតិថិជននេះមែនទេ?')) {
        customers = customers.filter(c => c.id !== customerId);
        persistData(LS_KEYS.customers, customers);
        renderCustomersListTable();
        populateCustomerDropdowns();
    }
}

function renderCustomersListTable() {
    const tbody = document.getElementById('customersListTableBody');
    tbody.innerHTML = '';
    const canEdit = currentUser.role === 'admin' || currentUser.role === 'manager';
    const fragment = document.createDocumentFragment();
    customers.sort((a, b) => a.name.localeCompare(b.name)).forEach((cust, index) => {
        const tr = document.createElement('tr');
        const statusText = cust.isBlacklisted ? 'បញ្ជីខ្មៅ' : 'ធម្មតា';
        const statusClass = cust.isBlacklisted ? 'status-unpaid' : 'status-paid';
        
        const actionButtons = canEdit ? `
            <td class="actions">
                <button class="btn btn-info btn-sm" onclick="showCustomerForm('${cust.id}')"><i class="fas fa-edit"></i> កែប្រែ</button>
                <button class="btn btn-danger btn-sm" onclick="deleteCustomer('${cust.id}')"><i class="fas fa-trash-alt"></i> លុប</button>
            </td>` : '<td>No Actions</td>';
            
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${cust.name}</td>
            <td>${cust.gender}</td>
            <td>${cust.phone}</td>
            <td>${cust.province}</td>
            <td class="status-cell"><span class="status-badge ${statusClass}">${statusText}</span></td>
            ${actionButtons}
        `;
        fragment.appendChild(tr);
    });
    tbody.appendChild(fragment);
}

function populateCustomerDropdowns() {
    const loanSelect = document.getElementById('customerSelect');
    const clientAccountSelect = document.getElementById('clientAccountSelect');
    const savingsSelect = document.getElementById('savingsCustomerSelect');
    const profileSelect = document.getElementById('customerProfileSelect');

    const sortedCustomers = [...customers].sort((a, b) => a.name.localeCompare(b.name));
    
    [loanSelect, clientAccountSelect, savingsSelect, profileSelect].forEach(select => {
        if (select) {
            const selectedValue = select.value;
            select.innerHTML = `<option value="">-- សូមជ្រើសរើស --</option>`;
            sortedCustomers.forEach(cust => {
                let suffix = cust.isBlacklisted ? ' (បញ្ជីខ្មៅ)' : '';
                select.innerHTML += `<option value="${cust.id}">${cust.name}${suffix}</option>`;
            });
            select.value = selectedValue;
        }
    });
}

function populateLoanProductDropdown() {
    const select = document.getElementById('loanProductSelect');
    if (!select) return;
    const firstOption = select.options[0];
    select.innerHTML = '';
    select.appendChild(firstOption);

    loanProducts.sort((a, b) => a.name.localeCompare(b.name)).forEach(product => {
        const option = document.createElement('option');
        option.value = product.id;
        option.textContent = product.name;
        select.appendChild(option);
    });
}

function populateExpenseCategoryDropdown() {
    const select = document.getElementById('expenseCategory');
    if (!select) return;

    select.innerHTML = ''; // Clear existing options

    // Add a default/placeholder option
    const defaultOption = document.createElement('option');
    defaultOption.value = "";
    defaultOption.textContent = "-- សូមជ្រើសរើសប្រភេទ --";
    select.appendChild(defaultOption);

    // Populate from settings
    if (appSettings.expenseCategories && appSettings.expenseCategories.length > 0) {
        appSettings.expenseCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            select.appendChild(option);
        });
    }
}

function displaySelectedCustomerInfo() {
    const customerId = document.getElementById('customerSelect').value;
    const infoDiv = document.getElementById('selectedCustomerInfo');
    const customer = getCustomer(customerId);

    if (customer && customer.id) {
        if (customer.isBlacklisted) {
            showToast('ការព្រមាន៖ អតិថិជននេះស្ថិតនៅក្នុងបញ្ជីខ្មៅ។', 'error');
        }
        infoDiv.innerHTML = `
            <strong><i class="fas fa-venus-mars"></i> ភេទ:</strong> ${customer.gender} | 
            <strong><i class="fas fa-phone"></i> ទូរស័ព្ទ:</strong> ${customer.phone || 'N/A'} | 
            <strong><i class="fas fa-map-marked-alt"></i> អាសយដ្ឋាន:</strong> ${customer.village || ''}, ${customer.commune || ''}, ${customer.province || ''}
        `;
    } else {
        infoDiv.innerHTML = '';
    }
}

// ===================== COMPUTED STATUS & DASHBOARD =====================
function getLoanComputedStatus(loan) {
  if (!loan) return { key: 'unknown', text: 'Unknown' };
  if (loan.isArchived) return { key: 'archived', text: 'បានទុកក្នុងបណ្ណសារ' };
  if (loan.status === 'written_off') return { key: 'written_off', text: 'កម្ចីបំណុលមិនអាចសងបាន' };
  if (loan.status === 'refinanced') return { key: 'refinanced', text: 'បានកែលម្អ' };
  if (loan.status === 'completed') return { key: 'completed', text: 'បានបញ្ចប់' };
  if (loan.status === 'pending') return { key: 'pending', text: 'រង់ចាំការអនុម័ត' };
  if (loan.status === 'rejected') return { key: 'rejected', text: 'បានបដិសេធ' };

  const schedule = buildSchedule(loan);
  if (!schedule || schedule.length === 0) return { key: 'active', text: 'កំពុងដំណើរការ' };

  const allPaid = schedule.every(p => p.status === 'paid');
  if (allPaid) {
      if(loan.status !== 'completed') {
          const loanIndex = loans.findIndex(l => l.loanId === loan.loanId);
          if (loanIndex > -1) {
              loans[loanIndex].status = 'completed';
              persistData(LS_KEYS.loans, loans);
              logChange(loan.loanId, 'Status Auto-Update', { newStatus: 'completed' });
          }
      }
      return { key: 'completed', text: 'បានបញ្ចប់' };
  }

  const isOverdue = schedule.some(p => p.status === 'overdue');
  if (isOverdue) return { key: 'overdue', text: 'មានការយឺត' };

  return { key: 'active', text: 'កំពុងដំណើរការ' };
}

function getDailyRate(loan) {
    const rate = Number(loan.interestRate) / 100;
    switch (loan.interestUnit) {
        case "day":   return rate;
        case "week":  return rate / 7;
        case "month": return rate / (365.25 / 12);
        case "year":  return rate / 365.25;
        default:      return rate / (365.25 / 12);
    }
}

function getLateInterest(loan, dueDate, overduePrincipal, daysLate) {
    if (daysLate <= 0) return 0;
    const dailyRate = getDailyRate(loan);
    // Corrected: Late interest should be on the overdue principal amount.
    return overduePrincipal * dailyRate * daysLate;
}


// ===================== PAYMENT STATUS FUNCTIONS =====================
function openPaymentModal(loanId, installmentIndex) {
    const loan = loans.find(l => l.loanId === loanId);
    if (!loan) return;
    
    const terminalStatus = ['completed', 'refinanced', 'written_off', 'rejected', 'pending'];
    if (terminalStatus.includes(loan.status)) {
        showToast('មិនអាចគ្រប់គ្រងការបង់ប្រាក់សម្រាប់កម្ចីនេះបានទេ។', 'error');
        return;
    }

    currentLoan = loan;
    const installment = buildSchedule(loan, true)[installmentIndex - 1];
    currentPayment = { loanId, installmentIndex };

    document.getElementById('modalLoanId').textContent = loanId;
    document.getElementById('modalInstallment').textContent = `${installmentIndex}/${loan.loanTerm}`;
    document.getElementById('modalDueDate').textContent = formatDateDMY(installment.date);
    document.getElementById('modalAmount').textContent = fmtMoney(installment.total, loan.currency);
    document.getElementById('modalPaidAmount').textContent = fmtMoney(installment.paidAmount, loan.currency);
    document.getElementById('modalRemainingAmount').textContent = fmtMoney(installment.remainingAmount, loan.currency);

    document.getElementById('partialPaymentDate').value = formatDateISO(new Date());
    document.getElementById('partialPaymentAmount').value = installment.remainingAmount > 0 ? installment.remainingAmount.toFixed(2) : '';
    document.getElementById('partialPaymentNote').value = '';

    renderPartialPaymentsTable();

    const canManage = hasPermission('canManagePayments') && (hasPermission('canViewAllLoans') || loan.creditOfficer === currentUser.username);
    document.querySelector('#addPartialPaymentForm button').disabled = !canManage || installment.remainingAmount < 0.01;

    document.getElementById('paymentModal').style.display = "flex";
}

function renderPartialPaymentsTable() {
    const { loanId, installmentIndex } = currentPayment;
    const paymentKey = `${loanId}-${installmentIndex}`;
    const partials = payments[paymentKey] || [];
    const tbody = document.getElementById('partialPaymentsTableBody');
    tbody.innerHTML = '';
    const canDelete = currentUser.role === 'admin' || currentUser.role === 'manager';

    if(partials.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="center" style="color:#999">No payments recorded for this installment.</td></tr>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    partials.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formatDateDMY(p.date)}</td>
            <td class="right">${fmtMoney(p.amount, currentLoan.currency)}</td>
            <td>${p.note || ''}</td>
            <td>${getOfficerFullName(p.by)}</td>
            <td>${canDelete ? `<button class="btn btn-danger btn-sm" onclick="deletePartialPayment('${p.id}')"><i class="fas fa-trash-alt"></i></button>` : ''}</td>
        `;
        fragment.appendChild(tr);
    });
    tbody.appendChild(fragment);
}

function closePaymentModal(){document.getElementById('paymentModal').style.display="none"; currentPayment={loanId:null,installmentIndex:null}}

function deletePartialPayment(paymentId) {
    if (currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied.', 'error');
        return;
    }

    const { loanId, installmentIndex } = currentPayment;
    const paymentKey = `${loanId}-${installmentIndex}`;

    if (!payments[paymentKey]) return;

    if (confirm('Are you sure you want to delete this partial payment? This cannot be undone.')) {
        const originalLength = payments[paymentKey].length;
        payments[paymentKey] = payments[paymentKey].filter(p => p.id !== paymentId);

        if (originalLength > payments[paymentKey].length) {
            persistData(LS_KEYS.payments, payments);
            clearScheduleCache(loanId);
            logChange(loanId, 'Delete Payment', { installment: installmentIndex, paymentId: paymentId });
            openPaymentModal(loanId, installmentIndex);
            if (currentLoan && currentLoan.loanId === loanId) {
              renderSchedule(currentLoan);
              updateSummary(currentLoan);
            }
            displayLoans();
        }
    }
}

// ===================== CORE LOAN FUNCTIONS =====================
function savePartialPayment(e) {
    e.preventDefault();
    const { loanId, installmentIndex } = currentPayment;
    if (!loanId || !installmentIndex) return;

    const loan = loans.find(l => l.loanId === loanId);
    if (!loan) {
        showToast('Error: Could not find the loan data to save payment.', 'error');
        return;
    }

    if (!hasPermission('canManagePayments') || (!hasPermission('canViewAllLoans') && loan.creditOfficer !== currentUser.username)) {
      showToast('Permission Denied.', 'error');
      return;
    }

    const amount = parseFloat(document.getElementById('partialPaymentAmount').value);
    const date = document.getElementById('partialPaymentDate').value;
    const note = document.getElementById('partialPaymentNote').value.trim();

    if(!amount || !date || amount <= 0) {
        showToast('Please enter a valid amount and date.', 'error');
        return;
    }

    const paymentKey = `${loanId}-${installmentIndex}`;
    if(!payments[paymentKey]) {
        payments[paymentKey] = [];
    }

    const newPayment = {
        id: genId(),
        amount,
        date,
        note,
        by: currentUser.username,
        ts: new Date().toISOString()
    };

    payments[paymentKey].push(newPayment);
    persistData(LS_KEYS.payments, payments);
    logChange(loanId, 'Add Payment', { installment: installmentIndex, paymentId: newPayment.id, amount: newPayment.amount, date: newPayment.date });

    checkAndUpdateLoanStatus(loanId);

    clearScheduleCache(loanId);
    openPaymentModal(loanId, installmentIndex);

    if (currentLoan && currentLoan.loanId === loanId) {
      renderSchedule(loan);
      updateSummary(loan);
    }
    displayLoans();
}

function checkAndUpdateLoanStatus(loanId) {
  const loanIndex = loans.findIndex(l => l.loanId === loanId);
  if (loanIndex === -1) return;

  const loan = loans[loanIndex];
  if (loan.status === 'completed' || loan.status === 'refinanced' || loan.isArchived) {
      return;
  }

  const schedule = buildSchedule(loan);
  if (!schedule || schedule.length === 0) return;

  const allPaid = schedule.every(p => p.status === 'paid');

  if (allPaid) {
      loans[loanIndex].status = 'completed';
      logChange(loanId, 'Status Update', { newStatus: 'completed', reason: 'All installments paid' });
      persistData(LS_KEYS.loans, loans);
      showToast(`Loan ${loanId} is now complete.`, 'info');
  }
}

function clearScheduleCache(loanId) {
  if(loanId) { 
      const loan = loans.find(l => l.loanId === loanId);
      if (loan) {
        const cacheKey = `${loan.loanId}-${JSON.stringify(payments[loan.loanId] || '')}`;
        delete scheduleCache[cacheKey];
      }
      delete scheduleCache[loanId];
  }
  else { 
      scheduleCache = {}; 
  }
}

function buildSchedule(loan, forceRecalculate = false) {
  if (!loan || !loan.loanAmount || loan.status === 'pending' || loan.status === 'rejected') return [];
  
  const cacheKey = `${loan.loanId}-${JSON.stringify(loan.loanId ? (payments[loan.loanId] || '') : '')}`;
  if (scheduleCache[cacheKey] && !forceRecalculate) {
      return scheduleCache[cacheKey];
  }

  let schedule;
  if (loan.calculationType === 'dynamic') {
      schedule = buildDynamicSchedule(loan);
  } else {
      schedule = buildFixedSchedule(loan);
  }

  scheduleCache[cacheKey] = schedule;
  return schedule;
}

function buildFixedSchedule(loan) {
  const schedule = [];
  let balance = Number(loan.loanAmount);
  const term = Number(loan.loanTerm);
  const rate = Number(loan.interestRate) / 100;
  let pmtDate = parseDate(loan.loanDate);
  const originalDay = pmtDate.getDate();

  let monthlyRate;
  switch (loan.interestUnit) {
      case 'day': monthlyRate = rate * (365.25 / 12); break;
      case 'week': monthlyRate = rate * (52.1775 / 12); break;
      case 'year': monthlyRate = rate / 12; break;
      default: monthlyRate = rate;
  }

  let annuityPayment = 0;
  if (loan.paymentMethod === 'annuity' && monthlyRate > 0) {
      annuityPayment = balance * (monthlyRate * Math.pow(1 + monthlyRate, term)) / (Math.pow(1 + monthlyRate, term) - 1);
  }

  for (let i = 1; i <= term; i++) {
      let isAdjusted = false;
      switch (loan.paymentDateType) {
          case 'monthly': pmtDate = addMonthsClamped(loan.loanDate, i, originalDay); break;
          case 'fixed-day':
              let baseDate = addMonthsClamped(parseDate(loan.loanDate), i - 1);
              baseDate.setDate(loan.fixedDayOfMonth || 15);
              if (i === 1 && baseDate < parseDate(loan.loanDate)) {
                  baseDate = addMonthsClamped(baseDate, 1);
              }
              pmtDate = baseDate;
              break;
          case 'every-x-days': pmtDate = addDays(loan.loanDate, i * (loan.everyXDays || 14)); break;
      }

      while(holidays.some(h => h.date === formatDateISO(pmtDate))) {
          pmtDate = addDays(pmtDate, 1);
          isAdjusted = true;
      }

      const interest = balance * monthlyRate;
      let principal = (loan.paymentMethod === 'annuity' && annuityPayment > 0) ? (annuityPayment - interest) : (Number(loan.loanAmount) / term);

      if (i === term || (balance - principal) < 1) { principal = balance; }

      const serviceFee = (Number(loan.loanAmount) * (Number(loan.serviceRate) || 0) / 100);
      const adminFee = Number(loan.adminFee) || 0;
      const insuranceFee = Number(loan.insuranceFee) || 0;

      const paymentKey = `${loan.loanId}-${i}`;
      const partials = payments[paymentKey] || [];
      const paidAmount = partials.reduce((sum, p) => sum + p.amount, 0);

      const today = new Date(); today.setHours(0, 0, 0, 0);
      const dueDate = new Date(pmtDate); dueDate.setHours(0,0,0,0);
      const daysLate = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

      let lateInterest = 0;
      let penalty = 0;

      const totalDueBeforeLate = principal + interest + serviceFee + adminFee + insuranceFee;
      const remainingAmountBeforeLate = totalDueBeforeLate - paidAmount;

      let status = 'unpaid';
      if(paidAmount > 0) {
          status = remainingAmountBeforeLate <= 0.01 ? 'paid' : 'partial';
      }

      if (status !== 'paid' && dueDate < today) {
          status = 'overdue';
          // *** BUG FIX: Calculate late interest on overdue PRINCIPAL only ***
          lateInterest = getLateInterest(loan, dueDate, principal, daysLate);
          
          const penaltyAlreadyPaid = partials.some(p => p.note && p.note.toLowerCase().includes('penalty'));
          if(!penaltyAlreadyPaid && loan.penaltyFee > 0) {
              penalty = (loan.penaltyType === 'percent')
                  ? (principal) * (loan.penaltyFee / 100)
                  : loan.penaltyFee;
          }
      }

      const total = totalDueBeforeLate + lateInterest + penalty;
      const remainingAmount = total - paidAmount;
      balance -= principal;

      schedule.push({ index: i, date: pmtDate.toISOString().split('T')[0], principal, interest, lateInterest, penalty, serviceFee, adminFee, insuranceFee, total, balance: balance < 0.005 ? 0 : balance, status, isAdjusted, paidAmount, remainingAmount, daysLate: daysLate > 0 ? daysLate : 0 });
  }
  return schedule;
}

function buildDynamicSchedule(loan) {
  const schedule = [];
  let runningPrincipal = Number(loan.loanAmount);
  const term = Number(loan.loanTerm);
  const rate = Number(loan.interestRate) / 100;
  let pmtDate = parseDate(loan.loanDate);
  const originalDay = pmtDate.getDate();

  let monthlyRate;
  switch (loan.interestUnit) {
      case 'day': monthlyRate = rate * (365.25 / 12); break;
      case 'week': monthlyRate = rate * (52.1775 / 12); break;
      case 'year': monthlyRate = rate / 12; break;
      default: monthlyRate = rate;
  }

  for (let i = 1; i <= term; i++) {
      if (i > 1) {
          const prevInstallment = schedule[i-2];
          runningPrincipal = prevInstallment.balance;
      }

      let isAdjusted = false;
       switch (loan.paymentDateType) {
          case 'monthly': pmtDate = addMonthsClamped(loan.loanDate, i, originalDay); break;
          case 'fixed-day':
              let baseDate = addMonthsClamped(parseDate(loan.loanDate), i - 1);
              baseDate.setDate(loan.fixedDayOfMonth || 15);
              if (i === 1 && baseDate < parseDate(loan.loanDate)) {
                  baseDate = addMonthsClamped(baseDate, 1);
              }
              pmtDate = baseDate;
              break;
          case 'every-x-days': pmtDate = addDays(loan.loanDate, i * (loan.everyXDays || 14)); break;
      }
      while(holidays.some(h => h.date === formatDateISO(pmtDate))) {
          pmtDate = addDays(pmtDate, 1);
          isAdjusted = true;
      }

      const interest = runningPrincipal * monthlyRate;
      let principal = (Number(loan.loanAmount) / term);
      if (runningPrincipal < principal) {
          principal = runningPrincipal;
      }

      const serviceFee = (Number(loan.loanAmount) * (Number(loan.serviceRate) || 0) / 100);
      const adminFee = Number(loan.adminFee) || 0;
      const insuranceFee = Number(loan.insuranceFee) || 0;
      const totalFixedFees = serviceFee + adminFee + insuranceFee;

      const paymentKey = `${loan.loanId}-${i}`;
      const partials = payments[paymentKey] || [];
      const paidAmount = partials.reduce((sum, p) => sum + p.amount, 0);

      const today = new Date(); today.setHours(0, 0, 0, 0);
      const dueDate = new Date(pmtDate); dueDate.setHours(0,0,0,0);
      const daysLate = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

      let lateInterest = 0, penalty = 0;
      const totalDueBeforeLate = principal + interest + totalFixedFees;
      const remainingAmountBeforeLate = totalDueBeforeLate - paidAmount;
      let status = 'unpaid';
      if(paidAmount > 0) {
        status = remainingAmountBeforeLate <= 0.01 ? 'paid' : 'partial';
      }
      if (status !== 'paid' && dueDate < today) {
          status = 'overdue';
          // *** BUG FIX: Calculate late interest on overdue PRINCIPAL only ***
          lateInterest = getLateInterest(loan, dueDate, principal, daysLate);
          if (loan.penaltyFee > 0) { penalty = (loan.penaltyType === 'percent') ? (principal) * (loan.penaltyFee / 100) : loan.penaltyFee; }
      }
      const total = totalDueBeforeLate + lateInterest + penalty;
      const remainingAmount = total - paidAmount;

      const paidTowardsPrincipal = Math.max(0, paidAmount - (interest + totalFixedFees + lateInterest + penalty));
      const balance = runningPrincipal - paidTowardsPrincipal;

      schedule.push({ index: i, date: pmtDate.toISOString().split('T')[0], principal, interest, lateInterest, penalty, serviceFee, adminFee, insuranceFee, total, balance: balance < 0.005 ? 0 : balance, status, isAdjusted, paidAmount, remainingAmount, daysLate: daysLate > 0 ? daysLate : 0 });
  }
  return schedule;
}


function createLoanDataFromForm() {
    return {
        loanDate: document.getElementById('loanDate').value, currency: document.getElementById('currency').value, loanAmount: Number(document.getElementById('loanAmount').value),
        interestRate: Number(document.getElementById('interestRate').value), serviceRate: Number(document.getElementById('serviceRate').value), adminFee: Number(document.getElementById('adminFee').value),
        insuranceFee: Number(document.getElementById('insuranceFee').value), loanTerm: Number(document.getElementById('loanTerm').value), interestUnit: document.getElementById('interestUnit').value,
        paymentMethod: document.getElementById('paymentMethod').value, paymentDateType: document.getElementById('paymentDateType').value, creditOfficer: document.getElementById('creditOfficer').value,
        calculationType: document.getElementById('calculationType').value,
        fixedDayOfMonth: Number(document.getElementById('fixedDayOfMonth').value) || 15, everyXDays: Number(document.getElementById('everyXDays').value) || 14,
        penaltyFee: Number(document.getElementById('penaltyFee').value) || 0, penaltyType: document.getElementById('penaltyType').value,
        latitude: document.getElementById('latitude').value.trim(),
        longitude: document.getElementById('longitude').value.trim(),
    };
}

function applyLoanProductTemplate(productId) {
    if (!productId) {
        document.getElementById('interestRate').value = '';
        document.getElementById('loanTerm').value = '';
        document.getElementById('paymentMethod').value = 'annuity';
        return;
    }
    const product = loanProducts.find(p => p.id === productId);
    if (product) {
        document.getElementById('interestRate').value = product.interestRate;
        document.getElementById('loanTerm').value = product.loanTerm;
        document.getElementById('paymentMethod').value = product.paymentMethod;
        showToast(`Applied template: ${product.name}`, 'info');
    }
}


async function saveLoan() {
    const idFromForm = document.getElementById('loanId').value.trim();
    if (idFromForm && !hasPermission('canEditLoan')) {
        showToast('Permission Denied: You cannot update an existing loan.', 'error');
        return;
    }

    if (!validate()) return;

    const customerId = document.getElementById('customerSelect').value;
    if (!customerId) {
        showToast('សូមជ្រើសរើសអតិថិជនជាមុនសិន', 'error');
        return;
    }

    const isRefinancing = document.getElementById('refinanceSection').style.display === 'block' && document.getElementById('refinanceLoanId').value;
    const formData = createLoanDataFromForm();

    let newLoanData;
    let isNewLoan = false;
    let action = 'Update Loan';
    
    const canApprove = hasPermission('canApproveLoan');
    const initialStatus = canApprove ? 'active' : 'pending';

    if (isRefinancing) {
        const newId = await generateNewLoanId();
        newLoanData = {
            ...formData,
            customerId: customerId,
            loanId: newId,
            processedBy: currentUser.username,
            processedAt: new Date().toISOString(),
            status: initialStatus,
            isArchived: false
        };
        action = 'Refinance Loan';

        const originalLoanId = document.getElementById('refinanceLoanId').value;
        const originalLoanIndex = loans.findIndex(l => l.loanId === originalLoanId);
        if (originalLoanIndex !== -1) {
            loans[originalLoanIndex].status = 'refinanced';
            loans[originalLoanIndex].refinancedTo = newId;
        } else {
            showToast(`Error: Could not find original loan ${originalLoanId}`, 'error'); return;
        }
        newLoanData.refinancedFrom = originalLoanId;
        loans.push(newLoanData);

    } else if (idFromForm && loans.some(l => l.loanId === idFromForm)) {
        if (!confirm('តើអ្នកប្រាកដទេថាចង់រក្សាទុកការផ្លាស់ប្តូរសម្រាប់កម្ចីនេះ?')) {
            return;
        }
        const index = loans.findIndex(l => l.loanId === idFromForm);
        if (index > -1) {
            const existingStatus = loans[index].status;
            newLoanData = Object.assign(loans[index], formData);
            loans[index] = newLoanData;
            loans[index].status = existingStatus; 
        }
    } else {
        const newId = await generateNewLoanId();
        newLoanData = {
            ...formData,
            customerId: customerId,
            loanId: newId,
            processedBy: currentUser.username,
            processedAt: new Date().toISOString(),
            status: initialStatus,
            isArchived: false,
        };
        loans.push(newLoanData);
        isNewLoan = true;
        action = 'Create Loan';
    }

    logChange(newLoanData.loanId, action, { isNew: isNewLoan, data: newLoanData });
    persistData(LS_KEYS.loans, loans);
    clearScheduleCache(newLoanData.loanId);

    const message = isNewLoan && !canApprove 
        ? 'សំណើកម្ចីត្រូវបានដាក់ស្នើដើម្បីរង់ចាំការអនុម័ត!' 
        : 'រក្សាទុកបានជោគជ័យ!';
    showToast(message, 'success');
    
    if (isNewLoan && initialStatus === 'pending') {
        createApprovalNotification(newLoanData);
    }
    
    clearForm();
    displayLoans();

    if (isNewLoan || isRefinancing) {
      loadLoan(newLoanData.loanId);
    } else {
       renderSchedule(newLoanData);
       updateSummary(newLoanData);
    }
}

function validate() {
  const fields = [
      { id: 'customerSelect', name: "សូមជ្រើសរើសអតិថិជន", test: (val) => val !== '' },
      { id: 'loanDate', name: "សូមជ្រើសរើសកាលបរិច្ឆេទកម្ចី", test: (val) => !!val },
      { id: 'creditOfficer', name: "មន្ត្រីឥណទាន", test: (val) => val !== '' },
      { id: 'loanAmount', name: "ប្រាក់កម្ចី (>0)", test: (val) => Number(val) > 0 },
      { id: 'loanTerm', name: "រយៈពេលកម្ចី (>0)", test: (val) => Number(val) > 0 },
      { id: 'interestRate', name: "អត្រាការប្រាក់ (>=0)", test: (val) => Number(val) >= 0 }
  ];
  
  const errors = fields.filter(f => !f.test(document.getElementById(f.id).value)).map(f => f.name);
  
  const loanDateValue = document.getElementById('loanDate').value;
  if(loanDateValue){
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const loanDate = parseDate(loanDateValue); loanDate.setHours(0,0,0,0);
      if (loanDate > today) {
          errors.push("កាលបរិច្ឆេទកម្ចីមិនអាចជាកាលបរិច្ឆេទនាពេលអនាគតបានទេ");
      }
  }

  if (document.getElementById('paymentDateType').value === 'fixed-day' && (Number(document.getElementById('fixedDayOfMonth').value) < 1 || Number(document.getElementById('fixedDayOfMonth').value) > 28)) {
      errors.push("ថ្ងៃកំណត់ (1-28)");
  }
  if (document.getElementById('paymentDateType').value === 'every-x-days' && Number(document.getElementById('everyXDays').value) < 1) {
      errors.push("រាល់ X ថ្ងៃ (>=1)");
  }

  if (errors.length) {
      showToast("សូមពិនិត្យមើលកំហុស:\n - " + errors.join("\n - "), 'error');
      return false;
  }
  return true;
}

async function generateNewLoanId() {
  const counters = loadData(LS_KEYS.loanIdCounter, true);
  const year = new Date().getFullYear();
  if (!counters[year]) {
      counters[year] = 0;
  }
  counters[year]++;
  const newId = `L-${year}-${String(counters[year]).padStart(4, '0')}`;
  persistData(LS_KEYS.loanIdCounter, counters);
  return newId;
}

function clearForm(){
  document.getElementById('loanForm').reset();
  document.getElementById('loanId').value = "";
  document.getElementById('fixedDayInput').style.display = 'none';
  document.getElementById('everyXDaysInput').style.display = 'none';
  
  document.getElementById('customerSelect').value = "";
  document.getElementById('selectedCustomerInfo').innerHTML = "";
  document.getElementById('customerSelect').disabled = false;

  document.getElementById('refinanceLoanId').value = '';
  document.getElementById('refinanceDate').value = '';
  document.getElementById('refinanceReason').value = 'extend';
  document.getElementById('refinanceNotes').value = '';
  document.getElementById('refinanceSection').style.display = 'none';

  document.getElementById('refinanceBtn').style.display = 'none';
  document.getElementById('payoffBtn').style.display = 'none';
  document.getElementById('historyBtn').style.display = 'none';
  document.getElementById('writeOffBtn').style.display = 'none';
  document.getElementById('messageBtn').style.display = 'none';
  
  document.getElementById('approvalActions').style.display = 'none';

  currentLoan = null;
  document.getElementById("loanDate").value = formatDateISO(new Date);
  
  populateOfficerDropdown('creditOfficer', false, currentUser.username);

  renderAttachments(null);
  document.getElementById('collateralCount').textContent = 0;
  document.getElementById('guarantorCount').textContent = 0;
  toggleFormLock(false); 

  document.querySelectorAll('#loansTableBody tr').forEach(row => row.classList.remove('selected-row'));
}

function clearScheduleAndSummary(){document.getElementById('scheduleTableBody').innerHTML=`<tr><td colspan="14" class="center" style="color:#999">មិនមានតារាងបង់ប្រាក់</td></tr>`;document.getElementById('totalPrincipal').textContent="";document.getElementById('totalInterest').textContent="";document.getElementById('totalLateInterestSummary').textContent="";document.getElementById('totalServiceFeeSummary').textContent="";document.getElementById('totalAdminFeeSummary').textContent="";document.getElementById('totalInsuranceFeeSummary').textContent="";document.getElementById('totalPrincipalInterest').textContent="";document.getElementById("paidCount").textContent="0";document.getElementById("lateCount").textContent="0";document.getElementById("unpaidCount").textContent="0"}

function createLoanTableRow(loan, index) {
  const tr = document.createElement("tr");
  tr.className = 'clickable-row';
  if (currentLoan && currentLoan.loanId === loan.loanId) {
      tr.classList.add('selected-row');
  }
  tr.setAttribute('onclick', `loadLoan('${loan.loanId}')`);
  
  const customer = getCustomer(loan.customerId);
  const statusInfo = getLoanComputedStatus(loan);
  let statusText = statusInfo.text;
  if (loan.refinancedTo) { statusText = `បានកែលម្អ (ទៅ ${loan.refinancedTo})`; }
  else if (loan.refinancedFrom) { statusText += ` (ពី ${loan.refinancedFrom})`; }

  const avatarIcon = customer.gender === 'ស្រី' ? 'fas fa-female' : 'fas fa-male';
  const canArchive = hasPermission('canArchiveLoan');
  const archiveButton = loan.isArchived
      ? `<button class="btn btn-success btn-sm" onclick="toggleArchiveLoan(event, '${loan.loanId}')"><i class="fas fa-undo"></i> Restore</button>`
      : `<button class="btn btn-danger btn-sm" onclick="toggleArchiveLoan(event, '${loan.loanId}')"><i class="fas fa-archive"></i> Archive</button>`;

  tr.innerHTML = `
      <td><input type="checkbox" class="loan-checkbox" data-loan-id="${loan.loanId}" onclick="event.stopPropagation();"></td>
      <td>${index}</td>
      <td>${loan.loanId}</td>
      <td class="customer-name-cell"><i class="${avatarIcon}" style="color:var(--primary-blue);"></i> ${customer.name}</td>
      <td>${customer.gender}</td>
      <td>${getOfficerFullName(loan.creditOfficer)}</td>
      <td>${customer.village || ""}</td>
      <td>${customer.commune || ""}</td>
      <td>${customer.district || ""}</td>
      <td>${customer.province || ""}</td>
      <td>${customer.phone || ""}</td>
      <td class="right"><div>${fmtMoney(loan.loanAmount, loan.currency)}</div><div class="secondary-amount">${fmtMoney(convertCurrency(loan.loanAmount, loan.currency, "USD" === loan.currency ? "KHR" : "USD"), "USD" === loan.currency ? "KHR" : "USD")}</div></td>
      <td class="right">${Number(loan.interestRate).toFixed(2)}</td>
      <td class="right">${fmtMoney(loan.adminFee || 0, loan.currency)}</td>
      <td class="right">${fmtMoney(loan.insuranceFee || 0, loan.currency)}</td>
      <td class="right">${loan.loanTerm}</td>
      <td class="status-cell"><span class="status-badge status-${statusInfo.key}">${statusText}</span></td>
      <td class="actions" onclick="event.stopPropagation();">
          <button class="btn btn-info btn-sm" onclick="loadLoan('${loan.loanId}')"><i class="fas fa-eye"></i> View</button>
          ${canArchive ? archiveButton : ""}
      </td>`;
  return tr;
}

function displayLoans() {
  let loansToDisplay = [...loans];
  if (!hasPermission('canViewAllLoans')) {
    loansToDisplay = loansToDisplay.filter(l => l.creditOfficer === currentUser.username);
  }
  const statusFilter = document.getElementById('filterStatus').value;
  if (statusFilter === 'all') {
      loansToDisplay = loansToDisplay.filter(l => !l.isArchived);
  } else if (statusFilter === 'archived') {
      loansToDisplay = loansToDisplay.filter(l => l.isArchived);
  } else {
      loansToDisplay = loansToDisplay.filter(l => !l.isArchived && getLoanComputedStatus(l).key === statusFilter);
  }
  const currencyFilter = document.getElementById('filterCurrency').value;
  if (currencyFilter !== 'all') {
      loansToDisplay = loansToDisplay.filter(l => l.currency === currencyFilter);
  }
  const searchTerm = document.getElementById('mainSearchInput').value.toLowerCase().trim();
  if (searchTerm) {
    loansToDisplay = loansToDisplay.filter(l => {
        const customer = getCustomer(l.customerId);
        return l.loanId.toLowerCase().includes(searchTerm) || 
               customer.name.toLowerCase().includes(searchTerm) || 
               (customer.phone || '').includes(searchTerm) || 
               getOfficerFullName(l.creditOfficer).toLowerCase().includes(searchTerm) 
    });
  }

  renderPaginationControls(loansToDisplay.length);
  const paginatedLoans = loansToDisplay.slice((currentPage - 1) * ROWS_PER_PAGE, currentPage * ROWS_PER_PAGE);
  const loansTableBody = document.getElementById('loansTableBody');
  loansTableBody.innerHTML = "";

  if (paginatedLoans.length === 0) {
      loansTableBody.innerHTML = `<tr><td colspan="18" class="center" style="color:#999">មិនមានទិន្នន័យ</td></tr>`;
  } else {
    const fragment = document.createDocumentFragment();
    paginatedLoans.forEach((l, i) => {
        const index = (currentPage - 1) * ROWS_PER_PAGE + i + 1;
        fragment.appendChild(createLoanTableRow(l, index));
    });
    loansTableBody.appendChild(fragment);
  }
  updateTableSummary(loansToDisplay);
}

function updateTableSummary(filteredLoans) {
  const summaryLabel = document.getElementById('summaryLabel');
  const totalAmountsCell = document.getElementById('totalLoanAmounts');

  if (filteredLoans.length === 0) {
      summaryLabel.innerHTML = `<i class="fas fa-calculator"></i> សរុប / Total`;
      totalAmountsCell.innerHTML = '';
      return;
  }

  const exchangeRate = getExchangeRate();
  const totals = filteredLoans.reduce((acc, loan) => {
      const amount = Number(loan.loanAmount) || 0;
      if (loan.currency === 'USD') {
          acc.loanAmountUSD += amount;
          acc.loanAmountKHR += Math.round(amount * exchangeRate);
      } else {
          acc.loanAmountKHR += amount;
          acc.loanAmountUSD += parseFloat((amount / exchangeRate).toFixed(2));
      }
      return acc;
  }, { loanAmountUSD: 0, loanAmountKHR: 0 });

  summaryLabel.innerHTML = `<i class="fas fa-calculator"></i> សរុប (${filteredLoans.length} កម្ចី) / Total (${filteredLoans.length} Loans)`;

  totalAmountsCell.innerHTML = `
      <div>${fmtMoney(totals.loanAmountUSD, "USD")}</div>
      <div class="secondary-amount">${fmtMoney(totals.loanAmountKHR, "KHR")}</div>
  `;
}

function loadLoan(loanIdToLoad){
  const loan = loans.find(l=>l.loanId === loanIdToLoad);
  if(loan){
      clearForm();
      document.querySelectorAll('#loansTableBody tr').forEach(row => row.classList.remove('selected-row'));
      const rowToSelect = Array.from(document.querySelectorAll('#loansTableBody tr')).find(row => row.querySelector('td:nth-child(3)')?.textContent === loanIdToLoad);
      if(rowToSelect) {
        rowToSelect.classList.add('selected-row');
        document.getElementById('loanForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      document.getElementById('customerSelect').value = loan.customerId;
      displaySelectedCustomerInfo();
      
      const form = document.getElementById('loanForm');
      form.loanId.value=loan.loanId;
      form.loanDate.value=loan.loanDate; form.currency.value=loan.currency;
      form.loanAmount.value=Number(loan.loanAmount).toFixed(2); form.interestRate.value=Number(loan.interestRate).toFixed(2);
      form.serviceRate.value=Number(loan.serviceRate).toFixed(2); form.adminFee.value=Number(loan.adminFee||0).toFixed(2);
      form.insuranceFee.value=Number(loan.insuranceFee||0).toFixed(2); form.loanTerm.value=loan.loanTerm;
      form.interestUnit.value=loan.interestUnit||"month"; form.paymentMethod.value=loan.paymentMethod;
      form.calculationType.value=loan.calculationType||"fixed";
      form.paymentDateType.value=loan.paymentDateType; 
      populateOfficerDropdown('creditOfficer', false, loan.creditOfficer);
      form.penaltyFee.value = loan.penaltyFee || 0; form.penaltyType.value = loan.penaltyType || 'fixed';
      form.latitude.value = loan.latitude || "";
      form.longitude.value = loan.longitude || "";

      form.fixedDayOfMonth.value=loan.fixedDayOfMonth||15; form.everyXDays.value=loan.everyXDays||14;
      document.getElementById('fixedDayInput').style.display="fixed-day"===loan.paymentDateType?"block":"none";
      document.getElementById('everyXDaysInput').style.display="every-x-days"===loan.paymentDateType?"block":"none";

      const statusInfo = getLoanComputedStatus(loan);
      const isActionable = ['active', 'overdue'].includes(statusInfo.key);
      document.getElementById('refinanceBtn').style.display = hasPermission('canRefinanceLoan') && isActionable ? 'inline-block' : 'none';
      document.getElementById('payoffBtn').style.display = isActionable ? 'inline-block' : 'none';
      document.getElementById('writeOffBtn').style.display = hasPermission('canWriteOff') && isActionable ? 'inline-block' : 'none';
      document.getElementById('historyBtn').style.display = 'inline-block';
      document.getElementById('messageBtn').style.display = 'inline-block';
      
      const saveBtn = document.getElementById('saveLoanBtn');
      saveBtn.innerHTML = '<i class="fas fa-save"></i> រក្សាទុក';
      saveBtn.style.display = hasPermission('canEditLoan') ? 'inline-block' : 'none';


      document.getElementById('approvalActions').style.display = (loan.status === 'pending' && hasPermission('canApproveLoan')) ? 'block' : 'none';
      
      currentLoan=loan;
      renderSchedule(loan, true);
      updateSummary(loan);
      renderAttachments(loanIdToLoad);
      document.getElementById('collateralCount').textContent = collaterals.filter(c => c.loanId === loanIdToLoad).length;
      document.getElementById('guarantorCount').textContent = guarantors.filter(g => g.loanId === loanIdToLoad).length;

      const isOwner = loan.creditOfficer === currentUser.username;
      const canEditThisLoan = hasPermission('canEditLoan') && (hasPermission('canViewAllLoans') || isOwner) && !['completed', 'written_off', 'refinanced', 'rejected'].includes(loan.status);
      toggleFormLock(!canEditThisLoan);
      
      document.getElementById('customerSelect').disabled = true;
      document.getElementById('creditOfficer').disabled = !hasPermission('canViewAllLoans');
  }
}

function approveLoan() {
    if (!currentLoan || !hasPermission('canApproveLoan') || currentLoan.status !== 'pending') return;

    const loanIndex = loans.findIndex(l => l.loanId === currentLoan.loanId);
    if (loanIndex > -1) {
        loans[loanIndex].status = 'active';
        loans[loanIndex].approvedBy = currentUser.username;
        loans[loanIndex].approvedAt = new Date().toISOString();

        persistData(LS_KEYS.loans, loans);
        logChange(currentLoan.loanId, "Loan Approved");
        showToast(`Loan ${currentLoan.loanId} has been approved.`, 'success');
        
        displayLoans();
        loadLoan(currentLoan.loanId);
    }
}

function rejectLoan() {
    if (!currentLoan || !hasPermission('canApproveLoan') || currentLoan.status !== 'pending') return;

    if (confirm(`តើអ្នកប្រាកដទេថាចង់បដិសេធកម្ចី ${currentLoan.loanId}?`)) {
        const loanIndex = loans.findIndex(l => l.loanId === currentLoan.loanId);
        if (loanIndex > -1) {
            loans[loanIndex].status = 'rejected';
            
            persistData(LS_KEYS.loans, loans);
            logChange(currentLoan.loanId, "Loan Rejected");
            showToast(`Loan ${currentLoan.loanId} has been rejected.`, 'info');

            displayLoans();
            loadLoan(currentLoan.loanId);
        }
    }
}

function toggleArchiveLoan(event, loanIdToToggle) {
    event.stopPropagation();
    if (!hasPermission('canArchiveLoan')) { showToast('Permission Denied.', 'error'); return; }
    const loanIndex = loans.findIndex(l => l.loanId === loanIdToToggle);
    if (loanIndex > -1) {
        const loan = loans[loanIndex];
        const action = loan.isArchived ? 'Restore' : 'Archive';
        if (confirm(`Are you sure you want to ${action} loan ${loan.loanId}?`)) {
            loan.isArchived = !loan.isArchived;
            logChange(loan.loanId, action + ' Loan');
            persistData(LS_KEYS.loans, loans);
            if (currentLoan && currentLoan.loanId === loanIdToToggle) {
                loadLoan(loanIdToToggle);
            }
            displayLoans();
            showToast(`Loan ${action}d successfully.`, 'success');
        }
    }
}

function renderSchedule(t, forceRecalculate = false) {
  const e = buildSchedule(t, forceRecalculate);
  const s = document.getElementById("scheduleTableBody");
  s.innerHTML = "";
  if (!e || e.length === 0) {
      s.innerHTML = `<tr><td colspan="14" class="center" style="color:#999">មិនមានតារាងបង់ប្រាក់</td></tr>`;
      return;
  }
  const fragment = document.createDocumentFragment();
  e.forEach(i => {
      const l = document.createElement("tr");
      let n = "មិនទាន់បង់";
      switch (i.status) {
          case "paid": n = "បានបង់"; break;
          case "partial": n = "បង់បានមួយផ្នែក"; break;
          case "overdue": n = "យឺតយ៉ាវ"; break;
      }
      l.innerHTML = `<td>${i.index}</td>
          <td>${formatDateDMY(i.date)} ${i.isAdjusted ? '<i class="fas fa-calendar-day date-adjusted-icon" title="Pushed from holiday"></i>' : ""}</td>
          <td class="right">${fmtMoney(i.principal, t.currency)}</td>
          <td class="right">${fmtMoney(i.interest, t.currency)}</td>
          <td class="right">${fmtMoney(i.lateInterest, t.currency)}</td>
          <td class="right">${fmtMoney(i.penalty, t.currency)}</td>
          <td class="right">${fmtMoney(i.serviceFee, t.currency)}</td>
          <td class="right">${fmtMoney(i.adminFee, t.currency)}</td>
          <td class="right">${fmtMoney(i.insuranceFee, t.currency)}</td>
          <td class="right">${fmtMoney(i.total, t.currency)}</td>
          <td class="right">${fmtMoney(i.paidAmount, t.currency)}</td>
          <td class="right" style="font-weight:bold; color: ${i.remainingAmount > 0.01 ? 'var(--danger)' : 'var(--success)'}">${fmtMoney(i.remainingAmount, t.currency)}</td>
          <td class="status-cell"><span class="status-badge status-${i.status}">${n}</span></td>
          <td class="center actions">
              <button class="btn btn-sm btn-success" onclick="openPaymentModal('${t.loanId}', ${i.index})"><i class="fas fa-edit"></i> Manage</button>
              ${i.paidAmount > 0 ? `<button class="btn btn-info btn-sm" onclick="openReceiptForInstallment(${i.index})"><i class="fas fa-receipt"></i> Receipt</button>` : ""}
          </td>`;
      fragment.appendChild(l);
  });
  s.appendChild(fragment);

  const a = e.reduce((t, e) => ({
      principal: t.principal + e.principal, interest: t.interest + e.interest, lateInterest: t.lateInterest + e.lateInterest, penalty: t.penalty + e.penalty,
      serviceFee: t.serviceFee + e.serviceFee, adminFee: t.adminFee + e.adminFee, insuranceFee: t.insuranceFee + e.insuranceFee,
      total: t.total + e.total, paidAmount: t.paidAmount + e.paidAmount, remainingAmount: t.remainingAmount + e.remainingAmount
  }), { principal: 0, interest: 0, lateInterest: 0, penalty: 0, serviceFee: 0, adminFee: 0, insuranceFee: 0, total: 0, paidAmount: 0, remainingAmount: 0 });
  const o = document.createElement("tr");
  o.className = "summary-row", o.innerHTML = `<td colspan="2"><i class="fas fa-calculator"></i> សរុប / Total</td>
      <td class="right">${fmtMoney(a.principal, t.currency)}</td>
      <td class="right">${fmtMoney(a.interest, t.currency)}</td>
      <td class="right">${fmtMoney(a.lateInterest, t.currency)}</td>
      <td class="right">${fmtMoney(a.penalty, t.currency)}</td>
      <td class="right">${fmtMoney(a.serviceFee, t.currency)}</td>
      <td class="right">${fmtMoney(a.adminFee, t.currency)}</td>
      <td class="right">${fmtMoney(a.insuranceFee, t.currency)}</td>
      <td class="right">${fmtMoney(a.total, t.currency)}</td>
      <td class="right">${fmtMoney(a.paidAmount, t.currency)}</td>
      <td class="right">${fmtMoney(a.remainingAmount, t.currency)}</td>
      <td colspan="2"></td>`, s.appendChild(o);
}

function updateSummary(t) {
    const e = buildSchedule(t);
    const n = Number(t.loanAmount) || 0;
    const a = e.reduce((t, e) => t + e.interest, 0);
    const o = e.reduce((t, e) => t + e.lateInterest, 0);
    const r = e.reduce((t, e) => t + e.serviceFee, 0);
    const l = e.reduce((t, e) => t + e.adminFee, 0);
    const i = e.reduce((t, e) => t + e.insuranceFee, 0);
    const d = e.filter(t => "paid" === t.status).length;
    const c = e.filter(t => "overdue" === t.status || "partial" === t.status).length;
    const u = e.filter(t => t.status === 'unpaid').length;

    setDualCurrencyText('totalPrincipal', n, t.currency);
    setDualCurrencyText('totalInterest', a, t.currency);
    setDualCurrencyText('totalLateInterestSummary', o, t.currency);
    setDualCurrencyText('totalServiceFeeSummary', r, t.currency);
    setDualCurrencyText('totalAdminFeeSummary', l, t.currency);
    setDualCurrencyText('totalInsuranceFeeSummary', i, t.currency);
    setDualCurrencyText('totalPrincipalInterest', n + a + o + r + l + i, t.currency);

    document.getElementById("paidCount").textContent = d;
    document.getElementById("lateCount").textContent = c;
    document.getElementById("unpaidCount").textContent = u;
}

function initiateRefinance() {
    if (!currentLoan || !hasPermission('canRefinanceLoan')) { showToast('Permission Denied or no loan loaded.', 'error'); return; }
    const originalLoanStatus = getLoanComputedStatus(currentLoan).key;
    if (originalLoanStatus === 'completed' || originalLoanStatus === 'refinanced') { showToast('មិនអាចកែលម្អកម្ចីដែលបានបញ្ចប់ ឬបានកែលម្អរួចហើយទេ', 'error'); return; }

    const schedule = buildSchedule(currentLoan);
    const remainingPrincipal = schedule.reduce((sum, inst) => inst.status !== 'paid' ? sum + inst.principal : sum, 0);

    const originalLoanData = { ...currentLoan };
    clearForm();
    
    document.getElementById('customerSelect').value = originalLoanData.customerId;
    displaySelectedCustomerInfo();
    
    populateOfficerDropdown('creditOfficer', false, originalLoanData.creditOfficer);

    document.getElementById('loanAmount').value = remainingPrincipal.toFixed(2);
    document.getElementById('currency').value = originalLoanData.currency;

    document.getElementById('refinanceLoanId').value = originalLoanData.loanId; document.getElementById('refinanceDate').value = formatDateISO(new Date());
    document.getElementById('refinanceSection').style.display = 'block'; document.getElementById('refinanceBtn').style.display = 'none';
    document.getElementById('payoffBtn').style.display = 'none';
    document.getElementById('historyBtn').style.display = 'none';
    document.getElementById('loanAmount').focus();
    showToast('ទម្រង់បានត្រៀមរួចរាល់សម្រាប់ការកែលម្អកម្ចី\nសូមពិនិត្យ និងបំពេញព័ត៌មានកម្ចីថ្មី រួចចុចរក្សាទុក', 'info');
}

// ===================== EARLY PAYOFF & WRITE OFF =====================
function openPayoffModal() {
  if (!currentLoan) return;
  const schedule = buildSchedule(currentLoan);
  const remainingPrincipal = schedule.reduce((sum, inst) => (inst.status !== 'paid' && inst.status !== 'partial') ? sum + inst.principal : (inst.status === 'partial' ? sum + (inst.principal - Math.max(0, inst.paidAmount - (inst.total - inst.principal))) : sum), 0);
  
  const dailyRate = getDailyRate(currentLoan);
  const lastPaidInstallment = [...schedule].reverse().find(inst => inst.status === 'paid');
  let daysForInterest = 0;
  if(lastPaidInstallment) {
      const lastPaymentDate = parseDate(lastPaidInstallment.date);
      daysForInterest = Math.floor((new Date() - lastPaymentDate) / (1000 * 60 * 60 * 24));
  } else {
      const loanDate = parseDate(currentLoan.loanDate);
      daysForInterest = Math.floor((new Date() - loanDate) / (1000 * 60 * 60 * 24));
  }
  daysForInterest = Math.max(0, daysForInterest);
  const accruedInterest = remainingPrincipal * dailyRate * daysForInterest;

  document.getElementById('payoffLoanId').textContent = currentLoan.loanId;
  document.getElementById('payoffPrincipal').textContent = fmtMoney(remainingPrincipal, currentLoan.currency);
  document.getElementById('payoffInterest').textContent = fmtMoney(accruedInterest, currentLoan.currency);
  document.getElementById('payoffTotal').textContent = fmtMoney(remainingPrincipal + accruedInterest, currentLoan.currency);
  document.getElementById('payoffDate').value = formatDateISO(new Date());
  document.getElementById('payoffModal').style.display = 'flex';
}
function closePayoffModal() { document.getElementById('payoffModal').style.display = 'none'; }
function processPayoff() {
  const amountText = document.getElementById('payoffTotal').textContent;
  const payoffAmount = parseFloat(amountText.replace(/[^0-9.-]+/g, ""));
  const payoffDate = document.getElementById('payoffDate').value;
  const loan = currentLoan;

  const schedule = buildSchedule(loan, true); 
  
  schedule.forEach(inst => {
      if (inst.status !== 'paid') {
          const paymentKey = `${loan.loanId}-${inst.index}`;
          delete payments[paymentKey];
      }
  });

  const firstUnpaidIndex = schedule.findIndex(inst => inst.status !== 'paid');
  if (firstUnpaidIndex === -1) {
      showToast("This loan is already fully paid.", "info");
      return;
  }
  
  const paymentKey = `${loan.loanId}-${firstUnpaidIndex + 1}`;
  if (!payments[paymentKey]) payments[paymentKey] = [];
  
  payments[paymentKey].push({
      id: genId(), amount: payoffAmount, date: payoffDate, note: "Early loan payoff", by: currentUser.username, ts: new Date().toISOString()
  });

  persistData(LS_KEYS.payments, payments);
  clearScheduleCache(loan.loanId);

  const loanIndex = loans.findIndex(l => l.loanId === loan.loanId);
  if (loanIndex > -1) {
      loans[loanIndex].status = 'completed';
      persistData(LS_KEYS.loans, loans);
  }

  logChange(loan.loanId, "Early Payoff", { amount: payoffAmount, date: payoffDate });
  showToast(`Loan ${loan.loanId} paid off successfully.`, 'success');

  closePayoffModal();
  loadLoan(loan.loanId);
  displayLoans();
}
function openWriteOffModal() {
    if (!currentLoan) return;
    document.getElementById('writeOffLoanId').textContent = currentLoan.loanId;
    document.getElementById('writeOffModal').style.display = 'flex';
}
function closeWriteOffModal() { document.getElementById('writeOffModal').style.display = 'none'; }
function processWriteOff() {
    if (!currentLoan || !hasPermission('canWriteOff')) return;
    const reason = document.getElementById('writeOffReason').value;
    if (!reason) { showToast('Please provide a reason for writing off the loan.', 'error'); return; }
    const loanIndex = loans.findIndex(l => l.loanId === currentLoan.loanId);
    if (loanIndex > -1) {
        loans[loanIndex].status = 'written_off';
        persistData(LS_KEYS.loans, loans);
        logChange(currentLoan.loanId, 'Loan Written Off', { reason });
        showToast(`Loan ${currentLoan.loanId} has been written off.`, 'success');
        displayLoans();
        loadLoan(currentLoan.loanId);
        closeWriteOffModal();
    }
}

// ===================== COLLATERAL & GUARANTOR MODALS =====================
function openCollateralModal() {
    if (!currentLoan) {
        showToast("Please select a loan first.", "error");
        return;
    }
    document.getElementById('collateralLoanId').textContent = currentLoan.loanId;
    renderCollateralTable();
    document.getElementById('collateralModal').style.display = 'flex';
}

function closeCollateralModal() {
    document.getElementById('collateralModal').style.display = 'none';
    clearCollateralForm();
}

function clearCollateralForm() {
    document.getElementById('collateralForm').reset();
    document.getElementById('collateralId').value = '';
}

function saveCollateral(e) {
    e.preventDefault();
    if (!currentLoan) return;

    const collateralId = document.getElementById('collateralId').value;
    const collateralData = {
        id: collateralId || 'COL-' + Date.now(),
        loanId: currentLoan.loanId,
        type: document.getElementById('collateralType').value.trim(),
        value: document.getElementById('collateralValue').value.trim(),
        description: document.getElementById('collateralDescription').value.trim()
    };

    if (!collateralData.type || !collateralData.value) {
        showToast("Please enter at least the type and value for the collateral.", "error");
        return;
    }

    if (collateralId) {
        const index = collaterals.findIndex(c => c.id === collateralId);
        if (index > -1) collaterals[index] = collateralData;
    } else {
        collaterals.push(collateralData);
    }
    persistData(LS_KEYS.collaterals, collaterals);
    renderCollateralTable();
    clearCollateralForm();
    document.getElementById('collateralCount').textContent = collaterals.filter(c => c.loanId === currentLoan.loanId).length;
}

function renderCollateralTable() {
    const tbody = document.getElementById('collateralTableBody');
    tbody.innerHTML = '';
    const loanCollaterals = collaterals.filter(c => c.loanId === currentLoan.loanId);

    if (loanCollaterals.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="center">No collateral recorded for this loan.</td></tr>`;
        return;
    }
    loanCollaterals.forEach(c => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${c.type}</td>
            <td>${c.description}</td>
            <td>${c.value}</td>
            <td class="actions">
                <button class="btn btn-info btn-sm" onclick="editCollateral('${c.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn btn-danger btn-sm" onclick="deleteCollateral('${c.id}')"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editCollateral(collateralId) {
    const collateral = collaterals.find(c => c.id === collateralId);
    if (collateral) {
        document.getElementById('collateralId').value = collateral.id;
        document.getElementById('collateralType').value = collateral.type;
        document.getElementById('collateralValue').value = collateral.value;
        document.getElementById('collateralDescription').value = collateral.description;
    }
}

function deleteCollateral(collateralId) {
    if (confirm('Are you sure you want to delete this collateral item?')) {
        collaterals = collaterals.filter(c => c.id !== collateralId);
        persistData(LS_KEYS.collaterals, collaterals);
        renderCollateralTable();
        document.getElementById('collateralCount').textContent = collaterals.filter(c => c.loanId === currentLoan.loanId).length;
    }
}


function openGuarantorModal() {
    if (!currentLoan) {
        showToast("Please select a loan first.", "error");
        return;
    }
    document.getElementById('guarantorLoanId').textContent = currentLoan.loanId;
    renderGuarantorTable();
    document.getElementById('guarantorModal').style.display = 'flex';
}

function closeGuarantorModal() {
    document.getElementById('guarantorModal').style.display = 'none';
    clearGuarantorForm();
}

function clearGuarantorForm() {
    document.getElementById('guarantorForm').reset();
    document.getElementById('guarantorId').value = '';
}

function saveGuarantor(e) {
    e.preventDefault();
    if (!currentLoan) return;

    const guarantorId = document.getElementById('guarantorId').value;
    const guarantorData = {
        id: guarantorId || 'GUA-' + Date.now(),
        loanId: currentLoan.loanId,
        name: document.getElementById('guarantorName').value.trim(),
        relationship: document.getElementById('guarantorRelationship').value.trim(),
        phone: document.getElementById('guarantorPhone').value.trim(),
        address: document.getElementById('guarantorAddress').value.trim()
    };

    if (!guarantorData.name || !guarantorData.phone) {
        showToast("Please enter at least the name and phone for the guarantor.", "error");
        return;
    }

    if (guarantorId) {
        const index = guarantors.findIndex(g => g.id === guarantorId);
        if (index > -1) guarantors[index] = guarantorData;
    } else {
        guarantors.push(guarantorData);
    }
    persistData(LS_KEYS.guarantors, guarantors);
    renderGuarantorTable();
    clearGuarantorForm();
    document.getElementById('guarantorCount').textContent = guarantors.filter(g => g.loanId === currentLoan.loanId).length;
}

function renderGuarantorTable() {
    const tbody = document.getElementById('guarantorTableBody');
    tbody.innerHTML = '';
    const loanGuarantors = guarantors.filter(g => g.loanId === currentLoan.loanId);

    if (loanGuarantors.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="center">No guarantors recorded for this loan.</td></tr>`;
        return;
    }
    loanGuarantors.forEach(g => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${g.name}</td>
            <td>${g.relationship}</td>
            <td>${g.phone}</td>
            <td>${g.address}</td>
            <td class="actions">
                <button class="btn btn-info btn-sm" onclick="editGuarantor('${g.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn btn-danger btn-sm" onclick="deleteGuarantor('${g.id}')"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editGuarantor(guarantorId) {
    const guarantor = guarantors.find(g => g.id === guarantorId);
    if (guarantor) {
        document.getElementById('guarantorId').value = guarantor.id;
        document.getElementById('guarantorName').value = guarantor.name;
        document.getElementById('guarantorRelationship').value = guarantor.relationship;
        document.getElementById('guarantorPhone').value = guarantor.phone;
        document.getElementById('guarantorAddress').value = guarantor.address;
    }
}

function deleteGuarantor(guarantorId) {
    if (confirm('Are you sure you want to delete this guarantor?')) {
        guarantors = guarantors.filter(g => g.id !== guarantorId);
        persistData(LS_KEYS.guarantors, guarantors);
        renderGuarantorTable();
        document.getElementById('guarantorCount').textContent = guarantors.filter(g => g.loanId === currentLoan.loanId).length;
    }
}


// ===================== PAGINATION =====================
function renderPaginationControls(totalRows) {
    const container = document.getElementById('paginationControls'); container.innerHTML = '';
    if (totalRows <= ROWS_PER_PAGE) return;
    const totalPages = Math.ceil(totalRows / ROWS_PER_PAGE);
    container.innerHTML = `<button class="btn btn-muted btn-sm" id="prevPageBtn" ${currentPage === 1 ? 'disabled' : ''}><i class="fas fa-chevron-left"></i></button><span class="page-info">Page ${currentPage} of ${totalPages}</span><button class="btn btn-muted btn-sm" id="nextPageBtn" ${currentPage === totalPages ? 'disabled' : ''}><i class="fas fa-chevron-right"></i></button>`;
    document.getElementById('prevPageBtn').addEventListener('click', () => { if (currentPage > 1) { currentPage--; displayLoans(); } });
    document.getElementById('nextPageBtn').addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; displayLoans(); } });
}

// ===================== CLIENT ACCOUNT TAB FUNCTIONS =====================
function renderClientAccountView() {
    const customerId = document.getElementById('clientAccountSelect').value;
    const loansBody = document.getElementById('clientAccountLoansTableBody');
    const savingsBody = document.getElementById('clientAccountSavingsTableBody');

    // Reset fields
    document.getElementById('clientSummaryActiveLoans').textContent = '0';
    setDualCurrencyText('clientSummaryPrincipalRemaining', 0, 'USD');
    setDualCurrencyText('clientSummaryPaidBalance', 0, 'USD');
    setDualCurrencyText('clientSummaryInterestThisMonth', 0, 'USD');
    document.getElementById('clientSummarySavingsAccounts').textContent = '0';
    setDualCurrencyText('clientSummarySavingsBalance', 0, 'USD');
    
    loansBody.innerHTML = `<tr><td colspan="6" class="center">សូមជ្រើសរើសអតិថិជន</td></tr>`;
    savingsBody.innerHTML = `<tr><td colspan="5" class="center">សូមជ្រើសរើសអតិថិជន</td></tr>`;

    if (!customerId) {
        return;
    }

    // --- Process Loans ---
    const clientLoans = loans.filter(l => l.customerId === customerId);
    let activeLoanCount = 0;
    let totalPrincipalRemainingUSD = 0;
    let totalPaidUSD = 0;
    let interestPaidThisMonthUSD = 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    loansBody.innerHTML = '';
    if (clientLoans.length > 0) {
        clientLoans.forEach(loan => {
            const schedule = buildSchedule(loan);
            const statusInfo = getLoanComputedStatus(loan);
            let loanRemainingBalance = 0;
            let loanPrincipalRemaining = 0;
            let loanTotalPaid = 0;
            let endDate = 'N/A';

            if (schedule.length > 0) {
                schedule.forEach(inst => {
                    loanRemainingBalance += inst.remainingAmount || 0;
                    loanTotalPaid += inst.paidAmount || 0;
                    if (inst.status !== 'paid') {
                        const paidTowardsPrincipal = Math.max(0, inst.paidAmount - (inst.interest + inst.lateInterest + inst.penalty + inst.serviceFee + inst.adminFee + inst.insuranceFee));
                        loanPrincipalRemaining += (inst.principal - paidTowardsPrincipal);
                    }
                });
                endDate = formatDateDMY(schedule[schedule.length - 1].date);
            }
            
            totalPaidUSD += convertCurrency(loanTotalPaid, loan.currency, 'USD');
            
            if (['active', 'overdue'].includes(statusInfo.key)) {
                activeLoanCount++;
                totalPrincipalRemainingUSD += convertCurrency(loanPrincipalRemaining, loan.currency, 'USD');
            }

            // Calculate interest paid this month for this loan
            for (const key in payments) {
                if (key.startsWith(loan.loanId)) {
                    payments[key].forEach(p => {
                        const paymentDate = parseDate(p.date);
                        if (paymentDate >= startOfMonth) {
                            const inst = schedule.find(i => i.index == key.split('-')[1]);
                            if (inst) {
                                let remainingPayment = p.amount;
                                const allocate = (amountDue) => {
                                    const paid = Math.min(remainingPayment, amountDue);
                                    remainingPayment -= paid;
                                    return paid;
                                };
                                allocate(inst.penalty);
                                allocate(inst.lateInterest);
                                allocate(inst.serviceFee + inst.adminFee + inst.insuranceFee);
                                interestPaidThisMonthUSD += convertCurrency(allocate(inst.interest), loan.currency, 'USD');
                            }
                        }
                    });
                }
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${loan.loanId}</td>
                <td class="right">${fmtMoney(loan.loanAmount, loan.currency)}</td>
                <td>${formatDateDMY(loan.loanDate)}</td>
                <td>${endDate}</td>
                <td class="right">${fmtMoney(loanRemainingBalance, loan.currency)}</td>
                <td class="status-cell"><span class="status-badge status-${statusInfo.key}">${statusInfo.text}</span></td>
            `;
            loansBody.appendChild(tr);
        });
    } else {
        loansBody.innerHTML = `<tr><td colspan="6" class="center">អតិថិជននេះមិនមានកម្ចីទេ</td></tr>`;
    }

    // --- Process Savings ---
    const clientSavings = savingsAccounts.filter(acc => acc.customerId === customerId);
    let totalSavingsBalanceUSD = 0;
    
    savingsBody.innerHTML = '';
    if (clientSavings.length > 0) {
        clientSavings.forEach(acc => {
            const balance = calculateAccountBalance(acc.id);
            totalSavingsBalanceUSD += balance;
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${acc.id}</td>
                <td>${acc.type.replace(/_/g, ' ')}</td>
                <td class="right">${acc.interestRate}%</td>
                <td class="right">${fmtMoney(balance, 'USD')}</td>
                <td class="status-cell"><span class="status-badge status-${acc.status === 'active' ? 'active' : 'unpaid'}">${acc.status}</span></td>
            `;
            savingsBody.appendChild(tr);
        });
    } else {
        savingsBody.innerHTML = `<tr><td colspan="5" class="center">អតិថិជននេះមិនមានគណនីសន្សំទេ</td></tr>`;
    }

    // --- Update Summary Cards ---
    document.getElementById('clientSummaryActiveLoans').textContent = activeLoanCount;
    setDualCurrencyText('clientSummaryPrincipalRemaining', totalPrincipalRemainingUSD, 'USD');
    setDualCurrencyText('clientSummaryPaidBalance', totalPaidUSD, 'USD');
    setDualCurrencyText('clientSummaryInterestThisMonth', interestPaidThisMonthUSD, 'USD');
    document.getElementById('clientSummarySavingsAccounts').textContent = clientSavings.length;
    setDualCurrencyText('clientSummarySavingsBalance', totalSavingsBalanceUSD, 'USD');
}


// ===================== ATTACHMENTS (INDEXEDDB) =====================
function initAttachmentDB() {
  try {
    const request = window.indexedDB.open("LMS_Attachments", 2); // Version increased for upgrade
    request.onerror = (event) => console.error("IndexedDB error:", event.target.errorCode);
    request.onsuccess = (event) => { attachmentDB = event.target.result; };
    request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('files')) {
            const objectStore = db.createObjectStore("files", { keyPath: "id", autoIncrement: true });
            objectStore.createIndex("loanId", "loanId", { unique: false });
        }
        if (!db.objectStoreNames.contains('customer_files')) {
            const customerObjectStore = db.createObjectStore("customer_files", { keyPath: "id", autoIncrement: true });
            customerObjectStore.createIndex("customerId", "customerId", { unique: false });
        }
    };
  } catch (e) {
      console.error("IndexedDB not supported or blocked.", e);
      showToast("Attachments disabled: IndexedDB not available.", "error");
  }
}
function handleFileUpload(event) {
    if (!attachmentDB) { showToast("Attachment database not available.", "error"); return; }
    const idToSave = document.getElementById('loanId').value.trim();
    if (!idToSave) { showToast("សូមបញ្ចូលលេខកម្ចី ឬរក្សាទុកកម្ចីមុនពេលបន្ថែមឯកសារភ្ជាប់", "error"); document.getElementById('attachmentInput').value = ""; return; }
    const files = event.target.files; const transaction = attachmentDB.transaction(["files"], "readwrite");
    const objectStore = transaction.objectStore("files");
    for (const file of files) { objectStore.add({ loanId: idToSave, fileName: file.name, fileType: file.type, data: file }); }
    transaction.oncomplete = () => { renderAttachments(idToSave); document.getElementById('attachmentInput').value = ""; };
    transaction.onerror = (event) => console.error('Error adding attachment:', event.target.error);
}
function renderAttachments(loanId) {
    const attachmentList = document.getElementById('attachmentList'); attachmentList.innerHTML = '';
    if (!loanId || !attachmentDB) return;
    try {
        const objectStore = attachmentDB.transaction(["files"], "readonly").objectStore("files");
        const request = objectStore.index("loanId").getAll(loanId);
        request.onsuccess = () => {
            const files = request.result;
            if (files.length === 0) {
                attachmentList.innerHTML = '<p style="font-size:12px;color:#777;text-align:center;">មិនមានឯកសារភ្ជាប់</p>';
            } else {
                files.forEach(file => {
                    const item = document.createElement('div');
                    item.className = 'attachment-item';
                    item.innerHTML = `<span><i class="fas fa-file"></i> ${file.fileName}</span><div><button class="btn btn-info btn-sm" onclick="viewAttachment(${file.id})"><i class="fas fa-eye"></i></button><button class="btn btn-danger btn-sm" style="margin-left:4px;" onclick="deleteAttachment(${file.id},'${loanId}')"><i class="fas fa-trash-alt"></i></button></div>`;
                    attachmentList.appendChild(item);
                });
            }
        };
    } catch(e) { console.error("Could not render attachments", e); }
}
function viewAttachment(fileId) {
    if (!attachmentDB) return;
    attachmentDB.transaction(["files"], "readonly").objectStore("files").get(fileId).onsuccess = (e) => {
        if (e.target.result && e.target.result.data) { window.open(URL.createObjectURL(e.target.result.data), '_blank'); }
    };
}
function deleteAttachment(fileId, loanId) {
    if (!attachmentDB) return;
    if (confirm("តើអ្នកប្រាកដទេថាចង់លុបឯកសារភ្ជាប់នេះ?")) {
        const transaction = attachmentDB.transaction(["files"], "readwrite");
        transaction.objectStore("files").delete(fileId);
        transaction.oncomplete = () => renderAttachments(loanId);
    }
}

// ===================== BACKUP & RESTORE =====================
function backupData() {
    if (!hasPermission('canManageSystem')) { showToast('Permission Denied.', 'error'); return; }
    try {
        const backupObject = {};
        for (const key in LS_KEYS) { backupObject[LS_KEYS[key]] = localStorage.getItem(LS_KEYS[key]) || null; }
        const dataStr = JSON.stringify(backupObject, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const a = document.createElement('a');
        a.href = url; a.download = `lms_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
        localStorage.setItem(LS_KEYS.lastBackup, new Date().toISOString());
        checkBackupReminder();
    } catch(e) {
        showToast("Backup failed. Data may be too large or browser is in private mode.", "error");
        console.error(e);
    }
}
function restoreData(event) {
  if (!hasPermission('canManageSystem')) { showToast('Permission Denied.', 'error'); return; }
  if (!confirm('ការស្ដារទិន្នន័យនឹងសរសេរជាន់លើទិន្នន័យបច្ចុប្បន្នទាំងអស់។\nតើអ្នកប្រាកដទេថាចង់បន្ត? (Restoring will overwrite all current data. Are you sure you want to continue?)')) {
      event.target.value = ''; return;
  }
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
      try {
          const data = JSON.parse(e.target.result); localStorage.clear();
          for (const key in data) { if (data[key] !== null) { localStorage.setItem(key, data[key]); } }
          showToast('ស្ដារទិន្នន័យបានជោគជ័យ! ប្រព័ន្ធនឹងចាប់ផ្ដើមឡើងវិញ', 'success');
          setTimeout(() => location.reload(), 2000);
      } catch (error) {
          showToast('ឯកសារបម្រុងទុកមិនត្រឹមត្រូវ', 'error'); console.error("Restore error: ", error);
      }
  };
  reader.readAsText(file); event.target.value = '';
}
function checkBackupReminder() {
    const lastBackup = localStorage.getItem(LS_KEYS.lastBackup);
    const reminderElem = document.getElementById('backupReminder');
    if (!reminderElem) return;
    if (!lastBackup) { reminderElem.style.display = 'flex'; return; }
    const daysSinceBackup = (new Date() - parseDate(lastBackup)) / (1000 * 60 * 60 * 24);
    if (daysSinceBackup > 7) { reminderElem.style.display = 'flex'; } else { reminderElem.style.display = 'none'; }
}

function hardResetApplication() {
    if (!hasPermission('canManageSystem')) {
        showToast('Permission Denied.', 'error');
        return;
    }
    const confirmation = prompt('This action will delete ALL data and reset the application to its default state. This cannot be undone. To confirm, type "DELETE ALL DATA" and click OK.');
    if (confirmation === "DELETE ALL DATA") {
        try {
            localStorage.clear();
            const request = window.indexedDB.deleteDatabase("LMS_Attachments");
            request.onsuccess = () => {
                showToast('Application has been reset. Reloading now.', 'success');
                setTimeout(() => location.reload(), 2000);
            };
            request.onerror = (event) => {
                console.error("Error deleting IndexedDB database:", event);
                showToast('Could not clear attachments database, but other data was cleared. Please clear browser data manually. Reloading now.', 'error');
                 setTimeout(() => location.reload(), 3000);
            };
        } catch(e) {
            showToast('An error occurred during reset. Please clear your browser\'s site data manually.', 'error');
        }
    } else {
        showToast('Reset cancelled.', 'info');
    }
}


// ===================== CSV Import/Export =====================
function downloadCSVTemplate() {
  const headers = [
      "customerName", "gender", "phone", "village", "commune", "district", "province",
      "loanDate (YYYY-MM-DD)", "currency (USD/KHR)", "loanAmount", "interestRate (%)", "serviceRate (%)", "adminFee",
      "insuranceFee", "loanTerm (Months)", "interestUnit (month/day/week/year)", "paymentMethod (annuity/equal-principal)", "creditOfficer (username)"
  ];
  const csvContent = "data:text/csv;charset=utf-8," + headers.join(",");
  const encodedUri = encodeURI(csvContent);
   const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", "loan_import_template.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function importLoansFromCSV(event) {
  if (!hasPermission('canManageSystem')) { showToast('Permission Denied.', 'error'); return; }
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
      const text = e.target.result;
      const lines = text.split(/\r?\n/).slice(1);
      let importedCount = 0;
      let errorCount = 0;

      for (const line of lines) {
          if (!line.trim()) continue;
          try {
              const values = line.split(',');

              const customerName = values[0]?.trim();
              if (!customerName) {
                  errorCount++;
                  continue;
              }
              
              let customer = customers.find(c => c.name.toLowerCase() === customerName.toLowerCase());
              if (!customer) {
                  customer = {
                      id: 'CUST-' + Date.now() + Math.random().toString(36).substr(2, 5),
                      name: customerName,
                      gender: values[1]?.trim() || 'ប្រុស',
                      phone: values[2]?.trim() || '',
                      village: values[3]?.trim() || '',
                      commune: values[4]?.trim() || '',
                      district: values[5]?.trim() || '',
                      province: values[6]?.trim() || '',
                      isBlacklisted: false,
                      createdAt: new Date().toISOString()
                  };
                  customers.push(customer);
              }

              const loanData = {
                  loanId: await generateNewLoanId(),
                  customerId: customer.id,
                  loanDate: values[7]?.trim() ? formatDateISO(parseDate(values[7].trim())) : formatDateISO(new Date()),
                  currency: values[8]?.trim().toUpperCase() === 'KHR' ? 'KHR' : 'USD',
                  loanAmount: parseFloat(values[9]) || 0,
                  interestRate: parseFloat(values[10]) || 0,
                  serviceRate: parseFloat(values[11]) || 0,
                  adminFee: parseFloat(values[12]) || 0,
                  insuranceFee: parseFloat(values[13]) || 0,
                  loanTerm: parseInt(values[14]) || 0,
                  interestUnit: values[15]?.trim() || 'month',
                  paymentMethod: values[16]?.trim() || 'annuity',
                  creditOfficer: values[17]?.trim() || currentUser.username,
                  status: 'active',
                  isArchived: false,
                  processedBy: currentUser.username,
                  processedAt: new Date().toISOString()
              };

              if (loanData.loanAmount > 0 && loanData.loanTerm > 0) {
                  loans.push(loanData);
                  logChange(loanData.loanId, 'Create Loan via CSV Import', { data: loanData });
                  importedCount++;
              } else {
                  errorCount++;
              }
          } catch (err) {
              errorCount++;
              console.error("Error parsing CSV line:", line, err);
          }
      }

      if (importedCount > 0) {
          persistData(LS_KEYS.customers, customers);
          persistData(LS_KEYS.loans, loans);
          displayLoans();
          populateCustomerDropdowns();
      }
      showToast(`Import complete. Successfully imported: ${importedCount}, Failed: ${errorCount}.`, 'info');
  };
  reader.readAsText(file);
  event.target.value = '';
}

function exportAllLoansToCSV() {
  if (!hasPermission('canManageSystem')) {
      showToast('Permission Denied.', 'error');
      return;
  }

  const headers = [
      "Loan ID", "Customer Name", "Gender", "Phone", "Village", "Commune", "District", "Province",
      "Loan Date", "Currency", "Loan Amount", "Interest Rate (%)", "Service Rate (%)", "Admin Fee",
      "Insurance Fee", "Loan Term (Months)", "Interest Unit", "Payment Method", "Credit Officer", "Status"
  ];

  const rows = loans.map(loan => {
      const customer = getCustomer(loan.customerId);
      return [
          loan.loanId,
          `"${customer.name.replace(/"/g, '""')}"`,
          customer.gender,
          customer.phone || '',
          customer.village || '',
          customer.commune || '',
          customer.district || '',
          customer.province || '',
          loan.loanDate,
          loan.currency,
          loan.loanAmount,
          loan.interestRate,
          loan.serviceRate || 0,
          loan.adminFee || 0,
          loan.insuranceFee || 0,
          loan.loanTerm,
          loan.interestUnit,
          loan.paymentMethod,
          getOfficerFullName(loan.creditOfficer),
          getLoanComputedStatus(loan).text
      ].join(",");
  });

  const csvContent = "data:text/csv;charset=utf-8,"
      + headers.join(",") + "\n"
      + rows.join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `all_loans_export_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ===================== RECEIPT, EXPORT, TAB, AUTH FUNCTIONS =====================
function batchPrintSchedules() {
    const selectedCheckboxes = document.querySelectorAll('.loan-checkbox:checked');
    if (selectedCheckboxes.length === 0) {
        showToast('Please select at least one loan to print.', 'info');
        return;
    }
    showToast(`Batch printing for ${selectedCheckboxes.length} loan(s) is not yet implemented.`, 'info');
    console.log('Batch print requested for loan IDs:');
    selectedCheckboxes.forEach(cb => console.log(cb.dataset.loanId));
}

function openReceiptForLoan() { if(currentLoan) fillReceipt(currentLoan); }
function openReceiptForInstallment(index) { if(currentLoan) fillReceipt(currentLoan, index); }
function closeReceipt() { document.getElementById('receiptModal').style.display = 'none'; }

function fillReceipt(loan, installmentIndex = null) {
    const customer = getCustomer(loan.customerId);
    document.getElementById('receiptNumber').textContent = 'REC' + Date.now();
    document.getElementById('receiptDate').textContent = new Date().toLocaleDateString('en-GB');
    document.getElementById('customerNameReceipt').textContent = customer.name;
    document.getElementById('loanIdReceipt').textContent = loan.loanId;
    document.getElementById('loanDateReceipt').textContent = formatDateDMY(loan.loanDate);

    const schedule = buildSchedule(loan);
    let principal = 0, interest = 0, lateInterest = 0, penalty = 0, service = 0, admin = 0, insurance = 0, totalPaid = 0;

    const processInstallmentPayments = (inst) => {
        const paymentKey = `${loan.loanId}-${inst.index}`;
        const partials = payments[paymentKey] || [];
        const paidForThisInstallment = partials.reduce((sum, p) => sum + p.amount, 0);

        let remainingPayment = paidForThisInstallment;
        const allocate = (amountDue) => {
            const paid = Math.min(remainingPayment, amountDue);
            remainingPayment -= paid;
            return paid;
        };

        const paidPenalty = allocate(inst.penalty);
        const paidLateInterest = allocate(inst.lateInterest);
        const paidService = allocate(inst.serviceFee);
        const paidAdmin = allocate(inst.adminFee);
        const paidInsurance = allocate(inst.insuranceFee);
        const paidInterest = allocate(inst.interest);
        const paidPrincipal = allocate(remainingPayment);

        return { paidPrincipal, paidInterest, paidLateInterest, paidPenalty, paidService, paidAdmin, paidInsurance, totalPaidForInst: paidForThisInstallment };
    };

    if (installmentIndex) {
        const inst = schedule[installmentIndex - 1];
        if (inst) {
            const breakdown = processInstallmentPayments(inst);
            principal = breakdown.paidPrincipal;
            interest = breakdown.paidInterest;
            lateInterest = breakdown.paidLateInterest;
            penalty = breakdown.paidPenalty;
            service = breakdown.paidService;
            admin = breakdown.paidAdmin;
            insurance = breakdown.paidInsurance;
            totalPaid = breakdown.totalPaidForInst;

            document.getElementById('installmentLine').style.display = 'grid';
            document.getElementById('installmentValue').style.display = 'grid';
            document.getElementById('installmentValue').textContent = installmentIndex;
        }
    } else {
        schedule.forEach(inst => {
            if (inst.paidAmount > 0) {
                const breakdown = processInstallmentPayments(inst);
                principal += breakdown.paidPrincipal;
                interest += breakdown.paidInterest;
                lateInterest += breakdown.paidLateInterest;
                penalty += breakdown.paidPenalty;
                service += breakdown.paidService;
                admin += breakdown.paidAdmin;
                insurance += breakdown.paidInsurance;
                totalPaid += breakdown.totalPaidForInst;
            }
        });
        document.getElementById('installmentLine').style.display = 'none';
        document.getElementById('installmentValue').style.display = 'none';
    }

    document.getElementById('principalAmount').textContent = fmtMoney(principal, loan.currency);
    document.getElementById('interestAmount').textContent = fmtMoney(interest, loan.currency);
    document.getElementById('lateInterestAmount').textContent = fmtMoney(lateInterest, loan.currency);
    document.getElementById('serviceFee').textContent = fmtMoney(service + penalty, loan.currency);
    document.getElementById('adminFeeReceipt').textContent = fmtMoney(admin, loan.currency);
    document.getElementById('insuranceFeeReceipt').textContent = fmtMoney(insurance, loan.currency);
    document.getElementById('totalPayment').textContent = fmtMoney(totalPaid, loan.currency);

    document.getElementById('receiptModal').style.display = 'flex';
}

function printReceipt() {
    const printArea = document.getElementById('receiptPrint');
    if (!printArea) return;

    const printWindow = window.open('', '_blank');
    printWindow.document.write('<html><head><title>Print Receipt</title>');
    printWindow.document.write('<link rel="stylesheet" href="styles.css">');
    printWindow.document.write('<style>body { margin: 20px; } .modal-content { border: none; box-shadow: none; } #receiptActions { display: none; } </style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(printArea.innerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    setTimeout(() => { 
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    }, 250);
}

function exportScheduleToExcel() {
    if (!currentLoan) { showToast("សូមជ្រើសរើសកម្ចីជាមុនសិន", "error"); return; }
    const schedule = buildSchedule(currentLoan);
    const data = schedule.map(s => ({ "ល.រ": s.index, "កាលបរិច្ឆេទបង់": formatDateDMY(s.date), "ប្រាក់ដើម": s.principal.toFixed(2), "ការប្រាក់": s.interest.toFixed(2), "ការប្រាក់យឺត": s.lateInterest.toFixed(2), "ពិន័យ": s.penalty.toFixed(2), "ថ្លៃសេវា": (s.serviceFee + s.adminFee + s.insuranceFee).toFixed(2), "សរុប": s.total.toFixed(2), "បានបង់": s.paidAmount.toFixed(2), "នៅសល់": s.remainingAmount.toFixed(2), "ស្ថានភាព": s.status }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Schedule");
    XLSX.writeFile(workbook, `${currentLoan.loanId}_schedule.xlsx`);
}

function switchTab(t) {
    document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(e => e.classList.remove("active"));
    document.getElementById(t + "Tab").classList.add("active");
    document.querySelector(`.tab[onclick="switchTab('${t}')"]`).classList.add("active");
    
    if (t === 'dashboard') { renderDashboard(); }
    else if (t === 'analysis') { renderAnalysisCharts(); }
    else if (t === 'customers') { 
        renderCustomersListTable();
        hideCustomerForm();
    }
    else if (t === 'customerProfile') {
        populateCustomerDropdowns();
        renderCustomerProfile();
    }
     else if (t === 'clientAccount') { 
        populateCustomerDropdowns(); 
        renderClientAccountView(); 
    }
    else if (t === 'collections') {
        populateOfficerDropdown('collectionsOfficerFilter', true, 'all');
        if (!document.getElementById('collectionsDate').value) {
            document.getElementById('collectionsDate').value = formatDateISO(new Date());
        }
        renderCollectionsTable();
    }
    else if (t === 'reports') {
        populateOfficerDropdown('reportOfficer', true);
    }
    else if (t === 'admin') { renderAdminTabs(); }
    else if (t === 'savings') { 
        renderSavingsDashboard();
        renderSavingsAccountsTable(); 
    }
    else if (t === 'expenses') { renderExpensesTable(); }
    else if (t === 'map') { initMap(); }
}

function switchSubTab(parentTab, subTab) {
    document.querySelectorAll(`#${parentTab}Tab .sub-tab-content`).forEach(e => e.classList.remove("active"));
    document.querySelectorAll(`#${parentTab}Tab .sub-tab`).forEach(e => e.classList.remove("active"));
    document.getElementById(subTab + "SubTab").classList.add("active");
    document.querySelector(`#${parentTab}Tab .sub-tab[onclick*="'${subTab}'"]`).classList.add("active");
}

function renderAdminTabs() {
    renderUsersTable();
    checkBackupReminder();
    renderHolidaysTable();
    renderLoanProductsTable();
    renderExpenseCategories();
    renderMessageTemplates();
}

function toggleFormLock(locked) {
  const formElements = document.getElementById('loanForm').querySelectorAll('input, select, textarea');
  formElements.forEach(el => { 
      if (el.id !== 'customerSelect') {
          el.readOnly = locked; 
          el.disabled = locked; 
      }
  });
  document.getElementById('formActions').querySelectorAll('button').forEach(btn => btn.style.display = 'inline-block');
  if (locked) {
      document.getElementById('formActions').querySelectorAll('button:not(#historyBtn)').forEach(btn => btn.style.display = 'none');
  }
}

async function checkAuth() {
  await initializeUsers();
  if (localStorage.getItem(LS_KEYS.loggedIn) === "true") {
      currentUser = loadData(LS_KEYS.currentUser, true);
      if (!currentUser || Object.keys(currentUser).length === 0) {
          logout();
          return;
      }
      document.getElementById("loginSection").style.display = "none"; document.getElementById("appSection").style.display = "block";
      updateUserInfoHeader();
      document.getElementById("adminTabButton").style.display = hasPermission('canManageSystem') ? 'inline-flex' : 'none';
      document.getElementById('exchangeRateInput').readOnly = !hasPermission('canManageSystem');
      
      initApp();
  } else {
      document.getElementById("loginSection").style.display = "block"; document.getElementById("appSection").style.display = "none";
  }
}

function updateUserInfoHeader() {
    const roleInfo = USER_ROLES[currentUser.role] || USER_ROLES.viewer;
    const userForAvatar = getUsers().find(u => u.username === currentUser.username);
    const avatarSrc = userForAvatar?.avatar || DEFAULT_AVATAR_SRC;
    document.getElementById("userInfo").innerHTML = `<img src="${avatarSrc}" class="header-avatar"> <div><span class="role-badge role-${currentUser.role}"><i class="${roleInfo.icon}"></i> ${roleInfo.name}</span><div style="font-size: 0.9em; margin-top:2px;">${currentUser.fullName||currentUser.username}</div></div>`;
}

async function login(){
  const username=document.getElementById("username").value.trim();
  const password=document.getElementById("password").value.trim();
  const hashedPassword = await hashPassword(password);
  const user = getUsers().find(u => u.username === username && u.passwordHash === hashedPassword);

  if(user) {
      if(user.isFrozen){showToast("គណនីរបស់អ្នកត្រូវបានបង្កក សូមទាក់ទងអ្នកគ្រប់គ្រង", 'error');return}
      localStorage.setItem(LS_KEYS.loggedIn,"true");
      persistData(LS_KEYS.currentUser, user);
      checkAuth();
      resetInactivityTimer();
  } else {
      showToast("ឈ្មោះអ្នកប្រើប្រាស់ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ", 'error');
  }
}

function logout(){ 
    localStorage.removeItem(LS_KEYS.loggedIn); 
    localStorage.removeItem(LS_KEYS.currentUser); 
    currentUser = null; 
    clearTimeout(inactivityTimer);
    scheduleCache = {}; 
    location.reload(); 
}

// ===================== DATA MIGRATION =====================
function runDataMigration() {
    const MIGRATION_VERSION = 1;
    const currentVersion = parseInt(localStorage.getItem(LS_KEYS.migrationVersion) || '0');

    if (currentVersion < MIGRATION_VERSION) {
        console.log("Running data migration to version 1...");
        let tempLoans = loadData(LS_KEYS.loans);
        let tempCustomers = loadData(LS_KEYS.customers);
        let updated = false;

        tempLoans.forEach(loan => {
            if (loan.customerName && !loan.customerId) {
                let existingCustomer = tempCustomers.find(c => c.name.toLowerCase() === loan.customerName.toLowerCase());

                if (!existingCustomer) {
                    existingCustomer = {
                        id: 'CUST-' + Date.now() + Math.random().toString(36).substr(2, 5),
                        name: loan.customerName,
                        gender: loan.gender || 'ប្រុស',
                        phone: loan.phone || '',
                        village: loan.village || '',
                        commune: loan.commune || '',
                        district: loan.district || '',
                        province: loan.province || '',
                        isBlacklisted: false,
                        createdAt: loan.processedAt || new Date().toISOString()
                    };
                    tempCustomers.push(existingCustomer);
                }

                loan.customerId = existingCustomer.id;
                
                delete loan.customerName;
                delete loan.gender;
                delete loan.phone;
                delete loan.village;
                delete loan.commune;
                delete loan.district;
                delete loan.province;

                updated = true;
            }
        });

        if (updated) {
            persistData(LS_KEYS.loans, tempLoans);
            persistData(LS_KEYS.customers, tempCustomers);
            localStorage.setItem(LS_KEYS.migrationVersion, MIGRATION_VERSION);
            console.log("Migration complete. Loans and Customers data updated.");
            showToast('ទិន្នន័យត្រូវបានធ្វើបច្ចុប្បន្នភាពទៅរចនាសម្ព័ន្ធថ្មី។', 'success');
        } else {
            localStorage.setItem(LS_KEYS.migrationVersion, MIGRATION_VERSION);
            console.log("No migration needed or already up to date.");
        }
    }
}


// ===================== COLLECTIONS TAB FUNCTION =====================
function renderCollectionsTable() {
    const selectedDate = document.getElementById('collectionsDate').value;
    const officerFilter = document.getElementById('collectionsOfficerFilter').value;
    const tbody = document.getElementById('collectionsTableBody');
    const principalTotalEl = document.getElementById('collectionsPrincipalTotal');
    const profitTotalEl = document.getElementById('collectionsProfitTotal');
    const grandTotalEl = document.getElementById('collectionsGrandTotal');

    tbody.innerHTML = '';
    principalTotalEl.textContent = fmtMoney(0, 'USD');
    profitTotalEl.textContent = fmtMoney(0, 'USD');
    grandTotalEl.textContent = fmtMoney(0, 'USD');

    if (!selectedDate) {
        tbody.innerHTML = `<tr><td colspan="7" class="center" style="color:#888;">សូមជ្រើសរើសកាលបរិច្ឆេទ</td></tr>`;
        return;
    }

    let collections = [];
    let totals = { principal: 0, profit: 0, grand: 0 };

    const activeLoans = loans.filter(l => ['active', 'overdue'].includes(getLoanComputedStatus(l).key));

    activeLoans.forEach(loan => {
        if (officerFilter !== 'all' && loan.creditOfficer !== officerFilter) {
            return;
        }

        const schedule = buildSchedule(loan);
        const dueInstallment = schedule.find(inst => inst.date === selectedDate && inst.status !== 'paid');
        
        if (dueInstallment) {
            const customer = getCustomer(loan.customerId);
            collections.push({
                loanId: loan.loanId,
                customerName: customer.name,
                phone: customer.phone,
                installmentIndex: dueInstallment.index,
                amountDue: dueInstallment.remainingAmount,
                principalDue: dueInstallment.status === 'partial' ? (dueInstallment.principal - Math.max(0, dueInstallment.paidAmount - (dueInstallment.total - dueInstallment.principal))) : dueInstallment.principal,
                profitDue: dueInstallment.total - dueInstallment.principal,
                creditOfficer: getOfficerFullName(loan.creditOfficer),
                currency: loan.currency
            });
        }
    });

    if (collections.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="center">មិនមានការប្រមូលប្រាក់សម្រាប់ថ្ងៃនេះទេ</td></tr>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    collections.forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${item.loanId}</td>
            <td>${item.customerName}</td>
            <td>${item.phone}</td>
            <td>${item.installmentIndex} / ${loans.find(l => l.loanId === item.loanId).loanTerm}</td>
            <td class="right">${fmtMoney(item.amountDue, item.currency)}</td>
            <td>${item.creditOfficer}</td>
            <td class="actions">
                <button class="btn btn-sm btn-success" onclick="openPaymentModal('${item.loanId}', ${item.installmentIndex})"><i class="fas fa-hand-holding-usd"></i> Collect</button>
            </td>
        `;
        fragment.appendChild(tr);

        totals.principal += convertCurrency(item.principalDue, item.currency, 'USD');
        totals.profit += convertCurrency(item.profitDue, item.currency, 'USD');
        totals.grand += convertCurrency(item.amountDue, item.currency, 'USD');
    });

    tbody.appendChild(fragment);

    principalTotalEl.textContent = fmtMoney(totals.principal, 'USD');
    profitTotalEl.textContent = fmtMoney(totals.profit, 'USD');
    grandTotalEl.textContent = fmtMoney(totals.grand, 'USD');
}


// ===================== NOTIFICATION SYSTEM =====================
function createNotification(id, icon, text, link, loanId = null) {
    if (!notifications.some(n => n.id === id)) {
        notifications.unshift({ id, icon, text, link, read: false, ts: new Date().toISOString(), loanId });
        persistData(LS_KEYS.notifications, notifications);
    }
}

function generateNotifications() {
    const today = new Date();
    const thirtyDaysFromNow = addDays(today, 30);

    loans.forEach(loan => {
        const status = getLoanComputedStatus(loan);
        if (status.key === 'active' || status.key === 'overdue') {
            const schedule = buildSchedule(loan);
            if (schedule.length > 0) {
                const lastInstallmentDate = parseDate(schedule[schedule.length - 1].date);
                if (lastInstallmentDate <= thirtyDaysFromNow && lastInstallmentDate >= today) {
                    createNotification(`ending-${loan.loanId}`, 'fa-hourglass-end', `កម្ចី ${loan.loanId} នឹងបញ្ចប់ឆាប់ៗនេះ។`, `javascript:goToLoan('${loan.loanId}')`, loan.loanId);
                }
            }
        }
    });
    
    if (hasPermission('canApproveLoan')) {
        const pendingLoans = loans.filter(l => l.status === 'pending');
        pendingLoans.forEach(loan => {
            createNotification(`pending-${loan.loanId}`, 'fa-gavel', `កម្ចី ${loan.loanId} កំពុងរង់ចាំការអនុម័ត។`, `javascript:goToLoan('${loan.loanId}')`, loan.loanId);
        });
    }

    renderNotifications();
}

function renderNotifications() {
    const list = document.getElementById('notificationList');
    const countBadge = document.getElementById('notificationCount');
    list.innerHTML = '';

    const unreadCount = notifications.filter(n => !n.read).length;

    if (unreadCount > 0) {
        countBadge.textContent = unreadCount;
        countBadge.style.display = 'block';
    } else {
        countBadge.style.display = 'none';
    }

    if (notifications.length === 0) {
        list.innerHTML = `<div class="notification-item" style="text-align: center; color: #888;">មិនមានការជូនដំណឹងថ្មី</div>`;
        return;
    }

    notifications.forEach(n => {
        const item = document.createElement('a');
        item.href = n.link;
        item.className = `notification-item ${n.read ? 'read' : 'unread'}`;
        item.onclick = () => markNotificationAsRead(n.id);
        item.innerHTML = `<i class="fas ${n.icon}"></i> <div>${n.text}<div style="font-size:11px; color:#777; font-weight:normal;">${new Date(n.ts).toLocaleString('en-GB')}</div></div>`;
        list.appendChild(item);
    });
}
function goToLoan(loanId) {
    switchTab('loans');
    loadLoan(loanId);
    toggleNotificationPanel();
}
function goToSavingsAccount(accountId) {
    switchTab('savings');
    selectSavingsAccount(accountId);
    toggleNotificationPanel();
}
function toggleNotificationPanel() {
    const panel = document.getElementById('notificationPanel');
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
}

function markNotificationAsRead(id) {
    const index = notifications.findIndex(n => n.id === id);
    if (index > -1) {
        notifications[index].read = true;
        persistData(LS_KEYS.notifications, notifications);
        renderNotifications();
    }
}
function markAllNotificationsAsRead() {
    notifications.forEach(n => n.read = true);
    persistData(LS_KEYS.notifications, notifications);
    renderNotifications();
}

function clearNotifications() {
    if (confirm('Are you sure you want to clear all notifications?')) {
        notifications = [];
        persistData(LS_KEYS.notifications, notifications);
        renderNotifications();
    }
}

// ===================== SAVINGS ACCOUNT FUNCTIONS =====================

function renderSavingsDashboard() {
    const activeAccounts = savingsAccounts.filter(acc => acc.status === 'active');
    const activeCount = activeAccounts.length;
    let totalBalanceUSD = 0;
    activeAccounts.forEach(acc => {
        totalBalanceUSD += calculateAccountBalance(acc.id);
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    let interestThisMonthUSD = 0;
    
    const activeAccountsWithBalance = activeAccounts.filter(acc => calculateAccountBalance(acc.id) > 0);

    for (const account of activeAccountsWithBalance) {
        const transactions = savingsTransactions[account.id] || [];
        transactions.forEach(tx => {
            const txDate = parseDate(tx.date);
            if (tx.type === 'interest' && txDate >= startOfMonth) {
                interestThisMonthUSD += tx.amount;
            }
        });
    }

    document.getElementById('totalActiveSavingsAccounts').textContent = activeCount;
    document.getElementById('totalSavingsBalance').textContent = fmtMoney(totalBalanceUSD, 'USD');
    document.getElementById('totalInterestPaidThisMonth').textContent = fmtMoney(interestThisMonthUSD, 'USD');
}

function calculateAccountBalance(accountId) {
    const transactions = savingsTransactions[accountId] || [];
    return transactions.reduce((balance, tx) => {
        if (tx.type === 'deposit' || tx.type === 'interest') {
            return balance + tx.amount;
        } else if (tx.type === 'withdrawal') {
            return balance - tx.amount;
        }
        return balance;
    }, 0);
}

function renderSavingsAccountsTable() {
    const tbody = document.getElementById('savingsAccountsTableBody');
    tbody.innerHTML = '';
    const canEdit = currentUser.role === 'admin' || currentUser.role === 'manager';
    savingsAccounts.forEach(acc => {
        const customer = getCustomer(acc.customerId);
        const balance = calculateAccountBalance(acc.id);
        const tr = document.createElement('tr');
        
        const actionButtons = `
            <td class="actions">
                <button class="btn btn-sm btn-info" onclick="selectSavingsAccount('${acc.id}')"><i class="fas fa-eye"></i> View</button>
                ${canEdit ? `<button class="btn btn-sm btn-manager" onclick="loadSavingsAccountForEdit('${acc.id}')"><i class="fas fa-edit"></i> Edit</button>
                <button class="btn btn-sm btn-danger" onclick="deleteSavingsAccount('${acc.id}')"><i class="fas fa-trash-alt"></i> Delete</button>` : ''}
            </td>`;

        tr.innerHTML = `
            <td>${acc.id}</td>
            <td>${customer.name}</td>
            <td>${acc.type.replace(/_/g, ' ')}</td>
            <td class="right">${acc.interestRate}%</td>
            <td class="right">${fmtMoney(balance, 'USD')}</td>
            <td class="status-cell"><span class="status-badge status-${acc.status === 'active' ? 'active' : 'unpaid'}">${acc.status}</span></td>
            ${actionButtons}
        `;
        tbody.appendChild(tr);
    });
}

function clearSavingsForm() {
    document.getElementById('savingsAccountForm').reset();
    document.getElementById('savingsAccountId').value = '';
    document.getElementById('savingsCustomerSelect').value = '';
    document.getElementById('savingsAccountFormTitle').innerHTML = '<i class="fas fa-plus-circle"></i> បង្កើតគណនីសន្សំថ្មី';
    toggleAccountTypeFields();
}

async function saveSavingsAccount(e) {
    e.preventDefault();
    const accountId = document.getElementById('savingsAccountId').value;
    const customerId = document.getElementById('savingsCustomerSelect').value;
    
    if (accountId && currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied: You cannot update an existing savings account.', 'error');
        return;
    }
    
    if (!customerId) {
        showToast('Please select a customer.', 'error');
        return;
    }

    const data = {
        type: document.getElementById('savingsAccountType').value,
        interestRate: parseFloat(document.getElementById('savingsInterestRate').value) || 0,
        status: document.getElementById('savingsStatus').value,
        customerId: customerId
    };

    if (!accountId) {
        data.createdAt = new Date().toISOString();
    }
    
    const accountType = document.getElementById('savingsAccountType').value;
    if (accountType.startsWith('goal_based')) {
        data.goalName = document.getElementById('goalName').value.trim();
        data.goalAmount = parseFloat(document.getElementById('goalAmount').value) || 0;
        data.goalTermMonths = parseInt(document.getElementById('goalTermMonths').value) || 0;
        data.goalTargetDate = document.getElementById('goalTargetDate').value;

        if (accountType === 'goal_based_group') {
            data.groupMembersCount = parseInt(document.getElementById('groupMembersCount').value) || 0;
        }
    }


    if (accountId) { // Editing existing account
        const index = savingsAccounts.findIndex(acc => acc.id === accountId);
        if (index > -1) {
            const originalAccountType = savingsAccounts[index].type;
            // Check if status is being changed to a terminal one AND it's a special account type
            if ((data.status === 'closed' || data.status === 'matured') && originalAccountType !== 'regular') {
                data.type = 'regular';
                data.status = 'active'; // Revert to active as a regular account
                showToast(`Account ${accountId} has been converted to a Regular Savings Account.`, 'info');
                // Clean up properties that are no longer relevant
                delete data.goalName;
                delete data.goalAmount;
                delete data.goalTermMonths;
                delete data.goalTargetDate;
                delete data.termMonths;
                delete data.maturityDate;
                delete data.groupMembersCount;
            }
            savingsAccounts[index] = { ...savingsAccounts[index], ...data };
        }
    } else { // Creating new account
        data.id = 'SAV-' + Date.now();
        savingsAccounts.push(data);
        const initialDeposit = parseFloat(document.getElementById('savingsInitialDeposit').value);
        if (initialDeposit > 0) {
            if (!savingsTransactions[data.id]) savingsTransactions[data.id] = [];
            savingsTransactions[data.id].push({
                id: genId(),
                type: 'deposit',
                amount: initialDeposit,
                date: formatDateISO(new Date()),
                by: currentUser.username
            });
            persistData(LS_KEYS.savingsTransactions, savingsTransactions);
        }
    }

    persistData(LS_KEYS.savingsAccounts, savingsAccounts);
    showToast('Savings account saved successfully!', 'success');
    clearSavingsForm();
    renderSavingsAccountsTable();
    renderSavingsDashboard();
}

function loadSavingsAccountForEdit(accountId) {
    if (currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied.', 'error');
        return;
    }
    const acc = savingsAccounts.find(a => a.id === accountId);
    if (acc) {
        document.getElementById('savingsAccountId').value = acc.id;
        document.getElementById('savingsCustomerSelect').value = acc.customerId;
        document.getElementById('savingsAccountType').value = acc.type;
        document.getElementById('savingsInterestRate').value = acc.interestRate;
        document.getElementById('savingsStatus').value = acc.status;
        document.getElementById('savingsInitialDeposit').value = 0; // Don't allow changing initial deposit
        document.getElementById('savingsInitialDeposit').disabled = true;
        document.getElementById('savingsAccountFormTitle').innerHTML = '<i class="fas fa-edit"></i> Edit Savings Account';
        
        if (acc.type.startsWith('goal_based')) {
            document.getElementById('goalName').value = acc.goalName || '';
            document.getElementById('goalAmount').value = acc.goalAmount || 0;
            document.getElementById('goalTermMonths').value = acc.goalTermMonths || 0;
        }
        
        toggleAccountTypeFields();
        document.getElementById('savingsAccountForm').scrollIntoView();
    }
}

function deleteSavingsAccount(accountId) {
    if (currentUser.role !== 'admin' && currentUser.role !== 'manager') {
        showToast('Permission Denied.', 'error');
        return;
    }
    const balance = calculateAccountBalance(accountId);
    if (balance > 0) {
        showToast('Cannot delete account with a positive balance.', 'error');
        return;
    }
    if (confirm('Are you sure you want to delete this savings account?')) {
        savingsAccounts = savingsAccounts.filter(acc => acc.id !== accountId);
        delete savingsTransactions[accountId];
        persistData(LS_KEYS.savingsAccounts, savingsAccounts);
        persistData(LS_KEYS.savingsTransactions, savingsTransactions);
        renderSavingsAccountsTable();
        renderSavingsDashboard();
        showToast('Account deleted.', 'success');
    }
}

function selectSavingsAccount(accountId) {
    currentSavingsAccount = savingsAccounts.find(acc => acc.id === accountId);
    if (currentSavingsAccount) {
        const customer = getCustomer(currentSavingsAccount.customerId);
        document.getElementById('selectedSavingsAccount').innerHTML = `${customer.name} (<a href="#" onclick="switchTab('clientAccount'); document.getElementById('clientAccountSelect').value='${customer.id}'; renderClientAccountView();">${currentSavingsAccount.id}</a>)`;
        document.getElementById('savingsTransactionFormCard').style.display = 'block';
        document.getElementById('printStatementBtn').style.display = 'inline-block';

        // Update Summary Info
        const infoDiv = document.getElementById('accountInfoSummary');
        const balance = calculateAccountBalance(accountId);
        let infoHtml = `<strong>Balance:</strong> ${fmtMoney(balance, 'USD')} | <strong>Annual Rate:</strong> ${currentSavingsAccount.interestRate}% | <strong>Opened:</strong> ${formatDateDMY(currentSavingsAccount.createdAt)}`;

        const maturityDate = currentSavingsAccount.maturityDate || currentSavingsAccount.goalTargetDate;
        if (maturityDate) {
            infoHtml += ` | <strong>Matures On:</strong> ${formatDateDMY(maturityDate)}`;
        }
        infoDiv.innerHTML = infoHtml;

        // Get container elements
        const goalContainer = document.getElementById('goalProgressContainer');
        const actionButtons = document.getElementById('accountActionButtons');

        // Handle Goal-Based Accounts
        if (currentSavingsAccount.type.startsWith('goal_based') && currentSavingsAccount.goalAmount > 0) {
            goalContainer.style.display = 'block';
            actionButtons.style.display = 'flex';

            const goalAmount = currentSavingsAccount.goalAmount;
            const percentage = Math.min((balance / goalAmount) * 100, 100);

            document.getElementById('goalProgressBar').style.width = `${percentage}%`;
            document.getElementById('goalProgressText').textContent = `${fmtMoney(balance, 'USD')} / ${fmtMoney(goalAmount, 'USD')} (${percentage.toFixed(1)}%)`;

            actionButtons.innerHTML = `
                <button class="btn" onclick="rolloverGoal('${currentSavingsAccount.id}')"><i class="fas fa-sync-alt"></i> Rollover to New Goal</button>
                <button class="btn btn-manager" onclick="upgradeToFixedDeposit('${currentSavingsAccount.id}')"><i class="fas fa-arrow-up"></i> Upgrade to Fixed Deposit</button>
            `;
        } else {
            goalContainer.style.display = 'none';
            actionButtons.style.display = 'none';
            actionButtons.innerHTML = '';
        }

        renderSavingsTransactions();
    }
}

function rolloverGoal(accountId) {
    const accIndex = savingsAccounts.findIndex(a => a.id === accountId);
    if (accIndex === -1) {
        showToast('Account not found.', 'error');
        return;
    }
    const originalAccount = savingsAccounts[accIndex];
    const balance = calculateAccountBalance(accountId);

    if (balance <= 0) {
        showToast('Cannot rollover an account with zero or negative balance.', 'info');
        return;
    }

    if (!confirm(`Are you sure you want to roll over the balance of ${fmtMoney(balance, 'USD')} to a new goal with the same terms? The current goal will be closed.`)) {
        return;
    }

    // --- Start Rollover Process ---
    const newAccountId = 'SAV-' + Date.now();
    
    const newAccount = {
        id: newAccountId,
        customerId: originalAccount.customerId,
        type: originalAccount.type,
        interestRate: originalAccount.interestRate,
        status: 'active',
        createdAt: new Date().toISOString(),
        goalName: originalAccount.goalName,
        goalAmount: originalAccount.goalAmount,
        goalTermMonths: originalAccount.goalTermMonths,
        goalTargetDate: formatDateISO(addMonthsClamped(new Date(), originalAccount.goalTermMonths || 0))
    };
    savingsAccounts.push(newAccount);

    savingsAccounts[accIndex].status = 'closed';
    
    const rolloverDate = formatDateISO(new Date());
    
    if (!savingsTransactions[accountId]) savingsTransactions[accountId] = [];
    savingsTransactions[accountId].push({
        id: genId(),
        type: 'withdrawal',
        amount: balance,
        date: rolloverDate,
        by: currentUser.username,
        note: `Rolled over to account ${newAccountId}`
    });

    if (!savingsTransactions[newAccountId]) savingsTransactions[newAccountId] = [];
    savingsTransactions[newAccountId].push({
        id: genId(),
        type: 'deposit',
        amount: balance,
        date: rolloverDate,
        by: currentUser.username,
        note: `Rollover from account ${accountId}`
    });

    persistData(LS_KEYS.savingsAccounts, savingsAccounts);
    persistData(LS_KEYS.savingsTransactions, savingsTransactions);

    showToast('Account successfully rolled over to a new goal!', 'success');
    
    renderSavingsAccountsTable();
    renderSavingsDashboard();
    selectSavingsAccount(newAccountId);
}

function upgradeToFixedDeposit(accountId) {
    if (confirm('តើអ្នកប្រាកដទេថាចង់ដំឡើងគណនីនេះទៅជាគណនីបញ្ញើមានកាលកំណត់?\nAre you sure you want to upgrade this account to a Fixed Deposit?')) {
        const accIndex = savingsAccounts.findIndex(a => a.id === accountId);
        if (accIndex === -1) return;

        const term = prompt("Enter the new term for the fixed deposit in months:", "6");
        if (term && !isNaN(parseInt(term)) && parseInt(term) > 0) {
            const termMonths = parseInt(term);
            const account = savingsAccounts[accIndex];
            
            account.type = 'fixed_deposit';
            account.termMonths = termMonths;
            account.maturityDate = formatDateISO(addMonthsClamped(new Date(), termMonths));
            
            delete account.goalName;
            delete account.goalAmount;
            delete account.goalTargetDate;
            
            persistData(LS_KEYS.savingsAccounts, savingsAccounts);
            showToast('Account successfully upgraded to Fixed Deposit!', 'success');
            
            renderSavingsAccountsTable();
            renderSavingsDashboard();
            selectSavingsAccount(accountId);
        } else {
            showToast('Invalid term entered. Upgrade cancelled.', 'error');
        }
    }
}


function renderSavingsTransactions() {
    const tbody = document.getElementById('savingsTransactionsTableBody');
    tbody.innerHTML = '';
    if (!currentSavingsAccount) return;
    
    const transactions = savingsTransactions[currentSavingsAccount.id] || [];
    if (transactions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="center">No transactions yet.</td></tr>`;
        return;
    }

    transactions.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(tx => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formatDateDMY(tx.date)}</td>
            <td>${tx.type}</td>
            <td class="right">${fmtMoney(tx.amount, 'USD')}</td>
            <td>${getOfficerFullName(tx.by)}</td>
        `;
        tbody.appendChild(tr);
    });
}

function saveSavingsTransaction() {
    if (!currentSavingsAccount) {
        showToast('No account selected.', 'error');
        return;
    }

    const type = document.getElementById('transactionType').value;
    const amount = parseFloat(document.getElementById('transactionAmount').value);

    if (!amount || amount <= 0) {
        showToast('Please enter a valid amount.', 'error');
        return;
    }
    
    if (type === 'withdrawal') {
        const balance = calculateAccountBalance(currentSavingsAccount.id);
        if (amount > balance) {
            showToast('Withdrawal amount exceeds balance.', 'error');
            return;
        }
    }

    if (!savingsTransactions[currentSavingsAccount.id]) {
        savingsTransactions[currentSavingsAccount.id] = [];
    }

    savingsTransactions[currentSavingsAccount.id].push({
        id: genId(), type, amount,
        date: formatDateISO(new Date()),
        by: currentUser.username
    });

    persistData(LS_KEYS.savingsTransactions, savingsTransactions);
    showToast('Transaction saved!', 'success');
    document.getElementById('transactionAmount').value = '';
    
    // Refresh UI
    renderSavingsTransactions();
    renderSavingsAccountsTable(); 
    renderSavingsDashboard();
    selectSavingsAccount(currentSavingsAccount.id);
}

function toggleAccountTypeFields() {
    const type = document.getElementById('savingsAccountType').value;
    document.getElementById('fixedDepositFields').style.display = type === 'fixed_deposit' ? 'grid' : 'none';
    document.getElementById('goalBasedFields').style.display = type.startsWith('goal_based') ? 'block' : 'none';
    document.getElementById('groupMembersField').style.display = type === 'goal_based_group' ? 'block' : 'none';

    if (type === 'fixed_deposit') {
        const months = parseInt(document.getElementById('termMonths').value) || 0;
        document.getElementById('maturityDate').textContent = formatDateDMY(addMonthsClamped(new Date(), months));
    }
     if (type.startsWith('goal_based')) {
        const months = parseInt(document.getElementById('goalTermMonths').value) || 0;
        document.getElementById('goalTargetDate').value = formatDateISO(addMonthsClamped(new Date(), months));
    }
}

function processInterestPayouts() {
    if(!confirm("Are you sure you want to process monthly interest payouts and check for matured accounts? This cannot be undone.")) return;

    let processedCount = 0;
    let accountsUpdated = false;
    const today = formatDateISO(new Date());

    savingsAccounts.forEach(acc => {
        if(acc.status === 'active') {
            // Process Interest
            const balance = calculateAccountBalance(acc.id);
            const monthlyInterestRate = (acc.interestRate / 100) / 12;
            const interestAmount = balance * monthlyInterestRate;

            if(interestAmount > 0.01) {
                if (!savingsTransactions[acc.id]) savingsTransactions[acc.id] = [];
                savingsTransactions[acc.id].push({
                    id: genId(),
                    type: 'interest',
                    amount: parseFloat(interestAmount.toFixed(2)),
                    date: formatDateISO(new Date()),
                    by: 'System'
                });
                processedCount++;
            }

            // Check for Maturity
            if (acc.type !== 'regular') {
                const maturityDate = acc.maturityDate || acc.goalTargetDate;
                if (maturityDate && today >= maturityDate) {
                    acc.type = 'regular';
                    acc.status = 'active'; // Ensure it stays active
                    createNotification(`maturity-${acc.id}`, 'fa-star', `Savings account ${acc.id} has matured and is now a regular account.`, `javascript:goToSavingsAccount('${acc.id}')`);
                    delete acc.goalName;
                    delete acc.goalAmount;
                    delete acc.goalTermMonths;
                    delete acc.goalTargetDate;
                    delete acc.termMonths;
                    delete acc.maturityDate;
                    delete acc.groupMembersCount;
                    accountsUpdated = true;
                }
            }
        }
    });

    if(processedCount > 0) {
        persistData(LS_KEYS.savingsTransactions, savingsTransactions);
        logChange(null, 'Savings Monthly Closing', { processedCount });
        showToast(`Processed interest for ${processedCount} accounts.`, 'success');
    } else {
        showToast('No accounts were eligible for interest payout.', 'info');
    }

    if (accountsUpdated) {
        persistData(LS_KEYS.savingsAccounts, savingsAccounts);
        showToast('Some term-based accounts have matured and were converted to regular accounts.', 'info');
    }

    if(processedCount > 0 || accountsUpdated) {
        renderSavingsAccountsTable();
        renderSavingsDashboard();
        if(currentSavingsAccount) {
            renderSavingsTransactions();
            selectSavingsAccount(currentSavingsAccount.id);
        }
    }
}
// ===================== STATEMENT MODAL FUNCTIONS (NEW) =====================
function openStatementModal() {
    if (!currentSavingsAccount) {
        showToast('No account selected.', 'error');
        return;
    }
    const customer = getCustomer(currentSavingsAccount.customerId);
    document.getElementById('stmtCustomerName').textContent = customer.name;
    document.getElementById('stmtAccountId').textContent = currentSavingsAccount.id;
    document.getElementById('stmtAccountType').textContent = currentSavingsAccount.type.replace(/_/g, ' ');
    document.getElementById('stmtInterestRate').textContent = `${currentSavingsAccount.interestRate}% per year`;

    const tbody = document.getElementById('statementTableBody');
    tbody.innerHTML = '';
    const transactions = savingsTransactions[currentSavingsAccount.id] || [];
    let runningBalance = 0;

    transactions.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(tx => {
        const tr = document.createElement('tr');
        const deposit = tx.type === 'deposit' || tx.type === 'interest' ? tx.amount : 0;
        const withdrawal = tx.type === 'withdrawal' ? tx.amount : 0;
        runningBalance += deposit - withdrawal;
        tr.innerHTML = `
            <td>${formatDateDMY(tx.date)}</td>
            <td>${tx.type === 'interest' ? 'Monthly Interest' : 'Transaction'}</td>
            <td class="right">${withdrawal > 0 ? fmtMoney(withdrawal, 'USD') : ''}</td>
            <td class="right">${deposit > 0 ? fmtMoney(deposit, 'USD') : ''}</td>
            <td class="right">${fmtMoney(runningBalance, 'USD')}</td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('stmtClosingBalance').textContent = fmtMoney(runningBalance, 'USD');
    document.getElementById('statementModal').style.display = 'flex';
}

function closeStatementModal() {
    document.getElementById('statementModal').style.display = 'none';
}

function printStatement() {
    const printArea = document.getElementById('statementPrintArea');
    if (!printArea) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write('<html><head><title>Print Statement</title>');
    printWindow.document.write('<link rel="stylesheet" href="styles.css">');
    printWindow.document.write('<style>body { margin: 20px; } .modal-content { border: none; box-shadow: none; } #statementActions { display: none; } table { font-size: 11px; } </style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(printArea.innerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        printWindow.close();
    }, 250);
}

// ===================== CUSTOMER PROFILE TAB (FIX) =====================
function renderCustomerProfile() {
    const customerId = document.getElementById('customerProfileSelect').value;
    const contentDiv = document.getElementById('customerProfileContent');
    
    if (!customerId) {
        contentDiv.style.display = 'none';
        return;
    }

    const customer = getCustomer(customerId);
    if (!customer || !customer.id) {
        contentDiv.style.display = 'none';
        return;
    }
    
    contentDiv.style.display = 'grid';

    // Populate details
    document.getElementById('profileAvatarPreview').src = customer.avatar || DEFAULT_AVATAR_SRC;
    document.getElementById('profileDetailName').textContent = customer.name;
    document.getElementById('profileDetailGender').textContent = customer.gender;
    document.getElementById('profileDetailPhone').textContent = customer.phone || 'N/A';
    document.getElementById('profileDetailAddress').textContent = `${customer.village}, ${customer.commune}, ${customer.district}, ${customer.province}`;
    document.getElementById('profileDetailCreated').textContent = formatDateDMY(customer.createdAt);
    const statusText = customer.isBlacklisted ? 'Blacklisted' : 'Active';
    const statusClass = customer.isBlacklisted ? 'unpaid' : 'paid';
    document.getElementById('profileDetailStatus').innerHTML = `<span class="status-badge status-${statusClass}">${statusText}</span>`;

    // Populate loans table
    const loansBody = document.getElementById('profileLoansTableBody');
    loansBody.innerHTML = '';
    const customerLoans = loans.filter(l => l.customerId === customerId);
    if (customerLoans.length > 0) {
        customerLoans.forEach(loan => {
            const statusInfo = getLoanComputedStatus(loan);
            const schedule = buildSchedule(loan);
            const remaining = schedule.reduce((sum, inst) => sum + (inst.remainingAmount || 0), 0);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${loan.loanId}</td>
                <td class="right">${fmtMoney(loan.loanAmount, loan.currency)}</td>
                <td>${formatDateDMY(loan.loanDate)}</td>
                <td class="right">${fmtMoney(remaining, loan.currency)}</td>
                <td class="status-cell"><span class="status-badge status-${statusInfo.key}">${statusInfo.text}</span></td>
            `;
            loansBody.appendChild(tr);
        });
    } else {
        loansBody.innerHTML = `<tr><td colspan="5" class="center">No loans found.</td></tr>`;
    }

    // Populate savings table
    const savingsBody = document.getElementById('profileSavingsTableBody');
    savingsBody.innerHTML = '';
    const customerSavings = savingsAccounts.filter(s => s.customerId === customerId);
    if (customerSavings.length > 0) {
        customerSavings.forEach(acc => {
            const balance = calculateAccountBalance(acc.id);
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${acc.id}</td>
                <td>${acc.type.replace(/_/g, ' ')}</td>
                <td class="right">${acc.interestRate}%</td>
                <td class="right">${fmtMoney(balance, 'USD')}</td>
                <td class="status-cell"><span class="status-badge status-${acc.status === 'active' ? 'active' : 'unpaid'}">${acc.status}</span></td>
            `;
            savingsBody.appendChild(tr);
        });
    } else {
        savingsBody.innerHTML = `<tr><td colspan="5" class="center">No savings accounts found.</td></tr>`;
    }
    
    renderCustomerDocuments(customerId);
}

function handleProfileAvatarUpload(event) {
    const customerId = document.getElementById('customerProfileSelect').value;
    if (!customerId) {
        showToast('Please select a customer first.', 'error');
        return;
    }
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('profileAvatarPreview').src = e.target.result;
            const customerIndex = customers.findIndex(c => c.id === customerId);
            if (customerIndex > -1) {
                customers[customerIndex].avatar = e.target.result;
                persistData(LS_KEYS.customers, customers);
                showToast('Avatar updated.', 'success');
            }
        };
        reader.readAsDataURL(file);
    }
}

function handleCustomerDocumentUpload(event) {
    if (!attachmentDB) { showToast("Attachment database not available.", "error"); return; }
    const customerId = document.getElementById('customerProfileSelect').value;
    if (!customerId) { showToast("Please select a customer before uploading.", "error"); return; }
    
    const files = event.target.files;
    const transaction = attachmentDB.transaction(["customer_files"], "readwrite");
    const objectStore = transaction.objectStore("customer_files");
    
    for (const file of files) {
        objectStore.add({ customerId: customerId, fileName: file.name, fileType: file.type, data: file });
    }
    
    transaction.oncomplete = () => {
        renderCustomerDocuments(customerId);
        document.getElementById('customerDocumentInput').value = "";
    };
    transaction.onerror = (event) => console.error('Error adding document:', event.target.error);
}

function renderCustomerDocuments(customerId) {
    const listDiv = document.getElementById('customerDocumentList');
    listDiv.innerHTML = '';
    if (!customerId || !attachmentDB) return;

    const objectStore = attachmentDB.transaction("customer_files").objectStore("customer_files");
    const request = objectStore.index("customerId").getAll(customerId);
    
    request.onsuccess = () => {
        const files = request.result;
        if (files.length === 0) {
            listDiv.innerHTML = '<p style="font-size:12px;color:#777;text-align:center;">No documents attached.</p>';
        } else {
            files.forEach(file => {
                const item = document.createElement('div');
                item.className = 'attachment-item';
                item.innerHTML = `<span><i class="fas fa-file"></i> ${file.fileName}</span><div>
                    <button class="btn btn-info btn-sm" onclick="viewCustomerDocument(${file.id})"><i class="fas fa-eye"></i></button>
                    <button class="btn btn-danger btn-sm" style="margin-left:4px;" onclick="deleteCustomerDocument(${file.id}, '${customerId}')"><i class="fas fa-trash-alt"></i></button>
                </div>`;
                listDiv.appendChild(item);
            });
        }
    };
}

function viewCustomerDocument(fileId) {
    if (!attachmentDB) return;
    attachmentDB.transaction("customer_files").objectStore("customer_files").get(fileId).onsuccess = (e) => {
        if (e.target.result && e.target.result.data) {
            window.open(URL.createObjectURL(e.target.result.data), '_blank');
        }
    };
}

function deleteCustomerDocument(fileId, customerId) {
    if (!attachmentDB) return;
    if (confirm("Are you sure you want to delete this document?")) {
        const transaction = attachmentDB.transaction(["customer_files"], "readwrite");
        transaction.objectStore("customer_files").delete(fileId);
        transaction.oncomplete = () => renderCustomerDocuments(customerId);
    }
}


// ===================== ADMIN FUNCTIONS (Holidays, Products, etc.) =====================
function saveHoliday(e) {
    e.preventDefault();
    const id = document.getElementById('holidayId').value;
    const date = document.getElementById('holidayDate').value;
    const name = document.getElementById('holidayName').value.trim();

    if (!date || !name) {
        showToast('Please provide both date and name.', 'error');
        return;
    }

    if (id) { // Editing
        const index = holidays.findIndex(h => h.id === id);
        if (index > -1) {
            holidays[index] = { id, date, name };
        }
    } else { // Adding new
        if (holidays.some(h => h.date === date)) {
            showToast('A holiday for this date already exists.', 'error');
            return;
        }
        holidays.push({ id: 'HOL-' + Date.now(), date, name });
    }

    persistData(LS_KEYS.holidays, holidays);
    renderHolidaysTable();
    clearHolidayForm();
}

function renderHolidaysTable() {
    const tbody = document.getElementById('holidaysTableBody');
    tbody.innerHTML = '';
    holidays.sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(h => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formatDateDMY(h.date)}</td>
            <td>${h.name}</td>
            <td class="actions">
                <button class="btn btn-sm btn-info" onclick="editHoliday('${h.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn btn-sm btn-danger" onclick="deleteHoliday('${h.id}')"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function editHoliday(id) {
    const holiday = holidays.find(h => h.id === id);
    if (holiday) {
        document.getElementById('holidayId').value = holiday.id;
        document.getElementById('holidayDate').value = holiday.date;
        document.getElementById('holidayName').value = holiday.name;
    }
}

function deleteHoliday(id) {
    if (confirm('Are you sure you want to delete this holiday?')) {
        holidays = holidays.filter(h => h.id !== id);
        persistData(LS_KEYS.holidays, holidays);
        renderHolidaysTable();
    }
}

function clearHolidayForm() {
    document.getElementById('holidayForm').reset();
    document.getElementById('holidayId').value = '';
}

function saveLoanProduct(e) {
    e.preventDefault();
    const name = document.getElementById('productName').value.trim();
    const interestRate = parseFloat(document.getElementById('productInterestRate').value);
    const loanTerm = parseInt(document.getElementById('productLoanTerm').value);
    const paymentMethod = document.getElementById('productPaymentMethod').value;
    
    if (name && interestRate >= 0 && loanTerm > 0) {
        loanProducts.push({ id: 'PROD-' + Date.now(), name, interestRate, loanTerm, paymentMethod });
        persistData(LS_KEYS.loanProducts, loanProducts);
        renderLoanProductsTable();
        populateLoanProductDropdown();
        e.target.reset();
    } else {
        showToast('Please fill all fields correctly.', 'error');
    }
}

function renderLoanProductsTable() {
    const tbody = document.getElementById('loanProductsTableBody');
    tbody.innerHTML = '';
    loanProducts.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${p.name}</td>
            <td>${p.interestRate}%</td>
            <td>${p.loanTerm} months</td>
            <td>${p.paymentMethod}</td>
            <td class="actions"><button class="btn btn-sm btn-danger" onclick="deleteLoanProduct('${p.id}')"><i class="fas fa-trash-alt"></i></button></td>
        `;
        tbody.appendChild(tr);
    });
}

function deleteLoanProduct(id) {
    if (confirm('Are you sure? This will not affect existing loans.')) {
        loanProducts = loanProducts.filter(p => p.id !== id);
        persistData(LS_KEYS.loanProducts, loanProducts);
        renderLoanProductsTable();
        populateLoanProductDropdown();
    }
}

// ===================== EXPENSES FUNCTIONS =====================
function saveExpense(e) {
    e.preventDefault();
    const expenseId = document.getElementById('expenseId').value;
    const expenseData = {
        id: expenseId || 'EXP-' + Date.now(),
        date: document.getElementById('expenseDate').value,
        category: document.getElementById('expenseCategory').value,
        description: document.getElementById('expenseDescription').value.trim(),
        amount: parseFloat(document.getElementById('expenseAmount').value),
        currency: document.getElementById('expenseCurrency').value,
        user: currentUser.username
    };

    if (!expenseData.date || !expenseData.category || !expenseData.amount) {
        showToast('Please fill in date, category, and amount.', 'error');
        return;
    }

    if (expenseId) {
        const index = expenses.findIndex(ex => ex.id === expenseId);
        if (index > -1) expenses[index] = expenseData;
    } else {
        expenses.push(expenseData);
    }
    
    persistData(LS_KEYS.expenses, expenses);
    logChange(null, 'Expense Action', { action: expenseId ? 'Update' : 'Create', expenseId: expenseData.id });
    renderExpensesTable();
    clearExpenseForm();
}

function renderExpensesTable() {
    const tbody = document.getElementById('expensesTableBody');
    const totalEl = document.getElementById('totalExpenses');
    tbody.innerHTML = '';
    let totalUSD = 0;

    expenses.sort((a,b) => new Date(b.date) - new Date(a.date)).forEach(ex => {
        const tr = document.createElement('tr');
        const amountInUSD = convertCurrency(ex.amount, ex.currency, 'USD');
        totalUSD += amountInUSD;
        tr.innerHTML = `
            <td>${formatDateDMY(ex.date)}</td>
            <td>${ex.category}</td>
            <td>${ex.description}</td>
            <td class="right">${fmtMoney(ex.amount, ex.currency)}</td>
            <td>${getOfficerFullName(ex.user)}</td>
            <td class="actions">
                <button class="btn btn-sm btn-info" onclick="editExpense('${ex.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn btn-sm btn-danger" onclick="deleteExpense('${ex.id}')"><i class="fas fa-trash-alt"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    totalEl.textContent = fmtMoney(totalUSD, 'USD');
}

function editExpense(id) {
    const expense = expenses.find(ex => ex.id === id);
    if (expense) {
        document.getElementById('expenseId').value = expense.id;
        document.getElementById('expenseDate').value = expense.date;
        document.getElementById('expenseCategory').value = expense.category;
        document.getElementById('expenseDescription').value = expense.description;
        document.getElementById('expenseAmount').value = expense.amount;
        document.getElementById('expenseCurrency').value = expense.currency;
        document.getElementById('expenseFormTitle').innerHTML = '<i class="fas fa-edit"></i> កែប្រែចំណាយ';
    }
}

function deleteExpense(id) {
    if (confirm('Are you sure you want to delete this expense?')) {
        expenses = expenses.filter(ex => ex.id !== id);
        persistData(LS_KEYS.expenses, expenses);
        logChange(null, 'Expense Action', { action: 'Delete', expenseId: id });
        renderExpensesTable();
    }
}

function clearExpenseForm() {
    document.getElementById('expenseForm').reset();
    document.getElementById('expenseId').value = '';
    document.getElementById('expenseFormTitle').innerHTML = '<i class="fas fa-plus-circle"></i> បន្ថែមចំណាយថ្មី';
}

// ===================== ADMIN SETTINGS FUNCTIONS =====================
function renderExpenseCategories() {
    const container = document.getElementById('expenseCategoryList');
    container.innerHTML = '';
    appSettings.expenseCategories.forEach(cat => {
        container.innerHTML += `<div class="attachment-item">${cat} <button class="btn btn-danger btn-sm" onclick="deleteExpenseCategory('${cat}')"><i class="fas fa-trash-alt"></i></button></div>`;
    });
}

function saveExpenseCategory(e) {
    e.preventDefault();
    const newCat = document.getElementById('expenseCategoryName').value.trim();
    if (newCat && !appSettings.expenseCategories.includes(newCat)) {
        appSettings.expenseCategories.push(newCat);
        persistData(LS_KEYS.appSettings, appSettings);
        renderExpenseCategories();
        populateExpenseCategoryDropdown();
        document.getElementById('expenseCategoryName').value = '';
    }
}

function deleteExpenseCategory(categoryName) {
    if (confirm(`Are you sure you want to delete category "${categoryName}"?`)) {
        appSettings.expenseCategories = appSettings.expenseCategories.filter(c => c !== categoryName);
        persistData(LS_KEYS.appSettings, appSettings);
        renderExpenseCategories();
        populateExpenseCategoryDropdown();
    }
}

function renderMessageTemplates() {
    const container = document.getElementById('messageTemplateList');
    container.innerHTML = '';
    appSettings.messageTemplates.forEach(tpl => {
        container.innerHTML += `<div class="attachment-item"><strong>${tpl.name}</strong> <div><button class="btn btn-sm btn-info" onclick="editMessageTemplate('${tpl.id}')"><i class="fas fa-edit"></i></button> <button class="btn btn-sm btn-danger" onclick="deleteMessageTemplate('${tpl.id}')"><i class="fas fa-trash-alt"></i></button></div></div>`;
    });
}

function saveMessageTemplate(e) {
    e.preventDefault();
    const id = document.getElementById('templateId').value;
    const name = document.getElementById('templateName').value.trim();
    const content = document.getElementById('templateContent').value.trim();

    if (!name || !content) {
        showToast('Please provide a name and content for the template.', 'error');
        return;
    }

    if (id) {
        const index = appSettings.messageTemplates.findIndex(t => t.id === id);
        if (index > -1) {
            appSettings.messageTemplates[index] = { id, name, content };
        }
    } else {
        appSettings.messageTemplates.push({ id: 'tpl-' + Date.now(), name, content });
    }

    persistData(LS_KEYS.appSettings, appSettings);
    renderMessageTemplates();
    clearTemplateForm();
}

function editMessageTemplate(id) {
    const tpl = appSettings.messageTemplates.find(t => t.id === id);
    if (tpl) {
        document.getElementById('templateId').value = tpl.id;
        document.getElementById('templateName').value = tpl.name;
        document.getElementById('templateContent').value = tpl.content;
    }
}

function deleteMessageTemplate(id) {
    if(confirm('Are you sure you want to delete this message template?')) {
        appSettings.messageTemplates = appSettings.messageTemplates.filter(t => t.id !== id);
        persistData(LS_KEYS.appSettings, appSettings);
        renderMessageTemplates();
    }
}

function clearTemplateForm() {
    document.getElementById('messageTemplateForm').reset();
    document.getElementById('templateId').value = '';
}

function generateMessage() {
    if (!currentLoan) return;

    const templateId = document.getElementById('messageTemplateSelect').value;
    const template = appSettings.messageTemplates.find(t => t.id === templateId);
    if (!template) {
        document.getElementById('generatedMessage').value = '';
        return;
    }

    const customer = getCustomer(currentLoan.customerId);
    const schedule = buildSchedule(currentLoan);
    const nextUnpaid = schedule.find(inst => inst.status !== 'paid');

    let message = template.content;
    message = message.replace(/\[CustomerName\]/g, customer.name);
    message = message.replace(/\[LoanID\]/g, currentLoan.loanId);
    if (nextUnpaid) {
        message = message.replace(/\[DueDate\]/g, formatDateDMY(nextUnpaid.date));
        message = message.replace(/\[RemainingAmount\]/g, fmtMoney(nextUnpaid.remainingAmount, currentLoan.currency));
        message = message.replace(/\[InstallmentNumber\]/g, nextUnpaid.index);
    }

    document.getElementById('generatedMessage').value = message;
}

function openMessageModal() {
    const select = document.getElementById('messageTemplateSelect');
    select.innerHTML = '<option value="">-- Select Template --</option>';
    appSettings.messageTemplates.forEach(tpl => {
        select.innerHTML += `<option value="${tpl.id}">${tpl.name}</option>`;
    });
    document.getElementById('generatedMessage').value = '';
    document.getElementById('messageModal').style.display = 'flex';
}

function closeMessageModal() {
    document.getElementById('messageModal').style.display = 'none';
}

function copyMessage() {
    const message = document.getElementById('generatedMessage').value;
    navigator.clipboard.writeText(message).then(() => {
        showToast('Message copied to clipboard!', 'success');
    }, () => {
        showToast('Failed to copy message.', 'error');
    });
}

// ===================== P&L Report =====================
function generatePlReport() {
    const startDate = document.getElementById('plStartDate').value;
    const endDate = document.getElementById('plEndDate').value;
    if (!startDate || !endDate) {
        showToast('Please select a start and end date.', 'error');
        return;
    }

    const start = parseDate(startDate);
    const end = parseDate(endDate);

    let income = { interest: 0, late: 0, penalty: 0, service: 0 };
    let totalExpenses = 0;

    // Calculate Income from all payments within the date range
    for (const key in payments) {
        payments[key].forEach(p => {
            const paymentDate = parseDate(p.date);
            if (paymentDate >= start && paymentDate <= end) {
                const [loanId, installmentIndex] = key.split('-');
                const loan = loans.find(l => l.loanId === loanId);
                const inst = buildSchedule(loan).find(i => i.index == installmentIndex);

                if (loan && inst) {
                    let remainingPayment = p.amount;
                    const allocate = (amountDue) => {
                        const paid = Math.min(remainingPayment, amountDue);
                        remainingPayment -= paid;
                        return convertCurrency(paid, loan.currency, 'USD');
                    };
                    
                    income.penalty += allocate(inst.penalty);
                    income.late += allocate(inst.lateInterest);
                    income.service += allocate(inst.serviceFee + inst.adminFee + inst.insuranceFee);
                    income.interest += allocate(inst.interest);
                }
            }
        });
    }

    // Calculate Expenses
    expenses.forEach(ex => {
        const expenseDate = parseDate(ex.date);
        if (expenseDate >= start && expenseDate <= end) {
            totalExpenses += convertCurrency(ex.amount, ex.currency, 'USD');
        }
    });

    const totalIncome = income.interest + income.late + income.penalty + income.service;
    const netResult = totalIncome - totalExpenses;

    document.getElementById('plIncomeInterest').textContent = fmtMoney(income.interest, 'USD');
    document.getElementById('plIncomeLate').textContent = fmtMoney(income.late, 'USD');
    document.getElementById('plIncomePenalty').textContent = fmtMoney(income.penalty, 'USD');
    document.getElementById('plIncomeService').textContent = fmtMoney(income.service, 'USD');
    document.getElementById('plTotalIncome').textContent = fmtMoney(totalIncome, 'USD');
    document.getElementById('plTotalExpenses').textContent = fmtMoney(totalExpenses, 'USD');
    
    const resultEl = document.getElementById('plNetResult');
    resultEl.textContent = fmtMoney(netResult, 'USD');
    resultEl.style.color = netResult >= 0 ? 'var(--success)' : 'var(--danger)';

    document.getElementById('plReportResult').style.display = 'block';
}

// ===================== MAP FUNCTIONS =====================
function initMap() {
    if (mapInstance) {
        setTimeout(() => mapInstance.invalidateSize(), 10);
        return;
    }
    mapInstance = L.map('map').setView([11.5564, 104.9282], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(mapInstance);

    const loansWithCoords = loans.filter(l => l.latitude && l.longitude && !isNaN(parseFloat(l.latitude)) && !isNaN(parseFloat(l.longitude)));
    if (loansWithCoords.length === 0) return;

    const markers = L.markerClusterGroup();
    loansWithCoords.forEach(loan => {
        const customer = getCustomer(loan.customerId);
        const lat = parseFloat(loan.latitude);
        const lon = parseFloat(loan.longitude);
        const marker = L.marker([lat, lon]);
        const popupContent = `<b>Loan ID:</b> ${loan.loanId}<br><b>Customer:</b> ${customer.name}<br><b>Amount:</b> ${fmtMoney(loan.loanAmount, loan.currency)}<br><a href="#" onclick="viewLoanFromMap('${loan.loanId}')" style="margin-top:5px;display:inline-block;">View Details</a>`;
        marker.bindPopup(popupContent);
        markers.addLayer(marker);
    });
    mapInstance.addLayer(markers);
}

function viewLoanFromMap(loanId) {
    switchTab('loans');
    loadLoan(loanId);
}

// ===================== DASHBOARD, ANALYSIS & REPORTS =====================

function getDateRange(filterValue) {
    const now = new Date();
    let start = new Date(now.getFullYear(), now.getMonth(), 1);
    let end = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    switch (filterValue) {
        case 'this_month':
            break;
        case 'last_month':
            start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            end = new Date(now.getFullYear(), now.getMonth(), 0);
            break;
        case 'this_quarter':
            const quarter = Math.floor(now.getMonth() / 3);
            start = new Date(now.getFullYear(), quarter * 3, 1);
            end = new Date(now.getFullYear(), quarter * 3 + 3, 0);
            break;
        case 'this_year':
            start = new Date(now.getFullYear(), 0, 1);
            end = new Date(now.getFullYear(), 11, 31);
            break;
        default: // 'all'
            return { start: null, end: null };
    }
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
}


function renderDashboard() {
    // === Main Metrics (Active Loans) ===
    const activeLoans = loans.filter(l => ['active', 'overdue'].includes(getLoanComputedStatus(l).key));
    let totalActiveAmountUSD = 0;
    let totalExpectedInterestUSD = 0;
    let totalLateInterestUSD = 0;

    activeLoans.forEach(loan => {
        totalActiveAmountUSD += convertCurrency(loan.loanAmount, loan.currency, 'USD');
        const schedule = buildSchedule(loan);
        schedule.forEach(inst => {
            totalExpectedInterestUSD += convertCurrency(inst.interest, loan.currency, 'USD');
            totalLateInterestUSD += convertCurrency(inst.lateInterest, loan.currency, 'USD');
        });
    });

    document.getElementById('totalLoans').textContent = activeLoans.length;
    document.getElementById('totalLoanAmount').textContent = fmtMoney(totalActiveAmountUSD, 'USD');
    document.getElementById('totalExpectedInterest').textContent = fmtMoney(totalExpectedInterestUSD, 'USD');
    document.getElementById('totalLateInterest').textContent = fmtMoney(totalLateInterestUSD, 'USD');

    // === Date-Filtered Metrics ===
    const range = getDateRange(document.getElementById('dashboardDateRange').value);
    let newLoansCount = 0;
    let disbursedAmountUSD = 0;
    let collectedAmountUSD = 0;

    const filteredLoans = range.start ? loans.filter(l => parseDate(l.loanDate) >= range.start && parseDate(l.loanDate) <= range.end) : loans;
    newLoansCount = filteredLoans.length;
    disbursedAmountUSD = filteredLoans.reduce((sum, l) => sum + convertCurrency(l.loanAmount, l.currency, 'USD'), 0);

    for (const key in payments) {
        payments[key].forEach(p => {
            const paymentDate = parseDate(p.date);
            if (!range.start || (paymentDate >= range.start && paymentDate <= range.end)) {
                const loan = loans.find(l => l.loanId === key.split('-')[0]);
                if (loan) {
                    collectedAmountUSD += convertCurrency(p.amount, loan.currency, 'USD');
                }
            }
        });
    }

    document.getElementById('db_new_loans').textContent = newLoansCount;
    document.getElementById('db_disbursed').textContent = fmtMoney(disbursedAmountUSD, 'USD');
    document.getElementById('db_collected').textContent = fmtMoney(collectedAmountUSD, 'USD');

    // === Late Loans Table ===
    const lateLoans = loans.filter(l => getLoanComputedStatus(l).key === 'overdue').slice(0, 10);
    const lateLoansBody = document.getElementById('lateLoansTableBody');
    lateLoansBody.innerHTML = '';
    lateLoans.forEach((loan, index) => {
        const schedule = buildSchedule(loan);
        const lateInstallments = schedule.filter(i => i.status === 'overdue');
        const lateInterest = lateInstallments.reduce((sum, i) => sum + i.lateInterest, 0);
        const customer = getCustomer(loan.customerId);
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${loan.loanId}</td>
            <td>${customer.name}</td>
            <td>${lateInstallments.length}</td>
            <td class="right">${fmtMoney(lateInterest, loan.currency)}</td>
            <td>${formatDateDMY(loan.loanDate)}</td>
        `;
        lateLoansBody.appendChild(tr);
    });

    // === Ending Loans Table ===
    const endingLoansBody = document.getElementById('endingLoansTableBody');
    endingLoansBody.innerHTML = '';
    const thirtyDaysFromNow = addDays(new Date(), 30);
    const today = new Date();
    activeLoans.forEach((loan) => {
        const schedule = buildSchedule(loan);
        if (schedule.length > 0) {
            const lastDate = parseDate(schedule[schedule.length - 1].date);
            if (lastDate <= thirtyDaysFromNow && lastDate >= today) {
                const remainingPrincipal = schedule.reduce((sum, i) => (i.status !== 'paid') ? sum + i.principal : sum, 0);
                const daysRemaining = Math.ceil((lastDate - today) / (1000 * 60 * 60 * 24));
                const customer = getCustomer(loan.customerId);
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${endingLoansBody.children.length + 1}</td>
                    <td>${loan.loanId}</td>
                    <td>${customer.name}</td>
                    <td class="right">${fmtMoney(remainingPrincipal, loan.currency)}</td>
                    <td>${formatDateDMY(lastDate)}</td>
                    <td>${daysRemaining}</td>
                `;
                endingLoansBody.appendChild(tr);
            }
        }
    });
}

function renderAnalysisCharts() {
    Object.values(charts).forEach(chart => chart.destroy());

    const activeLoans = loans.filter(l => ['active', 'overdue'].includes(getLoanComputedStatus(l).key));
    
    // --- Average Metrics ---
    const totalAmount = activeLoans.reduce((sum, l) => sum + convertCurrency(l.loanAmount, l.currency, 'USD'), 0);
    const totalInterestRate = activeLoans.reduce((sum, l) => sum + Number(l.interestRate), 0);
    const totalTerm = activeLoans.reduce((sum, l) => sum + Number(l.loanTerm), 0);
    document.getElementById('avgLoanAmount').textContent = fmtMoney(activeLoans.length > 0 ? totalAmount / activeLoans.length : 0, 'USD');
    document.getElementById('avgInterestRate').textContent = (activeLoans.length > 0 ? totalInterestRate / activeLoans.length : 0).toFixed(2) + '%';
    document.getElementById('avgLoanTerm').textContent = (activeLoans.length > 0 ? totalTerm / activeLoans.length : 0).toFixed(1) + ' ខែ';
    
    // --- Loan Status Chart ---
    const statusCounts = loans.reduce((acc, loan) => {
        const status = getLoanComputedStatus(loan).key;
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {});
    charts.loanStatusChart = new Chart(document.getElementById('loanStatusChart'), {
        type: 'doughnut',
        data: {
            labels: Object.keys(statusCounts),
            datasets: [{ data: Object.values(statusCounts), backgroundColor: ['#28a745', '#ffc107', '#007bff', '#dc3545', '#6c757d', '#17a2b8', '#343a40'] }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    // --- Loans by Province Chart ---
    const provinceData = activeLoans.reduce((acc, loan) => {
        const customer = getCustomer(loan.customerId);
        const province = customer.province || 'Unknown';
        acc[province] = (acc[province] || 0) + convertCurrency(loan.loanAmount, loan.currency, 'USD');
        return acc;
    }, {});
    charts.loansByProvinceChart = new Chart(document.getElementById('loansByProvinceChart'), {
        type: 'bar',
        data: {
            labels: Object.keys(provinceData),
            datasets: [{ label: 'Total Loan Amount (USD)', data: Object.values(provinceData), backgroundColor: '#17a2b8' }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });

    // --- Monthly Trends Chart ---
    const monthlyData = Array(12).fill(0);
    const now = new Date();
    loans.forEach(loan => {
        const loanDate = parseDate(loan.loanDate);
        const monthsAgo = (now.getFullYear() - loanDate.getFullYear()) * 12 + (now.getMonth() - loanDate.getMonth());
        if (monthsAgo >= 0 && monthsAgo < 12) {
            monthlyData[11 - monthsAgo] += convertCurrency(loan.loanAmount, loan.currency, 'USD');
        }
    });
    const monthLabels = Array.from({length: 12}, (_, i) => {
        const d = new Date();
        d.setMonth(now.getMonth() - (11 - i));
        return d.toLocaleString('default', { month: 'short' });
    });
    charts.monthlyTrendsChart = new Chart(document.getElementById('monthlyTrendsChart'), {
        type: 'line',
        data: {
            labels: monthLabels,
            datasets: [{ label: 'Disbursed Amount (USD)', data: monthlyData, borderColor: '#6f42c1', tension: 0.1 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
    
    // --- Officer Performance Table ---
    renderOfficerPerformance();
    // --- PAR Report ---
    renderParReport();
    
    // Update theme for newly created charts
    initTheme();
}

function renderOfficerPerformance() {
    const tbody = document.getElementById('officerPerformanceBody');
    const tfoot = document.getElementById('officerPerformanceFoot');
    tbody.innerHTML = '';
    tfoot.innerHTML = '';

    const users = getUsers().filter(u => u.role === 'officer' || u.role === 'manager' || u.role === 'admin');
    let grandTotalLoans = 0;
    let grandTotalAmount = 0;
    let grandTotalOverdue = 0;

    users.forEach(user => {
        const officerLoans = loans.filter(l => l.creditOfficer === user.username && ['active', 'overdue'].includes(getLoanComputedStatus(l).key));
        if (officerLoans.length === 0) return;

        const totalLoans = officerLoans.length;
        const totalAmount = officerLoans.reduce((sum, l) => sum + convertCurrency(l.loanAmount, l.currency, 'USD'), 0);
        const overdueLoans = officerLoans.filter(l => getLoanComputedStatus(l).key === 'overdue').length;
        const overdueRate = totalLoans > 0 ? (overdueLoans / totalLoans * 100).toFixed(2) : 0;

        grandTotalLoans += totalLoans;
        grandTotalAmount += totalAmount;
        grandTotalOverdue += overdueLoans;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${user.fullName}</td>
            <td class="right">${totalLoans}</td>
            <td class="right">${fmtMoney(totalAmount, 'USD')}</td>
            <td class="right">${overdueRate}%</td>
        `;
        tbody.appendChild(tr);
    });

    const grandOverdueRate = grandTotalLoans > 0 ? (grandTotalOverdue / grandTotalLoans * 100).toFixed(2) : 0;
    tfoot.innerHTML = `
        <tr class="summary-row">
            <td><i class="fas fa-calculator"></i> Total</td>
            <td class="right">${grandTotalLoans}</td>
            <td class="right">${fmtMoney(grandTotalAmount, 'USD')}</td>
            <td class="right">${grandOverdueRate}%</td>
        </tr>
    `;
}

function renderParReport() {
    const container = document.getElementById('par-content');
    container.innerHTML = '';

    const today = new Date();
    let totalPortfolio = 0;
    const par = { '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };

    loans.filter(l => ['active', 'overdue'].includes(getLoanComputedStatus(l).key)).forEach(loan => {
        const schedule = buildSchedule(loan);
        let loanPrincipalRemaining = 0;
        let maxDaysLate = 0;

        schedule.forEach(inst => {
            if (inst.status !== 'paid') {
                const paidTowardsPrincipal = Math.max(0, inst.paidAmount - (inst.interest + inst.lateInterest + inst.penalty + inst.serviceFee + inst.adminFee + inst.insuranceFee));
                loanPrincipalRemaining += (inst.principal - paidTowardsPrincipal);
            }
            if (inst.daysLate > maxDaysLate) {
                maxDaysLate = inst.daysLate;
            }
        });

        const principalRemainingUSD = convertCurrency(loanPrincipalRemaining, loan.currency, 'USD');
        totalPortfolio += principalRemainingUSD;
        
        if (maxDaysLate > 0) {
            if (maxDaysLate <= 30) par['1-30'] += principalRemainingUSD;
            else if (maxDaysLate <= 60) par['31-60'] += principalRemainingUSD;
            else if (maxDaysLate <= 90) par['61-90'] += principalRemainingUSD;
            else par['90+'] += principalRemainingUSD;
        }
    });
    
    let parHtml = `<div class="par-item"><strong><i class="fas fa-wallet"></i> Total Active Portfolio:</strong> <span>${fmtMoney(totalPortfolio, 'USD')}</span></div>`;
    for (const range in par) {
        const amount = par[range];
        const percentage = totalPortfolio > 0 ? (amount / totalPortfolio * 100).toFixed(2) : 0;
        parHtml += `<div class="par-item"><span><i class="fas fa-calendar-alt"></i> PAR > ${range} days:</span> <span>${fmtMoney(amount, 'USD')} (${percentage}%)</span></div>`;
    }
    container.innerHTML = parHtml;
}

function renderCustomerReport() {
    const officer = document.getElementById('reportOfficerFilter').value;
    const province = document.getElementById('reportProvinceFilter').value;
    const district = document.getElementById('reportDistrictFilter').value;
    const status = document.getElementById('reportStatusFilter').value;
    
    let filteredLoans = [...loans];

    if (officer !== 'all') { filteredLoans = filteredLoans.filter(l => l.creditOfficer === officer); }
    if (province !== 'all') { filteredLoans = filteredLoans.filter(l => getCustomer(l.customerId).province === province); }
    if (district !== 'all') { filteredLoans = filteredLoans.filter(l => getCustomer(l.customerId).district === district); }
    if (status !== 'all') { filteredLoans = filteredLoans.filter(l => getLoanComputedStatus(l).key === status); }

    const tbody = document.getElementById('customerReportTableBody');
    tbody.innerHTML = '';
    let totalAmountUSD = 0;

    filteredLoans.forEach((loan, index) => {
        const customer = getCustomer(loan.customerId);
        const tr = document.createElement('tr');
        const statusInfo = getLoanComputedStatus(loan);
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${loan.loanId}</td>
            <td>${customer.name}</td>
            <td>${customer.gender}</td>
            <td>${customer.phone}</td>
            <td>${getOfficerFullName(loan.creditOfficer)}</td>
            <td>${customer.province}</td>
            <td>${customer.district}</td>
            <td class="right">${fmtMoney(loan.loanAmount, loan.currency)}</td>
            <td>${formatDateDMY(loan.loanDate)}</td>
            <td class="status-cell"><span class="status-badge status-${statusInfo.key}">${statusInfo.text}</span></td>
        `;
        tbody.appendChild(tr);
        totalAmountUSD += convertCurrency(loan.loanAmount, loan.currency, 'USD');
    });
    
    document.getElementById('customerReportTotalAmount').textContent = fmtMoney(totalAmountUSD, 'USD');
}

function resetCustomerFilters() {
    document.getElementById('reportOfficerFilter').value = 'all';
    document.getElementById('reportProvinceFilter').value = 'all';
    document.getElementById('reportDistrictFilter').value = 'all';
    document.getElementById('reportStatusFilter').value = 'all';
    renderCustomerReport();
}

function exportCustomerReportToExcel() {
    const table = document.getElementById('customerReportTable');
    const wb = XLSX.utils.table_to_book(table, {sheet: "Customer Report"});
    XLSX.writeFile(wb, 'Customer_Report.xlsx');
}

function generateFinancialReport() {
    const startDate = document.getElementById('reportStartDate').value;
    const endDate = document.getElementById('reportEndDate').value;
    const officer = document.getElementById('reportOfficer').value;

    if (!startDate || !endDate) {
        showToast('Please select a start and end date.', 'error');
        return;
    }

    const start = parseDate(startDate);
    const end = parseDate(endDate);
    end.setHours(23, 59, 59, 999);

    const reportData = [];
    const totals = { principal: 0, interest: 0, late: 0, penalty: 0, service: 0, total: 0 };

    const allPayments = [];
    for (const key in payments) {
        const [loanId, installmentIndex] = key.split('-');
        payments[key].forEach(p => allPayments.push({ ...p, loanId, installmentIndex }));
    }
    allPayments.sort((a, b) => new Date(a.ts) - new Date(b.ts));

    for (const p of allPayments) {
        const paymentDate = parseDate(p.date);
        if (paymentDate < start || paymentDate > end) continue;

        const loan = loans.find(l => l.loanId === p.loanId);
        if (!loan) continue;
        if (officer !== 'all' && loan.creditOfficer !== officer) continue;

        const inst = buildSchedule(loan).find(i => i.index == p.installmentIndex);
        if (!inst) continue;

        const paymentsForThisInstallment = payments[`${p.loanId}-${p.installmentIndex}`] || [];
        const amountPaidBeforeThisTx = paymentsForThisInstallment
            .filter(prevP => new Date(prevP.ts) < new Date(p.ts))
            .reduce((sum, prevP) => sum + prevP.amount, 0);

        let remainingAllocation = p.amount;
        
        const allocate = (totalDue, paidBefore) => {
            const outstanding = Math.max(0, totalDue - paidBefore);
            const paidNow = Math.min(remainingAllocation, outstanding);
            remainingAllocation -= paidNow;
            return paidNow;
        };
        
        const paidPenalty = allocate(inst.penalty, amountPaidBeforeThisTx);
        const paidLate = allocate(inst.lateInterest, Math.max(0, amountPaidBeforeThisTx - inst.penalty));
        const totalServiceFees = inst.serviceFee + inst.adminFee + inst.insuranceFee;
        const paidService = allocate(totalServiceFees, Math.max(0, amountPaidBeforeThisTx - inst.penalty - inst.lateInterest));
        const paidInterest = allocate(inst.interest, Math.max(0, amountPaidBeforeThisTx - inst.penalty - inst.lateInterest - totalServiceFees));
        const paidPrincipal = allocate(inst.principal, Math.max(0, amountPaidBeforeThisTx - inst.penalty - inst.lateInterest - totalServiceFees - inst.interest));
        
        const customer = getCustomer(loan.customerId);
        reportData.push({
            date: formatDateDMY(p.date), loanId: loan.loanId, customerName: customer.name,
            principal: paidPrincipal, interest: paidInterest, late: paidLate, penalty: paidPenalty, service: paidService,
            total: p.amount, officer: getOfficerFullName(loan.creditOfficer), currency: loan.currency
        });
    }

    const tbody = document.getElementById('financialReportTableBody');
    tbody.innerHTML = '';
    
    if (reportData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" class="center">No data for the selected criteria.</td></tr>`;
    } else {
        reportData.forEach((row, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index + 1}</td> <td>${row.date}</td> <td>${row.loanId}</td> <td>${row.customerName}</td>
                <td class="right">${fmtMoney(row.principal, row.currency)}</td> <td class="right">${fmtMoney(row.interest, row.currency)}</td>
                <td class="right">${fmtMoney(row.late, row.currency)}</td> <td class="right">${fmtMoney(row.penalty, row.currency)}</td>
                <td class="right">${fmtMoney(row.service, row.currency)}</td> <td class="right">${fmtMoney(row.total, row.currency)}</td>
                <td>${row.officer}</td>
            `;
            tbody.appendChild(tr);

            totals.principal += convertCurrency(row.principal, row.currency, 'USD');
            totals.interest += convertCurrency(row.interest, row.currency, 'USD');
            totals.late += convertCurrency(row.late, row.currency, 'USD');
            totals.penalty += convertCurrency(row.penalty, row.currency, 'USD');
            totals.service += convertCurrency(row.service, row.currency, 'USD');
            totals.total += convertCurrency(row.total, row.currency, 'USD');
        });
    }

    document.getElementById('reportPrincipal').textContent = fmtMoney(totals.principal, 'USD');
    document.getElementById('reportInterest').textContent = fmtMoney(totals.interest, 'USD');
    document.getElementById('reportLate').textContent = fmtMoney(totals.late, 'USD');
    document.getElementById('reportPenalty').textContent = fmtMoney(totals.penalty, 'USD');
    document.getElementById('reportService').textContent = fmtMoney(totals.service, 'USD');
    document.getElementById('reportTotal').textContent = fmtMoney(totals.total, 'USD');
    
    showToast('Financial report generated.', 'success');
}

function exportFinancialReport() {
    const table = document.getElementById('financialReportTable');
    if (!table || table.querySelector('tbody').children.length === 1 && table.querySelector('tbody').textContent.includes('No data')) {
        showToast('Please generate a report before exporting.', 'error');
        return;
    }
    const wb = XLSX.utils.table_to_book(table, { sheet: "Financial Report" });
    const startDate = document.getElementById('reportStartDate').value || 'start';
    const endDate = document.getElementById('reportEndDate').value || 'end';
    XLSX.writeFile(wb, `Financial_Report_${startDate}_to_${endDate}.xlsx`);
}

function printFinancialReport() {
    const table = document.getElementById('financialReportTable');
     if (!table || table.querySelector('tbody').children.length === 1 && table.querySelector('tbody').textContent.includes('No data')) {
        showToast('Please generate a report before printing.', 'error');
        return;
    }
    
    const startDate = document.getElementById('reportStartDate').value;
    const endDate = document.getElementById('reportEndDate').value;
    const officer = document.getElementById('reportOfficer').options[document.getElementById('reportOfficer').selectedIndex].text;

    const reportHeader = `
        <div style="text-align:center; margin-bottom: 20px;">
            <h2>Financial Report</h2>
            <p><strong>Date Range:</strong> ${formatDateDMY(startDate)} to ${formatDateDMY(endDate)}</p>
            <p><strong>Credit Officer:</strong> ${officer}</p>
        </div>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write('<html><head><title>Financial Report</title>');
    printWindow.document.write('<link rel="stylesheet" href="styles.css">');
    printWindow.document.write('<style>body { margin: 20px; font-family: "Noto Sans Khmer", Arial, sans-serif; } table { width: 100%; font-size: 10px; } .summary-row td { font-weight: bold; } .right { text-align: right; } </style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(reportHeader);
    printWindow.document.write(table.outerHTML);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    
    setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        printWindow.close();
    }, 250);
}

function generateAnnualReport() {
    const year = document.getElementById('annualReportYear').value;
    if (!year) {
        showToast('Please select a year.', 'error');
        return;
    }

    const monthlyData = Array.from({ length: 12 }, () => ({
        loanCount: 0,
        loanAmount: 0,
        interest: 0,
        late: 0,
        service: 0,
        totalRevenue: 0
    }));

    // Process new loans for the year
    loans.forEach(loan => {
        const loanDate = parseDate(loan.loanDate);
        if (loanDate.getFullYear() == year) {
            const month = loanDate.getMonth();
            monthlyData[month].loanCount++;
            monthlyData[month].loanAmount += convertCurrency(loan.loanAmount, loan.currency, 'USD');
        }
    });

    // Process payments for the year
    for (const key in payments) {
        payments[key].forEach(p => {
            const paymentDate = parseDate(p.date);
            if (paymentDate.getFullYear() == year) {
                const month = paymentDate.getMonth();
                const [loanId, installmentIndex] = key.split('-');
                const loan = loans.find(l => l.loanId === loanId);
                const inst = buildSchedule(loan).find(i => i.index == installmentIndex);

                if (loan && inst) {
                    const revenue = inst.interest + inst.lateInterest + inst.penalty + inst.serviceFee + inst.adminFee + inst.insuranceFee;
                    const revenueUSD = convertCurrency(revenue, loan.currency, 'USD');
                    monthlyData[month].totalRevenue += revenueUSD;
                    monthlyData[month].interest += convertCurrency(inst.interest, loan.currency, 'USD');
                    monthlyData[month].late += convertCurrency(inst.lateInterest, loan.currency, 'USD');
                    monthlyData[month].service += convertCurrency(inst.serviceFee + inst.adminFee + inst.insuranceFee + inst.penalty, loan.currency, 'USD');
                }
            }
        });
    }

    const tbody = document.getElementById('annualReportTableBody');
    tbody.innerHTML = '';
    const monthLabels = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    const totals = { loanCount: 0, loanAmount: 0, interest: 0, late: 0, service: 0, totalRevenue: 0 };

    monthlyData.forEach((data, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${monthLabels[index]}</td>
            <td class="right">${data.loanCount}</td>
            <td class="right">${fmtMoney(data.loanAmount, 'USD')}</td>
            <td class="right">${fmtMoney(data.interest, 'USD')}</td>
            <td class="right">${fmtMoney(data.late, 'USD')}</td>
            <td class="right">${fmtMoney(data.service, 'USD')}</td>
            <td class="right">${fmtMoney(data.totalRevenue, 'USD')}</td>
        `;
        tbody.appendChild(tr);
        Object.keys(totals).forEach(key => totals[key] += data[key]);
    });

    document.getElementById('annualLoanCount').textContent = totals.loanCount;
    document.getElementById('annualLoanAmount').textContent = fmtMoney(totals.loanAmount, 'USD');
    document.getElementById('annualInterest').textContent = fmtMoney(totals.interest, 'USD');
    document.getElementById('annualLate').textContent = fmtMoney(totals.late, 'USD');
    document.getElementById('annualService').textContent = fmtMoney(totals.service, 'USD');
    document.getElementById('annualTotal').textContent = fmtMoney(totals.totalRevenue, 'USD');
    
    if (charts.annualReportChart) charts.annualReportChart.destroy();
    charts.annualReportChart = new Chart(document.getElementById('annualReportChart'), {
        type: 'bar',
        data: {
            labels: monthLabels,
            datasets: [
                { label: 'Amount Disbursed (USD)', data: monthlyData.map(d => d.loanAmount), backgroundColor: '#007bff' },
                { label: 'Revenue Collected (USD)', data: monthlyData.map(d => d.totalRevenue), backgroundColor: '#28a745' }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
}


// ===================== INITIALIZATION =====================
function initAppSettings() {
    const defaultSettings = {
        expenseCategories: ["ប្រាក់ខែបុគ្គលិក", "ការជួល", "សម្ភារៈការិយាល័យ", "ទីផ្សារ", "ផ្សេងៗ"],
        messageTemplates: [
            { id: 'tpl-reminder-1', name: 'ការរំលឹកបង់ប្រាក់', content: 'សូមជម្រាបជូនលោក/លោកស្រី [CustomerName], កម្ចី [LoanID] របស់អ្នកត្រូវបង់លើកទី [InstallmentNumber] នៅថ្ងៃទី [DueDate] ជាចំនួនទឹកប្រាក់ [RemainingAmount]។' }
        ]
    };
    appSettings = { ...defaultSettings, ...loadData(LS_KEYS.appSettings, true) };
}

function populateDynamicSelectors() {
    const yearSelect = document.getElementById('annualReportYear');
    if (yearSelect) {
      const currentYear = new Date().getFullYear();
      for (let i = 0; i < 5; i++) {
          yearSelect.innerHTML += `<option value="${currentYear - i}">${currentYear - i}</option>`;
      }
    }
    
    // Populate Customer Report Filters
    populateOfficerDropdown('reportOfficerFilter', true);
    populateOfficerDropdown('reportOfficer', true);
    const provinces = [...new Set(customers.map(c => c.province).filter(p => p))].sort();
    const provinceSelect = document.getElementById('reportProvinceFilter');
    provinceSelect.innerHTML = '<option value="all">ទាំងអស់</option>';
    provinces.forEach(p => provinceSelect.innerHTML += `<option value="${p}">${p}</option>`);

    const districts = [...new Set(customers.map(c => c.district).filter(d => d))].sort();
    const districtSelect = document.getElementById('reportDistrictFilter');
    districtSelect.innerHTML = '<option value="all">ទាំងអស់</option>';
    districts.forEach(d => districtSelect.innerHTML += `<option value="${d}">${d}</option>`);
}

function initApp() {
  initTheme();
  runDataMigration();

  loans = loadData(LS_KEYS.loans);
  customers = loadData(LS_KEYS.customers);
  payments = loadData(LS_KEYS.payments, true);
  refinances = loadData(LS_KEYS.refinances);
  holidays = loadData(LS_KEYS.holidays);
  collaterals = loadData(LS_KEYS.collaterals);
  guarantors = loadData(LS_KEYS.guarantors);
  loanHistory = loadData(LS_KEYS.loanHistory, true);
  expenses = loadData(LS_KEYS.expenses);
  notifications = loadData(LS_KEYS.notifications);
  savingsAccounts = loadData(LS_KEYS.savingsAccounts);
  savingsTransactions = loadData(LS_KEYS.savingsTransactions, true);
  loanProducts = loadData(LS_KEYS.loanProducts);
  initAppSettings();

  initAttachmentDB();
  updateExchangeUI();
  populateOfficerDropdown('creditOfficer', false, currentUser.username);
  populateOfficerDropdown('collectionsOfficerFilter', true);
  populateCustomerDropdowns();
  populateLoanProductDropdown();
  populateDynamicSelectors();
  populateExpenseCategoryDropdown();
  displayLoans();
  clearForm();
  hideCustomerForm(); 
  generateNotifications();
  renderDashboard();
  renderSavingsDashboard();

  // --- Centralized Event Listeners ---
  document.getElementById('loanProductSelect').addEventListener('change', (e) => applyLoanProductTemplate(e.target.value));
  document.getElementById('customerForm').addEventListener('submit', saveCustomer);
  document.getElementById('expenseForm').addEventListener('submit', saveExpense);
  document.getElementById('customerSelect').addEventListener('change', displaySelectedCustomerInfo);
  document.getElementById('clientAccountSelect').addEventListener('change', renderClientAccountView);
  document.getElementById('collectionsDate').addEventListener('change', renderCollectionsTable);
  document.getElementById('collectionsOfficerFilter').addEventListener('change', renderCollectionsTable);
  document.getElementById('savingsAccountForm').addEventListener('submit', saveSavingsAccount);
  document.getElementById('savingsAccountType').addEventListener('change', toggleAccountTypeFields);
  document.getElementById('termMonths').addEventListener('input', toggleAccountTypeFields);
  document.getElementById('goalTermMonths').addEventListener('input', toggleAccountTypeFields);
  document.getElementById('logoutBtn').addEventListener('click', logout);
  document.getElementById('holidayForm').addEventListener('submit', saveHoliday);
  document.getElementById('loanProductForm').addEventListener('submit', saveLoanProduct);
  document.getElementById('expenseCategoryForm').addEventListener('submit', saveExpenseCategory);
  document.getElementById('exchangeRateInput').addEventListener('change', e => setExchangeRate(Math.max(1000, Number(e.target.value) || 0)));
  document.getElementById('paymentDateType').addEventListener('change', (e) => { const val = e.target.value; document.getElementById('fixedDayInput').style.display = val === 'fixed-day' ? 'block' : 'none'; document.getElementById('everyXDaysInput').style.display = val === 'every-x-days' ? 'block' : 'none'; });
  document.getElementById('loanForm').addEventListener('submit', e => { e.preventDefault(); saveLoan(); });
  document.getElementById('addPartialPaymentForm').addEventListener('submit', savePartialPayment);
  document.getElementById('resetForm').addEventListener('click', () => { clearForm(); clearScheduleAndSummary(); });
  document.getElementById('attachmentInput').addEventListener('change', handleFileUpload);
  document.getElementById('userAvatarInput').addEventListener('change', (event) => { const file = event.target.files[0]; if (file) { const reader = new FileReader(); reader.onload = (e) => { document.getElementById('avatarPreview').src = e.target.result; }; reader.readAsDataURL(file); } });
  document.getElementById('collateralForm').addEventListener('submit', saveCollateral);
  document.getElementById('guarantorForm').addEventListener('submit', saveGuarantor);
  document.getElementById('generatePlBtn').addEventListener('click', generatePlReport);
  document.getElementById('dashboardDateRange').addEventListener('change', renderDashboard);
  document.getElementById('customerProfileSelect').addEventListener('change', renderCustomerProfile);
  document.getElementById('profileAvatarInput').addEventListener('change', handleProfileAvatarUpload);
  document.getElementById('customerDocumentInput').addEventListener('change', handleCustomerDocumentUpload);

  const debouncedSearch = debounce(() => {
      currentPage = 1;
      displayLoans();
      document.getElementById('clearSearchBtn').style.display = document.getElementById('mainSearchInput').value ? 'block' : 'none';
  }, 300);
  document.getElementById('mainSearchInput').addEventListener('input', debouncedSearch);

  document.getElementById('clearSearchBtn').addEventListener('click', () => { document.getElementById('mainSearchInput').value = ''; document.getElementById('clearSearchBtn').style.display = 'none'; currentPage = 1; displayLoans(); });
  document.getElementById('filterStatus').addEventListener('change', () => { currentPage = 1; displayLoans(); clearForm(); clearScheduleAndSummary(); });
  document.getElementById('filterCurrency').addEventListener('change', () => { currentPage = 1; displayLoans(); clearForm(); clearScheduleAndSummary(); });
  document.getElementById('newPassword').addEventListener('input', (e) => updatePasswordStrength(e.target.value, 'passwordStrengthBar', 'passwordStrengthText'));
  document.getElementById('resetPassword').addEventListener('input', (e) => updatePasswordStrength(e.target.value, 'resetPasswordStrengthBar', 'resetPasswordStrengthText'));
  
  document.getElementById('messageTemplateForm').addEventListener('submit', saveMessageTemplate);
  document.getElementById('messageTemplateSelect').addEventListener('change', generateMessage);

  window.addEventListener('mousemove', resetInactivityTimer);
  window.addEventListener('keypress', resetInactivityTimer);
  document.getElementById('pinInput').addEventListener('keyup', e => { if (e.key === 'Enter') checkPin(); });

  document.querySelectorAll('th[data-sortable]').forEach(th => { th.addEventListener('click', () => { const table = th.closest('table'); if (!table) return; const tbody = table.querySelector('tbody'); if (!tbody) return; const column = th.cellIndex; const sortDir = th.dataset.sortDir === 'asc' ? 'desc' : 'asc'; table.querySelectorAll('th').forEach(h => delete h.dataset.sortDir); th.dataset.sortDir = sortDir; Array.from(tbody.querySelectorAll('tr')).sort((a, b) => { let aVal = a.cells[column] ? a.cells[column].textContent.trim() : ''; let bVal = b.cells[column] ? b.cells[column].textContent.trim() : ''; const aNum = parseFloat(aVal.replace(/[^0-9.-]+/g, "")); const bNum = parseFloat(bVal.replace(/[^0-9.-]+/g, "")); if (!isNaN(aNum) && !isNaN(bNum) && aVal.indexOf('/') === -1) { return sortDir === 'asc' ? aNum - bNum : bNum - aNum; } return sortDir === 'asc' ? aVal.localeCompare(bVal, undefined, {numeric: true}) : bVal.localeCompare(aVal, undefined, {numeric: true}); }).forEach(tr => tbody.appendChild(tr)); }); });
}

checkAuth();
