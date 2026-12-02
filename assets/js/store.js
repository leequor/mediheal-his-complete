// Shared state layer (session 23, Phase 0 of docs/IMPROVEMENT-PLAN.md). One place for every
// `mh_*` storage key: a safe typed read with a fallback, a write that never throws, a tiny
// pub/sub, a whole-store snapshot and a reset.
//
// Records live in `localStorage`, so work survives a reload, a second tab, signing out and signing
// back in as another role, and closing the browser. That is what a hospital screen has to do: a
// doctor's note cannot evaporate because the registrar signed out. The trade is that a demonstration
// record now stays on the device until it is cleared — Settings offers "Reset demonstration data"
// for that, and signing out no longer wipes anything.
//
// `mh_regs_extra` and `mh_appts_extra` belong to the OWNER: reset() leaves them alone unless
// called with { includeOwner: true }.
(function () {
  var KEYS = {
    registrations: 'mh_regs_extra',   // owner
    appointments: 'mh_appts_extra',   // owner
    // Status/reschedule edits to any appointment (seeded or newly booked), keyed by appointment id.
    // Not an owner key: a reset puts the sample appointments back as they were.
    apptState: 'mh_appt_state',
    profileEdits: 'mh_profile_edits',
    treatment: 'mh_treatment_state',
    nursing: 'mh_nursing_state',
    vitals: 'mh_vitals',
    nursingNotes: 'mh_nursing_notes',
    administrations: 'mh_med_administrations',
    departmentDoctors: 'mh_department_doctors',
    laboratory: 'mh_lab',
    prescriptions: 'mh_rx',
    stock: 'mh_stock',
    stockMoves: 'mh_stock_moves',
    consultation: 'mh_consult_state',
    notifRead: 'mh_notif_read',
    attendance: 'mh_attendance_state',
    audit: 'mh_audit',
    // M3: the active role is no longer stored — it is resolved from the signed-in account record
    // in `mh_accounts` (see assets/js/auth.js). `mh_role` from M1 is intentionally not read any more.
    accounts: 'mh_accounts',
    // M5: the portal's private account store, reset code and session are GONE. The portal signs in
    // through HIS.auth against `mh_accounts` like every other screen, and resolves the patient
    // through `account.patientId`. The old keys are deleted on first portal load (see portal.js).
    patients: 'mh_patients',
    guardians: 'mh_guardians',
    transactions: 'mh_tx',
    profileRequests: 'mh_profile_requests',
    // 2026-11-22: patient correction requests (assets/js/requests.js). Carried across sign-out.
    patientRequests: 'mh_patient_requests',
    // M10: the pay-period attendance register (one record per employee per day), the payroll runs
    // (with version history), the claim lifecycle and the 13th-month register.
    attendancePeriod: 'mh_attendance_period',
    payrollRuns: 'mh_payroll_runs',
    payrollCorrections: 'mh_payroll_corrections',
    claims: 'mh_claims',
    thirteenth: 'mh_thirteenth',
    // Personnel roster (2026-11-22): added / edited / deactivated employees survive a refresh.
    personnel: 'mh_personnel',
    // M12: the invoice table became writable (an invoice can now be opened for an episode), the
    // charge master, the encounter episodes, and the admission/bed records.
    invoices: 'mh_invoices',
    tariffs: 'mh_tariffs',
    encounters: 'mh_encounters',
    charges: 'mh_charges',
    admissions: 'mh_admissions',
    bedState: 'mh_bed_state'
  };
  var VERSION = 1;
  var subs = {};

  // Read durable data even when the quota is full. A failed probe must never hide saved records,
  // and an in-memory change must never be reported as a successful persistent save.
  var MEM = {};
  var pending = null;
  var pendingError = null;
  var writeScope = null, commitBatch = null, coordinator = null, coordinatorFailed = false, requestId = 0, requests = {};
  var coordinatorSource = document.currentScript && document.currentScript.src;
  var revisionKey = '_mediheal_write_revision';
  function coordinatorPort() {
    if (coordinatorFailed || typeof window.SharedWorker !== 'function') return null;
    if (coordinator) return coordinator.port;
    try {
      coordinator = new window.SharedWorker(coordinatorSource ? new URL('storage-coordinator.js', coordinatorSource).href : 'assets/js/storage-coordinator.js', 'mediheal-storage');
      coordinator.port.onmessage = function (e) { var callback = requests[e.data.id]; if (callback) { delete requests[e.data.id]; callback.resolve(e.data); } };
      coordinator.onerror = function () { coordinatorFailed = true; Object.keys(requests).forEach(function (id) { requests[id].reject(new Error('The local save coordinator is unavailable. Reload before retrying.')); delete requests[id]; }); };
      coordinator.port.start();
      return coordinator.port;
    } catch (e) { coordinatorFailed = true; return null; }
  }
  function coordinate(type, values, revision, reset) {
    var port = coordinatorPort();
    if (coordinatorFailed) return Promise.reject(new Error('The local save coordinator is unavailable. Reload before retrying.'));
    if (!port) return Promise.resolve({ values: {} });
    return new Promise(function (resolve, reject) {
      var id = ++requestId;
      var timer = setTimeout(function () { delete requests[id]; reject(new Error('The local save coordinator did not respond. Reload before retrying.')); }, 5000);
      requests[id] = { resolve: function (r) { clearTimeout(timer); resolve(r); }, reject: function (e) { clearTimeout(timer); reject(e); } };
      port.postMessage({ id: id, type: type, values: values, revision: revision, reset: reset });
    });
  }
  function publish(values) {
    try { var port = coordinatorPort(); if (port) port.postMessage({ type: 'publish', values: values }); }
    catch (e) { coordinatorFailed = true; document.dispatchEvent(new CustomEvent('his:refresh-error', { detail: 'Your change was saved. Reload before making another change so other tabs can synchronize.' })); }
  }
  function noteWrite(key, value, before) {
    if (writeScope) {
      if (!Object.prototype.hasOwnProperty.call(writeScope.before, key)) writeScope.before[key] = before;
      writeScope.values[key] = value;
      if (value === writeScope.before[key]) delete writeScope.changed[key];
      else writeScope.changed[key] = value;
    }
    else if (commitBatch) commitBatch[key] = value;
    else { var values = {}; values[key] = value; publish(values); }
  }
  function bucket() {
    try {
      var l = window.localStorage;
      return l || null;
    } catch (e) { return null; }
  }
  function rawGet(key) {
    if (pending && Object.prototype.hasOwnProperty.call(pending, key)) return pending[key];
    if (writeScope && Object.prototype.hasOwnProperty.call(writeScope.values, key)) return writeScope.values[key];
    var s = bucket();
    if (s) { try { return s.getItem(key); } catch (e) { return null; } }
    return Object.prototype.hasOwnProperty.call(MEM, key) ? MEM[key] : null;
  }
  function rawSet(key, value) {
    var s = bucket();
    if (s) { try { var before = writeScope ? rawGet(key) : null; s.setItem(key, value); noteWrite(key, value, before); return true; } catch (e) { return false; } }
    return false;
  }
  function rawRemove(key) {
    var s = bucket();
    if (s) { try { var before = writeScope ? rawGet(key) : null; s.removeItem(key); delete MEM[key]; noteWrite(key, null, before); return true; } catch (e) { return false; } }
    return false;
  }

  // A stored value is only usable if it has the shape the caller asked for. sessionStorage can hold
  // anything a previous version of this app, a half-finished write, or a person with devtools put
  // there; returning it unchecked made pages throw (`HIS.store.get(...).forEach is not a function`
  // on profile.html with a string in a key that expects an array). A mismatch is treated exactly
  // like a missing key: the bad value is dropped so the page re-seeds, and the caller gets its
  // fallback instead of a crash.
  function sameShape(v, fallback) {
    if (Array.isArray(fallback)) return Array.isArray(v);
    if (fallback && typeof fallback === 'object') return !!v && typeof v === 'object' && !Array.isArray(v);
    return true; // primitive (or undefined) fallback: any JSON value is acceptable
  }
  // A null inside an array of records is never legitimate and every caller would throw on it. This
  // runs whether or not the caller passed an array fallback, because some readers call get(KEY) and
  // then iterate the result themselves (ledger all(), charges all()).
  function dropNulls(value) {
    if (!Array.isArray(value)) return value;
    var cleaned = value.filter(function (x) { return x !== null && x !== undefined; });
    return cleaned.length === value.length ? value : cleaned;
  }

  // Missing key, unparseable JSON, a stored `null`, or a value of the wrong shape all return the
  // fallback. A repaired array is written back so the page does not clean it on every read.
  function get(key, fallback) {
    try {
      var raw = rawGet(key);
      if (raw == null) return fallback;
      var v = JSON.parse(raw);
      if (v == null) return fallback;
      if (!sameShape(v, fallback)) { rawRemove(key); return fallback; }
      var cleaned = dropNulls(v);
      if (cleaned !== v) rawSet(key, JSON.stringify(cleaned));
      return cleaned;
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    try {
      var raw = JSON.stringify(value);
      if (typeof raw !== 'string') throw new Error('The value could not be saved as JSON.');
      if (pending) { pending[key] = raw; return true; }
      if (!rawSet(key, raw)) throw new Error('Storage is full or unavailable. Your change was not saved.');
      emit(key, value); return true;
    } catch (e) {
      if (pending) pendingError = e.message || 'The change could not be saved.';
      document.dispatchEvent(new CustomEvent('his:storage-error', { detail: 'Storage is full or unavailable. Your change was not saved. Keep this page open and free storage before retrying.' }));
      return false;
    }
  }
  function remove(key) {
    if (pending) { pending[key] = null; return true; }
    if (!rawRemove(key)) {
      document.dispatchEvent(new CustomEvent('his:storage-error', { detail: 'Storage is unavailable. The record was not removed. Please retry when storage is available.' }));
      return false;
    }
    emit(key, undefined);
    return true;
  }
  // Stage a domain operation, including its audit/charge writes, before committing any key.
  // On a write failure restore prior bytes; callers receive failure and keep their form open.
  // This is synchronous browser storage, not a server transaction or a cross-tab lock.
  function transaction(fn) {
    if (pending) return fn();
    pending = {};
    pendingError = null;
    var result, staged, stageError;
    try { result = fn(); staged = pending; stageError = pendingError; }
    catch (e) { pending = null; pendingError = null; return { ok: false, error: e.message || 'The change could not be saved.' }; }
    pending = null;
    pendingError = null;
    if (stageError) return { ok: false, error: stageError };
    if (result && result.ok === false) return result;
    var before = {}, written = [], keys = Object.keys(staged);
    commitBatch = {};
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i]; before[key] = rawGet(key);
      var saved = staged[key] === null ? rawRemove(key) : rawSet(key, staged[key]);
      if (!saved) {
        var restored = true;
        written.reverse().forEach(function (k) { var ok = before[k] === null ? rawRemove(k) : rawSet(k, before[k]); if (!ok) restored = false; });
        var message = restored ? 'The change could not be saved. Free storage and retry.' : 'Storage access changed while saving. Some changes may have been written. Keep this page open and review the records before retrying.';
        if (!writeScope) publish(commitBatch);
        commitBatch = null;
        document.dispatchEvent(new CustomEvent('his:storage-error', { detail: message }));
        return { ok: false, error: message, partial: !restored };
      }
      written.push(key);
    }
    if (!writeScope) publish(commitBatch);
    commitBatch = null;
    keys.forEach(function (k) { emit(k, staged[k] === null ? undefined : JSON.parse(staged[k])); });
    return result;
  }
  function atomic(fn) { return function () { var args = arguments; return transaction(function () { return fn.apply(null, args); }); }; }
  // UI commands and callers that may run in multiple tabs acquire this browser-wide lock before
  // invoking the synchronous domain API. No localStorage spinlock or early success is used.
  function exclusive(fn) {
    if (window.navigator && window.navigator.locks && window.navigator.locks.request) return window.navigator.locks.request('mediheal-record-write', { mode: 'exclusive' }, async function () {
      var checkpoint = await coordinate('read');
      var storage = bucket(), nativeRevision = storage ? storage.getItem(revisionKey) : null;
      // Only bridge a demonstrably older browser snapshot. Matching revisions mean native
      // localStorage is authoritative, including an intentional remove or external repair.
      // A missing/foreign revision means storage was cleared/replaced, never resurrect it.
      var stale = checkpoint.revision && checkpoint.revision !== nativeRevision && (checkpoint.previous || []).indexOf(nativeRevision) !== -1;
      if (!stale && checkpoint.revision && checkpoint.revision !== nativeRevision) {
        await coordinate('publish', {}, nativeRevision, true);
      } else if (checkpoint.revision && checkpoint.revision === nativeRevision && storage) {
        var repaired = {};
        Object.keys(checkpoint.values || {}).forEach(function (key) { var value = storage.getItem(key); if (value !== checkpoint.values[key]) repaired[key] = value; });
        if (Object.keys(repaired).length) {
          nativeRevision = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
          storage.setItem(revisionKey, nativeRevision);
          await coordinate('publish', repaired, nativeRevision, false);
        }
      }
      writeScope = { values: stale ? checkpoint.values || {} : {}, changed: {}, before: {}, reset: false };
      try {
        var result = await fn();
        if (Object.keys(writeScope.changed).length) {
          var revision = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
          if (!storage) throw new Error('Storage became unavailable after saving. Review the records before retrying.');
          storage.setItem(revisionKey, revision);
          await coordinate('publish', writeScope.changed, revision, writeScope.reset);
        }
        return result;
      } catch (e) { if (Object.keys(writeScope.changed).length) e.mayBeSaved = true; throw e; }
      finally { writeScope = null; }
    });
    return Promise.resolve().then(fn);
  }
  // Read-modify-write in one call: update('mh_x', [], rows => { rows.push(r); return rows; })
  function update(key, fallback, fn) { var v = fn(get(key, fallback)); return set(key, v) ? v : false; }
  function on(key, fn) { (subs[key] = subs[key] || []).push(fn); }
  function emit(key, value) { (subs[key] || []).forEach(function (fn) { try { fn(value); } catch (e) { document.dispatchEvent(new CustomEvent('his:refresh-error', { detail: 'Your change was saved, but this screen could not refresh. Reload the page to see the saved data.' })); } }); }
  function names() { return KEYS; }
  function list() { return Object.keys(KEYS).map(function (k) { return KEYS[k]; }); }
  function snapshot() {
    var out = {};
    Object.keys(KEYS).forEach(function (k) {
      var v = get(KEYS[k], undefined);
      if (v !== undefined) out[KEYS[k]] = v;
    });
    return out;
  }
  function reset(opts) {
    return transaction(function () {
    var owner = opts && opts.includeOwner;
    var patients = !owner ? get(KEYS.patients, []).filter(function (p) { return p.ownerEntered || p.createdBy === 'Patient self-registration'; }) : [];
    var accounts = !owner ? get(KEYS.accounts, []).filter(function (a) { return a.seeded === false && a.role === 'patient' && patients.some(function (p) { return p.id === a.patientId; }); }) : [];
    Object.keys(KEYS).forEach(function (k) {
      if (!owner && (k === 'registrations' || k === 'appointments')) return;
      remove(KEYS[k]);
    });
    if (patients.length) set(KEYS.patients, patients);
    if (accounts.length) set(KEYS.accounts, accounts);
    return { ok: true };
    });
  }

  HIS.store = {
    version: VERSION, KEY: KEYS,
    get: get, set: set, remove: remove, update: update, on: on,
    names: names, list: list, snapshot: snapshot, reset: reset, transaction: transaction, atomic: atomic, exclusive: exclusive
  };
})();
