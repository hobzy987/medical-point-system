// ═══════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════
let config={medicalPointName:'',medicalPointNameAr:''};
let state={
  records:[],pending:[],patients:[],
  schedule:{},// {doctorName: {day: {start,end}, night: {start,end}, ...}}
  specialities:["طب عام - General Medicine","طب أطفال - Pediatrics","طب نسائية - Gynecology","جراحة عامة - General Surgery","طب عيون - Ophthalmology","طب أسنان - Dentistry","طب جلدية - Dermatology","طب عظام - Orthopedics","طب قلب - Cardiology","طب أعصاب - Neurology","طب نفسي - Psychiatry","طب باطني - Internal Medicine","أنف أذن حنجرة - ENT","طب مسالك بولية - Urology"],
  doctors:{},
  serviceTypes:["كشف أولي - Initial Consultation","متابعة - Follow-up","طوارئ - Emergency","إحالة - Referral","فحوصات مخبرية - Lab Tests","تصوير شعاعي - Radiology","علاج طبيعي - Physiotherapy","تطعيم - Vaccination"],
  workTypes:["علاج - Treatment","وقاية - Prevention","تشخيص - Diagnosis","إعادة تأهيل - Rehabilitation","رعاية أولية - Primary Care"],
  nationalities:["لبناني - Lebanese","سوري - Syrian","فلسطيني - Palestinian","عراقي - Iraqi","أردني - Jordanian","مصري - Egyptian","أخرى - Other"],
  missingItems:["أدوية - Medications","معدات طبية - Medical Equipment","مستلزمات مخبرية - Lab Supplies","لقاحات - Vaccines","مواد تعقيم - Sterilization Materials","أجهزة تصوير - Imaging Equipment","سوائل وريدية - IV Fluids","أدوات جراحية - Surgical Tools","لا شيء - Nothing Missing"],
  insuranceProviders:["وزارة الصحة - Ministry of Health","الضمان الاجتماعي - NSSF","تعاونية موظفي الدولة - State Employees Coop","الجيش اللبناني - Lebanese Army","قوى الأمن - ISF","بلا ضمان - Uninsured","أخرى - Other"]
};
let currentView='form',formStep=0,formData=freshForm(),submitted=false,selectedDate='',searchTerm='',deleteConfirmId=null,completeModalId=null,editModalId=null,editSource='',dispensingMode=false;
let completeData={numVisits:1,numMedications:0,serviceType:'',missingItems:[],missingNotes:'',vitals:{bp:'',hr:'',temp:'',weight:'',notes:''}};
let dispensingData={patientId:null,prescribedBy:'',dispensedBy:'',numMedications:0,notes:''};
let patientSearch='';
let reportDateFrom='',reportDateTo='';

function freshForm(){return{firstName:'',lastName:'',fatherName:'',motherFirstName:'',motherLastName:'',dateOfBirth:'',placeOfRecord:'',recordNumber:'',nationality:'',phone:'',shelterPlace:'',insuranceProvider:'',medicalPointPlace:'',workType:'',speciality:'',doctorName:'',pmh:'',psh:'',allergy:'',smoking:'',bloodGroup:''}}
function todayStr(){return new Date().toLocaleDateString('ar-LB')}
function nowTime(){return new Date().toLocaleTimeString('ar-LB')}
function allDates(){return[...new Set(state.records.map(r=>r.date))].sort().reverse()}
function activeDate(){return selectedDate||todayStr()}
function dateRecords(d){return state.records.filter(r=>r.date===(d||activeDate()))}
function doctorsForSpec(s){return state.doctors[s]||[]}
function allDoctorsList(){const all=[];Object.values(state.doctors).forEach(ds=>ds.forEach(d=>{if(!all.includes(d))all.push(d)}));return all}
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function $(id){return document.getElementById(id)}

// Format date DD/MM/YYYY
function fmtDOB(v){if(!v)return'—';const parts=v.split('-');if(parts.length===3)return parts[2]+'/'+parts[1]+'/'+parts[0];return v}

// Find or create patient profile
function findPatient(firstName,lastName,phone){
  return state.patients.find(p=>p.firstName===firstName&&p.lastName===lastName&&p.phone===phone);
}
function savePatientProfile(data){
  const existing=state.patients.findIndex(p=>p.firstName===data.firstName&&p.lastName===data.lastName&&p.phone===data.phone);
  const profile={firstName:data.firstName,lastName:data.lastName,fatherName:data.fatherName,motherFirstName:data.motherFirstName,motherLastName:data.motherLastName,dateOfBirth:data.dateOfBirth,placeOfRecord:data.placeOfRecord,recordNumber:data.recordNumber,nationality:data.nationality,phone:data.phone,shelterPlace:data.shelterPlace,insuranceProvider:data.insuranceProvider,pmh:data.pmh,psh:data.psh,allergy:data.allergy,smoking:data.smoking,bloodGroup:data.bloodGroup,id:data.patientProfileId||Date.now()};
  if(existing>=0){profile.id=state.patients[existing].id;state.patients[existing]=profile}
  else state.patients.push(profile);
  return profile.id;
}

// ═══════════════════════════════════════════
// PERSISTENCE
// ═══════════════════════════════════════════
async function loadAll(){
  try{config=await window.api.getConfig()}catch(e){config={medicalPointName:'Medical Point',medicalPointNameAr:'النقطة الطبية'}}
  try{
    const d=await window.api.loadData();
    if(d){state.records=d.records||[];state.pending=d.pending||[];state.patients=d.patients||[];state.schedule=d.schedule||{};
      ['specialities','serviceTypes','workTypes','nationalities','missingItems','insuranceProviders'].forEach(k=>{if(d[k]?.length)state[k]=d[k]});
      if(d.doctors)state.doctors=d.doctors}
  }catch(e){}
  $('navTitle').textContent=config.medicalPointName||'Medical Point';
  $('navSubtitle').textContent=config.medicalPointNameAr||'النقطة الطبية';
  render();
}
async function saveAll(){try{await window.api.saveData(state)}catch(e){}}

// ═══════════════════════════════════════════
// VIEWS
// ═══════════════════════════════════════════
function switchView(v){currentView=v;submitted=false;completeModalId=null;editModalId=null;dispensingMode=false;render()}
function render(){
  const pc=state.pending.length;
  $('navTabs').innerHTML=['form','pending','patients','records','schedule','report','settings'].map(v=>{
    const labels={form:'📝 Register',pending:'⏳ Pending',patients:'👥 Patients',records:'📋 Records',schedule:'📅 Schedule',report:'📊 Report',settings:'⚙ Settings'};
    const badge=v==='pending'&&pc>0?`<span class="nav-badge">${pc}</span>`:v==='patients'?`<span class="nav-badge" style="background:var(--green)">${state.patients.length}</span>`:'';
    return`<button class="nav-tab ${currentView===v?'active':''}" onclick="switchView('${v}')">${labels[v]}${badge}</button>`;
  }).join('');
  ['form','pending','patients','records','schedule','report','settings'].forEach(id=>$('view-'+id)?.classList.toggle('hidden',id!==currentView));
  if(currentView==='form')renderForm();else if(currentView==='pending')renderPending();
  else if(currentView==='patients')renderPatients();
  else if(currentView==='records')renderRecords();else if(currentView==='schedule')renderSchedule();
  else if(currentView==='report')renderReport();else if(currentView==='settings')renderSettings();
  // Always render modals
  renderEditModal();
}

function fieldHTML(label,labelAr,content,req){return`<div class="field"><div class="field-label"><span>${label} ${req?'<span class="req">*</span>':''}</span><span class="ar">${labelAr}</span></div>${content}</div>`}
function selectHTML(id,options,value,ph,dis){return`<select id="${id}" onchange="formUpdate('${id.replace('f-','')}')" ${dis?'disabled':''}><option value="">${ph}</option>${options.map(o=>`<option value="${esc(o)}" ${value===o?'selected':''}>${esc(o)}</option>`).join('')}</select>`}

