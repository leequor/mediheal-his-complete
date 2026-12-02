// Inpatient registration form (Figma 420:1147). Builds the six sections, the summary card and the validation.
// Dropdown option lists are NOT in Figma (it only shows "Please select"); the lists below are my choices, see GITHUBPROGRESS.md.
(function () {
  const $ = id => document.getElementById(id);
  const CH = "<svg viewBox='0 0 24 24' fill='none' stroke='#8aa4b6' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='m6 9 6 6 6-6'/></svg>"; // est: chevron colour
  const IC = {
    user: "<path d='M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/>",
    heart: "<path d='M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'/>",
    bed: "<path d='M2 4v16'/><path d='M2 8h18a2 2 0 0 1 2 2v10'/><path d='M2 17h20'/><path d='M6 8v9'/>",
    activity: "<path d='M22 12h-4l-3 9L9 3l-3 9H2'/>",
    phone: "<path d='M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z'/>",
    shield: "<path d='M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z'/>",
    walk: "<circle cx='12' cy='5' r='2'/><path d='M12 7v8M9 22l3-7 3 7M8 11h8'/>",
    cal: "<rect x='3' y='4' width='18' height='18' rx='2'/><path d='M16 2v4M8 2v4M3 10h18'/>",
    back: "<path d='m12 19-7-7 7-7'/><path d='M19 12H5'/>",
    check: "<path d='M20 6 9 17l-5-5'/>"
  };
  const ico = (n, s, c, w) => "<svg width='" + s + "' height='" + s + "' viewBox='0 0 24 24' fill='none' stroke='" + c + "' stroke-width='" + (w || 2) + "' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" + IC[n] + '</svg>';

  const GENDER = ['Female', 'Male'];
  const CIVIL = ['Single', 'Married', 'Widowed', 'Separated', 'Divorced'];
  const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  // The wards the hospital actually runs, so a registration cannot name a ward that does not exist.
  // Falls back to the Figma list if the admissions module is not on the page.
  const WARDS = (window.HIS.admissions && HIS.admissions.wards().length)
    ? HIS.admissions.wards().map(w => w.ward)
    : ['General Ward', 'Semi-Private', 'Private Room', 'ICU', 'Pediatric Ward', 'Maternity Ward'];
  const COND = ['Stable', 'Fair', 'Serious', 'Critical'];

  // r = required: red asterisk (#e05252) after the label. Every label is Inter SemiBold 13 #0e2a3f (get_styled_text_segments on Figma 420:1624).
  const SECS = [
    { top: 327.2, h: 565.8, icon: 'user', title: 'Personal Information', sub: 'Basic identity and contact details of the patient', sw: 276.8, rows: [
      { c: 4, h: 93.6, f: [{ k: 'last', l: 'Last Name', r: 1, ph: 'e.g. Dela Cruz' }, { k: 'first', l: 'First Name', r: 1, ph: 'e.g. Juan' }, { k: 'middle', l: 'Middle Name', ph: 'e.g. Santos', hint: 'Optional' }, { k: 'suffix', l: 'Suffix', ph: 'Jr., Sr., III', hint: 'Optional' }] },
      { c: 3, h: 67.6, f: [{ k: 'gender', l: 'Sex', r: 1, sel: GENDER }, { k: 'dob', l: 'Date of Birth', r: 1, date: 1, ph: 'dd/mm/yyyy' }, { k: 'civil', l: 'Civil Status', sel: CIVIL }] },
      { c: 3, h: 67.6, f: [{ k: 'blood', l: 'Blood Type', sel: BLOOD }, { k: 'phone', l: 'Phone Number', r: 1, ph: 'e.g. 0917 123 4567' }, { k: 'email', l: 'Email Address', ph: 'example@example.com' }] },
      { c: 2, h: 67.6, f: [{ k: 'street', l: 'House No. / Street', ph: 'e.g. 12 Mabini Street' }, { k: 'brgy', l: 'Barangay', ph: 'e.g. Barangay San Roque' }] },
      { c: 3, h: 67.6, f: [{ k: 'city', l: 'City / Municipality', ph: 'e.g. Quezon City' }, { k: 'prov', l: 'Province', ph: 'Start typing, e.g. Cebu', list: HIS.provinces }, { k: 'zip', l: 'ZIP Code', ph: 'e.g. 1103', zip: 1 }] }
    ] },
    { top: 913, h: 525, icon: 'heart', title: 'Health History & Reason', sub: 'Medical background and the reason for this registration', sw: 327.8, rows: [
      { c: 2, h: 191.6, f: [{ k: 'cond', l: 'Existing Conditions / Allergies', ta: 1, ph: 'e.g. Hypertension, diabetic, penicillin allergy...', hint: 'Past illnesses, chronic conditions, known allergies' }, { k: 'reason', l: 'Reason for Registration', r: 1, ta: 1, ph: 'Describe the main complaint or purpose of visit' }] },
      { c: 1, h: 191.6, f: [{ k: 'notes', l: 'Additional Notes', ta: 1, ph: 'Any other information the doctor or nurse should know', hint: 'Optional remarks for the care team' }] }
    ] },
    { top: 1458, h: 329, icon: 'bed', title: 'Admission Details', sub: 'Ward assignment and attending doctor for this inpatient stay', sw: 357.7, rows: [
      { c: 3, h: 93.6, f: [{ k: 'dept', l: 'Department', r: 1, sel: HIS.deptNames }, { k: 'doctor', l: 'Assigned Doctor', r: 1, sel: HIS.doctors, hint: 'Select a department first to narrow options' }, { k: 'pcond', l: 'Patient Condition', r: 1, sel: COND }] },
      { c: 3, h: 93.6, f: [{ k: 'ward', l: 'Ward', r: 1, sel: WARDS }, { k: 'bed', l: 'Bed Number', r: 1, sel: [], hint: 'Choose a ward first — only free beds are listed' }, { k: 'adate', l: 'Admission Date', r: 1, ph: 'dd/mm/yyyy' }] }
    ] },
    { top: 1807, h: 328, icon: 'activity', title: 'Admission Vitals', sub: 'Vital signs recorded when the patient is admitted', sw: 355.6, rows: [
      { c: 3, h: 93.6, f: [{ k: 'bp', l: 'Blood Pressure', ph: 'e.g. 120/80', hint: 'mmHg' }, { k: 'temp', l: 'Temperature', ph: 'e.g. 36.8', hint: '\u00b0C' }, { k: 'wt', l: 'Weight', ph: 'e.g. 64', hint: 'kg' }] },
      { c: 3, h: 93.6, f: [{ k: 'ht', l: 'Height', ph: 'e.g. 168', hint: 'cm' }] }
    ] },
    { top: 2155, h: 277, icon: 'phone', title: 'Emergency Contact', sub: 'Person to notify in case of an emergency', sw: 241, rows: [
      { c: 3, h: 67.6, f: [{ k: 'efirst', l: 'First Name', ph: 'Enter first name' }, { k: 'elast', l: 'Last Name', ph: 'Enter last name' }, { k: 'erel', l: 'Relationship', ph: 'e.g. Spouse, Parent' }] },
      { c: 3, h: 67.6, f: [{ k: 'ephone', l: 'Contact Number', ph: 'e.g. 0917 123 4567' }] }
    ] },
    { top: 2452, h: 277, icon: 'shield', title: 'PhilHealth & Insurance', sub: 'Coverage details used when billing this patient', sw: 241, rows: [
      { c: 3, h: 67.6, f: [{ k: 'phid', l: 'PhilHealth ID Number', ph: 'XX-XXXXXXXXX-X' }, { k: 'mtype', l: 'Member Type', ph: 'Member, Dependent, Senior, PWD' }, { k: 'hmo', l: 'HMO / Insurance Provider', ph: 'e.g. Maxicare (optional)' }] },
      { c: 3, h: 67.6, f: [{ k: 'policy', l: 'Policy / Card Number', ph: 'Enter policy or card number (optional)' }, { k: 'scid', l: 'Senior Citizen / PWD ID', ph: 'OSCA or PWD ID no. (optional)' }] }
    ] }
  ];

  const fld = f => {
    let h = "<div class='rf-f'><span class='rf-l'>" + f.l + (f.r ? '<i>*</i>' : '') + '</span>';
    if (f.sel) h += "<div class='rf-ctl rf-sel' id='f-" + f.k + "' data-k='" + f.k + "'></div>";
    else if (f.ta) h += "<textarea class='rf-ctl' id='f-" + f.k + "' maxlength='500' aria-label='" + f.l + "' placeholder=\"" + f.ph + "\"></textarea><div class='rf-cc' id='cc-" + f.k + "'>0/500</div>";
    else h += "<input class='rf-ctl" + (f.date ? ' has-cal' : '') + "' id='f-" + f.k + "' aria-label='" + f.l + "' placeholder='" + f.ph + "' autocomplete='off'" + (f.list ? " list='dl-" + f.k + "'" : '') + (f.zip ? " inputmode='numeric' maxlength='4'" : '') + '>' + (f.date ? "<span class='rf-cal'>" + ico('cal', 18, '#4d6a80', 1.6) + '</span>' : '') +
      (f.list ? "<datalist id='dl-" + f.k + "'>" + f.list.map(o => "<option value='" + o + "'>").join('') + '</datalist>' : '');
    if (f.hint) h += "<div class='rf-hint" + (f.ta ? ' t' : '') + "'>" + f.hint + '</div>';
    return h + '</div>';
  };
  $('secs').innerHTML = SECS.map(s =>
    "<section class='rf-sec' style='top:" + s.top + 'px;height:' + s.h + "px'><div class='rf-h'><div class='rf-hi'>" + ico('' + s.icon, 18, '#fff') + "</div><div><h2 class='rf-ht'>" + s.title + "</h2><p class='rf-hs' style='width:" + s.sw + 'px' + (s.subColor ? ';color:' + s.subColor : '') + "'>" + s.sub + '</p></div></div>' +
    s.rows.map(r => "<div class='rf-row c" + r.c + "' style='height:" + r.h + "px'>" + r.f.map(fld).join('') + '</div>').join('') + '</section>').join('');

  // selects
  const sels = {};
  const FIELDS = SECS.flatMap(s => s.rows.flatMap(r => r.f));
  function bindSel(el, f, options) {
    el.innerHTML = "<button type='button' class='rf-sb' aria-haspopup='listbox' aria-expanded='false' aria-label='" + f.l + "'><span class='v'>Please select</span>" + CH + "</button><div class='rf-p' role='listbox'>" +
      options.map((o, i) => "<button type='button' role='option' data-i='" + i + "'>" + o + '</button>').join('') + '</div>';
    const b = el.querySelector('.rf-sb');
    const o = { value: '', el };
    const setOpen = on => { el.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    b.onclick = e => { e.stopPropagation(); document.querySelectorAll('.rf-sel.open').forEach(d => d !== el && d.classList.remove('open')); setOpen(!el.classList.contains('open')); };
    el.querySelector('.rf-p').onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      o.value = options[+t.dataset.i]; el.querySelector('.v').textContent = o.value; el.classList.remove('err'); setOpen(false); sum();
    };
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(false); b.focus(); } });
    sels[f.k] = o;
    return o;
  }
  document.querySelectorAll('.rf-sel').forEach(el => {
    const f = FIELDS.find(x => x.k === el.dataset.k);
    bindSel(el, f, f.sel);
  });
  // Ward -> bed. The bed list is rebuilt from the chosen ward and offers only beds that are free, so
  // a registration cannot reserve a bed that is occupied or out of service.
  function freeBeds(ward) {
    const ad = window.HIS.admissions;
    if (!ad || !ward) return [];
    return ad.bedBoard(ward).filter(b => b.status === 'available').map(b => b.label + ' (' + b.type + ')');
  }
  if (sels.ward && sels.bed) {
    const bedField = FIELDS.find(x => x.k === 'bed');
    document.getElementById('f-ward').querySelector('.rf-p').addEventListener('click', () => {
      const list = freeBeds(sels.ward.value);
      bindSel(document.getElementById('f-bed'), bedField, list.length ? list : ['No free bed in this ward']);
    });
  }
  document.addEventListener('click', () => document.querySelectorAll('.rf-sel.open').forEach(d => d.classList.remove('open')));

  const val = k => sels[k] ? sels[k].value : $('f-' + k).value.trim();
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('');
  const patientName = () => {
    // Filipino display order: First, middle initial, Last, Suffix (Juan S. Dela Cruz Jr.).
    const mi = val('middle').replace(/\./g, '').slice(0, 1).toUpperCase();
    return [val('first'), mi ? mi + '.' : '', val('last'), val('suffix')].filter(Boolean).join(' ');
  };
  function sum() {
    const n = patientName();
    $('s-av').textContent = n ? ((val('first')[0] || '') + (val('last')[0] || '')).toUpperCase() || initials(n) : '?';
    $('s-name').textContent = n || 'New patient';
    $('s-meta').textContent = 'Inpatient \u00b7 Sex ' + (val('gender') || '\u2014');
    const set = (id, v) => { const e = $(id); e.textContent = v || '\u2014'; e.classList.toggle('v', !!v); };
    set('s-dept', val('dept')); set('s-doc', val('doctor'));
    set('s-bed', val('ward') && val('bed') ? val('ward') + ' / ' + val('bed') : val('ward') || val('bed'));
    set('s-adm', val('adate'));
  }
  document.querySelectorAll('input.rf-ctl,textarea.rf-ctl').forEach(el => el.addEventListener('input', () => {
    el.classList.remove('err');
    const cc = $('cc-' + el.id.slice(2)); if (cc) cc.textContent = el.value.length + '/500';
    sum();
  }));

  const parseDMY = s => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
  };
  const today = HIS.today instanceof Date ? HIS.today : new Date(2026, 7, 31);
  $('chip').textContent = 'Today \u00b7 ' + HIS.fmtShort(today);

  // Validation used to be signalled by a red border and nothing else: a colour-only error, which a
  // screen reader never announces and a colour-blind user cannot see. Every attempt now marks the
  // field with aria-invalid and states the problem in text through the app's own toast (also a
  // role=status live region), then focuses and scrolls to the first bad field as before.
  $('confirm').onclick = () => {
    let first = null, firstLabel = '';
    document.querySelectorAll('.rf-ctl').forEach(el => { el.classList.remove('err'); el.removeAttribute('aria-invalid'); });
    const bad = el => {
      if (!el) return;
      el.classList.add('err');
      el.setAttribute('aria-invalid', 'true');
      if (!first) {
        first = el;
        firstLabel = el.getAttribute('aria-label') || el.id.replace(/^f-/, '').replace(/-/g, ' ');
      }
    };
    SECS.forEach(s => s.rows.forEach(r => r.f.forEach(f => {
      if (!f.r) return;
      const el = $('f-' + f.k);
      if (!val(f.k)) bad(el);
      else if ((f.k === 'dob' && (!parseDMY(val('dob')) || parseDMY(val('dob')) > today)) || (f.k === 'adate' && !parseDMY(val('adate')))) bad(el);
    })));
    if (val('email') && !/^\S+@\S+\.\S+$/.test(val('email'))) bad($('f-email'));
    if (val('zip') && !/^\d{4}$/.test(val('zip'))) bad($('f-zip')); // Philippine ZIP codes are four digits
    if (first) {
      const target = first.querySelector ? (first.querySelector('button') || first) : first;
      target.focus(); first.scrollIntoView({ block: 'center' });
      if (window.HIS && HIS.kit && HIS.kit.toast) {
        HIS.kit.toast('Check "' + firstLabel + '" — it is highlighted in red. Required fields and dates must be filled (dates as dd/mm/yyyy).');
      }
      return;
    }
    const dob = parseDMY(val('dob'));
    let age = today.getFullYear() - dob.getFullYear();
    if (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate())) age--;
    let extra = HIS.store.get('mh_regs_extra', []);
    // New charts start at PT-100000: the registry's own ids stop at PT-99213, but the clinical pages also hold
    // PT-99214/PT-99215/PT-99220 records that are not in HIS.patients, so "regmax + 1" reuses a live MRN.
    const maxId = Math.max.apply(null, [99999].concat(HIS.patients.map(p => +p.id.slice(3)), extra.map(p => +p.id.slice(3))));
    const crit = val('pcond') === 'Critical';
    const rec = {
      name: patientName(), first: val('first'), middle: val('middle'), last: val('last'), suffix: val('suffix'), id: 'PT-' + (maxId + 1), age, type: 'Inpatient', dept: val('dept'), doctor: val('doctor'),
      registered: HIS.fmtShort(today) + ' \u00b7 ' + HIS.format.time(new Date()),
      status: crit ? 'Critical' : 'Admitted', attention: crit,
      details: { gender: val('gender'), dob: val('dob'), civil: val('civil'), blood: val('blood'), phone: val('phone'), email: val('email'), street: val('street'), barangay: val('brgy'), city: val('city'), province: val('prov'), zip: val('zip'), seniorPwdId: val('scid'),
        conditions: val('cond'), reason: val('reason'), notes: val('notes'), condition: val('pcond'), ward: val('ward'), bed: val('bed'), admitted: val('adate'),
        vitals: { bp: val('bp'), temp: val('temp'), weight: val('wt'), height: val('ht') },
        emergency: { first: val('efirst'), last: val('elast'), relationship: val('erel'), phone: val('ephone') },
        insurance: { philhealth: val('phid'), memberType: val('mtype'), hmo: val('hmo'), policy: val('policy') } }
    };
    // A second chart for the same person is the classic registration defect: two MRNs, two bills and a
    // history split in half. The patient portal already asks before creating one (portal.js); this form
    // saved straight to storage. Registration is asked, never blocked — a namesake born on the same day
    // is rare but real, and stranding a patient is worse than a flagged duplicate.
    const save = (attention) => {
      rec.attention = attention;
      const saved = HIS.store.transaction(() => {
        const bedLabel = val('bed').replace(/\s*\(.*\)$/, '');
        const bed = HIS.admissions.bedBoard(val('ward')).find(b => b.label === bedLabel && b.status === 'available');
        if (!bed) return { ok: false, error: 'That bed is no longer available. Choose another bed before registering.' };
        const registered = HIS.registry.register(rec);
        if (!registered.ok) return registered;
        const day = parseDMY(val('adate'));
        const admission = HIS.admissions.admit({ patientId: registered.patient.id, bedId: bed.id, diagnosis: val('reason'), attending: val('doctor'),
          admittedAt: day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0') + 'T00:00:00+08:00',
          payer: { type: val('hmo') ? 'hmo' : val('phid') ? 'philhealth' : 'self', reference: val('policy') || val('phid') } });
        if (!admission.ok) return admission;
        if (crit) return HIS.registry.update(registered.patient.id, { status: 'Critical', attention: true });
        return admission;
      });
      if (!saved.ok) { HIS.kit.toast(saved.error); return false; }
      location.href = 'registration.html'; // Figma 420:1427 -> 23:2285
      return true;
    };
    const dup = HIS.registry.duplicatesAcross({ last: val('last'), dob: val('dob'), name: rec.name, mobile: val('phone') });
    if (dup.probable.length) { askDuplicate(dup.probable[0], () => save(true)); return; }
    save(rec.attention || dup.possible.length > 0);
  };

  const askDuplicate = (existing, proceed) => {
    HIS.kit.modal({
      title: 'That patient is already registered',
      sub: HIS.kit.esc(existing.name) + ' \u00b7 ' + HIS.kit.esc(existing.id) + ' has the same last name and date of birth.',
      body: '<p class="dup-note">Registering again creates a second chart, a second MRN and a second bill for the same person. Open the existing record instead, unless this is a different patient who happens to share the name and birth date.</p>',
      saveLabel: 'Register anyway',
      onSave: () => proceed()
    });
  };

  $('back').innerHTML = ico('back', 15, '#4d6a80', 1.8) + 'Back to Registry';
  $('chipi').innerHTML = ico('cal', 14, '#4d6a80', 1.8);
  $('ti1').innerHTML = ico('bed', 18, '#fff'); $('ti2').innerHTML = ico('walk', 18, '#fff');
  $('ck').innerHTML = ico('check', 10, '#fff', 3);
  sum();
})();
