/* KLS Temp Cloud — static PWA backed by Guerrilla Mail, Maildrop and MailTempo */
const STORE_KEY = 'klstemp.cloud.v1';
const GUERRILLA_API = 'https://api.guerrillamail.com/ajax.php';
const MAILDROP_API = 'https://api.maildrop.cc/graphql';
const MAILTEMPO_API = 'https://www.mailtempo.com/api/v1';
const MAILTEMPO_DOMAIN = 'mailtempo.com';
const MAIL123_API = 'https://mail123.click/api/v1';
const MAIL123_FALLBACK_DOMAINS = ['mail123.fr', 'mail456.fr', 'mail789.fr', 'mail1mail.com', 'mail123.click', 'mail123.com.br', 'mail123.beer', 'mail123box.tech', 'mail123.pro', 'mail123.site', 'mail123.online', 'mail123.tech', 'mail123.website', 'mail123.space', 'mail123.store'];
const TSUKAI_API = 'https://tsukaisutemail.com/api/v1';
const EMAILBIN_API = 'https://emailbin.net';
const NENZ_API = 'https://api.nenzmail.com/api';
const KDIGITAL_DOMAIN = 'kdigitalhub.site';
const KDIGITAL_BACKING_EMAIL = 'kdigitalhub-kls7x2m@mailtempo.com';
const POLL_MS = 8000;

const $ = (sel) => document.querySelector(sel);
const els = {
  netStatus: $('#net-status'),
  netStatusText: $('#net-status-text'),
  installBtn: $('#install-btn'),
  notifyBtn: $('#notify-btn'),
  themeBtn: $('#theme-btn'),
  newAddressBtn: $('#new-address-btn'),
  emptyNewBtn: $('#empty-new-btn'),
  emptyForwardBtn: $('#empty-forward-btn'),
  emptySmsBtn: $('#empty-sms-btn'),
  emptyBulkBtn: $('#empty-bulk-btn'),
  bulkBtn: $('#bulk-btn'),
  bulkLinkBtn: $('#bulk-link-btn'),
  bulkDialog: $('#bulk-dialog'),
  bulkCloseBtn: $('#bulk-close-btn'),
  bulkDoneBtn: $('#bulk-done-btn'),
  bulkCount: $('#bulk-count'),
  bulkPrefix: $('#bulk-prefix'),
  bulkGenerateBtn: $('#bulk-generate-btn'),
  bulkDownloadTxt: $('#bulk-download-txt'),
  bulkDownloadCsv: $('#bulk-download-csv'),
  bulkCopyBtn: $('#bulk-copy-btn'),
  bulkSummary: $('#bulk-summary'),
  bulkPreview: $('#bulk-preview'),
  bulkOpenInput: $('#bulk-open-input'),
  bulkOpenBtn: $('#bulk-open-btn'),
  bulkError: $('#bulk-error'),
  smsBtn: $('#sms-btn'),
  forwardBtn: $('#forward-btn'),
  forwardBtnCard: $('#forward-btn-card'),
  labelFilters: $('#label-filters'),
  mailboxList: $('#mailbox-list'),
  emptyState: $('#empty-state'),
  inboxView: $('#inbox-view'),
  activeEmail: $('#active-email'),
  activeMeta: $('#active-meta'),
  copyAddressBtn: $('#copy-address-btn'),
  shareAddressBtn: $('#share-address-btn'),
  markAllBtn: $('#mark-all-btn'),
  refreshBtn: $('#refresh-btn'),
  removeMailboxBtn: $('#remove-mailbox-btn'),
  expiredBanner: $('#expired-banner'),
  expiredText: $('#expired-text'),
  renewBtn: $('#renew-btn'),
  searchInput: $('#search-input'),
  inboxCount: $('#inbox-count'),
  syncLabel: $('#sync-label'),
  messageList: $('#message-list'),
  reader: $('#reader'),
  newDialog: $('#new-dialog'),
  newForm: $('#new-form'),
  modalCloseBtn: $('#modal-close-btn'),
  cancelBtn: $('#cancel-btn'),
  nameInput: $('#name-input'),
  labelSelect: $('#label-select'),
  domainHint: $('#domain-hint'),
  domainSelectField: $('#domain-select-field'),
  domainSelect: $('#domain-select'),
  nameHint: $('#name-hint'),
  randomNameBtn: $('#random-name-btn'),
  formError: $('#form-error'),
  createBtn: $('#create-btn'),
  createLabel: $('#create-btn .btn-label'),
  createSpinner: $('#create-btn .btn-spinner'),
  forwardDialog: $('#forward-dialog'),
  forwardCloseBtn: $('#forward-close-btn'),
  forwardDoneBtn: $('#forward-done-btn'),
  forwardCreateBtn: $('#forward-create-btn'),
  forwardAddressBox: $('#forward-address-box'),
  forwardAddress: $('#forward-address'),
  forwardCopyBtn: $('#forward-copy-btn'),
  settingsBtn: $('#settings-btn'),
  settingsDialog: $('#settings-dialog'),
  settingsCloseBtn: $('#settings-close-btn'),
  settingsDoneBtn: $('#settings-done-btn'),
  vaultStats: $('#vault-stats'),
  exportBtn: $('#export-btn'),
  importBtn: $('#import-btn'),
  importFile: $('#import-file'),
  qrBtn: $('#qr-btn'),
  qrDialog: $('#qr-dialog'),
  qrCloseBtn: $('#qr-close-btn'),
  qrDoneBtn: $('#qr-done-btn'),
  qrCopyBtn: $('#qr-copy-btn'),
  qrCode: $('#qr-code'),
  qrAddress: $('#qr-address'),
  smsDialog: $('#sms-dialog'),
  smsCloseBtn: $('#sms-close-btn'),
  smsDoneBtn: $('#sms-done-btn'),
  smsCountry: $('#sms-country'),
  smsRefreshBtn: $('#sms-refresh-btn'),
  smsNumbersCount: $('#sms-numbers-count'),
  smsNumberList: $('#sms-number-list'),
  smsEmpty: $('#sms-empty'),
  smsInbox: $('#sms-inbox'),
  smsActiveNumber: $('#sms-active-number'),
  smsActiveMeta: $('#sms-active-meta'),
  smsCopyNumberBtn: $('#sms-copy-number-btn'),
  smsLoadBtn: $('#sms-load-btn'),
  smsMessageList: $('#sms-message-list'),
  toast: $('#toast'),
};

class ExpiredError extends Error {
  constructor(message = 'Mailbox session expired') {
    super(message);
    this.code = 'EXPIRED';
  }
}

let state = loadState();
const view = {
  messages: new Map(),
  syncing: false,
  syncingMailboxId: null,
  syncingIds: new Set(),
  pollTick: 0,
  lastError: '',
  search: '',
  activeMessageId: null,
  activeMessage: null,
  readerState: 'empty',
  readerError: '',
  loadImages: false,
  pollTimer: null,
  toastTimer: null,
  installPrompt: null,
  creating: false,
  labelFilter: 'All',
  bulk: {
    addresses: [],
  },
  rateLimits: new Map(),
  sms: {
    countries: null,
    numbers: [],
    country: '',
    activeNumber: null,
    activeMeta: null,
    messages: [],
    loadingNumbers: false,
    loadingMessages: false,
    pollTimer: null,
    initialized: false,
  },
};

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'mb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

function loadState() {
  const fallback = { mailboxes: [], activeId: null, theme: 'dark' };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.mailboxes)) return fallback;
    const mailboxes = parsed.mailboxes.filter((m) => m && m.id && m.email && m.provider).map((m) => ({
      id: String(m.id),
      provider: ['guerrilla', 'maildrop', 'mailtempo', 'mail123', 'tsukai', 'emailbin', 'nenz', 'kdigitalhub'].includes(m.provider) ? m.provider : 'guerrilla',
      email: String(m.email),
      token: m.token ? String(m.token) : null,
      backingEmail: m.backingEmail ? String(m.backingEmail) : null,
      name: String(m.name || m.email.split('@')[0]),
      createdAt: Number(m.createdAt) || Date.now(),
      lastSync: Number(m.lastSync) || 0,
      expired: Boolean(m.expired),
      readIds: Array.isArray(m.readIds) ? m.readIds.map(String) : [],
      hiddenIds: Array.isArray(m.hiddenIds) ? m.hiddenIds.map(String) : [],
      knownIds: Array.isArray(m.knownIds) ? m.knownIds.map(String) : undefined,
      label: String(m.label || 'Temp'),
    }));
    return {
      mailboxes,
      activeId: mailboxes.some((m) => m.id === parsed.activeId) ? parsed.activeId : (mailboxes[0]?.id || null),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return fallback;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      mailboxes: state.mailboxes.map((m) => ({
        id: m.id,
        provider: m.provider,
        email: m.email,
        token: m.token,
        backingEmail: m.backingEmail || null,
        name: m.name,
        createdAt: m.createdAt,
        lastSync: m.lastSync,
        expired: m.expired,
        readIds: m.readIds,
        hiddenIds: m.hiddenIds,
        knownIds: m.knownIds,
        label: m.label || 'Temp',
      })),
      activeId: state.activeId,
      theme: state.theme,
    }));
  } catch {
    /* storage may be unavailable in private mode; the app still works in memory */
  }
}

function activeMailbox() {
  return state.mailboxes.find((m) => m.id === state.activeId) || null;
}

/* ---------------- local vault (IndexedDB) ---------------- */

const VAULT_DB = 'klstemp-cloud-vault';
const VAULT_STORE = 'messages';
let vaultDbPromise = null;