// ═══════════════════════════════════════════
// FORM — with patient lookup
// ═══════════════════════════════════════════
function renderForm(){
  const el=$('view-form');
  if(submitted){
    el.innerHTML=`<div class="card success"><div class="success-icon">✓</div>
      <h2 style="font-size:22px;font-weight:700;color:var(--forest);margin-bottom:4px">Patient Registered</h2>
      <p class="font-ar" style="font-size:18px;color:var(--green);font-weight:600;margin-bottom:4px">تم تسجيل المريض</p>
      <p style="color:var(--text-light);font-size:13px;margin-bottom:6px">${esc(formData.firstName)} ${esc(formData.lastName)} → ${esc(formData.doctorName)}</p>
      <p style="color:var(--orange);font-size:12px;font-weight:600;margin-bottom:24px">Added to pending list — في قائمة الانتظار</p>
      <div class="flex-center"><button class="btn btn-primary" onclick="printA5AndNew(state.pending[0])">🖨 Print & New Patient</button>
      <button class="btn" onclick="newPatient()">+ New Patient</button><button class="btn" onclick="switchView('pending')">⏳ Pending</button></div></div>`;return}

  // Patient search/lookup bar
  let lookupHTML=`<div class="card mb-3" style="padding:14px 18px">
    <div class="flex-between" style="gap:10px">
      <div style="flex:1"><input id="patientLookup" placeholder="Search existing patient by name or phone — بحث مريض سابق..." value="${esc(patientSearch)}" oninput="patientSearch=this.value;renderPatientSuggestions()" style="font-size:13px"></div>
      <button class="btn btn-sm" onclick="dispensingMode=true;render()">💊 Dispense Only</button>
    </div>
    <div id="patientSuggestions"></div>
  </div>`;

  // Dispensing-only mode
  if(dispensingMode){
    el.innerHTML=lookupHTML+renderDispensingForm();return}

  const stepN=[['Patient Info','معلومات المريض'],['Medical Point','النقطة الطبية']];
  let sHTML='<div class="stepper">';
  stepN.forEach(([en,ar],i)=>{const c=i<formStep?'done':i===formStep?'active':'pending';
    sHTML+=`<div class="step ${i<formStep?'clickable':''}" ${i<formStep?`onclick="goStep(${i})"`:''}>
    <div class="step-circle ${c}">${i<formStep?'✓':i+1}</div>
    <div class="step-label ${i===formStep?'active':''}">${en}<br><span class="font-ar" style="font-size:10px">${ar}</span></div></div>`;
    if(i<1)sHTML+=`<div class="step-line ${i<formStep?'done':''}"></div>`});
  sHTML+='</div>';
  let fHTML='';
  if(formStep===0){
    fHTML=`<div class="row row-2">${fieldHTML('First Name','الاسم',`<input id="f-firstName" value="${esc(formData.firstName)}" oninput="formUpdate('firstName')" placeholder="الاسم الأول">`,true)}
    ${fieldHTML('Last Name','الشهرة',`<input id="f-lastName" value="${esc(formData.lastName)}" oninput="formUpdate('lastName')" placeholder="اسم العائلة">`,true)}</div>
    ${fieldHTML("Father's Name",'اسم الأب',`<input id="f-fatherName" value="${esc(formData.fatherName)}" oninput="formUpdate('fatherName')">`)}
    <div class="row row-2">${fieldHTML("Mother's First",'اسم الأم',`<input id="f-motherFirstName" value="${esc(formData.motherFirstName)}" oninput="formUpdate('motherFirstName')">`)}
    ${fieldHTML("Mother's Last",'شهرة الأم',`<input id="f-motherLastName" value="${esc(formData.motherLastName)}" oninput="formUpdate('motherLastName')">`)}</div>
    <div class="row row-3">
      ${fieldHTML('Date of Birth','تاريخ الولادة',`<input id="f-dateOfBirth" type="date" value="${esc(formData.dateOfBirth)}" oninput="formUpdate('dateOfBirth')">`)}
      ${fieldHTML('Nationality','الجنسية',selectHTML('f-nationality',state.nationalities,formData.nationality,'— Select —'),true)}
      ${fieldHTML('Phone','رقم الهاتف',`<input id="f-phone" type="tel" value="${esc(formData.phone)}" oninput="formUpdate('phone')" placeholder="+961 ...">`,true)}
    </div>
    <div class="row row-2">${fieldHTML('Place of Record','محل السجل',`<input id="f-placeOfRecord" value="${esc(formData.placeOfRecord)}" oninput="formUpdate('placeOfRecord')">`)}
    ${fieldHTML('Record Number','رقم السجل',`<input id="f-recordNumber" value="${esc(formData.recordNumber)}" oninput="formUpdate('recordNumber')">`)}</div>
    <div class="row row-2">${fieldHTML('Shelter Place','مكان الإيواء',`<input id="f-shelterPlace" value="${esc(formData.shelterPlace)}" oninput="formUpdate('shelterPlace')">`)}
    ${fieldHTML('Insurance','الجهة الضامنة',selectHTML('f-insuranceProvider',state.insuranceProviders,formData.insuranceProvider,'— Select —'))}</div>
    <div class="section-title mb-2 mt-3" style="font-size:11px;border-top:1px solid var(--tan);padding-top:12px"><span>Medical History — السوابق الطبية</span></div>
    <div class="row row-3">
      ${fieldHTML('Blood Group','فئة الدم',`<select id="f-bloodGroup" onchange="formUpdate('bloodGroup')"><option value="">—</option>${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g=>`<option value="${g}" ${formData.bloodGroup===g?'selected':''}>${g}</option>`).join('')}</select>`)}
      ${fieldHTML('Smoking','التدخين',`<select id="f-smoking" onchange="formUpdate('smoking')"><option value="">—</option>${['Non-smoker - غير مدخن','Smoker - مدخن','Ex-smoker - مدخن سابق'].map(s=>`<option value="${esc(s)}" ${formData.smoking===s?'selected':''}>${esc(s)}</option>`).join('')}</select>`)}
      ${fieldHTML('Allergy','حساسية',`<input id="f-allergy" value="${esc(formData.allergy)}" oninput="formUpdate('allergy')" placeholder="e.g. Penicillin">`)}
    </div>
    <div class="row row-2">
      ${fieldHTML('PMH (Past Medical History)','السوابق المرضية',`<input id="f-pmh" value="${esc(formData.pmh)}" oninput="formUpdate('pmh')" placeholder="e.g. DM, HTN...">`)}
      ${fieldHTML('PSH (Past Surgical History)','السوابق الجراحية',`<input id="f-psh" value="${esc(formData.psh)}" oninput="formUpdate('psh')" placeholder="e.g. Appendectomy...">`)}
    </div>`;
  } else {
    fHTML=`${fieldHTML('Medical Point','مكان النقطة الطبية',`<input id="f-medicalPointPlace" value="${esc(formData.medicalPointPlace)}" oninput="formUpdate('medicalPointPlace')">`,true)}
    ${fieldHTML('Work Type','نوع العمل الطبي',selectHTML('f-workType',state.workTypes,formData.workType,'— Select —'))}
    ${fieldHTML('Speciality','الاختصاص المطلوب',selectHTML('f-speciality',state.specialities,formData.speciality,'— Select —'),true)}
    ${fieldHTML('Doctor','اسم الطبيب',selectHTML('f-doctorName',doctorsForSpec(formData.speciality),formData.doctorName,formData.speciality?'— Select Doctor —':'— Select speciality first —',!formData.speciality),true)}`}
  const cg=canProceed();
  const nav=`<div class="flex-between mt-4" style="padding-top:16px;border-top:1px solid var(--tan)">
    ${formStep>0?`<button class="btn" onclick="goStep(${formStep-1})">← Previous</button>`:'<div></div>'}
    ${formStep<1?`<button class="btn btn-primary" ${cg?'':`disabled`} onclick="goStep(${formStep+1})">Next →</button>`
    :`<button class="btn btn-primary" ${cg?'':`disabled`} onclick="submitForm()" style="font-size:14px;padding:10px 28px">Register — تسجيل ✓</button>`}</div>`;
  const qs=(state.pending.length||state.records.length)?`<div class="quick-stats">
    <span>⏳ Pending: <strong style="color:var(--orange)">${state.pending.length}</strong></span>
    <span>✓ Today: <strong style="color:var(--forest)">${dateRecords(todayStr()).length}</strong></span>
    <span>📋 Total: <strong style="color:var(--forest)">${state.records.length}</strong></span></div>`:'';
  el.innerHTML=lookupHTML+renderVisitHistory()+sHTML+`<div class="card">${fHTML}${nav}</div>`+qs;
  if(formStep===1&&!formData.medicalPointPlace){const i=$('f-medicalPointPlace');if(i){i.value=config.medicalPointName;formData.medicalPointPlace=config.medicalPointName;setTimeout(function(){formUpdate('_refresh')},10)}}
}

function getPatientVisits(pid){return state.records.filter(r=>r.patientProfileId===pid)}
function getVisitCount(pid){return getPatientVisits(pid).length}

function renderPatientSuggestions(){
  const box=$('patientSuggestions');if(!box)return;
  if(!patientSearch||patientSearch.length<2){box.innerHTML='';return}
  const terms=patientSearch.toLowerCase().split(/\s+/).filter(Boolean);
  const matches=state.patients.filter(p=>{
    const fields=[p.firstName,p.lastName,p.phone,p.fatherName].map(f=>(f||'').toLowerCase());
    return terms.every(t=>fields.some(f=>f.includes(t)));
  }).slice(0,8);
  if(!matches.length){box.innerHTML='<p style="font-size:12px;color:var(--text-light);padding:6px 0">No matching patients found</p>';return}
  box.innerHTML=`<div style="border:1px solid var(--border);border-radius:8px;margin-top:8px;max-height:250px;overflow-y:auto;background:var(--cream)">
    ${matches.map(p=>{const vc=getVisitCount(p.id);
      return`<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid var(--tan);cursor:pointer;transition:background 0.15s" onclick="loadPatientProfile(${p.id})" onmouseover="this.style.background='var(--sand)'" onmouseout="this.style.background=''">
      <div><strong style="color:var(--forest);font-size:14px">${esc(p.firstName)} ${esc(p.lastName)}</strong>
        <span style="color:var(--text-light);font-size:11px;margin-left:6px">${esc(p.fatherName?'('+p.fatherName+')':'')}</span>
        <div style="font-size:11px;color:var(--text-mid)">${esc(p.phone||'')}${p.dateOfBirth?' · '+fmtDOB(p.dateOfBirth):''}${p.bloodGroup?' · '+p.bloodGroup:''}</div></div>
      <div style="text-align:right"><span style="font-size:12px;color:var(--green);font-weight:600">Load →</span>
        ${vc>0?`<div style="font-size:10px;color:var(--orange);font-weight:600">${vc} visit${vc>1?'s':''}</div>`:''}</div></div>`}).join('')}</div>`
}

let loadedPatientId=null;

function loadPatientProfile(id){
  const p=state.patients.find(x=>x.id===id);if(!p)return;
  formData={...freshForm(),...p,patientProfileId:p.id};
  loadedPatientId=id;
  patientSearch='';formStep=0;dispensingMode=false;render();
}

function renderVisitHistory(){
  if(!loadedPatientId)return'';
  const visits=getPatientVisits(loadedPatientId);
  const p=state.patients.find(x=>x.id===loadedPatientId);
  const pName=p?p.firstName+' '+p.lastName:'';
  const closeBtn=`<button class="btn-icon btn" onclick="loadedPatientId=null;render()" title="Close" style="font-size:16px;margin-left:6px">✕</button>`;
  if(!visits.length)return`<div class="card mb-3" style="padding:14px 18px"><div class="flex-between"><div class="section-title" style="font-size:11px;margin:0"><span>📋 ${esc(pName)} — Visit History</span></div><div style="display:flex;align-items:center"><button class="btn btn-sm" onclick="openEditModal(${loadedPatientId},'patients')" style="font-size:10px">✏️ Edit</button><span style="color:var(--text-muted);font-size:11px;margin-left:6px">No previous visits</span>${closeBtn}</div></div></div>`;
  return`<div class="card mb-3" style="padding:14px 18px">
    <div class="flex-between mb-2"><div class="section-title" style="font-size:11px;margin:0"><span>📋 ${esc(pName)} — Visit History سجل الزيارات</span></div><div style="display:flex;align-items:center"><button class="btn btn-sm" onclick="openEditModal(${loadedPatientId},'patients')" style="font-size:10px">✏️ Edit</button><span style="color:var(--forest);font-weight:700;font-size:12px;margin-left:6px">${visits.length} visit${visits.length>1?'s':''}</span>${closeBtn}</div></div>
    <div style="max-height:200px;overflow-y:auto;border:1px solid var(--border);border-radius:8px">
      <table class="data-table" style="font-size:11px"><thead><tr><th>Date</th><th>Doctor</th><th>Service</th><th>Vis.</th><th>Med.</th><th>Vitals</th></tr></thead>
        <tbody>${visits.map(v=>{const vt=v.vitals||{};const vs=[vt.bp?'BP:'+vt.bp:'',vt.hr?'HR:'+vt.hr:'',vt.temp?'T:'+vt.temp:''].filter(Boolean).join(' ');
          return`<tr><td>${v.date}<br><span style="color:var(--text-muted)">${v.time}</span></td><td>${esc(v.doctorName)}</td><td style="font-size:10px">${esc(v.serviceType||'—')}</td><td style="text-align:center">${v.numVisits||0}</td><td style="text-align:center">${v.numMedications||0}</td><td style="font-size:10px">${vs||'—'}</td></tr>`}).join('')}
        </tbody></table></div></div>`;
}

