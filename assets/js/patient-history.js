// Addition (not in Figma): explicit fictional intake histories, never generated from an MRN.
// This module writes no records. Registry, Consultation, Treatment, Vitals, Pharmacy and Lab
// retain ownership of current data. No history is attached to an owner-entered patient.
(function () {
  var SAMPLE_DATE = '2026-08-31';
  var HISTORY = {
    'PT-99213': {
      name: 'Isabel Geliz V. Ramos',
      medical: 'Hypertension since 2014; type 2 diabetes since 2018. Cardiology follow-up before this admission.',
      surgical: 'Laparoscopic gallbladder removal in 2015; no reported anesthesia complication.',
      family: 'Father had coronary artery disease; mother has type 2 diabetes.',
      social: 'Retired teacher; lives with spouse in Quezon City. Never smoked; occasional alcohol reported.',
      prevention: 'COVID-19 vaccination reported; influenza vaccination in 2025. Source documents not uploaded.',
      support: 'Independent before admission. Spouse helps maintain the home medication list; prefers explanations in Filipino or English.',
      homeMedicines: 'Amlodipine and metformin reported at intake. This is a home-medication history, not a new prescription.',
      present: ['Chest pain and tightness for two days', '2026-08-29', 'Exertional shortness of breath and sweating; admitted for cardiac assessment.'],
      visits: [
        {date:'2026-08-12',title:'Cardiology follow-up',provider:'Dr. Laurice Laureta',summary:'Intermittent exertional discomfort discussed. Medication list and home blood-pressure diary reviewed.'},
        {date:'2026-05-19',title:'Diabetes review',provider:'Dr. Elsie Chen',summary:'Routine diabetes follow-up; patient reported taking regular home medicines and brought a glucose diary.'},
        {date:'2025-11-06',title:'Annual health review',provider:'Dr. Yumie Pasiol',summary:'Reviewed chronic conditions, activity and preventive-care history. No hospital admission recorded for that visit.'}
      ]
    },
    'PT-99212': {
      name:'Rilaneh Marie L. Acabal',
      medical:'Recurrent right-knee pain; osteoarthritis documented in the treatment plan. No diabetes reported at intake.',
      surgical:'No previous operation reported; remote ankle sprain treated without surgery in 2022.',
      family:'Mother has knee osteoarthritis; father has hypertension.',
      social:'Office administrator; uses stairs at work. Does not smoke; lives with her mother.',
      prevention:'Adult vaccination history reported as incomplete; verification pending.',
      support:'Independent with daily activities; uses the handrail on stairs because of knee discomfort. Prefers English.',
      homeMedicines:'Occasional over-the-counter pain medicine reported; product and frequency await reconciliation.',
      present:['Persistent knee pain after a fall','2026-08-28','Pain with stairs and prolonged walking; attending orthopedic review.'],
      visits:[
        {date:'2026-08-20',title:'Orthopedic reassessment',provider:'Dr. Marc Laureta',summary:'Knee pain and walking tolerance reviewed; previous imaging report brought to the clinic.'},
        {date:'2026-06-18',title:'Physiotherapy review',provider:'Rehabilitation clinic',summary:'Completed a supervised mobility assessment and discussed difficulties using the stairs at work.'},
        {date:'2025-12-04',title:'General medical visit',provider:'Dr. Elsie Chen',summary:'Routine assessment with no new long-term condition recorded in the sample summary.'}
      ]
    },
    'PT-99210': {
      name:'Tobias Reyes',
      medical:'Knee arthritis and high cholesterol; previous episodes of cough. Uses reading glasses and a walking cane outdoors.',
      surgical:'Cataract surgery in 2019; no other operation reported.',
      family:'Father had hypertension; older brother had a stroke in later life.',
      social:'Retired carpenter; lives with adult daughter. Former smoker; stopped in 2004.',
      prevention:'Influenza vaccination reported in 2025; pneumococcal vaccination date is not documented.',
      support:'Daughter accompanies visits and organizes medicines. Needs large-print instructions and assistance on uneven surfaces.',
      homeMedicines:'Cholesterol medicine reported by daughter; original packaging requested for reconciliation.',
      present:['Cough with fatigue','2026-08-27','Family reports reduced activity; attending a general medical consultation.'],
      visits:[
        {date:'2026-07-15',title:'Chronic-condition follow-up',provider:'Dr. Yumie Pasiol',summary:'Reviewed joint stiffness, regular medicines and family support for appointments.'},
        {date:'2026-03-03',title:'Mobility and falls review',provider:'Rehabilitation clinic',summary:'Cane use and home accessibility discussed; no recent fall reported at that visit.'},
        {date:'2025-10-21',title:'Preventive-care visit',provider:'Dr. Elsie Chen',summary:'Vaccination history and medication list reviewed with the patient and daughter.'}
      ]
    },
    'PT-99211': {
      name:'Eleanor Whitfield',
      medical:'Recurrent migraine with visual aura since 2021. Headache diary maintained between clinic visits.',
      surgical:'No surgery or previous blood transfusion reported.',
      family:'Mother reports a history of migraine; no known family seizure disorder reported.',
      social:'Graphic designer with variable work hours. Never smoked; reports irregular sleep before symptom episodes.',
      prevention:'Routine adult vaccines reported; supporting records awaiting review.',
      support:'Independent before admission. Mother is the emergency contact; prefers a quiet environment during headache episodes.',
      homeMedicines:'Previously prescribed migraine medicines reported; current orders are listed separately below.',
      present:['Recurrent headache with dizziness and numbness','2026-08-30','Visual symptoms reported before headache; admitted for neurological observation.'],
      visits:[
        {date:'2026-07-30',title:'Neurology follow-up',provider:'Dr. Jeremias Esperanza',summary:'Headache diary reviewed; patient described visual symptoms preceding some attacks.'},
        {date:'2026-04-09',title:'Headache reassessment',provider:'Dr. Jeremias Esperanza',summary:'Reviewed work schedule, sleep and previous medication response.'},
        {date:'2025-09-16',title:'General medical assessment',provider:'Dr. Elsie Chen',summary:'Recurrent headaches discussed and neurology follow-up arranged in the sample record.'}
      ]
    },
    'PT-99209': {
      name:'Hana Kobayashi',
      medical:'Seasonal rhinitis and recurrent contact-related rash. No chronic heart or lung condition reported.',
      surgical:'Appendectomy in 2006; uncomplicated recovery reported.',
      family:'Mother has allergic rhinitis; sister has eczema.',
      social:'Food-business owner; frequent contact with cleaning products. Never smoked; lives with spouse.',
      prevention:'Adult vaccination card reported available at home; dates not yet transcribed.',
      support:'Independent with daily activities. Prefers English; spouse can assist with follow-up arrangements.',
      homeMedicines:'Intermittent antihistamine reported; no regular daily medicine documented at intake.',
      present:['Itchy rash on hands and forearms','2026-08-28','Symptoms followed use of a new cleaning product; no breathing difficulty reported in the sample intake.'],
      visits:[
        {date:'2026-06-11',title:'Skin-symptom review',provider:'Dr. Paolo Tipay',summary:'Prior episode of hand rash reviewed; work-related exposures were documented.'},
        {date:'2026-02-13',title:'Allergy follow-up',provider:'Dr. Elsie Chen',summary:'Seasonal nasal symptoms and self-reported medicine use reviewed.'},
        {date:'2025-08-05',title:'General health review',provider:'Dr. Yumie Pasiol',summary:'No new chronic condition reported; preventive-care documents requested for the next visit.'}
      ]
    },
    'PT-99215': {
      name:'Maria Santos',
      medical:'Past iron deficiency during pregnancy, reported resolved at follow-up. No chronic respiratory illness reported.',
      surgical:'Cesarean delivery in 2019; no reported postoperative complication.',
      family:'Mother has hypertension; no inherited bleeding disorder reported.',
      social:'Retail worker; lives with spouse and one child. Never smoked; no regular alcohol use reported.',
      prevention:'Maternal vaccination history on paper record; influenza vaccination date not documented.',
      support:'Independent. Spouse assists with childcare and travel to clinic; prefers Filipino.',
      homeMedicines:'No regular home medicine reported; recent over-the-counter use needs confirmation.',
      present:['Fever and body aches','2026-08-30','New general medical complaint; the completed August 29 visit was a separate clinic episode.'],
      visits:[
        {date:'2026-08-29',title:'Previous clinic visit',provider:'Dr. Yumie Pasiol',summary:'Completed the obstetric/gynecology clinic episode already linked to invoice BL-8800.'},
        {date:'2026-04-17',title:'General health review',provider:'Dr. Elsie Chen',summary:'Past pregnancy-related iron deficiency and menstrual history discussed.'},
        {date:'2025-12-09',title:'Preventive-care review',provider:'Dr. Yumie Pasiol',summary:'Reviewed vaccination documents and family medical history.'}
      ]
    },
    'PT-99214': {
      name:'Nestor Villamor',
      medical:'Long-standing hypertension; periodic review of cholesterol. No prior stroke reported.',
      surgical:'Inguinal hernia repair in 2012; no anesthesia reaction reported.',
      family:'Father had hypertension; mother had type 2 diabetes.',
      social:'Self-employed shopkeeper in Batangas; former smoker. Lives with spouse.',
      prevention:'Influenza vaccination reported in 2025; other adult vaccination dates require verification.',
      support:'Independent; spouse helps keep appointment records. Prefers Filipino and written appointment dates.',
      homeMedicines:'Reports a daily blood-pressure medicine; name and strength not yet reconciled.',
      present:['Scheduled chronic-condition review','2026-08-31','No acute complaint documented for the completed sample visit.'],
      visits:[
        {date:'2026-07-06',title:'Blood-pressure review',provider:'Dr. Elsie Chen',summary:'Home readings and the regular medication list discussed.'},
        {date:'2026-03-16',title:'General medical follow-up',provider:'Dr. Yumie Pasiol',summary:'Reviewed chronic-condition history and access to regular medicines.'},
        {date:'2025-10-08',title:'Annual clinic review',provider:'Dr. Elsie Chen',summary:'Preventive care, family history and the recorded aspirin allergy reviewed.'}
      ]
    },
    'PT-99208': {
      name:'Ana Villanueva',
      medical:'Essential hypertension documented in the treatment plan; regular medication reviews since 2022.',
      surgical:'No prior surgery reported; no previous transfusion documented.',
      family:'Both parents have hypertension; no early coronary event reported.',
      social:'School clerk; lives with sister. Never smoked; walks to local transport.',
      prevention:'COVID-19 vaccination reported; adult booster dates not documented.',
      support:'Independent; sister helps keep the home blood-pressure diary. Prefers Filipino.',
      homeMedicines:'Amlodipine reported as a home medicine; review against the current treatment plan.',
      present:['Hypertension follow-up and medication review','2026-08-31','Home blood-pressure diary brought for review; current care setting follows the registry.'],
      visits:[
        {date:'2026-07-28',title:'Hypertension follow-up',provider:'Dr. Yumie Pasiol',summary:'Reviewed home diary and reported medication adherence.'},
        {date:'2026-04-14',title:'Medication reconciliation',provider:'Dr. Elsie Chen',summary:'Compared the patient-reported home medicines with the clinic record.'},
        {date:'2025-11-18',title:'General health review',provider:'Dr. Laurice Laureta',summary:'Family cardiovascular history and preventive-care records discussed.'}
      ]
    },
    'PT-99216': {
      name:'Ramon Bautista',
      medical:'Type 2 diabetes followed in the community clinic; previous admission for a skin infection in 2024.',
      surgical:'Drainage of a skin abscess in 2024; no amputation reported.',
      family:'Mother and older brother have type 2 diabetes.',
      social:'Delivery dispatcher; lives with spouse. Former smoker; meals vary with shift work.',
      prevention:'COVID-19 vaccination reported; foot and eye review dates await document verification.',
      support:'Independent before the current ward stay; spouse brings home medicines and documents.',
      homeMedicines:'Oral diabetes medicine reported; reconciliation with original packaging is pending.',
      present:['Ward care and medication reconciliation','2026-08-31','Reason for the current ward stay needs a clinician entry; no new diagnosis is inferred.'],
      visits:[
        {date:'2026-07-09',title:'Diabetes follow-up',provider:'Dr. Yumie Pasiol',summary:'Discussed the home medicine list and shift-work meal routine.'},
        {date:'2026-02-19',title:'Preventive-care review',provider:'Dr. Elsie Chen',summary:'Reviewed eye and foot review documents supplied by the community clinic.'},
        {date:'2024-10-22',title:'Post-hospital clinic review',provider:'Dr. Yumie Pasiol',summary:'Reviewed recovery after a previous skin-infection admission; no current infection is implied.'}
      ]
    },
    'PT-99218': {
      name:'Luis Garcia',
      medical:'Recurrent upper abdominal discomfort and gastritis documented in the treatment plan.',
      surgical:'No previous abdominal operation reported; prior outpatient endoscopy in 2023.',
      family:'Father has reflux symptoms; no family gastrointestinal cancer reported at intake.',
      social:'Call-center employee with rotating shifts. Does not smoke; reports frequent coffee intake.',
      prevention:'Vaccination card not brought to intake; preventive-care history requires verification.',
      support:'Independent; partner assists with transport. Prefers English and an itemized medication list.',
      homeMedicines:'Intermittent antacid use reported; current prescription orders are separate.',
      present:['Recurrent upper abdominal pain','2026-08-29','Symptoms associated with irregular meals in the reported history; awaiting review of the current plan.'],
      visits:[
        {date:'2026-06-23',title:'Gastroenterology follow-up',provider:'Dr. Elsie Chen',summary:'Reviewed abdominal symptoms and the prior endoscopy report.'},
        {date:'2026-01-20',title:'Medicine review',provider:'Dr. Yumie Pasiol',summary:'Over-the-counter antacid use and work schedule discussed.'},
        {date:'2023-09-12',title:'Endoscopy review',provider:'Gastroenterology clinic',summary:'Historical endoscopy report reviewed. This entry does not represent a new procedure order.'}
      ]
    },
    'PT-99219': {
      name:'Nina Flores',
      medical:'Childhood asthma with occasional adult symptoms; no previous intensive-care admission reported.',
      surgical:'Tonsillectomy in childhood; no other operation reported.',
      family:'Mother has asthma; sister has allergic rhinitis.',
      social:'University librarian; lives with a sibling. Never smoked; reports dust exposure in the archive room.',
      prevention:'Influenza vaccine reported in 2025; adult booster documentation pending.',
      support:'Independent before ward care; sibling is available for follow-up coordination. Prefers Filipino or English.',
      homeMedicines:'Reliever inhaler reported; product, device and frequency await reconciliation.',
      present:['Current ward assessment','2026-08-31','Presenting symptoms have not yet been documented by the clinician; asthma is historical context only.'],
      visits:[
        {date:'2026-05-26',title:'Respiratory follow-up',provider:'Dr. Yumie Pasiol',summary:'Reviewed symptom diary and the inhaler brought from home.'},
        {date:'2026-01-13',title:'General medical visit',provider:'Dr. Elsie Chen',summary:'Discussed archive-room exposure and family allergy history.'},
        {date:'2025-08-19',title:'Preventive-care review',provider:'Dr. Yumie Pasiol',summary:'Vaccination history and access to clinic follow-up documented.'}
      ]
    },
    'PT-99220': {
      name:'Rosa Mendoza',
      medical:'Knee osteoarthritis and treated hypertension; uses a cane for longer distances.',
      surgical:'Cataract surgery in 2020; no joint replacement reported.',
      family:'Mother had osteoarthritis; father had hypertension.',
      social:'Retired market vendor; lives with adult son. Never smoked; no regular alcohol use reported.',
      prevention:'Influenza vaccination reported in 2025; other adult vaccination dates not on file.',
      support:'Needs help on stairs and with transport. Son assists with medication packaging; prefers Filipino.',
      homeMedicines:'Blood-pressure medicine and occasional pain medicine reported; full reconciliation pending.',
      present:['Ward observation and functional assessment','2026-08-31','Current diagnosis awaits clinician documentation; baseline mobility needs are recorded for handover.'],
      visits:[
        {date:'2026-07-21',title:'Mobility follow-up',provider:'Rehabilitation clinic',summary:'Reviewed cane use, pain with walking and home stairs.'},
        {date:'2026-04-07',title:'Blood-pressure review',provider:'Dr. Elsie Chen',summary:'Home medication list and follow-up arrangements reviewed with the son.'},
        {date:'2025-11-25',title:'General health review',provider:'Dr. Yumie Pasiol',summary:'Preventive-care history and daily-living support needs discussed.'}
      ]
    },
    'PT-99221': {
      name:'Jose Dela Cruz',
      medical:'Chronic low-back pain after a work-related strain in 2021; no persistent neurological deficit reported at prior visits.',
      surgical:'No spinal operation reported; remote forearm fracture managed with a cast.',
      family:'Father had type 2 diabetes; no inherited neuromuscular disorder reported.',
      social:'Warehouse supervisor; lives with spouse and children. Does not smoke; reduced heavy lifting after the strain.',
      prevention:'COVID-19 vaccination reported; tetanus booster date not documented.',
      support:'Independent before admission; spouse can assist with travel and home activities. Prefers Filipino.',
      homeMedicines:'Intermittent over-the-counter pain medicine reported; no verified regular regimen on file.',
      present:['Ward care and symptom review','2026-08-31','Current admission reason is not yet entered; the back-pain history does not establish the admission diagnosis.'],
      visits:[
        {date:'2026-06-30',title:'Musculoskeletal follow-up',provider:'Dr. Marc Laureta',summary:'Reviewed back discomfort, work duties and functional limitations.'},
        {date:'2026-02-10',title:'Rehabilitation review',provider:'Rehabilitation clinic',summary:'Functional assessment completed; lifting difficulties documented.'},
        {date:'2025-09-23',title:'General medical review',provider:'Dr. Elsie Chen',summary:'Reviewed family history and patient-reported nonprescription medicine use.'}
      ]
    }
  };
  var esc = function (text) { return HIS.kit.esc(text == null ? '' : String(text)); };
  var value = function (rows, label) { var row = (rows || []).find(function (r) { return r[0] === label; }); return row ? row[1] : ''; };
  var date = function (text) { return text ? HIS.format.date(text) : 'Not recorded'; };
  function permitted(patientId) {
    var account = HIS.auth && HIS.auth.account();
    if (!account) return false;
    if (account.role === 'patient') {
      if (account.patientId === patientId) return true;
      return HIS.registry.guardianRowsFor(patientId).some(function (guardian) {
        var scopes = Array.isArray(guardian.scope) ? guardian.scope : String(guardian.scope || '').split(/[,\s]+/);
        return guardian.accountId === account.id && guardian.status === 'active' && scopes.indexOf('medical') >= 0;
      });
    }
    return ['profile','consultation','nursing','treatment'].some(function (page) { return HIS.rbac.allows(page); });
  }
  function get(patientId) {
    if (!permitted(patientId)) return null;
    var patient = HIS.registry.byId(patientId);
    if (!patient) return null;
    var seed = HISTORY[patient.legacyClinicalId || patientId];
    // Explicit identity matching also protects old installations with an MRN collision.
    var background = seed && !patient.ownerEntered && patient.name === seed.name ? JSON.parse(JSON.stringify(seed)) : null;
    var patientView = HIS.auth.account().role === 'patient';
    var consultSeed = ((HIS.consult || {}).pts || []).find(function (p) { return p.id === patientId; });
    var savedConsultation = (HIS.store.get(HIS.store.KEY.consultation, {}).recs || {})[patientId] || {};
    var consultation = Object.assign({}, (consultSeed || {}).rec || {}, savedConsultation);
    var planSeed = ((HIS.treatment || {}).plans || []).find(function (p) { return p.id === patientId; });
    var savedPlan = (HIS.store.get(HIS.store.KEY.treatment, {}).plans || {})[patientId] || {};
    var plan = Object.assign({}, (planSeed || {}).f || {}, savedPlan, savedPlan.f || {});
    var intake = (background || {}).present || [], details = patient.details || {};
    var diagnosis = ((consultation.dx || {}).saved || {}).diag || plan.pdx || 'Not recorded';
    var allergies = patient.allergies || 'Not recorded';
    var observation = HIS.vitals ? HIS.vitals.summary(patientId) : null;
    return {
      patient:patient, background:background, sampleDate:SAMPLE_DATE,
      present:[
        ['Current record status',patient.status || 'Not recorded'],
        ['Reason for visit',value(consultation.s1,'Chief complaint') || details.reason || intake[0] || 'Not recorded'],
        ['Symptom onset',value(consultation.s1,'Onset') || (intake[1] ? date(intake[1]) : 'Not recorded')],
        ['Present illness',value(consultation.s1,'Associated symptoms') || intake[2] || 'Not recorded'],
        ['Recorded diagnosis / plan',diagnosis],
        ['Existing conditions',Object.prototype.hasOwnProperty.call(patient,'conditions') ? patient.conditions || 'Not recorded' : (background || {}).medical || details.conditions || 'Not recorded'],
        ['Allergies (registry)',allergies],
        ['Latest recorded observations',observation ? observation.text + ' · ' + HIS.format.dateTime(observation.reading.at) : 'Not recorded'],
        ['Care team',[patient.doctor,patient.dept].filter(Boolean).join(' · ') || 'Not assigned'],
        ['Recorded next step',((consultation.dx || {}).saved || {}).next || plan.next || 'Not recorded'],
        ['Plan review',plan.review || 'Not scheduled']
      ],
      medications:HIS.pharmacy ? HIS.pharmacy.forPatient(patientId) : [],
      labs:HIS.lab ? HIS.lab.forPatient(patientId).filter(function (order) { return !patientView || order.status === 'Validated'; }) : [],
      encounters:HIS.encounters ? HIS.encounters.forPatient(patientId) : [],
      notes:!patientView && HIS.nursingRecords ? HIS.nursingRecords.notes(patientId) : [],
      patientView:patientView
    };
  }
  function pairs(rows) {
    return "<dl class='ph-kv'>" + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1] || 'Not recorded') + '</dd></div>'; }).join('') + '</dl>';
  }

  // Join explicit episode references, never guess a clinical/financial link from a date.
  function visitDay(value) {
    var text = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    var instant = new Date(text);
    if (!isFinite(instant.getTime())) return '';
    var parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant);
    function part(type) { return parts.find(function (p) { return p.type === type; }).value; }
    return part('year') + '-' + part('month') + '-' + part('day');
  }
  function visits(patientId) {
    var chart = get(patientId);
    if (!chart) return [];
    var summaries = chart.background ? chart.background.visits : [], used = {};
    var appointments = HIS.registry.appointmentsFor(patientId);
    var rows = chart.encounters.map(function (e) {
      var summary = summaries.filter(function (s) { return e.sampleKey === 'isabel-history-v1:'+s.date; })[0];
      if (summary) used[summary.date] = true;
      var appt = appointments.filter(function (a) { return a.id === e.appointmentId; })[0];
      var billing = HIS.registry.portalAllows(patientId,'billing');
      var bill = billing && e.invoiceId ? HIS.registry.invoicesFor(patientId).filter(function (b) { return b.id === e.invoiceId; })[0] : null;
      return {date:e.openedAt,title:summary ? summary.title : (e.kind === 'inpatient' ? 'Hospital admission' : 'Hospital visit'),
        provider:e.provider,summary:summary ? summary.summary : '',status:appt ? appt.status : e.status,
        encounterId:e.id,appointmentId:appt ? appt.id : null,sampleKey:summary ? e.sampleKey : null,
        invoiceId:bill ? bill.id : null};
    });
    summaries.forEach(function (s) { if (!used[s.date]) rows.push(Object.assign({},s,{status:'Past-visit summary'})); });
    return rows.sort(function (a,b) { return visitDay(b.date).localeCompare(visitDay(a.date)) || String(a.encounterId || '').localeCompare(String(b.encounterId || '')); });
  }
  function panel(title, content, wide) {
    return "<section class='ph-panel" + (wide ? ' ph-wide' : '') + "'><h3>" + esc(title) + '</h3>' + content + '</section>';
  }
  function render(patientId) {
    var chart = get(patientId);
    if (!chart) return '';
    var b = chart.background;
    var html = "<section class='ph-chart' data-patient-history='" + esc(patientId) + "' aria-label='Patient history and current care'>" +
      '<h2>Patient history and current care</h2>' +
      "<p class='ph-source'>" + (b ? 'Synthetic sample history · intake dated ' + date(SAMPLE_DATE) + '. ' : 'Background history not yet recorded. ') +
      'Current care below reads the saved hospital records. Sample entries are fictional; home medicines are not prescription orders.</p><div class=\'ph-grid\'>';
    html += panel('Current visit and recorded care', pairs(chart.present), true);
    html += panel('Past medical and surgical history', b ? pairs([['Past medical history',b.medical],['Operations and procedures',b.surgical],['Family history',b.family]]) : '<p>No background history recorded for this patient. The care team can document it during assessment.</p>');
    html += panel('Lifestyle, prevention and support', b ? pairs([['Social history',b.social],['Vaccinations and prevention',b.prevention],['Daily living and communication',b.support]]) : '<p>Social, vaccination and support history not recorded.</p>');
    html += panel('Medicines', pairs([['Reported home medicines',b ? b.homeMedicines : 'Not recorded']]) +
      '<h4>Pharmacy prescriptions</h4>' + (chart.medications.length ? '<ul class=\'ph-list\'>' + chart.medications.map(function (r) { return '<li><b>' + esc(r.drug) + '</b><span>' + esc([r.dosage,r.status,r.orderedAt && date(r.orderedAt)].filter(Boolean).join(' · ')) + '</span></li>'; }).join('') + '</ul>' : '<p>No prescription order recorded. Home medicines above have not been ordered by this view.</p>'));
    html += panel('Laboratory ' + (chart.patientView ? 'results' : 'activity'), chart.labs.length ? '<ul class=\'ph-list\'>' + chart.labs.map(function (r) {
      var result = r.result || {};
      return '<li><b>' + esc(r.test) + '</b><span>' + esc(r.status) + (r.status === 'Validated' && result.value != null ? ' · ' + esc([result.value,result.unit,result.flag].filter(Boolean).join(' ')) : '') + '</span></li>';
    }).join('') + '</ul>' : '<p>' + (chart.patientView ? 'No released laboratory result recorded.' : 'No laboratory order recorded.') + '</p>');
    var unmatchedVisits = b ? b.visits.filter(function (visit) {
      return !chart.encounters.some(function (e) { return e.sampleKey === 'isabel-history-v1:' + visit.date; });
    }) : [];
    html += panel('Previous visits', b ? (unmatchedVisits.length ? "<ol class='ph-timeline'>" + unmatchedVisits.slice().sort(function (a,c) { return c.date.localeCompare(a.date); }).map(function (visit) {
      return '<li><time datetime=\'' + esc(visit.date) + "'>" + esc(date(visit.date)) + '</time><h4>' + esc(visit.title) + '</h4><p>' + esc(visit.summary) + "</p><span class='ph-provider'>" + esc(visit.provider) + ' · Synthetic past-visit summary</span></li>';
    }).join('') + '</ol>' : '<p>All dated summaries are linked to their hospital encounter below.</p>') : '<p>No previous visit summary recorded.</p>', true);
    html += panel('Hospital encounter record', chart.encounters.length ? '<ul class=\'ph-list\'>' + chart.encounters.map(function (e) {
      var summary = b && b.visits.filter(function (visit) { return e.sampleKey === 'isabel-history-v1:' + visit.date; })[0];
      return '<li><b>' + esc(e.id + ' · ' + e.status) + '</b><span>' + esc([date(e.openedAt),e.dept,e.provider].filter(Boolean).join(' · ')) + '</span>' +
        (summary ? '<span>' + esc(summary.title) + ' · ' + esc(summary.summary) + '</span>' : '') +
        (e.closedAt ? '<span>Closed ' + esc(date(e.closedAt)) + (e.disposition ? ' · ' + esc(e.disposition) : '') + '</span>' : '') + '</li>';
    }).join('') + '</ul>' : '<p>No encounter opened in the hospital workflow.</p>', true);
    if (!chart.patientView) html += panel('Nursing progress notes', chart.notes.length ? '<ul class=\'ph-list\'>' + chart.notes.slice().reverse().map(function (n) {
      return '<li><b>' + esc(HIS.format.dateTime(n.at) + ' · ' + n.by) + '</b><p>' + esc(n.body) + '</p>' + (n.plan ? '<p>' + esc(n.plan) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' : '<p>No nursing progress note recorded. The dated past-visit summaries are shown above.</p>', true);
    return html + '</div></section>';
  }
  function renderHistory(patientId) {
    var chart = get(patientId);
    if (!chart) return '';
    var b = chart.background;
    var html = "<div class='ph-modal-history'><section class='ph-chart'><p class='ph-source'>" +
      (b ? 'Synthetic sample history · intake dated ' + date(SAMPLE_DATE) + '. ' : 'Background history not yet recorded. ') +
      'Current care details come from the saved hospital record.</p><div class=\'ph-grid\'>';
    html += panel('Current assessment', pairs(chart.present.slice(1,8)));
    html += panel('Past medical and surgical history', b ? pairs([['Past medical history',b.medical],['Operations and procedures',b.surgical],['Family history',b.family]]) : '<p>No background history recorded.</p>');
    html += panel('Lifestyle, prevention and support', b ? pairs([['Social history',b.social],['Vaccinations and prevention',b.prevention],['Daily living and communication',b.support]]) : '<p>No background history recorded.</p>');
    html += panel('Previous visits', b ? "<ol class='ph-timeline'>" + b.visits.slice().sort(function (a,c) { return c.date.localeCompare(a.date); }).map(function (visit) {
      return '<li><time datetime=\'' + esc(visit.date) + "'>" + esc(date(visit.date)) + '</time><h4>' + esc(visit.title) + '</h4><p>' + esc(visit.summary) + "</p><span class='ph-provider'>" + esc(visit.provider) + ' · Synthetic past-visit summary</span></li>';
    }).join('') + '</ol>' : '<p>No previous visit summary recorded.</p>', true);
    if (!chart.patientView) html += panel('Nursing progress notes', chart.notes.length ? '<ul class=\'ph-list\'>' + chart.notes.slice().reverse().map(function (n) {
      return '<li><b>' + esc(HIS.format.dateTime(n.at) + ' · ' + n.by) + '</b><p>' + esc(n.body) + '</p>' + (n.plan ? '<p>' + esc(n.plan) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' : '<p>No nursing progress note recorded.</p>', true);
    return html + '</div></section></div>';
  }
  function renderBackground(patientId) {
    var chart = get(patientId), b = chart && chart.background;
    if (!chart) return '';
    var html = "<section class='ph-chart' data-patient-history='" + esc(patientId) + "' aria-label='Patient background and past visits'><h2>Patient background and past visits</h2>" +
      "<p class='ph-source'>" + (b ? 'Synthetic sample history · intake dated ' + date(SAMPLE_DATE) + '. ' : 'Background history not yet recorded. ') +
      'Current consultations, prescriptions and validated results are shown in their sections above.</p><div class=\'ph-grid\'>';
    html += panel('Past medical and surgical history', b ? pairs([['Past medical history',b.medical],['Operations and procedures',b.surgical],['Family history',b.family]]) : '<p>No background history recorded.</p>');
    html += panel('Lifestyle, prevention and support', b ? pairs([['Social history',b.social],['Vaccinations and prevention',b.prevention],['Daily living and communication',b.support]]) : '<p>Social, vaccination and support history not recorded.</p>');
    html += panel('Previous visits', b ? "<ol class='ph-timeline'>" + b.visits.slice().sort(function (a,c) { return c.date.localeCompare(a.date); }).map(function (visit) {
      return '<li><time datetime=\'' + esc(visit.date) + "'>" + esc(date(visit.date)) + '</time><h4>' + esc(visit.title) + '</h4><p>' + esc(visit.summary) + "</p><span class='ph-provider'>" + esc(visit.provider) + ' · Synthetic past-visit summary</span></li>';
    }).join('') + '</ol>' : '<p>No previous visit summary recorded.</p>', true);
    return html + '</div></section>';
  }
  HIS.patientHistory = {get:get,visits:visits,render:render,renderHistory:renderHistory,renderBackground:renderBackground};
})();