function vaultOpen() {
  if (!('indexedDB' in window)) return Promise.resolve(null);
  if (!vaultDbPromise) {
    vaultDbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(VAULT_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VAULT_STORE)) {
            const store = db.createObjectStore(VAULT_STORE, { keyPath: 'key' });
            store.createIndex('mailboxId', 'mailboxId', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return vaultDbPromise;
}

async function vaultGetAll(mailboxId) {
  const db = await vaultOpen();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE, 'readonly');
      const req = tx.objectStore(VAULT_STORE).index('mailboxId').getAll(mailboxId);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function vaultPutMessages(mailboxId, messages) {
  const db = await vaultOpen();
  if (!db || !messages || !messages.length) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      const store = tx.objectStore(VAULT_STORE);
      for (const msg of messages) {
        store.put({ ...msg, key: `${mailboxId}:${msg.id}`, mailboxId, storedAt: msg.storedAt || Date.now() });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function vaultPutMessage(mailboxId, msg) {
  return vaultPutMessages(mailboxId, [msg]);
}

async function vaultDeleteMessage(mailboxId, id) {
  const db = await vaultOpen();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      tx.objectStore(VAULT_STORE).delete(`${mailboxId}:${id}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function vaultClearMailbox(mailboxId) {
  const db = await vaultOpen();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      const index = tx.objectStore(VAULT_STORE).index('mailboxId');
      const req = index.openCursor(mailboxId);
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function mergeVault(mb, fetched) {
  const stored = await vaultGetAll(mb.id);
  const storedById = new Map(stored.map((m) => [String(m.id), m]));
  const fetchedIds = new Set(fetched.map((m) => String(m.id)));
  const merged = fetched.map((item) => {
    const saved = storedById.get(String(item.id));
    if (!saved) return item;
    return {
      ...saved,
      ...item,
      archived: false,
      bodyHtml: saved.bodyHtml || item.bodyHtml,
      bodyText: saved.bodyText || item.bodyText,
      rawMime: saved.rawMime || item.rawMime,
      to: saved.to || item.to,
      contentType: saved.contentType || item.contentType,
      otp: item.otp || saved.otp || '',
      stored: true,
    };
  });
  for (const saved of stored) {
    if (!fetchedIds.has(String(saved.id))) {
      merged.push({ ...saved, archived: true });
    }
  }
  merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return merged;
}

async function hydrateVault(mb) {
  if (!mb || view.messages.has(mb.id)) return;
  const stored = await vaultGetAll(mb.id);
  if (stored.length && !view.messages.has(mb.id)) {
    view.messages.set(mb.id, stored.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));
    if (state.activeId === mb.id) {
      renderSidebar();
      renderList();
    }
  }
}

function providerLabel(provider) {
  if (provider === 'maildrop') return 'Maildrop';
  if (provider === 'mailtempo') return 'MailTempo';
  if (provider === 'mail123') return 'Mail123';
  if (provider === 'tsukai') return 'Tsukaisute';
  if (provider === 'emailbin') return 'Emailbin';
  if (provider === 'nenz') return 'NenzMail';
  if (provider === 'kdigitalhub') return 'kdigitalhub.site';
  return 'Guerrilla Mail';
}

function providerRetention(provider) {
  if (provider === 'maildrop') return 'mail kept up to 24 hours';
  if (provider === 'mailtempo') return 'mail kept up to 60 days';
  if (provider === 'mail123') return 'mail kept up to 7 days';
  if (provider === 'tsukai') return 'mail kept up to 24 hours';
  if (provider === 'emailbin') return 'ephemeral inbox (pruned often)';
  if (provider === 'nenz') return 'mail kept about 1 hour';
  if (provider === 'kdigitalhub') return 'your own domain · mail kept up to 60 days';
  return 'mail kept about 1 hour';
}

function providerRandomOnly(provider) {
  return ['mail123', 'tsukai', 'nenz'].includes(provider);
}

function providerWaitText(provider) {
  if (provider === 'mailtempo') return 'MailTempo checks for new mail once a minute, so delivery can take up to about 75 seconds.';
  if (provider === 'mail123') return 'Mail123 delivers quickly; if a strict site rejects one domain, try another domain or provider.';
  if (provider === 'emailbin') return 'Emailbin mail can take 1–2 minutes to arrive.';
  if (provider === 'kdigitalhub') return 'Cloudflare forwards mail to MailTempo, which checks once a minute — delivery can take up to about 75 seconds.';
  return 'Use this address on any website. New messages appear automatically within a few seconds.';
}

function randomLocalName(prefix = 'kls') {
  const alphabet = 'abcdefghijkmnopqrstuvwxyz23456789';
  let out = prefix;
  for (let i = 0; i < 13; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out.slice(0, 28);
}

function labelClass(label) {
  const key = String(label || '').toLowerCase();
  return ['gmail', 'edu', 'work', 'teacher'].includes(key) ? key : '';
}

function makeLabelChip(label) {
  const chip = document.createElement('span');
  chip.className = 'label-chip' + (labelClass(label) ? ` ${labelClass(label)}` : '');
  chip.textContent = label || 'Temp';
  return chip;
}

function filteredMailboxes() {
  if (view.labelFilter === 'All') return state.mailboxes;
  return state.mailboxes.filter((mb) => (mb.label || 'Temp') === view.labelFilter);
}

function normalizeName(raw) {
  return String(raw || '').trim().toLowerCase();
}

function validateName(name, provider) {
  if (!name) return null;
  if (name.length < 3 || name.length > 30) return 'Name must be 3–30 characters.';
  if (provider === 'emailbin') {
    if (!/^[a-z0-9]{3,30}$/.test(name)) return 'Emailbin names can only use lowercase letters and numbers (3–30 characters).';
    return null;
  }
  if (provider === 'mailtempo') {
    const re = /^[a-z0-9][a-z0-9._-]*[a-z0-9]$/;
    if (!re.test(name) || name.includes('..')) {
      return 'Use 3–30 lowercase letters, numbers, dots, dashes or underscores (no double dots).';
    }
    return null;
  }
  const re = provider === 'guerrilla' ? /^[a-z0-9]+$/ : /^[a-z0-9][a-z0-9._-]*$/;
  if (!re.test(name)) {
    return provider === 'guerrilla'
      ? 'Guerrilla Mail names can only use lowercase letters and numbers.'
      : 'Use lowercase letters, numbers, dots, dashes or underscores.';
  }
  return null;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeQuotedPrintable(str) {
  return String(str || '')
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractReadableMime(raw) {
  if (!raw) return '';
  let text = String(raw);
  const sep = text.search(/\r?\n\r?\n/);
  const headers = sep >= 0 ? text.slice(0, sep) : '';
  let body = sep >= 0 ? text.slice(sep).replace(/^\r?\n\r?\n/, '') : text;
  const encoding = (headers.match(/Content-Transfer-Encoding:\s*([^\r\n;]+)/i) || [])[1] || '';
  if (/base64/i.test(encoding)) {
    try {
      const binary = atob(body.replace(/\s+/g, ''));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      body = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch { /* keep original body */ }
  } else if (/quoted-printable/i.test(encoding) || /=[0-9A-Fa-f]{2}/.test(body)) {
    body = decodeQuotedPrintable(body);
  }
  if (/Content-Type:\s*text\/html/i.test(headers) || /<html[\s>]/i.test(body) || /<body[\s>]/i.test(body)) {
    return body;
  }
  return `<pre>${escapeHtml(body)}</pre>`;
}

/* ---------------- providers ---------------- */

async function guerrillaApi(params) {
  const url = new URL(GUERRILLA_API);
  const merged = { lang: 'en', site: 'guerrillamail.com', ...params };
  for (const [key, value] of Object.entries(merged)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await fetch(url.toString(), { cache: 'no-store', signal: controller.signal });
  } catch (err) {
    throw new Error('Could not reach Guerrilla Mail. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`Guerrilla Mail returned HTTP ${res.status}.`);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('Guerrilla Mail returned an unexpected response.');
  }
  if (data && data.auth && data.auth.success === false) {
    const codes = Array.isArray(data.auth.error_codes) ? data.auth.error_codes.join(', ') : '';
    throw new ExpiredError(codes ? `Guerrilla Mail session expired (${codes}).` : 'Guerrilla Mail session expired.');
  }
  return data;
}

async function createGuerrillaMailbox(name) {
  const base = await guerrillaApi({ f: 'get_email_address' });
  if (!base.email_addr || !base.sid_token) throw new Error('Guerrilla Mail did not return an address.');
  let email = base.email_addr;
  let token = base.sid_token;
  if (name) {
    const renamed = await guerrillaApi({ f: 'set_email_user', email_user: name, sid_token: token });
    if (renamed.alias_error) throw new Error(String(renamed.alias_error));
    if (renamed.email_addr) email = renamed.email_addr;
    if (renamed.sid_token) token = renamed.sid_token;
  }
  return {
    id: uid(),
    provider: 'guerrilla',
    email,
    token,
    name: email.split('@')[0],
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchGuerrillaMessages(mb) {
  if (!mb.token) throw new ExpiredError();
  const data = await guerrillaApi({ f: 'get_email_list', offset: 0, sid_token: mb.token });
  if (!Array.isArray(data.list)) throw new ExpiredError();
  const hidden = new Set(mb.hiddenIds || []);
  return data.list
    .filter((m) => !hidden.has(String(m.mail_id)))
    .filter((m) => !(String(m.mail_from || '').toLowerCase() === 'no-reply@guerrillamail.com' && /welcome to guerrilla mail/i.test(String(m.mail_subject || ''))))
    .map((m) => ({
      id: String(m.mail_id),
      from: String(m.mail_from || '(unknown sender)'),
      subject: String(m.mail_subject || '(no subject)'),
      excerpt: String(m.mail_excerpt || '').replace(/\s+/g, ' ').trim(),
      timestamp: Number(m.mail_timestamp) > 0 ? Number(m.mail_timestamp) * 1000 : Date.now(),
      dateLabel: String(m.mail_date || ''),
      read: Number(m.mail_read) === 1,
      hasAttachments: Number(m.att) > 0,
      provider: 'guerrilla',
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchGuerrillaMessage(mb, id) {
  const data = await guerrillaApi({ f: 'fetch_email', email_id: id, sid_token: mb.token });
  if (!data || (data.auth && data.auth.success === false)) throw new ExpiredError();
  if (!data.mail_subject && !data.mail_body && !data.mail_excerpt) {
    throw new Error('Message could not be loaded. It may have been deleted or expired.');
  }
  const bodyHtml = String(data.mail_body || `<pre>${escapeHtml(data.mail_excerpt || '')}</pre>`);
  return {
    id: String(data.mail_id || id),
    from: String(data.mail_from || '(unknown sender)'),
    to: String(data.mail_recipient || mb.email),
    subject: String(data.mail_subject || '(no subject)'),
    timestamp: Number(data.mail_timestamp) > 0 ? Number(data.mail_timestamp) * 1000 : Date.now(),
    contentType: String(data.content_type || 'text'),
    bodyHtml,
    bodyText: htmlToText(bodyHtml).slice(0, 20000),
    hasAttachments: Number(data.att) > 0,
    rawMime: null,
  };
}

async function deleteGuerrillaMessage(mb, id) {
  if (!mb.token) return;
  await guerrillaApi({ f: 'del_email', 'email_ids[]': id, sid_token: mb.token });
}

async function markGuerrillaRead(mb, id) {
  if (!mb.token) return;
  try {
    await fetch(`${GUERRILLA_API}?f=mark_email_read&email_id=${encodeURIComponent(id)}&read=1&sid_token=${encodeURIComponent(mb.token)}`, { cache: 'no-store' });
  } catch { /* best effort */ }
}

async function maildropQuery(query, variables) {
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await fetch(MAILDROP_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch {
    throw new Error('Could not reach Maildrop. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`Maildrop returned HTTP ${res.status}.`);
  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error('Maildrop returned an unexpected response.');
  }
  if (json.errors && json.errors.length) throw new Error(json.errors[0].message || 'Maildrop request failed.');
  return json.data;
}

async function createMaildropMailbox(name) {
  const local = name || randomLocalName('kls');
  const email = `${local}@maildrop.cc`;
  await fetchMaildropMessages({ email });
  return {
    id: uid(),
    provider: 'maildrop',
    email,
    token: null,
    name: local,
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchMaildropMessages(mb) {
  const local = mb.email.split('@')[0];
  const data = await maildropQuery(
    'query($mailbox: String!) { inbox(mailbox: $mailbox) { id headerfrom subject date } }',
    { mailbox: local },
  );
  const inbox = Array.isArray(data?.inbox) ? data.inbox : [];
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => !hidden.has(String(m.id)))
    .map((m) => {
      const ts = Date.parse(m.date || '') || Date.now();
      return {
        id: String(m.id),
        from: String(m.headerfrom || '(unknown sender)'),
        subject: String(m.subject || '(no subject)'),
        excerpt: 'Maildrop message — open to read.',
        timestamp: ts,
        dateLabel: '',
        read: false,
        hasAttachments: false,
        provider: 'maildrop',
      };
    })
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchMaildropMessage(mb, id) {
  const local = mb.email.split('@')[0];
  const data = await maildropQuery(
    'query($mailbox: String!, $id: String!) { message(mailbox: $mailbox, id: $id) { id headerfrom mailfrom subject date html data rcptto } }',
    { mailbox: local, id },
  );
  const m = data?.message;
  if (!m) throw new Error('Message could not be loaded. It may have expired.');
  const bodyHtml = m.html && String(m.html).trim() ? String(m.html) : extractReadableMime(m.data || '');
  return {
    id: String(m.id || id),
    from: String(m.headerfrom || m.mailfrom || '(unknown sender)'),
    to: String(m.rcptto || mb.email),
    subject: String(m.subject || '(no subject)'),
    timestamp: Date.parse(m.date || '') || Date.now(),
    contentType: m.html ? 'text/html' : 'text',
    bodyHtml,
    bodyText: htmlToText(bodyHtml).slice(0, 20000),
    hasAttachments: false,
    rawMime: m.data || null,
  };
}

async function mailtempoApi(path, { method = 'GET' } = {}) {
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await fetch(`${MAILTEMPO_API}${path}`, { method, cache: 'no-store', signal: controller.signal });
  } catch {
    throw new Error('Could not reach MailTempo. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After')) || 15;
    const err = new Error(`MailTempo is busy — try again in ${retry} seconds.`);
    err.code = 'RATE_LIMIT';
    err.retryAfter = retry;
    throw err;
  }
  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json();
      detail = body && (body.error || body.message) ? String(body.error || body.message) : '';
    } catch { /* non-JSON error body */ }
    throw new Error(detail ? `MailTempo: ${detail}` : `MailTempo returned HTTP ${res.status}.`);
  }
  try {
    return await res.json();
  } catch {
    throw new Error('MailTempo returned an unexpected response.');
  }
}

function mailtempoSender(fromName, fromAddr) {
  const name = String(fromName || '').trim();
  const addr = String(fromAddr || '').trim();
  if (name && addr) return `${name} <${addr}>`;
  return addr || name || '(unknown sender)';
}

async function createMailtempoMailbox(name) {
  const local = name || randomLocalName('kls');
  const email = `${local}@${MAILTEMPO_DOMAIN}`;
  const data = await mailtempoApi(`/inboxes/${MAILTEMPO_DOMAIN}/${encodeURIComponent(local)}`);
  if (data && data.reserved) throw new Error('That MailTempo name is reserved — choose another name.');
  return {
    id: uid(),
    provider: 'mailtempo',
    email,
    token: null,
    name: local,
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchMailtempoMessages(mb) {
  const [local, domain] = String(mb.email || '').split('@');
  if (!local || !domain) throw new Error('Invalid MailTempo address.');
  const data = await mailtempoApi(`/inboxes/${encodeURIComponent(domain)}/${encodeURIComponent(local)}`);
  if (data && data.reserved) throw new Error('This MailTempo name is reserved and cannot receive mail. Create a new address.');
  const inbox = Array.isArray(data?.messages) ? data.messages : [];
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => !hidden.has(String(m.id)))
    .map((m) => ({
      id: String(m.id),
      from: mailtempoSender(m.fromName, m.fromAddr),
      subject: String(m.subject || '(no subject)'),
      excerpt: String(m.snippet || '').replace(/\s+/g, ' ').trim(),
      timestamp: Date.parse(m.receivedAt || '') || Date.now(),
      dateLabel: '',
      read: false,
      hasAttachments: false,
      provider: 'mailtempo',
      otp: m.otp ? String(m.otp) : '',
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchMailtempoMessage(mb, id) {
  const [local, domain] = String(mb.email || '').split('@');
  if (!local || !domain) throw new Error('Invalid MailTempo address.');
  const data = await mailtempoApi(`/inboxes/${encodeURIComponent(domain)}/${encodeURIComponent(local)}/messages/${encodeURIComponent(id)}`);
  if (!data || (!data.subject && !data.text && !data.html)) {
    throw new Error('Message could not be loaded. It may have expired.');
  }
  const html = data.html && String(data.html).trim() ? String(data.html) : '';
  const bodyHtml = html || `<pre>${escapeHtml(data.text || '')}</pre>`;
  return {
    id: String(data.id || id),
    from: mailtempoSender(data.fromName, data.fromAddr),
    to: String(data.toAddr || mb.email),
    subject: String(data.subject || '(no subject)'),
    timestamp: Date.parse(data.receivedAt || '') || Date.now(),
    contentType: html ? 'text/html' : 'text',
    bodyHtml,
    bodyText: String(data.text || htmlToText(bodyHtml)).slice(0, 20000),
    hasAttachments: Array.isArray(data.attachments) && data.attachments.length > 0,
    rawMime: null,
    otp: data.otp ? String(data.otp) : '',
  };
}

async function apiJson(url, { method = 'GET', headers = {}, body, label = 'Provider' } = {}) {
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    res = await fetch(url, { method, headers, body, cache: 'no-store', signal: controller.signal });
  } catch {
    throw new Error(`Could not reach ${label}. Check your connection and try again.`);
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After')) || 15;
    const err = new Error(`${label} is busy — try again in ${retry} seconds.`);
    err.code = 'RATE_LIMIT';
    err.retryAfter = retry;
    throw err;
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch { /* non-JSON error body */ }
  if (!res.ok) {
    let detail = '';
    if (data) {
      if (typeof data.error === 'string') detail = data.error;
      else if (data.error && typeof data.error === 'object') detail = data.error.message || data.error.code || '';
      else if (data.message) detail = String(data.message);
    }
    throw new Error(detail ? `${label}: ${detail}` : `${label} returned HTTP ${res.status}.`);
  }
  if (data === null) throw new Error(`${label} returned an unexpected response.`);
  if (data && data.success === false) {
    const detail = typeof data.error === 'string' ? data.error : (data.error && data.error.message) || data.message || '';
    throw new Error(detail ? `${label}: ${detail}` : `${label} request failed.`);
  }
  return data;
}

let mail123DomainsPromise = null;

function loadMail123Domains() {
  if (!mail123DomainsPromise) {
    mail123DomainsPromise = apiJson(`${MAIL123_API}/domains`, { label: 'Mail123' })
      .then((data) => {
        const domains = Array.isArray(data?.domains) ? data.domains.map(String).filter(Boolean) : [];
        if (!domains.length) throw new Error('No Mail123 domains');
        return { domains, primary: domains.includes(data.primary) ? data.primary : domains[0] };
      })
      .catch(() => ({ domains: MAIL123_FALLBACK_DOMAINS, primary: 'mail123.fr' }));
  }
  return mail123DomainsPromise;
}

async function createMail123Mailbox(domain) {
  const chosen = domain || 'mail123.fr';
  const data = await apiJson(`${MAIL123_API}/mailbox/new?domain=${encodeURIComponent(chosen)}`, { label: 'Mail123' });
  if (!data || !data.address) throw new Error('Mail123 did not return an address.');
  const email = String(data.address);
  return {
    id: uid(),
    provider: 'mail123',
    email,
    token: null,
    name: email.split('@')[0],
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

function mail123Id(m) {
  return String(m?.id ?? m?.message_id ?? m?.uid ?? m?.token ?? m?.shortlink ?? '');
}

function senderText(value) {
  if (!value) return '(unknown sender)';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const name = value.name || value.display_name || '';
    const addr = value.address || value.email || '';
    if (name && addr) return `${name} <${addr}>`;
    return String(addr || name || '(unknown sender)');
  }
  return String(value);
}

function mail123From(m) {
  return senderText(m?.from || m?.sender || m?.from_address || m?.from_email);
}

async function fetchMail123Messages(mb) {
  const data = await apiJson(`${MAIL123_API}/mailbox/${encodeURIComponent(mb.email)}/messages`, { label: 'Mail123' });
  const inbox = Array.isArray(data?.messages) ? data.messages : [];
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => mail123Id(m) && !hidden.has(mail123Id(m)))
    .map((m) => ({
      id: mail123Id(m),
      from: mail123From(m),
      subject: String(m.subject || '(no subject)'),
      excerpt: String(m.preview || m.snippet || m.intro || m.body_preview || m.text || '').replace(/\s+/g, ' ').trim().slice(0, 240),
      timestamp: Date.parse(m.received_at || m.created_at || m.date || '') || Date.now(),
      dateLabel: '',
      read: Boolean(m.is_read || m.read),
      hasAttachments: Boolean(m.has_attachments || (Array.isArray(m.attachments) && m.attachments.length)),
      provider: 'mail123',
      otp: m.otp_code ? String(m.otp_code) : (m.otp ? String(m.otp) : ''),
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchMail123Message(mb, id) {
  const data = await apiJson(`${MAIL123_API}/mailbox/${encodeURIComponent(mb.email)}/messages/${encodeURIComponent(id)}`, { label: 'Mail123' });
  const m = data?.message || data?.email || data;
  if (!m || (!m.subject && !m.html && !m.html_body && !m.body && !m.text && !m.text_body)) {
    throw new Error('Message could not be loaded. It may have expired.');
  }
  const html = String(m.html_body || m.body_html || m.html || '');
  const text = String(m.text_body || m.body_text || m.text || (typeof m.body === 'string' ? m.body : ''));
  const bodyHtml = html.trim() ? html : `<pre>${escapeHtml(text)}</pre>`;
  return {
    id: String(m.id || id),
    from: mail123From(m),
    to: String(m.to || m.to_address || m.recipient || mb.email),
    subject: String(m.subject || '(no subject)'),
    timestamp: Date.parse(m.received_at || m.created_at || m.date || '') || Date.now(),
    contentType: html.trim() ? 'text/html' : 'text',
    bodyHtml,
    bodyText: String(text || htmlToText(bodyHtml)).slice(0, 20000),
    hasAttachments: Boolean(m.has_attachments || (Array.isArray(m.attachments) && m.attachments.length)),
    rawMime: null,
    otp: m.otp_code ? String(m.otp_code) : '',
  };
}

async function createTsukaiMailbox() {
  const data = await apiJson(`${TSUKAI_API}/address`, { method: 'POST', label: 'Tsukaisute' });
  if (!data || !data.address) throw new Error('Tsukaisute did not return an address.');
  const email = String(data.address);
  return {
    id: uid(),
    provider: 'tsukai',
    email,
    token: null,
    name: email.split('@')[0],
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchTsukaiMessages(mb) {
  const data = await apiJson(`${TSUKAI_API}/inbox/${encodeURIComponent(mb.email)}`, { label: 'Tsukaisute' });
  const inbox = Array.isArray(data?.messages) ? data.messages : [];
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => m && m.id && !hidden.has(String(m.id)))
    .map((m) => ({
      id: String(m.id),
      from: String(m.from_address || m.from || '(unknown sender)'),
      subject: String(m.subject || '(no subject)'),
      excerpt: String(m.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 240),
      timestamp: Date.parse(m.received_at || m.date || '') || Date.now(),
      dateLabel: '',
      read: false,
      hasAttachments: Boolean(m.has_attachments),
      provider: 'tsukai',
      otp: m.verification_code ? String(m.verification_code) : '',
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchTsukaiMessage(mb, id) {
  const data = await apiJson(`${TSUKAI_API}/message/${encodeURIComponent(id)}`, { label: 'Tsukaisute' });
  const m = data?.message || data;
  if (!m || (!m.subject && !m.html_body && !m.text_body && !m.html && !m.text)) {
    throw new Error('Message could not be loaded. It may have expired.');
  }
  const html = String(m.html_body || m.html || '');
  const text = String(m.text_body || m.text || '');
  const bodyHtml = html.trim() ? html : `<pre>${escapeHtml(text)}</pre>`;
  return {
    id: String(m.id || id),
    from: String(m.from_address || m.from || '(unknown sender)'),
    to: String(m.to_address || mb.email),
    subject: String(m.subject || '(no subject)'),
    timestamp: Date.parse(m.received_at || m.date || '') || Date.now(),
    contentType: html.trim() ? 'text/html' : 'text',
    bodyHtml,
    bodyText: String(text || htmlToText(bodyHtml)).slice(0, 20000),
    hasAttachments: Boolean(m.has_attachments),
    rawMime: null,
    otp: m.verification_code ? String(m.verification_code) : '',
  };
}

async function createEmailbinMailbox(name) {
  const local = name || randomLocalName('kls');
  const email = `${local}@emailbin.net`;
  const data = await apiJson(`${EMAILBIN_API}/r/${encodeURIComponent(local)}`, { label: 'Emailbin' });
  if (data && !Array.isArray(data) && data.banned) throw new Error('That Emailbin inbox name is blocked — choose another name.');
  return {
    id: uid(),
    provider: 'emailbin',
    email,
    token: null,
    name: local,
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

function emailbinId(m) {
  return String(m?.shortlink ?? m?.id ?? m?.message_id ?? '');
}

async function fetchEmailbinMessages(mb) {
  const local = String(mb.email || '').split('@')[0];
  const data = await apiJson(`${EMAILBIN_API}/r/${encodeURIComponent(local)}`, { label: 'Emailbin' });
  if (data && !Array.isArray(data) && data.banned) throw new Error('This Emailbin inbox is blocked. Create a new address.');
  const inbox = Array.isArray(data) ? data : [];
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => emailbinId(m) && !hidden.has(emailbinId(m)))
    .map((m) => {
      const plain = m.body?.text_plain || m.text_plain || m.snippet || '';
      return {
        id: emailbinId(m),
        from: senderText(m.sender || m.from || m.sender_email),
        subject: String(m.subject || '(no subject)'),
        excerpt: String(plain).replace(/\s+/g, ' ').trim().slice(0, 240),
        timestamp: Date.parse(m.date || m.received_at || m.created_at || '') || Date.now(),
        dateLabel: '',
        read: false,
        hasAttachments: Boolean((Array.isArray(m.attachments) && m.attachments.length) || (Array.isArray(m.image_attachments) && m.image_attachments.length)),
        provider: 'emailbin',
        otp: m.otp ? String(m.otp) : '',
      };
    })
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchEmailbinMessage(mb, id) {
  const data = await apiJson(`${EMAILBIN_API}/s/${encodeURIComponent(id)}`, { label: 'Emailbin' });
  const m = data?.message || data;
  if (!m || m.banned || (!m.subject && !m.body && !m.text_plain && !m.text_html)) {
    throw new Error('Message could not be loaded. It may have been pruned.');
  }
  const body = m.body || {};
  const html = String(body.text_html || m.text_html || m.html || '');
  const text = String(body.text_plain || m.text_plain || m.text || '');
  const bodyHtml = html.trim() ? html : `<pre>${escapeHtml(text)}</pre>`;
  return {
    id: String(m.shortlink || m.id || id),
    from: senderText(m.sender || m.from),
    to: String(m.recipient || m.to || mb.email),
    subject: String(m.subject || '(no subject)'),
    timestamp: Date.parse(m.date || m.received_at || m.created_at || '') || Date.now(),
    contentType: html.trim() ? 'text/html' : 'text',
    bodyHtml,
    bodyText: String(text || htmlToText(bodyHtml)).slice(0, 20000),
    hasAttachments: Boolean((Array.isArray(m.attachments) && m.attachments.length) || (Array.isArray(m.image_attachments) && m.image_attachments.length)),
    rawMime: null,
    otp: m.otp ? String(m.otp) : '',
  };
}

async function createNenzMailbox() {
  const data = await apiJson(`${NENZ_API}/inbox/create`, { method: 'POST', label: 'NenzMail' });
  if (!data || !data.email) throw new Error('NenzMail did not return an address.');
  const email = String(data.email);
  return {
    id: uid(),
    provider: 'nenz',
    email,
    token: null,
    name: email.split('@')[0],
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchNenzMessages(mb) {
  const data = await apiJson(`${NENZ_API}/inbox/${encodeURIComponent(mb.email)}/emails`, { label: 'NenzMail' });
  const inbox = Array.isArray(data?.emails) ? data.emails : (Array.isArray(data) ? data : []);
  const hidden = new Set(mb.hiddenIds || []);
  return inbox
    .filter((m) => m && m.id && !hidden.has(String(m.id)))
    .map((m) => ({
      id: String(m.id),
      from: senderText(m.from || m.sender || m.from_address),
      subject: String(m.subject || '(no subject)'),
      excerpt: String(m.snippet || m.preview || m.intro || '').replace(/\s+/g, ' ').trim().slice(0, 240),
      timestamp: Date.parse(m.date || m.received_at || m.created_at || '') || Date.now(),
      dateLabel: '',
      read: false,
      hasAttachments: Boolean(m.hasAttachments || m.has_attachments),
      provider: 'nenz',
      otp: m.otp || m.code ? String(m.otp || m.code) : '',
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

async function fetchNenzMessage(mb, id) {
  const data = await apiJson(`${NENZ_API}/email/${encodeURIComponent(id)}`, { label: 'NenzMail' });
  const m = data?.email || data?.message || data;
  if (!m || (!m.subject && !m.text && !m.html)) {
    throw new Error('Message could not be loaded. It may have expired.');
  }
  const html = String(m.html || m.html_body || m.body_html || '');
  const text = String(m.text || m.text_body || m.body_text || m.body || '');
  const bodyHtml = html.trim() ? html : `<pre>${escapeHtml(text)}</pre>`;
  return {
    id: String(m.id || id),
    from: senderText(m.from || m.sender),
    to: String(m.to || mb.email),
    subject: String(m.subject || '(no subject)'),
    timestamp: Date.parse(m.date || m.received_at || m.created_at || '') || Date.now(),
    contentType: html.trim() ? 'text/html' : 'text',
    bodyHtml,
    bodyText: String(text || htmlToText(bodyHtml)).slice(0, 20000),
    hasAttachments: Boolean(m.hasAttachments || m.has_attachments),
    rawMime: null,
    otp: m.otp || m.code ? String(m.otp || m.code) : '',
  };
}

async function createKdigitalMailbox(name) {
  const local = name || randomLocalName('kls');
  const email = `${local}@${KDIGITAL_DOMAIN}`;
  return {
    id: uid(),
    provider: 'kdigitalhub',
    email,
    token: null,
    backingEmail: KDIGITAL_BACKING_EMAIL,
    name: local,
    createdAt: Date.now(),
    lastSync: 0,
    expired: false,
    readIds: [],
    hiddenIds: [],
  };
}

async function fetchKdigitalMessages(mb) {
  const backing = mb.backingEmail || KDIGITAL_BACKING_EMAIL;
  const list = await fetchMailtempoMessages({ ...mb, email: backing });
  return list.map((m) => ({ ...m, provider: 'kdigitalhub' }));
}

async function fetchKdigitalMessage(mb, id) {
  const backing = mb.backingEmail || KDIGITAL_BACKING_EMAIL;
  const full = await fetchMailtempoMessage({ ...mb, email: backing }, id);
  return { ...full, to: mb.email, provider: 'kdigitalhub' };
}

/* ---------------- sync ---------------- */

async function fetchMessages(mb) {
  if (mb.provider === 'maildrop') return fetchMaildropMessages(mb);
  if (mb.provider === 'mailtempo') return fetchMailtempoMessages(mb);
  if (mb.provider === 'mail123') return fetchMail123Messages(mb);
  if (mb.provider === 'tsukai') return fetchTsukaiMessages(mb);
  if (mb.provider === 'emailbin') return fetchEmailbinMessages(mb);
  if (mb.provider === 'nenz') return fetchNenzMessages(mb);
  if (mb.provider === 'kdigitalhub') return fetchKdigitalMessages(mb);
  return fetchGuerrillaMessages(mb);
}

async function fetchMessage(mb, id) {
  if (mb.provider === 'maildrop') return fetchMaildropMessage(mb, id);
  if (mb.provider === 'mailtempo') return fetchMailtempoMessage(mb, id);
  if (mb.provider === 'mail123') return fetchMail123Message(mb, id);
  if (mb.provider === 'tsukai') return fetchTsukaiMessage(mb, id);
  if (mb.provider === 'emailbin') return fetchEmailbinMessage(mb, id);
  if (mb.provider === 'nenz') return fetchNenzMessage(mb, id);
  if (mb.provider === 'kdigitalhub') return fetchKdigitalMessage(mb, id);
  return fetchGuerrillaMessage(mb, id);
}

function messagesFor(mb) {
  return view.messages.get(mb.id) || [];
}

function isRead(mb, msg) {
  return msg.read || (mb.readIds || []).includes(String(msg.id));
}

function unreadCount(mb) {
  return messagesFor(mb).filter((m) => !isRead(mb, m)).length;
}

function setStatus(kind, text) {
  if (!els.netStatus) return;
  els.netStatus.classList.remove('live', 'syncing', 'offline');
  els.netStatus.classList.add(kind);
  els.netStatusText.textContent = text;
}

function updateSyncLabel() {
  const mb = activeMailbox();
  if (!mb) { els.syncLabel.textContent = ''; return; }
  if (view.syncing && view.syncingMailboxId === mb.id) { els.syncLabel.textContent = 'Syncing…'; return; }
  if (mb.expired) { els.syncLabel.textContent = 'Session expired'; return; }
  if (mb.lastSync) {
    const t = new Date(mb.lastSync);
    els.syncLabel.textContent = `Updated ${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  } else {
    els.syncLabel.textContent = '';
  }
}

function updateTitle() {
  const unread = state.mailboxes.reduce((sum, mb) => sum + unreadCount(mb), 0);
  document.title = `${unread ? `(${unread}) ` : ''}KLS Temp Cloud — Free 24/7 Temp Mail`;
  if ('setAppBadge' in navigator) {
    if (unread > 0) navigator.setAppBadge(unread).catch(() => {});
    else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  }
}

function notifyNewMail(mb, newOnes) {
  const first = newOnes[0];
  const summary = newOnes.length === 1
    ? `${displaySender(first.from)}: ${first.subject}`
    : `${newOnes.length} new messages in ${mb.email}`;
  showToast(`New mail — ${summary}`);
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try {
      new Notification('KLS Temp Cloud — new mail', {
        body: `${mb.email}\n${summary}`,
        icon: './icon-192.png',
        tag: `kls-${mb.id}`,
      });
    } catch { /* notifications can fail silently on some platforms */ }
  }
}

async function syncMailbox(mb, { manual = false, silent = false } = {}) {
  if (!mb || view.syncingIds.has(mb.id)) return;
  const isActive = state.activeId === mb.id;
  let clearReader = false;
  view.syncingIds.add(mb.id);
  if (isActive) {
    view.syncing = true;
    view.syncingMailboxId = mb.id;
    view.lastError = '';
    setStatus('syncing', 'Syncing');
    updateSyncLabel();
    renderSidebar();
  }
  try {
    const fetched = await fetchMessages(mb);
    const hadKnown = Array.isArray(mb.knownIds);
    const knownSet = new Set(mb.knownIds || []);
    const newOnes = hadKnown ? fetched.filter((m) => !knownSet.has(m.id)) : [];
    const list = await mergeVault(mb, fetched);
    await vaultPutMessages(mb.id, list);
    view.messages.set(mb.id, list);
    const nextKnown = new Set([...(mb.knownIds || []), ...fetched.map((m) => String(m.id))]);
    mb.knownIds = [...nextKnown].slice(-200);
    mb.lastSync = Date.now();
    mb.expired = false;
    if (isActive && view.activeMessageId && !list.some((m) => m.id === view.activeMessageId)) {
      view.activeMessageId = null;
      view.activeMessage = null;
      view.readerState = 'empty';
      clearReader = true;
      closeReaderMobile();
    }
    saveState();
    if (newOnes.length && !silent) notifyNewMail(mb, newOnes);
    if (isActive && manual) showToast('Inbox refreshed');
  } catch (err) {
    if (err.code === 'RATE_LIMIT') {
      const retry = Number(err.retryAfter) || 15;
      view.rateLimits.set(mb.id, Date.now() + retry * 1000);
      if (isActive) {
        view.lastError = err.message || 'Rate limited';
        if (!silent) showToast(view.lastError);
      }
    } else if (err.code === 'EXPIRED') {
      mb.expired = true;
      if (!view.messages.has(mb.id)) {
        const stored = await vaultGetAll(mb.id);
        if (stored.length) view.messages.set(mb.id, stored.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)));
      }
      saveState();
      if (isActive) showToast('This address expired — old mail stays in your vault');
    } else {
      if (isActive) {
        view.lastError = err.message || 'Sync failed';
        if (!silent) showToast(view.lastError);
      }
    }
  } finally {
    view.syncingIds.delete(mb.id);
    if (isActive) {
      view.syncing = false;
      view.syncingMailboxId = null;
      if (state.activeId === mb.id) {
        if (navigator.onLine === false) setStatus('offline', 'Offline');
        else setStatus('live', 'Live');
        updateSyncLabel();
        renderSidebar();
        renderAddressCard();
        renderList();
        if (clearReader) renderReader();
      }
    } else {
      renderSidebar();
    }
  }
}

function syncActive(opts = {}) {
  const mb = activeMailbox();
  if (!mb) return;
  return syncMailbox(mb, opts);
}

function isRateLimited(mb) {
  const until = view.rateLimits.get(mb.id) || 0;
  if (!until) return false;
  if (until <= Date.now()) {
    view.rateLimits.delete(mb.id);
    return false;
  }
  return true;
}

async function syncInactive() {
  const jobs = state.mailboxes
    .filter((mb) => mb.id !== state.activeId && !mb.expired && !view.syncingIds.has(mb.id) && !isRateLimited(mb))
    .filter((mb) => mb.provider !== 'mail123')
    .map((mb) => syncMailbox(mb, { silent: true }));
  await Promise.allSettled(jobs);
}

function startPolling() {
  if (view.pollTimer) clearInterval(view.pollTimer);
  view.pollTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const mb = activeMailbox();
    if (!mb) return;
    view.pollTick += 1;
    const slowProvider = mb.provider === 'mailtempo' || mb.provider === 'mail123';
    if (!view.syncing && !isRateLimited(mb) && (!slowProvider || view.pollTick % 2 === 0)) syncActive();
    if (view.pollTick % 3 === 0) syncInactive();
  }, POLL_MS);
}