// Dispensing-only form (prescription without visit)
function renderDispensingForm(){
  const allDocs=allDoctorsList();
  const pList=state.patients;
  let patientOpts=pList.map(p=>`<option value="${p.id}" ${dispensingData.patientId===p.id?'selected':''}>${esc(p.firstName)} ${esc(p.lastName)} — ${esc(p.phone)}</option>`).join('');
  return`<div class="card"><div class="section-title"><span>💊 Dispense Prescription Only</span><span class="ar font-ar">صرف وصفة بدون زيارة</span></div>
    ${fieldHTML('Patient','المريض',`<select id="disp-patient" onchange="dispensingData.patientId=parseInt(this.value)"><option value="">— Select Patient —</option>${patientOpts}</select>`,true)}
    ${fieldHTML('Prescribed By','الطبيب الواصف',`<div style="display:flex;gap:6px"><select style="flex:1" onchange="if(this.value){dispensingData.prescribedBy=this.value;render()}"><option value="">— Select Doctor —</option>${allDocs.map(d=>`<option value="${esc(d)}" ${dispensingData.prescribedBy===d?'selected':''}>${esc(d)}</option>`).join('')}</select><span style="font-size:11px;color:var(--text-light);padding-top:8px">or</span><input style="flex:1" value="${esc(dispensingData.prescribedBy)}" oninput="dispensingData.prescribedBy=this.value" placeholder="Type doctor name manually"></div>`,true)}
    ${fieldHTML('Dispensed By','صيدلي الصرف',`<input id="disp-dispensed" value="${esc(dispensingData.dispensedBy)}" oninput="dispensingData.dispensedBy=this.value" placeholder="Pharmacist name">`,true)}
    ${fieldHTML('Medications Count','عدد الأدوية',`<div class="num-stepper"><button onclick="dispensingData.numMedications=Math.max(0,dispensingData.numMedications-1);render()">−</button><input type="number" value="${dispensingData.numMedications}" onchange="dispensingData.numMedications=Math.max(0,parseInt(this.value)||0)" style="width:56px;text-align:center;border-radius:0"><button onclick="dispensingData.numMedications++;render()">+</button></div>`)}
    ${fieldHTML('Notes','ملاحظات',`<textarea id="disp-notes" oninput="dispensingData.notes=this.value">${esc(dispensingData.notes)}</textarea>`)}
    <div class="flex-between mt-4" style="padding-top:16px;border-top:1px solid var(--tan)">
      <button class="btn" onclick="dispensingMode=false;dispensingData={patientId:null,prescribedBy:'',dispensedBy:'',numMedications:0,notes:''};render()">← Back</button>
      <button class="btn btn-primary" ${dispensingData.patientId&&dispensingData.prescribedBy&&dispensingData.dispensedBy?'':'disabled'} onclick="submitDispensing()">Dispense — صرف ✓</button>
    </div></div>`;
}
function submitDispensing(){
  if(!dispensingData.patientId||!dispensingData.prescribedBy||!dispensingData.dispensedBy)return;
  const p=state.patients.find(x=>x.id===dispensingData.patientId);if(!p)return;
  const record={...p,id:Date.now(),date:todayStr(),time:nowTime(),status:'dispensed',serviceType:'صرف وصفة - Prescription Dispensing',doctorName:dispensingData.prescribedBy,dispensedBy:dispensingData.dispensedBy,numMedications:dispensingData.numMedications,numVisits:0,missingItems:[],missingNotes:dispensingData.notes,speciality:'',workType:'',medicalPointPlace:config.medicalPointName};
  state.records.unshift(record);
  dispensingData={patientId:null,prescribedBy:'',dispensedBy:'',numMedications:0,notes:''};
  dispensingMode=false;saveAll();
  alert('Prescription dispensed — تم صرف الوصفة');render();
}

// ═══════════════════════════════════════════
// PATIENTS VIEW
// ═══════════════════════════════════════════
let patientListSearch='';
function renderPatients(){
  const el=$('view-patients');if(!el)return;
  let pts=[...state.patients];
  if(patientListSearch){const terms=patientListSearch.toLowerCase().split(/\s+/).filter(Boolean);pts=pts.filter(p=>{const f=[p.firstName,p.lastName,p.phone,p.fatherName].map(x=>(x||'').toLowerCase());return terms.every(t=>f.some(x=>x.includes(t)))})}
  let rows='';pts.forEach((p,i)=>{const vc=getVisitCount(p.id);const lastVisit=getPatientVisits(p.id)[0];
    rows+=`<tr>
      <td style="font-weight:600;color:var(--text-light)">${i+1}</td>
      <td style="font-weight:600">${esc(p.firstName)} ${esc(p.lastName)}</td>
      <td>${esc(p.fatherName||'—')}</td>
      <td>${fmtDOB(p.dateOfBirth)}</td>
      <td>${esc(p.phone||'—')}</td>
      <td>${esc(p.bloodGroup||'—')}</td>
      <td>${esc(p.insuranceProvider||'—')}</td>
      <td style="text-align:center;font-weight:600;color:${vc>0?'var(--forest)':'var(--text-muted)'}">${vc}</td>
      <td style="font-size:11px;color:var(--text-light)">${lastVisit?lastVisit.date:'—'}</td>
      <td><div style="display:flex;gap:3px">
        <button class="btn-icon btn" onclick="openEditModal(${p.id},'patients')" title="Edit">✏️</button>
        <button class="btn-icon btn" onclick="loadPatientAndRegister(${p.id})" title="Register Visit">📝</button>
      </div></td></tr>`});
  el.innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Patient Database <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">قاعدة بيانات المرضى</span></h2><p style="font-size:12px;color:var(--text-light)">${state.patients.length} patients</p></div></div>
    <div class="mb-3"><input placeholder="Search patients... بحث..." value="${esc(patientListSearch)}" oninput="patientListSearch=this.value;render()"></div>
    ${pts.length===0?`<div class="card text-center" style="padding:50px;color:var(--text-light)">${state.patients.length===0?'No patients registered yet':'No matching patients'}</div>`
    :`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Name</th><th>Father</th><th>DOB</th><th>Phone</th><th>BG</th><th>Insurance</th><th>Visits</th><th>Last Visit</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`}`;
}
function loadPatientAndRegister(id){loadPatientProfile(id);switchView('form')}

function formUpdate(k){
  setTimeout(function(){
    var e=$('f-'+k);
    if(e) formData[k]=e.value;
    if(k==='speciality'){formData.doctorName='';render();return}
    var cg=canProceed();
    var btns=document.querySelectorAll('#view-form .btn-primary');
    for(var i=0;i<btns.length;i++){var b=btns[i];if(cg){b.removeAttribute('disabled')}else{b.setAttribute('disabled','disabled')}}
  },0);
}
function canProceed(){if(formStep===0)return formData.firstName&&formData.lastName&&formData.nationality&&formData.phone;return formData.medicalPointPlace&&formData.speciality&&formData.doctorName}
function goStep(s){formStep=s;render()}
function submitForm(){
  if(!canProceed())return;
  const profId=savePatientProfile(formData);
  state.pending.unshift({...formData,patientProfileId:profId,id:Date.now(),date:todayStr(),time:nowTime(),status:'pending'});
  submitted=true;saveAll();render();
}
function newPatient(){formData=freshForm();formStep=0;submitted=false;patientSearch='';loadedPatientId=null;render()}
function printA5AndNew(r){printA5(r);setTimeout(newPatient,300)}

// ═══════════════════════════════════════════
// PENDING — with vital signs on complete
// ═══════════════════════════════════════════
let deletePendingConfirm=null;
let editPendingId=null;

function deletePending(id){state.pending=state.pending.filter(r=>r.id!==id);deletePendingConfirm=null;saveAll();render()}

function openEditPendingVisit(id){editPendingId=id;render()}
function renderEditPendingVisit(){
  const mr=$('modal-root');if(!editPendingId)return;
  const r=state.pending.find(x=>x.id===editPendingId);if(!r){mr.innerHTML='';return}
  const specDocs=doctorsForSpec(r.speciality);
  mr.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this){editPendingId=null;render()}">
    <div class="modal-card">
      <h3 style="font-size:18px;font-weight:700;color:var(--forest);margin-bottom:4px">Edit Visit — تعديل الزيارة</h3>
      <p style="font-size:14px;color:var(--text-mid);margin-bottom:16px"><strong>${esc(r.firstName)} ${esc(r.lastName)}</strong></p>
      ${fieldHTML('Medical Point','النقطة الطبية',`<input value="${esc(r.medicalPointPlace)}" oninput="updPendingField(${r.id},'medicalPointPlace',this.value)">`)}
      ${fieldHTML('Work Type','نوع العمل',`<select onchange="updPendingField(${r.id},'workType',this.value)"><option value="">—</option>${state.workTypes.map(w=>`<option value="${esc(w)}" ${r.workType===w?'selected':''}>${esc(w)}</option>`).join('')}</select>`)}
      ${fieldHTML('Speciality','الاختصاص',`<select onchange="updPendingSpec(${r.id},this.value)"><option value="">—</option>${state.specialities.map(s=>`<option value="${esc(s)}" ${r.speciality===s?'selected':''}>${esc(s)}</option>`).join('')}</select>`,true)}
      ${fieldHTML('Doctor','الطبيب',`<select onchange="updPendingField(${r.id},'doctorName',this.value)"><option value="">—</option>${doctorsForSpec(r.speciality).map(d=>`<option value="${esc(d)}" ${r.doctorName===d?'selected':''}>${esc(d)}</option>`).join('')}</select>`,true)}
      <div class="flex-between mt-4" style="padding-top:16px;border-top:1px solid var(--tan)">
        <button class="btn" onclick="editPendingId=null;render()">Close</button>
        <button class="btn btn-primary" onclick="editPendingId=null;saveAll();render()">Save ✓</button>
      </div>
    </div></div>`
}
function updPendingField(id,k,v){const r=state.pending.find(x=>x.id===id);if(r)r[k]=v}
function updPendingSpec(id,v){const r=state.pending.find(x=>x.id===id);if(r){r.speciality=v;r.doctorName='';render()}}

