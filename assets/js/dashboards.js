// Role-aware dashboard (M4). Addition (not in Figma) — the Figma dashboard is a single frame drawn
// for one user; the brief requires each of the 14 roles to have a meaningful home.
//
// DESIGN RULE: the visual grammar is unchanged. Same greeting (Outfit 45 at 81,105), same four KPI
// cards at (24 + 355i, 195), same two panels at (38,405) 873 wide and (991,405) 424 wide, same
// .card-h/.card-sub/.dr/.dhead/.si/.dot/.tl/.badge components. Only the CONTENT varies by role.
//
// DATA RULE: every number is derived from the demo stores (HIS.patients, HIS.appointments,
// HIS.billing, HIS.payroll, HIS.nursing, HIS.treatment, HIS.accounts, HIS.audit). Nothing is a
// hardcoded statistic, and where a module does not exist yet the card says so instead of inventing
// activity. See docs/DESIGN-LOCK.md §9.4 for the Figma placeholder values this replaces.
(function () {
  var esc = HIS.kit.esc;

  // ---- data helpers -------------------------------------------------------
  var patients = function () { return HIS.patients || []; };
  var appts = function () { return HIS.appointments || []; };
  var bills = function () { return ((HIS.billing || {}).bills) || []; };
  var emps = function () { return ((HIS.payroll || {}).emps) || []; };
  var staff = function () { return ((HIS.personnel || {}).emps) || []; };
  var nurses = function () { return ((HIS.nursing || {}).pts) || []; };
  var plans = function () { return ((HIS.treatment || {}).plans) || []; };
  var accts = function () { return HIS.accounts ? HIS.accounts.all() : []; };
  var audit = function () { return HIS.audit ? HIS.audit.list().slice().reverse() : []; };
  var depts = function () { return HIS.departments || []; };

  // M7: one money chain. Every dashboard figure comes from the ledger, like Billing and Reports.
  function paidOf(b) { return HIS.ledger.paidOf(b); }
  function money(n) { return HIS.format.money(n); }
  function count(list, fn) { return list.filter(fn).length; }
  function ptName(id) {
    var p = window.HIS.registry && HIS.registry.byId ? HIS.registry.byId(id) : null;
    return p ? p.name : (id || '—');
  }
  function first(name) { return String(name || '').replace(/^(Dr|Atty)\.\s*/i, '').split(' ')[0] || name; }

  // ---- renderers ----------------------------------------------------------
  // Shared flow layout: every status owns a cell, so it cannot cover the person's name.
  function tablePanel(cfg) {
    var headers = cfg.cols.map(function (c) { return "<span role='columnheader'>" + esc(c.t) + '</span>'; }).join('');
    var rows = cfg.rows.map(function (r) {
      var cells = r.cells.map(function (cell, i) {
        var label = esc(cfg.cols[i].t), content;
        if (i === 0) content = "<div class='who dc-who'><b>" + esc(cell[0]) + '</b><small>' + esc(cell[1] || '') + '</small>' + (r.prio ? "<span class='prio'>" + esc(r.prio) + ' \u00b7 priority</span>' : '') + '</div>';
        else if (Array.isArray(cell)) content = "<span class='badge dc-badge " + (cell[1] || 'off') + "'>" + esc(cell[0]) + '</span>';
        else content = "<span class='c'>" + esc(cell) + '</span>';
        return "<div class='dc-cell' role='cell' data-label='" + label + "'>" + content + '</div>';
      }).join('');
      return "<div class='dr dc-row' role='row'>" + cells + '</div>';
    }).join('');
    return "<section class='card-lg dc-table' style='--dc-cols:minmax(0,1.7fr) repeat(" + (cfg.cols.length - 1) + ",minmax(0,1fr))'>" +
      "<header class='dc-panel-head'><h2 class='card-h'>" + esc(cfg.title) + "</h2><p class='card-sub'>" + esc(cfg.sub) + '</p></header>' +
      (rows ? "<div role='table' aria-label='" + esc(cfg.title) + "'><div class='dhead dc-head' role='row'>" + headers + "</div><div role='rowgroup'>" + rows + '</div></div>' : "<p class='dc-empty'>" + esc(cfg.empty || 'No records yet') + '</p>') + '</section>';
  }

  function feedPanel(cfg) {
    var items = cfg.items.map(function (it) {
      return "<li class='dc-event'><div class='si'><div class='t'>" + esc(it.time) + '</div><b>' + esc(it.title) + '</b>' +
        (it.line1 ? '<small>' + esc(it.line1) + '</small>' : '') + (it.line2 ? '<small>' + esc(it.line2) + '</small>' : '') + (it.prio ? "<span class='prio'>" + esc(it.prio) + ' \u00b7 priority</span>' : '') + '</div>' +
        (it.status ? "<span class='badge " + (it.kind || 'off') + "'>" + esc(it.status) + '</span>' : '') + '</li>';
    }).join('');
    return "<section class='card-lg dc-feed'><header class='dc-panel-head'><h2 class='card-h'>" + esc(cfg.title) +
      "</h2><p class='card-sub'>" + esc(cfg.sub) + '</p></header>' + (items ? "<ol class='dc-events'>" + items + '</ol>' : "<p class='dc-empty'>" + esc(cfg.empty || 'No activity yet') + '</p>') + '</section>';
  }

  function kpiCards(list) {
    return list.slice(0, 4).map(function (k) {
      return "<div class='kpi'><div class='ic'>" + svg(k.icon, 24) + "</div><div class='tx'><div class='l'>" + esc(k.label) +
        "</div><div class='v'>" + esc(k.value) + "</div><div class='d'>" + esc(k.delta) + '</div></div></div>';
    }).join('');
  }

  // ---- per-role configuration --------------------------------------------
  // `greet` is the greeting line; `kpis` four cards; `table` the 873px panel; `feed` the 424px panel.
  function build(role, person) {
    var P = patients(), A = appts(), B = bills(), E = emps(), S = staff(), N = nurses(), T = plans();
    if (role === 'cashier') {
      var daily = HIS.ledger.cashierDailySummary((HIS.auth.account() || {}).id);
      return {
        greet: 'Cashier desk',
        kpis: [
          { label: 'My collections today', value: money(daily.collected), delta: daily.day + ' · Asia/Manila', icon: 'peso' },
          { label: 'My refunds today', value: money(daily.refunded), delta: daily.refunds + ' posted refund(s)', icon: 'receipt' },
          { label: 'My posted payments', value: String(daily.payments), delta: 'Today only · pending excluded', icon: 'check-circle' }
        ],
        table: {
          title: 'My posted activity today', sub: 'Payments and refunds shown separately. Legacy name-only rows are unattributed.',
          cols: [{ t: 'INVOICE' }, { t: 'KIND' }, { t: 'METHOD' }, { t: 'AMOUNT' }],
          rows: daily.transactions.slice().sort(function (a, b) { return new Date(b.confirmedAt || b.at) - new Date(a.confirmedAt || a.at); }).slice(0, 6).map(function (t) {
            return { cells: [[t.invoiceId, t.reference], t.kind === 'refund' ? 'Refund' : 'Payment', t.method, money(HIS.ledger.toPesos(t.amount))] };
          }), empty: 'No payments or refunds posted to your account today.'
        },
        feed: { title: 'Payment desk', sub: 'Client-side role simulation', items: [
          { time: 'Invoice lookup', title: 'Find the patient and invoice', line1: 'Search, record a payment, check a provider reference or download a receipt in Billing.' },
          { time: 'Finance hand-off', title: 'Coverage, corrections and refunds', line1: 'Refer these actions to Billing & Finance.' }
        ] }, action: { href: 'billing.html', label: 'Find invoice / record payment' }
      };
    }
    var billed = B.reduce(function (s, b) { return s + HIS.ledger.invoiceAmount(b); }, 0);
    var collected = B.reduce(function (s, b) { return s + paidOf(b); }, 0);
    var outstanding = B.reduce(function (s, b) { return s + Math.max(0, HIS.ledger.balanceOf(b)); }, 0);
    var balOf = function (b) { return HIS.ledger.balanceOf(b); };
    var openBills = B.filter(function (b) { return balOf(b) > 0.005; });
    var inpatients = count(P, function (p) { return p.type === 'Inpatient'; });
    var outpatients = count(P, function (p) { return p.type === 'Outpatient'; });
    var waiting = count(P, function (p) { return p.status === 'Waiting'; });
    var admitted = count(P, function (p) { return p.status === 'Admitted'; });
    var AUD = audit();
    var ACC = accts();

    switch (role) {
      case 'superadmin': {
        var activeAcc = count(ACC, function (a) { return a.status === 'active'; });
        return {
          greet: 'System overview',
          kpis: [
            { label: 'User accounts', value: String(ACC.length), delta: activeAcc + ' active \u00b7 ' + (ACC.length - activeAcc) + ' deactivated', icon: 'key' },
            { label: 'Audit entries', value: String(HIS.audit ? HIS.audit.list().length : 0), delta: AUD.length ? 'Latest ' + AUD[0].seq : 'No activity yet', icon: 'shield' },
            { label: 'Departments', value: String(depts().length), delta: 'Clinical and support', icon: 'branches' },
            { label: 'Open invoices', value: String(openBills.length), delta: money(outstanding) + ' outstanding', icon: 'receipt' }
          ],
          table: {
            title: 'Accounts by role', sub: 'Accounts and their current state',
            cols: [{ t: 'ACCOUNT', left: 20, w: 200 }, { t: 'ROLE', left: 240, w: 160 }, { t: 'DEPARTMENT', left: 420, w: 130 }, { t: 'STATUS', left: 570, w: 93 }, { t: 'LAST LOGIN', left: 700, w: 120 }],
            rows: ACC.slice(0, 6).map(function (a) {
              return { cells: [[a.name, a.email], (HIS.rbac.ROLES[a.role] || {}).short || a.role, a.dept || '\u2014', [a.status === 'active' ? 'Active' : 'Deactivated', a.status === 'active' ? 'ok' : 'off'], a.lastLogin ? new Date(a.lastLogin).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' }) : 'Never'] };
            }),
            empty: 'No accounts'
          },
          feed: {
            title: 'Recent activity', sub: 'Newest audit entries', icon: 'shield',
            items: AUD.slice(0, 4).map(function (r) {
              return { time: new Date(r.at).toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit', hour12: true }), title: r.who, line1: r.what, line2: r.role };
            }),
            empty: 'Actions you take appear here'
          }
        };
      }

      case 'registration':
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'Registered patients', value: String(P.length), delta: 'Complete demographic records', icon: 'users' },
            { label: 'Inpatients', value: String(inpatients), delta: 'Admission paperwork required', icon: 'bed' },
            { label: 'Outpatients', value: String(outpatients), delta: 'Same-day registration', icon: 'walk' },
            { label: 'Awaiting admission', value: String(waiting), delta: 'Bed or clearance pending', icon: 'clock' }
          ],
          table: {
            title: 'Recent registrations', sub: 'Six recent records · open the registry to search all patients',
            cols: [{ t: 'PATIENT', left: 20, w: 130 }, { t: 'TYPE', left: 151, w: 85 }, { t: 'DEPARTMENT', left: 283, w: 125 }, { t: 'DOCTOR', left: 440, w: 85 }, { t: 'TIME', left: 591, w: 85 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: P.slice().reverse().slice(0, 6).map(function (p) {
              return { prio: HIS.priority(p), cells: [[p.name, p.id + ' \u00b7 ' + (p.age == null ? 'Age not recorded' : p.age + ' yrs')], [p.type, HIS.statusClass[p.type]], p.dept, p.doctor, (String(p.registered || '').split('\u00b7')[1] || '').trim(), [p.status, HIS.statusClass[p.status]]] };
            }),
            empty: 'No patients registered'
          },
          feed: {
            title: 'Admission queue', sub: 'Patients waiting for a bed', icon: 'bed',
            items: P.filter(function (p) { return p.status === 'Waiting' || p.status === 'Admitted'; }).slice(0, 4).map(function (p) {
              return { prio: HIS.priority(p), time: p.id.replace('PT-', ''), title: p.name, line1: p.dept + ' \u00b7 ' + p.doctor, line2: p.type + ' \u00b7 ' + (p.age == null ? 'Age not recorded' : p.age + ' yrs'), status: p.status, kind: HIS.statusClass[p.status] || 'off' };
            }),
            empty: 'Nobody is waiting'
          }
        };

      case 'doctor': {
        var mine = P.filter(function (p) { return p.doctor === person.name; });
        return {
          greet: 'Welcome back, Dr. ' + first(person.name) + '!',
          kpis: [
            { label: 'My patients', value: String(mine.length), delta: mine.length ? 'Assigned to you' : 'No patients assigned', icon: 'users' },
            { label: 'In consultation', value: String(count(P, function (p) { return p.status === 'In Consultation'; })), delta: 'Across the clinic today', icon: 'clipboard-plus' },
            { label: 'Follow-ups due', value: String(count(T, function (t) { return /follow|review/i.test(t.sub || ''); })), delta: 'From treatment plans', icon: 'calendar-check' },
            { label: 'Plans active', value: String(T.length), delta: 'Treatment plans on file', icon: 'bag' }
          ],
          table: {
            title: 'Consultation queue', sub: 'Patients waiting to be seen',
            cols: [{ t: 'PATIENT', left: 20, w: 130 }, { t: 'TYPE', left: 151, w: 85 }, { t: 'DEPARTMENT', left: 283, w: 125 }, { t: 'DOCTOR', left: 440, w: 85 }, { t: 'TIME', left: 591, w: 85 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: P.map(function (p) {
              return { prio: HIS.priority(p), cells: [[p.name, p.id + ' \u00b7 ' + (p.age == null ? 'Age not recorded' : p.age + ' yrs')], [p.type, HIS.statusClass[p.type]], p.dept, p.doctor, (String(p.registered || '').split('\u00b7')[1] || '').trim(), [p.status, HIS.statusClass[p.status]]] };
            }),
            empty: 'The queue is empty'
          },
          feed: {
            title: "Today's schedule", sub: 'Your upcoming appointments', icon: 'calendar-check',
            items: (HIS.schedule || []).slice(0, 4).map(function (s) {
              return { time: s.time, title: s.name, line1: s.what, line2: s.doctor, status: s.status, kind: HIS.statusClass[s.status] || 'off' };
            }),
            empty: 'Nothing booked'
          }
        };
      }

      case 'nurse':
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'Assigned patients', value: String(N.length), delta: 'Across all wards', icon: 'users' },
            { label: 'Vitals due', value: String(N.length), delta: 'Next round on the ward board', icon: 'heart' },
            { label: 'Medications due', value: String(N.reduce(function (s, p) { return s + ((p.rec && p.rec.meds) || []).filter(function (m) { return /Due/i.test(m[1]); }).length; }, 0)), delta: 'Scheduled doses not yet given', icon: 'pill' },
            { label: 'Wards covered', value: String(new Set(N.map(function (p) { return p.ward; })).size), delta: 'Nursing assignments today', icon: 'bed' }
          ],
          table: {
            title: 'Assigned patients', sub: 'Ward, bed and next observation',
            cols: [{ t: 'PATIENT', left: 20, w: 170 }, { t: 'WARD', left: 200, w: 120 }, { t: 'BED', left: 330, w: 100 }, { t: 'NEXT VITALS', left: 440, w: 120 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: N.map(function (p) {
              var due = ((p.rec && p.rec.meds) || []).filter(function (m) { return /Due/i.test(m[1]); }).length;
              return { cells: [[p.name, p.id], p.ward, p.bed, p.next, [due ? due + ' meds due' : 'On track', due ? 'in' : 'ok']] };
            }),
            empty: 'No patients assigned'
          },
          feed: {
            title: 'Medication schedule', sub: 'Next doses on your shift', icon: 'pill',
            items: N.slice(0, 4).map(function (p) {
              return { time: p.next, title: p.name, line1: p.ward + ' \u00b7 ' + p.bed, line2: 'Next observation round', status: 'Due', kind: 'in' };
            }),
            empty: 'No doses scheduled'
          }
        };

      case 'pharmacist': {
        // Read the pharmacy store, not the treatment plans: the queue the pharmacist works from is
        // the prescription list, and stock is the batch table.
        var rxAll = HIS.pharmacy ? HIS.pharmacy.rx() : [];
        var rxPending = rxAll.filter(function (r) { return r.status === 'Pending'; });
        var rxReady = rxAll.filter(function (r) { return r.status === 'Verified' || r.status === 'Partial'; });
        var low = HIS.pharmacy ? HIS.pharmacy.lowStock() : [];
        var soon = HIS.pharmacy ? HIS.pharmacy.nearExpiry() : [];
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'To verify', value: String(rxPending.length), delta: 'Prescriptions waiting', icon: 'pill' },
            { label: 'Ready to dispense', value: String(rxReady.length), delta: 'Verified, not yet given', icon: 'bag' },
            { label: 'Low stock', value: String(low.length), delta: 'At or below reorder level', icon: 'branches' },
            { label: 'Expiring soon', value: String(soon.length), delta: 'Batches within 90 days', icon: 'clock' }
          ],
          table: {
            title: 'Dispensing queue', sub: 'Prescriptions in the order they were raised',
            cols: [{ t: 'PATIENT', left: 20, w: 170 }, { t: 'MEDICATION', left: 200, w: 240 }, { t: 'QUANTITY', left: 450, w: 150 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: rxAll.slice(0, 6).map(function (r) {
              return { cells: [[ptName(r.patientId), r.id], r.drug + (r.dosage ? ' \u00b7 ' + r.dosage : ''), r.qty + ' ' + r.unit, [r.status, r.status === 'Dispensed' ? 'ok' : (r.status === 'Rejected' ? 'off' : 'in')]] };
            }),
            empty: 'No prescriptions raised yet'
          },
          feed: {
            title: 'Stock watch', sub: 'Items at or below their reorder level', icon: 'bag',
            items: low.slice(0, 4).map(function (r) {
              return { time: r.qty + ' ' + r.unit, title: r.drug, line1: 'Reorder at ' + r.reorder + ' ' + r.unit, line2: r.expired ? r.expired + ' ' + r.unit + ' expired' : 'All batches in date' };
            }),
            empty: 'Every item is above its reorder level'
          }
        };
      }

      case 'lab': {
        // Every figure here is a count of laboratory records by status. The screen previously
        // reported treatment-plan procedures and printed "Not modelled yet" against the two cards
        // that matter most to this role; the module has existed since M6.
        var orders = HIS.lab ? HIS.lab.all() : [];
        var awaiting = orders.filter(function (o) { return o.status === 'Ordered'; });
        var running = orders.filter(function (o) { return o.status === 'Collected' || o.status === 'In Process'; });
        var toValidate = orders.filter(function (o) { return o.status === 'Resulted'; });
        var validated = orders.filter(function (o) { return o.status === 'Validated'; });
        var critical = orders.filter(function (o) { return o.result && o.result.flag === 'Critical' && !o.criticalAck && o.status !== 'Cancelled'; });
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'Awaiting collection', value: String(awaiting.length), delta: 'Specimen not yet taken', icon: 'clipboard-plus' },
            { label: 'In process', value: String(running.length), delta: 'Collected or running', icon: 'flask' },
            { label: 'Awaiting validation', value: String(toValidate.length), delta: 'Resulted, not released', icon: 'clock' },
            { label: 'Validated results', value: String(validated.length), delta: 'Released to the record', icon: 'check-circle' }
          ],
          table: {
            title: 'Laboratory orders', sub: 'Every order on file, newest first',
            cols: [{ t: 'PATIENT', left: 20, w: 170 }, { t: 'TEST', left: 200, w: 240 }, { t: 'PRIORITY', left: 450, w: 150 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: orders.slice(0, 6).map(function (o) {
              var kind = o.status === 'Validated' ? 'ok' : (o.status === 'Cancelled' ? 'off' : (o.status === 'Resulted' ? 'in' : 'warn'));
              return { cells: [[ptName(o.patientId), o.id], o.test, o.priority, [o.status, kind]] };
            }),
            empty: 'No laboratory orders on file'
          },
          feed: {
            title: 'Critical results', sub: 'Flagged on release, awaiting acknowledgement', icon: 'bell',
            items: critical.slice(0, 4).map(function (o) {
              return { time: o.result.value + ' ' + (o.result.unit || ''), title: o.test, line1: ptName(o.patientId), line2: 'Reference ' + (o.result.reference || '\u2014') };
            }),
            empty: critical.length ? '' : 'No critical result is waiting for acknowledgement'
          }
        };
      }

      case 'finance': {
        var rate = billed ? Math.round((collected / billed) * 100) : 0;
        var byType = {};
        B.forEach(function (b) { var k = b.type || 'Unspecified'; byType[k] = byType[k] || { n: 0, billed: 0, paid: 0, covered: 0, balance: 0 }; byType[k].n++; byType[k].billed += HIS.ledger.invoiceAmount(b); byType[k].paid += paidOf(b); byType[k].covered += HIS.ledger.coveredOf(b); byType[k].balance += Math.max(0, balOf(b)); });
        return {
          greet: 'Financial overview',
          kpis: [
            { label: 'Total billed', value: money(billed), delta: B.length + ' invoices in the ledger', icon: 'receipt' },
            { label: 'Collected', value: money(collected), delta: rate + '% collection rate', icon: 'peso' },
            { label: 'Outstanding', value: money(outstanding), delta: openBills.length + ' invoices open', icon: 'clock' },
            { label: 'Average invoice', value: money(B.length ? billed / B.length : 0), delta: 'Per invoice', icon: 'chart' }
          ],
          table: {
            title: 'Collection by invoice type', sub: 'Balance is after payments, coverage and discounts.',
            cols: [{ t: 'TYPE', left: 20, w: 200 }, { t: 'COUNT', left: 240, w: 100 }, { t: 'BILLED', left: 360, w: 130 }, { t: 'COLLECTED', left: 500, w: 130 }, { t: 'COVERAGE', left: 620, w: 120 }, { t: 'BALANCE', left: 740, w: 120 }],
            rows: Object.keys(byType).map(function (k) {
              var t = byType[k];
              return { cells: [[k, t.n + ' invoices'], String(t.n), money(t.billed), money(t.paid), money(t.covered), money(t.balance)] };
            }),
            empty: 'No invoices on file'
          },
          feed: {
            title: 'Reconciliation', sub: 'Largest open balances', icon: 'chart',
            items: openBills.slice(0, 4).map(function (b) {
              return { time: money(balOf(b)), title: b.name, line1: b.id + ' \u00b7 ' + b.dept, line2: b.date, status: 'Open', kind: 'in' };
            }),
            empty: 'Everything is settled'
          }
        };
      }

      case 'hr': {
        // HR sees attendance and personnel only. Salary, deductions and payslips belong to Accounting,
        // so nothing on this screen reads the payroll module.
        var hrAP = window.HIS.attendancePeriod;
        var hrUnapproved = hrAP && hrAP.unapproved ? hrAP.unapproved() : [];
        var hrVerified = hrAP && hrAP.isVerified ? hrAP.isVerified(hrAP.active().id) : false;
        var hrActive = count(S, function (s) { return s.status === 'Active'; });
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'Headcount', value: String(S.length), delta: hrActive + ' active staff', icon: 'users' },
            { label: 'Cut-off', value: hrVerified ? 'Verified' : 'Open', delta: hrVerified ? 'Submitted to Accounting' : 'Waiting for your verification', icon: 'check-circle' },
            { label: 'Timesheets to review', value: String(hrUnapproved.length), delta: hrUnapproved.length ? 'Blocking payroll' : 'Nothing blocking payroll', icon: 'clipboard-plus' },
            { label: 'Departments', value: String(new Set(S.map(function (s) { return s.dept; })).size), delta: 'With staff on file', icon: 'branches' }
          ],
          table: {
            title: 'Staff', sub: 'Personnel and attendance. Salary and payslips are not shown to HR.',
            cols: [{ t: 'EMPLOYEE', left: 20, w: 210 }, { t: 'ROLE', left: 240, w: 190 }, { t: 'DEPARTMENT', left: 440, w: 150 }, { t: 'STATUS', left: 600, w: 110 }],
            rows: S.map(function (e) {
              return { cells: [[e.name, e.id], e.role, e.dept, [e.status || 'Active', e.status === 'Inactive' ? 'off' : 'ok']] };
            }),
            empty: 'No staff on file'
          },
          feed: {
            title: 'Attendance to verify', sub: 'Timesheets still open for this cut-off', icon: 'clipboard-plus',
            items: hrUnapproved.slice(0, 4).map(function (e) {
              return { time: (e.id || '').replace('EMP-', ''), title: e.name || e.id, line1: (e.dept || '') + ' · ' + (e.role || ''), line2: 'Timesheet not yet verified', status: 'Open', kind: 'in' };
            }),
            empty: 'Every timesheet for this cut-off is verified'
          }
        };
      }

      case 'accounting': {
        // Accounting had no case, and the switch returns null for an unknown role, so this account
        // landed on a blank dashboard. It reads the cut-off and the run straight from the store,
        // because dashboard.html does not load the payroll modules.
        var accAp = window.HIS.store ? HIS.store.get(HIS.store.KEY.attendancePeriod, null) : null;
        var accRuns = window.HIS.store ? HIS.store.get(HIS.store.KEY.payrollRuns, null) : null;
        var accList = accRuns && Array.isArray(accRuns.runs) ? accRuns.runs : [];
        var accPid = accAp && accAp.activePeriodId ? accAp.activePeriodId : null;
        var accPeriod = accAp && Array.isArray(accAp.periods) ? (accAp.periods.filter(function (p) { return p.id === accPid; })[0] || null) : null;
        var accRun = accList.filter(function (r) { return r.periodId === accPid; })[0] || accList[accList.length - 1] || null;
        var verified = !!(accPeriod && accPeriod.verified);
        var lines = accRun && Array.isArray(accRun.lines) ? accRun.lines : [];
        var num = function (v) { return Number(v) || 0; };
        var sumOf = function (k) { return lines.reduce(function (t, l) { return t + num(l[k]); }, 0); };
        var net = accRun && accRun.totals ? num(accRun.totals.net) : sumOf('net');
        var gross = accRun && accRun.totals ? num(accRun.totals.gross || accRun.totals.earnings) : sumOf('gross');
        var ded = accRun && accRun.totals ? num(accRun.totals.deductions) : sumOf('deductions');
        var LAB = { draft: 'Draft', reviewed: 'For approval', approved: 'Approved', released: 'Released' };
        var runStatus = accRun ? (LAB[accRun.status] || accRun.status) : 'No run yet';
        var empOf = function (id) { return E.filter(function (e) { return e.id === id; })[0] || null; };
        var pendingPay = lines.filter(function (l) { return l.status !== 'Paid'; }).length;
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'Cut-off', value: verified ? 'Verified' : 'Not verified', delta: verified ? 'Submitted by HR' : 'Waiting on HR', icon: 'check-circle' },
            { label: 'Payroll run', value: runStatus, delta: accRun ? accRun.id + ' \u00b7 v' + accRun.version : 'Nothing computed yet', icon: 'peso' },
            { label: 'Net payroll', value: money(net), delta: lines.length + ' payslip line' + (lines.length === 1 ? '' : 's'), icon: 'peso' },
            { label: 'Deductions', value: money(ded), delta: 'Tax + employee contributions', icon: 'receipt' }
          ],
          table: {
            title: 'Payslips', sub: 'What each employee is paid for this cut-off',
            cols: [{ t: 'EMPLOYEE', left: 20, w: 210 }, { t: 'DEPARTMENT', left: 240, w: 160 }, { t: 'NET PAY', left: 410, w: 120 }, { t: 'STATUS', left: 545, w: 110 }],
            rows: lines.map(function (l) {
              var e = empOf(l.employeeId) || {};
              return { cells: [[e.name || l.name || l.employeeId, l.employeeId], e.dept || '\u2014', money(l.net), [l.status || 'Pending', (l.status === 'Paid' ? 'ok' : 'in')]] };
            }),
            empty: verified ? 'Nothing computed for this cut-off yet' : 'HR has not verified this cut-off'
          },
          feed: {
            title: 'Before release', sub: verified ? 'What still stands between this run and payslips' : 'HR must verify the cut-off first', icon: 'shield',
            items: verified
              ? lines.filter(function (l) { return l.status !== 'Paid'; }).slice(0, 4).map(function (l) {
                  var e = empOf(l.employeeId) || {};
                  return { time: (l.employeeId || '').replace('EMP-', ''), title: e.name || l.employeeId, line1: e.dept || '', line2: money(l.net) + ' net', status: l.status || 'Pending', kind: 'in' };
                })
              : [{ time: 'HR', title: 'Attendance not verified', line1: 'The cut-off is open', line2: 'Accounting cannot compute it', status: 'Blocked', kind: 'off' }],
            empty: 'Nothing outstanding \u00b7 ' + pendingPay + ' payment(s) still to process'
          }
        };
      }

      case 'depthead': {
        var myDept = person.dept;
        var d = depts().filter(function (x) { return x.name === myDept; })[0] || depts()[0] || {};
        var deptStaff = S.filter(function (s) { return s.dept === myDept; });
        var deptPts = P.filter(function (p) { return p.dept === myDept; });
        return {
          greet: 'Welcome back, Dr. ' + first(person.name) + '!',
          kpis: [
            { label: 'Department', value: myDept || '\u2014', delta: (d.head || 'No head assigned'), icon: 'branches' },
            { label: 'Patients today', value: String(deptPts.length), delta: 'Registered in this department', icon: 'users' },
            { label: 'Staff on file', value: String(deptStaff.length), delta: (d.doctors || 0) + ' doctors \u00b7 ' + (d.nurses || 0) + ' nurses', icon: 'id' },
            { label: 'Bed occupancy', value: (d.pct != null ? d.pct + '%' : '\u2014'), delta: (d.occ || 0) + ' of ' + (d.beds || 0) + ' beds', icon: 'bed' }
          ],
          table: {
            title: 'Department staff', sub: 'People reporting into ' + (myDept || 'this department'),
            cols: [{ t: 'EMPLOYEE', left: 20, w: 170 }, { t: 'ROLE', left: 200, w: 170 }, { t: 'DEPARTMENT', left: 380, w: 130 }, { t: 'JOINED', left: 520, w: 110 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: deptStaff.map(function (s) {
              return { cells: [[s.name, s.id], s.role, s.dept, s.joined || '\u2014', [s.status, s.status === 'Active' ? 'ok' : 'off']] };
            }),
            empty: 'No staff in this department'
          },
          feed: {
            title: 'Department workload', sub: 'Patients by status', icon: 'chart',
            items: deptPts.slice(0, 4).map(function (p) {
              return { prio: HIS.priority(p), time: p.id.replace('PT-', ''), title: p.name, line1: p.doctor, line2: p.type + ' \u00b7 ' + (p.age == null ? 'Age not recorded' : p.age + ' yrs'), status: p.status, kind: HIS.statusClass[p.status] || 'off' };
            }),
            empty: 'No patients in this department'
          }
        };
      }

      case 'auditor': {
        var kinds = { financial: 0, clinical: 0, admin: 0 };
        AUD.forEach(function (r) {
          var s = (r.what || '').toLowerCase(), e = (r.entity || '').toLowerCase();
          if (e.indexOf('bill') > -1 || e.indexOf('account') > -1 || s.indexOf('payment') > -1) kinds.financial++;
          else if (e.indexOf('patient') > -1 || e.indexOf('consult') > -1) kinds.clinical++;
          else kinds.admin++;
        });
        return {
          greet: 'Compliance overview',
          kpis: [
            { label: 'Audit entries', value: String(AUD.length), delta: AUD.length ? 'Newest #' + AUD[0].seq : 'Nothing recorded yet', icon: 'shield' },
            { label: 'Financial changes', value: String(kinds.financial), delta: 'Payments and accounts', icon: 'receipt' },
            { label: 'Clinical changes', value: String(kinds.clinical), delta: 'Patient and consultation records', icon: 'clipboard-plus' },
            { label: 'Administrative', value: String(kinds.admin), delta: 'Sessions and configuration', icon: 'id' }
          ],
          table: {
            title: 'Recent activity', sub: 'Newest first, read-only',
            cols: [{ t: '#', left: 20, w: 50 }, { t: 'WHO', left: 80, w: 150 }, { t: 'ROLE', left: 240, w: 150 }, { t: 'ACTION', left: 400, w: 300 }, { t: 'WHEN', left: 712, w: 120 }],
            rows: AUD.slice(0, 6).map(function (r) {
              return { cells: [[r.who, '#' + r.seq], r.role, r.what, new Date(r.at).toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })] };
            }),
            empty: 'No audit entries yet'
          },
          feed: {
            title: 'Change trail', sub: 'Before \u2192 after', icon: 'shield',
            items: AUD.slice(0, 4).map(function (r) {
              return { time: '#' + r.seq, title: r.who, line1: r.what, line2: (r.before == null ? '\u2014' : r.before) + ' \u2192 ' + (r.after == null ? '\u2014' : r.after), status: 'Logged', kind: 'ok' };
            }),
            empty: 'Nothing recorded yet'
          }
        };
      }

      case 'patient': {
        var pid = (HIS.auth.account() || {}).patientId;
        var me = P.filter(function (p) { return p.id === pid; })[0] || {};
        var myBills = B.filter(function (b) { return b.pt === pid; });
        var owed = myBills.reduce(function (s, b) { return s + HIS.ledger.balanceOf(b); }, 0);
        return {
          greet: 'Welcome back, ' + first(person.name) + '!',
          kpis: [
            { label: 'My patient ID', value: pid || '\u2014', delta: me.dept || 'Not linked', icon: 'id' },
            { label: 'Appointments', value: String(A.length), delta: 'Scheduled visits', icon: 'calendar-check' },
            { label: 'Balance due', value: money(owed), delta: myBills.length + ' statement(s) on file', icon: 'receipt' },
            { label: 'Status', value: me.status || '\u2014', delta: me.type || 'Patient record', icon: 'heart' }
          ],
          table: {
            title: 'My appointments', sub: 'Scheduled and completed visits',
            cols: [{ t: 'WHEN', left: 20, w: 170 }, { t: 'TYPE', left: 200, w: 200 }, { t: 'DOCTOR', left: 420, w: 180 }, { t: 'STATUS', left: 712, w: 85 }],
            rows: A.map(function (a) {
              return { cells: [[a.patient, a.when], a.kind, a.doctor, [a.status, HIS.statusClass[a.status] || 'off']] };
            }),
            empty: 'No appointments booked'
          },
          feed: {
            title: 'My billing', sub: 'Statements and balances', icon: 'receipt',
            items: myBills.map(function (b) {
              var p = paidOf(b), balance = balOf(b), settled = balance <= 0.005;
              return { time: money(Math.max(0, balance)), title: b.id, line1: b.date, line2: 'Payments ' + money(p) + ' · Coverage and discounts ' + money(HIS.ledger.coveredOf(b)) + ' · Total charges ' + money(HIS.ledger.invoiceAmount(b)), status: settled ? 'Settled' : 'Balance', kind: settled ? 'ok' : 'in' };
            }),
            empty: 'No statements on file'
          }
        };
      }

      default:
        return null;
    }
  }

  // ---- mount --------------------------------------------------------------
  var role = HIS.rbac.key();
  var person = HIS.rbac.person();
  var cfg = build(role, person);
  var stage = document.querySelector('.stage');

  if (!cfg) {
    stage.innerHTML = "<h1 class='dash-title'>Dashboard</h1>";
    return;
  }
  stage.classList.add('dc-page');
  if (role === 'cashier') {
    stage.classList.add('dc-cashier');
    var financeCss = document.createElement('link'); financeCss.rel = 'stylesheet'; financeCss.href = 'assets/css/finance-tasks.css'; document.head.appendChild(financeCss);
  }
  stage.innerHTML =
    "<header class='dc-page-head'><h1 class='dash-title' id='welcome'>" + esc(cfg.greet) + "</h1><p>Your work queue and recent activity, in one place.</p></header>" +
    (cfg.action ? "<p><a class='dc-primary-action' href='" + cfg.action.href + "'>" + esc(cfg.action.label) + '</a></p>' : role === 'registration' ? "<p><a href='registration.html'>Open patient registry</a></p>" : '') +
    "<div id='kpis' class='dc-summary'>" + kpiCards(cfg.kpis) + '</div>' +
    "<div class='dc-workspace'>" + tablePanel(cfg.table) + feedPanel(cfg.feed) + '</div>';
})();