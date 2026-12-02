// Presentation only: preserve owning stores and existing delegated actions.
(function () {
  var H = window.HIS = window.HIS || {};
  var small = window.matchMedia('(max-width: 900px)'), directoryOpen = !small.matches;
  function fragment(html) { var d = document.createElement('div'); d.innerHTML = html; return d; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function add(parent, node) { if (node) parent.appendChild(node); }
  function fields(source, prefix) {
    var out = el('div', 'info-record-sections'), section, dl;
    var nodes = Array.prototype.slice.call(source.children), used = [];
    function group(title) { section = el('section', 'info-record-section'); if (title) add(section, el('h3', 'info-section-title', title)); dl = el('dl', 'info-fields'); add(section, dl); add(out, section); }
    nodes.forEach(function (n, i) {
      if (used.indexOf(n) >= 0) return;
      if (n.classList.contains(prefix + '-sh')) { group(n.textContent); return; }
      if (n.classList.contains(prefix + '-fl')) {
        var value = nodes[i + 1];
        if (value && value.classList.contains(prefix + '-fv')) {
          if (!dl) group('Record details');
          var pair = el('div', 'info-field'), dt = el('dt', prefix + '-fl', n.textContent), dd = el('dd', 'info-field-value');
          add(dd, value); add(pair, dt); add(pair, dd); add(dl, pair); used.push(value); return;
        }
      }
      if (n.classList.contains(prefix + '-foot')) { n.classList.add('info-record-foot'); add(out, n); return; }
      if (n.classList.contains(prefix + '-hr') || n.classList.contains(prefix + '-sico') || n.classList.contains(prefix + '-card') && !n.textContent.trim()) return;
      if (n.textContent.trim() && !n.classList.contains(prefix + '-fl')) { if (!section) group('Record details'); add(section, n); }
    });
    return out;
  }
  function masterDetail(topHtml, directoryHtml, recordHtml, prefix, subject) {
    var top = fragment(topHtml), dir = fragment(directoryHtml), record = fragment(recordHtml);
    record = record.querySelector('.' + prefix + '-profile') || record;
    dir = dir.querySelector('.' + prefix + '-directory') || dir;
    var page = el('div', 'info-page'), heading = el('header', 'info-page-header'), title = top.querySelector('h1'), desc = top.querySelector('.' + prefix + '-d');
    var titleText = el('div', 'info-page-intro'); add(titleText, title); add(titleText, desc); add(heading, titleText);
    var globalAction = top.querySelector('.' + prefix + '-add'); add(heading, globalAction); add(page, heading);
    var overview = el('dl', 'info-metrics');
    var labels = { consultation: ['Consultation queue', 'Visits in progress', 'Completed visits'], treatment: ['Active plans', 'Completed plans', 'Plans on file'], nursing: ['Ward patients', 'Vitals due', 'Doses given'], personnel: ['Employees', 'Departments', 'Active records'] }[document.body.dataset.page] || [];
    top.querySelectorAll('.' + prefix + '-v1, .' + prefix + '-v2').forEach(function (value, i) {
      var pair = el('div', 'info-metric'); add(pair, el('dt', '', labels[i] || 'Overview')); add(pair, el('dd', prefix + (i === 0 ? '-v1' : '-v2'), value.textContent.replace('patients today', 'patients'))); add(overview, pair);
    });
    add(page, overview);
    var workspace = el('div', 'info-master-detail'), details = el('details', 'info-directory'), summary = el('summary', 'info-directory-toggle');
    details.open = !small.matches || directoryOpen;
    add(summary, el('span', '', subject === 'employee' ? 'Choose an employee' : 'Choose a patient'));
    add(summary, el('small', '', 'Search or change the selected record')); add(details, summary);
    var dirContent = el('div', 'info-directory-content ' + prefix + '-directory');
    Array.prototype.slice.call(dir.children).forEach(function (n) { if (n.classList.contains(prefix + '-dir') || n.classList.contains(prefix + '-th')) return; add(dirContent, n); });
    add(details, dirContent); add(workspace, details);
    var selected = el('section', 'info-selected-record'); selected.setAttribute('aria-label', 'Selected ' + subject + ' record');
    var head = el('header', 'info-record-head'), identity = el('div', 'info-record-identity');
    var recordHeading = record.querySelector('.' + prefix + '-h2');
    if (recordHeading) { add(head, el('h2', prefix + '-h2', recordHeading.textContent)); recordHeading.remove(); }
    add(identity, record.querySelector('.' + prefix + '-bav'));
    var identityText = el('div', 'info-record-person'), name = record.querySelector('.' + prefix + '-name');
    if (name) add(identityText, name.parentElement.classList.contains(prefix + '-a') ? name.parentElement : name);
    add(identityText, record.querySelector('.' + prefix + '-role')); add(identityText, record.querySelector('.' + prefix + '-eid'));
    add(identity, identityText); add(head, identity); add(selected, head);
    var actions = el('div', 'info-record-actions'), seen = {};
    var actionNodes = Array.prototype.slice.call(top.querySelectorAll('.' + prefix + '-rx, .' + prefix + '-btn2')).concat(Array.prototype.slice.call(record.querySelectorAll('.' + prefix + '-btn2')));
    actionNodes.forEach(function (button) {
      var key = button.getAttribute('data-modal') || button.getAttribute('data-hist') || button.textContent;
      if (!seen[key]) { button.classList.add('info-record-action'); add(actions, button); seen[key] = true; } else button.remove();
    });
    var recordSections = fields(record, prefix);
    if (prefix === 'tp') {
      var safety = el('dl', 'info-safety-summary');
      recordSections.querySelectorAll('.info-field').forEach(function (pair) {
        var label = pair.querySelector('dt').textContent.trim();
        if (!/^(Allergies|Allergy alert|Allergy severity|Blood pressure)$/i.test(label)) return;
        var item = el('div'); add(item, el('dt', '', label)); add(item, el('dd', '', pair.querySelector('dd').textContent.trim() || 'Not recorded')); add(safety, item);
      });
      if (safety.children.length) add(selected, safety);
    }
    add(selected, actions); add(selected, recordSections); add(workspace, selected); add(page, workspace);
    return page.outerHTML;
  }
  function workQueue(rows, completed, priority) {
    var rank = { STAT: 0, Urgent: 1, Routine: 2 };
    return rows.slice().sort(function (a, b) {
      var doneA = completed.indexOf(a.status) >= 0, doneB = completed.indexOf(b.status) >= 0;
      if (doneA !== doneB) return doneA ? 1 : -1;
      if (!doneA && priority) { var d = (rank[a.priority] == null ? 3 : rank[a.priority]) - (rank[b.priority] == null ? 3 : rank[b.priority]); if (d) return d; }
      var da = Date.parse(a.orderedAt), db = Date.parse(b.orderedAt);
      if (!isFinite(da)) return isFinite(db) ? 1 : 0;
      if (!isFinite(db)) return -1;
      return doneA ? db - da : da - db;
    });
  }
  function timeMinutes(text) {
    var m = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(String(text || '').trim());
    return m ? (Number(m[1]) % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2] || 0) : Infinity;
  }
  function patientProfile(html) {
    var source = fragment(html), page = el('div', 'info-page info-patient-profile');
    add(page, source.querySelector('.pf-back'));
    var head = source.querySelector('.pf-head');
    if (head) {
      var care = el('div', 'info-profile-actions'), tools = el('div', 'info-profile-utilities');
      head.querySelectorAll('.pf-btn').forEach(function (button) { add(['id', 'print'].indexOf(button.dataset.act) >= 0 ? tools : care, button); });
      add(head, care); add(head, tools); add(page, head);
    }
    var visit = el('section', 'info-profile-group'), personal = el('section', 'info-profile-group');
    add(visit, el('h2', '', 'Visit and care')); add(personal, el('h2', '', 'Personal and contact'));
    var visitGrid = el('div', 'info-profile-grid'), personalGrid = el('div', 'info-profile-grid'); add(visit, visitGrid); add(personal, personalGrid);
    source.querySelectorAll('.pf-card').forEach(function (card) {
      var heading = card.querySelector('.pf-h3'), label = heading ? heading.textContent : '';
      if (heading) { var h3 = el('h3', 'pf-h3', label); heading.replaceWith(h3); }
      card.classList.add('info-profile-card');
      add(/Health|Admission|Treatment/.test(label) ? visitGrid : personalGrid, card);
    });
    add(page, visit); add(page, personal); return page.outerHTML;
  }
  function labelRows() {
    document.querySelectorAll('.ad-th, .dhead, .a-thead, .a-th, .thead').forEach(function (header) {
      var labels = Array.prototype.map.call(header.children, function (n) { return n.textContent.trim(); });
      var root = header.closest('.ad-card, .card-lg, .a-table, .rtable') || header.parentElement;
      var numericColumns = [];
      root.querySelectorAll('.ad-tr, .dr, .a-row, .rrow').forEach(function (row) {
        Array.prototype.slice.call(row.children).forEach(function (cell, i) {
          if (!labels[i]) { if (cell.querySelector('button, a')) cell.classList.add('info-row-actions'); return; }
          if (cell.matches('.badge')) { var wrap = el('span', 'info-labeled-cell'); cell.replaceWith(wrap); add(wrap, cell); cell = wrap; }
          cell.setAttribute('data-label', labels[i]);
          if (cell.classList.contains('num')) numericColumns[i] = true;
        });
        row.classList.add('info-labeled-row');
      });
      Array.prototype.forEach.call(header.children, function (cell, i) {
        cell.classList.toggle('info-numeric-heading', !!numericColumns[i]);
      });
    });
    document.querySelectorAll('.pt-tbl').forEach(function (table) {
      var headers = Array.prototype.map.call(table.querySelectorAll('thead th'), function (n) { return n.textContent.trim(); });
      table.querySelectorAll('tbody tr').forEach(function (row) { Array.prototype.forEach.call(row.children, function (cell, i) { if (cell.colSpan === 1 && headers[i]) cell.dataset.label = headers[i]; }); });
      if (headers.length >= 3 && !table.querySelector('td[colspan]')) table.classList.add('info-responsive-table');
    });
  }
  function sectionIndex(root, selector) {
    if (!root || root.querySelector(':scope > .info-section-index')) return;
    var sections = Array.prototype.slice.call(root.querySelectorAll(selector));
    if (sections.length < 3) return;
    var nav = el('nav', 'info-section-index'); nav.setAttribute('aria-label', 'Sections on this page');
    sections.forEach(function (heading, i) {
      if (!heading.id) heading.id = 'info-section-' + i;
      var button = el('button', '', heading.textContent.trim()); button.type = 'button'; button.dataset.infoSection = heading.id; button.setAttribute('aria-controls', heading.id); add(nav, button);
    });
    var first = sections[0].closest('.ad-card, .pt-block, .info-profile-group') || sections[0];
    if (root.classList.contains('ad-body')) {
      var alert = root.querySelector(':scope > .ad-alert');
      root.insertBefore(nav, alert ? alert.nextSibling : root.firstChild);
    } else root.insertBefore(nav, first.parentElement === root ? first : root.firstChild);
  }
  function appointments() {
    if (document.body.dataset.page !== 'appointments') return;
    var stage = document.querySelector('.stage'), title = stage.querySelector('.a-title'), kpis = document.getElementById('kpis'), controls = stage.querySelector('.a-controls');
    if (!title || !kpis || !controls || stage.classList.contains('info-appointments')) return;
    var header = el('header', 'info-appointment-header'); stage.insertBefore(header, stage.firstChild); add(header, title);
    add(header, el('p', '', 'Appointments by patient, doctor and visit time.')); header.after(controls); controls.after(kpis); stage.classList.add('info-appointments');
  }
  function registration() {
    if (document.body.dataset.page !== 'registration') return;
    var stage = document.querySelector('.stage'), title = stage.querySelector('.page-h');
    if (!title || stage.classList.contains('info-registration')) return;
    var header = el('header', 'info-registration-head'), intro = el('div');
    stage.insertBefore(header, stage.firstChild);
    add(intro, title); add(intro, stage.querySelector('.page-sub')); add(header, intro); add(header, stage.querySelector('#new'));
    stage.classList.add('info-registration');
  }
  // Owner-authorized HCI renovation, 2 Dec 2026. Keep source actions and store ownership.
  function recordNavigation() {
    document.querySelectorAll('.info-selected-record').forEach(function (record) {
      if (record.querySelector('.ren-record-index')) return;
      var headings = record.querySelectorAll('.info-record-section > h3');
      if (headings.length < 3) return;
      var nav = el('nav', 'ren-record-index'); nav.setAttribute('aria-label', 'Sections in the selected record');
      headings.forEach(function (heading, i) {
        heading.id = 'ren-record-' + i;
        var button = el('button', '', heading.textContent); button.type = 'button'; button.dataset.infoSection = heading.id; add(nav, button);
      });
      var sections = record.querySelector('.info-record-sections'); record.insertBefore(nav, sections);
    });
  }
  function intakeLayout() {
    var stage = document.querySelector('.rf-stage'); if (!stage || stage.classList.contains('ren-intake')) return;
    var sections = stage.querySelector('#secs'); if (!sections || !sections.querySelector('.rf-sec')) return;
    stage.classList.add('ren-intake');
    var types = el('div', 'ren-intake-types'); types.setAttribute('role', 'group'); types.setAttribute('aria-label', 'Registration type');
    stage.insertBefore(types, sections); stage.querySelectorAll(':scope > .rf-type').forEach(function (type) { add(types, type); });
    var nav = el('nav', 'ren-intake-index'); nav.setAttribute('aria-label', 'Registration sections');
    sections.querySelectorAll('.rf-sec').forEach(function (section, i) {
      var title = section.querySelector('h2'); if (!title) return; title.id = 'ren-intake-' + i;
      var button = el('button', '', title.textContent); button.type = 'button'; button.dataset.infoSection = title.id; add(nav, button);
    });
    sections.before(nav);
    var note = el('p', 'ren-intake-help', 'Complete the required fields marked *. Use the section links to review the form before confirming.');
    nav.before(note);
    var registeredBy = stage.querySelector('.rf-sr.last > span:last-child');
    var account = H.auth && H.auth.account(); if (registeredBy && account) registeredBy.textContent = account.name;
  }
  function enhance() {
    recordNavigation();
    intakeLayout();
    appointments();
    registration();
    labelRows();
    var body = document.querySelector('.ad-body');
    if (body) {
      var firstAlert = body.querySelector(':scope > .ad-alert'); if (firstAlert && body.firstElementChild !== firstAlert) body.insertBefore(firstAlert, body.firstChild);
      sectionIndex(body, ':scope > .ad-card > .ad-bar > h2');
    }
    sectionIndex(document.getElementById('pt-stage'), ':scope > .pt-block > .pt-block-h > h2');
    sectionIndex(document.querySelector('.info-patient-profile'), ':scope > .info-profile-group > .info-profile-grid > .pf-card .pf-h3');
    document.querySelectorAll('.dp-card[data-slug], .dp-card[data-dept]').forEach(function (card) {
      var minis = card.querySelectorAll(':scope > .dp-mini'); if (minis.length < 2) return;
      var group = el('div', 'info-department-metrics'); card.insertBefore(group, minis[0]); minis.forEach(function (n) { add(group, n); });
    });
    [['.tp-menu', '#tpd'], ['.pe-menu', '#ped']].forEach(function (pair) {
      var menu = document.querySelector(pair[0]), trigger = document.querySelector(pair[1]); if (!menu || !trigger) return;
      var rect = trigger.getBoundingClientRect(), width = Math.min(300, innerWidth - 32), height = Math.min(menu.scrollHeight, innerHeight * 0.7);
      menu.style.setProperty('position', 'fixed', 'important'); menu.style.setProperty('transform', 'none', 'important'); menu.style.setProperty('width', width + 'px', 'important');
      menu.style.setProperty('left', Math.max(16, Math.min(rect.left, innerWidth - width - 16)) + 'px', 'important'); menu.style.setProperty('top', Math.max(12, Math.min(rect.bottom + 6, innerHeight - height - 12)) + 'px', 'important');
      menu.style.setProperty('max-height', '70vh', 'important'); menu.style.setProperty('overflow-y', 'auto', 'important');
    });
  }
  function selectRecord(e) {
    if (!small.matches || e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    var target = e.target.closest('.info-directory [data-pt], .info-directory [data-plan], .info-directory [data-emp]');
    if (!target) return;
    directoryOpen = false;
    requestAnimationFrame(function () {
      var directory = document.querySelector('.info-directory'); if (directory) directory.open = false;
      var name = document.querySelector('.info-selected-record .tp-name, .info-selected-record .pe-name');
      if (name) { name.tabIndex = -1; name.focus({ preventScroll: true }); name.scrollIntoView({ block: 'nearest' }); }
    });
  }
  document.addEventListener('click', selectRecord, true); document.addEventListener('keydown', selectRecord, true);
  document.addEventListener('toggle', function (e) { if (e.target.matches('details.info-directory')) directoryOpen = e.target.open; }, true);
  document.addEventListener('click', function (e) {
    var button = e.target.closest('[data-info-section]'); if (!button) return;
    var target = document.getElementById(button.dataset.infoSection); if (target) {
      var parent = target.parentElement; while (parent) { if (parent.tagName === 'DETAILS') parent.open = true; parent = parent.parentElement; }
      target.tabIndex = -1; target.scrollIntoView({ block: 'start' }); target.focus({ preventScroll: true });
    }
  });
  small.addEventListener('change', function () { directoryOpen = !small.matches; document.querySelectorAll('.info-directory').forEach(function (n) { n.open = directoryOpen; }); });
  function start() {
    enhance(); var pending = false;
    new MutationObserver(function () { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; enhance(); }); }).observe(document.body, { childList: true, subtree: true });
  }
  H.info = { masterDetail: masterDetail, workQueue: workQueue, timeMinutes: timeMinutes, patientProfile: patientProfile, enhance: enhance };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