function renderPending(){
  const el=$('view-pending');const tp=state.pending.filter(r=>r.date===todayStr()),op=state.pending.filter(r=>r.date!==todayStr());
  function pc(r){return`<div class="pending-card"><div class="pending-header">
    <div><span class="pending-name">${esc(r.firstName)} ${esc(r.lastName)}</span><span style="font-size:11px;color:var(--text-light);margin-left:8px">${r.time}</span></div>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
      <span class="pending-badge badge-pending">⏳</span>
      <button class="btn btn-sm btn-success" onclick="openCompleteModal(${r.id})">✓ Complete</button>
      <button class="btn btn-sm" onclick="openEditPendingVisit(${r.id})">✏️ Edit</button>
      <button class="btn btn-sm btn-icon" onclick="printA5ById(${r.id},'pending')">🖨</button>
      ${deletePendingConfirm===r.id
        ?`<button class="btn btn-sm btn-danger" onclick="deletePending(${r.id})">Confirm ✓</button><button class="btn btn-sm" onclick="deletePendingConfirm=null;render()">Cancel</button>`
        :`<button class="btn btn-sm btn-icon" onclick="deletePendingConfirm=${r.id};render()" title="Delete" style="color:var(--red)">✕</button>`}
    </div></div>
    <div class="pending-details">
      <div><div class="pending-detail-label">Speciality</div>${esc(r.speciality)}</div>
      <div><div class="pending-detail-label">Doctor</div>${esc(r.doctorName)}</div>
      <div><div class="pending-detail-label">Phone</div>${esc(r.phone)}</div>
      ${r.shelterPlace?`<div><div class="pending-detail-label">Shelter</div>${esc(r.shelterPlace)}</div>`:''}
      ${r.insuranceProvider?`<div><div class="pending-detail-label">Insurance</div>${esc(r.insuranceProvider)}</div>`:''}
      ${r.dateOfBirth?`<div><div class="pending-detail-label">DOB</div>${fmtDOB(r.dateOfBirth)}</div>`:''}
    </div></div>`}
  el.innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Pending <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">قائمة الانتظار</span></h2>
    <p style="font-size:12px;color:var(--text-light)">${state.pending.length} waiting</p></div></div>
    ${state.pending.length===0?`<div class="card text-center" style="padding:50px;color:var(--text-light)">No pending patients</div>`
    :`${tp.length?`<div class="section-title mb-2"><span>Today</span><span class="ar font-ar">${todayStr()}</span></div>${tp.map(pc).join('')}`:''}
     ${op.length?`<div class="section-title mb-2 mt-3"><span>Previous Days</span></div>${op.map(pc).join('')}`:''}`}`;
  renderCompleteModal();
  if(editPendingId)renderEditPendingVisit();
}
function openCompleteModal(id){completeModalId=id;const p=state.pending.find(r=>r.id===id);completeData={numVisits:1,numMedications:0,serviceType:'',missingItems:[],missingNotes:'',vitals:{bp:'',hr:'',temp:'',weight:'',bloodGroup:p?.bloodGroup||'',notes:''}};render()}
function renderCompleteModal(){
  const mr=$('modal-root');if(!completeModalId){if(mr&&!editModalId&&!editPendingId)mr.innerHTML='';return}
  const p=state.pending.find(r=>r.id===completeModalId);if(!p){mr.innerHTML='';return}
  const v=completeData.vitals;
  const chips=state.missingItems.map(m=>`<button class="chip ${completeData.missingItems.includes(m)?'selected':''}" onclick="toggleCompleteMissing('${esc(m)}')">${esc(m)}</button>`).join('');
  mr.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this){completeModalId=null;render()}">
    <div class="modal-card">
      <h3 style="font-size:18px;font-weight:700;color:var(--forest);margin-bottom:4px">Complete Visit — إنهاء الزيارة</h3>
      <p style="font-size:14px;color:var(--text-mid);margin-bottom:16px"><strong>${esc(p.firstName)} ${esc(p.lastName)}</strong> → ${esc(p.doctorName)}</p>
      <div class="section-title mb-2" style="font-size:11px"><span>Vital Signs — العلامات الحيوية</span></div>
      <div class="row row-3 mb-3">
        ${fieldHTML('Blood Pressure','ضغط الدم',`<input value="${esc(v.bp)}" oninput="completeData.vitals.bp=this.value" placeholder="120/80">`)}
        ${fieldHTML('Heart Rate','نبض القلب',`<input value="${esc(v.hr)}" oninput="completeData.vitals.hr=this.value" placeholder="bpm">`)}
        ${fieldHTML('Blood Group','فئة الدم',`<select onchange="completeData.vitals.bloodGroup=this.value"><option value="">—</option>${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g=>`<option value="${g}" ${(v.bloodGroup||p.bloodGroup)===g?'selected':''}>${g}</option>`).join('')}</select>`)}
      </div>
      <div class="row row-2 mb-3">
        ${fieldHTML('Temperature','الحرارة',`<input value="${esc(v.temp)}" oninput="completeData.vitals.temp=this.value" placeholder="°C">`)}
        ${fieldHTML('Weight','الوزن',`<input value="${esc(v.weight)}" oninput="completeData.vitals.weight=this.value" placeholder="kg">`)}
      </div>
      <div class="row row-2 mb-3">
        ${fieldHTML('Visits','عدد الزيارات',`<div class="num-stepper"><button onclick="stepC('numVisits',-1)">−</button><input type="number" value="${completeData.numVisits}" onchange="completeData.numVisits=Math.max(0,parseInt(this.value)||0)" style="width:56px;text-align:center;border-radius:0"><button onclick="stepC('numVisits',1)">+</button></div>`)}
        ${fieldHTML('Medications','أدوية مستلمة',`<div class="num-stepper"><button onclick="stepC('numMedications',-1)">−</button><input type="number" value="${completeData.numMedications}" onchange="completeData.numMedications=Math.max(0,parseInt(this.value)||0)" style="width:56px;text-align:center;border-radius:0"><button onclick="stepC('numMedications',1)">+</button></div>`)}
      </div>
      ${fieldHTML('Service','نوع الخدمة',`<select onchange="completeData.serviceType=this.value"><option value="">— Select —</option>${state.serviceTypes.map(s=>`<option value="${esc(s)}" ${completeData.serviceType===s?'selected':''}>${esc(s)}</option>`).join('')}</select>`,true)}
      ${fieldHTML('Missing','نواقص',`<div class="chip-group">${chips}</div>`)}
      ${fieldHTML('Notes','ملاحظات',`<textarea oninput="completeData.missingNotes=this.value">${esc(completeData.missingNotes)}</textarea>`)}
      <div class="flex-between mt-4" style="padding-top:16px;border-top:1px solid var(--tan)">
        <button class="btn" onclick="completeModalId=null;render()">Cancel</button>
        <button class="btn btn-primary" ${completeData.serviceType?'':'disabled'} onclick="completeVisit(${p.id})" style="font-size:14px;padding:10px 28px">Complete ✓</button></div>
    </div></div>`}
function stepC(k,d){completeData[k]=Math.max(0,(completeData[k]||0)+d);render()}
function toggleCompleteMissing(item){const i=completeData.missingItems.indexOf(item);if(i>=0)completeData.missingItems.splice(i,1);else completeData.missingItems.push(item);render()}
function completeVisit(id){if(!completeData.serviceType)return;const i=state.pending.findIndex(r=>r.id===id);if(i<0)return;
  state.records.unshift({...state.pending[i],...completeData,status:'completed',completedTime:nowTime()});state.pending.splice(i,1);completeModalId=null;saveAll();render()}
function printA5ById(id,src){const l=src==='pending'?state.pending:state.records;const r=l.find(x=>x.id===id);if(r)printA5(r)}

// ═══════════════════════════════════════════
// EDIT PATIENT MODAL
// ═══════════════════════════════════════════
function openEditModal(id,source){editModalId=id;editSource=source;render()}
function renderEditModal(){
  const mr=$('modal-root');
  if(!editModalId){
    // Don't clear if another modal is using it
    if(!completeModalId&&!editPendingId)mr.innerHTML='';
    return;
  }
  const list=editSource==='pending'?state.pending:editSource==='records'?state.records:state.patients;
  const r=list.find(x=>x.id===editModalId);if(!r){mr.innerHTML='';editModalId=null;return}
  const fields=[['firstName','First Name','الاسم'],['lastName','Last Name','الشهرة'],['fatherName','Father','الأب'],['motherFirstName','Mother First','اسم الأم'],['motherLastName','Mother Last','شهرة الأم'],['phone','Phone','الهاتف'],['shelterPlace','Shelter','مكان الإيواء'],['placeOfRecord','Record Place','محل السجل'],['recordNumber','Record #','رقم السجل']];
  let flds=fields.map(([k,en,ar])=>`<div class="field"><div class="field-label"><span>${en}</span><span class="ar">${ar}</span></div><input id="edit-${k}" value="${esc(r[k])}" oninput="updateEditField('${k}',this.value)"></div>`).join('');
  flds+=`<div class="field"><div class="field-label"><span>DOB</span><span class="ar">تاريخ الولادة</span></div><input type="date" value="${esc(r.dateOfBirth)}" oninput="updateEditField('dateOfBirth',this.value)"></div>`;
  flds+=`<div class="field"><div class="field-label"><span>Nationality</span><span class="ar">الجنسية</span></div><select onchange="updateEditField('nationality',this.value)"><option value="">—</option>${state.nationalities.map(n=>`<option value="${esc(n)}" ${r.nationality===n?'selected':''}>${esc(n)}</option>`).join('')}</select></div>`;
  flds+=`<div class="field"><div class="field-label"><span>Insurance</span><span class="ar">الجهة الضامنة</span></div><select onchange="updateEditField('insuranceProvider',this.value)"><option value="">—</option>${state.insuranceProviders.map(n=>`<option value="${esc(n)}" ${r.insuranceProvider===n?'selected':''}>${esc(n)}</option>`).join('')}</select></div>`;
  flds+=`<div style="border-top:1px solid var(--tan);padding-top:10px;margin-top:6px"><div class="field-label" style="margin-bottom:8px"><span>MEDICAL HISTORY</span><span class="ar">السوابق الطبية</span></div></div>`;
  flds+=`<div class="field"><div class="field-label"><span>Blood Group</span><span class="ar">فئة الدم</span></div><select onchange="updateEditField('bloodGroup',this.value)"><option value="">—</option>${['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g=>`<option value="${g}" ${r.bloodGroup===g?'selected':''}>${g}</option>`).join('')}</select></div>`;
  flds+=`<div class="field"><div class="field-label"><span>Smoking</span><span class="ar">التدخين</span></div><select onchange="updateEditField('smoking',this.value)"><option value="">—</option>${['Non-smoker - غير مدخن','Smoker - مدخن','Ex-smoker - مدخن سابق'].map(s=>`<option value="${esc(s)}" ${r.smoking===s?'selected':''}>${esc(s)}</option>`).join('')}</select></div>`;
  flds+=`<div class="field"><div class="field-label"><span>Allergy</span><span class="ar">حساسية</span></div><input value="${esc(r.allergy)}" oninput="updateEditField('allergy',this.value)" placeholder="e.g. Penicillin"></div>`;
  flds+=`<div class="field"><div class="field-label"><span>PMH</span><span class="ar">السوابق المرضية</span></div><input value="${esc(r.pmh)}" oninput="updateEditField('pmh',this.value)"></div>`;
  flds+=`<div class="field"><div class="field-label"><span>PSH</span><span class="ar">السوابق الجراحية</span></div><input value="${esc(r.psh)}" oninput="updateEditField('psh',this.value)"></div>`;
  mr.innerHTML=`<div class="modal-overlay" onclick="if(event.target===this){editModalId=null;render()}">
    <div class="modal-card">
      <div class="flex-between" style="margin-bottom:16px"><h3 style="font-size:18px;font-weight:700;color:var(--forest);margin:0">Edit Patient — تعديل المريض</h3>
        <button class="btn-icon btn" onclick="editModalId=null;render()" style="font-size:18px">✕</button></div>
    <div style="max-height:60vh;overflow-y:auto">${flds}</div>
    <div class="flex-between mt-4" style="padding-top:16px;border-top:1px solid var(--tan)">
      <button class="btn" onclick="editModalId=null;render()">Cancel — إلغاء</button>
      <button class="btn btn-primary" onclick="saveEdit()">Save — حفظ ✓</button></div></div></div>`}
