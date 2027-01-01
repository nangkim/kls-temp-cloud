/* KLS Temp Cloud — static PWA backed by Guerrilla Mail and Maildrop */
const STORE_KEY = 'klstemp.cloud.v1';
const GUERRILLA_API = 'https://api.guerrillamail.com/ajax.php';
const MAILDROP_API = 'https://api.maildrop.cc/graphql';
const POLL_MS = 8000;

const $ = (sel) => document.querySelector(sel);
const els = {
  netStatus: $('#net-status'),
  netStatusText: $('#net-status-text'),
  installBtn: $('#install-btn'),
  themeBtn: $('#theme-btn'),
  newAddressBtn: $('#new-address-btn'),
  emptyNewBtn: $('#empty-new-btn'),
  mailboxList: $('#mailbox-list'),
  emptyState: $('#empty-state'),
  inboxView: $('#inbox-view'),
  activeEmail: $('#active-email'),
  activeMeta: $('#active-meta'),
  copyAddressBtn: $('#copy-address-btn'),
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
  domainHint: $('#domain-hint'),
  nameHint: $('#name-hint'),
  randomNameBtn: $('#random-name-btn'),
  formError: $('#form-error'),
  createBtn: $('#create-btn'),
  createLabel: $('#create-btn .btn-label'),
  createSpinner: $('#create-btn .btn-spinner'),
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
      provider: m.provider === 'maildrop' ? 'maildrop' : 'guerrilla',
      email: String(m.email),
      token: m.token ? String(m.token) : null,
      name: String(m.name || m.email.split('@')[0]),
      createdAt: Number(m.createdAt) || Date.now(),
      lastSync: Number(m.lastSync) || 0,
      expired: Boolean(m.expired),
      readIds: Array.isArray(m.readIds) ? m.readIds.map(String) : [],
      hiddenIds: Array.isArray(m.hiddenIds) ? m.hiddenIds.map(String) : [],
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
        name: m.name,
        createdAt: m.createdAt,
        lastSync: m.lastSync,
        expired: m.expired,
        readIds: m.readIds,
        hiddenIds: m.hiddenIds,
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

function providerLabel(provider) {
  return provider === 'maildrop' ? 'Maildrop' : 'Guerrilla Mail';
}

function providerRetention(provider) {
  return provider === 'maildrop' ? 'mail kept up to 24 hours' : 'mail kept about 1 hour';
}

function randomLocalName(prefix = 'kls') {
  const alphabet = 'abcdefghijkmnopqrstuvwxyz23456789';
  let out = prefix;
  for (let i = 0; i < 7; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out.slice(0, 24);
}

function normalizeName(raw) {
  return String(raw || '').trim().toLowerCase();
}

function validateName(name, provider) {
  if (!name) return null;
  if (name.length < 3 || name.length > 30) return 'Name must be 3–30 characters.';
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
  return {
    id: String(data.mail_id || id),
    from: String(data.mail_from || '(unknown sender)'),
    to: String(data.mail_recipient || mb.email),
    subject: String(data.mail_subject || '(no subject)'),
    timestamp: Number(data.mail_timestamp) > 0 ? Number(data.mail_timestamp) * 1000 : Date.now(),
    contentType: String(data.content_type || 'text'),
    bodyHtml: String(data.mail_body || `<pre>${escapeHtml(data.mail_excerpt || '')}</pre>`),
    hasAttachments: Number(data.att) > 0,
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
    hasAttachments: false,
  };
}

/* ---------------- sync ---------------- */

async function fetchMessages(mb) {
  return mb.provider === 'maildrop' ? fetchMaildropMessages(mb) : fetchGuerrillaMessages(mb);
}

async function fetchMessage(mb, id) {
  return mb.provider === 'maildrop' ? fetchMaildropMessage(mb, id) : fetchGuerrillaMessage(mb, id);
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

async function syncActive({ manual = false } = {}) {
  const mb = activeMailbox();
  if (!mb) return;
  if (view.syncing && !manual) return;
  if (view.syncing && view.syncingMailboxId === mb.id) return;
  view.syncing = true;
  view.syncingMailboxId = mb.id;
  view.lastError = '';
  setStatus('syncing', 'Syncing');
  updateSyncLabel();
  renderSidebar();
  const startedId = mb.id;
  try {
    const list = await fetchMessages(mb);
    if (state.activeId !== startedId) return;
    view.messages.set(mb.id, list);
    mb.lastSync = Date.now();
    mb.expired = false;
    if (view.activeMessageId && !list.some((m) => m.id === view.activeMessageId)) {
      view.activeMessageId = null;
      view.activeMessage = null;
      view.readerState = 'empty';
      closeReaderMobile();
    }
    saveState();
    if (manual) showToast('Inbox refreshed');
  } catch (err) {
    if (state.activeId !== startedId) return;
    if (err.code === 'EXPIRED') {
      mb.expired = true;
      view.messages.set(mb.id, []);
      saveState();
      if (view.activeMessageId) {
        view.activeMessageId = null;
        view.activeMessage = null;
        view.readerState = 'empty';
        closeReaderMobile();
      }
      showToast('This address expired — create a new one');
    } else {
      view.lastError = err.message || 'Sync failed';
      showToast(view.lastError);
    }
  } finally {
    view.syncing = false;
    view.syncingMailboxId = null;
    if (state.activeId === startedId) {
      if (navigator.onLine === false) setStatus('offline', 'Offline');
      else setStatus('live', 'Live');
      updateSyncLabel();
      renderSidebar();
      renderAddressCard();
      renderList();
      renderReader();
    }
  }
}

function startPolling() {
  if (view.pollTimer) clearInterval(view.pollTimer);
  view.pollTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!activeMailbox() || view.syncing) return;
    syncActive();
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

function renderSidebar() {
  els.mailboxList.replaceChildren();
  if (!state.mailboxes.length) {
    const empty = document.createElement('div');
    empty.className = 'list-empty';
    empty.innerHTML = '<b>No addresses yet</b><span>Tap New to create your first temp inbox.</span>';
    els.mailboxList.append(empty);
    return;
  }
  for (const mb of state.mailboxes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mailbox-item' + (mb.id === state.activeId ? ' active' : '');
    btn.setAttribute('role', 'listitem');
    btn.title = mb.email;

    const avatar = document.createElement('span');
    avatar.className = 'mb-avatar' + (mb.provider === 'maildrop' ? ' maildrop' : '');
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
    meta.append(prov);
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
}

function renderAddressCard() {
  const mb = activeMailbox();
  if (!mb) return;
  els.activeEmail.textContent = mb.email;
  els.activeMeta.replaceChildren();
  const chip = document.createElement('span');
  chip.className = 'provider-chip';
  chip.textContent = providerLabel(mb.provider);
  els.activeMeta.append(chip);
  const info = document.createElement('span');
  info.textContent = `${providerRetention(mb.provider)} · address ${new Date(mb.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  els.activeMeta.append(info);

  els.expiredBanner.classList.toggle('hidden', !mb.expired);
  els.expiredText.textContent = mb.provider === 'maildrop'
    ? 'Maildrop may have purged this inbox. Create a fresh address to keep receiving mail.'
    : 'The temporary mailbox session is no longer active (Guerrilla Mail keeps sessions for about 1 hour of inactivity). Create a fresh address to keep receiving mail.';
}

function renderList() {
  const mb = activeMailbox();
  if (!mb) return;
  const all = messagesFor(mb);
  const q = view.search.trim().toLowerCase();
  const filtered = q
    ? all.filter((m) => `${m.from} ${m.subject} ${m.excerpt}`.toLowerCase().includes(q))
    : all;

  els.inboxCount.textContent = q
    ? `${filtered.length} of ${all.length} messages`
    : `${all.length} message${all.length === 1 ? '' : 's'}`;
  els.messageList.replaceChildren();

  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'list-empty';
    if (mb.expired) {
      empty.innerHTML = '<b>Address expired</b><span>Create a new address to receive mail.</span>';
    } else if (q) {
      empty.innerHTML = '<b>No matches</b><span>Try a different search term.</span>';
    } else if (all.length === 0) {
      empty.innerHTML = '<b>Waiting for mail…</b><span>Use this address on any website. New messages appear automatically within a few seconds.</span>';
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
    const otp = extractOtp(`${m.subject} ${m.excerpt}`);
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
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'btn danger-ghost sm';
  delBtn.textContent = mb.provider === 'maildrop' ? 'Hide' : 'Delete';
  delBtn.title = mb.provider === 'maildrop' ? 'Hide this message locally' : 'Delete message';
  delBtn.addEventListener('click', () => removeMessage(mb, msg.id));
  actions.append(delBtn);

  head.append(back, titleWrap, actions);

  const body = document.createElement('div');
  body.className = 'reader-body';

  const textForOtp = htmlToText(msg.bodyHtml) + ' ' + msg.subject;
  const otp = extractOtp(textForOtp);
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
  renderReader();
  try {
    const full = await fetchMessage(mb, id);
    if (view.activeMessageId !== id) return;
    view.activeMessage = full;
    view.readerState = 'ready';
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
  if (mb.provider === 'guerrilla') {
    try {
      await deleteGuerrillaMessage(mb, id);
    } catch (err) {
      showToast(err.message || 'Could not delete message');
      return;
    }
  } else {
    if (!mb.hiddenIds.includes(id)) mb.hiddenIds.push(id);
  }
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
  showToast(mb.provider === 'maildrop' ? 'Hidden locally' : 'Message deleted');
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

function openNewDialog() {
  els.formError.classList.add('hidden');
  els.formError.textContent = '';
  els.nameInput.value = '';
  els.nameInput.placeholder = `e.g. ${randomLocalName('kls')}`;
  updateProviderUI();
  if (typeof els.newDialog.showModal === 'function') els.newDialog.showModal();
  else els.newDialog.setAttribute('open', '');
  setTimeout(() => els.nameInput.focus(), 50);
}

function closeNewDialog() {
  if (typeof els.newDialog.close === 'function') els.newDialog.close();
  else els.newDialog.removeAttribute('open');
}

function selectedProvider() {
  const checked = els.newForm.querySelector('input[name="provider"]:checked');
  return checked ? checked.value : 'guerrilla';
}

function updateProviderUI() {
  const provider = selectedProvider();
  for (const card of els.newForm.querySelectorAll('.provider-card')) {
    card.classList.toggle('selected', card.dataset.provider === provider);
  }
  els.domainHint.textContent = provider === 'maildrop' ? '@maildrop.cc' : '@auto';
  els.nameHint.textContent = provider === 'maildrop'
    ? 'Maildrop inboxes are public: anyone who knows the name can read them. Use an unguessable name; mail is kept up to 24 hours.'
    : 'Leave empty for a random name. Lowercase letters and numbers, 3–30 characters. Mail is kept about 1 hour.';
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
  if (rawName) {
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
    const mailbox = provider === 'maildrop'
      ? await createMaildropMailbox(rawName || null)
      : await createGuerrillaMailbox(rawName || null);
    state.mailboxes.unshift(mailbox);
    state.activeId = mailbox.id;
    view.messages.delete(mailbox.id);
    view.activeMessageId = null;
    view.activeMessage = null;
    view.readerState = 'empty';
    view.search = '';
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

async function removeActiveMailbox() {
  const mb = activeMailbox();
  if (!mb) return;
  const ok = window.confirm(`Remove ${mb.email} from this device?`);
  if (!ok) return;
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

/* ---------------- boot ---------------- */

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', state.theme === 'light' ? '#f2f5fa' : '#070b13');
}

function bindEvents() {
  els.themeBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });
  els.newAddressBtn.addEventListener('click', openNewDialog);
  els.emptyNewBtn.addEventListener('click', openNewDialog);
  els.modalCloseBtn.addEventListener('click', closeNewDialog);
  els.cancelBtn.addEventListener('click', closeNewDialog);
  els.newDialog.addEventListener('click', (e) => {
    if (e.target === els.newDialog) closeNewDialog();
  });
  els.newForm.addEventListener('submit', handleCreateSubmit);
  els.newForm.addEventListener('change', (e) => {
    if (e.target && e.target.name === 'provider') updateProviderUI();
  });
  els.randomNameBtn.addEventListener('click', () => {
    els.nameInput.value = randomLocalName(selectedProvider() === 'maildrop' ? 'kls' : 'kls');
    els.nameInput.focus();
  });
  els.copyAddressBtn.addEventListener('click', () => {
    const mb = activeMailbox();
    if (mb) copyText(mb.email, 'Address copied');
  });
  els.refreshBtn.addEventListener('click', () => syncActive({ manual: true }));
  els.removeMailboxBtn.addEventListener('click', removeActiveMailbox);
  els.renewBtn.addEventListener('click', openNewDialog);
  els.searchInput.addEventListener('input', () => {
    view.search = els.searchInput.value;
    renderList();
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
  renderAll();
  setStatus(navigator.onLine === false ? 'offline' : 'live', navigator.onLine === false ? 'Offline' : 'Live');
  startPolling();
  const mb = activeMailbox();
  if (mb && !mb.expired) syncActive();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* offline shell is optional */ });
    });
  }
}

init();