/* ---------------- rendering ---------------- */

function avatarLetter(from) {
  const name = String(from || '').replace(/^["']|["']$/g, '').trim();
  const match = name.match(/^([^<]+)</);
  const label = (match ? match[1] : name).trim();
  return (label[0] || '?').toUpperCase();
}

function displaySender(from) {
  const name = String(from || '').trim();
  const m = name.match(/^"?([^"<]+?)"?\s*<([^>]+)>$/);
  return m ? m[1].trim() : name;
}

function formatTime(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function extractOtp(text) {
  const clean = String(text || '');
  const patterns = [
    /(?:verification code|security code|confirmation code|one[- ]time code|otp|passcode|code|pin)[^\d]{0,40}(\d{4,8})/i,
    /\b(\d{6})\b/,
    /\b(\d{4,8})\b/,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (m) return m[1];
  }
  return null;
}

function htmlToText(html) {
  try {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    return doc.body.textContent || '';
  } catch {
    return String(html || '').replace(/<[^>]+>/g, ' ');
  }
}

function extractLinks(html) {
  const out = [];
  const seen = new Set();
  const add = (href, label) => {
    const clean = String(href || '').trim();
    if (!/^https?:\/\//i.test(clean) || seen.has(clean)) return;
    seen.add(clean);
    out.push({ href: clean, label: String(label || '').replace(/\s+/g, ' ').trim() || clean });
  };
  try {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    for (const a of doc.querySelectorAll('a[href]')) add(a.getAttribute('href'), a.textContent);
  } catch { /* fall through to text scan */ }
  const text = htmlToText(html);
  for (const match of text.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) add(match[0], match[0]);
  return out.slice(0, 6);
}

function linkHost(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return href;
  }
}

function renderLabelFilters() {
  if (!els.labelFilters) return;
  els.labelFilters.replaceChildren();
  const labels = ['All', ...new Set(['Temp', 'Gmail', 'EDU', 'Work', 'Teacher', ...state.mailboxes.map((mb) => mb.label || 'Temp')])];
  if (!labels.includes(view.labelFilter)) view.labelFilter = 'All';
  for (const label of labels) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'label-filter' + (view.labelFilter === label ? ' active' : '');
    btn.textContent = label;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', view.labelFilter === label ? 'true' : 'false');
    btn.addEventListener('click', () => {
      view.labelFilter = label;
      const visible = filteredMailboxes();
      if (visible.length && !visible.some((mb) => mb.id === state.activeId)) {
        selectMailbox(visible[0].id);
      } else {
        renderSidebar();
      }
    });
    els.labelFilters.append(btn);
  }
}

function renderSidebar() {
  renderLabelFilters();
  els.mailboxList.replaceChildren();
  if (!state.mailboxes.length) {
    const empty = document.createElement('div');
    empty.className = 'list-empty';
    empty.innerHTML = '<b>No addresses yet</b><span>Tap New to create your first temp inbox.</span>';
    els.mailboxList.append(empty);
    updateTitle();
    return;
  }
  const visible = filteredMailboxes();
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'list-empty';
    empty.innerHTML = `<b>No ${escapeHtml(view.labelFilter)} addresses</b><span>Create one with the New button.</span>`;
    els.mailboxList.append(empty);
    updateTitle();
    return;
  }
  for (const mb of visible) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mailbox-item' + (mb.id === state.activeId ? ' active' : '');
    btn.setAttribute('role', 'listitem');
    btn.title = mb.email;

    const avatar = document.createElement('span');
    const avatarTone = { maildrop: ' maildrop', mailtempo: ' tempo', mail123: ' mail123', tsukai: ' tsukai', emailbin: ' emailbin', nenz: ' nenz', kdigitalhub: ' kdigital' }[mb.provider] || '';
    avatar.className = 'mb-avatar' + avatarTone;
    avatar.textContent = (mb.email[0] || '?').toUpperCase();

    const body = document.createElement('span');
    body.className = 'mb-body';
    const addr = document.createElement('span');
    addr.className = 'mb-address';
    addr.textContent = mb.email;
    const meta = document.createElement('span');
    meta.className = 'mb-meta';
    const prov = document.createElement('span');
    prov.className = 'mb-provider';
    prov.textContent = providerLabel(mb.provider);
    meta.append(prov, makeLabelChip(mb.label));
    if (mb.expired) {
      const exp = document.createElement('span');
      exp.className = 'mb-expired';
      exp.textContent = '· Expired';
      meta.append(exp);
    }
    body.append(addr, meta);
    btn.append(avatar, body);

    const unread = unreadCount(mb);
    if (unread > 0) {
      const badge = document.createElement('span');
      badge.className = 'mb-unread';
      badge.textContent = String(unread);
      btn.append(badge);
    }
    btn.addEventListener('click', () => selectMailbox(mb.id));
    els.mailboxList.append(btn);
  }
  updateTitle();
}