function updateEditField(k,v){
  const list=editSource==='pending'?state.pending:editSource==='records'?state.records:state.patients;
  const r=list.find(x=>x.id===editModalId);if(r)r[k]=v;
}
function saveEdit(){
  const profileFields=['firstName','lastName','fatherName','motherFirstName','motherLastName','dateOfBirth','placeOfRecord','recordNumber','nationality','phone','shelterPlace','insuranceProvider','pmh','psh','allergy','smoking','bloodGroup'];
  const list=editSource==='pending'?state.pending:editSource==='records'?state.records:state.patients;
  const r=list.find(x=>x.id===editModalId);
  if(r){
    if(editSource==='patients'){
      // Editing the profile directly — also update any matching pending/records
      state.pending.filter(x=>x.patientProfileId===r.id).forEach(x=>{profileFields.forEach(k=>{x[k]=r[k]})});
      state.records.filter(x=>x.patientProfileId===r.id).forEach(x=>{profileFields.forEach(k=>{x[k]=r[k]})});
      // Also update the current form if this patient is loaded
      if(loadedPatientId===r.id){profileFields.forEach(k=>{formData[k]=r[k]})}
    } else if(r.patientProfileId){
      const p=state.patients.find(x=>x.id===r.patientProfileId);
      if(p){profileFields.forEach(k=>{p[k]=r[k]})}
    }
  }
  editModalId=null;saveAll();render();
}

