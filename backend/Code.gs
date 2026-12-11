// HisaabKitab – Google Apps Script backend
// Deploy as Web App: Execute as Me, access Anyone.
// Paste this entire file into the Apps Script editor.
// Last updated: 2026-10-26

// NOTE on security: SHA-256 via Utilities.computeDigest is weaker than bcrypt
// (bcrypt is unavailable in Apps Script). Acceptable for this use-case.

var SHEET_USERS    = 'users';
var SHEET_LENDERS  = 'lenders';
var SHEET_ENTRIES  = 'entries';
var SHEET_SESSIONS = 'sessions';

var SESSION_DAYS = 30; // ASSUMPTION: 30 days; change here to adjust.

// ─────────────────────────────────────────────────────────────────────────────
// ENTRY POINT
// ─────────────────────────────────────────────────────────────────────────────
function doPost(e) {
  try {
    var body   = JSON.parse(e.postData.contents);
    var action = body.action;

    if (action === 'login') return respond(handleLogin(body));

    var userId = requireAuth(body.token);
    switch (action) {
      case 'me':          return respond(handleMe(userId));
      case 'listLenders': return respond(handleListLenders(userId));
      case 'addLender':   return respond(handleAddLender(userId, body));
      case 'listEntries': return respond(handleListEntries(userId, body));
      case 'addEntry':    return respond(handleAddEntry(userId, body));
      default:
        return respond(err('BAD_REQUEST', 'Unknown action: ' + action));
    }
  } catch (ex) {
    if (ex.isApiError) return respond(ex.payload);
    Logger.log('SERVER_ERROR: ' + ex.message + '\n' + ex.stack);
    return respond(err('SERVER_ERROR', 'Server error: ' + ex.message));
  }
}

// Open the web-app URL in a browser to create the tabs and check the backend is live.
function doGet() {
  setup();
  return ContentService.createTextOutput('HisaabKitab backend is running. Tabs ready: users, lenders, entries, sessions.');
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTH
// ─────────────────────────────────────────────────────────────────────────────
function requireAuth(token) {
  if (!token) throwApi('UNAUTHORIZED', 'Missing token.');
  var sh = sheet(SHEET_SESSIONS);
  var rows  = sh.getDataRange().getValues();
  var now   = new Date();
  for (var i = 1; i < rows.length; i++) {
    // columns: token, user_id, expires_at
    if (rows[i][0] === token) {
      if (new Date(rows[i][2]) < now) throwApi('UNAUTHORIZED', 'Token expired.');
      return idKey(rows[i][1]);
    }
  }
  throwApi('UNAUTHORIZED', 'Unknown token.');
}

function createSession(userId) {
  var token   = Utilities.getUuid();
  var expires = new Date();
  expires.setDate(expires.getDate() + SESSION_DAYS);
  sheet(SHEET_SESSIONS).appendRow([token, userId, expires.toISOString()]);
  return token;
}

// ─────────────────────────────────────────────────────────────────────────────
// login
// ─────────────────────────────────────────────────────────────────────────────
function handleLogin(body) {
  setup(); // makes sure all 4 tabs exist (no-op if they already do)
  var phone    = trim(body.phone);
  var password = trim(body.password);
  if (!phone || !password) throwApi('BAD_REQUEST', 'phone and password are required.');

  var sh = sheet(SHEET_USERS);
  var rows  = sh.getDataRange().getValues();
  // header row: id(0) name(1) phone(2) email(3) password_plain(4) password_hash(5) salt(6) active(7) created_at(8)

  var INVALID = err('INVALID_LOGIN', 'Invalid phone number or password.');

  var userRow  = null;
  var rowIndex = -1;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === phone) { userRow = rows[i]; rowIndex = i + 1; break; }
  }
  if (!userRow) return INVALID;

  var id            = String(userRow[0]);
  var name          = String(userRow[1]);
  var email         = String(userRow[3]);
  var passwordPlain = String(userRow[4]);
  var passwordHash  = String(userRow[5]);
  var salt          = String(userRow[6]);
  var active        = String(userRow[7]);

  // First-login: migrate plain password → hash, clear password_plain.
  if (passwordPlain && passwordPlain.trim() !== '') {
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      salt         = Utilities.getUuid();
      passwordHash = hashPassword(salt, passwordPlain.trim());
      if (!id || id.trim() === '') { id = Utilities.getUuid(); sh.getRange(rowIndex, 1).setValue(id); }
      sh.getRange(rowIndex, 5).setValue('');            // clear password_plain
      sh.getRange(rowIndex, 6).setValue(passwordHash);  // save hash
      sh.getRange(rowIndex, 7).setValue(salt);          // save salt
    } finally { lock.releaseLock(); }
  }

  if (hashPassword(salt, password) !== passwordHash) return INVALID;
  if (active.toUpperCase() !== 'TRUE') return err('ACCOUNT_DISABLED', 'This account is disabled. Contact your admin.');

  var token = createSession(idKey(id));
  return ok({ token: token, user: { id: idKey(id), name: name, phone: phone, email: email || null } });
}