function renderAddressCard() {
  const mb = activeMailbox();
  if (!mb) return;
  els.activeEmail.textContent = mb.email;
  els.activeMeta.replaceChildren();
  const chip = document.createElement('span');
  chip.className = 'provider-chip';
  chip.textContent = providerLabel(mb.provider);
  els.activeMeta.append(chip, makeLabelChip(mb.label));
  const info = document.createElement('span');
  info.textContent = `${providerRetention(mb.provider)} · address ${new Date(mb.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  els.activeMeta.append(info);

  els.expiredBanner.classList.toggle('hidden', !mb.expired);
  els.expiredText.textContent = mb.provider === 'maildrop'
    ? 'Maildrop may have purged this inbox. Create a fresh address to keep receiving mail.'
    : mb.provider === 'guerrilla'
      ? 'The temporary mailbox session is no longer active (Guerrilla Mail keeps sessions for about 1 hour of inactivity). Create a fresh address to keep receiving mail.'
      : 'This inbox could not be loaded. Create a fresh address to keep receiving mail.';
}

function renderList() {
  const mb = activeMailbox();
  if (!mb) return;
  const all = messagesFor(mb);
  const q = view.search.trim().toLowerCase();
  const filtered = q
    ? all.filter((m) => `${m.from} ${m.subject} ${m.excerpt} ${m.bodyText || ''}`.toLowerCase().includes(q))
    : all;

  els.inboxCount.textContent = q
    ? `${filtered.length} of ${all.length} messages`
    : `${all.length} message${all.length === 1 ? '' : 's'}`;
  els.markAllBtn.classList.toggle('hidden', unreadCount(mb) === 0);
  els.messageList.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'list-empty';
    if (mb.expired) {
      empty.innerHTML = '<b>Address expired</b><span>Create a new address to receive mail.</span>';
    } else if (q) {
      empty.innerHTML = '<b>No matches</b><span>Try a different search term.</span>';
    } else if (all.length === 0) {
      const waitText = `Use this address on any website. ${providerWaitText(mb.provider)}`;
      empty.innerHTML = `<b>Waiting for mail…</b><span>${escapeHtml(waitText)}</span>`;
    }
    els.messageList.append(empty);
    return;
  }

  for (const m of filtered) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'msg-item' + (isRead(mb, m) ? '' : ' unread') + (view.activeMessageId === m.id ? ' selected' : '');
    item.setAttribute('role', 'listitem');

    const avatar = document.createElement('span');
    avatar.className = 'msg-avatar';
    avatar.textContent = avatarLetter(m.from);

    const body = document.createElement('span');
    body.className = 'msg-body';

    const top = document.createElement('span');
    top.className = 'msg-top';
    const sender = document.createElement('span');
    sender.className = 'msg-sender';
    sender.textContent = displaySender(m.from);
    const time = document.createElement('span');
    time.className = 'msg-time';
    time.textContent = formatTime(m.timestamp);
    top.append(sender, time);

    const subject = document.createElement('span');
    subject.className = 'msg-subject';
    subject.textContent = m.subject;

    const excerpt = document.createElement('span');
    excerpt.className = 'msg-excerpt';
    excerpt.textContent = m.excerpt || '';

    body.append(top, subject, excerpt);
    const otp = m.otp || extractOtp(`${m.subject} ${m.excerpt}`);
    if (otp) {
      const badge = document.createElement('span');
      badge.className = 'msg-otp';
      badge.textContent = `OTP ${otp}`;
      body.append(badge);
    }

    item.append(avatar, body);
    item.addEventListener('click', () => openMessage(m.id));
    els.messageList.append(item);
  }
}

function sanitizeEmailHtml(html, allowImages) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, form, input, button, textarea, select, option, meta, link, base, title, noscript, template, svg, math').forEach((el) => el.remove());
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value || '';
      if (name.startsWith('on') || ['srcdoc', 'formaction', 'action', 'xlink:href', 'background', 'poster', 'dynsrc', 'lowsrc', 'ping'].includes(name)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === 'href') {
        const trimmed = value.trim();
        if (!/^(https?:|mailto:|tel:)/i.test(trimmed)) {
          el.removeAttribute(attr.name);
        } else if (el.tagName === 'A') {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
        continue;
      }
      if (name === 'src') {
        const trimmed = value.trim();
        const ok = allowImages ? /^(https?:|data:image\/)/i.test(trimmed) : /^data:image\//i.test(trimmed);
        if (!ok) {
          el.removeAttribute('src');
          if (el.tagName === 'IMG') el.setAttribute('data-blocked', '1');
        }
        continue;
      }
      if (name === 'srcset' || name === 'imagesrcset' || name === 'style') {
        if (name === 'style') {
          let safe = value
            .replace(/url\s*\([^)]*\)/gi, 'none')
            .replace(/expression\s*\(/gi, '')
            .replace(/@import/gi, '');
          el.setAttribute('style', safe);
        } else {
          el.removeAttribute(attr.name);
        }
      }
    }
    if (el.tagName === 'IMG' && el.getAttribute('data-blocked')) {
      el.setAttribute('src', 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="132" height="30"><rect width="132" height="30" rx="7" fill="#e2e8f0"/><text x="66" y="19" font-family="Arial,sans-serif" font-size="11" text-anchor="middle" fill="#64748b">Image blocked</text></svg>'));
      el.setAttribute('alt', 'Image blocked');
      el.setAttribute('title', 'Remote image blocked for privacy');
      el.removeAttribute('data-blocked');
    }
  }
  return doc.body.innerHTML;
}

function buildEmailDoc(msg, allowImages) {
  const raw = String(msg.bodyHtml || '');
  const looksHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
  let body;
  if (looksHtml) {
    body = sanitizeEmailHtml(raw, allowImages);
  } else {
    body = `<pre>${escapeHtml(raw)}</pre>`;
  }
  const imgSrc = allowImages ? 'https: http: data:' : 'data:';
  const csp = `default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; font-src data:; media-src 'none'; frame-src 'none';`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><style>
    html,body{margin:0;padding:0;background:#fff;color:#111827;}
    body{padding:16px;font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;word-break:break-word;overflow-wrap:anywhere;overflow-x:auto;}
    body *{max-width:100%!important;box-sizing:border-box;}
    pre{margin:0;white-space:pre-wrap;font:13px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;color:#111827;}
    img{max-width:100%!important;height:auto!important;}
    table{width:100%!important;max-width:100%!important;}
    td,th{max-width:100%!important;word-break:break-word;overflow-wrap:anywhere;}
    a{color:#047857;}
    blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #d1d5db;color:#4b5563;}
  </style></head><body>${body}</body></html>`;
}

