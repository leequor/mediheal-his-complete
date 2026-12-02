// Billing: ONE template (Figma 351:847) + state frames 2064:* as JS states.
// Status menu (2064:3033) and Date menu (2064:4484) are dropdowns; Record payment (2064:1712), Coverage and discounts (2064:2160) and Final statement (2064:5115) open via the 'bl:open' event handled by billing-modal.js.
// Additions (not in Figma): bill selection, live search, Inpatient/Outpatient tabs (tab frames 2064:2611..2613 have no reactions).
// Download opens the Figma "Download invoice" state (2064:5560) which saves a real PDF (billing-modal.js + pdf.js); it no longer calls window.print().
(async function () {
  var sampleResult = HIS.sampleActivity ? await HIS.sampleActivity.ready : {ok:true};
  var B = HIS.billing, stage = document.getElementById('stage');
  var isCashier = HIS.rbac.key() === 'cashier';
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'assets/css/finance-tasks.css'; document.head.appendChild(css);
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var peso = function (n) { return HIS.ledger.peso(n); };
  var num = function (n) { return Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var st = { tab: 'All', status: 'All', date: 'Any time', q: '', sel: B.bills[0].id, menu: '' };
  HIS.blState = st;
  var STATUSES = ['All', 'Paid', 'Partial', 'Pending'];
  var DATES = ['Any time', 'Today', 'Last 7 days'];
  // Invoice-date filters use the site's labeled sample day. Collections use the live Manila posting day.
  var TODAY = new Date('Aug 31, 2026');
  var svg = function (p, w) { return "<svg width='" + w + "' height='" + w + "' viewBox='0 0 24 24' fill='none' stroke='#152d47' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>" + p + '</svg>'; };
  var SEARCH = "<svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='#9aa6b3' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><circle cx='11' cy='11' r='7'/><path d='m20 20-3.5-3.5'/></svg>";
  var DL = svg("<path d='M12 3v12M7 10l5 5 5-5M5 21h14'/>", 15);
  var pill = function (s) { return "<span class='bl-pill " + s + "'>" + s + '</span>'; };

  function shell() {
    var h = "<div class='bl-page-head'><div><h1 class='bl-title'>Billing</h1><p class='bl-sub'>Patient accounts, payments and statements of account</p></div><div class='bl-search'>" + SEARCH + "<input id='blq' placeholder='Search patient or invoice number' aria-label='Search patient or invoice number'></div></div>";
    if (isCashier) h += "<section id='bl-own-summary' class='bl-own-summary' aria-label='My daily collections'></section>";
    else {
    h += "<div class='bl-stats' aria-label='Hospital billing overview'>";
    // M7: the KPI strip is DERIVED from the ledger, not from the Figma sample text.
    // The frame's placeholder figures (482K / 395K / 87K / 12) had no relationship to the four
    // invoices underneath them — the invoices total 160,860. Every figure here comes from
    // HIS.ledger.totals(), which sums the same invoice rows and the same transactions that
    // Reports, Finance and the patient portal read.
    var t = HIS.ledger.totals();
    var stats = [
      ['Total billed · all patients', peso(t.billed), ''],
      ['Payments received', peso(t.collected), 'g'],
      ['Unpaid balance · all patients', peso(t.outstanding), ''],
      // "Bills today" was Figma sample data (12). No invoice is dated Aug 31 in the demo ledger,
      // so the label now describes what the number actually counts.
      ['Invoices on file', String(t.invoices), '']
    ];
    stats.forEach(function (s) { h += "<div class='bl-stat'><span class='l'>" + s[0] + "</span><span class='n " + s[2] + "'>" + s[1] + '</span></div>'; });
    h += '</div>';
    }
    h += "<div class='bl-workspace'><aside class='bl-directory' aria-label='Patient invoices'><h2 class='bl-lab'>Patient invoices</h2><p class='bl-directory-note'>Unpaid invoices first, then invoice date.</p><div class='bl-tabs' role='group' aria-label='Invoice type'>";
    ['All', 'Inpatient', 'Outpatient'].forEach(function (tab) { h += "<button class='bl-tab' data-tab='" + tab + "'>" + tab + '</button>'; });
    h += "</div><div class='bl-filters'><button class='bl-flt' id='blst' aria-expanded='false'></button><button class='bl-flt' id='bldt' aria-expanded='false'></button></div>";
    h += "<div id='bllist'></div><div id='blmenu'></div></aside><div id='blinv'></div></div>";
    stage.innerHTML = h;
    ownSummary();
  }

  function ownSummary() {
    var el = document.getElementById('bl-own-summary'); if (!el) return;
    var t = HIS.ledger.cashierDailySummary((HIS.auth.account() || {}).id);
    el.innerHTML = "<div><h2>My collections today</h2><strong>" + peso(t.collected) + "</strong></div><p>" + esc(t.day) + " · Asia/Manila<br>" + t.payments + " posted payment(s) · Refunds: " + peso(t.refunded) + " (" + t.refunds + ")</p><p>Only payments posted to your account today.<br>Pending electronic payments are excluded.</p>";
  }

  function daysAgo(s) { return Math.round((TODAY - new Date(s)) / 864e5); }
  // Status is derived from the transaction ledger so a filter can never disagree with the totals.
  function statusOf(b) { return HIS.ledger.statusOf(b); }
  function visible() {
    return B.bills.filter(function (b) {
      var d = daysAgo(b.date);
      return (st.tab === 'All' || b.type === st.tab) && (st.status === 'All' || statusOf(b) === st.status) &&
        (st.date === 'Any time' || (st.date === 'Today' ? d === 0 : (d >= 0 && d < 7))) &&
        (!st.q || (b.name + ' ' + b.full + ' ' + b.id + ' ' + b.pt + ' ' + b.dept).toLowerCase().indexOf(st.q) > -1);
    }).sort(function (a, b) { return (HIS.ledger.balanceOf(a) > 0 ? 0 : 1) - (HIS.ledger.balanceOf(b) > 0 ? 0 : 1) || new Date(a.date) - new Date(b.date); });
  }

  // Dropdown panels: Figma 2064:3236 (Status, frame-local (32,422) 170x152 r12); Date panel (190,422) 170x118 ESTIMATED from the export 2064:4484.
  function menu() {
    document.getElementById('blst').setAttribute('aria-expanded', st.menu === 'status' ? 'true' : 'false');
    document.getElementById('bldt').setAttribute('aria-expanded', st.menu === 'date' ? 'true' : 'false');
    var m = document.getElementById('blmenu');
    if (!st.menu) { m.innerHTML = ''; return; }
    var isS = st.menu === 'status', opts = isS ? STATUSES : DATES, cur = isS ? st.status : st.date;
    var h = "<div class='bl-mlayer' data-close='1'></div><div class='bl-menu " + (isS ? 'status' : 'date') + "'>";
    opts.forEach(function (o) { h += "<button class='bl-opt" + (o === cur ? ' on' : '') + "' data-opt='" + o + "'>" + (isS && o === 'All' ? 'All statuses' : o) + '</button>'; });
    m.innerHTML = h + '</div>';
  }

  function list() {
    var focusedRow = document.activeElement && document.activeElement.closest('.bl-row');
    var focusedId = focusedRow ? focusedRow.dataset.id : null;
    var v = visible();
    if (v.length && !v.some(function (b) { return b.id === st.sel; })) st.sel = v[0].id;
    stage.querySelectorAll('.bl-tab').forEach(function (t) { t.classList.toggle('on', t.dataset.tab === st.tab); t.setAttribute('aria-pressed', t.dataset.tab === st.tab ? 'true' : 'false'); });
    document.getElementById('blst').textContent = 'Status: ' + st.status + '  \u25be';
    document.getElementById('bldt').textContent = 'Date: ' + st.date + '  \u25be';
    document.getElementById('blst').setAttribute('aria-expanded', st.menu === 'status' ? 'true' : 'false');
    document.getElementById('bldt').setAttribute('aria-expanded', st.menu === 'date' ? 'true' : 'false');
    var h = '';
    v.forEach(function (b, i) {
      var due = HIS.ledger.balanceOf(b);
      h += "<button type='button' class='bl-row" + (b.id === st.sel ? ' on' : '') + "' data-id='" + b.id + "' aria-pressed='" + (b.id === st.sel) + "'><span class='nm'>" + esc(b.name) + "</span><span class='m1'>" + b.id + ' \u00b7 ' + b.pt + "</span><span class='m2'>" + esc(b.dept) + ' \u00b7 ' + b.date + "</span><span class='bp'>" + pill(statusOf(b)) + "</span><span class='am'>" + peso(Math.max(0, due)) + " <small>due</small></span></button>";
    });
    if (!v.length) h = "<div class='bl-none'>No bills match</div>";
    document.getElementById('bllist').innerHTML = h;
    invoice(v.length ? B.bills.filter(function (b) { return b.id === st.sel; })[0] : null);
    menu();
    if (focusedId) stage.querySelectorAll('.bl-row').forEach(function (row) {
      if (row.dataset.id === focusedId) row.focus({ preventScroll: true });
    });
  }

  function invoice(b) {
    var el = document.getElementById('blinv');
    if (!b) { el.innerHTML = "<div class='bl-empty'><h2>No matching invoices</h2><p>Try another patient name, invoice number or filter.</p></div>"; return; }
    var items = b.items, sub, vat, total = HIS.ledger.invoiceAmount(b);
    var charges = (window.HIS.charges ? HIS.charges.forInvoice(b.id) : []).filter(function (c) { return c.status !== 'void'; });
    var chargeTotal = charges.reduce(function (t, c) { return t + c.amount; }, 0);
    // M7: paid and balance come from the transaction ledger (HIS.ledger), never from a stored
    // field on the invoice. (An earlier note claimed the payment modal still wrote `b.paid` for
    // backwards compatibility; nothing writes it any more, so the only reader left is the seeded
    // opening balance in ledger.js. Do not add a writer back.)
    var paid = HIS.ledger.paidOf(b), bal = HIS.ledger.balanceOf(b), status = HIS.ledger.statusOf(b);
    var covered = HIS.ledger.coveredOf(b);
    // Subtotal and VAT describe the INVOICE, so they are derived from the invoice's own amount, never
    // from the total (which already includes charges raised afterwards). Deriving from the total made
    // the screen show base + charges twice: 580 + 70 + 650 over a grand total of 650.
    var base = HIS.ledger.toPesos(HIS.ledger.toCentavos(b.amount)) || 0;
    if (items) { sub = b.subtotal; vat = b.vat; } else { sub = Math.round(base / 1.12); vat = Math.round((base - sub) * 100) / 100; }
    var h = "<section class='bl-inv'><div class='bl-ih'><span class='t'>Invoice " + b.id + "</span><span class='m'>" + esc(b.full) + ' \u00b7 ' + b.pt + ' \u00b7 ' + esc(b.dept) + "</span><span class='d'>" + b.date + "</span><span class='bp'>" + pill(status) + '</span></div>';
    h += "<div class='bill-due" + (bal <= 0 ? ' settled' : '') + "'><div><span class='due-label'>Total amount due</span><strong class='due-value'>" + peso(Math.max(0, bal)) + "</strong><p>" + (bal < 0 ? 'No payment due. Account credit: ' + peso(-bal) + '.' : bal === 0 ? 'No payment due. This invoice is fully settled.' : 'Remaining amount to pay after recorded payments, coverage and discounts.') + "</p></div><span class='due-status'>" + (bal <= 0 ? 'Settled' : 'For this invoice') + "</span></div><div class='bl-act bl-next-action'>" + (HIS.rbac.can('payment') && bal > 0 ? "<button class='bl-btn' data-modal='pay'>Record payment</button>" : '') + "<button class='bl-btn' data-act='dl'>" + DL + "Download</button><button class='bl-btn' data-modal='fin'>Final statement</button></div><p class='bl-payment-note'>Cash posts immediately. Electronic payments await provider-reference verification. Coverage, corrections and refunds require Billing &amp; Finance.</p>" + (HIS.rbac.can('coverage') ? "<div class='bl-finance-actions'><button class='bl-btn' data-modal='cov'>Coverage and discounts</button></div>" : '') + "<details class='bl-statement'><summary>Statement breakdown <span>Charges, coverage and payments</span></summary><div class='bl-detail-head'><h2>Statement breakdown</h2><span>All amounts in Philippine pesos (PHP)</span></div>";
    h += "<div class='bl-tb'><div class='bl-tr h'><span class='c1'>Description</span><span class='c2'>Qty</span><span class='c3'>Rate (\u20b1)</span><span class='c4'>Amount</span></div>";
    if (items) items.forEach(function (r) { h += "<div class='bl-tr'><span class='c1'>" + esc(r[0]) + "</span><span class='c2'>" + r[1] + "</span><span class='c3'>" + num(r[2]) + "</span><span class='c4'>" + num(r[3]) + '</span></div>'; });
    else h += "<div class='bl-tr'><span class='c1' style='color:#8a97a6'>Itemised lines are not recorded for this invoice</span><span class='c2'>1</span><span class='c3'>" + num(sub) + "</span><span class='c4'>" + num(sub) + '</span></div>';
    // Charges raised by clinical modules, each naming the module it came from.
    charges.forEach(function (c) {
      h += "<div class='bl-tr'><span class='c1'>" + esc(c.description) + ' \u00b7 ' + esc(c.sourceLabel) +
        "</span><span class='c2'>" + c.qty + "</span><span class='c3'>" + num(c.unitPrice) + "</span><span class='c4'>" + num(c.amount) + '</span></div>';
    });
    h += "</div><div class='bl-tot'><div><span>Subtotal</span><b>" + peso(sub) + "</b></div><div><span>VAT (12%)</span><b>" + peso(vat) + "</b></div>" +
      (chargeTotal > 0 ? "<div><span>Charges raised (" + charges.length + ")</span><b>" + peso(chargeTotal) + "</b></div>" : '') +
      "<div class='gt'><span>Total charges</span><b>" + peso(total) + "</b></div>" +
      (covered > 0 ? "<div class='pd'><span>Less: coverage and discounts</span><b>−" + peso(covered) + '</b></div>' : '') +
      "<div class='pd'><span>Less: payments received</span><b>−" + peso(paid) + "</b></div><div class='bd'><span>" + (bal < 0 ? 'Account credit' : 'Total amount due') + "</span><b>" + peso(Math.abs(bal)) + '</b></div></div>';
    h += "</details><section class='bl-payment-history' aria-label='Invoice payment activity'><h2>Payment activity</h2><p>Provider references must be checked before an electronic payment is posted.</p>";
    var tx = HIS.ledger.forInvoice(b.id).filter(function (t) { return t.kind === 'payment' || t.kind === 'refund'; }).slice().reverse();
    h += tx.length ? "<ul>" + tx.map(function (t) {
      return "<li><div><b>" + peso(HIS.ledger.toPesos(t.amount)) + " · " + esc(t.method) + "</b><span>" + esc(t.reference) + " · " + esc(t.kind) + " · " + esc(t.status) + "</span></div>" +
        (t.status === 'pending' && HIS.rbac.can('verifyPayment') ? "<button class='bl-btn' data-verify='" + esc(t.id) + "'>Verify provider reference</button>" : '') +
        (t.status === 'posted' && t.kind === 'payment' ? "<button class='bl-btn' data-receipt='" + esc(t.id) + "'>Download receipt</button>" : '') + "</li>";
    }).join('') + "</ul>" : "<p>No payments recorded for this invoice.</p>";
    h += "</section></section>";
    el.innerHTML = h;
  }

  var tipT;
  function tip(t) { var o = document.querySelector('.bl-tip'); if (o) o.remove(); var d = document.createElement('div'); d.className = 'bl-tip'; d.textContent = t; document.body.appendChild(d); clearTimeout(tipT); tipT = setTimeout(function () { d.remove(); }, 2200); }

  shell(); list();
  stage.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { st.menu = ''; menu(); return; }
    var o = e.target.closest('.bl-opt');
    if (o) { if (st.menu === 'status') st.status = o.dataset.opt; else st.date = o.dataset.opt; st.menu = ''; list(); return; }
    var r = e.target.closest('.bl-row'); if (r) { st.sel = r.dataset.id; list(); return; }
    var t = e.target.closest('.bl-tab'); if (t) { st.tab = t.dataset.tab; st.menu = ''; list(); return; }
    if (e.target.closest('#blst')) { st.menu = st.menu === 'status' ? '' : 'status'; menu(); return; }
    if (e.target.closest('#bldt')) { st.menu = st.menu === 'date' ? '' : 'date'; menu(); return; }
    if (e.target.closest('[data-act=dl]')) { document.dispatchEvent(new CustomEvent('bl:open', { detail: 'dl' })); return; }
    var m = e.target.closest('[data-modal]'); if (m) { document.dispatchEvent(new CustomEvent('bl:open', { detail: m.dataset.modal })); }
  });
  stage.addEventListener('keydown', function (e) { var r = e.target.closest && e.target.closest('.bl-row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); st.sel = r.dataset.id; list(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.menu) { st.menu = ''; menu(); } });
  document.getElementById('blq').addEventListener('input', function (e) { st.q = e.target.value.trim().toLowerCase(); list(); });
  document.addEventListener('bl:refresh', function () {
    ownSummary();
    var t = isCashier ? null : HIS.ledger.totals(), values = t ? [peso(t.billed), peso(t.collected), peso(t.outstanding), String(t.invoices)] : [];
    stage.querySelectorAll('.bl-stat .n').forEach(function (el, i) { el.textContent = values[i]; });
    list();
  });
  document.addEventListener('bl:tip', function (e) { tip(e.detail); });
  HIS.sampleActivityUi.mount(stage,sampleResult);
})();
