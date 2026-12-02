// Patient portal (M5). Signed-in experience over the SHARED hospital records.
//
// WHAT CHANGED FROM THE M3 PORTAL
// M3 kept a private account store (`mh_portal_accounts`) with no link to any patient row, so the
// portal could not show a single real record: the signed-in state was a name and an email. M5
// deletes that store. Sign-in now goes through HIS.auth — the same account table the staff console
// uses — and every view resolves through `account.patientId` (or an authorised guardian link) into
// HIS.registry. There is one patient identity in the application, not two.
//
// DEMONSTRATION ONLY. Client-side session, synthetic records, no server. docs/AUTH.md.
(function () {
  var S = HIS.store, A = HIS.audit, sampleReady = false, sampleError = null;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return HIS.kit.esc(s); };
  var peso = function (n) { return HIS.ledger ? HIS.ledger.peso(n) : '\u20b1' + n; };

  var PUBLIC = ['landing', 'signup', 'signin', 'forgot'];
  var PRIVATE = ['home', 'appts', 'medical', 'billing', 'docs', 'me'];
  var VIEWS = PUBLIC.concat(PRIVATE);
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var SUBJECT = 'pt_subject';   // which linked patient the session is viewing (guardian switching)

  var strong = function (v) { return v.length >= 12 && /[A-Za-z]/.test(v) && /\d/.test(v); };

  // ---- session --------------------------------------------------------------------------------
  // The portal shares HIS.auth. A staff account cannot open the portal: this screen shows one
  // patient's clinical record, so a nurse or cashier signing in here would be a data leak.
  function sessionAccount() {
    var a = HIS.auth.account();
    if (!a) return null;
    if (a.role !== 'patient') return null;
    return a;
  }

  // Everyone this account may view: itself plus every ACTIVE guardian link.
  function subjects() {
    var a = sessionAccount();
    if (!a) return [];
    var out = [];
    var own = a.patientId ? HIS.registry.byId(a.patientId) : null;
    if (own) out.push({ patient: own, via: 'self', link: null });
    HIS.registry.dependentsOf(a.id).forEach(function (p) {
      if (own && p.id === own.id) return;
      var link = HIS.registry.guardianRowsFor(p.id).filter(function (g) {
        return g.accountId === a.id && g.status === 'active';
      })[0];
      out.push({ patient: p, via: 'guardian', link: link });
    });
    return out;
  }

  function subjectId() {
    try { return sessionStorage.getItem(SUBJECT) || null; } catch (e) { return null; }
  }
  function setSubject(id) {
    try { sessionStorage.setItem(SUBJECT, id); } catch (e) { /* private mode */ }
  }

  function current() {
    var list = subjects();
    if (!list.length) return null;
    var id = subjectId();
    return list.filter(function (s) { return s.patient.id === id; })[0] || list[0];
  }

  // ---- formatting -----------------------------------------------------------------------------
  function initials(name) {
    var w = String(name || '').replace(/^(Dr\.|Atty\.)\s*/, '').split(/\s+/).filter(Boolean);
    if (!w.length) return '--';
    // first + last, so 'Isabel Geliz V. Ramos' is IR rather than IG.
    return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }
  // '1 invoice(s)' reads like an unfilled placeholder.
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function money(n) { return peso(n); }
  function amount(n) { return Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function manilaDate(iso, withTime) { return withTime ? HIS.format.dateTime(iso) : HIS.format.date(iso); }
  function badge(text, kind) { return "<span class='pt-badge " + (kind || 'off') + "'>" + esc(text) + '</span>'; }
  function statusBadge(status) {
    var map = {
      Confirmed: 'ok', Completed: 'info', Cancelled: 'err', Pending: 'warn',
      Paid: 'ok', Partial: 'warn',
      Admitted: 'info', Waiting: 'warn', 'In Consultation': 'warn', Discharged: 'off',
      Verified: 'ok', 'Not checked': 'off', Approved: 'ok', 'Not requested': 'off', None: 'off'
    };
    return badge(status, map[status] || 'off');
  }
  function empty(title, sub) {
    return "<div class='pt-empty'><b>" + esc(title) + '</b>' + esc(sub || '') + '</div>';
  }
  function block(title, body, action) {
    return "<section class='pt-block'><div class='pt-block-h'><h2>" + esc(title) + '</h2>' +
      (action || '') + "</div><div class='pt-block-b'>" + body + '</div></section>';
  }
  function allows(ctx, scope) { return HIS.registry.portalAllows(ctx.patient.id,scope); }
  function restriction() { return empty('Not authorized for this information', 'Choose an available section or contact Registration about your access.'); }
  function disclosure(title, body) {
    return "<details data-secondary><summary>"+esc(title)+"</summary><div class='pt-disclosure-body'>"+body+'</div></details>';
  }
  function group(id, title, body, action) {
    return "<section class='pt-record-group'><h2 id='"+id+"'>"+esc(title)+'</h2>'+(action || '')+"<div class='pt-group-grid'>"+body+'</div></section>';
  }
  function index(groups) {
    return "<nav class='info-section-index' aria-label='Sections on this page'>"+groups.map(function (g) {
      return "<button type='button' data-info-section='"+g[0]+"'>"+esc(g[1])+'</button>';
    }).join('')+'</nav>';
  }
  function secondaryBlock(node, title) {
    var body = node.querySelector('.pt-block-b');
    if (body) body.innerHTML = disclosure(title,body.innerHTML);
  }
  function subheadings(root) {
    root.querySelectorAll('h2').forEach(function (h) { var sub=document.createElement('h3'); sub.innerHTML=h.innerHTML; h.replaceWith(sub); });
  }
  function people(ctx) {
    return block('People you can view',ctx.all.map(function (s) {
      return "<div class='pt-dep'><div><b>"+esc(s.patient.name)+'</b><small>'+esc(s.patient.id)+'</small></div>'+
        (s.patient.id===ctx.patient.id ? badge('Viewing','info') : "<button class='pt-btn sm' data-subject='"+esc(s.patient.id)+"'>View record</button>")+'</div>';
    }).join(''));
  }
  function manilaHour() { return Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Manila', hour: '2-digit', hour12: false })); }
  function greeting() {
    var h = manilaHour();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  }


  // ---- shared data reads ----------------------------------------------------------------------
  function consultFor(id) { return ((HIS.consult && HIS.consult.pts) || []).filter(function (p) { return p.id === id; })[0] || null; }
  function planFor(id) { return ((HIS.treatment && HIS.treatment.plans) || []).filter(function (p) { return p.id === id; })[0] || null; }
  function nursingFor(id) { return ((HIS.nursing && HIS.nursing.pts) || []).filter(function (p) { return p.id === id; })[0] || null; }
  function labFor(id) { return (window.HIS.lab ? HIS.lab.forPatient(id) : []); }

  function invoiceSummary(patientId) {
    var bills = HIS.registry.invoicesFor(patientId);
    var billed = 0, paid = 0, covered = 0, balance = 0;
    bills.forEach(function (b) {
      billed += Number(HIS.ledger.invoiceAmount(b)) || 0;
      paid += HIS.ledger.paidOf(b);
      covered += HIS.ledger.coveredOf(b);
      balance += HIS.ledger.toCentavos(HIS.ledger.balanceOf(b));
    });
    return { bills: bills, billed: billed, paid: paid, covered: covered, balance: HIS.ledger.toPesos(balance) };
  }

  // ---- views ----------------------------------------------------------------------------------
  var R = {};

  R.home = function (ctx) {
    var p = ctx.patient;
    if (ctx.via === 'guardian') {
      var overview = "<h1 class='pt-h1'>"+esc(p.name)+"</h1><p class='pt-sub'>"+esc(p.id)+' · viewing as '+esc(ctx.link.relationship.toLowerCase())+'</p>';
      if (allows(ctx,'billing')) { var totals=invoiceSummary(p.id); overview+=block('Billing',"<p>Total amount due <b>"+money(Math.max(0,totals.balance))+"</b></p><a class='pt-link' href='#billing'>View billing</a>"); }
      if (allows(ctx,'appointments')) overview+=block('Appointments',"<p>"+plural(HIS.registry.appointmentsFor(p.id).length,'appointment')+" on file</p><a class='pt-link' href='#appts'>View appointments</a>");
      if (allows(ctx,'medical')) overview+=block('Medical record',"<p>View recorded care and released results.</p><a class='pt-link' href='#medical'>View medical record</a>");
      return overview+people(ctx);
    }
    var appts = HIS.registry.appointmentsFor(p.id);
    var up = appts.filter(function (a) { return a.status === 'Confirmed' || a.status === 'Pending'; });
    var inv = invoiceSummary(p.id);
    var plan = planFor(p.id);
    var meds = plan && plan.f && plan.f.meds && plan.f.meds !== 'None scheduled' ? plan.f.meds.split(',') : [];
    var labs = labFor(p.id).filter(function (o) { return o.status === 'Validated'; });

    var h = "<h1 class='pt-h1'>" + greeting() + ', ' + esc(String(p.first || p.name).split(' ')[0]) + '</h1>';
    h += "<p class='pt-sub'>" + esc(p.id) + ' \u00b7 ' + esc(p.type) + ' \u00b7 ' + esc(p.dept || 'Unassigned department') +
      (ctx.via === 'guardian' ? ' \u00b7 viewing as ' + esc(ctx.link.relationship.toLowerCase()) : '') + '</p>';
    h += "<div class='pt-banner'><span><b>Sample records.</b> All information shown here is fictitious. " +
      'This portal reads the same browser storage as the staff console, so it does not sync between devices.</span></div>';

    // Lead in DOM and visual order; the amount still comes from the owning ledger summary.
    h += "<div class='pt-cards pt-home-cards'>";
    h += "<div class='pt-card pt-home-due'><div><span class='l'>Total amount due</span><span class='n'>" +
      money(inv.balance) + '</span><span class="s">' + (inv.bills.length ? plural(inv.bills.length, 'invoice') + ' on file · After recorded payments, coverage and discounts' : 'No invoices') +
      "</span></div><a class='pt-btn pt-statement-link' href='#billing'>" + (inv.bills.length ? 'View statement' : 'View billing') + '</a></div>';
    h += "<div class='pt-card'><span class='l'>Next appointment</span><span class='n'>" +
      (up.length ? esc(up[0].when.split('\u2022')[0].trim()) : '\u2014') + '</span><span class="s">' +
      (up.length ? esc(up[0].kind + ' \u00b7 ' + up[0].doctor) : 'Nothing scheduled') + '</span></div>';
    h += "<div class='pt-card'><span class='l'>Active medications</span><span class='n'>" + meds.length +
      '</span><span class="s">' + (meds.length ? esc(meds.slice(0, 2).join(', ')) : 'None prescribed') + '</span></div>';
    h += "<div class='pt-card'><span class='l'>Results available</span><span class='n'>" + labs.length +
      '</span><span class="s">' + (labs.length ? 'Validated by the laboratory' : 'Nothing released yet') + '</span></div>';
    h += '</div>';

    var upBody = up.length ? up.slice(0, 3).map(function (a) {
      return "<div class='pt-item'><div class='t'>" + esc(a.kind) + "</div><div class='m'>" + esc(a.when) +
        ' \u00b7 ' + esc(a.doctor) + "</div><div class='r'>" + statusBadge(a.status) + '</div></div>';
    }).join('') : empty('No upcoming appointments', 'Contact the front desk to book one.');
    h += block('Upcoming appointments', upBody, "<a class='pt-link' href='#appts'>View all</a>");

    var c = consultFor(p.id);
    if (c && c.rec) {
      var dx = plan && plan.f ? plan.f.pdx : null;
      h += block('Latest consultation', "<dl class='pt-kv'>" +
        '<div><dt>Date</dt><dd>' + esc(c.rec.upd || 'Aug 31, 2026') + '</dd></div>' +
        '<div><dt>Attending doctor</dt><dd>' + esc(c.rec.s3 ? (c.rec.s3[0] || [])[1] : '\u2014') + '</dd></div>' +
        '<div><dt>Chief complaint</dt><dd>' + esc(c.cc || '\u2014') + '</dd></div>' +
        '<div><dt>Working diagnosis</dt><dd>' + esc(dx || 'Recorded after consultation') + '</dd></div>' +
        '</dl>', "<a class='pt-link' href='#medical'>Medical record</a>");
    }

    if (ctx.all.length > 1) {
      h += block('People you can view', ctx.all.map(function (s) {
        return "<div class='pt-dep'><div><b>" + esc(s.patient.name) + '</b><small>' + esc(s.patient.id) +
          ' \u00b7 ' + esc(s.via === 'self' ? 'You' : (s.link.relationship || 'Dependent')) + '</small></div>' +
          (s.patient.id === p.id ? badge('Viewing', 'info')
            : "<button class='pt-btn sm' data-subject='" + esc(s.patient.id) + "'>View</button>") + '</div>';
      }).join(''));
    }
    return h;
  };

  R.appts = function (ctx) {
    if (!allows(ctx,'appointments')) return restriction();
    var p = ctx.patient;
    var all = HIS.registry.appointmentsFor(p.id);
    var mode = ctx.ui.apptMode || 'all';
    var shown = all.filter(function (a) {
      if (mode === 'up') return a.status === 'Confirmed' || a.status === 'Pending';
      if (mode === 'past') return a.status === 'Completed' || a.status === 'Cancelled';
      return true;
    });

    var h = "<h1 class='pt-h1'>My appointments</h1>" + "<p class='pt-sub'>" + esc(p.name) + ' \u00b7 ' + esc(p.id) + '</p>';
    h += "<div class='pt-toolbar'><div class='pt-seg'>" +
      [['all', 'All'], ['up', 'Upcoming'], ['past', 'Past']].map(function (m) {
        return "<button data-apptmode='" + m[0] + "'" + (mode === m[0] ? " class='on'" : '') + '>' + m[1] + '</button>';
      }).join('') + '</div></div>';

    if (!shown.length) {
      h += block('Appointments', empty('Nothing here', 'No appointments match this filter.'));
      return h;
    }

    var rows = shown.map(function (a) {
      return '<tr><td>' + esc(a.when) + '</td><td>' + esc(a.kind) + '</td><td>' + esc(a.doctor) +
        '</td><td>' + statusBadge(a.status) + '</td></tr>';
    }).join('');
    h += "<section class='pt-block'><div class='pt-block-h'><h2>Appointment history</h2>" +
      "<span class='pt-badge info'>" + plural(shown.length, 'record') + '</span></div>' +
      "<table class='pt-tbl' tabindex='0'><thead><tr><th>When</th><th>Type</th><th>Doctor</th><th>Status</th></tr></thead><tbody>" +
      rows + '</tbody></table></section>';

    h += "<div class='pt-banner'><span>To book, reschedule or cancel, contact the front desk at " +
      esc((HIS.contact && HIS.contact.phone) || '+63 2 8888 0000') +
      '. Online self-booking is not available — please contact the front desk.</span></div>';
    return h;
  };

  R.medical = function (ctx) {
    if (!allows(ctx,'medical')) return restriction();
    var p = ctx.patient;
    var c = consultFor(p.id), plan = planFor(p.id), nurse = nursingFor(p.id);
    // Only a VALIDATED result may be shown to the patient. An entered draft is the laboratory's
    // working copy; releasing it would show a number nobody has checked.
    var labs = labFor(p.id).filter(function (o) { return o.status === 'Validated'; });

    var h = "<h1 class='pt-h1'>My medical record</h1>" + "<p class='pt-sub'>" + esc(p.name) + ' \u00b7 ' + esc(p.id) +
      ' \u00b7 ' + esc(p.bloodType || '\u2014') + ' \u00b7 allergy: ' + esc(p.allergies || 'None recorded') + '</p>';
    h += "<div class='pt-banner'><span><b>Read-only.</b> Your care team updates this record. " +
      'For corrections, use My profile or contact the front desk.</span></div>';

    if (c && c.rec) {
      var s1 = c.rec.s1 || [], s2 = c.rec.s2 || [], s3 = c.rec.s3 || [];
      var kv = function (rows) {
        return rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
      };
      h += block('Consultation \u00b7 ' + (c.rec.upd || ''), "<dl class='pt-kv'>" + kv(s1) + '</dl>' +
        "<div class='pt-block-h' style='border-top:1px solid var(--line-pt)'><h2>Vital signs</h2></div>" +
        "<dl class='pt-kv'>" + kv(s2) + '</dl>' +
        "<div class='pt-block-h' style='border-top:1px solid var(--line-pt)'><h2>Visit</h2></div>" +
        "<dl class='pt-kv'>" + kv(s3) + '</dl>');
    } else {
      h += block('Consultations', empty('No consultation on file', 'A consultation record appears here once a doctor completes one.'));
    }

    if (plan && plan.f) {
      h += block('Treatment plan', "<dl class='pt-kv'>" +
        '<div><dt>Primary diagnosis</dt><dd>' + esc(plan.f.pdx) + '</dd></div>' +
        '<div><dt>Started</dt><dd>' + esc(plan.f.started) + '</dd></div>' +
        '<div><dt>Goal</dt><dd>' + esc(plan.f.goal) + '</dd></div>' +
        '<div><dt>Duration</dt><dd>' + esc(plan.f.duration) + '</dd></div>' +
        '<div><dt>Monitoring</dt><dd>' + esc(plan.f.monitoring) + '</dd></div>' +
        '<div><dt>Next review</dt><dd>' + esc(plan.f.review) + '</dd></div>' +
        '</dl>');
    }

    var rx = (window.HIS.pharmacy && HIS.pharmacy.forPatient) ? HIS.pharmacy.forPatient(p.id) : [];
    var rxBody;
    if (rx.length) {
      rxBody = "<table class='pt-tbl' tabindex='0'><thead><tr><th>Medication</th><th>Dosage</th><th>Status</th><th>Ordered</th></tr></thead><tbody>" +
        rx.map(function (r) {
          return '<tr><td>' + esc(r.drug) + '</td><td>' + esc(r.dosage || '\u2014') + '</td><td>' +
            badge(r.status, r.status === 'Dispensed' ? 'ok' : r.status === 'Rejected' ? 'err' : 'warn') +
            '</td><td>' + esc(manilaDate(r.orderedAt)) + '</td></tr>';
        }).join('') + '</tbody></table>';
    } else if (plan && plan.f && plan.f.meds && plan.f.meds !== 'None scheduled') {
      rxBody = plan.f.meds.split(',').map(function (m) {
        return "<div class='pt-item'><div class='t'>" + esc(m.trim()) + "</div><div class='m'>From the treatment plan \u00b7 no pharmacy order raised</div>" +
          "<div class='r'>" + badge('Planned', 'off') + '</div></div>';
      }).join('');
    } else {
      rxBody = empty('No prescriptions', 'Medication ordered by a doctor appears here.');
    }
    h += block('Prescriptions', rxBody);

    if (nurse && nurse.rec && nurse.rec.meds) {
      h += block('Medication administration', "<table class='pt-tbl' tabindex='0'><thead><tr><th>Medication</th><th>Recorded</th></tr></thead><tbody>" +
        nurse.rec.meds.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td>' + esc(m[1]) + '</td></tr>'; }).join('') +
        '</tbody></table>');
    }

    var labBody;
    if (!window.HIS.lab) {
      labBody = empty('Laboratory module not available', 'This build has no laboratory store.');
    } else if (!labs.length) {
      labBody = empty('No laboratory results', 'A result appears here only after a medical technologist validates it.');
    } else {
      // The lab record nests the reading under `result`; reading o.value here would silently show
      // blanks, which is how a portal and a laboratory drift apart.
      labBody = "<table class='pt-tbl' tabindex='0'><thead><tr><th>Test</th><th>Result</th><th>Reference</th><th>Flag</th><th>Validated</th></tr></thead><tbody>" +
        labs.map(function (o) {
          var r = o.result || {};
          return '<tr><td>' + esc(o.test) + '</td><td>' + esc(r.value || '\u2014') + ' ' + esc(r.unit || '') +
            '</td><td>' + esc(r.reference || '\u2014') + '</td><td>' +
            badge(r.flag || 'Normal', r.flag === 'Critical' ? 'err' : r.flag === 'Abnormal' ? 'warn' : 'ok') +
            '</td><td>' + esc(manilaDate(o.validatedAt)) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    h += block('Laboratory results', labBody);
    var source=document.createElement('div'); source.innerHTML=h;
    var panels=Array.prototype.slice.call(source.querySelectorAll(':scope > .pt-block'));
    panels.forEach(function (panel) {
      var heading=panel.querySelector('h2');
      if (heading && heading.textContent === 'Medication administration') secondaryBlock(panel,'View recorded doses');
      if (heading && /^Consultation /.test(heading.textContent)) {
        panel.querySelector('.pt-block-b').insertAdjacentHTML('afterbegin',"<p class='pt-group-note'>"+esc(c.rec.upd || 'Update date not recorded')+'</p>');
        secondaryBlock(panel,'View consultation and recorded vital signs');
      }
      subheadings(panel); panel.remove();
    });
    var chart=HIS.patientHistory.get(p.id), bg=chart && chart.background;
    var careOrder=['Laboratory results','Prescriptions','Treatment plan','Consultation','Medication administration'];
    panels.sort(function (a,b) {
      function rank(node) { var title=node.querySelector('h3').textContent; return careOrder.findIndex(function (name) { return title.indexOf(name)===0; }); }
      return rank(a)-rank(b);
    });
    panels.forEach(function (panel) {
      var heading=panel.querySelector('h3');
      if (heading.textContent==='Treatment plan' && chart) {
        var diagnosis=chart.present.find(function (r) { return r[0]==='Recorded diagnosis / plan'; });
        var row=panel.querySelector('.pt-kv > div');
        if (row && diagnosis && row.querySelector('dd').textContent===diagnosis[1]) row.remove();
      }
      if (/^Consultation/.test(heading.textContent)) heading.textContent='Consultation details';
    });
    var pairs=function (rows) { return "<dl class='pt-kv'>"+rows.map(function (r) { return '<div><dt>'+esc(r[0])+'</dt><dd>'+esc(r[1] || 'Not recorded')+'</dd></div>'; }).join('')+'</dl>'; };
    var background=block('Medical and family history', bg ? pairs([['Medical history',p.conditions || bg.medical],['Surgical history',bg.surgical],['Family history',bg.family]]) : empty('Background history not recorded','Your care team can document this during assessment.'));
    background+=block('Lifestyle, prevention and support',disclosure('View background details',bg ? pairs([['Lifestyle',bg.social],['Prevention',bg.prevention],['Support',bg.support]]) : '<p>Not recorded.</p>'));
    background+=block('Reported home medicines',bg ? '<p>'+esc(bg.homeMedicines)+'</p>' : '<p>Not recorded.</p>');
    var bgRoot=document.createElement('div'); bgRoot.innerHTML=background; subheadings(bgRoot);
    var visits=HIS.patientHistory.visits(p.id);
    var timeline=visits.length ? "<ol class='pt-visit-list'>"+visits.map(function (v) {
      var bill=v.invoiceId && HIS.registry.invoicesFor(p.id).filter(function (b) { return b.id===v.invoiceId; })[0];
      return '<li'+(v.sampleKey ? " data-visit-key='"+esc(v.sampleKey)+"'" : '')+'><time datetime="'+esc(v.date)+'">'+esc(manilaDate(v.date))+'</time><h3>'+esc(v.title)+'</h3><p>'+esc(v.provider || 'Care team not recorded')+' · '+esc(v.status)+'</p>'+
        (v.summary ? '<p>'+esc(v.summary)+'</p>' : '')+
        (bill ? "<div class='pt-visit-billing'><span>"+esc(bill.id)+' · '+esc(HIS.ledger.statusOf(bill))+"</span><button type='button' class='pt-link' data-invoice='"+esc(bill.id)+"'>View statement</button></div>"+disclosure('Billing details','<p>Total charges '+money(HIS.ledger.invoiceAmount(bill))+' · Payments '+money(HIS.ledger.paidOf(bill))+' · Amount due '+money(Math.max(0,HIS.ledger.balanceOf(bill)))+'</p>') : '')+'</li>';
    }).join('')+'</ol>' : empty('No previous visits recorded','Your completed visits will appear here.');
    var currentEncounter=chart && chart.encounters.filter(function (e) { return e.status==='open'; })[0];
    var careSummary="<section class='pt-current-summary' aria-label='Current visit summary'><div class='pt-current-heading'><h3>Latest recorded care</h3><span>"+(currentEncounter ? 'Visit '+esc(manilaDate(currentEncounter.openedAt))+' · '+esc(p.status || currentEncounter.status) : 'No open visit recorded')+'</span></div>'+pairs(chart ? chart.present.filter(function (r) { return ['Reason for visit','Recorded diagnosis / plan','Recorded next step','Care team'].indexOf(r[0])>=0; }) : [])+'</section>';
    var summaryRoot=document.createElement('div'); summaryRoot.innerHTML=careSummary; subheadings(summaryRoot);
    var observations=block('Latest observations',pairs(chart ? chart.present.filter(function (r) { return r[0]==='Latest recorded observations'; }) : []));
    var observationRoot=document.createElement('div'); observationRoot.innerHTML=observations; subheadings(observationRoot);
    // The registry allergy stays in the page identity line; keep reaction/severity exposed here.
    var allergyRows=c && c.rec ? (c.rec.s2 || []).filter(function (r) { return /allerg/i.test(r[0]); }) : [];
    if (!allergyRows.length) allergyRows=[['Allergies (registry)',p.allergies || 'None recorded']];
    var allergyRoot=document.createElement('div'); allergyRoot.innerHTML=block('Allergies',pairs(allergyRows)); subheadings(allergyRoot);
    return source.innerHTML+index([['pt-current','Current care'],['pt-background','Health background'],['pt-history','Visit history']])+
      group('pt-current','Current care',summaryRoot.innerHTML+allergyRoot.innerHTML+observationRoot.innerHTML+panels.map(function (n) { return n.outerHTML; }).join(''))+
      "<div data-patient-history='"+esc(p.id)+"'>"+group('pt-background','Health background',"<p class='pt-group-note'>"+(bg ? 'Sample history · all entries fictional. ' : '')+'Home medicines are reported history, separate from prescription orders.</p>'+bgRoot.innerHTML)+
      group('pt-history','Visit history',timeline)+'</div>';
  };

  R.billing = function (ctx) {
    if (!allows(ctx,'billing')) return restriction();
    var p = ctx.patient;
    var inv = invoiceSummary(p.id);
    var bills = inv.bills;

    var h = "<h1 class='pt-h1'>Billing</h1>" + "<p class='pt-sub'>" + esc(p.name) + ' \u00b7 ' + esc(p.id) + '</p>';
    h += "<div class='bill-due" + (inv.balance <= 0 ? ' settled' : '') + "'><div><span class='due-label'>Total amount due</span><strong class='due-value'>" + money(Math.max(0, inv.balance)) + "</strong><p>" +
      (inv.balance < 0 ? 'No payment due. Your account has a credit of ' + money(-inv.balance) + '.' : inv.balance === 0 ? 'No payment due. You are all paid up.' : 'This is the remaining amount to pay after recorded payments, coverage and discounts.') + "</p></div><span class='due-status'>" + plural(bills.length, 'invoice') + "</span></div>";
    h += "<div class='pt-cards pt-billing-summary'>" +
      "<div class='pt-card'><span class='l'>Total charges</span><span class='n'>" + money(inv.billed) + '</span><span class="s">Before deductions</span></div>' +
      "<div class='pt-card'><span class='l'>Less: payments received</span><span class='n ok'>" + money(inv.paid) + '</span><span class="s">Confirmed payments only</span></div>' +
      "<div class='pt-card'><span class='l'>Less: coverage and discounts</span><span class='n ok'>" + money(inv.covered) + '</span><span class="s">Already applied to your bills</span></div>' +
      "<div class='pt-card'><span class='l'>Coverage on file</span><span class='n'>" + esc(p.hmo && p.hmo.provider ? p.hmo.provider : '\u2014') + '</span><span class="s">' +
      esc(p.philhealth ? 'PhilHealth ' + p.philhealth.eligibility : 'PhilHealth not checked') + '</span></div></div>';


    if (!bills.length) {
      h += block('Invoices', empty('No invoices', 'Charges raised during a visit appear here.'));
      return h;
    }

    bills.forEach(function (b) {
      var paid = HIS.ledger.paidOf(b), bal = HIS.ledger.balanceOf(b), st = HIS.ledger.statusOf(b);
      var items = ctx.via === 'guardian' && !allows(ctx,'medical') ? [] : b.items || [];
      var body = "<div class='pt-invoice-summary'><span>" + (bal <= 0 ? 'No payment due' : 'Amount due for this invoice') + "</span><b>" + money(Math.max(0, bal)) + "</b></div><table class='pt-tbl' tabindex='0'><thead><tr><th>Charge</th><th class='num'>Qty</th><th class='num'>Rate</th><th class='num'>Amount</th></tr></thead><tbody>";
      if (items.length) {
        body += items.map(function (r) {
          return "<tr><td>" + esc(r[0]) + "</td><td class='num'>" + r[1] + "</td><td class='num'>" +
            amount(r[2]) + "</td><td class='num'>" + amount(r[3]) + '</td></tr>';
        }).join('');
      } else {
        body += "<tr><td>Summary charges (no itemised lines recorded for this invoice)</td><td class='num'>1</td><td class='num'>" +
          amount(HIS.ledger.invoiceAmount(b)) + "</td><td class='num'>" + amount(HIS.ledger.invoiceAmount(b)) + '</td></tr>';
      }
      body += "<tr><td colspan='3' class='num'>Total charges</td><td class='num'><b>" + money(HIS.ledger.invoiceAmount(b)) + '</td></tr>';
      body += "<tr class='pt-deduction'><td colspan='3' class='num'>Less: coverage and discounts</td><td class='num'>−" + money(HIS.ledger.coveredOf(b)) + '</td></tr>';
      body += "<tr class='pt-deduction'><td colspan='3' class='num'>Less: payments received</td><td class='num'>−" + money(paid) + '</td></tr>';
      body += "<tr class='pt-due-row'><td colspan='3' class='num'><b>Balance due</b></td><td class='num'><b>" + money(bal) + '</b></td></tr>';
      body += '</tbody></table>';

      var txs = HIS.ledger.forInvoice(b.id);
      if (txs.length) {
        body += "<div class='pt-block-h' style='border-top:1px solid var(--line-pt)'><h2>Payment history</h2></div>" +
          "<table class='pt-tbl' tabindex='0'><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th class='num'>Amount</th><th>Status</th></tr></thead><tbody>" +
          txs.map(function (t) {
            return '<tr><td>' + esc(manilaDate(t.at, true)) + '</td><td>' + esc(t.method) + '</td><td>' + esc(t.reference || '\u2014') +
              "</td><td class='num'>" + money(HIS.ledger.toPesos(t.amount)) + '</td><td>' +
              badge(t.status === 'posted' ? 'Settled' : t.status === 'pending' ? 'Awaiting confirmation' : 'Void',
                t.status === 'posted' ? 'ok' : t.status === 'pending' ? 'warn' : 'off') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
      h += "<div data-bill='"+esc(b.id)+"' tabindex='-1'>"+block('Invoice ' + b.id + ' \u00b7 ' + b.date + ' \u00b7 ' + (ctx.via === 'guardian' && !allows(ctx,'medical') ? 'Patient account' : b.dept),
        body, statusBadge(st) + (allows(ctx,'documents') ? " <button class='pt-btn sm' data-doc='statement:" + esc(b.id) + "'>Download</button>" : ''))+'</div>';
    });

    // The payment channels Filipino patients actually use, named the way they appear at a cashier.
    h += "<div class='pt-banner pt-pay'><div><b>Ways to pay</b><ul class='pt-pay-list'>" +
      ['Cash at the cashier', 'GCash', 'Maya', 'QR Ph', 'Bank transfer', 'Debit / credit card'].map(function (m) { return '<li>' + m + '</li>'; }).join('') +
      '</ul><span>Ask the cashier for a payment reference before paying by GCash, Maya, QR Ph or bank transfer. ' +
      'Electronic payments show as "awaiting confirmation" until the cashier verifies the reference.</span></div></div>';
    return h;
  };

  R.docs = function (ctx) {
    if (!allows(ctx,'documents')) return restriction();
    var p = ctx.patient;
    var appts = HIS.registry.appointmentsFor(p.id);
    var bills = HIS.registry.invoicesFor(p.id);

    var h = "<h1 class='pt-h1'>Documents</h1>" + "<p class='pt-sub'>" + esc(p.name) + ' \u00b7 ' + esc(p.id) + '</p>';
    h += "<div class='pt-banner'><span>Download your appointment confirmations, billing statements and available medical documents. " +
      'Only documents linked to your record appear here.</span></div>';

    var tiles = [];
    appts.forEach(function (a, i) {
      if (!allows(ctx,'appointments')) return;
      tiles.push({ id: 'slip:' + i, title: 'Appointment slip', sub: a.when + ' \u00b7 ' + a.kind });
    });
    bills.forEach(function (b) {
      if (!allows(ctx,'billing')) return;
      tiles.push({ id: 'statement:' + b.id, title: 'Statement ' + b.id, sub: 'Amount due ' + money(Math.max(0, HIS.ledger.balanceOf(b))) + ' \u00b7 ' + HIS.ledger.statusOf(b) });
      HIS.ledger.forInvoice(b.id).filter(function (t) { return t.status === 'posted' && t.kind === 'payment'; }).forEach(function (t) {
        tiles.push({ id: 'receipt:' + t.id, title: 'Receipt ' + t.id, sub: money(HIS.ledger.toPesos(t.amount)) + ' \u00b7 ' + t.method });
      });
    });
    var plan = planFor(p.id);
    if (plan && plan.f && allows(ctx,'medical')) tiles.push({ id: 'plan', title: 'Treatment summary', sub: plan.f.pdx });

    if (!tiles.length) {
      h += block('Available documents', empty('No documents yet', 'Documents appear once you have an appointment, an invoice or a treatment plan.'));
      return h;
    }
    h += block('Available documents (' + tiles.length + ")", "<div class='pt-docs'>" +
      tiles.map(function (t) {
        return "<button class='pt-doc' data-doc='" + esc(t.id) + "'><i>PDF</i><b>" + esc(t.title) + '</b><span>' + esc(t.sub) + '</span></button>';
      }).join('') + '</div>');
    return h;
  };

  R.me = function (ctx) {
    if (!allows(ctx,'medical')) return restriction()+people(ctx);
    var p = ctx.patient;
    var a = sessionAccount();
    var ad = p.address || {}, em = p.emergency || {}, ph = p.philhealth || {}, hm = p.hmo || {};

    var h = "<h1 class='pt-h1'>My profile</h1>" + "<p class='pt-sub'>" + esc(p.name) + ' \u00b7 ' + esc(p.id) + '</p>';
    h += "<div class='pt-banner'><span>Signed in as <b>" + esc(a.email) + '</b>. This record is owned by the hospital; ' +
      'changes go through a request so the audit trail stays intact.</span></div>';

    h += block('Patient details', "<dl class='pt-kv'>" +
      '<div><dt>Full name</dt><dd>' + esc(p.name) + '</dd></div>' +
      '<div><dt>Date of birth</dt><dd>' + esc(manilaDate(p.dob)) + ' (' + esc(p.age) + ' yrs)</dd></div>' +
      '<div><dt>Sex</dt><dd>' + esc(p.sex || '\u2014') + '</dd></div>' +
      '<div><dt>Civil status</dt><dd>' + esc(p.civil || '\u2014') + '</dd></div>' +
      '<div><dt>Mobile</dt><dd>' + esc(p.mobile || '\u2014') + '</dd></div>' +
      '<div><dt>Email</dt><dd>' + esc(p.email || '\u2014') + '</dd></div>' +
      '<div><dt>Blood type</dt><dd>' + esc(p.bloodType || '\u2014') + '</dd></div>' +
      '<div><dt>Allergies</dt><dd>' + esc(p.allergies || 'None recorded') + '</dd></div>' +
      '</dl>');

    h += block('Emergency contact', "<dl class='pt-kv'>" +
      '<div><dt>Name</dt><dd>' + esc(em.name || '\u2014') + '</dd></div>' +
      '<div><dt>Relationship</dt><dd>' + esc(em.relation || '\u2014') + '</dd></div>' +
      '<div><dt>Mobile</dt><dd>' + esc(em.mobile || '\u2014') + '</dd></div>' +
      '</dl>');

    h += block('Address', "<dl class='pt-kv'>" +
      '<div><dt>Street</dt><dd>' + esc(ad.street || '\u2014') + '</dd></div>' +
      '<div><dt>Barangay</dt><dd>' + esc(ad.barangay || '\u2014') + '</dd></div>' +
      '<div><dt>City / municipality</dt><dd>' + esc(ad.city || '\u2014') + '</dd></div>' +
      '<div><dt>Province</dt><dd>' + esc(ad.province || '\u2014') + '</dd></div>' +
      '<div><dt>Region</dt><dd>' + esc(ad.region || '\u2014') + '</dd></div>' +
      '<div><dt>Postal code</dt><dd>' + esc(ad.zip || '\u2014') + '</dd></div>' +
      '</dl>');

    if (allows(ctx,'billing')) h += block('PhilHealth', "<dl class='pt-kv'>" +
      '<div><dt>PhilHealth number</dt><dd>' + esc(ph.no || '\u2014') + '</dd></div>' +
      '<div><dt>Membership category</dt><dd>' + esc(ph.category || '\u2014') + '</dd></div>' +
      '<div><dt>Eligibility</dt><dd>' + statusBadge(ph.eligibility || 'Not checked') + '</dd></div>' +
      '<div><dt>Dependents</dt><dd>' + esc(ph.dependents != null ? ph.dependents : '\u2014') + '</dd></div>' +
      '</dl>');
    if (allows(ctx,'billing')) h += block('HMO', "<dl class='pt-kv'>" +
      '<div><dt>HMO provider</dt><dd>' + esc(hm.provider || 'None') + '</dd></div>' +
      '<div><dt>HMO status</dt><dd>' + statusBadge(hm.status || 'None') + '</dd></div>' +
      '</dl>');

    var deps = ctx.all.filter(function (s) { return s.via === 'guardian'; });
    if (deps.length) {
      h += block('People you are authorised to view', deps.map(function (s) {
        return "<div class='pt-dep'><div><b>" + esc(s.patient.name) + '</b><small>' + esc(s.patient.id) + ' \u00b7 ' +
          esc(s.link.relationship) + ' \u00b7 authorised ' + esc(manilaDate(s.link.authorizedAt)) + '</small></div>' +
          "<button class='pt-btn sm' data-subject='" + esc(s.patient.id) + "'>View record</button></div>";
      }).join(''));
    }

    h += block('Request a correction', "<div class='pt-form'>" +
      "<label class='pt-label'>What needs changing?<select class='pt-select' id='pt-req-field'>" +
      HIS.requests.FIELDS.map(function (f) { return '<option>' + esc(f) + '</option>'; }).join('') +
      '</select></label>' +
      "<label class='pt-label'>Details<textarea class='pt-input' id='pt-req' rows='3' placeholder='e.g. my mobile number changed to +63 917 000 0000'></textarea></label>" +
      "<p class='pt-error' id='pt-req-err' role='alert'></p>" +
      "<div class='pt-row pt-row-start'><button class='pt-btn' type='button' id='pt-req-send'>Send request</button>" +
      "<span class='pt-muted pt-small'>Goes to <b>Registration</b> and stays open until a staff member closes it. The request number appears below.</span></div>" +
      '</div>');

    // The patient can see the request after they send it. Before this, the screen said "recorded for
    // staff review" and gave no way to tell whether anything happened.
    var mine = HIS.requests.forPatient(p.id);
    h += block('Your requests', mine.length ? "<table class='pt-tbl' tabindex='0'><thead><tr><th>Request</th><th>Sent</th><th>Status</th><th>Handled by</th></tr></thead><tbody>" +
      mine.map(function (r) {
        return '<tr><td><b>' + esc(r.field) + '</b><div class="pt-cell-sub">' + esc(r.text) + '</div></td>' +
          '<td>' + esc(manilaDate(r.at)) + '</td><td>' + reqBadge(r.status) + '</td>' +
          '<td>' + (r.handledBy ? esc(r.handledBy) + '<div class="pt-cell-sub">' + esc(manilaDate(r.handledAt)) + '</div>' : '<span class="pt-muted">&mdash;</span>') + '</td></tr>' +
          (r.note ? '<tr class="pt-note-row"><td colspan="4"><b>Note from staff:</b> ' + esc(r.note) + '</td></tr>' : '');
      }).join('') + '</tbody></table>'
      : empty('No requests yet', 'Anything you send appears here with its status until it is closed.'));
    var source=document.createElement('div'); source.innerHTML=h;
    var personal=[],coverage=[],requests=[];
    source.querySelectorAll(':scope > .pt-block').forEach(function (panel) {
      var title=panel.querySelector('h2').textContent;
      if (title==='Address') secondaryBlock(panel,'View address');
      subheadings(panel);
      (/^(PhilHealth|HMO)$/.test(title) ? coverage : /Request a correction|Your requests/.test(title) ? requests : personal).push(panel.outerHTML);
      panel.remove();
    });
    var correction="<button type='button' class='pt-link pt-group-action' data-info-section='pt-corrections'>Request a correction</button>";
    return source.innerHTML+index([['pt-personal','Personal & contact'],['pt-coverage','Coverage'],['pt-corrections','Correction requests']])+
      group('pt-personal','Personal & contact',personal.join(''),correction)+
      group('pt-coverage','Coverage',coverage.join('') || restriction())+
      group('pt-corrections','Correction requests',requests.join(''));
  };

  function reqBadge(status) {
    return status === 'resolved' ? badge('Resolved', 'ok')
      : status === 'dismissed' ? badge('No change needed', 'off')
        : badge('With registration', 'warn');
  }

  // ---- document generation --------------------------------------------------------------------
  function buildDoc(id, ctx) {
    if (!allows(ctx,'documents')) return null;
    var scope = id.indexOf('slip:')===0 ? 'appointments' : id==='plan' ? 'medical' : 'billing';
    if (!allows(ctx,scope)) return null;
    var p = ctx.patient, rows = [];
    var head = function (title) {
      rows.push(['MEDIHEAL MEDICAL CENTER', 14, 22]);
      rows.push(['Patient portal document - sample copy', 8, 18]);
      rows.push([title, 12, 26]);
      rows.push(['', 9, 8]);
      rows.push(['Patient: ' + p.name, 9, 14]);
      rows.push(['Patient ID: ' + p.id + '   DOB: ' + (p.dob || '-'), 9, 14]);
      rows.push(['Generated: ' + manilaDate(new Date().toISOString(), true) + ' (Asia/Manila)', 9, 20]);
    };

    if (id.indexOf('slip:') === 0) {
      var i = Number(id.split(':')[1]);
      var a = HIS.registry.appointmentsFor(p.id)[i];
      if (!a) return null;
      head('APPOINTMENT SLIP');
      rows.push(['When: ' + a.when, 10, 15]);
      rows.push(['Type: ' + a.kind, 10, 15]);
      rows.push(['Doctor: ' + a.doctor, 10, 15]);
      rows.push(['Status: ' + a.status, 10, 15]);
      rows.push(['', 9, 16]);
      rows.push(['Present this slip at the front desk 15 minutes before your appointment.', 9, 14]);
      return { rows: rows, name: 'appointment_' + p.id + '_' + i + '.pdf' };
    }

    if (id.indexOf('statement:') === 0) {
      var bid = id.split(':')[1];
      var b = HIS.registry.invoicesFor(p.id).filter(function (x) { return x.id === bid; })[0];
      if (!b) return null;
      head('STATEMENT OF ACCOUNT - ' + b.id);
      rows.push(['Invoice date: ' + b.date + (allows(ctx,'medical') ? '   Department: ' + b.dept : ''), 9, 18]);
      rows.push(['TOTAL AMOUNT DUE: PHP ' + Math.max(0, HIS.ledger.balanceOf(b)).toLocaleString('en-PH', {minimumFractionDigits:2,maximumFractionDigits:2}), 18, 30]);
      rows.push(['After payments, coverage and discounts', 9, 18]);
      (allows(ctx,'medical') ? b.items || [] : []).forEach(function (r) {
        rows.push([String(r[0]).slice(0, 62), 9, 13]);
        rows.push(['    ' + r[1] + ' x ' + Number(r[2]).toLocaleString('en-PH') + ' = PHP ' + amount(r[3]), 9, 13]);
      });
      if (!(b.items || []).length) rows.push(['Summary charges - no itemised lines recorded', 9, 13]);
      rows.push(['', 9, 8]);
      rows.push(['TOTAL CHARGES: PHP ' + amount(HIS.ledger.invoiceAmount(b)), 10, 15]);
      rows.push(['LESS COVERAGE / DISCOUNTS: PHP ' + amount(HIS.ledger.coveredOf(b)), 10, 15]);
      rows.push(['LESS PAYMENTS: PHP ' + amount(HIS.ledger.paidOf(b)), 10, 15]);
      rows.push(['BALANCE: PHP ' + amount(HIS.ledger.balanceOf(b)), 10, 18]);
      rows.push(['', 9, 10]);
      rows.push(['Transactions', 10, 15]);
      HIS.ledger.forInvoice(b.id).forEach(function (t) {
        rows.push([t.id + '  ' + manilaDate(t.at, true) + '  ' + t.method + '  PHP ' +
          amount(HIS.ledger.toPesos(t.amount)) + '  ' + t.status, 9, 13]);
      });
      return { rows: rows, name: 'statement_' + b.id + '.pdf' };
    }

    if (id.indexOf('receipt:') === 0) {
      var tid = id.split(':')[1];
      var t = HIS.ledger.all().filter(function (x) { return x.id === tid; })[0];
      if (!t || t.patientId !== p.id || !HIS.registry.invoicesFor(p.id).some(function (b) { return b.id===t.invoiceId; }) || t.kind !== 'payment' || t.status !== 'posted') return null;
      head('PAYMENT RECEIPT - ' + t.id);
      rows.push(['Invoice: ' + t.invoiceId, 10, 15]);
      rows.push(['Date: ' + manilaDate(t.at, true), 10, 15]);
      rows.push(['Method: ' + t.method, 10, 15]);
      rows.push(['Reference: ' + (t.reference || '-'), 10, 15]);
      rows.push(['', 9, 8]);
      rows.push(['AMOUNT RECEIVED: PHP ' + amount(HIS.ledger.toPesos(t.amount)), 12, 20]);
      rows.push(['Received by: ' + (t.cashier || '-'), 10, 15]);
      rows.push(['Status: ' + t.status + (t.status === 'pending' ? ' (electronic - not yet confirmed)' : ''), 9, 18]);
      rows.push(['', 9, 10]);
      rows.push(['DEMONSTRATION COPY - not a valid official receipt.', 8, 13]);
      return { rows: rows, name: 'receipt_' + t.id + '.pdf' };
    }

    if (id === 'plan') {
      var plan = planFor(p.id);
      if (!plan || !plan.f) return null;
      head('TREATMENT SUMMARY');
      [['Primary diagnosis', plan.f.pdx], ['Started', plan.f.started], ['Goal', plan.f.goal],
       ['Duration', plan.f.duration], ['Medications', plan.f.meds], ['Procedures', plan.f.procs],
       ['Monitoring', plan.f.monitoring], ['Next review', plan.f.review]].forEach(function (r) {
        rows.push([r[0] + ':', 9, 13]);
        rows.push(['    ' + String(r[1] || '-'), 9, 15]);
      });
      return { rows: rows, name: 'treatment_' + p.id + '.pdf' };
    }
    return null;
  }

  // ---- render ---------------------------------------------------------------------------------
  var UI = { apptMode: 'all' };

  function paint() {
    var id = location.hash.slice(1);
    if (VIEWS.indexOf(id) < 0) id = sessionAccount() ? 'home' : 'landing';

    if (PRIVATE.indexOf(id) > -1 && !sessionAccount()) { location.replace('#signin'); return; }

    // The six signed-in views are sub-views rendered into #pt-stage, all inside the single
    // `#app` section. Toggling `.pt-view` by hash name left #app hidden, so the shell has to be
    // matched to the CONTAINER id, not to the route id.
    var container = PRIVATE.indexOf(id) > -1 ? 'app' : id;
    $$('.pt-view').forEach(function (v) { v.classList.toggle('on', v.id === container); });

    if (PUBLIC.indexOf(id) > -1) {
      if ((id === 'signin' || id === 'signup') && sessionAccount()) { location.replace('#home'); return; }
      if (id === 'signin') { var e = $('#pt-signin-error'); if (e) e.textContent = ''; }
      return;
    }

    if (!sampleReady) { $('#pt-stage').textContent='Loading your record…'; return; }

    var ctx = current();
    if (!ctx) {
      // Signed in but no patient record linked: a real state, stated rather than hidden.
      $('#pt-stage').innerHTML = "<h1 class='pt-h1'>No patient record linked</h1>" +
        "<p class='pt-sub'>Your account (" + esc(sessionAccount().email) + ') is not linked to a hospital patient record yet.</p>' +
        "<div class='pt-banner'><span>Ask registration to link it, or use the Super Administrator's Accounts screen. " +
        'Until then the portal has nothing it may show you — a blank record would be worse than saying so.</span></div>' +
        "<button class='pt-btn' type='button' id='pt-nolink-out'>Sign out</button>";
      var out = $('#pt-nolink-out');
      if (out) out.onclick = function () { if (HIS.auth.signOut().ok === false) return; location.hash = '#signin'; };
      return;
    }

    var acct = sessionAccount();
    $('#pt-who').textContent = acct.name;
    $('#pt-pid').textContent = ctx.patient.id + (ctx.via === 'guardian' ? ' \u00b7 ' + ctx.link.relationship : '');
    $('#pt-av').textContent = initials(ctx.patient.name);

    $$('.pt-sidenav a[data-nav]').forEach(function (a) {
      var scope={appts:'appointments',medical:'medical',billing:'billing',docs:'documents',me:'medical'}[a.dataset.nav];
      a.hidden=!!scope && !HIS.registry.portalAllows(ctx.patient.id,scope);
      var active = a.dataset.nav === id;
      a.classList.toggle('on', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });

    var fn = R[id] || R.home;
    $('#pt-stage').innerHTML = fn({ patient: ctx.patient, via: ctx.via, link: ctx.link, all: subjects(), ui: UI });
    bindStage();
    window.scrollTo(0, 0);
    if (UI.invoiceId && id==='billing') {
      var bill=Array.prototype.find.call($('#pt-stage').querySelectorAll('[data-bill]'),function (n) { return n.dataset.bill===UI.invoiceId; });
      UI.invoiceId=null;
      if (bill) { bill.focus({preventScroll:true}); bill.scrollIntoView({block:'start'}); }
    }
    if (sampleError) showHistoryError(sampleError);
  }

  function bindStage() {
    var stage = $('#pt-stage');
    stage.onclick = function (e) {
      var t = e.target.closest('[data-subject]');
      if (t) { UI.invoiceId=null; setSubject(t.dataset.subject); paint(); return; }
      var invoice=e.target.closest('[data-invoice]');
      if (invoice) { var ctx=current(); if (!ctx || !allows(ctx,'billing')) return; UI.invoiceId=invoice.dataset.invoice; location.hash='#billing'; return; }
      var m = e.target.closest('[data-apptmode]');
      if (m) { UI.apptMode = m.dataset.apptmode; paint(); return; }
      var d = e.target.closest('[data-doc]');
      if (d) { download(d.dataset.doc); return; }
      if (e.target.closest('#pt-req-send')) { sendRequest(); }
    };
  }

  function download(id) {
    var ctx = current();
    if (!ctx) return;
    var doc = buildDoc(id, ctx);
    if (!doc) { HIS.kit.toast('That document is no longer available.'); return; }
    HIS.pdf.save(doc.rows, doc.name);
    A.append({
      who: sessionAccount().name, role: 'Patient',
      what: 'Downloaded ' + id, entity: 'patient:' + ctx.patient.id, before: null, after: doc.name
    });
  }

  function sendRequest() {
    var subject=current();
    if (!subject || !allows(subject,'medical')) { paint(); return; }
    var ta = $('#pt-req'), err = $('#pt-req-err'), field = $('#pt-req-field');
    var text = ta ? ta.value.trim() : '';
    if (err) err.textContent = '';
    if (text.length < 8) { if (err) err.textContent = 'Describe the change in a few words first.'; return; }
    var ctx = current();
    var acct = sessionAccount();
    var r = HIS.requests.create({
      patientId: ctx.patient.id, accountId: acct.id, accountEmail: acct.email,
      field: field ? field.value : 'Something else', text: text
    });
    if (!r.ok) { if (err) err.textContent = r.error; return; }
    if (ta) ta.value = '';
    HIS.kit.toast('Request ' + r.request.id + ' sent to Registration.');
    paint();
  }

  function showHistoryError(error) {
    var stage=$('#pt-stage');
    if (!stage) return;
    var notice=document.createElement('div'); notice.className='pt-banner'; notice.setAttribute('role','alert'); notice.dataset.sampleActivityError='true';
    notice.textContent='Sample visit history could not be loaded. '+(error || 'Please retry.');
    var retry=document.createElement('button'); retry.type='button'; retry.className='pt-link'; retry.dataset.sampleActivityRetry='true'; retry.textContent='Retry history';
    retry.onclick=function () { retry.disabled=true; HIS.sampleActivity.ensure().then(function (r) { sampleError=r.ok ? null : r.error; paint(); }); };
    notice.appendChild(retry); stage.prepend(notice);
  }

  // ---- sign-in / sign-up / recovery -----------------------------------------------------------
  function signIn(form) {
    var email = form.email.value, pw = form.password.value, keep = $('#pt-keep').checked;
    var err = $('#pt-signin-error');
    err.textContent = '';

    var r = HIS.auth.attempt(email, pw, keep);
    if (!r.ok) { err.textContent = r.message; return; }

    if (r.account.role !== 'patient') {
      // Do not let a staff account read a patient record. End the session — but do NOT end the
      // demonstration: `signOut()` restores the sample dataset, and a wrong sign-in here should
      // leave the visitor's work intact so they can go back to the staff console.
      HIS.auth.clear();
      err.innerHTML = 'That is a staff account. <a href="index.html">Sign in to the staff console</a> instead.';
      return;
    }
    if (!r.account.patientId) { location.hash = '#home'; return; }
    setSubject(r.account.patientId);
    location.hash = '#home';
  }

  // ---- sign-up ---------------------------------------------------------------------------------
  // A duplicate is not an error the patient can fix by retyping: the record exists, and the screen
  // used to stop there with "Enter that patient ID" — which the patient does not have, because the
  // checkbox that would accept one is the thing they did not tick. The block below offers the two
  // things a registration desk would offer: link this record (after checking the mobile number on
  // it), or continue as a new patient and let registration review the possible duplicate.
  var DUP = { patient: null, ack: false };

  function say(text, kind) {
    var el = $('#pt-signup-error');
    if (!el) return;
    el.hidden = !text;
    el.className = 'pt-msg' + (text ? ' on ' + (kind || 'bad') : '');
    el.textContent = text || '';
  }
  function sayHtml(html) {
    var el = $('#pt-signup-error');
    if (!el) return;
    el.hidden = false;
    el.className = 'pt-msg on act';
    el.innerHTML = html;
  }
  function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }

  // Revalidate the public signup form at every account-creation boundary. The duplicate-link prompt
  // can remain open while a visitor edits the form, so an earlier submit is never sufficient.
  function validateSignUp(form, candidate) {
    var f = new FormData(form);
    var data = {
      email: String(f.get('email') || '').trim().toLowerCase(),
      password: String(f.get('password') || ''),
      first: String(f.get('first') || '').trim(),
      middle: String(f.get('middle') || '').trim(),
      last: String(f.get('last') || '').trim(),
      suffix: String(f.get('suffix') || '').trim(),
      dob: String(f.get('dob') || ''),
      mobile: String(f.get('mobile') || '').trim()
    };
    if (!data.first || !data.last) return { ok: false, error: 'Enter your first and last name.' };
    if (!EMAIL.test(data.email)) return { ok: false, error: 'Enter a valid email address.' };
    if (!data.dob) return { ok: false, error: 'Enter your date of birth.' };
    if (!data.mobile) return { ok: false, error: 'Enter a mobile number — the front desk uses it to reach you.' };
    if (!strong(data.password)) return { ok: false, error: 'Use at least 12 characters, including letters and numbers.' };
    if (!$('#pt-privacy').checked || !$('#pt-terms').checked) return { ok: false, error: 'Accept the Privacy Notice and Terms of Use to continue.' };
    if (HIS.accounts.exists(data.email)) return { ok: false, error: 'An account with that email already exists. Sign in instead.' };
    var matched = null;
    if (candidate) {
      var fullName = [data.first, data.middle, data.last, data.suffix].filter(Boolean).join(' ');
      var matches = HIS.registry.duplicates({ last: data.last, dob: data.dob, mobile: data.mobile, name: fullName }).probable;
      if (!matches.some(function (p) { return p.id === candidate.id; })) {
        return { ok: false, error: 'The patient record match changed. Submit the form again to refresh it before linking.' };
      }
      matched = HIS.registry.byId(candidate.id);
      if (!matched) return { ok: false, error: 'The patient record match changed. Submit the form again to refresh it before linking.' };
    }
    return { ok: true, form: f, data: data, candidate: matched };
  }

  // PRIVACY: this page is public. Printing the name, the patient ID or even the last four digits of
  // the mobile would let anyone who knows a surname and a birthday confirm that a person is a
  // patient here — and would show an existing patient's details to whoever is filling in the form.
  // The screen says only that a record MAY match. The owner of the record can still link it, because
  // linking asks for the mobile number that is already on file.
  function offerLink(p) {
    DUP.patient = p;
    sayHtml("<b>A hospital record may already match this name and date of birth.</b>" +
      "<span class='pt-msg-sub'>If this is you, link your record: we check the mobile number on file before opening anything. " +
      'If it is someone else, continue and Registration will review the possible duplicate.</span>' +
      "<span class='pt-msg-act'><button type='button' class='pt-btn sm' data-dup='link'>This is me \u2014 link my record</button>" +
      "<button type='button' class='pt-btn sm ghost' data-dup='new'>This is not me \u2014 continue</button></span>");
  }

  function linkDuplicate() {
    var p = DUP.patient;
    if (!p) return;
    var checked = validateSignUp($('#pt-signup'), p);
    if (!checked.ok) { say(checked.error, 'bad'); return; }
    p = checked.candidate;
    var mobile = checked.data.mobile;
    if (digits(p.mobile) && digits(p.mobile) !== digits(mobile)) {
      say('The mobile number you entered does not match the one on that record. Registration has to ' +
        'verify you in person before it can be linked — bring a photo ID to the front desk.', 'bad');
      return;
    }
    if (HIS.registry.accountFor(p.id)) {
      say('That patient record already has a portal account. Use "Forgot password" on the sign-in screen, or ask registration.', 'bad');
      return;
    }
    finishSignUp(p, true);
  }

  function finishSignUp(patient, linked, registration, duplicate) {
    var f = new FormData($('#pt-signup'));
    var email = String(f.get('email') || '').trim().toLowerCase();
    var pw = String(f.get('password') || '');
    var created = HIS.store.transaction(function () {
    if (registration) {
      var made = HIS.registry.create(registration);
      if (!made.ok) return made;
      patient = made.patient;
    }
    var acct = HIS.accounts.create({
      email: email, name: patient.name, role: 'patient', dept: 'Patient', title: 'Patient',
      patientId: patient.id, password: pw
    });
    if (!acct.ok) return acct;

    A.append({
      who: patient.name, role: 'Patient',
      what: 'Portal account created \u2014 ' + email + (linked ? ' linked to ' + patient.id : ' with new record ' + patient.id),
      entity: 'patient:' + patient.id, before: null, after: 'active'
    });
    if (duplicate) A.append({ who: patient.name, role: 'Patient', what: 'Self-registered while a possible duplicate exists — ' + duplicate.id + ' (' + duplicate.name + ', born ' + duplicate.dob + '); registration to review', entity: 'patient:' + patient.id, before: null, after: 'needs review' });
    return { ok: true };
    });
    if (!created.ok) { say(created.error, 'bad'); return; }

    var r = HIS.auth.attempt(email, pw, true);
    if (!r.ok) { say('Your account was created, but sign-in could not be completed. ' + r.message + ' Sign in again when storage is available.', 'bad'); return; }
    setSubject(patient.id);
    $('#pt-signup').reset();
    DUP = { patient: null, ack: false };
    say('');
    location.hash = '#home';
  }

  function signUp(form) {
    say('');
    var checked = validateSignUp(form);
    if (!checked.ok) { say(checked.error); return; }
    var f = checked.form, data = checked.data;
    var email = data.email, first = data.first, middle = data.middle, last = data.last;
    var suffix = data.suffix, dob = data.dob, mobile = data.mobile;

    var hasId = $('#pt-hasid').checked;
    var patientId = String(f.get('pid') || '').trim().toUpperCase();
    var patient = null;

    if (hasId) {
      if (!patientId) { say('Enter your patient ID, or untick the box to register as a new patient.'); return; }
      patient = HIS.registry.byId(patientId);
      if (!patient) { say('No hospital record matches ' + patientId + '. Check the ID on your hospital card.'); return; }
      var sameLast = String(patient.last || '').toLowerCase() === last.toLowerCase();
      var sameDob = String(patient.dob || '') === dob;
      if (!sameLast || !sameDob) {
        say('The name and date of birth you entered do not match ' + patientId +
          '. Registration must verify you in person before this record can be linked.');
        return;
      }
      if (HIS.registry.accountFor(patient.id)) {
        say('That patient record already has a portal account. Use "Forgot password" or ask registration.');
        return;
      }
      finishSignUp(patient, true);
      return;
    }

    var dup = HIS.registry.duplicates({ last: last, dob: dob, mobile: mobile, name: [first, middle, last, suffix].filter(Boolean).join(' ') });
    if (dup.probable.length && !DUP.ack) { offerLink(dup.probable[0]); return; }

    var registration = {
      first: first, middle: middle, last: last,
      name: [first, middle, last, suffix].filter(Boolean).join(' '),
      dob: dob, mobile: mobile, email: email, type: 'Outpatient', status: 'Waiting',
      // A record created while a near-duplicate exists is flagged, not blocked: Registration sees
      // "needs attention" in the registry and decides. Blocking would strand a real patient whose
      // namesake is already on file.
      attention: !!dup.probable.length,
      createdBy: 'Patient self-registration'
    };
    finishSignUp(null, false, registration, dup.probable[0]);
  }

  // ---- recovery -------------------------------------------------------------------------------
  // A static site cannot send mail. The previous flow generated a 6-digit code in the page and
  // asked the user to retype it, which looked like verification and verified nothing. This version
  // states what it actually does.
  function stepTo(n) {
    $$('.pt-step').forEach(function (s) {
      var on = Number(s.dataset.step) === n;
      s.classList.toggle('on', on);
      if (on) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
  }
  function initForgot() {
    var send = $('#pt-send');
    if (!send) return;
    send.onclick = function () {
      var email = String($('#pt-recv').value || '').trim().toLowerCase();
      var err = $('#pt-f1err');
      err.textContent = '';
      if (!EMAIL.test(email)) { err.textContent = 'Enter a valid email address.'; return; }
      var acct = HIS.accounts.byEmail(email);
      stepTo(2);
      $('#pt-otp-demo').hidden = false;
      // Same wording either way: this page is public and must not disclose whether an account exists.
      $('#pt-otp-demo').innerHTML = '<b>No email is sent.</b> ' +
        'A password reset is performed by the Super Administrator from the Accounts screen. ' +
        (acct ? 'Ask them to reset the password for this address.' : 'Ask them to check the address on file.');
    };
    $('#pt-verify').onclick = function () {
      $('#pt-f2err').textContent = 'Verification codes are not sent from this environment, so this step cannot be completed.';
    };
    $('#pt-back-signin').onclick = function () { location.hash = '#signin'; };
  }

  // ---- boot -----------------------------------------------------------------------------------
  function boot() {
    // M5: delete the retired private portal store from any browser that still holds it. The
    // portal now authenticates against `mh_accounts`, so these keys are dead weight that would
    // otherwise keep a second, orphaned identity alive in storage.
    ['mh_portal_accounts', 'mh_portal_reset', 'mh_portal_session', 'mh_portal_session_tmp'].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) { /* blocked */ }
      try { sessionStorage.removeItem(k); } catch (e) { /* blocked */ }
    });

    // 2026-11-22: the correction box used to write `mh_profile_requests`, which no screen read.
    // Carry any request a visitor already sent into HIS.requests so it is not silently dropped.
    try {
      var legacy = HIS.store.get('mh_profile_requests', []);
      if (Array.isArray(legacy) && legacy.length) {
        HIS.store.transaction(function () {
          for (var i = 0; i < legacy.length; i++) {
            var r = legacy[i];
            if (!r || !r.patientId) continue;
            var migrated = HIS.requests.create({ patientId: r.patientId, accountId: r.accountId, text: (r.text || '') + ' (migrated request)' });
            if (!migrated.ok) return migrated;
          }
          HIS.store.remove('mh_profile_requests');
          return { ok: true };
        });
      }
    } catch (e) { /* nothing to migrate */ }

    var form = $('#pt-signin');
    if (form) form.onsubmit = function (e) { e.preventDefault(); signIn(form); };

    // Same show/hide control as the staff sign-in and the sign-up form.
    var siEye = $('#pt-si-eye');
    if (siEye) siEye.onclick = function () {
      var f = $('#pt-signin');
      var pwf = f ? f.querySelector('input[name=password]') : null;
      if (!pwf) return;
      var show = pwf.type === 'password';
      pwf.type = show ? 'text' : 'password';
      siEye.setAttribute('aria-pressed', show ? 'true' : 'false');
      siEye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      pwf.focus();
    };

    var su = $('#pt-signup');
    if (su) {
      su.onsubmit = function (e) { e.preventDefault(); signUp(su); };
      var hasid = $('#pt-hasid'), fields = $('#pt-idfields');
      var sync = function () {
        fields.hidden = !hasid.checked;
        $('#pt-link-help').textContent = hasid.checked
          ? 'We check the name and date of birth you entered against that record before linking it.'
          : 'We check your name and date of birth against the hospital record. New patient? Leave the box unticked and a record is created for you.';
      };
      hasid.onchange = sync; sync();
      // A message about the PREVIOUS submission must not sit under a form the patient has since
      // edited: it read as a live error about the new values.
      su.addEventListener('input', function () {
        if (!DUP.patient) say('');
        DUP.ack = false;
      });
      su.addEventListener('click', function (e) {
        var b = e.target.closest('[data-dup]');
        if (!b) return;
        e.preventDefault();
        if (b.dataset.dup === 'link') linkDuplicate();
        else { DUP.ack = true; signUp(su); }
      });
      var eye = $('#pt-pw-eye');
      if (eye) eye.onclick = function () {
        var pwf = $('#pt-pw');
        var show = pwf.type === 'password';
        pwf.type = show ? 'text' : 'password';
        eye.setAttribute('aria-pressed', show ? 'true' : 'false');
        eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        pwf.focus();
        try { pwf.setSelectionRange(pwf.value.length, pwf.value.length); } catch (e) { /* text inputs only */ }
      };
      var pw = $('#pt-pw');
      if (pw) pw.oninput = function () {
        var hint = $('#pt-pw-hint');
        hint.textContent = strong(pw.value) ? 'Password strength: acceptable.'
          : 'Use at least 12 characters, including letters and numbers.';
        hint.className = 'pt-hint ' + (strong(pw.value) ? 'strong' : 'weak');
      };
    }

    var fg = $('#pt-forgot');
    if (fg) fg.onclick = function () { location.hash = '#forgot'; stepTo(1); };
    initForgot();

    var out = $('#pt-signout');
    if (out) out.onclick = function () {
      if (HIS.auth.signOut().ok === false) return;
      try { sessionStorage.removeItem(SUBJECT); } catch (e) { /* private mode */ }
      location.hash = '#signin';
      if (form) form.reset();
    };

    var skip = $('.pt-skip');
    if (skip) skip.onclick = function (e) {
      e.preventDefault();
      var view = document.querySelector('.pt-view.on');
      var target = view && view.querySelector('[data-main-content]');
      if (!target) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    };

    window.addEventListener('hashchange', paint);
    $('#pt-stage').textContent='Loading your record…';
    HIS.sampleActivity.ready.then(function (result) {
      sampleReady=true; sampleError=result.ok ? null : result.error;
      paint();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