function closeReaderMobile() {
  els.reader.classList.remove('open');
}

function renderReader() {
  const mb = activeMailbox();
  const container = els.reader;
  if (!mb) return;
  if (view.readerState === 'loading') {
    container.replaceChildren();
    const loading = document.createElement('div');
    loading.className = 'reader-loading';
    loading.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Loading message…</span>';
    container.append(loading);
    return;
  }
  if (view.readerState === 'error') {
    container.replaceChildren();
    const head = document.createElement('div');
    head.className = 'reader-head';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'icon-btn reader-back';
    back.setAttribute('aria-label', 'Back to inbox');
    back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
    back.addEventListener('click', () => { view.activeMessageId = null; view.activeMessage = null; view.readerState = 'empty'; closeReaderMobile(); renderList(); renderReader(); });
    head.append(back);
    container.append(head);
    const err = document.createElement('div');
    err.className = 'reader-error';
    err.textContent = view.readerError || 'Message could not be loaded.';
    container.append(err);
    return;
  }
  if (view.readerState !== 'ready' || !view.activeMessage) {
    container.replaceChildren();
    const empty = document.createElement('div');
    empty.className = 'reader-empty';
    empty.innerHTML = '<div class="reader-empty-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"/></svg></div><b>Select a message</b><span>Your emails will appear here automatically.</span>';
    container.append(empty);
    return;
  }

  const msg = view.activeMessage;
  container.replaceChildren();

  const head = document.createElement('div');
  head.className = 'reader-head';

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'icon-btn reader-back';
  back.setAttribute('aria-label', 'Back to inbox');
  back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
  back.addEventListener('click', () => {
    view.activeMessageId = null;
    view.activeMessage = null;
    view.readerState = 'empty';
    closeReaderMobile();
    renderList();
    renderReader();
  });

  const titleWrap = document.createElement('div');
  titleWrap.className = 'reader-title-wrap';
  const subject = document.createElement('h2');
  subject.className = 'reader-subject';
  subject.textContent = msg.subject;
  const meta = document.createElement('div');
  meta.className = 'reader-meta';
  const fromEl = document.createElement('span');
  fromEl.append('From ', Object.assign(document.createElement('b'), { textContent: displaySender(msg.from) }));
  const dateEl = document.createElement('span');
  dateEl.textContent = new Date(msg.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  meta.append(fromEl, dateEl);
  titleWrap.append(subject, meta);

  const actions = document.createElement('div');
  actions.className = 'reader-actions';
  const emlBtn = document.createElement('button');
  emlBtn.type = 'button';
  emlBtn.className = 'btn ghost sm';
  emlBtn.textContent = 'EML';
  emlBtn.title = 'Download .eml';
  emlBtn.addEventListener('click', () => downloadEml(mb, msg));
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'btn danger-ghost sm';
  const localHide = mb.provider !== 'guerrilla';
  delBtn.textContent = localHide ? 'Hide' : 'Delete';
  delBtn.title = localHide ? 'Hide this message locally' : 'Delete message';
  delBtn.addEventListener('click', () => removeMessage(mb, msg.id));
  actions.append(emlBtn, delBtn);

  head.append(back, titleWrap, actions);

  const body = document.createElement('div');
  body.className = 'reader-body';

  const textForOtp = htmlToText(msg.bodyHtml) + ' ' + msg.subject;
  const otp = msg.otp || extractOtp(textForOtp);
  if (otp) {
    const card = document.createElement('div');
    card.className = 'otp-card';
    const left = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'otp-label';
    label.textContent = 'Detected code';
    const code = document.createElement('div');
    code.className = 'otp-code';
    code.textContent = otp;
    left.append(label, code);
    const copyOtp = document.createElement('button');
    copyOtp.type = 'button';
    copyOtp.className = 'btn primary sm';
    copyOtp.textContent = 'Copy code';
    copyOtp.addEventListener('click', () => copyText(otp, 'Code copied'));
    card.append(left, copyOtp);
    body.append(card);
  }

  const links = extractLinks(msg.bodyHtml);
  if (links.length) {
    const linksCard = document.createElement('div');
    linksCard.className = 'links-card';
    const linksHead = document.createElement('div');
    linksHead.className = 'links-head';
    linksHead.textContent = 'Links in this email';
    const linksList = document.createElement('div');
    linksList.className = 'links-list';
    links.forEach((link, index) => {
      const a = document.createElement('a');
      a.className = 'link-pill';
      a.href = link.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const label = document.createElement('span');
      label.className = 'link-label';
      const shortLabel = link.label.length > 34 ? link.label.slice(0, 32).trim() + '…' : link.label;
      label.textContent = shortLabel && !/^https?:\/\//i.test(shortLabel) ? shortLabel : `Open link ${index + 1}`;
      const host = document.createElement('span');
      host.className = 'link-host';
      host.textContent = linkHost(link.href);
      a.append(label, host);
      linksList.append(a);
    });
    linksCard.append(linksHead, linksList);
    body.append(linksCard);
  }

  const tools = document.createElement('div');
  tools.className = 'reader-tools';
  const note = document.createElement('span');
  note.className = 'reader-note';
  note.textContent = view.loadImages ? 'Remote images are shown — sender can see they were opened.' : 'Remote images are blocked for your privacy.';
  const imgBtn = document.createElement('button');
  imgBtn.type = 'button';
  imgBtn.className = 'btn ghost sm';
  imgBtn.textContent = view.loadImages ? 'Block images' : 'Load images';
  imgBtn.addEventListener('click', () => {
    view.loadImages = !view.loadImages;
    renderReader();
  });
  tools.append(note, imgBtn);
  body.append(tools);

  const frameWrap = document.createElement('div');
  frameWrap.className = 'frame-wrap';
  const frame = document.createElement('iframe');
  frame.className = 'mail-frame';
  frame.title = 'Email content';
  frame.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.addEventListener('load', () => {
    try {
      const innerWidth = frame.contentWindow.innerWidth;
      const rect = frameWrap.getBoundingClientRect();
      if (innerWidth > 0 && rect.width > 0) {
        const ratio = rect.width / innerWidth;
        if (ratio > 1.25) {
          frame.style.width = `${rect.width * ratio}px`;
          frame.style.height = `${rect.height * ratio}px`;
          frame.style.transform = `scale(${1 / ratio})`;
          frame.style.transformOrigin = 'top left';
        }
      }
      const doc = frame.contentDocument;
      if (doc) {
        const innerWidth = frame.contentWindow.innerWidth;
        const contentWidth = Math.max(doc.documentElement.scrollWidth, doc.body ? doc.body.scrollWidth : 0);
        if (innerWidth > 0 && contentWidth > innerWidth + 2) {
          const fit = Math.max(0.5, innerWidth / contentWidth);
          doc.documentElement.style.zoom = String(fit);
        }
      }
    } catch { /* cross-origin should not happen, but never break the reader */ }
  });
  frame.srcdoc = buildEmailDoc(msg, view.loadImages);
  frameWrap.append(frame);
  body.append(frameWrap);

  if (msg.hasAttachments) {
    const attNote = document.createElement('div');
    attNote.className = 'reader-note';
    attNote.textContent = 'This message has attachments. Open it in the provider inbox to download them.';
    body.append(attNote);
  }

  container.append(head, body);
}

/* ---------------- actions ---------------- */

function selectMailbox(id) {
  if (state.activeId === id) {
    if (window.matchMedia('(max-width: 860px)').matches) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }
  state.activeId = id;
  view.activeMessageId = null;
  view.activeMessage = null;
  view.readerState = 'empty';
  view.readerError = '';
  view.search = '';
  els.searchInput.value = '';
  closeReaderMobile();
  saveState();
  renderAll();
  const mb = activeMailbox();
  if (mb && !mb.expired) syncActive();
  else if (mb) renderReader();
}

function renderAll() {
  const mb = activeMailbox();
  if (!mb) {
    els.emptyState.classList.remove('hidden');
    els.inboxView.classList.add('hidden');
    renderSidebar();
    return;
  }
  els.emptyState.classList.add('hidden');
  els.inboxView.classList.remove('hidden');
  renderSidebar();
  renderAddressCard();
  renderList();
  renderReader();
  updateSyncLabel();
}

async function openMessage(id) {
  const mb = activeMailbox();
  if (!mb) return;
  const item = messagesFor(mb).find((m) => m.id === id);
  if (!item) return;
  if (!mb.readIds.includes(id)) {
    mb.readIds.push(id);
    saveState();
  }
  if (mb.provider === 'guerrilla') markGuerrillaRead(mb, id);
  view.activeMessageId = id;
  view.activeMessage = null;
  view.readerState = 'loading';
  view.readerError = '';
  view.loadImages = false;
  els.reader.classList.add('open');
  renderSidebar();
  renderList();
  if (item.bodyHtml) {
    view.activeMessage = {
      id: item.id,
      from: item.from,
      to: item.to || mb.email,
      subject: item.subject,
      timestamp: item.timestamp,
      contentType: item.contentType || 'text/html',
      bodyHtml: item.bodyHtml,
      bodyText: item.bodyText || '',
      rawMime: item.rawMime || null,
      hasAttachments: Boolean(item.hasAttachments),
      otp: item.otp || '',
    };
    view.readerState = 'ready';
    renderReader();
    return;
  }
  renderReader();
  try {
    const full = await fetchMessage(mb, id);
    if (view.activeMessageId !== id) return;
    view.activeMessage = full;
    view.readerState = 'ready';
    await vaultPutMessage(mb.id, full);
    const updated = messagesFor(mb).map((m) => (m.id === id ? {
      ...m,
      bodyHtml: full.bodyHtml,
      bodyText: full.bodyText,
      rawMime: full.rawMime,
      to: full.to,
      contentType: full.contentType,
      stored: true,
    } : m));
    view.messages.set(mb.id, updated);
    renderReader();
  } catch (err) {
    if (view.activeMessageId !== id) return;
    if (err.code === 'EXPIRED') {
      mb.expired = true;
      saveState();
      renderAddressCard();
      renderSidebar();
    }
    view.readerError = err.message || 'Message could not be loaded.';
    view.readerState = 'error';
    renderReader();
  }
}

async function removeMessage(mb, id) {
  const item = messagesFor(mb).find((m) => m.id === id);
  if (!item) return;
  if (mb.provider === 'guerrilla' && !item.archived) {
    try {
      await deleteGuerrillaMessage(mb, id);
    } catch (err) {
      if (!mb.expired) {
        showToast(err.message || 'Could not delete message');
        return;
      }
    }
  } else if (mb.provider !== 'guerrilla') {
    if (!mb.hiddenIds.includes(id)) mb.hiddenIds.push(id);
  }
  await vaultDeleteMessage(mb.id, id);
  const list = messagesFor(mb).filter((m) => m.id !== id);
  view.messages.set(mb.id, list);
  if (view.activeMessageId === id) {
    view.activeMessageId = null;
    view.activeMessage = null;
    view.readerState = 'empty';
    closeReaderMobile();
  }
  saveState();
  renderSidebar();
  renderList();
  renderReader();
  showToast(mb.provider === 'guerrilla' ? 'Message deleted' : 'Hidden locally');
}

function buildEml(mb, msg) {
  if (msg.rawMime) return String(msg.rawMime);
  const headers = [
    `From: ${msg.from || ''}`,
    `To: ${msg.to || mb.email}`,
    `Subject: ${msg.subject || ''}`,
    `Date: ${new Date(msg.timestamp || Date.now()).toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${String(msg.bodyHtml || '')}`;
}

function downloadEml(mb, msg) {
  try {
    const blob = new Blob([buildEml(mb, msg)], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const safeSubject = String(msg.subject || 'message').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'message';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeSubject}.eml`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('EML downloaded');
  } catch {
    showToast('Could not download EML');
  }
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(successMsg || 'Copied');
  } catch {
    showToast('Copy failed — select and copy manually');
  }
}

function showToast(text) {
  els.toast.textContent = text;
  els.toast.classList.add('show');
  if (view.toastTimer) clearTimeout(view.toastTimer);
  view.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
}

function openNewDialog(opts = {}) {
  els.formError.classList.add('hidden');
  els.formError.textContent = '';
  els.nameInput.value = opts.name || '';
  els.nameInput.placeholder = `e.g. ${randomLocalName('kls')}`;
  if (opts.provider) {
    const radio = els.newForm.querySelector(`input[name="provider"][value="${opts.provider}"]`);
    if (radio) radio.checked = true;
  }
  if (els.labelSelect) els.labelSelect.value = opts.label || 'Temp';
  updateProviderUI();
  if (typeof els.newDialog.showModal === 'function') els.newDialog.showModal();
  else els.newDialog.setAttribute('open', '');
  setTimeout(() => {
    if (providerRandomOnly(selectedProvider())) els.createBtn.focus();
    else els.nameInput.focus();
  }, 50);
}

function closeNewDialog() {
  if (typeof els.newDialog.close === 'function') els.newDialog.close();
  else els.newDialog.removeAttribute('open');
}

function selectedProvider() {
  const checked = els.newForm.querySelector('input[name="provider"]:checked');
  return checked ? checked.value : 'mailtempo';
}

function updateProviderUI() {
  const provider = selectedProvider();
  for (const card of els.newForm.querySelectorAll('.provider-card')) {
    card.classList.toggle('selected', card.dataset.provider === provider);
  }
  const randomOnly = providerRandomOnly(provider);
  els.nameInput.disabled = randomOnly;
  els.randomNameBtn.disabled = randomOnly;
  if (randomOnly) els.nameInput.value = '';
  els.nameInput.placeholder = randomOnly ? 'Auto-generated by provider' : `e.g. ${randomLocalName('kls')}`;
  const showDomain = provider === 'mail123';
  if (els.domainSelectField) els.domainSelectField.classList.toggle('hidden', !showDomain);
  if (showDomain && els.domainSelect) {
    if (!els.domainSelect.options.length) {
      for (const d of MAIL123_FALLBACK_DOMAINS) {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = `@${d}`;
        els.domainSelect.append(opt);
      }
      els.domainSelect.value = 'mail123.fr';
    }
    loadMail123Domains().then(({ domains, primary }) => {
      if (selectedProvider() !== 'mail123') return;
      const current = els.domainSelect.value;
      els.domainSelect.replaceChildren();
      for (const d of domains) {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = `@${d}`;
        els.domainSelect.append(opt);
      }
      els.domainSelect.value = domains.includes(current) ? current : primary;
      els.domainHint.textContent = `@${els.domainSelect.value}`;
    });
  }
  let domainHint = '@auto';
  if (provider === 'maildrop') domainHint = '@maildrop.cc';
  else if (provider === 'mailtempo') domainHint = '@mailtempo.com';
  else if (provider === 'emailbin') domainHint = '@emailbin.net';
  else if (provider === 'tsukai') domainHint = '@postmarkbox.uk';
  else if (provider === 'mail123') domainHint = `@${(els.domainSelect && els.domainSelect.value) || 'mail123.fr'}`;
  else if (provider === 'kdigitalhub') domainHint = `@${KDIGITAL_DOMAIN}`;
  els.domainHint.textContent = domainHint;
  if (provider === 'kdigitalhub') {
    els.nameHint.textContent = 'Your own domain — accepted on strict sites that block disposable email. Choose any name; Cloudflare Email Routing forwards it to a private MailTempo inbox and KLS Temp reads it here. All aliases share one forwarded inbox; mail kept 60 days.';
  } else if (provider === 'mailtempo') {
    els.nameHint.textContent = 'Leave empty for a random name. Lowercase letters, numbers, dots, dashes or underscores, 3–30 characters. Public inbox; mail kept 60 days; delivery can take up to ~75 seconds. Works on strict sites like doremi.ai.';
  } else if (provider === 'mail123') {
    els.nameHint.textContent = 'Random address on the selected domain. Mail123 has 15 domains and keeps mail 7 days. If a strict site rejects one domain, choose another domain or provider.';
  } else if (provider === 'tsukai') {
    els.nameHint.textContent = 'Random address on postmarkbox.uk. Mail kept 24 hours; public inbox. Delivery is usually quick.';
  } else if (provider === 'emailbin') {
    els.nameHint.textContent = 'Custom or random name; lowercase letters and numbers only, 3–30 characters. Ephemeral public inbox; delivery can take 1–2 minutes.';
  } else if (provider === 'nenz') {
    els.nameHint.textContent = 'Random address on a NenzMail domain (zlkcyber.xyz, nenzmail.xyz and others). Mail kept about 1 hour; public inbox.';
  } else if (provider === 'maildrop') {
    els.nameHint.textContent = 'Maildrop inboxes are public: anyone who knows the name can read them. Use an unguessable name; mail is kept up to 24 hours.';
  } else {
    els.nameHint.textContent = 'Leave empty for a random name. Lowercase letters and numbers, 3–30 characters. Mail is kept about 1 hour.';
  }
  els.nameInput.setAttribute('inputmode', 'latin');
}

function setCreating(flag) {
  view.creating = flag;
  els.createBtn.disabled = flag;
  els.createLabel.textContent = flag ? 'Creating…' : 'Create address';
  els.createSpinner.classList.toggle('hidden', !flag);
}

async function handleCreateSubmit(event) {
  event.preventDefault();
  if (view.creating) return;
  const provider = selectedProvider();
  const rawName = normalizeName(els.nameInput.value);
  els.formError.classList.add('hidden');
  if (rawName && !providerRandomOnly(provider)) {
    const err = validateName(rawName, provider);
    if (err) {
      els.formError.textContent = err;
      els.formError.classList.remove('hidden');
      els.nameInput.focus();
      return;
    }
  }
  setCreating(true);
  try {
    let mailbox;
    if (provider === 'maildrop') mailbox = await createMaildropMailbox(rawName || null);
    else if (provider === 'mailtempo') mailbox = await createMailtempoMailbox(rawName || null);
    else if (provider === 'mail123') mailbox = await createMail123Mailbox(els.domainSelect ? els.domainSelect.value : 'mail123.fr');
    else if (provider === 'tsukai') mailbox = await createTsukaiMailbox();
    else if (provider === 'emailbin') mailbox = await createEmailbinMailbox(rawName || null);
    else if (provider === 'nenz') mailbox = await createNenzMailbox();
    else if (provider === 'kdigitalhub') mailbox = await createKdigitalMailbox(rawName || null);
    else mailbox = await createGuerrillaMailbox(rawName || null);
    mailbox.label = (els.labelSelect && els.labelSelect.value) || 'Temp';
    state.mailboxes.unshift(mailbox);
    state.activeId = mailbox.id;
    view.messages.delete(mailbox.id);
    view.activeMessageId = null;
    view.activeMessage = null;
    view.readerState = 'empty';
    view.search = '';
    view.labelFilter = 'All';
    els.searchInput.value = '';
    saveState();
    closeNewDialog();
    renderAll();
    showToast(`Created ${mailbox.email}`);
    syncActive();
  } catch (err) {
    els.formError.textContent = err.message || 'Could not create the address. Try again.';
    els.formError.classList.remove('hidden');
  } finally {
    setCreating(false);
  }
}

function openForwardDialog() {
  const active = activeMailbox();
  const maildrop = active && active.provider === 'maildrop'
    ? active
    : state.mailboxes.find((mb) => mb.provider === 'maildrop');
  if (maildrop) {
    els.forwardAddress.textContent = maildrop.email;
    els.forwardAddressBox.classList.remove('hidden');
    els.forwardCreateBtn.textContent = 'Copy this address';
    els.forwardCreateBtn.dataset.mode = 'copy';
  } else {
    els.forwardAddress.textContent = '';
    els.forwardAddressBox.classList.add('hidden');
    els.forwardCreateBtn.textContent = 'Create Maildrop address';
    els.forwardCreateBtn.dataset.mode = 'create';
  }
  if (typeof els.forwardDialog.showModal === 'function') els.forwardDialog.showModal();
  else els.forwardDialog.setAttribute('open', '');
}

function closeForwardDialog() {
  if (typeof els.forwardDialog.close === 'function') els.forwardDialog.close();
  else els.forwardDialog.removeAttribute('open');
}

function handleForwardCreate() {
  if (els.forwardCreateBtn.dataset.mode === 'copy') {
    copyText(els.forwardAddress.textContent, 'Forwarding address copied');
    return;
  }
  closeForwardDialog();
  openNewDialog({ provider: 'maildrop', label: 'Temp', name: randomLocalName('kls') });
}

async function removeActiveMailbox() {
  const mb = activeMailbox();
  if (!mb) return;
  const ok = window.confirm(`Remove ${mb.email} from this device?`);
  if (!ok) return;
  await vaultClearMailbox(mb.id);
  state.mailboxes = state.mailboxes.filter((m) => m.id !== mb.id);
  view.messages.delete(mb.id);
  state.activeId = state.mailboxes[0]?.id || null;
  view.activeMessageId = null;
  view.activeMessage = null;
  view.readerState = 'empty';
  view.search = '';
  els.searchInput.value = '';
  closeReaderMobile();
  saveState();
  renderAll();
  showToast('Address removed');
  const next = activeMailbox();
  if (next && !next.expired) syncActive();
}

async function vaultGetAllMessages() {
  const db = await vaultOpen();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE, 'readonly');
      const req = tx.objectStore(VAULT_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function normalizeBackupMailbox(raw) {
  if (!raw || !raw.email || !raw.provider) return null;
  return {
    id: String(raw.id || uid()),
    provider: ['guerrilla', 'maildrop', 'mailtempo', 'mail123', 'tsukai', 'emailbin', 'nenz', 'kdigitalhub'].includes(raw.provider) ? raw.provider : 'guerrilla',
    email: String(raw.email),
    token: raw.token ? String(raw.token) : null,
    backingEmail: raw.backingEmail ? String(raw.backingEmail) : null,
    name: String(raw.name || String(raw.email).split('@')[0]),
    createdAt: Number(raw.createdAt) || Date.now(),
    lastSync: Number(raw.lastSync) || 0,
    expired: Boolean(raw.expired),
    readIds: Array.isArray(raw.readIds) ? raw.readIds.map(String) : [],
    hiddenIds: Array.isArray(raw.hiddenIds) ? raw.hiddenIds.map(String) : [],
    knownIds: Array.isArray(raw.knownIds) ? raw.knownIds.map(String) : undefined,
    label: String(raw.label || 'Temp'),
  };
}

async function openSettingsDialog() {
  if (typeof els.settingsDialog.showModal === 'function') els.settingsDialog.showModal();
  else els.settingsDialog.setAttribute('open', '');
  els.vaultStats.textContent = 'Checking…';
  const entries = await vaultGetAllMessages();
  els.vaultStats.textContent = `${state.mailboxes.length} address${state.mailboxes.length === 1 ? '' : 'es'} · ${entries.length} message${entries.length === 1 ? '' : 's'} saved in this browser`;
}

function closeSettingsDialog() {
  if (typeof els.settingsDialog.close === 'function') els.settingsDialog.close();
  else els.settingsDialog.removeAttribute('open');
}

async function exportBackup() {
  try {
    const entries = await vaultGetAllMessages();
    const backup = {
      app: 'KLS Temp Cloud',
      version: 3,
      exportedAt: new Date().toISOString(),
      mailboxes: state.mailboxes.map((mb) => ({ ...mb })),
      messages: entries,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kls-temp-backup-${stamp}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Backup exported (${entries.length} messages)`);
  } catch {
    showToast('Could not export backup');
  }
}

async function importBackup(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.mailboxes)) throw new Error('Invalid backup file');
    const idMap = new Map();
    let added = 0;
    for (const raw of data.mailboxes) {
      const mb = normalizeBackupMailbox(raw);
      if (!mb) continue;
      let existing = state.mailboxes.find((m) => m.id === mb.id)
        || state.mailboxes.find((m) => m.provider === mb.provider && m.email.toLowerCase() === mb.email.toLowerCase());
      if (existing) {
        if (mb.token) existing.token = mb.token;
        if (mb.label) existing.label = mb.label;
        existing.readIds = [...new Set([...(existing.readIds || []), ...mb.readIds])];
        existing.knownIds = [...new Set([...(existing.knownIds || []), ...(mb.knownIds || [])])];
        idMap.set(String(raw.id || mb.id), existing.id);
      } else {
        state.mailboxes.push(mb);
        idMap.set(String(raw.id || mb.id), mb.id);
        added += 1;
      }
    }
    const messages = Array.isArray(data.messages) ? data.messages : [];
    const grouped = new Map();
    for (const msg of messages) {
      if (!msg || !msg.mailboxId || !msg.id) continue;
      const targetId = idMap.get(String(msg.mailboxId)) || msg.mailboxId;
      if (!grouped.has(targetId)) grouped.set(targetId, []);
      grouped.get(targetId).push({ ...msg, mailboxId: targetId, key: `${targetId}:${msg.id}` });
    }
    let restored = 0;
    for (const [mailboxId, list] of grouped) {
      await vaultPutMessages(mailboxId, list);
      restored += list.length;
    }
    view.messages.clear();
    state.activeId = state.activeId || state.mailboxes[0]?.id || null;
    saveState();
    await Promise.allSettled(state.mailboxes.map((mb) => hydrateVault(mb)));
    renderAll();
    if (activeMailbox() && !activeMailbox().expired) syncActive();
    showToast(`Backup imported — ${added} new address${added === 1 ? '' : 'es'}, ${restored} message${restored === 1 ? '' : 's'}`);
    closeSettingsDialog();
  } catch (err) {
    showToast(err.message === 'Invalid backup file' ? 'Invalid backup file' : 'Could not import backup');
  }
}