// ═══════════════════════════════════════════
// RECORDS
// ═══════════════════════════════════════════
function renderRecords(){
  const dates=allDates(),ad=activeDate();let recs=selectedDate==='__all__'?[...state.records]:state.records.filter(r=>r.date===ad);
  if(searchTerm){const s=searchTerm.toLowerCase();recs=recs.filter(r=>`${r.firstName} ${r.lastName} ${r.phone} ${r.doctorName} ${r.speciality}`.toLowerCase().includes(s))}
  let dOpts=`<option value="">Today</option>`;dates.forEach(d=>{dOpts+=`<option value="${esc(d)}" ${selectedDate===d?'selected':''}>${d}${d===todayStr()?' (today)':''}</option>`});
  dOpts+=`<option value="__all__" ${selectedDate==='__all__'?'selected':''}>All Days</option>`;
  let rows='';recs.forEach((r,i)=>{rows+=`<tr><td style="font-weight:600;color:var(--text-light)">${i+1}</td><td style="font-weight:600">${esc(r.firstName)} ${esc(r.lastName)}</td><td>${esc(r.phone)}</td><td style="font-size:11px">${esc(r.speciality||r.serviceType||'—')}</td><td>${esc(r.doctorName)}</td><td style="font-size:11px">${esc(r.serviceType||'—')}</td><td style="text-align:center">${r.numVisits||0}</td><td style="text-align:center">${r.numMedications||0}</td><td style="color:var(--text-light);font-size:11px">${r.date}<br>${r.time}</td><td><div style="display:flex;gap:3px"><button class="btn-icon btn" onclick="openEditModal(${r.id},'records')">✏️</button><button class="btn-icon btn" onclick="printA5ById(${r.id},'records')">🖨</button>${deleteConfirmId===r.id?`<button class="btn-icon btn btn-danger" onclick="deleteRec(${r.id})">✓</button>`:`<button class="btn-icon btn" onclick="confirmDel(${r.id})">✕</button>`}</div></td></tr>`});
  $('view-records').innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Records <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">السجلات</span></h2><p style="font-size:12px;color:var(--text-light)">${state.records.length} total — ${recs.length} shown</p></div>
    <div class="flex-center gap-2"><select onchange="selectedDate=this.value;render()" style="font-size:12px;padding:6px 28px 6px 10px;min-width:130px">${dOpts}</select><button class="btn btn-sm" onclick="exportCSV()">📊 Export</button><button class="btn btn-sm" onclick="printList()">🖨</button>${state.records.length?`<button class="btn btn-sm btn-danger" onclick="clearRecs()">🗑</button>`:''}</div></div>
    <div class="mb-3"><input placeholder="Search... بحث..." value="${esc(searchTerm)}" oninput="searchTerm=this.value;render()"></div>
    ${recs.length===0?`<div class="card text-center" style="padding:50px;color:var(--text-light)">${state.records.length===0?'No records yet':'No results'}</div>`
    :`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Speciality</th><th>Doctor</th><th>Service</th><th>Vis.</th><th>Med.</th><th>Date</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`}`}
function confirmDel(id){deleteConfirmId=id;render()}
function deleteRec(id){state.records=state.records.filter(r=>r.id!==id);deleteConfirmId=null;saveAll();render()}
function clearRecs(){if(confirm('Delete ALL records?\nحذف جميع السجلات؟')){state.records=[];saveAll();render()}}

// ═══════════════════════════════════════════
// SCHEDULE
// ═══════════════════════════════════════════
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const DAYS_AR=['الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت','الأحد'];
function renderSchedule(){
  const docs=allDoctorsList();
  let content='';
  if(!docs.length){content='<div class="card text-center" style="padding:50px;color:var(--text-light)">Add doctors in Settings first</div>'}
  else{
    content=docs.map(doc=>{
      const sched=state.schedule[doc]||{};
      let rows=DAYS.map((day,di)=>{
        const d=sched[day]||{dayStart:'',dayEnd:'',nightStart:'',nightEnd:''};
        return`<tr><td style="font-weight:600;font-size:12px">${day}<br><span class="font-ar" style="font-size:11px;color:var(--text-light)">${DAYS_AR[di]}</span></td>
          <td><input type="time" value="${d.dayStart||''}" onchange="updSched('${esc(doc)}','${day}','dayStart',this.value)" style="font-size:12px;padding:4px 6px"></td>
          <td><input type="time" value="${d.dayEnd||''}" onchange="updSched('${esc(doc)}','${day}','dayEnd',this.value)" style="font-size:12px;padding:4px 6px"></td>
          <td><input type="time" value="${d.nightStart||''}" onchange="updSched('${esc(doc)}','${day}','nightStart',this.value)" style="font-size:12px;padding:4px 6px"></td>
          <td><input type="time" value="${d.nightEnd||''}" onchange="updSched('${esc(doc)}','${day}','nightEnd',this.value)" style="font-size:12px;padding:4px 6px"></td></tr>`}).join('');
      return`<div class="card mb-3"><div class="section-title"><span>${esc(doc)}</span></div>
        <div class="data-table-wrap"><table class="data-table"><thead><tr><th>Day</th><th>Day Start</th><th>Day End</th><th>Night Start</th><th>Night End</th></tr></thead><tbody>${rows}</tbody></table></div></div>`
    }).join('');
  }
  $('view-schedule').innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Doctor Schedule <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">جدول الأطباء</span></h2></div>
    <div class="flex-center gap-2"><button class="btn btn-sm" onclick="printSchedule('day')">🌞 Print Day</button><button class="btn btn-sm" onclick="printSchedule('night')">🌙 Print Night</button><button class="btn btn-sm" onclick="printSchedule('all')">🖨 Print Full</button></div></div>${content}`;
}
function updSched(doc,day,field,val){
  if(!state.schedule[doc])state.schedule[doc]={};
  if(!state.schedule[doc][day])state.schedule[doc][day]={dayStart:'',dayEnd:'',nightStart:'',nightEnd:''};
  state.schedule[doc][day][field]=val;saveAll();
}
function printSchedule(shift){
  const docs=allDoctorsList();const N=config.medicalPointName||'MP',A=config.medicalPointNameAr||'';
  const shiftLabel=shift==='day'?'Day Shift — دوام نهاري':shift==='night'?'Night Shift — دوام ليلي':'Full Schedule — الجدول الكامل';
  let tableH='<tr><th>Doctor الطبيب</th>';DAYS.forEach((d,i)=>{tableH+=`<th>${d}<br><span style="font-weight:400">${DAYS_AR[i]}</span></th>`});tableH+='</tr>';
  let tableB='';
  docs.forEach(doc=>{
    const s=state.schedule[doc]||{};
    tableB+='<tr><td style="font-weight:700;font-size:11px">'+esc(doc)+'</td>';
    DAYS.forEach(day=>{
      const d=s[day]||{};
      let cell='';
      if(shift==='day'||shift==='all'){if(d.dayStart||d.dayEnd)cell+='🌞 '+(d.dayStart||'?')+' - '+(d.dayEnd||'?')}
      if(shift==='all'&&cell)cell+='<br>';
      if(shift==='night'||shift==='all'){if(d.nightStart||d.nightEnd)cell+='🌙 '+(d.nightStart||'?')+' - '+(d.nightEnd||'?')}
      tableB+=`<td style="font-size:10px">${cell||'—'}</td>`;
    });
    tableB+='</tr>';
  });
  const w=window.open('','_blank','width=1000,height=700');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Noto+Kufi+Arabic:wght@400;500;600;700&display=swap');@page{size:A4 landscape;margin:10mm}*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Outfit',sans-serif;padding:15px;color:#2C2418;font-size:11px}h1{font-size:18px;color:#1B4332;text-align:center;margin-bottom:2px}.sub{text-align:center;color:#2D6A4F;font-size:13px;font-weight:600;margin-bottom:10px}table{width:100%;border-collapse:collapse}th{background:#1B4332;color:#F5F0E8;padding:8px 6px;text-align:center;font-size:10px}td{padding:6px;border:1px solid #E8E0D4;text-align:center;font-size:10px}tr:nth-child(even){background:#F9F6F0}.footer{text-align:center;margin-top:10px;font-size:8px;color:#A89E8E}</style></head><body>
  <h1>${esc(N)} — ${shiftLabel}</h1><div class="sub">${esc(A)}</div>
  <table><thead>${tableH}</thead><tbody>${tableB}</tbody></table>
  <div class="footer">${new Date().toLocaleString('en-GB')}</div></body></html>`);
  w.document.close();setTimeout(()=>w.print(),400);
}

// ═══════════════════════════════════════════
// REPORT — with custom date range
// ═══════════════════════════════════════════
function renderReport(){
  const dates=allDates(),ad=activeDate();
  // Build date options
  let dOpts=`<option value="">Today</option>`;dates.forEach(d=>{dOpts+=`<option value="${esc(d)}" ${selectedDate===d?'selected':''}>${d}${d===todayStr()?' (today)':''}</option>`});
  dOpts+=`<option value="__all__" ${selectedDate==='__all__'?'selected':''}>All Days — كل الأيام</option>`;
  dOpts+=`<option value="__range__" ${selectedDate==='__range__'?'selected':''}>Custom Range — نطاق مخصص</option>`;

  // Get records based on selection
  let recs;
  if(selectedDate==='__range__'&&reportDateFrom&&reportDateTo){
    // Filter records whose date appears between from and to in the sorted dates list
    const sortedDates=allDates().reverse();// oldest first
    const fromI=sortedDates.indexOf(reportDateFrom);
    const toI=sortedDates.indexOf(reportDateTo);
    if(fromI>=0&&toI>=0){
      const rangeDates=sortedDates.slice(Math.min(fromI,toI),Math.max(fromI,toI)+1);
      recs=state.records.filter(r=>rangeDates.includes(r.date));
    } else recs=[];
  } else if(selectedDate==='__all__'){recs=[...state.records]}
  else {recs=dateRecords(ad)}

  // Range picker HTML
  let rangeHTML='';
  if(selectedDate==='__range__'){
    const dateInputs=dates.map(d=>`<option value="${esc(d)}" >${d}</option>`).join('');
    rangeHTML=`<div class="card mb-3" style="padding:12px 18px"><div class="flex-center gap-2">
      <span style="font-size:12px;font-weight:600;color:var(--text-mid)">From:</span>
      <select onchange="reportDateFrom=this.value;render()" style="font-size:12px;padding:5px 24px 5px 8px;min-width:120px"><option value="">— Start —</option>${dates.map(d=>`<option value="${esc(d)}" ${reportDateFrom===d?'selected':''}>${d}</option>`).join('')}</select>
      <span style="font-size:12px;font-weight:600;color:var(--text-mid)">To:</span>
      <select onchange="reportDateTo=this.value;render()" style="font-size:12px;padding:5px 24px 5px 8px;min-width:120px"><option value="">— End —</option>${dates.map(d=>`<option value="${esc(d)}" ${reportDateTo===d?'selected':''}>${d}</option>`).join('')}</select>
    </div></div>`;
  }

  const dateLabel=selectedDate==='__range__'?(reportDateFrom&&reportDateTo?reportDateFrom+' → '+reportDateTo:'Select range'):selectedDate==='__all__'?'All Days':ad;

  if(!recs.length){$('view-report').innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Report</h2><p style="font-size:12px;color:var(--text-light)">${dateLabel}</p></div><select onchange="selectedDate=this.value;render()" style="font-size:12px;padding:6px 28px 6px 10px;min-width:130px">${dOpts}</select></div>${rangeHTML}<div class="card text-center" style="padding:50px;color:var(--text-light)">No data for this period</div>`;return}
  const sC={},dC={},svC={},mC={},dV={},dM={};let tM=0,tV=0;
  recs.forEach(r=>{sC[r.speciality||'dispensing']=(sC[r.speciality||'dispensing']||0)+1;dC[r.doctorName]=(dC[r.doctorName]||0)+1;if(r.serviceType)svC[r.serviceType]=(svC[r.serviceType]||0)+1;const v=r.numVisits||0,m=r.numMedications||0;tM+=m;tV+=v;dV[r.doctorName]=(dV[r.doctorName]||0)+v;dM[r.doctorName]=(dM[r.doctorName]||0)+m;(r.missingItems||[]).forEach(mi=>{if(mi!=='لا شيء - Nothing Missing')mC[mi]=(mC[mi]||0)+1})});
  function bc(data,color){const max=Math.max(...Object.values(data),1);return Object.entries(data).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="bar-row"><div class="bar-label">${esc(k)}</div><div class="bar-track"><div class="bar-fill" style="width:${(v/max)*100}%;background:${color}"><span class="bar-val">${v}</span></div></div></div>`).join('')}
  let dt='<table class="data-table"><thead><tr><th>Doctor</th><th style="text-align:center">Patients</th><th style="text-align:center">Visits</th><th style="text-align:center">Medications</th></tr></thead><tbody>';
  Object.keys(dC).sort((a,b)=>dC[b]-dC[a]).forEach(d=>{dt+=`<tr><td>${esc(d)}</td><td style="text-align:center">${dC[d]}</td><td style="text-align:center">${dV[d]||0}</td><td style="text-align:center">${dM[d]||0}</td></tr>`});
  dt+=`<tr style="font-weight:700;border-top:2px solid var(--forest)"><td>Total</td><td style="text-align:center">${recs.length}</td><td style="text-align:center">${tV}</td><td style="text-align:center">${tM}</td></tr></tbody></table>`;
  $('view-report').innerHTML=`<div class="flex-between mb-3"><div><h2 style="font-size:18px;font-weight:700;color:var(--forest)">Report <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">تقرير</span></h2><p style="font-size:12px;color:var(--text-light)">${dateLabel}</p></div>
    <div class="flex-center gap-2"><select onchange="selectedDate=this.value;render()" style="font-size:12px;padding:6px 28px 6px 10px;min-width:130px">${dOpts}</select><button class="btn btn-sm" onclick="printReport()">🖨 Report</button><button class="btn btn-sm" onclick="printList()">📋 List</button></div></div>
    ${rangeHTML}
    <div class="stat-cards"><div class="stat-card"><div class="stat-num" style="color:var(--forest)">${recs.length}</div><div class="stat-label">Patients</div></div><div class="stat-card"><div class="stat-num" style="color:var(--green)">${tV}</div><div class="stat-label">Visits</div></div><div class="stat-card"><div class="stat-num" style="color:var(--sage)">${tM}</div><div class="stat-label">Medications</div></div><div class="stat-card"><div class="stat-num" style="color:var(--orange)">${state.pending.length}</div><div class="stat-label">Pending</div></div></div>
    <div class="card mb-3"><div class="section-title"><span>Per Doctor</span><span class="ar font-ar">لكل طبيب</span></div><div class="data-table-wrap">${dt}</div></div>
    <div class="card mb-3"><div class="section-title"><span>By Speciality</span><span class="ar font-ar">حسب الاختصاص</span></div>${bc(sC,'var(--forest)')}</div>
    ${Object.keys(svC).length?`<div class="card mb-3"><div class="section-title"><span>By Service</span><span class="ar font-ar">حسب الخدمة</span></div>${bc(svC,'var(--sage)')}</div>`:''}
    ${Object.keys(mC).length?`<div class="alert-box mb-3"><div class="section-title" style="color:var(--amber)"><span>Missing Items</span><span class="ar font-ar">نواقص</span></div>${bc(mC,'var(--amber)')}</div>`:''}`}

// ═══════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════
function renderSettings(){
  function le(title,titleAr,key,items){
    const rows=items.map((it,i)=>`<div class="settings-item"><span class="settings-item-text">${esc(it)}</span><button class="btn-icon btn" onclick="rmItem('${key}',${i})">✕</button></div>`).join('');
    return`<div class="card mb-3"><div class="section-title"><span>${title}</span><span class="ar font-ar">${titleAr}</span></div><div class="settings-list">${rows||'<p style="color:var(--text-light);font-size:13px;padding:8px 0">Empty</p>'}</div><div class="settings-add"><input id="add-${key}" placeholder="Add new..." onkeydown="if(event.key==='Enter')addItem('${key}')"><button class="btn btn-sm btn-primary" onclick="addItem('${key}')">+</button></div></div>`}
  let docH='<div class="card mb-3"><div class="section-title"><span>Doctors</span><span class="ar font-ar">الأطباء</span></div>';
  state.specialities.forEach(sp=>{const docs=state.doctors[sp]||[],sid=sp.replace(/[^a-zA-Z0-9]/g,'_');
    const dr=docs.map((d,i)=>`<div class="settings-item"><span class="settings-item-text">${esc(d)}</span><button class="btn-icon btn" onclick="rmDoc('${esc(sp)}',${i})">✕</button></div>`).join('');
    docH+=`<div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--tan)"><div style="font-size:12px;font-weight:600;color:var(--forest);margin-bottom:6px">${esc(sp)}</div>${dr||'<p style="color:var(--text-muted);font-size:12px">No doctors</p>'}<div class="settings-add"><input id="add-doc-${sid}" placeholder="e.g. د. أحمد" onkeydown="if(event.key==='Enter')addDoc('${esc(sp)}')"><button class="btn btn-sm btn-primary" onclick="addDoc('${esc(sp)}')">+</button></div></div>`});
  docH+='</div>';
  $('view-settings').innerHTML=`<h2 style="font-size:18px;font-weight:700;color:var(--forest);margin-bottom:16px">Settings <span class="font-ar" style="font-size:14px;font-weight:500;color:var(--text-mid)">الإعدادات</span></h2>
    <div class="card mb-3"><div class="section-title"><span>Medical Point</span><span class="ar font-ar">النقطة الطبية</span></div>
    <div class="row row-2"><div class="field"><div class="field-label"><span>Name (EN)</span></div><input id="cfg-n" value="${esc(config.medicalPointName)}" oninput="updCfg()"></div>
    <div class="field"><div class="field-label"><span>Name (AR)</span></div><input id="cfg-a" value="${esc(config.medicalPointNameAr)}" oninput="updCfg()" dir="rtl" class="font-ar"></div></div></div>
    ${le('Specialities','الاختصاصات','specialities',state.specialities)}${docH}
    ${le('Service Types','أنواع الخدمات','serviceTypes',state.serviceTypes)}
    ${le('Work Types','أنواع العمل','workTypes',state.workTypes)}
    ${le('Nationalities','الجنسيات','nationalities',state.nationalities)}
    ${le('Insurance','الجهات الضامنة','insuranceProviders',state.insuranceProviders)}
    ${le('Missing Items','النواقص','missingItems',state.missingItems)}
    <div class="card mb-3"><div class="section-title"><span>Data</span><span class="ar font-ar">البيانات</span></div>
    <div class="flex-center gap-2" style="justify-content:flex-start"><button class="btn btn-sm" onclick="expData()">📤 Export</button><button class="btn btn-sm" onclick="impData()">📥 Import</button><button class="btn btn-sm btn-danger" onclick="clearRecs()">🗑 Clear</button></div></div>
    <div class="card mb-3"><div class="section-title"><span>System Update</span><span class="ar font-ar">تحديث النظام</span></div>
    <p style="font-size:12px;color:var(--text-light);margin-bottom:10px">Upload updated files (app.js, index.html) to apply patches without reinstalling.</p>
    <button class="btn btn-sm btn-warning" onclick="applyUpdate()">🔄 Apply Update</button></div>`}
