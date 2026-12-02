// Patient profile page builder. Layout = Figma 459:680 measurements (frame-local coordinates, see assets/css/profile.css).
// URL: profile.html?id=PT-99213. Content: HIS.profiles (data-profiles.js). Patients without a Figma profile (saved from the registration forms) get a fallback built from their record (record.details written by the forms), with "\u2014" for unknown fields.
(async function () {
  var sampleResult = HIS.sampleActivity ? await HIS.sampleActivity.ready : {ok:true};
  const D = '\u2014';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stage = document.getElementById('stage');
  const id = new URLSearchParams(location.search).get('id') || 'PT-99213';
  const all = HIS.patients.slice();
  const pat = all.find(p => p.id === id);
  const ini = n => String(n || '?').trim().split(/\s+/).filter(Boolean).map((w, i, a) => (i === 0 || i === a.length - 1) ? w[0] : '').join('').toUpperCase();

  function fallback(p) {
    const d = p.details || {};
    const v = x => (x == null || String(x).trim() === '') ? D : String(x).trim();
    const em = d.emergency || {};
    const ename = [em.first, em.last].filter(Boolean).join(' ');
    const addr = [d.street, d.barangay, d.city, d.province, d.zip].filter(x => x && String(x).trim()).join(', ');
    const ap = d.appointment || {};
    const apptTxt = [ap.type, ap.date, ap.time].filter(Boolean).join(' \u00b7 ');
    return {
      name: p.name, ini: ini(p.name), meta: p.id + ' \u00b7 ' + (p.age ? p.age + ' yrs' : D) + ' \u00b7 ' + p.type,
      tags: [[p.type, p.type === 'Inpatient' ? 'o' : 'g2'], [p.status, 'g']],
      personal: [['Full Name', p.name], ['Date of Birth', v(d.dob)], ['Sex', v(d.gender)], ['Civil Status', v(d.civil)], ['Blood Type', v(d.blood)]],
      contact: [['Phone', v(d.phone)], ['Email', v(d.email)], ['Address', v(addr)]],
      emergency: [['Name', v(ename)], ['Relationship', v(em.relationship)], ['Contact Number', v(em.phone)]],
      health: [['Existing Conditions', v(d.conditions)], ['Reason for Registration', v(d.reason)], ['Additional Notes', v(d.notes)]],
      registration: [['Registered By', D], ['Registered At', p.registered || D], ['Patient Type', p.type]],
      admission: [['Department', p.dept || D], ['Assigned Doctor', p.doctor || D], ['Ward', v(d.ward || apptTxt)], ['Bed Number', v(d.bed)], ['Admission Date', v(d.admitted)], ['Condition', v(d.condition || p.status)]]
    };
  }

  // A request can outlive the row it is about: a patient who registered themselves in an earlier
  // demonstration session is gone after sign-out unless their row was carried over, and a stale
  // link must not dead-end at "Patient not found" with a request nobody can close.
  const focusReqId = new URLSearchParams(location.search).get('req');
  const openReqs = () => (window.HIS.requests ? HIS.requests.forPatient(id).filter(r => r.status === 'open') : []);

  let P = (HIS.profiles || {})[id];
  if (!P && pat) P = fallback(pat);
  if (P && pat) {
    P = Object.assign({}, P, { name: pat.name });
    const address = pat.address || {}, emergency = pat.emergency || {};
    P.contact = [['Phone', pat.mobile || D], ['Email', pat.email || D], ['Address', [address.street, address.barangay, address.city, address.province, address.zip].filter(Boolean).join(', ') || D]];
    P.personal = [['Full Name', pat.name], ['Date of Birth', pat.dob || D], ['Sex', pat.sex || D], ['Civil Status', pat.civil || D], ['Blood Type', pat.bloodType || D]];
    P.emergency = [['Name', emergency.name || D], ['Relationship', emergency.relation || D], ['Contact Number', emergency.mobile || D]];
    const dateLabel = value => value && isFinite(Date.parse(value)) ? new Date(value).toLocaleString('en-PH', {timeZone:'Asia/Manila',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : value || D;
    P.meta = pat.id + ' \u00b7 ' + (pat.age == null ? 'Age not recorded' : pat.age + ' yrs') + ' \u00b7 ' + pat.type;
    P.registration = [['Registered By', pat.createdBy || (P.registration && P.registration[0][1]) || D], ['Registered At', pat.registered || D], ['Patient Type', pat.type]];
    if (pat.conditions) P.health = [['Existing Conditions', pat.conditions]].concat((P.health || []).slice(1));
    P.tags = [[pat.type, pat.type === 'Inpatient' ? 'o' : 'g2'], [pat.status, 'g']];
    P.admission = [['Department', pat.dept || D], ['Assigned Doctor', pat.doctor || D], ['Ward', pat.ward || D], ['Bed Number', pat.bed || D], ['Admission Date', dateLabel(pat.admittedAt)], ['Condition', pat.status || D]];
  }
  if (!P) {
    const r = focusReqId && window.HIS.requests ? HIS.requests.byId(focusReqId) : null;
    const when = r ? HIS.format.date(r.at) : '';
    stage.innerHTML =
      "<a class='pf-back' href='registration.html'>\u2190 Back to Registry</a>" +
      "<section class='pf-card' style='left:118.344px;top:150px;width:1202.4px;height:230px;padding:30px 32px'>" +
      "<div style='font:600 20px/26px var(--font-outfit,Outfit),sans-serif;color:#15405a'>This patient record is not in the registry</div>" +
      "<p style='margin:10px 0 0;max-width:760px;font:400 13.5px/20px var(--font-inter);color:#6f8890'>" +
      (r ? 'Request <b style=\'color:#15405a\'>' + esc(r.id) + '</b> was sent from the patient portal on ' + esc(when) +
        ', but the record it refers to (' + esc(id) + ') was created in an earlier demonstration session and is no longer stored in this tab. ' +
        'The request can still be closed so the queue does not keep a dead item.'
        : 'That patient ID is not in this session\u2019s registry. It may have been created in an earlier demonstration session.') +
      '</p>' +
      (r ? "<div style='margin-top:14px;padding:12px 14px;border-radius:10px;background:#f2f8fd;box-shadow:inset 0 0 0 1px #c8dcea;font:400 13px/19px var(--font-inter);color:#1c2b30;max-width:760px'>" +
        '<b style=\'color:#15405a\'>' + esc(r.field) + ':</b> ' + esc(r.text) + '</div>' : '') +
      "<div style='margin-top:18px;display:flex;gap:10px'>" +
      (r ? "<button class='pf-req-b ok' id='pf-miss-close' style='position:static'>Mark resolved</button>" +
        "<button class='pf-req-b' id='pf-miss-dismiss' style='position:static'>Dismiss request</button>" : '') +
      "<a class='pf-req-b' href='registration.html?tab=requests' style='position:static;text-decoration:none;line-height:30px'>All patient requests</a>" +
      '</div></section>';
    document.title = 'Record not in registry \u00b7 MediHeal';
    const closeIt = status => {
      const out = HIS.requests.close(r.id, status, status === 'dismissed' ? 'Record no longer in the registry for this session.' : '');
      if (out.ok) { HIS.kit.toast(r.id + ' closed.'); stage.querySelectorAll('.pf-req-b').forEach(b => { if (b.tagName === 'BUTTON') b.disabled = true; }); }
    };
    const c1 = document.getElementById('pf-miss-close');
    const c2 = document.getElementById('pf-miss-dismiss');
    if (c1) c1.onclick = () => closeIt('resolved');
    if (c2) c2.onclick = () => closeIt('dismissed');
    return;
  }
  // Philippine forms ask for Sex, and staff read birthdays as written dates (Feb 11, 1972), not ISO.
  if (P.personal) P = Object.assign({}, P, { personal: P.personal.map(r => {
    if (r[0] === 'Gender') return ['Sex', r[1]];
    if (r[0] === 'Date of Birth' && /^\d{4}-\d{2}-\d{2}$/.test(r[1])) return [r[0], HIS.fmtShort(new Date(r[1] + 'T00:00:00+08:00'))];
    return r;
  }) });
  document.title = P.name + ' \u00b7 Patient profile \u00b7 MediHeal';
  const hasTh = !!(P.treatment && P.treatment.length);
  if (hasTh) stage.classList.add('has-th');

  // rows: first row at 63.46, 35.07 high, last 34.235 (no border); pass heights to override (Figma gives taller rows for Address and Health History)
  function rows(list, hs) {
    let top = 63.46, out = '';
    list.forEach((r, i) => {
      const last = i === list.length - 1;
      const h = hs ? hs[i] : (last ? 34.235 : 35.07);
      out += "<div class='pf-row" + (last ? ' last' : '') + "' style='top:" + top.toFixed(3) + 'px;height:' + h + "px'><span class='pf-l'>" + esc(r[0]) + "</span><span class='pf-v'>" + esc(r[1]) + '</span></div>';
      top += h;
    });
    return out;
  }
  const card = (cls, l, t, w, h, ic, title, inner) =>
    "<section class='pf-card " + cls + "' style='left:" + l + 'px;top:' + t + 'px;width:' + w + 'px;height:' + h + "px'><div class='pf-ch'><i class='pf-ic'><span>" + ic + "</span></i><b class='pf-h3'>" + esc(title) + '</b></div>' + inner + '</section>';

  const TAG = { o: 'background:#fdeee0;color:#b6641b', g: 'background:#e6f6ec;color:#1a8a4a', g2: 'background:#d8ffd3;color:#084d02' };
  // [label, left, width, text padding-left, action]
  const hb = [['Edit', 705.999, 64, 20, 'edit'], ['Transfer', 779.999, 88, 14.4, 'transfer'], ['Discharge', 877.999, 96, 14.4, 'discharge'], ['\u{1FAAA} ' + id, 983.615, 110.611, 14.4, 'id'], ['\u{1F5A8} Print', 1104.664, 71.849, 14.4, 'print']];

  let h = "<a class='pf-back' href='registration.html'>\u2190 Back to Registry</a>";
  h += "<section class='pf-card pf-head' style='left:118.344px;top:123.133px;width:1202.4px;height:94.355px'>" +
    "<div class='pf-av'>" + esc(P.ini) + '</div><h1 class=\'pf-name\'>' + esc(P.name) + '</h1>' +
    "<div class='pf-tags'>" + P.tags.map(t => "<span class='pf-tag' style='" + (TAG[t[1]] || TAG.g) + "'>" + esc(t[0]) + '</span>').join('') + "<span class='pf-meta'>" + esc(P.meta) + '</span></div>' +
    hb.map(b => "<button class='pf-btn' data-act='" + b[4] + "' style='left:" + b[1] + 'px;width:' + b[2] + 'px;padding-left:' + b[3] + "px'" + '>' + esc(b[0]) + '</button>').join('') +
    '</section>';
  h += card('', 118.344, 236.277, 389.658, 257.5975, '\u{1F464}', 'Personal Information', rows(P.personal));
  h += card('', 524.7, 236.277, 389.658, 257.5975, '\u2709\uFE0F', 'Contact & Address', rows(P.contact, [35.07, 35.07, 51.77]));
  h += card('', 931.072, 236.277, 389.658, 257.5975, '\u{1F4C7}', 'Emergency Contact', rows(P.emergency));
  h += card('pf-w', 118.344, 510.574, 592.85, 240.0625, '\u{1F90D}', 'Health History & Reason', rows(P.health, [52.605, 52.605, 51.77]));
  h += card('pf-w', 118.344, 767.336, 592.85, 187.4575, '\u{1F6E1}\uFE0F', 'Registration Record', rows(P.registration));
  h += card('pf-w', 727.893, 510.574, 592.85, 444.22, '\u{1F6CF}\uFE0F', 'Admission Details', rows(P.admission));
  if (hasTh) {
    // Pharmacy and Discharge summary live on the Treatment Plan page in Figma (2047:25913 / 2047:25314): these buttons navigate there (session 19). data-act names end in -go so profile-modal.js (Edit/Transfer/Discharge) ignores them.
    const tb = [['Pharmacy', 760, 90, 'pharmacy-go'], ['Discharge summary', 860, 150, 'summary-go'], ['View treatment plan', 1030, 150, 'plan']];
    const btns = tb.map(b => "<button class='pf-btn' data-act='" + b[3] + "' style='top:14px;left:" + b[1] + 'px;width:' + b[2] + "px'>" + b[0] + '</button>').join('');
    h += card('pf-th', 118.345, 971.586, 1202.4, 300, '\u{1F4CB}', 'Treatment History', rows(P.treatment) + btns);
  }
  stage.innerHTML = HIS.info.patientProfile(h);
  const historyHtml = HIS.patientHistory.render(id);
  if (historyHtml) stage.querySelector('.info-profile-group').insertAdjacentHTML('afterend', historyHtml);

  // ---- correction requests from the patient portal --------------------------------------------
  // A card at the top of the page, and the page moves down to make room. The first version was a
  // thin strip on the same line as "Back to Registry": it read as a tooltip, and nobody could tell
  // what it was asking them to do.
  (function requestBanner() {
    if (!window.HIS.requests) return;
    const open = openReqs();
    const shown = focusReqId ? open.filter(r => r.id === focusReqId) : open;
    if (!shown.length) return;
    const r = shown[0];
    const when = HIS.format.date(r.at);
    stage.classList.add('has-req');
    const el = document.createElement('section');
    el.className = 'pf-req';
    el.innerHTML =
      "<span class='pf-req-ic' aria-hidden='true'>" + (window.svg ? svg('bell', 18) : '!') + "</span>" +
      "<div class='pf-req-tx'>" +
      "<b>Correction request " + esc(r.id) + " \u00b7 " + esc(r.field) + "</b>" +
      "<span>\u201c" + esc(r.text) + "\u201d \u00b7 sent " + esc(when) + " from the patient portal" +
      (shown.length > 1 ? ' \u00b7 ' + shown.length + ' open requests' : '') + "</span>" +
      "<em>Correct the record with Edit, then mark the request resolved.</em>" +
      "</div>" +
      "<div class='pf-req-act'>" +
      "<button class='pf-req-b ok' data-req='resolve'>Mark resolved</button>" +
      "<button class='pf-req-b' data-req='dismiss'>Dismiss</button>" +
      "</div>";
    const profileHead = stage.querySelector('.info-patient-profile > .pf-head');
    if (profileHead) profileHead.before(el); else stage.appendChild(el);
    el.addEventListener('click', ev => {
      const b = ev.target.closest('[data-req]');
      if (!b) return;
      const dismiss = b.dataset.req === 'dismiss';
      HIS.kit.modal({
        title: dismiss ? 'Dismiss ' + r.id + '?' : 'Mark ' + r.id + ' resolved?',
        sub: dismiss ? 'Say why no change is needed \u2014 the patient reads this note in the portal.'
          : 'Only after the record has been corrected. Editing the patient writes its own audit entry.',
        body: "<p style='margin:12px 0 0;font-size:13px;color:#6f8890'>" + esc(r.text) + '</p>' +
          "<label style='display:block;margin-top:14px;font:600 12px Inter,sans-serif;color:#6f8890'>" +
          (dismiss ? 'Reason' : 'What was changed (optional)') + '</label>' +
          "<input name='note' placeholder='" + (dismiss ? 'e.g. number on file confirmed with the patient' : 'e.g. mobile number updated on the record') + "'>",
        saveLabel: dismiss ? 'Dismiss request' : 'Mark resolved',
        onSave: vals => {
          const out = HIS.requests.close(r.id, dismiss ? 'dismissed' : 'resolved', vals.note);
          if (!out.ok) return false;
          HIS.kit.toast(r.id + (dismiss ? ' dismissed.' : ' marked resolved.'));
          el.remove();
          stage.classList.remove('has-req');
        }
      });
    });
  })();

  // Prototype links read in session 6: back link 459:697 -> Registration 23:2285; View treatment plan 2047:24708 -> Treatment Plan 2047:17739; Pharmacy 2047:26511 -> 2047:25913; Discharge summary 2047:25312 -> 2047:25314 (both drawn on the Treatment Plan page).
  // Edit 2027:2439 -> 2027:2458, Transfer 2027:2441 -> 2027:2643, Discharge 2027:2443 -> 2027:2828 are built in profile-modal.js.
  // Print opens the Figma "Print profile" state (4011:3773) in profile-modal.js, which saves a PDF; it no longer calls window.print().
  // Addition (not in Figma): the patient-ID chip used to be a button with no handler. It now copies the ID
  // and confirms with the shared toast, so the control is not dead. The chip looks exactly as in Figma.
  stage.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'print') { /* handled by profile-modal.js (Print profile modal + PDF, Figma 4011:3773) */ }
    else if (a === 'id') {
      const done = () => HIS.kit.toast('Patient ID ' + id + ' copied');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(id).then(done, () => HIS.kit.toast('Patient ID ' + id));
      else HIS.kit.toast('Patient ID ' + id);
    }
    else if (a === 'plan' || a === 'pharmacy-go' || a === 'summary-go') {
      location.href = 'treatment.html?id=' + encodeURIComponent(id) + (a === 'pharmacy-go' ? '&modal=pharmacy' : a === 'summary-go' ? '&modal=summary' : '');
    }
  });
  HIS.sampleActivityUi.mount(stage,sampleResult);
})();
