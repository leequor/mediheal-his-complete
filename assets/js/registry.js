// Patient registry (M5). THE authoritative patient identity for the whole application.
//
// WHY THIS EXISTS
// Before M5 the same person could exist under several names: `HIS.patients` held five Figma rows,
// billing referenced PT-99215 which was not in that array, the registration forms worked around the
// gap by taking `max(id)+1` over a union of two lists, and the patient portal had its own account
// store with no link to any hospital record at all. This module replaces that with one table.
//
// CONTRACT
//   1. `HIS.registry` is the only place a patient record is created or edited.
//   2. `HIS.patients` is re-pointed at the registry (getter) so existing modules that read it keep
//      working and can no longer see a different patient list than the portal does.
//   3. A login email is NEVER a patient ID. The link is explicit: `account.patientId`, or a row in
//      the guardian table for a dependent.
//
// STORAGE: `mh_patients` (array), `mh_guardians` (array). Browser-only, synthetic records only.
// See docs/DATA-MODEL.md.
(function () {
  var PKEY = 'mh_patients';
  var GKEY = 'mh_guardians';

  // ---------------------------------------------------------------------------------------------
  // Seed. The first five rows are the Figma Registration frame (23:2285) verbatim, so the page keeps
  // rendering pixel-identical; demographics are added around them. PT-99215 and PT-99214 were already
  // referenced by Billing and by the registration forms' own comments but were missing here, which is
  // why the forms had to guess at the next free MRN.
  // ---------------------------------------------------------------------------------------------
  var SEED = [
    {
      id: 'PT-99213', name: 'Isabel Geliz V. Ramos', first: 'Isabel Geliz', middle: 'Villanueva', last: 'Ramos',
      age: 54, dob: '1972-03-14', sex: 'Female', civil: 'Married',
      mobile: '+63 917 555 0142', email: 'isabel.ramos@example.ph',
      address: { street: '18 Mabini Street', barangay: 'Barangay San Roque', city: 'Quezon City', province: 'Metro Manila', zip: '1103', region: 'NCR' },
      emergency: { name: 'Ramon Ramos', relation: 'Spouse', mobile: '+63 917 555 0188' },
      bloodType: 'O+', allergies: 'Penicillin',
      philhealth: { no: '12-345678901-2', category: 'Employed (Private)', memberSince: '2009-06-01', dependents: 2, eligibility: 'Verified', verifiedAt: '2026-08-29' },
      hmo: { provider: 'Maxicare', memberId: 'MX-4471902', plan: 'Corporate HMO', loa: 'LOA-2026-08812', coverage: 25000, status: 'Approved' },
      type: 'Inpatient', dept: 'Cardiology', doctor: 'Dr. Laurice Laureta',
      registered: 'Aug 31, 2026 \u00b7 09:42 AM', status: 'Admitted', attention: true,
      ward: 'Cardiology Ward', bed: 'C-204', admittedAt: '2026-08-29T09:10:00+08:00'
    },
    {
      id: 'PT-99212', name: 'Rilaneh Marie L. Acabal', first: 'Rilaneh Marie', middle: 'Lopez', last: 'Acabal',
      age: 37, dob: '1989-07-22', sex: 'Female', civil: 'Single',
      mobile: '+63 918 220 4471', email: 'rilaneh.acabal@example.ph',
      address: { street: '42 Rizal Avenue', barangay: 'Barangay Poblacion', city: 'Cebu City', province: 'Cebu', zip: '6000', region: 'Region VII' },
      emergency: { name: 'Lourdes Acabal', relation: 'Mother', mobile: '+63 918 220 9900' },
      bloodType: 'A+', allergies: 'None recorded',
      philhealth: { no: '09-876543210-3', category: 'Employed (Private)', memberSince: '2014-02-01', dependents: 0, eligibility: 'Verified', verifiedAt: '2026-08-31' },
      hmo: { provider: 'Intellicare', memberId: 'IC-2290811', plan: 'Individual', loa: null, coverage: 0, status: 'Not requested' },
      type: 'Outpatient', dept: 'Orthopedics', doctor: 'Dr. Marc Laureta',
      registered: 'Aug 31, 2026 \u00b7 09:28 AM', status: 'Waiting', attention: true,
      ward: null, bed: null, admittedAt: null
    },
    {
      id: 'PT-99210', name: 'Tobias Reyes', first: 'Tobias', middle: 'Bautista', last: 'Reyes',
      age: 88, dob: '1938-01-09', sex: 'Male', civil: 'Widowed',
      mobile: '+63 915 330 7788', email: 't.reyes@example.ph',
      address: { street: '7 Bonifacio Extension', barangay: 'Barangay Malabanias', city: 'Angeles City', province: 'Pampanga', zip: '2009', region: 'Region III' },
      emergency: { name: 'Cecilia Reyes', relation: 'Daughter', mobile: '+63 915 330 7712' },
      bloodType: 'B+', allergies: 'Sulfa drugs',
      philhealth: { no: '03-112233445-6', category: 'Senior Citizen', memberSince: '1998-01-01', dependents: 0, eligibility: 'Verified', verifiedAt: '2026-08-31' },
      hmo: { provider: null, memberId: null, plan: null, loa: null, coverage: 0, status: 'None' },
      type: 'Outpatient', dept: 'General Medicine', doctor: 'Dr. Yumie Pasiol',
      registered: 'Aug 31, 2026 \u00b7 08:50 AM', status: 'In Consultation', attention: true,
      ward: null, bed: null, admittedAt: null
    },
    {
      id: 'PT-99211', name: 'Eleanor Whitfield', first: 'Eleanor', middle: 'Grace', last: 'Whitfield',
      age: 29, dob: '1997-11-30', sex: 'Female', civil: 'Single',
      mobile: '+63 926 441 0091', email: 'eleanor.whitfield@example.ph',
      address: { street: 'Unit 12B One Rockwell', barangay: 'Barangay Poblacion', city: 'Makati City', province: 'Metro Manila', zip: '1210', region: 'NCR' },
      emergency: { name: 'Margaret Whitfield', relation: 'Mother', mobile: '+63 926 441 0044' },
      bloodType: 'AB+', allergies: 'Latex',
      philhealth: { no: '11-556677889-0', category: 'Employed (Private)', memberSince: '2019-08-01', dependents: 0, eligibility: 'Pending', verifiedAt: null },
      hmo: { provider: 'PhilCare', memberId: 'PC-8812034', plan: 'Corporate HMO', loa: 'LOA-2026-08777', coverage: 18000, status: 'Approved' },
      type: 'Inpatient', dept: 'Neurology', doctor: 'Dr. Jeremias Esperanza',
      registered: 'Aug 30, 2026 \u00b7 11:30 PM', status: 'Admitted', attention: false,
      ward: 'Neurology Ward', bed: 'N-112', admittedAt: '2026-08-30T23:05:00+08:00'
    },
    {
      id: 'PT-99209', name: 'Hana Kobayashi', first: 'Hana', middle: 'Sato', last: 'Kobayashi',
      age: 40, dob: '1986-05-18', sex: 'Female', civil: 'Married',
      mobile: '+63 939 118 2244', email: 'hana.kobayashi@example.ph',
      address: { street: '88 Acacia Lane', barangay: 'Barangay Kasambagan', city: 'Cebu City', province: 'Cebu', zip: '6000', region: 'Region VII' },
      emergency: { name: 'Kenji Kobayashi', relation: 'Spouse', mobile: '+63 939 118 2200' },
      bloodType: 'O-', allergies: 'None recorded',
      philhealth: { no: '07-334455667-8', category: 'Employed (Private)', memberSince: '2012-03-01', dependents: 1, eligibility: 'Verified', verifiedAt: '2026-08-30' },
      hmo: { provider: null, memberId: null, plan: null, loa: null, coverage: 0, status: 'None' },
      type: 'Outpatient', dept: 'Pediatrics', doctor: 'Dr. Paolo Tipay',
      registered: 'Aug 30, 2026 \u00b7 02:12 PM', status: 'Completed', attention: false,
      ward: null, bed: null, admittedAt: null
    },
    {
      // Referenced by invoice BL-8800 but absent from HIS.patients before M5.
      id: 'PT-99215', name: 'Maria Santos', first: 'Maria', middle: 'Cruz', last: 'Santos',
      age: 31, dob: '1995-02-08', sex: 'Female', civil: 'Married',
      mobile: '+63 917 802 6613', email: 'maria.santos@example.ph',
      address: { street: '31 Katipunan Street', barangay: 'Barangay Pinyahan', city: 'Quezon City', province: 'Metro Manila', zip: '1100', region: 'NCR' },
      emergency: { name: 'Jose Santos', relation: 'Spouse', mobile: '+63 917 802 6699' },
      bloodType: 'A-', allergies: 'None recorded',
      philhealth: { no: '12-998877665-4', category: 'Employed (Private)', memberSince: '2017-09-01', dependents: 1, eligibility: 'Verified', verifiedAt: '2026-08-29' },
      hmo: { provider: null, memberId: null, plan: null, loa: null, coverage: 0, status: 'None' },
      type: 'Outpatient', dept: 'Obstetrics & Gynecology', doctor: 'Dr. Yumie Pasiol',
      registered: 'Aug 29, 2026 \u00b7 10:05 AM', status: 'Completed', attention: false,
      ward: null, bed: null, admittedAt: null
    },
    {
      // Referenced by the registration forms' own comments as a live record that was missing.
      id: 'PT-99214', name: 'Nestor Villamor', first: 'Nestor', middle: 'Ang', last: 'Villamor',
      age: 62, dob: '1964-09-02', sex: 'Male', civil: 'Married',
      mobile: '+63 927 664 1120', email: 'nestor.villamor@example.ph',
      address: { street: '5 Magsaysay Drive', barangay: 'Barangay San Nicolas', city: 'Batangas City', province: 'Batangas', zip: '4200', region: 'Region IV-A' },
      emergency: { name: 'Perla Villamor', relation: 'Spouse', mobile: '+63 927 664 1188' },
      bloodType: 'B-', allergies: 'Aspirin',
      philhealth: { no: '04-223344556-7', category: 'Self-employed', memberSince: '2010-05-01', dependents: 0, eligibility: 'Verified', verifiedAt: '2026-08-31' },
      hmo: { provider: null, memberId: null, plan: null, loa: null, coverage: 0, status: 'None' },
      type: 'Outpatient', dept: 'General Medicine', doctor: 'Dr. Elsie Chen',
      registered: 'Aug 31, 2026 \u00b7 07:40 AM', status: 'Completed', attention: false,
      ward: null, bed: null, admittedAt: null
    }
  ];

  function read(key, fallback) { return HIS.store.get(key, fallback); }
  function write(key, v) { return HIS.store.set(key, v); }

  function all() {
    var rows = read(PKEY, null);
    if (!Array.isArray(rows) || !rows.length) {
      rows = SEED.map(function (r) { return JSON.parse(JSON.stringify(r)); });
      write(PKEY, rows);
    }
    var changed = false, seen = {};
    rows = rows.filter(function (p) { if (!p || !p.id || seen[p.id]) { changed = true; return false; } seen[p.id] = true; return true; });
    SEED.forEach(function (p) { if (!seen[p.id]) { rows.push(JSON.parse(JSON.stringify(p))); seen[p.id] = true; changed = true; } });
    // Complete the explicitly named clinical sample patients; never generate clinical observations.
    var missing = [
      ['PT-99208', 'Ana Villanueva', 'Cardiology'], ['PT-99216', 'Ramon Bautista', 'General Medicine'],
      ['PT-99218', 'Luis Garcia', 'Gastroenterology'], ['PT-99219', 'Nina Flores', 'General Medicine'],
      ['PT-99220', 'Rosa Mendoza', 'General Medicine'], ['PT-99221', 'Jose Dela Cruz', 'General Medicine']
    ];
    missing.forEach(function (s) {
      if (rows.some(function (r) { return r.name === s[1]; })) return;
      var id = s[0];
      if (seen[id]) id = 'PT-' + (rows.reduce(function (m, r) { return Math.max(m, Number(r.id.slice(3)) || 0); }, 99999) + 1);
      rows.push({ id: id, legacyClinicalId: s[0], registered: 'Aug 31, 2026', name: s[1], first: s[1].split(' ')[0], last: s[1].split(' ').slice(-1)[0],
        dob: '', sex: '', mobile: '', type: 'Inpatient', status: 'Admitted', dept: s[2], doctor: '', seeded: true });
      seen[id] = true; changed = true;
    });
    // A legacy registration could already occupy a clinical sample's formerly unreserved MRN.
    // Keep that owner's chart and move the sample's saved care/plan to its new canonical ID once.
    rows.filter(function (p) { return p.legacyClinicalId && p.legacyClinicalId !== p.id && !p.clinicalRecordsMigration; }).forEach(function (p) {
      ['mh_nursing_state', 'mh_consult_state', 'mh_treatment_state'].forEach(function (key) {
        var state = read(key, null), touched = false;
        if (!state) return;
        ['recs', 'plans', 'vitDone', 'done'].forEach(function (bank) {
          if (state[bank] && Object.prototype.hasOwnProperty.call(state[bank], p.legacyClinicalId)) {
            if (!Object.prototype.hasOwnProperty.call(state[bank], p.id)) state[bank][p.id] = state[bank][p.legacyClinicalId];
            delete state[bank][p.legacyClinicalId]; touched = true;
          }
        });
        if (touched) write(key, state);
      });
      p.clinicalRecordsMigration = 1; changed = true;
    });
    // Legacy staff forms wrote complete charts into a second table. Import each MRN once.
    (read('mh_regs_extra', []) || []).forEach(function (p) {
      if (!p || !p.id || seen[p.id]) return;
      rows.push(fromRegistration(p)); seen[p.id] = true; changed = true;
    });
    var edits = read('mh_profile_edits', {});
    rows.forEach(function (p) {
      if (p.profileMigration === 1 || !edits[p.id]) return;
      (edits[p.id].v || []).forEach(function (v) {
        if (v[0] === 'Contact & Address') {
          if (v[1] === 0) p.mobile = v[2];
          if (v[1] === 1) p.email = v[2];
          if (v[1] === 2) p.address = Object.assign({}, p.address, { street: v[2] });
        }
        if (v[0] === 'Health History & Reason' && v[1] === 0) p.conditions = v[2];
        if (v[0] === 'Emergency Contact') {
          p.emergency = Object.assign({}, p.emergency);
          if (v[1] === 0) p.emergency.name = v[2];
          if (v[1] === 2) p.emergency.mobile = v[2];
        }
      });
      p.profileMigration = 1; changed = true;
    });
    if (changed) write(PKEY, rows);
    return rows;
  }
  function fromRegistration(p) {
    var d = p.details || {}, em = d.emergency || {}, ins = d.insurance || {};
    return Object.assign({}, p, { first: p.first || p.name.split(' ')[0], last: p.last || p.name.split(' ').slice(-1)[0],
      dob: isoDay(p.dob || d.dob), sex: p.sex || d.gender || '', mobile: p.mobile || d.phone || '', email: p.email || d.email || '',
      civil: d.civil || '', bloodType: d.blood || '', allergies: d.conditions || 'None recorded',
      address: { street: d.street || '', barangay: d.barangay || '', city: d.city || '', province: d.province || '', zip: d.zip || '' },
      seniorPwdId: p.seniorPwdId || d.seniorPwdId || '',
      emergency: { name: [em.first, em.last].filter(Boolean).join(' '), relation: em.relationship || '', mobile: em.phone || '' },
      philhealth: { no: ins.philhealth || '', category: ins.memberType || '' }, hmo: { provider: ins.hmo || null, memberId: ins.policy || '', coverage: 0 },
      ward: d.ward || null, bed: d.bed || null, admittedAt: d.admitted || null });
  }
  function register(p) {
    if (!p || !String(p.name || '').trim()) return { ok: false, error: 'A patient name is required.' };
    var rows = all(), rec = fromRegistration(p);
    if (rec.dob && !validDob(rec.dob)) return { ok: false, error: 'Enter a valid date of birth that is not in the future.' };
    if (rows.some(function (r) { return r.id === rec.id; })) rec.id = nextMrn();
    rec.createdBy = actorName(); rec.createdAt = new Date().toISOString(); rec.ownerEntered = true; rows.push(rec);
    if (!write(PKEY, rows)) return { ok: false, error: 'The patient record could not be saved. Please retry.' };
    if (HIS.audit) HIS.audit.append({ who: actorName(), role: roleLabel(), what: 'Patient registered', entity: 'patient:' + rec.id, after: rec.name });
    return { ok: true, patient: rec };
  }
  function save(rows) { write(PKEY, rows); return rows; }

  function byId(id) {
    if (!id) return null;
    var key = String(id).trim().toUpperCase();
    return all().filter(function (p) { return String(p.id).toUpperCase() === key; })[0] || null;
  }

  // Free-text search across the fields a clerk would actually type.
  function search(q) {
    var s = String(q == null ? '' : q).trim().toLowerCase();
    if (!s) return all();
    return all().filter(function (p) {
      return [p.id, p.name, p.first, p.last, p.mobile, p.email, p.dept, p.doctor]
        .join(' ').toLowerCase().indexOf(s) > -1;
    });
  }

  function nextMrn() {
    var max = all().reduce(function (m, p) {
      var n = parseInt(String(p.id).replace(/\D/g, ''), 10);
      return isNaN(n) ? m : Math.max(m, n);
    }, 99999);
    return 'PT-' + (max + 1);
  }

  // Duplicate detection: same last name AND same date of birth is a probable duplicate; same name
  // alone is only a *possible* duplicate, because Filipino naming repeats a great deal. Neither
  // merges automatically — the caller decides, which is what the brief asks for.
  function duplicates(input) {
    input = input || {};
    var last = String(input.last || '').trim().toLowerCase();
    var dob = String(input.dob || '').trim();
    var full = String(input.name || '').trim().toLowerCase();
    var probable = [], possible = [];
    all().forEach(function (p) {
      var sameLast = last && String(p.last || '').toLowerCase() === last;
      var sameDob = dob && String(p.dob || '') === dob;
      if (sameLast && sameDob) probable.push(p);
      else if (full && String(p.name || '').toLowerCase() === full) possible.push(p);
      else if (p.mobile && input.mobile && String(p.mobile).replace(/\D/g, '') === String(input.mobile).replace(/\D/g, '')) possible.push(p);
    });
    return { probable: probable, possible: possible };
  }

  // The staff registration forms file their new charts in the legacy `mh_regs_extra` list, while the
  // registry owns the seeded patients, so a duplicate has to be looked for in both stores. They also
  // disagree about the date: the registry keeps an ISO day, the forms keep whatever was typed
  // (dd/mm/yyyy). Compare on a normalised day, and on digits only for the mobile number.
  function isoDay(value) {
    var s = String(value || '').trim();
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (m) return m[3] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    return s.slice(0, 10);
  }
  function duplicatesAcross(input) {
    input = input || {};
    var last = String(input.last || '').trim().toLowerCase();
    var day = isoDay(input.dob);
    var mobile = String(input.mobile || '').replace(/\D/g, '');
    var full = String(input.name || '').trim().toLowerCase();
    var probable = [], possible = [];
    var extra = window.HIS && HIS.store && HIS.store.get ? HIS.store.get('mh_regs_extra', []) : [];
    all().concat(Array.isArray(extra) ? extra : []).forEach(function (p) {
      if (!p || !p.id) return;
      var d = p.details || {};
      var pName = String(p.name || '').trim().toLowerCase();
      var pLast = String(p.last || pName.split(/\s+/).slice(-1)[0] || '').trim().toLowerCase();
      var pDay = isoDay(p.dob || d.dob);
      var pMobile = String(p.mobile || d.phone || '').replace(/\D/g, '');
      if (last && day && pLast === last && pDay === day) probable.push(p);
      else if (full && pName === full) possible.push(p);
      else if (mobile && pMobile && pMobile === mobile) possible.push(p);
    });
    return { probable: probable, possible: possible };
  }

  function create(input) {
    input = input || {};
    var name = String(input.name || [input.first, input.middle, input.last].filter(Boolean).join(' ') || '').trim();
    if (!name) return { ok: false, error: 'A patient name is required.' };
    if (!validDob(input.dob)) return { ok: false, error: 'Enter a valid date of birth that is not in the future.' };
    var rows = all();
    var id = input.id && !byId(input.id) ? String(input.id).toUpperCase() : nextMrn();
    var rec = {
      id: id, name: name,
      first: input.first || name.split(' ')[0] || '',
      middle: input.middle || '',
      last: input.last || name.split(' ').slice(-1)[0] || '',
      age: input.age != null ? Number(input.age) : ageFrom(input.dob),
      dob: input.dob, sex: input.sex || '', civil: input.civil || '',
      mobile: input.mobile || '', email: input.email || '',
      address: input.address || { street: '', barangay: '', city: '', province: '', zip: '', region: '' },
      emergency: input.emergency || { name: '', relation: '', mobile: '' },
      bloodType: input.bloodType || '', allergies: input.allergies || 'None recorded',
      philhealth: input.philhealth || { no: '', category: '', memberSince: '', dependents: 0, eligibility: 'Not checked', verifiedAt: null },
      hmo: input.hmo || { provider: null, memberId: null, plan: null, loa: null, coverage: 0, status: 'None' },
      type: input.type || 'Outpatient', dept: input.dept || '', doctor: input.doctor || '',
      registered: input.registered || stamp(), status: input.status || 'Waiting', attention: !!input.attention,
      ward: input.ward || null, bed: input.bed || null, admittedAt: input.admittedAt || null,
      createdAt: new Date().toISOString(),
      ownerEntered: true,
      createdBy: input.createdBy || (window.HIS && HIS.auth && HIS.auth.account() ? HIS.auth.account().name : 'system')
    };
    rows.push(rec);
    if (!write(PKEY, rows)) return { ok: false, error: 'The patient record could not be saved. Please retry.' };
    if (window.HIS.audit) {
      HIS.audit.append({
        who: rec.createdBy, role: roleLabel(),
        what: 'Patient record created \u2014 ' + rec.name + ' (' + rec.id + ')',
        entity: 'patient:' + rec.id, before: null, after: rec.id
      });
    }
    return { ok: true, patient: rec };
  }

  function validDob(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
  }

  function update(id, patch) {
    var rows = all();
    var i = rows.findIndex(function (p) { return p.id === id; });
    if (i < 0) return { ok: false, error: 'Patient not found.' };
    var before = rows[i];
    var after = Object.assign({}, before, patch, { id: before.id });
    rows[i] = after;
    if (!write(PKEY, rows)) return { ok: false, error: 'Patient changes could not be saved. Please retry.' };
    var changed = Object.keys(patch).filter(function (k) { return k !== 'id'; });
    if (window.HIS.audit && changed.length) {
      HIS.audit.append({
        who: actorName(), role: roleLabel(),
        what: 'Patient record updated \u2014 ' + after.name + ' (' + after.id + ') \u00b7 ' + changed.join(', '),
        entity: 'patient:' + after.id, before: before[changed[0]], after: after[changed[0]]
      });
    }
    return { ok: true, before: before, patient: after };
  }

  function ageFrom(dob) {
    if (!dob) return null;
    var d = new Date(dob);
    if (isNaN(d)) return null;
    var t = new Date('2026-08-31T00:00:00+08:00');
    var a = t.getFullYear() - d.getFullYear();
    var m = t.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < d.getDate())) a--;
    return a;
  }

  function stamp() {
    return new Date().toLocaleString('en-PH', {
      timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    }).replace(',', ' \u00b7');
  }
  function actorName() {
    var a = window.HIS && HIS.auth && HIS.auth.account();
    return a ? a.name : 'system';
  }
  function roleLabel() {
    var a = window.HIS && HIS.auth && HIS.auth.account();
    if (!a || !HIS.rbac) return '\u2014';
    return (HIS.rbac.ROLES[a.role] || {}).label || a.role;
  }

  // ---- account <-> patient ------------------------------------------------------------------
  // The link lives on the ACCOUNT (`patientId`), which is what the seeded patient login already uses.
  // A guardian link lives in the guardian table because one guardian may cover several dependents
  // and each link carries its own authorisation scope.
  function accountFor(patientId) {
    if (!HIS.accounts) return null;
    return HIS.accounts.all().filter(function (a) { return a.patientId === patientId; })[0] || null;
  }

  function linkAccount(accountId, patientId) {
    if (!HIS.accounts) return { ok: false, error: 'Account store unavailable.' };
    var acct = HIS.accounts.byId(accountId);
    if (!acct) return { ok: false, error: 'Account not found.' };
    if (patientId && !byId(patientId)) return { ok: false, error: 'Patient record not found.' };
    var clash = patientId ? HIS.accounts.all().filter(function (a) {
      return a.patientId === patientId && a.id !== accountId;
    }) : [];
    if (clash.length) {
      return { ok: false, error: 'That patient record is already linked to ' + clash[0].email + '.' };
    }
    var r = HIS.accounts.update(accountId, { patientId: patientId || null });
    if (!r.ok) return r;
    if (window.HIS.audit) {
      HIS.audit.append({
        who: actorName(), role: roleLabel(),
        what: 'Patient account link changed \u2014 ' + acct.email + ' \u2192 ' + (patientId || 'none'),
        entity: 'account:' + acct.id, before: acct.patientId || null, after: patientId || null
      });
    }
    return { ok: true, account: r.account };
  }

  // ---- guardians -----------------------------------------------------------------------------
  function portalAllows(patientId, scope) {
    var a = HIS.auth && HIS.auth.account();
    if (!a || a.role !== 'patient' || !byId(patientId)) return false;
    if (a.patientId === patientId) return true;
    return guardianRowsFor(patientId).some(function (g) {
      var scopes = Array.isArray(g.scope) ? g.scope : String(g.scope || '').split(/[,\s]+/);
      return g.accountId === a.id && g.status === 'active' && scopes.indexOf(scope) >= 0;
    });
  }
  function guardians() {
    var rows = read(GKEY, null);
    if (!Array.isArray(rows)) { rows = []; write(GKEY, rows); }
    return rows;
  }
  function saveGuardians(rows) { write(GKEY, rows); return rows; }

  // Dependents this account is authorised to view. Only `status === 'active'` rows count.
  function dependentsOf(accountId) {
    if (!accountId) return [];
    return guardians()
      .filter(function (g) { return g.accountId === accountId && g.status === 'active'; })
      .map(function (g) { return byId(g.patientId); })
      .filter(Boolean);
  }
  function guardianRowsFor(patientId) {
    return guardians().filter(function (g) { return g.patientId === patientId; });
  }

  function addGuardian(input) {
    input = input || {};
    if (!input.accountId) return { ok: false, error: 'Choose the guardian account.' };
    if (!input.patientId) return { ok: false, error: 'Choose the dependent patient.' };
    if (!byId(input.patientId)) return { ok: false, error: 'Patient record not found.' };
    var acct = HIS.accounts && HIS.accounts.byId(input.accountId);
    if (!acct) return { ok: false, error: 'Guardian account not found.' };
    if (acct.patientId === input.patientId) return { ok: false, error: 'That account already owns this patient record.' };
    var rows = guardians();
    if (rows.some(function (g) { return g.accountId === input.accountId && g.patientId === input.patientId; })) {
      return { ok: false, error: 'That guardian link already exists.' };
    }
    var row = {
      id: 'GD-' + String(rows.length + 1).padStart(4, '0'),
      accountId: input.accountId, patientId: input.patientId,
      relationship: input.relationship || 'Guardian',
      scope: input.scope || 'appointments,billing,documents,medical',
      status: 'active',
      authorizedBy: actorName(), authorizedAt: new Date().toISOString(),
      reference: input.reference || ''
    };
    rows.push(row);
    saveGuardians(rows);
    if (window.HIS.audit) {
      HIS.audit.append({
        who: row.authorizedBy, role: roleLabel(),
        what: 'Guardian authorisation granted \u2014 ' + acct.email + ' for ' + input.patientId + ' (' + row.relationship + ')',
        entity: 'guardian:' + row.id, before: null, after: 'active'
      });
    }
    return { ok: true, guardian: row };
  }

  function revokeGuardian(id, reason) {
    var rows = guardians();
    var i = rows.findIndex(function (g) { return g.id === id; });
    if (i < 0) return { ok: false, error: 'Guardian link not found.' };
    rows[i].status = 'revoked';
    rows[i].revokedAt = new Date().toISOString();
    rows[i].revokedBy = actorName();
    rows[i].revokeReason = reason || '';
    saveGuardians(rows);
    if (window.HIS.audit) {
      HIS.audit.append({
        who: rows[i].revokedBy, role: roleLabel(),
        what: 'Guardian authorisation revoked \u2014 ' + rows[i].id + (reason ? ' \u00b7 ' + reason : ''),
        entity: 'guardian:' + id, before: 'active', after: 'revoked'
      });
    }
    return { ok: true, guardian: rows[i] };
  }

  // ---- cross-module reads --------------------------------------------------------------------
  // Appointments carry an explicit `pt` (patient ID) in the seed. Rows created before that field
  // existed are matched by exact full name as a fallback, never by surname alone.
  function appointmentsFor(patientId) {
    var p = byId(patientId);
    if (!p) return [];
    var list = HIS.appointmentStore.all();
    return list.filter(function (a) {
      if (a.pt) return a.pt === p.id;
      var n = String(a.patient || '').trim().toLowerCase();
      return n && (n === String(p.name).toLowerCase() || n === String(p.first).toLowerCase());
    });
  }

  function invoicesFor(patientId) {
    var bills = (window.HIS && HIS.billing && HIS.billing.bills) || [];
    return bills.filter(function (b) { return b.pt === patientId; });
  }

  function stats() {
    var rows = all();
    return {
      total: rows.length,
      inpatient: rows.filter(function (p) { return p.type === 'Inpatient'; }).length,
      outpatient: rows.filter(function (p) { return p.type === 'Outpatient'; }).length,
      attention: rows.filter(function (p) { return p.attention; }).length,
      linked: rows.filter(function (p) { return !!accountFor(p.id); }).length
    };
  }

  HIS.registry = {
    KEY: PKEY, GUARDIAN_KEY: GKEY,
    all: all, save: save, byId: byId, search: search, create: create, update: update, register: register,
    nextMrn: nextMrn, duplicates: duplicates, duplicatesAcross: duplicatesAcross, isoDay: isoDay, ageFrom: ageFrom,
    accountFor: accountFor, linkAccount: linkAccount,
    guardians: guardians, dependentsOf: dependentsOf, guardianRowsFor: guardianRowsFor, portalAllows: portalAllows,
    addGuardian: addGuardian, revokeGuardian: revokeGuardian,
    appointmentsFor: appointmentsFor, invoicesFor: invoicesFor, stats: stats
  };

  var appointmentSeed = (HIS.appointments || []).slice();
  function allAppointments() {
    var extra = read('mh_appts_extra', []), used = {}, max = 0, changed = false;
    appointmentSeed.concat(extra).forEach(function (a) { var n = Number(String(a.id || '').replace(/\D/g, '')); if (n > max) max = n; });
    appointmentSeed.forEach(function (a) { used[a.id] = true; });
    extra.forEach(function (a) { if (!a.id || used[a.id]) { a.id = 'APT-' + String(++max).padStart(4, '0'); changed = true; } used[a.id] = true; });
    if (changed) write('mh_appts_extra', extra);
    var edits = read('mh_appt_state', {});
    return appointmentSeed.concat(extra).map(function (a) { return Object.assign({}, a, edits[a.id] || {}); });
  }
  function bookAppointment(input) {
    var list = allAppointments(), p = Object.assign({}, input);
    var norm = function (s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); };
    var candidates = all().filter(function (r) { return norm(r.name) === norm(p.patient) || norm([r.first, r.last].join(' ')) === norm(p.patient); });
    if (candidates.length === 1) p.pt = candidates[0].id;
    if (list.some(function (a) { return a.status !== 'Cancelled' && norm(a.patient) === norm(p.patient) && a.doctor === p.doctor && (a.when === p.when || (a.date === p.date && a.time === p.time)); })) return { ok: false, error: 'This patient already has an appointment with that doctor at this time.' };
    var max = list.reduce(function (m, a) { return Math.max(m, Number(String(a.id).replace(/\D/g, '')) || 0); }, 0);
    p.id = 'APT-' + String(max + 1).padStart(4, '0');
    var extra = read('mh_appts_extra', []); extra.push(p);
    if (!write('mh_appts_extra', extra)) return { ok: false, error: 'The appointment could not be saved. Please retry.' };
    return { ok: true, appointment: p };
  }
  HIS.appointmentStore = { all: allAppointments, create: bookAppointment };

  // Only these three established fictional visits are imported. Each owning module persists
  // its own part; the coordinator commits the complete graph together, even on returning browsers.
  var SAMPLE_VISITS = [
    {date:'2026-08-12',displayDate:'Aug 12, 2026',title:'Cardiology follow-up',provider:'Dr. Laurice Laureta',dept:'Cardiology',amount:1500},
    {date:'2026-05-19',displayDate:'May 19, 2026',title:'Diabetes review',provider:'Dr. Elsie Chen',dept:'General Medicine',amount:1600},
    {date:'2025-11-06',displayDate:'Nov 6, 2025',title:'Annual health review',provider:'Dr. Yumie Pasiol',dept:'General Medicine',amount:1200}
  ];
  function sampleVisit(key) {
    var v = SAMPLE_VISITS.filter(function (r) { return key === 'isabel-history-v1:'+r.date; })[0];
    var patients = all().filter(function (p) { return (p.legacyClinicalId || p.id) === 'PT-99213' && p.name === 'Isabel Geliz V. Ramos' && !p.ownerEntered; });
    if (!v || patients.length !== 1) return null;
    return Object.assign({},v,{key:key,patientId:patients[0].id,patientName:patients[0].name,
      at:v.date+'T09:00:00+08:00',closedAt:v.date+'T10:00:00+08:00'});
  }
  function importAppointment(key, preferredId, links) {
    var v = sampleVisit(key), rows = allAppointments();
    var found = rows.filter(function (a) { return a.sampleKey === key; });
    if (found.length > 1) throw new Error('Duplicate sample appointment references.');
    if (found.length) {
      if (found[0].pt !== v.patientId) throw new Error('Sample appointment belongs to another patient.');
      if ((found[0].encounterId && found[0].encounterId !== links.encounterId) ||
          (found[0].invoiceId && found[0].invoiceId !== links.invoiceId)) throw new Error('Sample appointment links conflict with the saved record.');
      found[0].encounterId = found[0].encounterId || links.encounterId;
      found[0].invoiceId = found[0].invoiceId || links.invoiceId;
      var existingExtra = read('mh_appts_extra',[]);
      var existingIndex = existingExtra.findIndex(function (a) { return a.id === found[0].id; });
      if (existingIndex >= 0) existingExtra[existingIndex] = found[0];
      if (!write('mh_appts_extra',existingExtra)) throw new Error('Sample appointment links could not be saved.');
      return found[0];
    }
    var max = rows.reduce(function (n,a) { return Math.max(n,Number(String(a.id).replace(/\D/g,''))||0); },0);
    var id = preferredId || 'APT-'+String(max+1).padStart(4,'0');
    if (rows.some(function (a) { return a.id === id; })) throw new Error('Sample appointment ID belongs to another record.');
    var a = {id:id,pt:v.patientId,patient:v.patientName,when:v.displayDate+' \u2022 09:00 AM',
      date:v.date,time:'09:00',kind:'Follow-up',doctor:v.provider,status:'Completed',sampleKey:key,
      encounterId:links.encounterId,invoiceId:links.invoiceId};
    var extra = read('mh_appts_extra',[]); extra.push(a); write('mh_appts_extra',extra); return a;
  }
  function sampleImport() {
    if (!HIS.billing || !HIS.ledger || !HIS.encounters) return {ok:true,changed:false};
    if (!sampleVisit('isabel-history-v1:2026-08-12')) return {ok:true,changed:false};
    return HIS.store.transaction(function () {
      // Materialize legacy opening payments before adding new invoice opening amounts.
      HIS.billing.all(); HIS.ledger.all(); HIS.encounters.all();
      var changed = false;
      SAMPLE_VISITS.forEach(function (visit) {
        var key = 'isabel-history-v1:'+visit.date;
        var encs = HIS.encounters.all().filter(function (e) { return e.sampleKey === key; });
        var bills = HIS.billing.all().filter(function (b) { return b.sampleKey === key; });
        if (encs.length > 1 || bills.length > 1) throw new Error('Duplicate sample history references.');
        var enc = encs[0], bill = bills[0];
        var payment = HIS.ledger.samplePayment(key);
        var before = [allAppointments().filter(function (a) { return a.sampleKey === key; }).length,encs.length,bills.length,
          HIS.ledger.all().filter(function (t) { return t.sampleKey === key; }).length].join(',');
        var apptRow = allAppointments().filter(function (a) { return a.sampleKey === key; })[0];
        var eid = enc ? enc.id : (bill && bill.encounterId) || (payment && payment.encounterId) || (apptRow && apptRow.encounterId) || HIS.encounters.nextId();
        var invoiceId = enc && enc.invoiceId || bill && bill.id || payment && payment.invoiceId || (apptRow && apptRow.invoiceId) || HIS.billing.nextId();
        var appt = importAppointment(key,enc && enc.appointmentId,{encounterId:eid,invoiceId:invoiceId});
        bill = HIS.billing.importSample(key,eid,invoiceId);
        HIS.encounters.importSample(key,{id:eid,appointmentId:appt.id,invoiceId:bill.id});
        HIS.ledger.importSample(key,bill.id);
        if (before !== '1,1,1,1') {
          changed = true;
          if (HIS.audit) HIS.audit.append({who:'Sample history initialization',role:'System',what:'Imported fictional visit '+visit.date,
            entity:'sample-visit:'+key,before:before,after:appt.id+' / '+eid+' / '+bill.id});
        }
      });
      return {ok:true,changed:changed};
    });
  }
  function ensureSample() {
    return HIS.store.exclusive(sampleImport).catch(function (e) { return {ok:false,error:e.message}; });
  }
  HIS.sampleActivity = {visit:sampleVisit,ensure:ensureSample};

  // Re-point the legacy array at the registry so no module can see a different patient list.
  // `HIS.patients` was a plain array; nothing in the codebase pushes to it, so a getter is safe.
  try {
    Object.defineProperty(HIS, 'patients', {
      configurable: true, enumerable: true,
      get: function () { return HIS.registry.all(); }
    });
  } catch (e) { /* a page that froze HIS keeps its local array */ }

  // Every clinical queue resolves identity from the registry, including new registrations.
  var patients = all();
  function queue(list, make, inpatientOnly) {
    if (!list) return;
    list.forEach(function (p) {
      var r = patients.filter(function (x) { return x.name === p.name; })[0] || patients.filter(function (x) { return x.id === p.id; })[0];
      if (r) { p.id = r.id; p.name = r.name; }
    });
    patients.filter(function (p) { return !inpatientOnly || p.type === 'Inpatient'; }).forEach(function (p) { if (!list.some(function (r) { return r.id === p.id; })) list.push(make(p)); });
  }
  queue(HIS.consult && HIS.consult.pts, function (p) { return { id: p.id, name: p.name, ini: p.name.split(' ').map(function (s) { return s[0]; }).slice(0, 2).join(''), cc: (p.details || {}).reason || 'Consultation', rl: 'Registered patient', dept: p.dept || 'General Medicine', sex: p.sex, age: p.age, kind: p.type }; });
  queue(HIS.treatment && HIS.treatment.plans, function (p) { return { id: p.id, name: p.name, ini: p.name.slice(0, 1), sub: 'New treatment plan', dept: p.dept || 'General Medicine', type: p.type, sex: p.sex || 'Not recorded', age: p.age, f: {
    pdx: 'Not recorded', started: 'Not started', goal: 'Not recorded', duration: 'Not recorded', meds: 'None recorded', procs: 'None scheduled', monitoring: 'Not recorded', review: 'Not scheduled', allergies: p.allergies || 'None recorded', severity: 'Not recorded', bp: 'Not recorded', hr: 'Not recorded', temp: 'Not recorded', spo2: 'Not recorded', attending: p.doctor || 'Not assigned', department: p.dept || 'General Medicine', care: p.type || 'Outpatient', next: 'Review patient' } }; });
  queue(HIS.nursing && HIS.nursing.pts, function (p) { return { id: p.id, name: p.name, ini: p.name.slice(0, 1), wk: p.ward || 'Unassigned', ward: p.ward || 'Unassigned', bed: p.bed || 'Not assigned', next: 'Not scheduled' }; }, true);
  ["create","register","update","linkAccount"].forEach(function (name) {
    if (HIS.registry[name]) HIS.registry[name] = HIS.store.atomic(HIS.registry[name]);
  });

  HIS.sampleActivity.ready = ensureSample();

})();