function openQrDialog() {
  const mb = activeMailbox();
  if (!mb) return;
  try {
    if (typeof qrcode !== 'function') throw new Error('QR library missing');
    const qr = qrcode(0, 'M');
    qr.addData(mb.email);
    qr.make();
    els.qrCode.innerHTML = qr.createSvgTag(6, 4);
    els.qrAddress.textContent = mb.email;
    if (typeof els.qrDialog.showModal === 'function') els.qrDialog.showModal();
    else els.qrDialog.setAttribute('open', '');
  } catch {
    showToast('Could not generate QR code');
  }
}

function closeQrDialog() {
  if (typeof els.qrDialog.close === 'function') els.qrDialog.close();
  else els.qrDialog.removeAttribute('open');
}

/* ---------------- bulk MailTempo addresses ---------------- */

const BULK_ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789';
const BULK_MAX = 10000;

function bulkRandomBytes(length) {
  const out = new Uint8Array(length);
  if (crypto.getRandomValues) {
    for (let i = 0; i < length; i += 65536) {
      crypto.getRandomValues(out.subarray(i, Math.min(length, i + 65536)));
    }
  } else {
    for (let i = 0; i < length; i++) out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

function generateMailtempoAddresses(count, prefixRaw) {
  const prefix = String(prefixRaw || 'kls').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'kls';
  const suffixLen = Math.max(8, Math.min(12, 30 - prefix.length));
  const out = [];
  const seen = new Set();
  while (out.length < count) {
    const bytes = bulkRandomBytes((count - out.length) * suffixLen);
    let pos = 0;
    while (pos + suffixLen <= bytes.length && out.length < count) {
      let suffix = '';
      for (let i = 0; i < suffixLen; i++) suffix += BULK_ALPHABET[bytes[pos++] % BULK_ALPHABET.length];
      const email = `${prefix}${suffix}@${MAILTEMPO_DOMAIN}`;
      if (seen.has(email)) continue;
      seen.add(email);
      out.push(email);
    }
  }
  return out;
}

function renderBulkPreview() {
  const list = view.bulk.addresses;
  const has = list.length > 0;
  els.bulkSummary.textContent = has
    ? `${list.length.toLocaleString()} MailTempo addresses generated`
    : 'No addresses generated yet.';
  els.bulkPreview.textContent = has
    ? `${list.slice(0, 50).join('\n')}${list.length > 50 ? `\n… and ${(list.length - 50).toLocaleString()} more` : ''}`
    : 'Click Generate to create addresses.';
  for (const btn of [els.bulkDownloadTxt, els.bulkDownloadCsv, els.bulkCopyBtn]) btn.disabled = !has;
}

function handleBulkGenerate() {
  els.bulkError.classList.add('hidden');
  els.bulkError.textContent = '';
  const count = Math.max(1, Math.min(BULK_MAX, Number.parseInt(els.bulkCount.value, 10) || BULK_MAX));
  els.bulkCount.value = String(count);
  view.bulk.addresses = generateMailtempoAddresses(count, els.bulkPrefix.value);
  els.bulkOpenInput.value = view.bulk.addresses[0] || '';
  renderBulkPreview();
  showToast(`Generated ${count.toLocaleString()} MailTempo addresses`);
}

function downloadBlobFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function handleBulkDownload(format) {
  const list = view.bulk.addresses;
  if (!list.length) {
    showToast('Generate addresses first');
    return;
  }
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  if (format === 'csv') {
    const rows = ['email,local_part,domain', ...list.map((email) => {
      const [local, domain] = email.split('@');
      return `${email},${local},${domain}`;
    })];
    downloadBlobFile(new Blob([rows.join('\n') + '\n'], { type: 'text/csv' }), `kls-mailtempo-${list.length}-${stamp}.csv`);
    showToast('CSV downloaded');
  } else {
    downloadBlobFile(new Blob([list.join('\n') + '\n'], { type: 'text/plain' }), `kls-mailtempo-${list.length}-${stamp}.txt`);
    showToast('TXT downloaded');
  }
}

function handleBulkCopy() {
  if (!view.bulk.addresses.length) {
    showToast('Generate addresses first');
    return;
  }
  copyText(view.bulk.addresses.join('\n'), `Copied ${view.bulk.addresses.length.toLocaleString()} addresses`);
}

async function openBulkAddress() {
  els.bulkError.classList.add('hidden');
  els.bulkError.textContent = '';
  const raw = String(els.bulkOpenInput.value || '').trim().toLowerCase();
  const match = raw.match(/^([a-z0-9][a-z0-9._-]*[a-z0-9])@mailtempo\.com$/);
  if (!match) {
    els.bulkError.textContent = 'Enter a MailTempo address ending with @mailtempo.com.';
    els.bulkError.classList.remove('hidden');
    els.bulkOpenInput.focus();
    return;
  }
  const local = match[1];
  const err = validateName(local, 'mailtempo');
  if (err) {
    els.bulkError.textContent = err;
    els.bulkError.classList.remove('hidden');
    els.bulkOpenInput.focus();
    return;
  }
  const email = `${local}@${MAILTEMPO_DOMAIN}`;
  const existing = state.mailboxes.find((mb) => mb.provider === 'mailtempo' && mb.email.toLowerCase() === email);
  if (existing) {
    closeBulkDialog();
    selectMailbox(existing.id);
    showToast('Mailbox already saved');
    return;
  }
  els.bulkOpenBtn.disabled = true;
  try {
    const mailbox = await createMailtempoMailbox(local);
    mailbox.label = 'Temp';
    state.mailboxes.unshift(mailbox);
    state.activeId = mailbox.id;
    view.messages.delete(mailbox.id);
    view.activeMessageId = null;
    view.activeMessage = null;
    view.readerState = 'empty';
    view.search = '';
    view.labelFilter = 'All';
    els.searchInput.value = '';
    saveState();
    closeBulkDialog();
    renderAll();
    showToast(`Opened ${mailbox.email}`);
    syncActive();
  } catch (err) {
    els.bulkError.textContent = err.message || 'Could not open this address.';
    els.bulkError.classList.remove('hidden');
  } finally {
    els.bulkOpenBtn.disabled = false;
  }
}

function openBulkDialog() {
  els.bulkError.classList.add('hidden');
  els.bulkError.textContent = '';
  if (!els.bulkCount.value) els.bulkCount.value = String(BULK_MAX);
  if (!els.bulkPrefix.value) els.bulkPrefix.value = 'kls';
  if (!view.bulk.addresses.length) handleBulkGenerate();
  else renderBulkPreview();
  if (typeof els.bulkDialog.showModal === 'function') els.bulkDialog.showModal();
  else els.bulkDialog.setAttribute('open', '');
}

function closeBulkDialog() {
  if (typeof els.bulkDialog.close === 'function') els.bulkDialog.close();
  else els.bulkDialog.removeAttribute('open');
}

/* ---------------- temp SMS (TempSMSBox public API) ---------------- */

const SMS_API = 'https://tempsmsbox.com/api/v1';
const SMS_PREF_KEY = 'klstemp.cloud.sms.v1';

function smsLoadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(SMS_PREF_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function smsSavePrefs() {
  try {
    localStorage.setItem(SMS_PREF_KEY, JSON.stringify({
      country: view.sms.country || '',
      number: view.sms.activeNumber || '',
    }));
  } catch { /* ignore storage errors */ }
}

async function smsFetch(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${SMS_API}${path}`, { cache: 'no-store', signal: controller.signal });
    if (!res.ok) throw new Error(`SMS service returned HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('SMS service timed out');
    throw err instanceof Error ? err : new Error('SMS service unavailable');
  } finally {
    clearTimeout(timer);
  }
}

function smsTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff >= 0 && diff < 60000) return 'just now';
  if (diff >= 0 && diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff >= 0 && diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function decodeSmsText(text) {
  return String(text || '')
    .replace(/&#13;|&#x0?d;/gi, '\n')
    .replace(/&#10;|&#x0?a;/gi, '\n')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'");
}

function smsPlaceholder(text) {
  const div = document.createElement('div');
  div.className = 'sms-placeholder';
  div.textContent = text;
  return div;
}

function renderSmsActiveMeta() {
  const meta = view.sms.activeMeta || {};
  const parts = [];
  if (meta.country_name) parts.push(meta.country_name);
  if (meta.status) parts.push(meta.status);
  if (meta.last_message_at) parts.push(`last SMS ${smsTime(meta.last_message_at)}`);
  if (meta.messages_total !== undefined) parts.push(`${meta.messages_total} total`);
  els.smsActiveMeta.textContent = parts.join(' · ') || 'Waiting for incoming SMS…';
}

function renderSmsNumbers() {
  els.smsNumberList.replaceChildren();
  els.smsNumbersCount.textContent = view.sms.numbers.length ? `${view.sms.numbers.length} available` : '';
  if (!view.sms.numbers.length) {
    els.smsNumberList.append(smsPlaceholder('No numbers for this country right now. Try another country or refresh.'));
    return;
  }
  for (const item of view.sms.numbers) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sms-number-item' + (item.number === view.sms.activeNumber ? ' active' : '');
    const num = document.createElement('code');
    num.textContent = item.number;
    const meta = document.createElement('span');
    const bits = [item.country_name || item.country];
    if (item.last_message_at) bits.push(smsTime(item.last_message_at));
    if (item.messages_total !== undefined) bits.push(`${item.messages_total} msgs`);
    meta.textContent = bits.join(' · ');
    btn.append(num, meta);
    btn.addEventListener('click', () => selectSmsNumber(item.number));
    els.smsNumberList.append(btn);
  }
}

function renderSmsMessages() {
  els.smsMessageList.replaceChildren();
  if (!view.sms.messages.length) {
    const empty = document.createElement('div');
    empty.className = 'sms-empty';
    empty.innerHTML = '<b>No SMS yet</b><span>Use this number on a site. New messages appear automatically within a few seconds.</span>';
    els.smsMessageList.append(empty);
    return;
  }
  for (const msg of view.sms.messages) {
    const card = document.createElement('div');
    card.className = 'sms-msg';
    const head = document.createElement('div');
    head.className = 'sms-msg-head';
    const from = document.createElement('span');
    from.className = 'sms-msg-from';
    from.textContent = msg.from || 'Unknown sender';
    const time = document.createElement('span');
    time.className = 'sms-msg-time';
    time.textContent = smsTime(msg.received_at);
    head.append(from, time);
    const text = document.createElement('div');
    text.className = 'sms-msg-text';
    const decodedText = decodeSmsText(msg.text || '');
    text.textContent = decodedText;
    card.append(head, text);
    const code = msg.code || extractOtp(decodedText);
    if (code) {
      const row = document.createElement('div');
      row.className = 'sms-msg-code';
      const pill = document.createElement('span');
      pill.className = 'sms-code-pill';
      pill.textContent = code;
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn ghost sm';
      copyBtn.textContent = 'Copy code';
      copyBtn.addEventListener('click', () => copyText(String(code), 'Code copied'));
      row.append(pill, copyBtn);
      card.append(row);
    }
    els.smsMessageList.append(card);
  }
}

function clearSmsInbox() {
  view.sms.activeNumber = null;
  view.sms.activeMeta = null;
  view.sms.messages = [];
  view.sms.lastIds = null;
  els.smsInbox.classList.add('hidden');
  els.smsEmpty.classList.remove('hidden');
  renderSmsNumbers();
}

async function selectSmsNumber(number) {
  view.sms.activeNumber = number;
  view.sms.activeMeta = view.sms.numbers.find((n) => n.number === number) || null;
  view.sms.messages = [];
  view.sms.lastIds = null;
  smsSavePrefs();
  renderSmsNumbers();
  els.smsEmpty.classList.add('hidden');
  els.smsInbox.classList.remove('hidden');
  els.smsActiveNumber.textContent = number;
  renderSmsActiveMeta();
  els.smsMessageList.replaceChildren(smsPlaceholder('Loading SMS…'));
  await loadSmsMessages();
}

async function loadSmsMessages({ silent = false } = {}) {
  if (!view.sms.activeNumber || view.sms.loadingMessages) return;
  view.sms.loadingMessages = true;
  try {
    const digits = view.sms.activeNumber.replace(/\D/g, '');
    const data = await smsFetch(`/numbers/${digits}/messages?limit=50`);
    if (data.number) view.sms.activeMeta = data.number;
    const messages = Array.isArray(data.messages) ? data.messages : [];
    const hadIds = view.sms.lastIds;
    const newOnes = hadIds ? messages.filter((m) => !hadIds.has(String(m.id))) : [];
    view.sms.lastIds = new Set(messages.map((m) => String(m.id)));
    view.sms.messages = messages;
    renderSmsActiveMeta();
    renderSmsMessages();
    if (newOnes.length) {
      const first = newOnes[0];
      const code = first.code || extractOtp(decodeSmsText(first.text || ''));
      showToast(code ? `New SMS — code ${code}` : 'New SMS received');
    }
  } catch (err) {
    if (!silent) showToast(err.message || 'Could not load SMS');
  } finally {
    view.sms.loadingMessages = false;
  }
}

async function loadSmsNumbers(preferredNumber) {
  if (!view.sms.country) return;
  view.sms.loadingNumbers = true;
  els.smsNumberList.replaceChildren(smsPlaceholder('Loading numbers…'));
  els.smsNumbersCount.textContent = '';
  try {
    const data = await smsFetch(`/numbers?country=${encodeURIComponent(view.sms.country)}&active_only=true&limit=30`);
    view.sms.numbers = Array.isArray(data.numbers) ? data.numbers : [];
    renderSmsNumbers();
    const prefs = smsLoadPrefs();
    const wanted = preferredNumber || view.sms.activeNumber || prefs.number;
    const chosen = view.sms.numbers.find((n) => n.number === wanted) || view.sms.numbers[0];
    if (chosen) await selectSmsNumber(chosen.number);
    else clearSmsInbox();
  } catch (err) {
    els.smsNumberList.replaceChildren(smsPlaceholder(err.message || 'Could not load numbers'));
  } finally {
    view.sms.loadingNumbers = false;
  }
}

async function loadSmsCountries() {
  els.smsCountry.replaceChildren();
  const loading = document.createElement('option');
  loading.textContent = 'Loading countries…';
  els.smsCountry.append(loading);
  try {
    const data = await smsFetch('/countries');
    const countries = (Array.isArray(data.countries) ? data.countries : [])
      .filter((c) => c && c.country && Number(c.numbers) > 0)
      .sort((a, b) => Number(b.numbers) - Number(a.numbers));
    view.sms.countries = countries;
    const prefs = smsLoadPrefs();
    view.sms.country = countries.some((c) => c.country === prefs.country)
      ? prefs.country
      : (countries.find((c) => c.country === 'US')?.country || countries[0]?.country || '');
    els.smsCountry.replaceChildren();
    for (const c of countries) {
      const opt = document.createElement('option');
      opt.value = c.country;
      opt.textContent = `${c.country_name || c.country} (${c.numbers})`;
      els.smsCountry.append(opt);
    }
    els.smsCountry.value = view.sms.country;
    await loadSmsNumbers(prefs.number);
  } catch (err) {
    els.smsCountry.replaceChildren();
    const fail = document.createElement('option');
    fail.textContent = 'Unavailable';
    els.smsCountry.append(fail);
    els.smsNumberList.replaceChildren(smsPlaceholder(err.message || 'Could not load countries'));
  }
}

function stopSmsPolling() {
  if (view.sms.pollTimer) {
    clearInterval(view.sms.pollTimer);
    view.sms.pollTimer = null;
  }
}

function startSmsPolling() {
  stopSmsPolling();
  view.sms.pollTimer = setInterval(() => {
    if (!els.smsDialog.hasAttribute('open')) return;
    if (view.sms.activeNumber && !view.sms.loadingMessages) loadSmsMessages({ silent: true });
  }, 8000);
}

async function openSmsDialog() {
  if (typeof els.smsDialog.showModal === 'function') els.smsDialog.showModal();
  else els.smsDialog.setAttribute('open', '');
  if (!view.sms.initialized) {
    view.sms.initialized = true;
    await loadSmsCountries();
  } else if (view.sms.activeNumber) {
    loadSmsMessages({ silent: true });
  }
  startSmsPolling();
}

function closeSmsDialog() {
  stopSmsPolling();
  if (typeof els.smsDialog.close === 'function') els.smsDialog.close();
  else els.smsDialog.removeAttribute('open');
}

/* ---------------- boot ---------------- */

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'light' ? '#f2f5fa' : '#070b13');
}

function updateNotifyButton() {
  if (!els.notifyBtn) return;
  if (!('Notification' in window)) {
    els.notifyBtn.classList.add('hidden');
    return;
  }
  const granted = Notification.permission === 'granted';
  els.notifyBtn.classList.toggle('active', granted);
  els.notifyBtn.title = granted
    ? 'New-mail notifications are on'
    : Notification.permission === 'denied'
      ? 'Notifications are blocked in browser settings'
      : 'Enable new-mail notifications';
}

async function toggleNotifications() {
  if (!('Notification' in window)) {
    showToast('Notifications are not supported in this browser');
    return;
  }
  if (Notification.permission === 'granted') {
    showToast('New-mail notifications are already on');
    return;
  }
  if (Notification.permission === 'denied') {
    showToast('Notifications are blocked in browser settings');
    return;
  }
  try {
    const result = await Notification.requestPermission();
    updateNotifyButton();
    showToast(result === 'granted' ? 'New-mail notifications on' : 'Notifications not enabled');
  } catch {
    showToast('Could not enable notifications');
  }
}

function markAllRead() {
  const mb = activeMailbox();
  if (!mb) return;
  for (const msg of messagesFor(mb)) {
    if (!mb.readIds.includes(String(msg.id))) mb.readIds.push(String(msg.id));
  }
  saveState();
  renderSidebar();
  renderList();
  showToast('All messages marked read');
}

function bindEvents() {
  els.themeBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });
  els.newAddressBtn.addEventListener('click', () => openNewDialog());
  els.emptyNewBtn.addEventListener('click', () => openNewDialog());
  els.emptyForwardBtn.addEventListener('click', openForwardDialog);
  els.emptySmsBtn.addEventListener('click', openSmsDialog);
  if (els.emptyBulkBtn) els.emptyBulkBtn.addEventListener('click', openBulkDialog);
  if (els.bulkBtn) els.bulkBtn.addEventListener('click', openBulkDialog);
  if (els.bulkLinkBtn) els.bulkLinkBtn.addEventListener('click', () => {
    closeNewDialog();
    openBulkDialog();
  });
  els.bulkCloseBtn.addEventListener('click', closeBulkDialog);
  els.bulkDoneBtn.addEventListener('click', closeBulkDialog);
  els.bulkGenerateBtn.addEventListener('click', handleBulkGenerate);
  els.bulkDownloadTxt.addEventListener('click', () => handleBulkDownload('txt'));
  els.bulkDownloadCsv.addEventListener('click', () => handleBulkDownload('csv'));
  els.bulkCopyBtn.addEventListener('click', handleBulkCopy);
  els.bulkOpenBtn.addEventListener('click', openBulkAddress);
  els.bulkOpenInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      openBulkAddress();
    }
  });
  els.bulkDialog.addEventListener('click', (e) => {
    if (e.target === els.bulkDialog) closeBulkDialog();
  });
  els.smsBtn.addEventListener('click', openSmsDialog);
  els.smsCloseBtn.addEventListener('click', closeSmsDialog);
  els.smsDoneBtn.addEventListener('click', closeSmsDialog);
  els.smsDialog.addEventListener('close', stopSmsPolling);
  els.smsDialog.addEventListener('click', (e) => {
    if (e.target === els.smsDialog) closeSmsDialog();
  });
  els.smsCountry.addEventListener('change', async () => {
    view.sms.country = els.smsCountry.value;
    view.sms.activeNumber = null;
    view.sms.messages = [];
    view.sms.lastIds = null;
    smsSavePrefs();
    await loadSmsNumbers();
  });
  els.smsRefreshBtn.addEventListener('click', () => loadSmsNumbers(view.sms.activeNumber));
  els.smsLoadBtn.addEventListener('click', () => loadSmsMessages());
  els.smsCopyNumberBtn.addEventListener('click', () => {
    if (view.sms.activeNumber) copyText(view.sms.activeNumber, 'Number copied');
  });
  els.forwardBtn.addEventListener('click', openForwardDialog);
  els.forwardBtnCard.addEventListener('click', openForwardDialog);
  els.forwardCloseBtn.addEventListener('click', closeForwardDialog);
  els.forwardDoneBtn.addEventListener('click', closeForwardDialog);
  els.forwardCreateBtn.addEventListener('click', handleForwardCreate);
  els.forwardCopyBtn.addEventListener('click', () => copyText(els.forwardAddress.textContent, 'Forwarding address copied'));
  els.forwardDialog.addEventListener('click', (e) => {
    if (e.target === els.forwardDialog) closeForwardDialog();
  });
  els.settingsBtn.addEventListener('click', openSettingsDialog);
  els.settingsCloseBtn.addEventListener('click', closeSettingsDialog);
  els.settingsDoneBtn.addEventListener('click', closeSettingsDialog);
  els.settingsDialog.addEventListener('click', (e) => {
    if (e.target === els.settingsDialog) closeSettingsDialog();
  });
  els.exportBtn.addEventListener('click', exportBackup);
  els.importBtn.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', async () => {
    const file = els.importFile.files && els.importFile.files[0];
    els.importFile.value = '';
    if (file) await importBackup(file);
  });
  els.qrBtn.addEventListener('click', openQrDialog);
  els.qrCloseBtn.addEventListener('click', closeQrDialog);
  els.qrDoneBtn.addEventListener('click', closeQrDialog);
  els.qrDialog.addEventListener('click', (e) => {
    if (e.target === els.qrDialog) closeQrDialog();
  });
  els.qrCopyBtn.addEventListener('click', () => {
    const mb = activeMailbox();
    if (mb) copyText(mb.email, 'Address copied');
  });
  els.modalCloseBtn.addEventListener('click', closeNewDialog);
  els.cancelBtn.addEventListener('click', closeNewDialog);
  els.newDialog.addEventListener('click', (e) => {
    if (e.target === els.newDialog) closeNewDialog();
  });
  els.newForm.addEventListener('submit', handleCreateSubmit);
  els.newForm.addEventListener('change', (e) => {
    if (e.target && e.target.name === 'provider') updateProviderUI();
  });
  if (els.domainSelect) {
    els.domainSelect.addEventListener('change', () => {
      if (selectedProvider() === 'mail123') els.domainHint.textContent = `@${els.domainSelect.value}`;
    });
  }
  els.randomNameBtn.addEventListener('click', () => {
    els.nameInput.value = randomLocalName(selectedProvider() === 'maildrop' ? 'kls' : 'kls');
    els.nameInput.focus();
  });
  els.copyAddressBtn.addEventListener('click', () => {
    const mb = activeMailbox();
    if (mb) copyText(mb.email, 'Address copied');
  });
  els.shareAddressBtn.addEventListener('click', async () => {
    const mb = activeMailbox();
    if (!mb) return;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: 'KLS Temp Cloud address', text: mb.email });
      } catch (err) {
        if (!err || err.name !== 'AbortError') copyText(mb.email, 'Address copied');
      }
    } else {
      copyText(mb.email, 'Address copied');
    }
  });
  els.markAllBtn.addEventListener('click', markAllRead);
  els.notifyBtn.addEventListener('click', toggleNotifications);
  els.refreshBtn.addEventListener('click', () => syncActive({ manual: true }));
  els.removeMailboxBtn.addEventListener('click', removeActiveMailbox);
  els.renewBtn.addEventListener('click', openNewDialog);
  els.searchInput.addEventListener('input', () => {
    view.search = els.searchInput.value;
    renderList();
  });
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    const dialogOpen = [els.newDialog, els.forwardDialog, els.settingsDialog, els.qrDialog, els.smsDialog, els.bulkDialog].some((d) => d && d.hasAttribute('open'));
    if (e.key === 'Escape' && !dialogOpen && els.reader.classList.contains('open')) {
      view.activeMessageId = null;
      view.activeMessage = null;
      view.readerState = 'empty';
      closeReaderMobile();
      renderList();
      renderReader();
      return;
    }
    if (typing || dialogOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') {
      e.preventDefault();
      els.searchInput.focus();
    } else if (e.key.toLowerCase() === 'n') {
      e.preventDefault();
      openNewDialog();
    } else if (e.key.toLowerCase() === 'r' && activeMailbox()) {
      e.preventDefault();
      syncActive({ manual: true });
    }
  });
  window.addEventListener('online', () => {
    setStatus('live', 'Live');
    if (activeMailbox() && !activeMailbox().expired) syncActive();
  });
  window.addEventListener('offline', () => setStatus('offline', 'Offline'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && activeMailbox() && !activeMailbox().expired && !view.syncing) syncActive();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    view.installPrompt = e;
    els.installBtn.classList.remove('hidden');
  });
  els.installBtn.addEventListener('click', async () => {
    if (!view.installPrompt) return;
    view.installPrompt.prompt();
    try { await view.installPrompt.userChoice; } catch { /* ignore */ }
    view.installPrompt = null;
    els.installBtn.classList.add('hidden');
  });
  window.addEventListener('appinstalled', () => {
    view.installPrompt = null;
    els.installBtn.classList.add('hidden');
  });
}

function init() {
  applyTheme();
  bindEvents();
  updateNotifyButton();
  renderAll();
  setStatus(navigator.onLine === false ? 'offline' : 'live', navigator.onLine === false ? 'Offline' : 'Live');
  startPolling();
  const mb = activeMailbox();
  if (state.mailboxes.length) {
    Promise.allSettled(state.mailboxes.map((m) => hydrateVault(m))).then(() => {
      if (state.activeId) {
        renderSidebar();
        renderAddressCard();
        renderList();
      }
    });
  }
  if (mb && !mb.expired) syncActive();
  if (state.mailboxes.length > 1) setTimeout(() => syncInactive(), 1500);
  if (new URLSearchParams(location.search).has('new')) {
    history.replaceState(null, '', location.pathname);
    setTimeout(openNewDialog, 120);
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* offline shell is optional */ });
    });
  }
}

init();