// ─────────────────────────────────────────────────────────────────────────────
// me
// ─────────────────────────────────────────────────────────────────────────────
function handleMe(userId) {
  var user    = getUser(userId);
  var lenders = getLenderRows(userId);
  var ids     = lenders.map(function(l) { return l.id; });
  var entries = getEntryRowsForLenders(ids);
  var rec = 0, ret = 0;
  entries.forEach(function(e) { if (e.type === 'received') rec += e.amount_paise; else ret += e.amount_paise; });
  return ok({ user: user, totals: { received_paise: rec, returned_paise: ret, pending_paise: rec - ret }, lender_count: lenders.length });
}

// ─────────────────────────────────────────────────────────────────────────────
// listLenders
// ─────────────────────────────────────────────────────────────────────────────
function handleListLenders(userId) {
  var lenders = getLenderRows(userId);
  var all     = getEntryRowsForLenders(lenders.map(function(l) { return l.id; }));
  var byLender = {};
  all.forEach(function(e) { (byLender[e.lender_id] = byLender[e.lender_id] || []).push(e); });

  return ok(lenders.map(function(l) {
    var entries = byLender[l.id] || [];
    entries.sort(function(a, b) { return b.created_at > a.created_at ? 1 : -1; });
    var rec = 0, ret = 0;
    entries.forEach(function(e) { if (e.type === 'received') rec += e.amount_paise; else ret += e.amount_paise; });
    var last = entries.length > 0
      ? { type: entries[0].type, amount_paise: entries[0].amount_paise, entry_date: entries[0].entry_date }
      : null;
    return { id: l.id, name: l.name, contact: l.contact || null,
             received_paise: rec, returned_paise: ret, pending_paise: rec - ret, last_entry: last };
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// addLender
// ─────────────────────────────────────────────────────────────────────────────
function handleAddLender(userId, body) {
  var name    = trim(body.name);
  var contact = trim(body.contact);
  if (!name)         throwApi('BAD_REQUEST', 'name is required.');
  if (name.length > 100) throwApi('BAD_REQUEST', 'name must be 100 characters or fewer.');
  if (contact && !/^\d{10}$/.test(contact)) throwApi('BAD_REQUEST', 'contact must be exactly 10 digits if provided.');

  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var id = Utilities.getUuid(), createdAt = new Date().toISOString();
    sheet(SHEET_LENDERS).appendRow([id, userId, name, contact || '', createdAt]);
    return ok({ id: id, user_id: userId, name: name, contact: contact || null, created_at: createdAt });
  } finally { lock.releaseLock(); }
}

// ─────────────────────────────────────────────────────────────────────────────
// listEntries
// ─────────────────────────────────────────────────────────────────────────────
function handleListEntries(userId, body) {
  var lenderId = trim(body.lender_id);
  if (!lenderId) throwApi('BAD_REQUEST', 'lender_id is required.');
  var lender = getLender(lenderId);
  if (!lender)              throwApi('NOT_FOUND',  'Lender not found.');
  if (lender.user_id !== userId) throwApi('FORBIDDEN', 'That lender belongs to another user.');

  var entries = getEntryRowsForLenders([lenderId]);
  entries.sort(function(a, b) { return b.created_at > a.created_at ? 1 : -1; });
  var rec = 0, ret = 0;
  entries.forEach(function(e) { if (e.type === 'received') rec += e.amount_paise; else ret += e.amount_paise; });

  return ok({
    lender:  { id: lender.id, name: lender.name, contact: lender.contact || null },
    totals:  { received_paise: rec, returned_paise: ret, pending_paise: rec - ret },
    entries: entries.map(function(e) {
      return { id: e.id, type: e.type, amount_paise: e.amount_paise,
               entry_date: e.entry_date, remarks: e.remarks || null, created_at: e.created_at };
    })
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// addEntry
// ─────────────────────────────────────────────────────────────────────────────
function handleAddEntry(userId, body) {
  var lenderId    = trim(body.lender_id);
  var type        = trim(body.type);
  var amountPaise = body.amount_paise;
  var entryDate   = trim(body.entry_date);
  var remarks     = trim(body.remarks);

  if (!lenderId) throwApi('BAD_REQUEST', 'lender_id is required.');
  if (type !== 'received' && type !== 'returned') throwApi('BAD_REQUEST', 'type must be "received" or "returned".');
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throwApi('BAD_REQUEST', 'amount_paise must be a positive integer.');
  if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) throwApi('BAD_REQUEST', 'entry_date must be YYYY-MM-DD.');
  if (entryDate > todayStr()) throwApi('BAD_REQUEST', 'entry_date cannot be in the future.');

  var lender = getLender(lenderId);
  if (!lender)               throwApi('NOT_FOUND',  'Lender not found.');
  if (lender.user_id !== userId) throwApi('FORBIDDEN', 'That lender belongs to another user.');

  // Over-return is ALLOWED. Negative pending means you gave advance money.

  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var id = Utilities.getUuid(), createdAt = new Date().toISOString();
    // columns: id, lender_id, user_id, type, amount_paise, entry_date, remarks, created_at
    sheet(SHEET_ENTRIES).appendRow([id, lenderId, userId, type, amountPaise, entryDate, remarks || '', createdAt]);
    return ok({ id: id, lender_id: lenderId, user_id: userId, type: type,
                amount_paise: amountPaise, entry_date: entryDate,
                remarks: remarks || null, created_at: createdAt });
  } finally { lock.releaseLock(); }
}

// ─────────────────────────────────────────────────────────────────────────────
// Sheet helpers
// ─────────────────────────────────────────────────────────────────────────────
function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }

// Cell -> string, safe for numbers and Dates (Sheets auto-converts typed values).
function cs(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  return String(v);
}
// Id used for comparing user ids. Sheets turns an id typed as "01" into the number 1 in some
// tabs but not others, so "01", "1" and 1 must all count as the same id.
function idKey(v) {
  var s = cs(v).trim();
  return (/^\d{1,15}$/.test(s)) ? String(Number(s)) : s;
}
// Cell -> 'YYYY-MM-DD' even if Sheets stored it as a real Date.
function cdate(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v === null || v === undefined ? '' : v);
}

// ─────────────────────────────────────────────────────────────────────────────
// SETUP: creates the 4 tabs with headers. Run `setup` once from the Apps Script
// editor (select "setup" in the function dropdown, click Run, then Authorize).
// The tabs are also created automatically the first time the app calls the API.
// ─────────────────────────────────────────────────────────────────────────────
var HEADERS = {};
HEADERS[SHEET_USERS]    = ['id', 'name', 'phone', 'email', 'password_plain', 'password_hash', 'salt', 'active', 'created_at'];
HEADERS[SHEET_LENDERS]  = ['id', 'user_id', 'name', 'contact', 'created_at'];
HEADERS[SHEET_ENTRIES]  = ['id', 'lender_id', 'user_id', 'type', 'amount_paise', 'entry_date', 'remarks', 'created_at'];
HEADERS[SHEET_SESSIONS] = ['token', 'user_id', 'expires_at'];

// Columns that must stay as plain text (otherwise Sheets turns phones into numbers and
// "2026-10-26" into a Date). amount_paise is left as a number.
var NUMBER_COLUMNS = {};
NUMBER_COLUMNS[SHEET_ENTRIES] = ['amount_paise'];

function setup() {
  [SHEET_USERS, SHEET_LENDERS, SHEET_ENTRIES, SHEET_SESSIONS].forEach(function(n) {
    formatTextColumns(sheet(n), n);
  });
  Logger.log('Done. Tabs ready: users, lenders, entries, sessions.');
}

function sheet(name) {
  var book = ss();
  var sh   = book.getSheetByName(name);
  if (!sh) sh = book.insertSheet(name);

  var headers = HEADERS[name];
  if (headers && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    formatTextColumns(sh, name);
  }
  return sh;
}

// Plain-text format for every column except numeric ones (so Sheets never converts values).
function formatTextColumns(sh, name) {
  var headers = HEADERS[name] || [];
  var rows = Math.max(sh.getMaxRows() - 1, 1);
  headers.forEach(function(h, i) {
    if ((NUMBER_COLUMNS[name] || []).indexOf(h) === -1) sh.getRange(2, i + 1, rows, 1).setNumberFormat('@');
  });
}


function getUser(userId) {
  var rows = sheet(SHEET_USERS).getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (idKey(rows[i][0]) === userId)
      return { id: idKey(rows[i][0]), name: String(rows[i][1]), phone: String(rows[i][2]), email: String(rows[i][3]) || null };
  }
  throwApi('NOT_FOUND', 'User not found.');
}

function getLenderRows(userId) {
  var rows = sheet(SHEET_LENDERS).getDataRange().getValues();
  var out  = [];
  for (var i = 1; i < rows.length; i++) {
    if (idKey(rows[i][1]) === userId)
      out.push({ id: String(rows[i][0]), user_id: userId, name: String(rows[i][2]), contact: String(rows[i][3]), created_at: cs(rows[i][4]) });
  }
  return out;
}

function getLender(lenderId) {
  var rows = sheet(SHEET_LENDERS).getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === lenderId)
      return { id: String(rows[i][0]), user_id: idKey(rows[i][1]), name: String(rows[i][2]), contact: String(rows[i][3]) };
  }
  return null;
}

