// Account store (M3). Individual demo identities, one per role.
//
// THIS IS A DEMONSTRATION IDENTITY SYSTEM, NOT SECURITY.
// Everything lives in localStorage on a public static site. Anyone can read, edit or delete it.
// The "password verifier" below is a fast non-cryptographic digest, NOT a password hash, and it
// must never be described as one. Real authentication requires a server holding an Argon2/bcrypt
// hash and issuing an HttpOnly session cookie — see docs/AUTH.md.
//
// Storage: `mh_accounts` (array of records). Seeded once, then owned by the Super Administrator
// screen. Never stores a plaintext password.
(function () {
  var KEY = 'mh_accounts';

  // Public demo password for every seeded account. Documented in docs/AUTH.md and shown on the
  // sign-in screen. There is no secrecy claim: this is a demo, not a credential.
  var DEMO_PASSWORD = 'MediHeal2026!';

  // FNV-1a 32-bit, applied twice with different seeds, rendered as 16 hex chars.
  // NOT a password hash: no salt, no work factor, trivially reversible by brute force.
  function digest(s) {
    var str = String(s == null ? '' : s);
    function fnv(seed) {
      var h = seed >>> 0;
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
      }
      return ('0000000' + h.toString(16)).slice(-8);
    }
    return fnv(0x811c9dc5) + fnv(0x01000193);
  }

  function norm(email) { return String(email == null ? '' : email).trim().toLowerCase(); }

  // Seeded roster. `role` keys must exist in HIS.rbac.ROLES; `patientId` links the patient account
  // to a real hospital record (M5). Emails are `.test` reserved names, not real mailboxes.
  //
  // 2026-11-22 — eleven accounts, not fourteen. Hospital Administrator, Receptionist and Cashier
  // were removed when their roles were merged (see the note in rbac.js): the demo was listing the
  // same person's work under two names, and a fourteen-row account list is a wall, not a roster.
  var SEED = [
    ['superadmin@mediheal.test', 'Dr. Elsie Chen', 'superadmin', 'Administration', 'Chief Physician', null, 'EMP-001'],
    ['reception@mediheal.test', 'Maricel Bautista', 'registration', 'Front Desk', 'Front Desk Officer', null],
    ['doctor@mediheal.test', 'Dr. Laurice Laureta', 'doctor', 'Cardiology', 'Consultant', null, 'EMP-002'],
    ['nurse@mediheal.test', 'Sofia Mendoza', 'nurse', 'Nursing', 'Staff Nurse', null, 'EMP-007'],
    ['pharmacy@mediheal.test', 'Miguel Reyes', 'pharmacist', 'Pharmacy', 'Pharmacist', null, 'EMP-006'],
    ['laboratory@mediheal.test', 'Daniel Cruz', 'lab', 'Laboratory', 'Medical Technologist', null, 'EMP-008'],
    ['finance@mediheal.test', 'Rowena Lim', 'finance', 'Billing', 'Billing & Finance Officer', null],
    ['hr@mediheal.test', 'Carmela Dizon', 'hr', 'Human Resources', 'HR Officer', null],
    ['accounting@mediheal.test', 'Ana Villanueva', 'accounting', 'Accounting', 'Payroll Accountant', null],
    ['department.head@mediheal.test', 'Dr. Marc Laureta', 'depthead', 'Orthopedics', 'Department Head', null, 'EMP-003'],
    ['auditor@mediheal.test', 'Ferdinand Yap', 'auditor', 'Compliance', 'Compliance Auditor', null],
    ['patient@mediheal.test', 'Isabel Geliz V. Ramos', 'patient', 'Patient', 'Patient', 'PT-99213'],
    // Append so existing seed IDs remain stable; migration allocates the next free ID.
    ['cashier@mediheal.test', 'Aileen Ramos', 'cashier', 'Billing', 'Cashier', null]
  ];

  function seed() {
    var now = new Date().toISOString();
    return SEED.map(function (s, i) {
      return {
        id: 'USR-' + ('000' + (i + 1)).slice(-4),
        email: s[0],
        name: s[1],
        role: s[2],
        dept: s[3],
        title: s[4],
        patientId: s[5],
        personnelId: s[6] || null,
        status: 'active',
        verifier: digest(DEMO_PASSWORD),
        createdAt: now,
        lastLogin: null,
        resetRequired: false,
        seeded: true
      };
    });
  }

  function all() {
    var rows = HIS.store.get(KEY, null);
    if (Array.isArray(rows)) {
      var valid = rows.filter(function (a) { return a && typeof a === 'object' && typeof a.id === 'string' && typeof a.name === 'string' && typeof a.email === 'string' && typeof a.role === 'string'; });
      if (valid.length !== rows.length) { rows = valid; HIS.store.set(KEY, rows); }
    }
    if (!Array.isArray(rows) || !rows.length) {
      rows = seed();
      HIS.store.set(KEY, rows);
      return rows;
    }
    // Migration. A build that adds a seeded account (accounting@, 2026-11-25) must reach browsers that
    // already hold the older seed, or that email fails with "No account uses that email address" until
    // the visitor clears storage. Seeded rows only, never user-created ones, and an existing row is
    // never overwritten, so local edits and deactivations survive.
    // Repair: an earlier migration appended the new seeded account with the id the seed would have
    // given it at its own index, which collided with an existing row (accounting@ and department.head@
    // both became USR-0009). byId() returns the first match, so an account resolved to the wrong
    // person. Re-id any duplicate before doing anything else.
    var used = {}, changed = false;
    rows.forEach(function (a) {
      if (!a || !a.id) return;
      while (used[a.id]) { a.id = nextId(rows); changed = true; }
      used[a.id] = true;
    });
    if (changed) HIS.store.set(KEY, rows);

    var have = {};
    rows.forEach(function (a) { if (a && a.email) have[norm(a.email)] = true; });
    var missing = seed().filter(function (s) { return !have[norm(s.email)]; });
    if (missing.length) {
      // New rows get a fresh id. Never reuse the seed's positional id: it can already belong to
      // somebody else in this browser's older list.
      var merged = rows.slice();
      missing.forEach(function (m) {
        var row = Object.assign({}, m, { id: nextId(merged) });
        merged.push(row);
      });
      rows = merged;
      HIS.store.set(KEY, rows);
      if (window.HIS.audit && HIS.audit.append) {
        HIS.audit.append({
          who: 'System', role: 'System',
          what: 'Seeded account added — ' + missing.map(function (m) { return m.email; }).join(', '),
          entity: 'accounts:seed', before: '', after: 'added'
        });
      }
    }
    return rows;
  }
  function save(rows) { HIS.store.set(KEY, rows); return rows; }
  function byEmail(email) {
    var e = norm(email);
    return all().filter(function (a) { return norm(a.email) === e; })[0] || null;
  }
  function byId(id) { return all().filter(function (a) { return a.id === id; })[0] || null; }
  function exists(email) { return !!byEmail(email); }
  function nextId(rows) {
    var n = rows.reduce(function (m, a) {
      var v = parseInt(String(a.id).replace(/\D/g, ''), 10);
      return isNaN(v) ? m : Math.max(m, v);
    }, 0);
    return 'USR-' + ('000' + (n + 1)).slice(-4);
  }

  function verify(account, password) {
    return !!account && account.verifier === digest(password);
  }

  // Create. Returns { ok, account } or { ok:false, error }.
  function create(input) {
    input = input || {};
    var email = norm(input.email);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
    var rows = all();
    if (rows.some(function (a) { return norm(a.email) === email; })) return { ok: false, error: 'An account with that email already exists.' };
    if (!HIS.rbac || !HIS.rbac.ROLES[input.role]) return { ok: false, error: 'Choose a valid role.' };
    var acct = {
      id: nextId(rows), email: email, name: String(input.name || '').trim() || email.split('@')[0],
      role: input.role, dept: String(input.dept || '').trim(), title: String(input.title || '').trim(),
      patientId: input.patientId || null,
      personnelId: input.personnelId || null, status: 'active',
      verifier: digest(input.password || DEMO_PASSWORD), createdAt: new Date().toISOString(),
      lastLogin: null, resetRequired: false, seeded: false
    };
    rows.push(acct);
    save(rows);
    return { ok: true, account: acct };
  }

  // Patch a record. Refuses to remove the last active Super Administrator.
  function update(id, patch) {
    var rows = all();
    var i = rows.findIndex(function (a) { return a.id === id; });
    if (i < 0) return { ok: false, error: 'Account not found.' };
    var before = rows[i];
    var after = Object.assign({}, before, patch);
    if (before.role === 'superadmin' && (after.role !== 'superadmin' || after.status !== 'active')) {
      var remaining = rows.filter(function (a) {
        return a.id !== id && a.role === 'superadmin' && a.status === 'active';
      }).length;
      if (!remaining) return { ok: false, error: 'This is the last active Super Administrator. Promote another account first.' };
    }
    rows[i] = after;
    save(rows);
    return { ok: true, before: before, account: after };
  }

  function setPassword(id, password) {
    var rows = all();
    var i = rows.findIndex(function (a) { return a.id === id; });
    if (i < 0) return { ok: false, error: 'Account not found.' };
    if (String(password || '').length < 8) return { ok: false, error: 'Use at least 8 characters.' };
    rows[i].verifier = digest(password);
    rows[i].resetRequired = true;
    save(rows);
    return { ok: true };
  }

  function touchLogin(id) {
    var rows = all();
    var i = rows.findIndex(function (a) { return a.id === id; });
    if (i < 0) return;
    rows[i].lastLogin = new Date().toISOString();
    save(rows);
  }

  function stats() {
    var rows = all();
    return {
      total: rows.length,
      active: rows.filter(function (a) { return a.status === 'active'; }).length,
      inactive: rows.filter(function (a) { return a.status !== 'active'; }).length,
      byRole: rows.reduce(function (m, a) { m[a.role] = (m[a.role] || 0) + 1; return m; }, {})
    };
  }

  HIS.accounts = {
    KEY: KEY, DEMO_PASSWORD: DEMO_PASSWORD, digest: digest, norm: norm,
    all: all, save: save, byEmail: byEmail, byId: byId, exists: exists,
    verify: verify, create: create, update: update, setPassword: setPassword,
    touchLogin: touchLogin, stats: stats
  };
  ['create', 'update', 'setPassword', 'touchLogin'].forEach(function (name) { HIS.accounts[name] = HIS.store.atomic(HIS.accounts[name]); });
})();
