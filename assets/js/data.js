// Core mock data. Every page reads from here so names, IDs and dates stay consistent.
window.HIS = {
  today: new Date(2026, 7, 31), // Monday, August 31, 2026
  user: { name: 'Dr. Elsie Chen', role: 'Chief Physician', first: 'Elsie' },
  contact: { email: 'MediHeal@gmail.com.ph', phone: '+63 96759 8532' },
  // Figma Dashboard 211:59
  stats: [
    { label: 'Total Patients', value: '12,480', delta: '+ 6.2%  vs. last month', icon: 'users' },
    { label: 'Inpatients Admitted', value: '133', delta: '+ 3.1% currently admitted', icon: 'bed' },
    { label: 'Outpatient Visits', value: '1,046', delta: '+ 9.4%  this week', icon: 'walk' },
    { label: "Today's Appointments", value: '87', delta: '-2.7% schedule today', icon: 'calendar-check' }
  ],
  registrations: [
    { name: 'Isabel Geliz V. Ramos', id: 'PT-99213', age: 54, type: 'Inpatient', dept: 'Cardiology', doctor: 'Dr. Laurice Laureta', time: '9:42 AM', status: 'Admitted' },
    { name: 'Rilaneh Marie L. Acabal', id: 'PT-99212', age: 37, type: 'Outpatient', dept: 'Orthopedics', doctor: 'Dr. Marc Laureta', time: '9:28 AM', status: 'Waiting' },
    { name: 'Tobias Reyes', id: 'PT-99210', age: 88, type: 'Outpatient', dept: 'General Medicine', doctor: 'Dr. Yumie Pasiol', time: '8:50 AM', status: 'In Consultation' },
    { name: 'Eleanor Whitfield', id: 'PT-99211', age: 29, type: 'Inpatient', dept: 'Neurology', doctor: 'Dr. Jeremias Esperanza', time: '8:31 AM', status: 'Admitted' },
    { name: 'Hana Kobayashi', id: 'PT-99209', age: 40, type: 'Outpatient', dept: 'Pediatrics', doctor: 'Dr. Paolo Tipay', time: '8:12 AM', status: 'Completed' }
  ],
  schedule: [
    { time: '10:00 AM', name: 'Isabel Geliz V. Ramos', what: 'Follow-up \u00b7 Cardiology', doctor: 'Dr. Laurice Laureta', status: 'Confirmed' },
    { time: '10:30 AM', name: 'Rilaneh Marie L. Acabal', what: 'Consultation \u00b7 Orthopedics', doctor: 'Dr. Marc Laureta', status: 'Confirmed' },
    { time: '11:15 AM', name: 'Tobias Reyes', what: 'New Patient \u00b7 General Medicine', doctor: 'Dr. Yumie Pasiol', status: 'In Progress' },
    { time: '12:00 PM', name: 'Eleanor Whitfield', what: 'Scan Review \u00b7 Neurology', doctor: 'Dr. Jeremias Esperanza', status: 'Pending' }
  ],
  // badge color class for each status
  statusClass: { Inpatient: 'in', Outpatient: 'ok', Admitted: 'ok', Waiting: 'ok', 'In Consultation': 'in', Critical: 'red', Completed: 'off', Discharged: 'off', Confirmed: 'ok', 'In Progress': 'in', Pending: 'off' }
};
// Philippine display conventions. Calendar dates never pass through the browser timezone.
(function () {
  var locale = 'en-PH', zone = 'Asia/Manila';
  var amounts = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var dates = new Intl.DateTimeFormat(locale, { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric' });
  var times = new Intl.DateTimeFormat(locale, { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true });
  function instant(value) {
    if (value == null || value === '') return null;
    var d = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00+08:00' : value);
    return isFinite(d.getTime()) ? d : null;
  }
  function date(value) { var d = instant(value); return d ? dates.format(d) : '—'; }
  function time(value) { var d = instant(value); return d ? times.format(d) : '—'; }
  function calendar(value) {
    if (!(value instanceof Date)) return date(value);
    if (!isFinite(value.getTime())) return '—';
    return date(value.getFullYear() + '-' + String(value.getMonth() + 1).padStart(2, '0') + '-' + String(value.getDate()).padStart(2, '0'));
  }
  function amount(value) { return value == null || value === '' || !isFinite(Number(value)) ? '—' : amounts.format(Number(value)); }
  HIS.format = {
    locale: locale, timeZone: zone, amount: amount,
    money: function (value) { var text = amount(value); return text === '—' ? text : (Number(value) < 0 ? '-₱' + amounts.format(-Number(value)) : '₱' + text); },
    date: date, calendar: calendar, time: time,
    dateTime: function (value) { var d = instant(value); return d ? dates.format(d) + ' · ' + times.format(d) : '—'; }
  };
  HIS.fmtShort = calendar;
  // Priority lane (RA 9994 senior citizens aged 60+, RA 10754 persons with disability). One rule for
  // every staff list, so the registry, dashboards and queues never disagree about who is priority.
  // Provinces (and Metro Manila / NCR) for address suggestions. Suggestions only: the field stays free
  // text, so a legacy record or an unlisted spelling is never rejected.
  HIS.provinces = ['Metro Manila', 'Abra', 'Agusan del Norte', 'Agusan del Sur', 'Aklan', 'Albay', 'Antique', 'Apayao', 'Aurora', 'Basilan', 'Bataan', 'Batanes', 'Batangas', 'Benguet', 'Biliran', 'Bohol', 'Bukidnon', 'Bulacan', 'Cagayan', 'Camarines Norte', 'Camarines Sur', 'Camiguin', 'Capiz', 'Catanduanes', 'Cavite', 'Cebu', 'Cotabato', 'Davao de Oro', 'Davao del Norte', 'Davao del Sur', 'Davao Occidental', 'Davao Oriental', 'Dinagat Islands', 'Eastern Samar', 'Guimaras', 'Ifugao', 'Ilocos Norte', 'Ilocos Sur', 'Iloilo', 'Isabela', 'Kalinga', 'La Union', 'Laguna', 'Lanao del Norte', 'Lanao del Sur', 'Leyte', 'Maguindanao del Norte', 'Maguindanao del Sur', 'Marinduque', 'Masbate', 'Misamis Occidental', 'Misamis Oriental', 'Mountain Province', 'Negros Occidental', 'Negros Oriental', 'Northern Samar', 'Nueva Ecija', 'Nueva Vizcaya', 'Occidental Mindoro', 'Oriental Mindoro', 'Palawan', 'Pampanga', 'Pangasinan', 'Quezon', 'Quirino', 'Rizal', 'Romblon', 'Samar', 'Sarangani', 'Siquijor', 'Sorsogon', 'South Cotabato', 'Southern Leyte', 'Sultan Kudarat', 'Sulu', 'Surigao del Norte', 'Surigao del Sur', 'Tarlac', 'Tawi-Tawi', 'Zambales', 'Zamboanga del Norte', 'Zamboanga del Sur', 'Zamboanga Sibugay'];
  HIS.priority = function (p) {
    if (!p) return '';
    var d = p.details || {}, cat = (d.insurance && d.insurance.memberType) || (p.philhealth && p.philhealth.category) || '';
    if (p.age != null && p.age >= 60) return 'Senior citizen';
    if (/pwd/i.test(cat)) return 'PWD';
    return '';
  };
})();