function getEntryRowsForLenders(lenderIds) {
  var idSet = {}; lenderIds.forEach(function(id) { idSet[id] = true; });
  var rows  = sheet(SHEET_ENTRIES).getDataRange().getValues();
  var out   = [];
  // header: id(0) lender_id(1) user_id(2) type(3) amount_paise(4) entry_date(5) remarks(6) created_at(7)
  for (var i = 1; i < rows.length; i++) {
    if (idSet[cs(rows[i][1])])
      out.push({ id: cs(rows[i][0]), lender_id: cs(rows[i][1]), user_id: cs(rows[i][2]),
                 type: cs(rows[i][3]), amount_paise: Number(rows[i][4]),
                 entry_date: cdate(rows[i][5]), remarks: cs(rows[i][6]), created_at: cs(rows[i][7]) });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────
function hashPassword(salt, password) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + password);
  return bytes.map(function(b) { var h = (b & 0xFF).toString(16); return h.length === 1 ? '0' + h : h; }).join('');
}

function todayStr() {
  var d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function pad(n) { return n < 10 ? '0' + n : String(n); }
function trim(v) { return (v === null || v === undefined) ? '' : String(v).trim(); }
function ok(data)          { return { ok: true,  data:  data }; }
function err(code, msg)    { return { ok: false, error: { code: code, message: msg } }; }
function respond(obj)      { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function throwApi(code, msg) { var e = new Error(msg); e.isApiError = true; e.payload = err(code, msg); throw e; }