function addItem(k){const i=$('add-'+k);if(!i||!i.value.trim())return;state[k].push(i.value.trim());saveAll();render()}
function rmItem(k,i){state[k].splice(i,1);saveAll();render()}
function addDoc(sp){const sid=sp.replace(/[^a-zA-Z0-9]/g,'_'),i=$('add-doc-'+sid);if(!i||!i.value.trim())return;if(!state.doctors[sp])state.doctors[sp]=[];state.doctors[sp].push(i.value.trim());saveAll();render()}
function rmDoc(sp,i){if(state.doctors[sp]){state.doctors[sp].splice(i,1);saveAll();render()}}
async function updCfg(){const n=$('cfg-n'),a=$('cfg-a');if(n)config.medicalPointName=n.value;if(a)config.medicalPointNameAr=a.value;try{await window.api.updateConfig(config)}catch(e){}$('navTitle').textContent=config.medicalPointName||'Medical Point';$('navSubtitle').textContent=config.medicalPointNameAr||'النقطة الطبية'}
async function expData(){try{await window.api.exportData()}catch(e){}}
async function impData(){try{const d=await window.api.importData();if(d){Object.assign(state,d);saveAll();render();alert('Imported!')}}catch(e){}}

// ═══════════════════════════════════════════
// PRINT — A5 Prescription (larger font, vital signs area)
// ═══════════════════════════════════════════
function printA5(r){
  const N=config.medicalPointName||'Medical Point',A=config.medicalPointNameAr||'النقطة الطبية';
  const v=r.vitals||{};
  const vitalsLine=[v.bp?'BP: '+v.bp:'',v.hr?'HR: '+v.hr:'',v.temp?'T: '+v.temp+'°C':'',v.weight?'W: '+v.weight+'kg':''].filter(Boolean).join('  |  ');
  const w=window.open('','_blank','width=600,height=850');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Noto+Kufi+Arabic:wght@400;500;600;700&display=swap');
  @page{size:A5 portrait;margin:8mm}*{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Outfit',sans-serif;width:148mm;height:210mm;padding:7mm;color:#2C2418;font-size:13px;display:flex;flex-direction:column}
  .header{border-bottom:2.5px solid #1B4332;padding-bottom:8px}
  .header-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px}
  .mp-name{font-size:17px;font-weight:800;color:#1B4332}.mp-ar{font-family:'Noto Kufi Arabic',sans-serif;font-size:15px;color:#2D6A4F;font-weight:600}
  .slip-id{font-size:10px;color:#8B7E6A;font-weight:600;text-align:right}
  .pg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 14px;font-size:12px}
  .pg-item{display:flex;gap:5px}.pg-l{font-weight:700;color:#5C5347;white-space:nowrap}.pg-v{color:#2C2418;font-weight:500}
  .vitals{background:#F5F0E8;border-radius:6px;padding:6px 10px;margin-top:6px;font-size:12px;color:#5C5347;font-weight:600;display:flex;gap:4px;flex-wrap:wrap}
  .vitals-label{font-size:10px;color:#8B7E6A;margin-right:6px;text-transform:uppercase;letter-spacing:0.05em}
  .vitals-box{border:1px dashed #D4CCC0;border-radius:4px;padding:2px 8px;min-width:70px;min-height:18px;font-size:11px;color:#2C2418}
  .body-area{flex:1;min-height:80mm;border-bottom:1px dashed #D4CCC0;padding:10px 0}
  .rx{font-size:28px;color:#1B4332;font-weight:800;opacity:0.12;margin-bottom:4px}
  .footer{display:flex;justify-content:space-between;align-items:flex-end;padding-top:10px;min-height:40px}
  .f-left{font-size:12px;color:#5C5347}.f-center{text-align:center;font-size:9px;color:#A89E8E}
  .f-right{text-align:center;min-width:140px}
  .f-right .dn{font-size:14px;font-weight:700;color:#1B4332;margin-bottom:2px}.f-right .ds{font-size:10px;color:#8B7E6A}
  .sig-line{border-bottom:1px solid #2C2418;width:130px;height:26px;margin:0 auto 3px}
  </style></head><body>
  <div class="header"><div class="header-top"><div><div class="mp-name">${esc(N)}</div><div class="mp-ar">${esc(A)}</div></div><div class="slip-id">#${String(r.id).slice(-6)}<br>${r.date} — ${r.time}</div></div>
  <div class="pg">
    <div class="pg-item"><span class="pg-l">Name:</span><span class="pg-v">${esc(r.firstName)} ${esc(r.lastName)}</span></div>
    <div class="pg-item"><span class="pg-l">Father:</span><span class="pg-v">${esc(r.fatherName||'—')}</span></div>
    <div class="pg-item"><span class="pg-l">DOB:</span><span class="pg-v">${fmtDOB(r.dateOfBirth)}</span></div>
    <div class="pg-item"><span class="pg-l">Mother:</span><span class="pg-v">${esc(r.motherFirstName||'')} ${esc(r.motherLastName||'')}</span></div>
    <div class="pg-item"><span class="pg-l">Phone:</span><span class="pg-v">${esc(r.phone||'—')}</span></div>
    <div class="pg-item"><span class="pg-l">Nationality:</span><span class="pg-v">${esc(r.nationality||'—')}</span></div>
    <div class="pg-item"><span class="pg-l">Record:</span><span class="pg-v">${esc(r.placeOfRecord||'')}/${esc(r.recordNumber||'')}</span></div>
    <div class="pg-item"><span class="pg-l">Shelter:</span><span class="pg-v">${esc(r.shelterPlace||'—')}</span></div>
    <div class="pg-item"><span class="pg-l">Insurance:</span><span class="pg-v">${esc(r.insuranceProvider||'—')}</span></div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:11px;margin-top:5px;padding:5px 0;border-top:1px solid #E8E0D4">
    <div class="pg-item"><span class="pg-l">Blood Group:</span>${(v.bloodGroup||r.bloodGroup)?`<span class="pg-v" style="color:#C1574A;font-weight:700">${esc(v.bloodGroup||r.bloodGroup)}</span>`:`<span class="pg-v" style="border-bottom:1px solid #999;min-width:50px;display:inline-block">&nbsp;</span>`}</div>
    <div class="pg-item"><span class="pg-l">Smoking:</span><span class="pg-v">${esc(r.smoking||'___')}</span></div>
    <div class="pg-item"><span class="pg-l">PMH:</span><span class="pg-v">${esc(r.pmh||'___')}</span></div>
    <div class="pg-item"><span class="pg-l">PSH:</span><span class="pg-v">${esc(r.psh||'___')}</span></div>
    <div class="pg-item" style="grid-column:1/-1"><span class="pg-l">Allergy:</span><span class="pg-v" style="color:#C1574A">${esc(r.allergy||'NKDA')}</span></div>
  </div>
  <div class="vitals"><span class="vitals-label">Vitals:</span>
    <span class="vitals-box">BP: ${esc(v.bp||'___/___')}</span>
    <span class="vitals-box">HR: ${esc(v.hr||'____')}</span>
    <span class="vitals-box">T: ${esc(v.temp||'____')}°C</span>
    <span class="vitals-box">W: ${esc(v.weight||'____')}kg</span>
  </div>
  </div>
  <div class="body-area"><div class="rx">℞</div></div>
  <div class="footer"><div class="f-left"><div style="font-weight:700">Date:</div><div>${r.date}</div></div>
  <div class="f-center">${esc(N)}<br>${esc(A)}</div>
  <div class="f-right"><div class="sig-line"></div><div class="dn">${esc(r.doctorName||'')}</div><div class="ds">${esc(r.speciality||'')}</div></div></div>
  </body></html>`);w.document.close();setTimeout(()=>w.print(),400)}

// ═══════════════════════════════════════════
// PRINT — Report & List
// ═══════════════════════════════════════════
function printReport(){
  // Use same date logic as renderReport
  let recs;
  const ad=activeDate();
  if(selectedDate==='__range__'&&reportDateFrom&&reportDateTo){
    const sortedDates=allDates().reverse();
    const fromI=sortedDates.indexOf(reportDateFrom);
    const toI=sortedDates.indexOf(reportDateTo);
    if(fromI>=0&&toI>=0){const rangeDates=sortedDates.slice(Math.min(fromI,toI),Math.max(fromI,toI)+1);recs=state.records.filter(r=>rangeDates.includes(r.date))}else recs=[];
  } else if(selectedDate==='__all__'){recs=[...state.records]}
  else {recs=dateRecords(ad)}
  if(!recs.length){alert('No records to print');return}
  const dateLabel=selectedDate==='__range__'?(reportDateFrom+' → '+reportDateTo):selectedDate==='__all__'?'All Days':ad;
  const N=config.medicalPointName||'MP',A=config.medicalPointNameAr||'';
  const sC={},dC={},svC={},mC={},dV={},dM={};let tM=0,tV=0;
  recs.forEach(r=>{sC[r.speciality||'dispensing']=(sC[r.speciality||'dispensing']||0)+1;dC[r.doctorName]=(dC[r.doctorName]||0)+1;if(r.serviceType)svC[r.serviceType]=(svC[r.serviceType]||0)+1;const v=r.numVisits||0,m=r.numMedications||0;tM+=m;tV+=v;dV[r.doctorName]=(dV[r.doctorName]||0)+v;dM[r.doctorName]=(dM[r.doctorName]||0)+m;(r.missingItems||[]).forEach(mi=>{if(mi!=='لا شيء - Nothing Missing')mC[mi]=(mC[mi]||0)+1})});
  const sr=(l,v)=>`<tr><td style="padding:4px 10px;font-weight:600;color:#5C5347;border-bottom:1px solid #E8E0D4">${l}</td><td style="padding:4px 10px;border-bottom:1px solid #E8E0D4">${v}</td></tr>`;
  const mr=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>sr(k,v)).join('');
  let ddt='<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr style="background:#1B4332;color:white"><th style="padding:6px 8px;text-align:left">Doctor</th><th style="padding:6px 8px;text-align:center">Patients</th><th style="padding:6px 8px;text-align:center">Visits</th><th style="padding:6px 8px;text-align:center">Meds</th></tr></thead><tbody>';
  Object.keys(dC).sort((a,b)=>dC[b]-dC[a]).forEach(d=>{ddt+=`<tr><td style="padding:4px 8px;border-bottom:1px solid #E8E0D4">${d}</td><td style="padding:4px 8px;text-align:center;border-bottom:1px solid #E8E0D4">${dC[d]}</td><td style="padding:4px 8px;text-align:center;border-bottom:1px solid #E8E0D4">${dV[d]||0}</td><td style="padding:4px 8px;text-align:center;border-bottom:1px solid #E8E0D4">${dM[d]||0}</td></tr>`});
  ddt+=`<tr style="font-weight:700;border-top:2px solid #1B4332"><td style="padding:4px 8px">Total</td><td style="padding:4px 8px;text-align:center">${recs.length}</td><td style="padding:4px 8px;text-align:center">${tV}</td><td style="padding:4px 8px;text-align:center">${tM}</td></tr></tbody></table>`;
  const w=window.open('','_blank','width=800,height=1000');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Noto+Kufi+Arabic:wght@400;500;600;700&display=swap');@page{size:A4;margin:15mm}*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Outfit',sans-serif;padding:20px;color:#2C2418;font-size:12px;max-width:800px;margin:0 auto}h1{font-size:20px;color:#1B4332;text-align:center}.sub{text-align:center;font-family:'Noto Kufi Arabic',sans-serif;color:#2D6A4F;font-size:16px;font-weight:600;margin-bottom:4px}.date{text-align:center;color:#8B7E6A;margin-bottom:16px}.stats{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:20px}.sc{background:#F5F0E8;border-radius:10px;padding:14px;text-align:center}.sn{font-size:26px;font-weight:800;color:#1B4332}.sl{font-size:10px;color:#8B7E6A;text-transform:uppercase;margin-top:2px}h3{font-size:13px;color:#1B4332;margin:14px 0 6px;text-transform:uppercase;border-bottom:2px solid #1B4332;padding-bottom:4px}table{width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px}table.full th{background:#1B4332;color:#F5F0E8;padding:6px 8px;text-align:left;font-size:10px}table.full td{padding:5px 8px;border-bottom:1px solid #E8E0D4}table.full tr:nth-child(even){background:#FDFBF7}.ma{background:#FFF3E0;border:1px solid #E8A838;border-radius:8px;padding:10px;margin-top:12px}.ma h4{color:#B8860B;font-size:12px;margin-bottom:6px}.footer{text-align:center;margin-top:20px;padding-top:10px;border-top:2px solid #E8E0D4;font-size:9px;color:#A89E8E}</style></head><body>
  <h1>${esc(N)} — Report</h1><div class="sub">تقرير — ${esc(A)}</div><div class="date">${dateLabel}</div>
  <div class="stats"><div class="sc"><div class="sn">${recs.length}</div><div class="sl">Patients</div></div><div class="sc"><div class="sn">${tV}</div><div class="sl">Visits</div></div><div class="sc"><div class="sn">${tM}</div><div class="sl">Meds</div></div><div class="sc"><div class="sn">${state.pending.length}</div><div class="sl">Pending</div></div></div>
  <h3>Per Doctor</h3>${ddt}<h3>By Speciality</h3><table><tbody>${mr(sC)}</tbody></table><h3>By Service</h3><table><tbody>${mr(svC)}</tbody></table>
  ${Object.keys(mC).length?`<div class="ma"><h4>Missing Items</h4><table><tbody>${mr(mC)}</tbody></table></div>`:''}
  <h3>All Patients</h3><table class="full"><thead><tr><th>#</th><th>Name</th><th>Phone</th><th>Insurance</th><th>Speciality</th><th>Doctor</th><th>Service</th><th>Vis.</th><th>Med.</th><th>Time</th></tr></thead><tbody>${recs.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.firstName)} ${esc(r.lastName)}</td><td>${esc(r.phone)}</td><td style="font-size:10px">${esc(r.insuranceProvider||'—')}</td><td style="font-size:10px">${esc(r.speciality||r.serviceType||'—')}</td><td>${esc(r.doctorName)}</td><td style="font-size:10px">${esc(r.serviceType||'—')}</td><td style="text-align:center">${r.numVisits||0}</td><td style="text-align:center">${r.numMedications||0}</td><td>${r.time}</td></tr>`).join('')}</tbody></table>
  <div class="footer">${new Date().toLocaleString('en-GB')} — ${esc(N)}</div></body></html>`);w.document.close();setTimeout(()=>w.print(),400)}

function printList(){
  const ad=activeDate(),recs=selectedDate==='__all__'?[...state.records]:dateRecords(ad);if(!recs.length)return;
  const N=config.medicalPointName||'MP',A=config.medicalPointNameAr||'';
  const w=window.open('','_blank','width=900,height=1000');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Noto+Kufi+Arabic:wght@400;500;600;700&display=swap');@page{size:A4 landscape;margin:10mm}*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Outfit',sans-serif;padding:12px;color:#2C2418;font-size:9px}h1{font-size:15px;color:#1B4332;text-align:center;margin-bottom:2px}.sub{text-align:center;font-family:'Noto Kufi Arabic',sans-serif;color:#2D6A4F;font-size:12px;font-weight:600}.date{text-align:center;color:#8B7E6A;font-size:10px;margin-bottom:8px}table{width:100%;border-collapse:collapse}th{background:#1B4332;color:#F5F0E8;padding:5px 4px;text-align:left;font-size:8px;text-transform:uppercase;white-space:nowrap}td{padding:4px;border-bottom:1px solid #E8E0D4;font-size:9px}tr:nth-child(even){background:#F9F6F0}.footer{text-align:center;margin-top:10px;font-size:7px;color:#A89E8E;border-top:1px solid #E8E0D4;padding-top:4px}.count{text-align:center;margin:6px 0;font-weight:700;color:#1B4332;font-size:11px}</style></head><body>
  <h1>${esc(N)} — Patient List</h1><div class="sub">قائمة المرضى — ${esc(A)}</div><div class="date">${selectedDate==='__all__'?'All':ad}</div><div class="count">Total: ${recs.length}</div>
  <table><thead><tr><th>#</th><th>Name</th><th>Father</th><th>DOB</th><th>Record</th><th>Nationality</th><th>Phone</th><th>Shelter</th><th>Insurance</th><th>Speciality</th><th>Doctor</th><th>Service</th><th>Vis.</th><th>Med.</th><th>Missing</th><th>Time</th></tr></thead><tbody>${recs.map((r,i)=>`<tr><td>${i+1}</td><td><strong>${esc(r.firstName)} ${esc(r.lastName)}</strong></td><td>${esc(r.fatherName||'—')}</td><td>${fmtDOB(r.dateOfBirth)}</td><td>${esc(r.placeOfRecord||'')}/${esc(r.recordNumber||'')}</td><td>${esc(r.nationality||'—')}</td><td>${esc(r.phone||'—')}</td><td>${esc(r.shelterPlace||'—')}</td><td style="font-size:8px">${esc(r.insuranceProvider||'—')}</td><td style="font-size:8px">${esc(r.speciality||r.serviceType||'—')}</td><td>${esc(r.doctorName||'—')}</td><td style="font-size:8px">${esc(r.serviceType||'—')}</td><td style="text-align:center">${r.numVisits||0}</td><td style="text-align:center">${r.numMedications||0}</td><td style="font-size:8px;color:${r.missingItems?.length>0&&!r.missingItems.includes('لا شيء - Nothing Missing')?'#C1574A':'#2D6A4F'}">${r.missingItems?.length>0&&!r.missingItems.includes('لا شيء - Nothing Missing')?r.missingItems.join(', '):'✓'}</td><td>${r.date} ${r.time}</td></tr>`).join('')}</tbody></table>
  <div class="footer">${new Date().toLocaleString('en-GB')} — ${esc(N)}</div></body></html>`);w.document.close();setTimeout(()=>w.print(),400)}

// ═══════════════════════════════════════════
// EXPORT CSV
// ═══════════════════════════════════════════
function exportCSV(){
  const ad=activeDate();const recs=selectedDate==='__all__'?[...state.records]:state.records.filter(r=>r.date===ad);
  if(!recs.length){alert('No records to export');return}
  const headers=['#','First Name','Last Name','Father','Mother','DOB','Nationality','Phone','Shelter','Insurance','Speciality','Doctor','Service','Visits','Medications','Vitals BP','Vitals HR','Vitals Temp','Vitals Weight','Missing','Notes','Date','Time'];
  const csvRows=[headers.join(',')];
  recs.forEach((r,i)=>{const v=r.vitals||{};csvRows.push([i+1,csvVal(r.firstName),csvVal(r.lastName),csvVal(r.fatherName),csvVal((r.motherFirstName||'')+' '+(r.motherLastName||'')),fmtDOB(r.dateOfBirth),csvVal(r.nationality),csvVal(r.phone),csvVal(r.shelterPlace),csvVal(r.insuranceProvider),csvVal(r.speciality),csvVal(r.doctorName),csvVal(r.serviceType),r.numVisits||0,r.numMedications||0,csvVal(v.bp),csvVal(v.hr),csvVal(v.temp),csvVal(v.weight),csvVal((r.missingItems||[]).join('; ')),csvVal(r.missingNotes),csvVal(r.date),csvVal(r.time)].join(','))});
  const blob=new Blob(['\uFEFF'+csvRows.join('\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');
  a.href=url;a.download=(config.medicalPointName||'records').replace(/\s+/g,'-')+'-'+(selectedDate==='__all__'?'all':ad.replace(/\//g,'-'))+'.csv';
  document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
}
function csvVal(v){const s=String(v||'').trim();if(s.includes(',')||s.includes('"')||s.includes('\n'))return'"'+s.replace(/"/g,'""')+'"';return s}

// ═══════════════════════════════════════════
// APPLY UPDATE
// ═══════════════════════════════════════════
function applyUpdate(){
  const input=document.createElement('input');input.type='file';input.accept='.js,.html,.css,.json';input.multiple=true;
  input.onchange=async function(){if(!input.files.length)return;const files=Array.from(input.files);
    if(!confirm('Apply update: '+files.map(f=>f.name).join(', ')+'?\n\nThis will replace files and reload.'))return;
    try{for(const file of files){
      // Strip browser-added suffixes like "app (1).js" → "app.js"
      let cleanName=file.name.replace(/\s*\(\d+\)/g,'').trim();
      await window.api.writeUpdateFile(cleanName,await file.text());
    }
      alert('Update applied! Reloading...');location.reload()}catch(e){alert('Failed: '+e.message)}};
  input.click();
}

// INIT — create dynamic view divs if missing
(function(){
  const app=document.getElementById('app');
  ['patients'].forEach(id=>{
    if(!document.getElementById('view-'+id)){
      const d=document.createElement('div');d.id='view-'+id;d.className='hidden';
      const ref=document.getElementById('view-records');
      if(ref)app.insertBefore(d,ref);else app.appendChild(d);
    }
  });
})();
loadAll();
