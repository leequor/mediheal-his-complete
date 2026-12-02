// Authentication + demo session (M3).
//
// DEMONSTRATION ONLY. This is client-side authentication on a public static site. It cannot be
// secure: the account list and the session token both live in browser storage and are readable and
// writable by anyone with devtools. It exists so each of the 14 demo roles signs in as a distinct
// person instead of picking a role from a dropdown.
//
// What a real deployment needs instead (see docs/AUTH.md): a server that verifies an Argon2id or
// bcrypt hash, rate-limits attempts, and issues an HttpOnly + Secure + SameSite session cookie that
// the browser cannot read. Nothing below is a substitute for that.
//
// Session storage policy:
//   "Keep me signed in" checked   -> localStorage, 30 days  (survives closing the browser)
//   unchecked                     -> sessionStorage, 12 hours (survives refresh, dies with the tab)
// Either way a plain refresh keeps the user signed in, which is the behaviour users expect.
(function () {
  var LS = 'mh_session';
  var SS = 'mh_session_tab';
  var REMEMBER_DAYS = 30;
  var SESSION_HOURS = 12;

  function readRaw() {
    var raw = null;
    try { raw = localStorage.getItem(LS); } catch (e) { /* blocked */ }
    if (raw) return raw;
    try { raw = sessionStorage.getItem(SS); } catch (e) { /* blocked */ }
    return raw;
  }
  function parse(raw) {
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (!s || typeof s.userId !== 'string' || !s.userId || typeof s.expiresAt !== 'string') return null;
      var expires = new Date(s.expiresAt).getTime();
      if (!Number.isFinite(expires) || expires <= Date.now()) return null;
      return s;
    } catch (e) { return null; }
  }
  function current() { return parse(readRaw()); }
  function account() {
    var s = current();
    if (!s) return null;
    var a = HIS.accounts.byId(s.userId);
    if (!a || a.status !== 'active') return null; // deactivated mid-session
    return a;
  }
  function isSignedIn() { return !!account(); }

  function clear() {
    var cleared = true;
    try { if (localStorage.getItem(LS) !== null) localStorage.removeItem(LS); } catch (e) { cleared = false; }
    try { if (sessionStorage.getItem(SS) !== null) sessionStorage.removeItem(SS); } catch (e) { cleared = false; }
    return cleared;
  }

  function persist(session, remember) {
    var raw = JSON.stringify(session);
    var target, other, key, otherKey, previous, written = false;
    try {
      target = remember ? localStorage : sessionStorage;
      other = remember ? sessionStorage : localStorage;
      key = remember ? LS : SS;
      otherKey = remember ? SS : LS;
      previous = target.getItem(key);
      target.setItem(key, raw); written = true;
      if (other.getItem(otherKey) !== null) other.removeItem(otherKey);
    } catch (e) {
      if (written) { try { if (previous === null) target.removeItem(key); else target.setItem(key, previous); } catch (rollbackError) { /* sign-in remains a reported failure */ } }
      return false;
    }
    return true;
  }

  // Resolve a set of credentials. Returns a discriminated result so the UI can show a precise
  // message without leaking whether an email exists (see the generic branch).
  function attempt(email, password, remember) {
    var e = HIS.accounts.norm(email);
    if (!e) return { ok: false, code: 'email-empty', message: 'Enter your email address.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { ok: false, code: 'email-format', message: 'Enter a valid email address.' };
    if (!password) return { ok: false, code: 'password-empty', message: 'Enter your password.' };

    var acct = HIS.accounts.byEmail(e);
    if (!acct) {
      auditFail(e, 'No account for this email');
      return { ok: false, code: 'no-account', message: 'No account uses that email address.' };
    }
    if (acct.status !== 'active') {
      auditFail(e, 'Account is ' + acct.status);
      return { ok: false, code: 'disabled', message: 'This account is deactivated. Ask the Super Administrator to reactivate it.' };
    }
    if (!HIS.accounts.verify(acct, password)) {
      auditFail(e, 'Wrong password');
      return { ok: false, code: 'bad-password', message: 'That password does not match this account.' };
    }

    var ttl = remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 36e5;
    var session = {
      userId: acct.id, email: acct.email, role: acct.role,
      at: new Date().toISOString(), expiresAt: new Date(Date.now() + ttl).toISOString(),
      remember: !!remember
    };
    if (!persist(session, remember)) return { ok: false, code: 'storage-unavailable', message: 'Your sign-in could not be saved. Allow browser storage or free some space, then try again.' };
    HIS.accounts.touchLogin(acct.id);
    if (window.HIS.audit) {
      HIS.audit.append({
        who: acct.name, role: HIS.rbac ? (HIS.rbac.ROLES[acct.role] || {}).label || acct.role : acct.role,
        what: 'Signed in', entity: 'session:' + acct.email, before: null, after: 'active'
      });
    }
    return { ok: true, account: acct, session: session };
  }

  function auditFail(email, why) {
    if (!window.HIS.audit) return;
    HIS.audit.append({
      who: email, role: '\u2014',
      what: 'Failed sign-in attempt \u2014 ' + why, entity: 'session:' + email,
      before: null, after: 'denied'
    });
  }

  function signOut() {
    var a = account();
    if (!clear()) {
      var error = 'Sign-out could not be confirmed because browser storage is unavailable. Keep this device private and retry before leaving.';
      document.dispatchEvent(new CustomEvent('his:storage-error', { detail: error }));
      return { ok: false, error: error };
    }
    // Shared records already persist in localStorage. Ending a session must not rewrite them.
    if (window.HIS.audit && a) {
      HIS.audit.append({
        who: a.name, role: HIS.rbac ? (HIS.rbac.ROLES[a.role] || {}).label || a.role : a.role,
        what: 'Signed out', entity: 'session:' + a.email, before: 'active', after: 'ended'
      });
    }
    return { ok: true };
  }

  // Where a freshly signed-in account should land.
  function homeFor(acct) {
    if (!acct || !HIS.rbac) return 'dashboard.html';
    var r = HIS.rbac.ROLES[acct.role];
    if (!r) return 'dashboard.html';
    return r.external || (r.home + '.html');
  }

  // Route guard for every shell page. Returns false when a redirect was issued.
  function requireAuth() {
    if (isSignedIn()) return true;
    clear();
    var here = location.pathname.split('/').pop() || 'index.html';
    var q = here && here !== 'index.html' ? '?next=' + encodeURIComponent(here) : '';
    location.replace('index.html' + q);
    return false;
  }

  HIS.auth = {
    current: current, account: account, isSignedIn: isSignedIn,
    attempt: attempt, signOut: signOut, clear: clear,
    homeFor: homeFor, requireAuth: requireAuth,
    REMEMBER_DAYS: REMEMBER_DAYS, SESSION_HOURS: SESSION_HOURS
  };
})();
