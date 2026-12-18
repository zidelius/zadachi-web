(function(){
'use strict';
/* =================== Подключение =================== */
var SUPA_URL='https://avegfmaiutxryomjzoch.supabase.co';
var FN_NAME='assistant-scoped';
var PUSH_URL='https://avegfmaiutxryomjzoch.supabase.co/functions/v1/push';
var RECOVERY_MODE=window.ZADACHI_RECOVERY===true;
if(RECOVERY_MODE)document.documentElement.dataset.recoveryMode='1';
function aiPaused(){if(!RECOVERY_MODE)return false;toast('ИИ временно выключен в резервной версии.');return true;}
var SUPA_KEY='sb_publishable_LQAG5aiqmzc2BOfcgW1YEA_bIeMB9Ut';
var authLink=readAuthLink(location.hash), passwordFlow=null, PASSWORD_FLOW_KEY='zadachi-password-setup';
var sb=window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});

/* An invitation/recovery form belongs to one verified session in this tab, not to the current account by default. */
function readAuthLink(hash){
  if(!hash)return null;
  var p=new URLSearchParams(hash.slice(1)),types=p.getAll('type'),access=p.getAll('access_token'),refresh=p.getAll('refresh_token');
  var relevant=types.some(function(t){return t==='invite'||t==='signup'||t==='recovery';});
  var failed=p.has('error')||p.has('error_code')||p.has('error_description');
  if(!relevant&&!failed)return null;
  return {type:relevant&&types.length===1?types[0]:null,
    access:access.length===1?access[0]:null,refresh:refresh.length===1?refresh[0]:null,failed:failed};
}
function authSessionId(s){
  try{
    var claims=JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return typeof claims.session_id==='string'&&claims.session_id||null;
  }catch(e){return null;}
}
function ownsPasswordFlow(s,flow){
  return !!(s&&s.user&&flow&&flow.until>Date.now()&&s.user.id===flow.user&&
    (flow.sessionId?authSessionId(s)===flow.sessionId:s.access_token===flow.token));
}
function clearPasswordFlow(){
  passwordFlow=null;try{sessionStorage.removeItem(PASSWORD_FLOW_KEY);}catch(e){}
}
function resolvePasswordFlow(session,initFailed){
  if(authLink){
    var link=authLink;authLink=null;clearPasswordFlow();
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    if(initFailed||link.failed||!link.type||!link.access||!link.refresh||!session||
      session.access_token!==link.access||session.refresh_token!==link.refresh){
      return 'Ссылка недействительна или уже использована. Запроси новую или войди обычным способом.';
    }
    passwordFlow={type:link.type,user:session.user.id,sessionId:authSessionId(session),until:Date.now()+3600000};
    if(!passwordFlow.sessionId)passwordFlow.token=session.access_token;
    else try{sessionStorage.setItem(PASSWORD_FLOW_KEY,JSON.stringify(passwordFlow));}catch(e){}
  }else if(!passwordFlow){
    try{
      var saved=JSON.parse(sessionStorage.getItem(PASSWORD_FLOW_KEY)||'null');
      if(saved&&saved.sessionId&&['invite','signup','recovery'].includes(saved.type))passwordFlow=saved;
    }catch(e){}
  }
  if(!ownsPasswordFlow(session,passwordFlow))clearPasswordFlow();
  return '';
}

/* =================== Даты =================== */
var DAYMS=86400000;
function pad(n){return String(n).padStart(2,'0');}
function keyOf(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function fromKey(k){var p=k.split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
function addDays(k,n){var d=fromKey(k);d.setDate(d.getDate()+n);return keyOf(d);}
function T(){return keyOf(new Date());}
function diff(a,b){return Math.round((fromKey(a)-fromKey(b))/DAYMS);}
function dow(k){return (fromKey(k).getDay()+6)%7;}
function nowHM(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes());}
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
function fmt(k,o){return fromKey(k).toLocaleDateString('ru-RU',o);}
function fmtLong(k){return cap(fmt(k,{weekday:'long',day:'numeric',month:'long'}));}
function fmtDM(k){return fmt(k,{day:'numeric',month:'long'});}
function fmtShort(k){return fmt(k,{weekday:'short',day:'numeric',month:'short'});}
function dayWord(k){var d=diff(k,T());if(d===0)return'Сегодня';if(d===1)return'Завтра';if(d===2)return'Послезавтра';if(d===-1)return'Вчера';return cap(fmtShort(k));}
function monthStart(k){var d=fromKey(k);return keyOf(new Date(d.getFullYear(),d.getMonth(),1));}
function addMonths(k,n){var d=fromKey(k);return keyOf(new Date(d.getFullYear(),d.getMonth()+n,1));}
var WD=['пн','вт','ср','чт','пт','сб','вс'];
function plural(n,a,b,c){var m10=n%10,m100=n%100;if(m10===1&&m100!==11)return a;if(m10>=2&&m10<=4&&(m100<10||m100>=20))return b;return c;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function uid(){return 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}

/* =================== Иконки =================== */
var P={
check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',note:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
tasks:'<path d="M4 6.5l2 2 3.5-3.5M13 7h7M4 13.5l2 2 3.5-3.5M13 14h7M13 20h7"/>',bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
repeat:'<path d="M17 3l3 3-3 3M4 12v-2a4 4 0 0 1 4-4h12M7 21l-3-3 3-3M20 12v2a4 4 0 0 1-4 4H4"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
send:'<path d="M4 12l16-8-6 16-2.5-6.5z"/>',eyeoff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c5 0 9 7 9 7a16 16 0 0 1-3 3.6M6.6 6.6C4.3 8.2 3 12 3 12s4 7 9 7a9 9 0 0 0 4.4-1.2"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 19v2H6"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6a5 5 0 0 1 5.5 5.4"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',msg:'<path d="M4 5h16v11H9l-5 4z"/>',inbox:'<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>',
flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',left:'<path d="M15 6l-6 6 6 6"/>',right:'<path d="M9 6l6 6-6 6"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',move:'<path d="M5 12h14M13 6l6 6-6 6"/>',
wave:'<path d="M3 12h4l2-6 4 12 2-6h6"/>',drop:'<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',run:'<circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-6 3 2v5M6 11l3-3 4 1 3 4h3M11 15l-2-4"/>',
leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l8-8"/>',moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',heart:'<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
pill:'<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.5 8.5l5 7"/>',pen:'<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
music:'<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',dumb:'<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/>',
coffee:'<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',bed:'<path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="11" r="1.5"/>',
star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',circle:'<circle cx="12" cy="12" r="7"/>',award:'<circle cx="12" cy="9" r="6"/><path d="M8.5 14l-1.5 7 5-3 5 3-1.5-7"/>',clock2:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',spark:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'
};
function I(n,cls){return '<svg class="i'+(cls?' '+cls:'')+'" viewBox="0 0 24 24" aria-hidden="true">'+(P[n]||P.circle)+'</svg>';}
var HICONS=['book','wave','drop','run','dumb','leaf','moon','sun','heart','pill','pen','music','coffee','bed','star','circle'];
var COLORS=['#141414','#6A5FE0','#3F7D5C','#C0663B','#4A6FB0','#B0476E'];
var LCOLORS=['#8C8A84','#5F7FB8','#C98B5B','#7C9C83','#9B86C4','#C46A6A'];

/* =================== Данные и состояние =================== */
var ME=null,sessionEpoch=0,readyEpoch=-1;
function currentSession(owner,epoch){return !!owner&&ME===owner&&sessionEpoch===epoch;}
function emptyDataLoads(){return {started:0,applied:0,reading:new Set()};}
var DataLoads=emptyDataLoads();
function rememberDuringLoad(kind,id,row){
  if(id==null)return;
  DataLoads.reading.forEach(function(read){read[kind].set(String(id),row);});
}
function mergeSnapshotRows(rows,changes){
  if(!changes.size)return rows;
  var seen=new Set(),merged=[];
  rows.forEach(function(row){
    var id=String(row.id);seen.add(id);
    if(!changes.has(id)){merged.push(row);return;}
    var changed=changes.get(id);
    // While paging, the underlying server row can already be ahead of a delayed event.
    if(changed&&Date.parse(row.updated_at)>Date.parse(changed.updated_at))changed=row;
    if(changed)merged.push(changed);
  });
  var added=[];
  changes.forEach(function(row,id){if(row&&!seen.has(id))added.push(row);});
  return added.reverse().concat(merged);
}
function appReady(){return !!ME&&readyEpoch===sessionEpoch;}
function emptyData(){return {nmembers:[],profiles:[],lists:[],members:[],tasks:[],archivedTasks:[],log:[],habits:[],marks:{},notes:[],archivedNotes:[],templates:[],comments:{},history:{log:null,marks:null}};}
var D=emptyData();
var UI={view:'tasks',tasksMode:'today',taskQuery:'',inboxQuery:'',inboxLimit:20,habitQuery:'',habitLimit:10,habitPending:false,habitPaused:false,habitReturn:false,habitPartial:false,habitDecidedDay:null,habitSpot:null,habitHelp:false,habitLegend:false,archiveQuery:'',archiveLimits:{},filter:'all',cal:'day',calDay:T(),sel:null,q:'',notesLimit:15,noteId:null,sheet:null,quick:''};
var SET_DEF={theme:'light',accent:'#141414',layout:'auto',autoMove:true,quiet:{from:'23:00',to:'08:00'},hours:{from:'09:00',to:'21:00'},rewards:true,assistant:false,showTpl:true,def:{date:'none',time:'none',at:'09:00',every:10,times:0}};
var SET=JSON.parse(JSON.stringify(SET_DEF));
function prof(id){return D.profiles.filter(function(p){return p.id===id;})[0];}
function pname(id){var p=prof(id);return p?(p.name||p.email.split('@')[0]):'?';}
function others(){return D.profiles.filter(function(p){return p.id!==ME;});}
function findTask(id){return D.tasks.filter(function(t){return t.id===id;})[0];}
function findStoredTask(id){return findTask(id)||D.archivedTasks.find(function(t){return t.id===id;});}
function taskStored(row){
  if(!row||!row.id)return;
  rememberDuringLoad('tasks',row.id,row);
  var current=row.archived_at?D.archivedTasks:D.tasks;
  var other=row.archived_at?D.tasks:D.archivedTasks;
  var i=other.findIndex(function(t){return t.id===row.id;});if(i>=0)other.splice(i,1);
  i=current.findIndex(function(t){return t.id===row.id;});if(i>=0)current[i]=row;else current.push(row);
  if(row.archived_at){
    if(UI.sel===row.id)UI.sel=null;
    if(UI.sheet&&UI.sheet.id===row.id&&['task','task-edit','move','send'].includes(UI.sheet.type))UI.sheet=null;
  }
}
function findList(id){return D.lists.filter(function(l){return l.id===id;})[0];}
function findHabit(id){return D.habits.filter(function(h){return h.id===id;})[0];}
function findNote(id){return D.notes.filter(function(n){return n.id===id;})[0];}
function findStoredNote(id){return findNote(id)||D.archivedNotes.find(function(n){return n.id===id;});}
function listMembers(id){return D.members.filter(function(m){return m.list_id===id;}).map(function(m){return m.user_id;});}
function noteMembers(id){return D.nmembers.filter(function(m){return m.note_id===id;}).map(function(m){return m.user_id;});}
function isShared(l){return l&&(l.owner!==ME||listMembers(l.id).length>0);}

function err(e){console.error(e);toast('Не получилось: '+(e&&e.message?e.message:'ошибка связи'));}
// A server can cap every response below the requested range. Advance by the
// rows actually received. Never show a partial total after a failed page.
async function readOwnedPages(table,user,scope,max,active){
  var rows=[],seen=new Set(),total=null;
  while(true){
    if(!user||ME!==user||(active&&!active()))throw Error('Аккаунт изменился');
    var query=sb.from(table).select('*',{count:'exact'}).eq('owner',user);
    if(scope)query=scope(query);
    var end=rows.length+500;
    if(max)end=Math.min(end,max);
    var reply=await query.order('id',{ascending:false}).range(rows.length,end-1);
    if(!user||ME!==user||(active&&!active()))throw Error('Аккаунт изменился');
    if(reply.error)throw reply.error;
    var page=reply.data;
    if(!Array.isArray(page))throw Error('Нет данных страницы');
    if(Number.isInteger(reply.count)){
      if(total!==null&&total!==reply.count)throw Error('Записи изменились во время загрузки');
      total=reply.count;
    }
    if(!page.length){
      if(total!==null&&rows.length<total)throw Error('Неполная история');
      break;
    }
    page.forEach(function(row){
      if(row.owner!==user||seen.has(row.id))throw Error('Страница изменилась');
      seen.add(row.id);rows.push(row);
    });
    if(total!==null&&rows.length>total)throw Error('Неверное число записей');
    if(rows.length===total||max&&rows.length>=max)break;
  }
  return rows;
}
async function q(p){var r=await p;if(r.error)throw r.error;return r.data;}

// Page by the immutable day/key boundary rather than offset. A short page may
// be the server's row limit, and updates or deletes before the cursor don't shift it.
async function loadHistory(table,since,owner,epoch){
  var rows=[],cursor=null,maxRows=6000,maxPages=24,isLog=table==='task_log',key=isLog?'id':'habit_id';
  function result(partialDay){
    if(isLog)rows.sort(function(a,b){return b.day.localeCompare(a.day)||(Date.parse(b.created_at)-Date.parse(a.created_at)||0)||String(a.id).localeCompare(String(b.id));});
    return {rows:rows,partialDay:partialDay};
  }
  for(var i=0;i<maxPages&&rows.length<maxRows;i++){
    if(!currentSession(owner,epoch))return{rows:[],partialDay:null};
    var query=sb.from(table).select('*').gte('day',since).order('day',{ascending:false}).order(key,{ascending:true})
      .limit(Math.min(500,maxRows-rows.length));
    if(cursor)query=query.or('day.lt.'+cursor.day+',and(day.eq.'+cursor.day+','+key+'.gt.'+cursor.id+')');
    var page=await q(query);
    if(!currentSession(owner,epoch))return{rows:[],partialDay:null};
    if(!page||!page.length)return result(null);
    var last=page[page.length-1],day=last.day,id=last[key];
    // The logical filter accepts only typed day/key values read from the database, never input text.
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day||'')||!/^[-_A-Za-z0-9]{1,64}$/.test(id||'')||
       (cursor&&(day>cursor.day||(day===cursor.day&&id<=cursor.id))))throw new Error('Не удалось дочитать историю.');
    rows=rows.concat(page);
    cursor={day:day,id:id};
  }
  // The last included day may be split between pages. Don't present it as complete.
  return result(cursor.day);
}
function historyKnown(kind,day){
  var cutoff=D.history[kind];return !cutoff||day>cutoff;
}
async function loadRows(table,owner,epoch){
  var rows=[],last=null;
  while(currentSession(owner,epoch)){
    var query=sb.from(table).select('*').order('id').limit(500);
    if(last!==null)query=query.gt('id',last);
    var page=await q(query);
    if(!currentSession(owner,epoch))return [];
    if(!page||!page.length)break;
    rows=rows.concat(page);
    var next=page[page.length-1].id;
    if(!next||next===last)throw new Error('Не удалось дочитать список.');
    last=next;
    // Continue until the page is empty: a server may impose a lower row limit.
  }
  return rows.sort(function(a,b){return String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id));});
}
async function loadAll(){
  var owner=ME,epoch=sessionEpoch;if(!owner)return;var since=addDays(T(),-400);
  var settingRead=++SettingsState.generation;
  var state=DataLoads,sequence=++state.started,changes={tasks:new Map(),log:new Map(),habits:new Map(),marks:new Map()},res;
  // Keep only changes observed while this read is actually in flight.
  state.reading.add(changes);
  try{res=await Promise.all([
    q(sb.from('profiles').select('*')),
    q(sb.from('lists').select('*').order('sort').order('created_at')),
    q(sb.from('list_members').select('*')),
    loadRows('tasks',owner,epoch),
    loadHistory('task_log',since,owner,epoch),
    q(sb.from('habits').select('*').order('sort').order('created_at')),
    loadHistory('habit_marks',since,owner,epoch),
    loadRows('notes',owner,epoch),
    q(sb.from('templates').select('*').eq('owner',owner).order('created_at')),
    q(sb.from('note_members').select('*')).catch(function(){return [];})
  ]);}catch(e){if(currentSession(owner,epoch)&&sequence>=state.applied)throw e;return;}
  finally{state.reading.delete(changes);}
  if(!currentSession(owner,epoch)||sequence<state.applied)return;
  state.applied=sequence;
  D.profiles=res[0];D.lists=res[1];D.members=res[2];
  var tasks=mergeSnapshotRows(res[3],changes.tasks);
  D.tasks=tasks.filter(function(t){return !t.archived_at;});D.archivedTasks=tasks.filter(function(t){return !!t.archived_at;});
  D.log=mergeSnapshotRows(res[4].rows,changes.log);D.habits=mergeSnapshotRows(res[5],changes.habits);
  D.history={log:res[4].partialDay,marks:res[6].partialDay};
  D.marks={};res[6].rows.forEach(function(m){(D.marks[m.habit_id]=D.marks[m.habit_id]||{})[m.day]=m.count;});
  // A mark is keyed by habit and day. A confirmed removal must also beat an older page.
  changes.marks.forEach(function(m){applyMark(m.habit_id,m.day,m.count);});
  D.notes=res[7].filter(function(n){return !n.archived_at;}).map(noteWithDraft);
  D.archivedNotes=res[7].filter(function(n){return n.archived_at&&n.owner===owner;});
  if(UI.noteId&&!findNote(UI.noteId)){UI.noteId=null;renderNote();}
  D.templates=res[8];D.nmembers=res[9]||[];
  if(settingRead===SettingsState.generation&&!SettingsState.busy)SettingsState.raw=prof(owner)?.settings??null;
  projectSettings();
  for(var section of [window.HEALTH,window.WELL,window.GROWTH,window.ACTIVITY,window.INVENTORY]){
    if(!currentSession(owner,epoch)||sequence<state.applied)return;
    if(section)await section.load();
  }
}
var reloadTimer=null;
function reloadSoon(){
  if(!appReady())return;
  var owner=ME,epoch=sessionEpoch;clearTimeout(reloadTimer);
  reloadTimer=setTimeout(function(){if(currentSession(owner,epoch))loadAll().then(function(){if(currentSession(owner,epoch))render();}).catch(function(){});},400);
}
var channel=null;
function unsubscribe(){
  var old=channel;channel=null;
  if(old)try{Promise.resolve(sb.removeChannel(old)).catch(function(){});}catch(e){}
}
function subscribe(){
  unsubscribe();
  var owner=ME,epoch=sessionEpoch;
  function active(){return appReady()&&currentSession(owner,epoch);}
  function refresh(){if(active())reloadSoon();}
  channel=sb.channel('live')
    .on('postgres_changes',{event:'*',schema:'public',table:'tasks'},function(p){
      if(!active())return;
      if(p.eventType==='DELETE'){var gone=p.old&&p.old.id;rememberDuringLoad('tasks',gone,null);D.tasks=D.tasks.filter(function(t){return t.id!==gone;});D.archivedTasks=D.archivedTasks.filter(function(t){return t.id!==gone;});delete D.comments[gone];}
      else{var n=p.new;taskStored(n);
        if(p.eventType==='INSERT'&&!n.archived_at&&n.assignee===ME&&n.owner!==ME&&n.status==='pending')toast(pname(n.owner)+' прислал(а) задачу: '+n.title);}
      render();
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'lists'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'list_members'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'notes'},function(p){
      if(!active())return;
      if(p.eventType==='DELETE'){var gone=p.old&&p.old.id;noteForget(gone);if(UI.noteId===gone){UI.noteId=null;renderNote();toast('Заметку удалил автор');}render();return;}
      var n=p.new;if(!n||!n.id)return;
      noteStored(n);
      var typing=document.activeElement&&/^(nt|nb)$/.test(document.activeElement.id);
      if(UI.noteId===n.id&&!typing)renderNote();
      if(UI.view==='archive'||UI.view==='notes'&&!UI.noteId)render();
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'note_members'},function(p){
      if(!active())return;
      if(p.eventType==='INSERT'&&p.new&&p.new.user_id===ME){setTimeout(function(){if(!active())return;var n=findNote(p.new.note_id);toast('С тобой поделились заметкой'+(n?': '+(n.title||'без названия'):''));},900);}
      refresh();
    })
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'comments'},function(p){
      if(!active())return;
      var c=p.new;if(D.comments[c.task_id]&&!D.comments[c.task_id].some(function(x){return x.id===c.id;})){D.comments[c.task_id].push(c);render();}
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'habits'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'habit_marks'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'task_log'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'meals'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'workouts'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'body_log'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'pantry'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'cabinet'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'intakes'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'h_plans'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'labs'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'growth_goals'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'skill_sessions'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'daily_checkins'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'activity_logs'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'cooking_plans'},refresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'cooking_results'},refresh)
    .subscribe();
}
var displayedDay=null,dayBoundaryTimer=null;
function refreshVisibleDay(){
  if(!appReady()||displayedDay===T())return false;
  render();return true;
}
function watchDayBoundary(){
  clearTimeout(dayBoundaryTimer);dayBoundaryTimer=null;
  if(!appReady()||document.hidden)return;
  refreshVisibleDay();
  var plan=document.querySelector('.day-plan'),change=plan?.dataset.nextTime,clock=nowHM();
  var choices=document.querySelector('.next-options');
  var elapsed=document.getElementById('planned-results');
  var elapsedChanged=elapsed&&(elapsed.dataset.refresh&&clock>=elapsed.dataset.refresh||clock<elapsed.dataset.clock);
  if(elapsedChanged||choices&&choices.dataset.clock!==clock||change&&change<=clock||plan?.dataset.windowClock&&clock<plan.dataset.windowClock)render();
  else if(plan?.dataset.windowClock){
    var slot=currentWindow(T(),clock);
    if(!slot?.until)render();
    else plan.querySelectorAll('[data-window-left]').forEach(function(el){
      var value=String(Math.min(slot.minutes,+el.dataset.windowLeft));
      if(el.textContent!==value)el.textContent=value;
    });
  }
  if(plan?.isConnected)plan.querySelectorAll('[data-plan-start]').forEach(function(el){
    var hint=planCountdown(el.dataset.planStart,clock,+el.dataset.planEstimate);
    if(el.textContent!==hint)el.textContent=hint;
  });
  if(UI.sheet?.type==='quick-list'&&!UI.sheet.edit&&!UI.sheet.busy){
    var submit=document.querySelector('#sheet [data-list-submit]');
    if(submit&&quickTimeChanged(UI.sheet)!==(submit.dataset.a==='quickListRecheck'))submit.outerHTML=quickSubmitButton(UI.sheet);
  }
  refreshTaskForecast();refreshHabitForecast();refreshReminderPanel();
  if(UI.view==='growth')window.GROWTH?.refreshActionWindow?.();
  else if(UI.view==='tasks')refreshCarryWindow();
  var review=document.querySelector('#sheet [data-signal-review]');
  if(review&&UI.sheet){var html=draftCollisionView(UI.sheet);if(review.innerHTML!==html)review.innerHTML=html;}
  paintReminderSync();window.CYCLESTART?.refreshTiming?.();
  // Use local calendar midnight (not 24 hours), also recheck clock/zone changes.
  var now=new Date(),next=fromKey(addDays(keyOf(now),1)).getTime();
  var minute=60000-now.getSeconds()*1000-now.getMilliseconds();
  dayBoundaryTimer=setTimeout(watchDayBoundary,Math.max(1,Math.min(minute,next-now.getTime())+25));
}
function staleDayAction(){
  if(!refreshVisibleDay())return false;
  toast('День сменился. План обновлён — повтори действие.');return true;
}
document.addEventListener('visibilitychange',function(){watchDayBoundary();if(!document.hidden)reloadSoon();});
window.addEventListener('focus',watchDayBoundary);
window.addEventListener('pageshow',watchDayBoundary);

/* =================== Настройки и тема =================== */
var saveSetTimer=null;
function emptySettingsState(){return {raw:null,pending:new Map(),busy:false,error:false,generation:0};}
var SettingsState=emptySettingsState();
function settingObject(o){return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}
function settingValue(o,path){
  var parts=path.split('.'),group=settingObject(o);
  if(parts.length===2)group=settingObject(group[parts.shift()]);
  return group[parts[0]];
}
function mergeSettings(raw,edits){
  var merged={...settingObject(raw)};
  edits.forEach(function(entry,path){
    var parts=path.split('.');
    if(parts.length===1)merged[path]=entry.value;
    else merged[parts[0]]={...settingObject(merged[parts[0]]),[parts[1]]:entry.value};
  });
  return merged;
}
function projectSettings(){
  var me=prof(ME),raw=SettingsState.raw;
  if(me)me.settings=raw;
  var view=mergeSettings(raw,SettingsState.pending);
  SET={...SET_DEF,...view};
  ['quiet','hours','def'].forEach(function(k){SET[k]={...SET_DEF[k],...settingObject(view[k])};});
  // Layout belongs to this device; a server setting cannot change it.
  try{SET.layout=localStorage.getItem('zd_layout')||'auto';}catch(e){SET.layout='auto';}
}
function settingsStatus(){
  return SettingsState.error?'Не удалось подтвердить настройки на сервере. <button class="link" data-a="retrySettings">Повторить</button>':
    SettingsState.pending.size?'Настройки ещё сохраняются…':'';
}
function showSettingsStatus(){
  var el=document.getElementById('setting-sync');
  if(el)el.innerHTML=settingsStatus();
}
function queueSettings(){
  clearTimeout(saveSetTimer);
  var owner=ME,epoch=sessionEpoch,state=SettingsState;
  saveSetTimer=setTimeout(function(){flushSettings(owner,epoch,state);},300);
  showSettingsStatus();
}
function saveSettings(){
  var state=SettingsState,queued=false;
  for(var path of arguments){
    if(path==='layout'){try{localStorage.setItem('zd_layout',SET.layout||'auto');}catch(e){}continue;}
    if(!ME||typeof path!=='string'||!/^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)?$/.test(path)||
      path.split('.').some(function(k){return k==='constructor'||k==='prototype';}))continue;
    var value=settingValue(SET,path);
    if(value===null||typeof value==='boolean'||typeof value==='string'||Number.isFinite(value)){
      state.pending.set(path,{value:value});queued=true;
    }
  }
  applyTheme();
  if(queued){state.error=false;queueSettings();}
}
async function flushSettings(owner,epoch,state){
  var active=function(){return currentSession(owner,epoch)&&SettingsState===state;};
  if(!active()||state.busy||!state.pending.size)return;
  state.busy=true;state.error=false;state.generation++;showSettingsStatus();
  var batch=new Map(state.pending),saved=false;
  var matches=function(row){return !!row&&Array.from(batch).every(function(pair){
    return settingValue(row.settings,pair[0])===pair[1].value;
  });};
  var read=function(){return q(sb.from('profiles').select('settings,updated_at').eq('id',owner).single());};
  try{
    for(var attempt=0;attempt<3&&active();attempt++){
      var row=await read();
      if(!active())return;
      if(!matches(row)){
        if(typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at)))throw Error('Missing profile revision');
        // profiles_touch advances this revision for every profile update.
        // Keep the profile contents out of the comparison URL (and request logs).
        var write=sb.from('profiles').update({settings:mergeSettings(row.settings,batch)})
          .eq('id',owner).eq('updated_at',row.updated_at);
        try{row=await q(write.select('settings').maybeSingle());}
        catch(e){
          if(!active())return;
          // A lost response is not proof of failure; verify without another write.
          row=await read();
          if(!matches(row))throw e;
        }
      }
      if(!active())return;
      if(!matches(row))continue;
      state.raw=row.settings??null;
      batch.forEach(function(entry,path){if(state.pending.get(path)===entry)state.pending.delete(path);});
      projectSettings();applyTheme();saved=true;break;
    }
    if(active()&&!saved)throw Error('Settings changed during save');
  }catch(e){
    if(active()){state.error=true;toast('Не удалось подтвердить настройки. Повтори в настройках.');}
  }finally{
    state.busy=false;state.generation++;
    if(active()){
      showSettingsStatus();
      if(saved){
        // A background confirmation must not rebuild another view or move the caret.
        var focused=document.activeElement;
        if(UI.sheet?.type==='settings'&&!TP&&!(focused?.closest('#sheet')&&focused.matches('input,textarea')))renderSheet();
        if(state.pending.size)queueSettings();
      }
    }
  }
}
function lum(hex){var h=hex.replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c;}).join('');var r=parseInt(h.substr(0,2),16)/255,g=parseInt(h.substr(2,2),16)/255,b=parseInt(h.substr(4,2),16)/255;function f(c){return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4);}return .2126*f(r)+.7152*f(g)+.0722*f(b);}
function onColor(hex){var L;try{L=lum(hex);}catch(e){return '#FFFFFF';}if(!Number.isFinite(L))return '#FFFFFF';var white=1.05/(L+.05),ink=(L+.05)/(.0069954102+.05);return white>=4.5?'#FFFFFF':ink>=4.5?'#141414':'#000000';}
function isDark(){return SET.theme==='dark'||(SET.theme==='auto'&&window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);}
function applyTheme(){
  var dark=isDark(),root=document.documentElement;root.setAttribute('data-theme',dark?'dark':'light');
  var acc=SET.accent||'#141414';var L;try{L=lum(acc);}catch(e){acc='#141414';L=0;}
  if(dark&&L<0.05){acc='#F2F1EC';L=0.9;}
  if(!dark&&L>0.85){acc='#141414';L=0;}
  root.style.setProperty('--acc',acc);root.style.setProperty('--on-acc',onColor(acc));
  var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',dark?'#0D0D0C':'#F6F5F1');
  document.body.classList.toggle('pc',isPC());
}
function isPC(){return SET.layout==='pc'||(SET.layout==='auto'&&window.innerWidth>=860);}
function wide(){return isPC()&&window.innerWidth>=1280;}
if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',function(){if(SET.theme==='auto'){applyTheme();}});
var lastPC=null;window.addEventListener('resize',function(){var p=isPC();if(p!==lastPC){if(AS&&AS.follow)AS.forceBottom=true;lastPC=p;applyTheme();render();}});

/* =================== Логика задач =================== */
function mineVisible(t){
  if(t.status==='declined')return false;
  if(t.assignee&&t.assignee!==ME)return false;
  if(t.assignee===ME&&t.owner!==ME&&t.status==='pending')return false;
  return true;
}
function inbox(){return D.tasks.filter(function(t){return t.assignee===ME&&t.owner!==ME&&t.status==='pending';});}
function sent(){return D.tasks.filter(function(t){return t.owner===ME&&t.assignee&&t.assignee!==ME;});}
function listOf(t){return t.list_id?findList(t.list_id):null;}
function hiddenTask(t){var l=listOf(t);return !!(l&&l.hidden);}
function personalInbox(){return myTasks().filter(function(t){return t.owner===ME&&!t.assignee&&!t.list_id&&!t.done&&!t.due_date;});}
function groupOf(t){
  if(!t.due_date)return t.done?null:'nodate';
  var d=diff(t.due_date,T());
  if(d<0){if(t.done)return null;return SET.autoMove?'today':'overdue';}
  if(d===0)return'today';if(d===1)return'tomorrow';if(d<7)return'week';return'later';
}
function sorter(a,b){if(a.done!==b.done)return a.done?1:-1;if((b.prio||0)!==(a.prio||0))return (b.prio||0)-(a.prio||0);var x=(a.due_date||'9')+(a.due_time||''),y=(b.due_date||'9')+(b.due_time||'');return x<y?-1:x>y?1:0;}
var WDF=['понедельник','вторник','среду','четверг','пятницу','субботу','воскресенье'];
var ORD={'1':['первый','первую','первое'],'2':['второй','вторую','второе'],'3':['третий','третью','третье'],'4':['четвёртый','четвёртую','четвёртое'],'-1':['последний','последнюю','последнее']};
function calendarAnchor(rule,due){
  if(!due)return null;
  var d=fromKey(due),m=Number(rule&&rule.month),n=Number(rule&&rule.mday);
  return {month:Number.isInteger(m)&&m>=1&&m<=12?m:d.getMonth()+1,
    mday:Number.isInteger(n)&&n>=1&&n<=31?n:d.getDate()};
}
function anchorText(r,due){
  var a=calendarAnchor(r,due);if(!a)return '';
  var max=new Date(2000,a.month,0).getDate();
  return fmtDM(keyOf(new Date(2000,a.month-1,Math.min(a.mday,max))));
}
function anchoredRule(task,reset){
  var due=task.due_date,rec=task.recur;
  if(!due||!rec||rec==='none')return {};
  var r=Object.assign({},task.rule||{}),unit=rec==='custom'?r.unit:rec==='monthly'?'month':rec==='yearly'?'year':null;
  if(unit==='year'||unit==='month'&&(r.mode||'date')==='date'){
    var a=calendarAnchor(reset?null:r,due);
    r.mday=a.mday;if(unit==='year')r.month=a.month;else delete r.month;
  }
  return r;
}
function ruleText(r,due){r=r||{};var n=Math.max(1,+r.every||1),u=r.unit||'day';
  if(u==='day')return (n===1?'каждый день':'каждые '+n+' '+plural(n,'день','дня','дней'))+(r.from==='done'?' после выполнения':'');
  if(u==='week')return (n===1?'каждую неделю':'каждые '+n+' '+plural(n,'неделю','недели','недель'))+': '+(r.days&&r.days.length?r.days:[due?dow(due):0]).slice().sort().map(function(i){return WD[i];}).join(', ');
  if(u==='month'){var p=n===1?'каждый месяц':'каждые '+n+' '+plural(n,'месяц','месяца','месяцев');
    if(r.mode==='last')return p+', в последний день';
    if(r.mode==='nth'){var wd=+r.wd||0,g=[0,0,1,0,1,1,2][wd],o=(ORD[String(r.nth||1)]||ORD['1'])[g];return p+', '+(String(r.nth)==='2'?'во':'в')+' '+o+' '+WDF[wd];}
    return p+', '+(+r.mday||(due?fromKey(due).getDate():1))+'-го числа';}
  if(u==='year')return (n===1?'каждый год':'раз в '+n+' '+plural(n,'год','года','лет'))+(due?', '+anchorText(r,due):'');
  return '';}
function recurText(t){
  if(t.recur==='custom')return ruleText(t.rule,t.due_date);
  if(t.recur==='yearly')return 'каждый год'+(t.due_date?', '+anchorText(t.rule,t.due_date):'');
  if(t.recur==='weekly'&&t.due_date)return 'каждую неделю: '+WD[dow(t.due_date)];
  if(t.recur==='monthly'&&t.due_date)return 'каждый месяц, '+calendarAnchor(t.rule,t.due_date).mday+'-го числа';
  switch(t.recur){case'hourly':return'каждый час';case'daily':return'каждый день';case'weekdays':return'по будням';case'weekly':return'раз в неделю';case'monthly':return'раз в месяц';
    case'everyN':return'каждые '+t.recur_n+' '+plural(t.recur_n,'день','дня','дней');case'days':return (t.recur_days||[]).slice().sort().map(function(i){return WD[i];}).join(', ');}
  return'';
}
var RECUR=[['none','Не повторять'],['hourly','Каждый час'],['daily','Каждый день'],['weekdays','По будням'],['days','По дням недели'],['everyN','Каждые N дней'],['weekly','Каждую неделю'],['monthly','Каждый месяц']];
function remindAll(t){var x=reminderTimes(t.remind_at||[]);if(!t.due_date)return x.length?'Каждый день в '+x.join(', ')+', пока не выполню':'Нет';var a=t.due_time?remindText(t.remind_every,t.remind_times):'';if(t.due_time)x=x.filter(function(at){return at!==t.due_time.slice(0,5);});if(x.length)a=(a?a+'; ':'')+'ещё в '+x.join(', ');return a||'Нет';}
function remindText(e,n){if(!e)return'Одно напоминание';if(!n)return'Каждые '+e+' мин, пока не выполню';return 'После первого — ещё '+n+' '+plural(n,'раз','раза','раз')+' с шагом '+e+' мин';}
var TASK_WRITING=new Set(),pendingPlanEdit=new Map();
function hasScheduleFields(fields){
  return ['due_date','due_time','recur','recur_n','recur_days','rule'].some(function(k){return Object.prototype.hasOwnProperty.call(fields,k);});
}
async function writeTaskPlan(t,fields,owner){
  var rev=t.action_revision||null,key=JSON.stringify([owner,t.id,rev,fields]);
  var p=pendingPlanEdit.get(key);
  if(!p){
    if(pendingPlanEdit.size>=64)pendingPlanEdit.delete(pendingPlanEdit.keys().next().value);
    p={p_task_id:t.id,p_operation_id:crypto.randomUUID(),p_expected_revision:rev,p_changes:fields};
    pendingPlanEdit.set(key,p);
  }
  for(var i=0;i<2;i++){
    try{
      var r=await q(sb.rpc('task_plan_edit_v1',p));
      pendingPlanEdit.delete(key);
      if(ME!==owner||!r||!['applied','replayed'].includes(r.status)||!r.task||r.task.id!==t.id)return null;
      return r;
    }catch(e){
      // Reuse the receipt on a lost response. Never fall back to a REST PATCH.
      if(e&&e.code){pendingPlanEdit.delete(key);throw e;}
      if(ME!==owner||i===1)throw e;
    }
  }
}
function sameValue(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  var keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(function(k){return Object.prototype.hasOwnProperty.call(b,k)&&sameValue(a[k],b[k]);});
}
function guardedTaskQuery(query,expected){
  Object.keys(expected||{}).forEach(function(k){var v=expected[k];query=v==null?query.is(k,null):query.eq(k,v);});
  return query;
}
async function patchTask(id,fields,expected,confirmRow){
  var t=findTask(id),owner=ME;if(!t||TASK_WRITING.has(id)||TASK_MUTATING.has(id))return null;
  var schedule=hasScheduleFields(fields);
  if(schedule&&Object.keys(expected||{}).some(function(k){return !sameValue(t[k]??null,expected[k]??null);})){
    toast('Задача уже изменилась. Открой её снова.');reloadSoon();return null;
  }
  var before=Object.assign({},t);TASK_WRITING.add(id);
  try{
    var row,failed;
    try{
      if(schedule){
        var saved=await writeTaskPlan(t,fields,owner);
        if(saved){
          if(saved.task.action_revision!==saved.applied_revision){
            taskStored(saved.task);render();toast('План уже изменился после сохранения. Показано текущее состояние.');return null;
          }
          row=saved.task;
        }
      }else row=await q(guardedTaskQuery(sb.from('tasks').update(fields).eq('id',id),expected).select().maybeSingle());
    }
    catch(e){failed=e;}
    if(!row&&confirmRow&&ME===owner){
      try{
        var stored=await q(sb.from('tasks').select('*').eq('id',id).maybeSingle());
        if(stored&&confirmRow(stored))row=stored;
      }catch(ignore){}
    }
    if(ME!==owner)return null;
    if(!row&&failed)throw failed;
    if(!row){toast('Задача уже изменилась. Открой её снова.');reloadSoon();return null;}
    taskStored(row);
    render();return before;
  }catch(e){
    if(ME===owner){
      if(schedule&&e&&e.code==='PGRST202')toast('Обновление сервера ещё не установлено. План не изменён.');
      else err(e);
    }
    return null;
  }
  finally{TASK_WRITING.delete(id);}
}
var TASK_MUTATING=new Set(),pendingTaskAction=new Map();
function taskActionParams(t,action,options){
  var p={p_operation_id:crypto.randomUUID(),p_task_id:t.id,p_action:action,
    p_expected_revision:t.action_revision||null,p_day:T(),p_now:nowHM()};
  if(options&&options.undo)p.p_undo_id=options.undo;
  if(options&&options.log)p.p_log_id=String(options.log);
  return p;
}
async function taskAction(id,action,options){
  var t=findTask(id),owner=ME;
  if(!t||TASK_MUTATING.has(id)||TASK_WRITING.has(id)||!owner)return false;
  var retry=options&&options.params;
  var key=JSON.stringify([owner,id,action,retry?retry.p_expected_revision:t.action_revision||null,retry?retry.p_day:T(),
    retry?retry.p_undo_id||null:options&&options.undo||null,retry?retry.p_log_id||null:options&&String(options.log||'')||null]);
  // Repeat only the same receipt. A stale card cannot mark a new occurrence.
  var p=options&&options.params||pendingTaskAction.get(key)||taskActionParams(t,action,options);
  if(!pendingTaskAction.has(key)&&pendingTaskAction.size>=64)pendingTaskAction.delete(pendingTaskAction.keys().next().value);
  pendingTaskAction.set(key,p);
  TASK_MUTATING.add(id);
  try{
    var result;
    for(var attempt=0;attempt<2;attempt++){
      try{result=await q(sb.rpc('task_action_v1',p));break;}
      catch(e){
        if(ME!==owner)return false;
        if(e&&e.code){pendingTaskAction.delete(key);throw e;}
        if(attempt===1)throw e;
      }
    }
    if(ME!==owner)return false;
    pendingTaskAction.delete(key);
    if(!result||!['applied','replayed'].includes(result.status)||!result.task){
      toast(p.p_log_id?'Эта запись не относится к текущему завершению задачи.':'Задача уже изменилась. Открой её снова.');
      reloadSoon();return false;
    }
    taskStored(result.task);
    if(result.removed_log_id!=null){
      rememberDuringLoad('log',result.removed_log_id,null);
      D.log=D.log.filter(function(l){return String(l.id)!==String(result.removed_log_id);});
    }
    if(result.log){
      rememberDuringLoad('log',result.log.id,result.log);
      if(!D.log.some(function(l){return l.id===result.log.id;}))D.log.unshift(result.log);
    }
    render();
    if(action==='complete'){
      var r=result.task,same=r.action_revision===result.applied_revision;
      var msg=!same?'Действие сохранено раньше. Показано текущее состояние.':r.done?'Выполнено':'Следующий раз: '+dayWord(r.due_date).toLowerCase()+(r.due_time?' в '+r.due_time:'');
      var undo=same?function(){
        // Use the completion's revision, not the revision of a newer edit.
        var u=taskActionParams(r,'undo',{undo:p.p_operation_id});
        taskAction(id,'undo',{undo:p.p_operation_id,params:u});
      }:null;
      toast(msg,undo);
    }else{
      toast(result.legacy_log_preserved?'Задача снова в работе. Ранее записанные факты сохранены.':'Задача снова в работе');
    }
    if(window.INVENTORY)INVENTORY.load().then(function(){if(ME===owner)render();}).catch(function(e){console.error(e);});
    return true;
  }catch(e){
    if(ME!==owner)return false;
    if(e&&e.code==='PGRST202'){toast('Обновление сервера ещё не установлено. Задача не изменена.');return false;}
    if(e&&e.code){err(e);return false;}
    toast('Не удалось проверить результат. Повтор безопасен.',function(){
      taskAction(id,action,{params:p});
    },'Повторить');
    return false;
  }finally{TASK_MUTATING.delete(id);}
}
function completeTask(id){var t=findTask(id);return t&&!t.done?taskAction(id,'complete'):Promise.resolve(false);}
function reopenTask(id,logId){var t=findTask(id);return t&&t.done?taskAction(id,'reopen',logId!=null?{log:logId}:null):Promise.resolve(false);}
function buildTaskRecord(data){
  var t=Object.assign({owner:ME,title:'',status:'active',remind_every:0,remind_times:0,recur:'none',recur_n:2,recur_days:[],prio:0,subs:[]},data);
  if(t.recur!=='none'&&t.due_date)t.rule=anchoredRule(t,false);
  return t;
}
function readTaskRecord(id,owner){return q(sb.from('tasks').select('*').eq('id',id).eq('owner',owner).maybeSingle());}
async function insertTaskRecord(row,owner,epoch){
  var r;
  if(row.owner!==owner||!currentSession(owner,epoch))return;
  try{r=await q(sb.from('tasks').insert(row).select().single());}
  catch(e){
    // A disconnected client may have missed a successful response.
    // Retry/read by the assigned ID; never insert a second task for that draft.
    if(row.id&&currentSession(owner,epoch)){
      try{r=await readTaskRecord(row.id,owner);}catch(ignore){}
    }
    if(!r)return;
  }
  if(currentSession(owner,epoch))return r;
}
// Used by explicit actions outside the editors (review, linked plans, timer).
// They keep identity with their originating workflow, not in the quick-input shelf.
async function intentTaskId(owner,key){
  var hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('zadachi:task:'+owner+':'+key))))
    .map(function(byte){return byte.toString(16).padStart(2,'0');}).join('');
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-8'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);
}
async function createTask(data,intent){
  if(!appReady())return;
  var owner=ME,epoch=sessionEpoch,id=intent&&intent.id,r;
  try{
    if(intent&&intent.key)id=await intentTaskId(owner,intent.key);
    if(!currentSession(owner,epoch))return;
    if(id)r=await readTaskRecord(id,owner);
    else id=crypto.randomUUID();
    if(!r&&currentSession(owner,epoch)){
      // Recheck local intent after the lookup, never discard an already confirmed task.
      if(intent?.canInsert&&!intent.canInsert())return;
      r=await insertTaskRecord(buildTaskRecord(Object.assign({},data,{id:id,owner:owner})),owner,epoch);
    }
    if(!currentSession(owner,epoch))return;
    if(!r||r.id!==id||r.owner!==owner)throw new Error('Unconfirmed task');
    taskStored(r);render();return r;
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось подтвердить сохранение задачи. Можно повторить действие.');}
}
function taskArchiveParams(t,archived){
  return {p_task_id:t.id,p_operation_id:crypto.randomUUID(),p_expected_revision:t.action_revision||null,p_archived:archived};
}
async function setTaskArchived(id,archived,params){
  var t=findStoredTask(id),owner=ME;
  if(!t||!owner||t.owner!==owner||TASK_MUTATING.has(id)||TASK_WRITING.has(id)||AS_TASK_MOVING.has(id))return false;
  if(!params&&!!t.archived_at===archived)return false;
  var p=params||taskArchiveParams(t,archived);
  TASK_MUTATING.add(id);
  try{
    var r;
    for(var attempt=0;attempt<2;attempt++){
      try{r=await q(sb.rpc('task_archive_v1',p));break;}
      catch(e){if(ME!==owner)return false;if(e&&e.code||attempt===1)throw e;}
    }
    if(ME!==owner)return false;
    if(!r||!['applied','replayed'].includes(r.status)||!r.task||r.task.id!==id){
      toast('Задача уже изменилась. Открой её снова.');reloadSoon();return false;
    }
    taskStored(r.task);render();
    if(!!r.task.archived_at!==archived||r.task.archive_operation_id!==p.p_operation_id){
      toast('Операция уже выполнена раньше. Показано текущее состояние.');return true;
    }
    var undo=archived?taskArchiveParams(r.task,false):null;
    toast(archived?'Задача в архиве. Срок и история сохранены.':'Задача восстановлена с прежним планом.',
      undo?function(){return setTaskArchived(id,false,undo);}:null,undo?'Вернуть':null);
    return true;
  }catch(e){
    if(ME!==owner)return false;
    if(e&&e.code==='PGRST202'){toast('Обновление сервера ещё не установлено. Задача не изменена.');return false;}
    if(e&&e.code){err(e);return false;}
    toast('Не удалось проверить результат. Повтор безопасен.',function(){setTaskArchived(id,archived,p);},'Повторить');
    return false;
  }finally{TASK_MUTATING.delete(id);}
}
function myTasks(){return D.tasks.filter(mineVisible);}

/* быстрый ввод: «завтра в 19:00 купить хлеб» */
var quickMonths='января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря'.split('|');
var quickNamedDate=String.raw`\d{1,2}\s+(?:${quickMonths.join('|')})(?:\s+\d{4}(?:\s+года)?)?`;
var quickPlanDates=new RegExp(String.raw`(^|[\s,;])(?:(?:план(?:\s+на)?\s*[:—-]?|на)\s+(\d{1,2}\.\d{1,2}(?:\.\d{4})?|\d{4}-\d{2}-\d{2}|${quickNamedDate})|(${quickNamedDate}))(?=[\s,;!?]|\.(?!\d)|$)`,'giu');
var quickDeadlineDates=new RegExp(String.raw`(^|[\s,;])(?:(?:крайний\s+срок|срок|дедлайн)\s*[:—-]?\s*(?:(?:до|на|в|во)\s+)?|(?:до|к|не\s+позднее)\s+)(${quickNamedDate}|[а-яё]+|\d{1,2}\.\d{1,2}(?:\.\d{4})?|\d{4}-\d{2}-\d{2})(?:\s+((?:в\s+)?\d{1,2}:\d{2}|в\s+\d{1,2}|в\s+(?:одиннадцать|двенадцать|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)\s+(?:утра|вечера|дня|ночи)))?(?=[\s,;.!?]|$)`,'giu');
function quickCalendar(text){
  // A dotted pair alone can be a clock. Only a planning cue makes it a date.
  var day=null,invalid=false;
  var title=text.replace(quickPlanDates,function(all,sep,explicit,bare,index){
    if(bare&&/(?:^|\s)(?:за|от|с|по|про|до|к|срок|дедлайн|после|для|из|ранее|позднее)\s*$/i.test(text.slice(0,index)))return all;
    var value=quickDeadline((explicit||bare).toLowerCase());
    if(!value||day){invalid=true;return all;}
    day=value;return ' ';
  });
  return {day:day,invalid:invalid,title:title};
}
function quickDeadline(word){
  var named=word.match(/^(\d{1,2})\s+([а-яё]+)(?:\s+(\d{4})(?:\s+года)?)?$/);
  if(named&&quickMonths.includes(named[2]))word=named[1]+'.'+(quickMonths.indexOf(named[2])+1)+(named[3]?'.'+named[3]:'');
  var today=T(),offset=['сегодня','завтра','послезавтра'].indexOf(word);
  if(offset>=0)return addDays(today,offset);
  var weekdays=[/^понедельник[ау]?$/, /^вторник[ау]?$/, /^сред[ауые]$/, /^четверг[ау]?$/, /^пятниц[ауые]$/, /^суббот[ауые]$/, /^воскресень[еяю]$/];
  var i=weekdays.findIndex(function(re){return re.test(word);});
  if(i>=0)return addDays(today,(i-dow(today)+7)%7||7);
  var dm=word.match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/);
  if(!dm)return asDay(word)?word:null;
  var year=+(dm[3]||today.slice(0,4)),tail='-'+pad(+dm[2])+'-'+pad(+dm[1]);
  if(!dm[3]&&year+tail<today)year++;
  return asDay(year+tail)?year+tail:null;
}
var durationWords=['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
var durationTens={двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60,семьдесят:70,восемьдесят:80,девяносто:90};
function durationNumber(raw){
  if(/^\d/.test(raw))return Number(raw.replace(',','.'));
  var words=raw.toLowerCase().split(/\s+/),last=words.pop();
  if(last==='одна'||last==='одну')last='один';
  if(last==='две')last='два';
  if(durationTens[last])return durationTens[last];
  return (durationTens[words[0]]||0)+durationWords.indexOf(last);
}
function makeDurationPattern(estimate){
  var units=durationWords.slice(1,10).concat(['одна','одну','две']).join('|');
  var number='(?:\\d{1,4}|(?:'+Object.keys(durationTens).join('|')+')(?:\\s+(?:'+units+'))?|'+durationWords.concat(['одна','одну','две']).join('|')+')';
  var minute='\\s*мин(?:ут[аыу]?)?';
  var special='(полчаса|четверть\\s+часа|полтора\\s+часа|час\\s+с\\s+половиной)';
  var hour='(?:('+number+'(?:[.,]5)?)(\\s+с\\s+половиной)?\\s*ч(?:ас(?:а|ов)?)?|час)';
  var extra=estimate?'(?:\\s*(?:и\\s+)?('+number+')(?:'+minute+'|\\s*м))?':'(?:\\s+(?:и\\s+)?('+number+')'+minute+')?';
  return '(?:'+special+'|'+hour+extra+'|('+number+')'+minute+')';
}
var durationPattern=makeDurationPattern(false),estimatePattern=makeDurationPattern(true);
var quickDuration=new RegExp('(^|[\\s,;])(?:оценка|длительность|займ[её]т)(?:\\s*[:—-])?\\s*'+estimatePattern+'(?=[\\s,;.!?]|$)','giu');
var relativeDuration=new RegExp('^'+durationPattern+'(?=[\\s,:;.!?]|$)','iu');
function parsedDuration(special,hours,half,tail,mins){
  var h=hours?durationNumber(hours):1,m=tail?durationNumber(tail):0;
  if(m>=60||m<0||h<0||half&&tail||!Number.isInteger(h)&&(half||tail))return null;
  var v=special?(/^полчаса$/i.test(special)?30:/^четверть/i.test(special)?15:90)
    :mins?durationNumber(mins):h*60+(half?30:m);
  if(!Number.isInteger(v)||v<1||v>1440)return null;
  return v;
}
function quickMeta(raw){
  var deadline=null,minutes=null,prio=0,conflict=false;
  var s=raw.replace(quickDeadlineDates,function(all,sep,day,limit){
    var value=quickDeadline(day.toLowerCase());
    if((value&&deadline)||(!value&&/^\d/.test(day)&&!/^([01]?\d|2[0-3])\.[0-5]\d$/.test(day)))conflict=true;
    if(!value||deadline)return all;
    deadline=value;
    if(!limit)return ' ';
    var clock=limit.replace(/^в\s+/i,'').replace(/^[а-яё]+/i,function(word){
      var hour=['','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать'].indexOf(word.toLowerCase());
      return hour>0?String(hour):word;
    });
    return ' до '+clock+' ';
  });
  // Only an explicit estimate cue changes the task. Plain durations stay in its title.
  s=s.replace(quickDuration,function(all,sep,special,hours,half,tail,mins){
    if(minutes)return all;
    var v=parsedDuration(special,hours,half,tail,mins);if(v===null)return all;
    minutes=v;return ' ';
  });
  s=s.replace(/(^|[\s,;])(?:приоритет\s*[:—-]?\s*(высокий|важно|срочно|[123])|(срочно|очень важно|важно)\s*:)(?=[\s,;.!?]|$)/giu,function(all,sep,label,prefix){
    if(prio)return all;
    var k=(label||prefix).toLowerCase();
    prio=Number(k)||(k==='срочно'?3:k==='важно'?1:2);return ' ';
  });
  if(deadline||minutes||prio)s=s.replace(/(?:[,;]\s*)+[.!?]?\s*$/g,'').replace(/[,;]\s*(?=[,;])/g,'');
  return {text:s,deadline:deadline,minutes:minutes,prio:prio,conflict:conflict};
}
function quickLimit(title){return /(^|[\s,;])(?:до|к|не\s+позднее|срок|дедлайн)\s+(?:\d{1,2}:\d\d|\d{1,2}(?=\s*$|\s+(?:утра|вечера|дня|ночи))|[а-яё]+\s+(?:утра|вечера|дня|ночи))/i.test(title);}
function quietMinute(time){
  if(!time||!SET.quiet)return '';
  var at=parseTime(String(time).replace(/^(\d{1,2}:\d{2}):\d{2}$/,'$1')),from=parseTime(SET.quiet.from),to=parseTime(SET.quiet.to);
  if(!at||!from||!to||from===to)return '';
  var quiet=from<to?at>=from&&at<to:at>=from||at<to;
  return quiet?at:'';
}
function taskQuietHint(time){
  var at=quietMinute(time);
  return at?'Тихие часы: уведомление в '+at+' пропускается.':'';
}
function taskQuietTimes(t){
  if(t.done||t.assignee&&t.assignee!==ME)return [];
  var times=(t.remind_at||[]).slice();
  if(t.due_date&&t.due_time)times.push(t.due_time);
  return Array.from(new Set(times.map(quietMinute).filter(Boolean))).sort();
}
// Same wall-clock slots as SyncModel and push: the cap excludes the first
// reminder. A skipped slot still counts; a repeat never rolls past midnight.
function repeatWindow(t){
  var step=Number(t.remind_every),limit=Number(t.remind_times||0);
  if(!t.due_date||t.due_date<T()||!t.due_time||t.done||t.archived_at||
    ['pending','archived','declined','done'].includes(t.status)||t.assignee&&t.assignee!==ME||
    !Number.isSafeInteger(step)||step<1||!Number.isSafeInteger(limit)||limit<0)return null;
  var start=parseTime(String(t.due_time).slice(0,5));
  if(!start)return null;
  return taskSlots(start,step,limit,t.remind_at);
}
function taskSlots(start,step,limit,extra){
  var base=start?Number(start.slice(0,2))*60+Number(start.slice(3)):0;
  var room=start&&step?Math.floor((1439-base)/step):0;
  var count=limit?Math.min(limit,room):room,slots=new Set(start?[start]:[]),duplicate=false;
  for(var i=1;i<=count;i++){
    var at=base+step*i;
    slots.add(pad(Math.floor(at/60))+':'+pad(at%60));
  }
  reminderTimes(extra||[]).forEach(function(time){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return;
    if(slots.has(time))duplicate=true;
    slots.add(time);
  });
  var allowed=[],quiet=[];
  Array.from(slots).sort().forEach(function(time){(quietMinute(time)?quiet:allowed).push(time);});
  return {allowed:allowed,quiet:quiet,duplicate:duplicate,cut:limit?limit-count:0};
}
// Forecast wall-clock slots, not delivery. Only uncapped intervals survive
// a missed plan day; additional times belong to that day alone.
function taskNextSlot(t,todaySlots,onlyDay){
  if(!t||t.done||t.archived_at||['pending','archived','declined','done'].includes(t.status)||t.assignee&&t.assignee!==ME)return '';
  var today=onlyDay||T(),now=onlyDay&&onlyDay>T()?'':nowHM(),day=t.due_date||today,past=day<today;
  var start=t.due_date&&t.due_time?parseTime(String(t.due_time).slice(0,5)):null;
  var step=t.due_date?Number(t.remind_every||0):0,limit=Number(t.remind_times||0);
  if(!Number.isSafeInteger(step)||step<0||!Number.isSafeInteger(limit)||limit<0)return '';
  var carry=step>0&&!limit,extra=t.remind_at||[];
  if(!start&&!extra.length&&!carry)return '';
  var ended='Время по плану прошло. Больше напоминаний нет.';
  if(past&&!carry)return ended;
  if(past)day=today;
  var slots=taskSlots(past?start||'09:00':start,step,limit,past?[]:extra);
  function slot(time){return {day:day,time:time,repeat:!!(step&&time!==(start||'09:00')&&(past||day!==t.due_date||!reminderTimes(extra).includes(time)))};}
  if(todaySlots&&day===today)slots.allowed.forEach(function(time){if(time>now)todaySlots.push(slot(time));});
  var next=slots.allowed.find(function(time){return day>today||time>now;});
  if(!next&&(carry||!t.due_date)){
    day=addDays(day,1);
    if(carry)slots=taskSlots(start||'09:00',step,0,[]);
    next=slots.allowed[0];
  }
  if(!next){
    if(slots.quiet.some(function(time){return day>today||time>now;}))return 'Все оставшиеся напоминания попадают в тихие часы.';
    return slots.allowed.length||slots.quiet.length?ended:'';
  }
  return slot(next);
}
function taskForecast(t){
  var slot=taskNextSlot(t);
  if(!slot?.day)return slot;
  var today=T(),day=slot.day,next=slot.time;
  return 'Следующее напоминание по плану · '+(day===today?'сегодня':day===addDays(today,1)?'завтра':deadlineDate(day))+' в '+next;
}
function taskForecastView(t,mode){
  var text=taskForecast(t);
  return text?'<span class="gh" data-task-forecast="'+mode+'" data-id="'+esc(t.id||'')+'">'+esc(text)+'</span>':'';
}
function refreshTaskForecast(){
  document.querySelectorAll('[data-skip-forecast]').forEach(function(el){
    var t=findTask(el.dataset.skipForecast),input=recurrenceInput(t),state=nextOccurrence;
    if(!input||!state?.review||!state.plan||state.key!==recurrenceKey(t,input)||!skipAllowed(t,state)){
      el.textContent='Расписание изменилось. Нужен новый расчёт.';return;
    }
    el.textContent=projectedReminder(t,state.plan);
  });
  document.querySelectorAll('[data-as-signals]').forEach(function(el){
    var p=el.dataset.asSignals.split(':'),t=AS.msgs[+p[0]]?.tasks?.[+p[1]];
    if(t)el.querySelector('span').textContent=asSignalText(t);
  });
  document.querySelectorAll('[data-task-forecast]').forEach(function(el){
    var mode=el.dataset.taskForecast,s=UI.sheet,t=findTask(el.dataset.id);
    if(mode==='edit')t=s?.type==='task-edit'?s:null;
    if(mode==='move'&&t)t=Object.assign({},t,{due_date:T()});
    var text=taskForecast(t);
    if(el.textContent!==text)el.textContent=text;
  });
}
function repeatPreview(t){
  var r=repeatWindow(t);if(!r)return '';
  function times(rows){
    return rows.slice(0,4).join(', ')+(rows.length>4?' и ещё '+(rows.length-4):'');
  }
  var facts=[r.allowed.length?'По расписанию: '+times(r.allowed):'Все напоминания попадают в тихие часы'];
  if(r.quiet.length&&r.allowed.length)facts.push('В тихие часы пропускаются: '+times(r.quiet));
  if(r.cut)facts.push('За пределами дня: '+r.cut+' из '+Number(t.remind_times)+'. Эти повторы не переносятся');
  if(r.duplicate)facts.push('Совпадающие напоминания считаются один раз');
  return '<div class="sum repeat-preview"><b>В день плана, пока задача не выполнена</b><span>'+facts.map(esc).join('</span><span>')+'</span></div>';
}
function taskReminderSummary(t){
  var quiet=taskQuietTimes(t);
  return remindAll(t)+(quiet.length?' · Тихие часы: без уведомления в '+quiet.join(', '):'');
}
function resolveQuickPlan(p,info,scope,filter){
  if(scope==='tasks'&&filter!=='all')p.list_id=filter;
  if(info.unclear)return;
  if(!p.due_date&&!p.deadline_date&&!quickLimit(p.title)&&scope!=='inbox'&&!hiddenTask(p)){
    var d={};defaultsInto(d);
    if(d.due_date){
      info.fromSettings=true;
      p.due_date=d.due_date;p.due_time=d.due_time;
      p.remind_every=d.due_time?d.remind_every:0;p.remind_times=d.due_time?d.remind_times:0;
    }
  }
  if(p.recur!=='none'&&!p.due_date)p.due_date=T();
}
function quickLines(value){
  return value.split(/\r?\n/).map(function(line){return line.trim();}).filter(Boolean);
}
// A trailing duration is only a suggestion. The draft stays literal until tapped.
var trailingEstimate=new RegExp('(?:^|[\\s,;])(?:на\\s+)?('+estimatePattern+')[.!?]?\\s*$','iu');
function quickEstimateOffer(raw,p,info,list){
  if(!p.title||p.estimate_min||info.unclear||info.calendar||info.delay||quickLimit(p.title)||
     /(?:^|[\s,;])(?:оценка|длительность|займ[её]т|через)(?=[\s,:;—-]|$)/i.test(raw))return null;
  var hit=trailingEstimate.exec(raw);
  if(!hit)return null;
  var prefix=raw.slice(0,hit.index).trim().replace(/[,;]+$/,'').trim();
  if(!prefix||/(?:^|\s)(?:до|от|к|за|в|около|каждые|примерно|или|и|не более|не менее|минут[ыау]?|мин|ч|час(?:а|ов)?)$|[-–—:]\s*$|(?:\d|[а-яё])\s+с\s+половиной$/i.test(prefix))return null;
  var minutes=parsedDuration(...hit.slice(2));
  if(!minutes)return null;
  var value=prefix+', оценка '+minutes+' мин',nextInfo={},next=parseQuick(value,nextInfo);
  resolveQuickPlan(next,nextInfo,list?'inbox':UI.view,list?'all':UI.filter);
  if(!next.title||nextInfo.calendar||nextInfo.unclear||next.estimate_min!==minutes||
     !sameValue({...next,title:p.title,estimate_min:null},p))return null;
  return {value:value,minutes:minutes,task:next};
}
var choiceDay=/(^|\s)((?:(?:в|во)\s+)?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|сегодня|завтра|послезавтра)\s+или\s+((?:(?:в|во)\s+)?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|сегодня|завтра|послезавтра)(?=[\s,;.!?]|$)/i;
var choiceClock=/(^|\s)((?:в\s+)?(?:[01]?\d|2[0-3]):[0-5]\d|в\s+(?:[01]?\d|2[0-3]))\s+или\s+((?:в\s+)?(?:[01]?\d|2[0-3]):[0-5]\d|в\s+(?:[01]?\d|2[0-3]))(?=[\s,;.!?]|$)/i;
// An alternative belongs to the draft, never to the saved reminder.
// Keep a day and its time together; do not generate a cartesian product.
var pairWeekday='(?:(?:в|во)\\s+)?(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)';
var pairDay='(?:сегодня|завтра|послезавтра|'+pairWeekday+'|'+quickNamedDate+')';
var pairClock='в\\s+\\d{1,2}(?::\\d{2})?';
var pairEnd='(?=[\\s,;!?]|\\.(?!\\d)|$)';
var pairSlot=new RegExp('(^|[\\s,;])('+pairDay+'\\s+'+pairClock+')\\s+или\\s+('+pairDay+'\\s+'+pairClock+')'+pairEnd,'iu');
var pairMonth=new RegExp('(^|[\\s,;])(\\d{1,2})\\s+или\\s+(\\d{1,2})\\s+((?:'+quickMonths.join('|')+')(?:\\s+\\d{4}(?:\\s+года)?)?)'+pairEnd,'iu');
var pairDate='(?:\\d{1,2}\\.\\d{1,2}(?:\\.\\d{4})?|\\d{4}-\\d{2}-\\d{2}|'+quickNamedDate+')';
var explicitDatePair=new RegExp('(^|[\\s,;])((?:(?:план(?:\\s+на)?|срок|дедлайн)\\s*[:—-]?|на|до|к)\\s+)('+pairDate+')\\s+или\\s+('+pairDate+')'+pairEnd,'iu');
var pairHour='(?:\\d{1,2}|'+durationWords.slice(1,13).join('|')+')';
var sharedPart=new RegExp('(^|[\\s,;])в\\s+('+pairHour+')\\s+или\\s+(?:в\\s+)?('+pairHour+')\\s+(утра|вечера|дня|ночи)'+pairEnd,'iu');
var sharedHour=/(^|[\s,;])в\s+(\d{1,2}(?::\d\d)?)\s+или\s+(?:в\s+)?(\d{1,2}(?::\d\d)?)(?=[\s,;!?]|\.(?!\d)|$)/iu;
function quickPair(raw){
  if(!/или/i.test(raw))return null;
  var m,values,calendar=false;
  function validClock(v){return /(?:^|\s)(?:[01]?\d|2[0-3])(?::[0-5]\d)?$/.test(v);}
  if((m=pairSlot.exec(raw))){
    calendar=true;
    if(validClock(m[2])&&validClock(m[3]))values=[m[2],m[3]];
  }else if((m=pairMonth.exec(raw))){
    calendar=true;
    var dates=[m[2]+' '+m[4],m[3]+' '+m[4]];
    if(dates.every(v=>quickDeadline(v.toLowerCase())))values=dates;
  }else if((m=explicitDatePair.exec(raw))){
    calendar=true;
    if(quickDeadline(m[3].toLowerCase())&&quickDeadline(m[4].toLowerCase()))values=[m[2]+m[3],m[2]+m[4]];
  }else if((m=sharedPart.exec(raw))){
    if([m[2],m[3]].every(v=>durationNumber(v)>=1&&durationNumber(v)<=12))
      values=[m[2],m[3]].map(v=>'в '+v+' '+m[4]);
  }else if((m=sharedHour.exec(raw))){
    var tail=raw.slice(m.index+m[0].length);
    if(validClock(m[2])&&validClock(m[3])&&!/^\s+(?:мин(?:ут[уыа]?)?|час(?:а|ов)?|рублей|человек|раз[а]?|дней|недел[июь])(?=[\s,;.!?]|$)/i.test(tail))
      values=['в '+m[2],'в '+m[3]];
  }else if(/(?:^|[\s,;])в\s+\d+(?::\d*)?\s+или\s+(?:(?:сегодня|завтра|послезавтра)\s+)?(?:в\s+)?\d+:/iu.test(raw)){
    return {calendar:false,variants:[]};
  }else if((m=choiceDay.exec(raw))||(m=choiceClock.exec(raw))){
    calendar=choiceDay.test(raw);values=[m[2],m[3]];
  }else return null;
  var before=raw.slice(0,m.index),after=raw.slice(m.index+m[0].length);
  if(/(?:^|\s)или\s*$/i.test(before)||/^\s+или\s+/i.test(after))values=null;
  return {calendar:calendar,variants:values?values.map(v=>before+m[1]+v+after):[]};
}
function quickChoices(raw){
  var normalized=spokenClock(raw);
  if(!normalized.unclear&&quickPair(normalized.text))raw=normalized.text;
  var pair=quickPair(raw),variants;
  if(pair){
    variants=pair.variants;
    if(!variants.length)return [];
  }else{
    var spoken=Array.from(raw.matchAll(speechClock)),bare=reminderHours(raw);
    if(spoken.length+bare.length!==1)return [];
    var m=bare[0]||spoken[0],hour;
    if(bare.length)hour=durationNumber(m[2]);
    else{
      if(m[6]||m[2].toLowerCase()!=='в')return [];
      hour=m[3]?speechOrdinals.indexOf(m[3].toLowerCase().replace('четвертого','четвёртого'))||12:durationNumber(m[4]);
    }
    if(hour<1||hour>12)return [];
    variants=['утра','вечера'].map(part=>raw.slice(0,m.index)+m[0]+' '+part+raw.slice(m.index+m[0].length));
    if(hour===12)variants=['ночи','дня'].map(part=>raw.slice(0,m.index)+m[0]+' '+part+raw.slice(m.index+m[0].length));
  }
  var result=[];
  for(var value of variants){
    var info={},p=parseQuick(value.trim(),info);
    if(info.unclear||info.delay||!p.title||(!p.due_date&&!p.deadline_date)||p.recur!=='none'||quickLimit(p.title))return [];
    result.push({value:value,task:p,key:p.due_date+'|'+(p.due_time||''),label:p.due_date?dayWord(p.due_date)+(p.due_time?' · '+p.due_time:''):''});
  }
  var a=result[0],b=result[1];
  if(a.task.deadline_date!==b.task.deadline_date){
    if(!a.task.deadline_date||!b.task.deadline_date||!sameValue({...a.task,deadline_date:b.task.deadline_date},b.task))return [];
    result.forEach(function(c){c.key='deadline|'+c.task.deadline_date;c.label='Срок: '+dayWord(c.task.deadline_date);});
  }else if(a.key===b.key||!sameValue({...a.task,due_date:b.task.due_date,due_time:b.task.due_time},b.task))return [];
  return result;
}
function quickChoiceControls(raw){
  if(Capture.working)return '';
  return quickChoices(raw).map(c=>'<button type="button" class="btn2" data-a="quickEstimate" data-v="choice:'+esc(c.key)+'">'+esc(c.label)+'</button>').join('');
}
function quickEstimateControls(value,p,info){
  if(Capture.working)return '';
  if(Capture.estimateEdit?.value===value)
    return '<button type="button" class="link" data-a="quickEstimate" data-v="undo">Вернуть исходный текст</button>';
  var offer=quickEstimateOffer(value.trim(),p,info);
  if(offer)return '<button type="button" class="btn2" data-a="quickEstimate" data-v="use">Задать длительность · '+offer.minutes+' мин</button>';
  if(!p.title||p.estimate_min||!p.due_date||info.unclear||info.calendar||info.delay||quickLimit(p.title)||
     !dayLimits(p.due_date)||/(?:оценка|длительность|займ[её]т|\d\s*(?:мин|ч)|(?:^|\s)(?:пол)?час|минут)/i.test(value))return '';
  return '<details><summary>Указать длительность</summary><div class="day-actions">'+
    [5,15,30,60].map(function(n){return '<button type="button" class="fchip" data-a="quickEstimate" data-v="'+n+'">'+n+' мин</button>';}).join('')+'</div></details>';
}
function quickPreview(value){
  if(!value||!value.trim())return '';
  var lines=quickLines(value);
  if(lines.length>1)return (quickReviewWarning(value)?'<strong>'+quickReviewWarning(value)+'</strong>':'')+'<button type="button" class="btn2" data-a="quickList">'+(canResumeList(value)?'Продолжить разбор':'Проверить список')+' · '+lines.length+'</button>'+
    (canResumeList(value)?'<button type="button" class="link" data-a="quickListFresh">Разобрать заново</button>':'')+
    '<button type="button" class="link" data-a="quickJoin">Объединить в одну строку</button>';
  var info={},p=parseQuick(value.trim(),info);
  resolveQuickPlan(p,info,UI.view,UI.filter);
  var preview=parsedPreview(p,info);
  var controls=info.unclear?quickChoiceControls(value):quickEstimateControls(value,p,info);
  if(info.unclear&&controls)preview='<span>Какой вариант оставить в черновике?</span>';
  return preview?preview+controls+'<button type="button" class="btn2" data-a="quickLiteral"'+(Capture.working?' disabled':'')+'>Сохранить как есть · без плана</button>':controls;
}
function captureClockState(p,info){
  if(!p.due_time||!p.due_date||info.delay)return '';
  var day=info.autoDay?(p.due_time>nowHM()?T():addDays(T(),1)):p.due_date;
  return day+'|'+p.due_time+'|'+(day===T()&&p.due_time<nowHM()?taskForecast(p):'');
}
function parsedPreview(p,info,earlier){
  var bits=[];
  if(info.calendar)return '<span>Проверь даты или выбери их в «Подробнее».</span>';
  if(info.unclear)return '<span>Уточни время напоминания или выбери его в «Подробнее».</span>';
  if(p.due_date)bits.push('План: '+dayWord(p.due_date)+(p.due_time?' в '+p.due_time:'')+(info.fromSettings?' · из настроек':''));
  if(info.delay)bits.push('через '+info.delay+' мин после добавления');
  if(p.deadline_date)bits.push('Срок: '+dayWord(p.deadline_date));
  if(p.estimate_min)bits.push('Оценка: '+p.estimate_min+' мин');
  if(p.prio)bits.push(['','Важно','Очень важно','Срочно'][p.prio]);
  if(p.recur!=='none')bits.push('Повтор: '+recurText(p));
  if(quickLimit(p.title))bits.push('Время срока осталось в названии, без отдельного напоминания');
  if(!bits.length)return '';
  var warning=p.deadline_date&&p.recur!=='none'?'Выбери срок или повтор в карточке.':
    p.deadline_date&&p.due_date>p.deadline_date?'План позже срока. Проверь даты.':'';
  var alerts=[];
  if(p.title&&p.due_date&&!hiddenTask(p)&&(p.due_time||dayLimits(p.due_date))){
    var impact=planImpact(p,p.due_date,earlier?impactOthers(p).concat(earlier):impactOthers(p));
    alerts=impact.alerts;
  }
  if(p.remind_times>0&&p.remind_every>0&&p.due_time){
    var repeats=repeatWindow(p);
    if(repeats&&repeats.cut)alerts.push('Повторы за пределами дня: '+repeats.cut);
    if(repeats&&repeats.quiet.length&&!quietMinute(p.due_time))alerts.push('Пропуски в тихие часы: '+repeats.quiet.length);
  }
  var elapsed=p.due_time&&p.due_date===T()&&p.due_time<nowHM()&&p.recur==='none'?taskForecast(p):'';
  warning=[warning,elapsed||taskQuietHint(p.due_time),alerts.join(' · ')].filter(Boolean).join(' ');
  var stamp=captureClockState(p,info);
  return '<b>'+esc(p.title||'Добавь название')+'</b><span'+(stamp?' data-capture-clock="'+esc(stamp)+'"':'')+'>'+esc(bits.join(' · '))+'</span>'+
    (warning?'<strong>'+esc(warning)+'</strong>':'');
}
function updateQuickPreview(value){
  var el=document.getElementById('quick-preview');if(el)el.innerHTML=quickPreview(value);
}
// Only explicit reminders interpret an interval as a start time. Never send
// parser-only flags to the task table or recompute a stored capture on retry.
function unclearCapture(raw,info){
  if(info)info.unclear=true;
  return literalCapture(raw);
}
function literalCapture(raw){
  return {title:raw,due_date:null,due_time:null,deadline_date:null,estimate_min:null,prio:0,remind_every:0,remind_times:0,recur:'none',rule:{}};
}
function parseQuick(s,info){
  var cue=/(^|[,;]\s*)напомни(?:\s+мне)?\s+/i.exec(s.trim());
  if(!cue)return parseQuickBase(s,info);
  var raw=s.trim(),body=raw.slice(cue.index+cue[0].length);
  var offset=/(^|[\s,;])через\s+/i.exec(body);
  if(!offset){
    body=reminderDayPart(body);
    var absolute=parseQuickBase(s,info);
    if(absolute.due_time){
      var clean=raw.slice(0,cue.index)+' '+body;
      var candidate=parseQuickBase(clean.trim(),{});
      if(candidate.due_date===absolute.due_date&&candidate.due_time===absolute.due_time&&
         candidate.deadline_date===absolute.deadline_date&&candidate.recur===absolute.recur)return candidate;
    }
    return absolute;
  }
  var before=body.slice(0,offset.index),rest=body.slice(offset.index+offset[0].length);
  var match=relativeDuration.exec(rest),minute=/^минуту(?=[\s,:;.!?]|$)/i.exec(rest);
  var delay=match?parsedDuration(...match.slice(1)):minute?1:null;
  var after=rest.slice((match||minute||[''])[0].length).replace(/^[\s,:;—-]+/,'');
  var title=[raw.slice(0,cue.index),before,after].map(function(v){return v.trim();}).filter(Boolean).join(' ');
  var p=parseQuickBase(title,info);
  if(/^[\s.,;:!?—-]*$/.test(p.title))p.title='';
  if((info&&info.unclear)||!delay||/^или(?:\s|$)/i.test(after)||p.due_date||p.due_time||p.recur!=='none'||/(^|[\s,;])через(?=\s|$)/i.test(after)||
      /(?:^|\s)(срок|дедлайн|не позднее|до|к)\s*$/i.test(before)){
    return unclearCapture(raw,info);
  }
  var target=new Date(Date.now()+delay*60000);
  p.due_date=keyOf(target);p.due_time=pad(target.getHours())+':'+pad(target.getMinutes());
  p.remind_every=+SET.def.every||0;p.remind_times=+SET.def.times||0;
  if(info)info.delay=delay;
  return p;
}
// Normalize only explicit spoken clock phrases, before separating deadline and plan.
var speechOrdinals='первого второго третьего четвёртого пятого шестого седьмого восьмого девятого десятого одиннадцатого двенадцатого'.split(' ');
var speechHour='(?:\\d{1,2}|двадцать(?:\\s+(?:один|два|три))?|'+durationWords.slice(1).join('|')+')';
var speechMinute='(?:\\d{1,2}|(?:двадцать|тридцать|сорок|пятьдесят)(?:\\s+(?:'+durationWords.slice(1,10).join('|')+'))?|'+durationWords.slice(1).join('|')+')';
var speechClock=new RegExp('(^|[\\s,;])(в|до|к)\\s+(?:половине\\s+('+speechOrdinals.join('|')+'|четвертого)|('+speechHour+')\\s+('+speechMinute+'))(?:\\s+(утра|дня|вечера|ночи))?(?=[\\s,;.!?]|$)','giu');
// Only disambiguate a bare word hour in a reminder command. Ordinary quantities stay literal.
var bareReminderHour=new RegExp('(^|[\\s,;])в\\s+('+durationWords.slice(1,13).join('|')+')(?=$|[,;.!?]|\\s+(?:сегодня|завтра|послезавтра|[а-яё-]+(?:ть|ти|чь)(?:ся)?)(?=[\\s,;.!?]|$))','giu');
function reminderHours(raw){
  var cue=/(^|[,;]\s*)напомни(?:\s+мне)?\s+/i.exec(raw);
  if(!cue)return [];
  var detailed=new Set(Array.from(raw.matchAll(speechClock),m=>m.index));
  return Array.from(raw.matchAll(bareReminderHour)).filter(m=>!detailed.has(m.index)&&m.index+m[1].length>=cue.index+cue[0].length);
}
function reminderDayPart(body){
  return body.replace(/(^|[\s,;])в\s+(полдень|полночь)(?=[\s,;.!?]|$)/gi,
    (_,sep,word)=>sep+'в '+(word.toLowerCase()==='полдень'?'12:00':'00:00'));
}
function spokenClock(raw){
  var cue=/(^|[,;]\s*)напомни(?:\s+мне)?\s+/i.exec(raw);
  if(cue){
    var start=cue.index+cue[0].length;
    raw=raw.slice(0,start)+reminderDayPart(raw.slice(start));
  }
  var unclear=false;
  var text=raw.replace(speechClock,function(all,sep,prep,ordinal,h,m,part,index){
    if(/^\s+(?:мин(?:ут[ыау]?)?|час(?:а|ов)?|рублей|человек)(?=\s|$|[,;.!?])/i.test(raw.slice(index+all.length)))return all;
    var hour=ordinal?speechOrdinals.indexOf(ordinal.toLowerCase().replace('четвертого','четвёртого'))||12:durationNumber(h);
    var minute=ordinal?30:durationNumber(m);
    // «В двадцать один год» is not a request for 20:01.
    if(!ordinal&&hour===20&&minute<10&&/^двадцать$/i.test(h)&&!/^0\d$/.test(m))return all;
    part=part?.toLowerCase();
    if(hour>23||minute>59||hour<0||minute<0||(!part&&hour<=12)||(part&&(hour>12||!hour))){
      unclear=true;return all;
    }
    if(part==='дня'||part==='вечера')hour=hour%12+12;
    if(part==='ночи'&&hour===12)hour=0;
    return sep+prep+' '+pad(hour)+':'+pad(minute);
  });
  return {text:text,unclear:unclear};
}
function parseQuickBase(s,info){
  var spoken=spokenClock(s.trim());
  var pair=quickPair(s)||(spoken.text!==s.trim()&&quickPair(spoken.text));
  if(pair||spoken.unclear||reminderHours(s.trim()).length){
    if(info&&pair?.calendar)info.calendar=true;
    return unclearCapture(s.trim(),info);
  }
  var meta=quickMeta(spoken.text),cal=quickCalendar(meta.text),t=cal.title.trim(),date=null,time=null,m,rec=null,rule=null;
  t=t.replace(/(^|\s)(сегодня|завтра|послезавтра|утра|вечера|ночи|дня|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье|\d{1,2}:\d{2})[,;.!?](?=\s|$)/gi,'$1$2 ');
  t=t.replace(/(^|\s)(?:план(?:\s+на)?|на)\s+(сегодня|завтра|послезавтра)(?=\s|$)/gi,'$1$2');
  var dayNames=['понедельникам','вторникам','средам','четвергам','пятницам','субботам','воскресеньям'];
  var weekday='(?:'+dayNames.join('|')+')';
  var weekly=t.match(new RegExp('(^|\\s)по\\s+('+weekday+'(?:(?:\\s*,\\s*|\\s+и\\s+)(?:по\\s+)?'+weekday+')*)(?=[\\s,;.!?]|$)','i'));
  if(weekly){
    var selected=dayNames.map(function(name,i){return weekly[2].toLowerCase().includes(name)?i:-1;}).filter(function(i){return i>=0;});
    var start=T(),offset=Math.min.apply(null,selected.map(function(i){return (i-dow(start)+7)%7;}));
    date=addDays(start,offset);var wd=dow(date);rec='custom';rule={unit:'week',every:1,days:selected,mode:'date',nth:1,wd:wd,from:'date'};
    t=t.replace(weekly[0],' ');
  }
  var DAYRE=['понедельник','вторник','сред[ау]','четверг','пятниц[ау]','суббот[ау]','воскресенье'];
  DAYRE.forEach(function(w,i){var re=new RegExp('(^|\\s)(каждый|каждую|каждое|по)\\s+'+w.replace('[ау]','[аы]?[уа]?').replace('понедельник','понедельник(ам)?')+'(?=\\s|$)','i');if(!rec&&re.test(t)){rec='custom';rule={unit:'week',every:1,days:[i],mode:'date',nth:1,wd:i,from:'date'};var d=T(),g=0;while(dow(d)!==i&&g++<8)d=addDays(d,1);date=d;t=t.replace(re,' ');}});
  [['каждый день','daily'],['ежедневно','daily'],['по будням','weekdays'],['каждую неделю','weekly'],['каждый месяц','monthly'],['каждый год','yearly'],['каждый час','hourly']].forEach(function(p){var re=new RegExp('(^|\\s)'+p[0]+'(?=\\s|$)','i');if(!rec&&re.test(t)){rec=p[1];t=t.replace(re,' ');}});
  m=t.match(/(^|\s)кажды[ей]\s+(\d+)\s+(дн[яей]*|недел[иья]*|месяц[аев]*)(?=\s|$)/i);
  if(!rec&&m&&+m[2]>=1&&+m[2]<=365){var nn=+m[2],u=/^дн/i.test(m[3])?'day':/^нед/i.test(m[3])?'week':'month';rec='custom';rule={unit:u,every:nn,days:[],mode:'date',nth:1,wd:0,from:'date'};if(u==='week')rule.days=[dow(T())];t=t.replace(m[0],' ');}
  var dayTokens=t.match(/(?:^|\s)(?:сегодня|завтра|послезавтра|понедельник|вторник|сред[ау]|четверг|пятниц[ау]|суббот[ау]|воскресенье)(?=\s|$)/gi);
  if(dayTokens?.length>1){
    if(info)info.calendar=true;
    return unclearCapture(s.trim(),info);
  }
  var words={'сегодня':0,'завтра':1,'послезавтра':2};
  Object.keys(words).sort(function(a,b){return b.length-a.length;}).forEach(function(w){var re=new RegExp('(^|\\s)'+w+'(?=\\s|$)','i');if(re.test(t)){date=addDays(T(),words[w]);t=t.replace(re,' ');}});
  var days=['понедельник','вторник','сред[ау]','четверг','пятниц[ау]','суббот[ау]','воскресенье'];
  days.forEach(function(w,i){var re=new RegExp('(^|\\s)(в|во)?\\s?'+w+'(?=\\s|$)','i');if(!date&&re.test(t)){var d=T(),g=0;do{d=addDays(d,1);}while(dow(d)!==i&&g++<8);date=d;t=t.replace(re,' ');}});
  if(meta.conflict||cal.invalid||(cal.day&&date)){
    if(info)info.calendar=true;
    return unclearCapture(s.trim(),info);
  }
  if(cal.day){date=cal.day;t=t.replace(/\s+([,;])/g,'$1');}
  // A time limit is not a planned start. Preserve it in the title until timed deadlines are supported.
  var protectedTimes=[],marker='§';
  while(t.includes(marker))marker+='§';
  t=t.replace(/(^|\s)((?:до|к|не\s+позднее|срок|дедлайн)\s+(\d{1,2}(?:[:.]\d{1,2})?|одиннадцати|двенадцати|одного|двух|тр[её]х|четыр[её]х|пяти|шести|семи|восьми|девяти|десяти|(?:одиннадцать|двенадцать|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)\s+(?:утра|вечера|дня|ночи)))(?=\s|$|[,;.!?])/gi,function(all,sep,part){
    protectedTimes.push(part);return sep+marker;
  });
  var NUMW={'час':1,'один':1,'одиннадцать':11,'два':2,'двенадцать':12,'три':3,'четыре':4,'пять':5,'шесть':6,'семь':7,'восемь':8,'девять':9,'десять':10};
  t=t.replace(/(^|\s)(одиннадцать|двенадцать|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)(?=\s+(утра|дня|вечера|ночи|часов|часа)(\s|$))/gi,function(x,p,w){return p+NUMW[w.toLowerCase()];});
  m=t.match(/(^|\s)(в|к|до)?\s?(\d{1,2})(?:[:.](\d{2}))?\s+(утра|дня|вечера|ночи)(?=\s|$)/i);
  if(m){var hh=+m[3],mm=m[4]?+m[4]:0,part=m[5].toLowerCase();if((part==='вечера'||part==='дня')&&hh<12)hh+=12;if(part==='ночи'&&hh===12)hh=0;if(hh<24&&mm<60){time=pad(hh)+':'+pad(mm);t=t.replace(m[0],' ');}}
  if(!time)m=t.match(/(^|\s)(в|к|до)?\s?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s|$)/i);else m=null;
  if(m){time=pad(+m[3])+':'+m[4];t=t.replace(m[0],' ');}
  else if(!time){m=t.match(/(^|\s)(в|к|до)\s([01]?\d|2[0-3])(?=\s|$)/i);if(m){time=pad(+m[3])+':00';t=t.replace(m[0],' ');}}
  if(time&&/(^|[\s,;])(?:[01]?\d|2[0-3])(?::[0-5]\d|\s+(?:утра|вечера|ночи|дня))(?=[\s,;.!?]|$)/i.test(t))return unclearCapture(s.trim(),info);
  if(time&&/(^|[\s,;])в\s+(?:[01]?\d|2[0-3])(?=[\s,;.!?]|$)/i.test(t))return unclearCapture(s.trim(),info);
  if(time&&!date){
    if(info)info.autoDay=true;
    date=time>nowHM()?T():addDays(T(),1);
  }
  if(protectedTimes.length)t=t.split(marker).map(function(part,i){return (i?protectedTimes[i-1]:'')+part;}).join('');
  t=t.replace(/\s+/g,' ').trim();
  if(date||time||rec||meta.deadline||meta.minutes||meta.prio)t=t.replace(/^[,;.\s]+|[,;\s]+$/g,'');
  return{title:cap(t),due_date:date,due_time:time,deadline_date:meta.deadline,estimate_min:meta.minutes,prio:meta.prio,remind_every:time?+SET.def.every||0:0,remind_times:time?+SET.def.times||0:0,recur:rec||'none',rule:rule||{}};
}

/* =================== Привычки =================== */
function tgt(h){return Math.max(1,h.target||1);}
function cnt(h,d){return (D.marks[h.id]||{})[d]||0;}
function hDone(h,d){return cnt(h,d)>=tgt(h);}
function sched(h,d){return !h.days||!h.days.length||h.days.indexOf(dow(d))>=0;}
function observedHabitCount(h,day){var n=Number(cnt(h,day));return Number.isFinite(n)&&n>0?n:0;}
function habitHistoryStart(today){return addDays(today,-400);}
function habitsHistoryKnown(day){return day>=habitHistoryStart(T())&&historyKnown('marks',day);}
function habitMarkKnown(h,day){return Object.prototype.hasOwnProperty.call(D.marks[h.id]||{},day)||habitsHistoryKnown(day);}
// Historical settings are not versioned. Count the recorded facts, never
// judge them using today's target, weekdays or pause setting.
function habitEvidence(h,from,to){
  var yesterday=addDays(T(),-1),end=to&&to<yesterday?to:yesterday,start=from||addDays(end,-6);
  var length=diff(end,start)+1,r={start:start,end:end,days:0,marked:0,amount:0,unrecorded:0,unknown:0};
  if(!Number.isFinite(length)||length<1)return r;
  if(length>400){start=addDays(end,-399);r.start=start;length=400;}
  for(var i=0;i<length;i++){
    var day=addDays(start,i),n=observedHabitCount(h,day);
    if(!n&&h.started_on&&day<h.started_on)continue;
    r.days++;
    var known=habitMarkKnown(h,day);
    if(!known)r.unknown++;
    if(n){r.marked++;r.amount+=n;}
    else if(known)r.unrecorded++;
  }
  return r;
}
function habitToday(h,day){
  var count=observedHabitCount(h,day),known=habitMarkKnown(h,day),future=h.started_on&&day<h.started_on;
  var status=h.finished?'Завершена':h.paused?'На паузе':future?'Ещё не началась':!sched(h,day)?'Сегодня не запланирована':'';
  var short=h.finished?'архив':h.paused?'пауза':future?'старт '+fmtDM(h.started_on):status?'отдых':'';
  var linked=status?(future&&!h.finished&&!h.paused?'Старт '+deadlineDate(h.started_on):status)+(count?' · записано: '+count:''):
    !known?'Отметки не загружены':count>=tgt(h)?'План выполнен · '+count+'/'+tgt(h):'Сегодня: '+count+'/'+tgt(h);
  return {count:count,known:known,status:status,linked:linked,
    label:short?short+(count?' · '+count:''):known?count+'/'+tgt(h):'не загружено',
    plus:known&&!h.finished&&!h.paused&&!future&&count<tgt(h),
    minus:known&&!h.finished&&count>0};
}
async function adjustToday(id,delta,place,origin){
  var h=findHabit(id),day=T(),epoch=sessionEpoch;
  if(!h||h.owner!==ME)return;
  var state=habitToday(h,day),before=state.count,after=before+delta;
  if(!(delta===1?state.plus:state.minus))return;
  if(await setMark(h,day,after,before)===null||epoch!==sessionEpoch)return;
  if(place)focusReturnMark(place,false);
  else if(origin)focusHabitList(origin);
  toast(h.name+' · записано: '+after+(tgt(h)>1&&after<=tgt(h)?' из '+tgt(h):''),async function(){
    var current=findHabit(id);
    if(epoch!==sessionEpoch||!current||current.owner!==ME)return;
    var result=await setMark(current,day,before,after);
    if(place&&result!==null&&epoch===sessionEpoch&&PlanBudget.returnMark===place){
      PlanBudget.returnMark=null;focusReturnMark(place,true);
    }else if(origin&&result!==null&&epoch===sessionEpoch)focusHabitList(origin);
    return result;
  });
}
function habitCell(h,day){
  var t=T(),n=observedHabitCount(h,day);
  if(day>t)return {cls:'outside',mark:'—',label:'Будущий день'};
  if(day===t){
    var today=habitToday(h,day).status;
    if(n&&today)return {cls:'now fact',mark:'✓',label:today+' · Сегодня записано: '+n};
    if(n)return {cls:'now fact '+(n>=tgt(h)?'full':'partial'),mark:n>=tgt(h)?'✓':'◐',label:'Сегодня записано: '+n+' · план: '+tgt(h)};
    if(today)return {cls:'now outside',mark:'—',label:today};
    if(!habitMarkKnown(h,day))return {cls:'now unknown',mark:'?',label:'Сегодня: история загружена не полностью'};
    return {cls:'now',mark:'·',label:'Сегодня запланировано · без отметки'};
  }
  if(n)return {cls:'fact',mark:'✓',label:'Записано: '+n};
  if(h.started_on&&day<h.started_on)return {cls:'outside',mark:'—',label:'До начала привычки'};
  if(!habitMarkKnown(h,day))return {cls:'unknown',mark:'?',label:'История за этот день загружена не полностью'};
  return {cls:'',mark:'·',label:'Без отметки'};
}
function habitCellEditable(h,cell){return !h.finished&&cell.mark!=='?'&&cell.mark!=='—';}
function habitEvidenceLabel(r){
  if(!r.days)return 'Нет завершённых дней';
  if(!r.marked&&r.unknown)return r.unrecorded?'В загруженных днях отметок нет':'История загружена не полностью';
  if(!r.marked)return 'Без отметок';
  return (r.unknown?'Известно: ':'')+r.marked+' '+plural(r.marked,'день','дня','дней')+' с отметками';
}
function applyMark(id,day,count){
  var marks=D.marks[id]=D.marks[id]||{};
  if(count)marks[day]=count;else delete marks[day];
}
var MARK_WRITING=new Set();
async function setMark(h,day,val,expected){
  if(!h||h.finished||diff(day,T())>0||!Number.isInteger(val))return null;
  if(!habitMarkKnown(h,day)){toast('Эта отметка ещё не загружена.');return null;}
  var owner=ME,epoch=sessionEpoch,key=h.id+':'+day,m=D.marks[h.id]||{},before=m[day]||0;
  if(MARK_WRITING.has(key))return null;
  if(expected!==undefined&&expected!==before){toast('Отметка уже изменилась.');return null;}
  val=Math.max(0,expected===undefined?Math.min(val,tgt(h)):val);
  if(val===before)return before;
  MARK_WRITING.add(key);
  var query=function(){return sb.from('habit_marks');};
  var pair=function(p){return p.eq('habit_id',h.id).eq('day',day);};
  try{
    var p=m[day]===undefined?query().insert({habit_id:h.id,day:day,count:val})
      :pair(val?query().update({count:val}):query().delete()).eq('count',before);
    var row,failure=null;
    try{row=await q(p.select().maybeSingle());}
    catch(e){failure=e;}
    if(!currentSession(owner,epoch))return null;
    if(!row){
      if(!failure||failure.code==='23505'){
        toast('Отметка уже изменилась.');reloadSoon();return null;
      }
      try{
        var observed=await q(pair(query().select('count')).maybeSingle());
        if((observed?observed.count:0)!==val){
          if(failure)throw failure;
          toast('Отметка уже изменилась.');reloadSoon();return null;
        }
      }catch(e){if(failure)throw failure;throw e;}
    }
    if(!currentSession(owner,epoch))return null;
    rememberDuringLoad('marks',key,{habit_id:h.id,day:day,count:val});
    applyMark(h.id,day,val);
    render();return before;
  }catch(e){if(currentSession(owner,epoch)){err(e);reloadSoon();}return null;}
  finally{MARK_WRITING.delete(key);}
}
function daysText(h){if(!h.days||!h.days.length)return'каждый день';if(h.days.length===5&&h.days.indexOf(5)<0&&h.days.indexOf(6)<0)return'по будням';return h.days.slice().sort().map(function(i){return WD[i];}).join(', ');}

/* =================== Уведомления =================== */
var PUSH={state:'?',pending:Promise.resolve()};
function apkVersionLabel(m){
  if(m&&typeof m.version==='string'&&/^\d+\.\d+\.\d+(?:-[a-z0-9][a-z0-9.-]{0,40})?$/i.test(m.version))return 'Версия '+m.version+'.';
  return m&&typeof m.built==='string'&&m.built.length<=60?'Сборка от '+m.built+'.':'';
}
function apkDownloadPath(m){
  return m&&typeof m.sha256==='string'&&/^[a-f0-9]{64}$/i.test(m.sha256)
    ?'zadachi.apk?r='+m.sha256.slice(0,16).toLowerCase():'';
}
function apkAvailable(){return !RECOVERY_MODE&&!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())&&!isIOS();}
var ApkPanel=null;
function apkStatusText(state){
  return state?.status==='ready'?(apkVersionLabel(state.meta)||'Версия не указана.'):
    state?.status==='error'?'Не удалось проверить актуальный APK.':'Проверяем актуальную версию…';
}
function paintApkPanel(state){
  if(ApkPanel!==state||UI.sheet!==state.sheet)return;
  var status=document.getElementById('apk-version'),link=document.getElementById('apk-download'),retry=document.getElementById('apk-retry');
  if(!status||!link||!retry)return;
  var path=apkDownloadPath(state.meta),error=state.status==='error',retryWasFocused=document.activeElement===retry;
  status.textContent=apkStatusText(state);
  if(path){link.setAttribute('href',path);link.removeAttribute('aria-disabled');link.removeAttribute('tabindex');}
  else{link.removeAttribute('href');link.setAttribute('aria-disabled','true');link.setAttribute('tabindex','-1');}
  link.style.opacity=path?'':'0.5';
  if(retryWasFocused&&!error)(path?link:status).focus({preventScroll:true});
  retry.style.display=error?'':'none';
}
function resetApkPanel(){
  var previous=ApkPanel;ApkPanel=null;
  if(previous){clearTimeout(previous.timer);previous.controller?.abort();}
}
async function checkApkRelease(s){
  if(UI.sheet!==s||s?.type!=='settings'||!apkAvailable()||(ApkPanel?.sheet===s&&ApkPanel.status==='loading'))return;
  resetApkPanel();
  var state={sheet:s,status:'loading',meta:null,controller:typeof AbortController==='function'?new AbortController():null};
  ApkPanel=state;paintApkPanel(state);
  function finish(meta){
    if(ApkPanel!==state||UI.sheet!==s||state.status!=='loading')return;
    state.meta=apkDownloadPath(meta)?meta:null;
    state.status=state.meta?'ready':'error';
    paintApkPanel(state);
  }
  state.timer=setTimeout(function(){state.controller?.abort();finish(null);},10000);
  try{
    var response=await fetch('apk.json?'+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error',signal:state.controller?.signal});
    finish(response.ok?await response.json():null);
  }catch(e){finish(null);}
  finally{clearTimeout(state.timer);}
}
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function isStandalone(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;}
function urlB64(s){s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
function isNative(){return !!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());}
function pushScope(){return new URL('./',location.href).href;}
function pushSerial(work){
  var op=PUSH.pending.then(function(){
    return navigator.locks&&navigator.locks.request?navigator.locks.request(pushScope()+':push',work):work();
  });
  PUSH.pending=op.catch(function(){});return op;
}
async function pushRegistration(){
  if(isNative()||!('serviceWorker' in navigator))return null;
  var reg=await navigator.serviceWorker.getRegistration();
  return reg&&reg.scope===pushScope()&&reg.pushManager?reg:null;
}
function pushHasRow(owner,sub){
  return q(sb.from('push_subs').select('endpoint').eq('user_id',owner).eq('endpoint',sub.endpoint).maybeSingle());
}
var PUSH_SESSION_CACHE='zadachi-push-session-v1';
function pushPauseKey(reg){return new URL('__zadachi_push_paused__',reg.scope).href;}
function browserPushPaused(reg){
  return caches.match(pushPauseKey(reg),{cacheName:PUSH_SESSION_CACHE}).then(Boolean);
}
async function setBrowserPushPaused(reg,paused){
  var store=await caches.open(PUSH_SESSION_CACHE),key=pushPauseKey(reg);
  if(paused)await store.put(key,new Response('paused'));
  else await store.delete(key);
}
async function closeBrowserNotices(reg){
  if(reg.getNotifications)try{(await reg.getNotifications()).forEach(function(n){n.close();});}catch(e){}
}
async function dropBrowserPush(reg,owner,cleanup){
  if(!reg)return false;
  var sub=await reg.pushManager.getSubscription();
  if(sub){
    try{await sub.unsubscribe();}catch(e){}
    if(await reg.pushManager.getSubscription())throw Error('Не удалось выключить уведомления в этом браузере.');
  }
  await closeBrowserNotices(reg);
  if(sub&&cleanup&&owner&&ME===owner){
    // Delivery is already disabled locally. A stale server row will also be retired on HTTP 404/410.
    var deletion=sb.from('push_subs').delete().eq('user_id',owner).eq('endpoint',sub.endpoint);
    if(deletion.abortSignal&&window.AbortSignal&&AbortSignal.timeout)deletion=deletion.abortSignal(AbortSignal.timeout(1200));
    var grace;
    await Promise.race([q(deletion).catch(function(){}),new Promise(function(done){grace=setTimeout(done,1200);})]);
    clearTimeout(grace);
  }
  return !!sub;
}
async function reconcileBrowserPush(owner){
  var reg=await pushRegistration(),sub=reg&&await reg.pushManager.getSubscription();
  if(!sub||ME!==owner)return;
  var owned=await pushHasRow(owner,sub);
  if(ME!==owner||!await reg.pushManager.getSubscription().then(function(s){return s&&s.endpoint===sub.endpoint;})||ME!==owner)return;
  if(!owned)await dropBrowserPush(reg,owner,false);
  else if(await browserPushPaused(reg)&&ME===owner)await setBrowserPushPaused(reg,false);
}
function pauseBrowserPushWithoutSession(epoch){
  if(isNative()||!('serviceWorker' in navigator))return;
  pushSerial(async function(){
    if(ME||epoch!==sessionEpoch)return;
    var reg=await pushRegistration();
    if(!reg||ME||epoch!==sessionEpoch)return;
    // Another tab may have restored the login while we waited for the lock.
    // A failed/ambiguous Auth lookup is not evidence that the session ended.
    var current=await sb.auth.getSession();
    if(current?.error||current?.data?.session!==null||ME||epoch!==sessionEpoch)return;
    // Keep the subscription so a restored session can resume delivery without
    // asking for permission again. The worker refuses to act while paused.
    try{await setBrowserPushPaused(reg,true);}
    catch(e){if(!ME&&epoch===sessionEpoch)await dropBrowserPush(reg,null,false);return;}
    await closeBrowserNotices(reg);
  }).catch(function(){});
}
async function pushCheck(){
  var owner=ME;
  try{
    if(isNative()){PUSH.state='native';return;}
    if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){PUSH.state=isIOS()&&!isStandalone()?'ios-install':'unsupported';return;}
    if(Notification.permission==='denied'){PUSH.state='denied';return;}
    var reg=await pushRegistration(),sub=reg&&await reg.pushManager.getSubscription();
    var owned=sub&&owner&&await pushHasRow(owner,sub);
    var st=owned?(await browserPushPaused(reg)?'paused':'on'):'off';
    if(ME===owner)PUSH.state=st;
  }catch(e){if(ME===owner)PUSH.state='unverified';}
}
function pushBlock(){
  if(isNative()){var NS=window.NATIVE||{},den=NS.perm==='denied';
    if(NS.notificationControls){
      var on=NS.perm==='granted',exact=NS.exact==='granted',canSetExact=NS.exact==='denied',disabled=NS.permissionBusy?' disabled':'';
      var about=on?(exact?'Точное время разрешено на этом устройстве.':'Уведомления разрешены. Без точного времени Android может доставить их с задержкой.'):(den?'Уведомления выключены. Разрешение можно изменить в настройках Android.':'Разреши уведомления, если хочешь получать напоминания на этом телефоне.');
      return '<div class="rulebox"><div class="gl" style="margin:0;font-size:15px;color:var(--ink)">Уведомления Android</div><div style="font-size:14px;line-height:1.45">'+about+'</div>'
        +(on?'<button class="btn2" data-a="nativeTest"'+disabled+'>'+I('bell')+'Проверить уведомление</button>'
          +(canSetExact?'<button class="btn2" data-a="nativeExactAlarm"'+disabled+'>Настроить точное время</button>':'')
          :'<button class="btn2" data-a="nativeAllowNotifications"'+disabled+'>'+I('bell')+'Разрешить уведомления</button>')+'</div>';
    }
    return'<div class="rulebox"><div class="gl" style="margin:0;font-size:15px;color:var(--ink)">Уведомления</div><div style="font-size:14px;line-height:1.45">'+(den?'Уведомления запрещены. Включите их в настройках Android: Приложения → Задачи → Уведомления.':'Работают через приложение: напоминания приходят с самого телефона, даже без интернета. Звук для каждого раздела (задачи, привычки, лекарства, питание, тренировки, поддержка) можно выбрать в настройках Android: Приложения → Задачи → Уведомления.')+'</div><button class="btn2" data-a="nativeTest">'+I('bell')+'Проверить уведомление</button></div>';}
  var st=PUSH.state,txt={on:'Включены на этом устройстве.',off:'На этом устройстве выключены.',paused:'Уведомления на паузе в этом браузере.',unverified:'Не удалось проверить подписку. Можно выключить уведомления в этом браузере.',denied:'Уведомления запрещены в настройках браузера или телефона. Разреши их для этого сайта и обнови страницу.','ios-install':'На iPhone уведомления работают, только если сайт добавлен на экран «Домой»: в Safari «Поделиться» → «На экран „Домой“», потом открой сайт с этой иконки и включи уведомления здесь.',unsupported:'Этот браузер не поддерживает уведомления.','?':'Проверяю…'}[st]||'';
  var h='<div class="rulebox"><div class="gl" style="margin:0;font-size:15px;color:var(--ink)">Уведомления</div><div style="font-size:14px;line-height:1.45">'+txt+'</div>';
  if(st==='off')h+='<button class="btn" data-a="pushOn">'+I('bell')+'Включить на этом устройстве</button>';
  if(st==='paused')h+='<button class="btn" data-a="pushOn">'+I('bell')+'Возобновить здесь</button>';
  if(st==='on')h+='<div class="row2"><button class="btn2" data-a="pushTest">'+I('bell')+'Проверить</button><button class="btn2 warn" data-a="pushOff">Выключить здесь</button></div>';
  if(st==='unverified')h+='<button class="btn2 warn" data-a="pushOff">Выключить здесь</button>';
  return h+'<div class="gh" style="margin:0">Включи на каждом устройстве отдельно: на телефоне и на компьютере.</div></div>';
}
async function pushEnable(){
  var owner=ME;
  if(!owner||isNative())return;
  try{
    // Request permission during the click, not after acquiring an async browser lock.
    var perm=await Notification.requestPermission();
    if(perm!=='granted'){toast('Без разрешения уведомления не придут');return;}
    await pushSerial(async function(){
      if(ME!==owner||logoutPending)return;
      await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
      var reg=await pushRegistration();if(!reg)throw Error('Не удалось найти подписку приложения.');
      var sub=await reg.pushManager.getSubscription();
      if(sub&&await pushHasRow(owner,sub)){
        if(ME===owner&&!logoutPending){await setBrowserPushPaused(reg,false);toast('Уведомления включены');}
        return;
      }
      if(ME!==owner||logoutPending)return;
      if(sub)await dropBrowserPush(reg,owner,false);
      var r=await fetch(PUSH_URL+'?action=vapid',{headers:{apikey:SUPA_KEY}});
      var j=await r.json();if(!r.ok||!j.publicKey)throw Error('Сервис уведомлений не ответил.');
      if(ME!==owner||logoutPending)return;
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlB64(j.publicKey)});
      try{
        if(ME!==owner||logoutPending)throw Error('Аккаунт изменился до сохранения подписки.');
        var k=sub.toJSON();
        await q(sb.from('push_subs').upsert({user_id:owner,endpoint:k.endpoint,p256dh:k.keys.p256dh,auth:k.keys.auth,ua:navigator.userAgent.slice(0,200)},{onConflict:'endpoint'}));
        if(ME!==owner||logoutPending)throw Error('Аккаунт изменился до подтверждения подписки.');
        await setBrowserPushPaused(reg,false);
        toast('Уведомления включены');
      }catch(e){await dropBrowserPush(reg,owner,true);throw e;}
    });
  }catch(e){err(e);}
  finally{await pushCheck();if(UI.sheet&&UI.sheet.type==='settings')renderSheet();}
}
async function pushDisable(){
  var owner=ME;
  try{await pushSerial(async function(){
    if(ME!==owner)return;
    await dropBrowserPush(await pushRegistration(),owner,true);
    if(ME===owner)toast('Уведомления на этом устройстве выключены');
  });}catch(e){err(e);}
  finally{await pushCheck();if(UI.sheet&&UI.sheet.type==='settings')renderSheet();}
}
async function pushTest(){
  try{var r=await sb.functions.invoke('push',{body:{action:'test'}});
    if(r.error){var m=r.error.message;try{var j=await r.error.context.json();if(j&&j.error)m=j.error;}catch(x){}throw new Error(m);}
    toast('Отправлено на устройств: '+(r.data.delivered||0)+' из '+(r.data.devices||0));
  }catch(e){err(e);}
}
function openPushTarget(taskId,habitId){
  if(taskId&&findTask(taskId)){openTask(taskId);return;}
  if(habitId&&findHabit(habitId)){A.go('habits');A.habOpen(null,habitId);}
}
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(function(){});
  navigator.serviceWorker.addEventListener('message',function(e){if(!e.data||!ME)return;if(e.data.refresh)reloadSoon();openPushTarget(e.data.open,e.data.openHabit);});
}

/* =================== Тост =================== */
var undoFn=null,toastT=null,toastState=null,toastVersion=0,toastPageHidden=false;
function dismissToast(){
  clearTimeout(toastT);toastT=null;undoFn=null;toastState=null;
  var el=document.getElementById('toast');
  if(!el)return;
  el.classList.remove('show');
  el.querySelectorAll('button').forEach(function(b){b.onfocus=b.onblur=null;});
}
function pauseToast(){
  clearTimeout(toastT);toastT=null;
}
function startToastTimer(){
  pauseToast();
  if(!toastState)return;
  if(undoFn&&(toastPageHidden||document.hidden||toastState.el.contains(document.activeElement)))return;
  toastT=setTimeout(dismissToast,toastState.duration);
}
function syncToastVisibility(){
  if(!toastState||!undoFn)return;
  if(document.hidden||toastPageHidden){toastState.away=true;pauseToast();return;}
  if(!toastState.away)return;
  if(toastState.day!==T()){dismissToast();return;}
  toastState.away=false;startToastTimer();
}
document.addEventListener('visibilitychange',syncToastVisibility);
window.addEventListener('pagehide',function(){toastPageHidden=true;syncToastVisibility();});
window.addEventListener('pageshow',function(){toastPageHidden=false;syncToastVisibility();});
function rememberToastPress(event){
  var button=event.target.closest?.('#toast button');
  if(!button)return;
  if(event.type==='pointerdown')button._toastPress=toastVersion;
  else delete button._toastPress;
}
document.addEventListener('pointerdown',rememberToastPress,true);
document.addEventListener('pointercancel',rememberToastPress,true);
document.addEventListener('keydown',rememberToastPress,true);
function toastPressCurrent(el){
  if(el&&el._toastPress!=null){
    var version=el._toastPress;delete el._toastPress;
    if(version!==toastVersion)return false;
  }
  return !!toastState&&!toastState.away;
}
function toast(text,undo,undoLabel){
  var el=document.getElementById('toast');if(!el)return;
  toastVersion++;
  el.querySelector('span').textContent=text;undoFn=undo||null;
  var action=el.querySelector('button');action.style.display=undo?'':'none';action.textContent=undoLabel||'Отменить';
  var close=el.querySelector('.toast-close');if(close)close.hidden=!undo;
  el.classList.add('show');
  toastState={el:el,day:T(),away:!!undo&&(document.hidden||toastPageHidden),duration:Math.max(undo?10000:4000,String(text).length*70)};
  [action,close].forEach(function(button){
    if(!button)return;
    button.onfocus=undo?pauseToast:null;
    button.onblur=undo?function(e){if(!el.contains(e.relatedTarget))startToastTimer();}:null;
  });
  startToastTimer();
}

/* =================== Вход =================== */
function authScreen(mode,msg){
  applyTheme();
  document.body.classList.remove('chat-open','as-keyboard');
  if(AS&&AS.observer)AS.observer.disconnect();
  var app=document.getElementById('app');
  var logo='<div class="logo"><b>'+I('check')+'</b>задачи</div>';
  if(mode==='setpass'&&passwordFlow){
    var approved=passwordFlow,recovery=approved.type==='recovery';
    app.innerHTML='<div class="auth"><form id="f-setpass">'+logo+'<h1>'+(recovery?'Новый пароль':'Добро пожаловать')+'</h1><div class="muted">'+(recovery?'Придумай новый пароль для входа.':'Тебя пригласили. Придумай имя и пароль, чтобы входить с любого устройства.')+'</div>'+(recovery?'':'<label>Как тебя зовут<input class="fld" name="uname" autocomplete="name" required></label>')+'<label>Пароль, минимум 8 символов<input class="fld" name="pass" type="password" autocomplete="new-password" minlength="8" required></label><div class="err" id="aerr" role="status"></div><button class="btn" type="submit">Сохранить и войти</button></form></div>';
    document.getElementById('f-setpass').addEventListener('submit',async function(e){e.preventDefault();var f=e.target,b=f.querySelector('button');b.disabled=true;
      var un=f.elements.namedItem('uname'),warning=false;
      var changed='Сессия изменилась. Открой новую ссылку в нужном аккаунте.';
      try{
        var s=(await q(sb.auth.getSession())).session;
        if(passwordFlow!==approved||!ownsPasswordFlow(s,approved))throw Error(changed);
        // A separate in-memory SDK client pins the credentials even if another tab changes the main session.
        var pinned=window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{storageKey:'zd-password-setup-only',
          persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
        var exact=await q(pinned.auth.setSession({access_token:s.access_token,refresh_token:s.refresh_token}));
        if(!exact||!ownsPasswordFlow(exact.session,approved)||passwordFlow!==approved||
          !ownsPasswordFlow((await q(sb.auth.getSession())).session,approved))throw Error(changed);
        await q(pinned.auth.updateUser({password:f.elements.namedItem('pass').value}));
        if(passwordFlow===approved)clearPasswordFlow();
        if(un)try{await q(pinned.from('profiles').update({name:un.value.trim()}).eq('id',approved.user));}
        catch(x){warning=true;}
        if(f.isConnected){await start();if(warning&&ME===approved.user)toast('Пароль сохранён. Имя можно указать в настройках.');}
      }catch(x){if(f.isConnected){f.querySelector('#aerr').textContent=x.message||'Ошибка';b.disabled=false;}}});
    return;
  }
  if(mode==='reset'){
    app.innerHTML='<div class="auth"><form id="f-reset">'+logo+'<h1>Сброс пароля</h1><div class="muted">Пришлём письмо со ссылкой, по которой можно задать новый пароль.</div><label>Почта<input class="fld" name="email" type="email" autocomplete="email" required></label><div class="err" id="aerr">'+(msg||'')+'</div><button class="btn" type="submit">Отправить письмо</button><button class="link" type="button" data-a="toLogin">Вернуться ко входу</button></form></div>';
    document.getElementById('f-reset').addEventListener('submit',async function(e){e.preventDefault();var f=e.target;
      try{await q(sb.auth.resetPasswordForEmail(f.elements.namedItem('email').value.trim(),{redirectTo:location.origin+location.pathname}));document.getElementById('aerr').textContent='Письмо отправлено, проверь почту.';}
      catch(x){document.getElementById('aerr').textContent=x.message;}});
    return;
  }
  app.innerHTML='<div class="auth"><form id="f-login">'+logo+'<h1>Вход</h1><div class="muted">Сервис работает по приглашениям. Если приглашения нет, попроси его у владельца.</div><label>Почта<input class="fld" name="email" type="email" autocomplete="email" required></label><label>Пароль<input class="fld" name="pass" type="password" autocomplete="current-password" required></label><div class="err" id="aerr">'+esc(msg||'')+'</div><button class="btn" type="submit">Войти</button><button class="link" type="button" data-a="toReset">Забыли пароль?</button></form></div>';
  document.getElementById('f-login').addEventListener('submit',async function(e){e.preventDefault();var f=e.target,b=f.querySelector('.btn');b.disabled=true;
    try{await q(sb.auth.signInWithPassword({email:f.elements.namedItem('email').value.trim(),password:f.elements.namedItem('pass').value}));}
    catch(x){document.getElementById('aerr').textContent=/Invalid login/i.test(x.message)?'Неверная почта или пароль':x.message;b.disabled=false;}});
}

/* =================== Отрисовка: общие куски =================== */
function habitReturnState(h,goal,plans){
  var today=T();
  if(!h||h.owner!==ME||h.finished||h.paused||!h.started_on||h.started_on>today||!sched(h,today)||
     !habitMarkKnown(h,today)||cnt(h,today)>0||(plans?plans.has(h.id):window.WELL?.plans?.().some(function(p){return p.habit_id===h.id;})))return null;
  var prior=addDays(today,-1);
  for(var i=1;i<7&&!sched(h,prior);i++)prior=addDays(prior,-1);
  var missing=sched(h,prior)&&prior>=h.started_on&&habitMarkKnown(h,prior)&&!cnt(h,prior);
  return {prior:missing?prior:null,step:window.MIND?.minimumState?.(goal,h)};
}
function habitPriorText(h,goal,state){
  if(!state.prior)return '';
  var prior=window.MIND?.priorObservation?.(goal,h,state.prior);
  var label={small:'отмечен минимум',rest:'выбран отдых',full:'отмечен обычный шаг',mixed:'есть разные отметки'}[prior];
  return 'За '+esc(fmtDM(state.prior))+(label?' в недельной проверке '+label+'. ':' нет отметки привычки. ');
}
function resumeHabit(h,goal){
  var state=habitReturnState(h,goal);
  if(!state?.prior||state.step?.mark)return '';
  var intro=habitPriorText(h,goal,state);
  return '<p class="habit-resume">'+intro+(state.step?.minimum?'Твой запасной шаг: <b>'+esc(state.step.minimum)+'</b>.':
    'Можно продолжить сегодня, не заполняя прошлые дни.')+'</p>';
}
function resumeActions(h,goal){
  var state=habitReturnState(h,goal),step=state?.step;
  if(!state?.prior||step?.mark||PlanBudget.error||PlanBudget.calendarError)return '';
  if(!step?.minimum)return habitSetupLinks(h,[goal],{},true);
  if(!window.MIND?.changeMinimum)return '';
  var attrs=' type="button" data-id="'+esc(h.id)+'" data-goal="'+esc(goal.id)+'" data-prior="'+state.prior+'" data-v="'+esc(JSON.stringify(step))+'"';
  return '<p class="gh">Недельная проверка на этом устройстве. Счётчик и напоминания не изменятся.</p>'+habitSignalNote(h)+
    '<div class="day-actions"><button class="btn2" data-a="resumeMinimum"'+attrs+'>Сделал минимум</button>'+
    (window.MIND.changeRest?'<button class="link" data-a="resumeRest"'+attrs+'>Сегодня отдых</button>':'')+'</div>';
}
function recordResume(v,id,el,event){
  if(UI.sheet||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||!el?.isConnected||
     !el.closest('#app [data-day-resume]')||event?.detail>1||staleDayAction())return;
  var goal=window.CYCLE?.dayFocus?.(),h=findHabit(id),limits=dayLimits();
  var state=h&&goal?.id===el.dataset.goal&&goal.link_habit_ids?.includes(id)&&habitReturnState(h,goal);
  if(!state?.prior||state.prior!==el.dataset.prior||!state.step?.minimum||state.step.mark||
     limits&&+limits.available<=+limits.rest||PlanBudget.error||PlanBudget.calendarError){
    render();toast('План изменился. Проверь привычку.');return;
  }
  return recordTodayHabit(v,h,goal,state.step,el.dataset.a==='resumeRest',false);
}
function recordTodayHabit(v,h,goal,step,rest,light,focus){
  var epoch=sessionEpoch,id=h.id,apply=rest?applyHabitRest:applyHabitMinimum;
  function target(){return document.getElementById('day-focus');}
  apply(v,h,goal,focus||target,function(){
    if(epoch!==sessionEpoch||T()!==step.day)return;
    var current=findHabit(id),g=minimumGoals().find(function(x){return x.id===goal.id&&x.link_habit_ids.includes(id);});
    if(!current||!g){render();toast('Связь с целью изменилась. Проверь привычку.');return;}
    var expected=Object.assign({},step,{mark:step.mark?'':rest?'rest':'small'});
    apply(JSON.stringify(expected),current,g,focus||function(){
      var selector=light?'.day-plan [data-a="dayRest"]':'#app [data-day-resume] .habit-link';
      return Array.from(document.querySelectorAll(selector)).find(function(b){return b.dataset.id===id;})||target();
    });
  });
}
function habitSetupAvailable(h){
  return !!(window.MIND?.habitSetup&&h&&h.owner===ME&&!h.finished&&!h.paused&&h.started_on&&h.started_on<=T()&&
    !window.WELL?.plans?.().some(function(p){return p.habit_id===h.id;}));
}
function habitSetupForm(d){
  var b=d.base;
  return '<div class="habit-return" id="habit-setup"><b>'+esc(b.title)+'</b>'+
    '<p class="gh">'+(b.active?'Текущая проверка':'Новая проверка на 7 дней')+' · '+esc(fmtDM(b.start))+' — '+esc(fmtDM(addDays(b.start,6)))+' · '+esc(b.schedule)+'</p>'+
    (b.active?'<p>'+esc(b.cue)+' → '+esc(b.action)+'</p>':
      '<label><span class="gl">Когда начать</span>'+FORMUI.line('id="habit-cue" class="fld" maxlength="100" placeholder="Например, после завтрака"',d.cue)+'</label>'+
      '<p class="gh">Обычный шаг: '+esc(b.action)+'</p>')+
    '<label><span class="gl">Если мало сил</span>'+FORMUI.line('id="habit-fallback" class="fld" maxlength="130" placeholder="Например, спеть одну ноту"',d.minimum)+'</label>'+
    '<p class="gh">Только на этом устройстве. Расписание и напоминания не изменятся.</p>'+
    '<div class="growth-actions"><button type="button" class="btn" data-a="habitSetupSave">'+(b.active?'Сохранить минимум':'Начать проверку')+'</button>'+
    '<button type="button" class="link" data-a="habitSetupCancel">Отмена</button></div></div>';
}
function habitSetupLinks(h,goals,s,fromDay,prior){
  if(s.setup)return habitSetupForm(s.setup);
  if(!habitSetupAvailable(h))return '';
  return goals.map(function(g){
    var base;
    try{base=MIND.habitSetup(g,h);}catch(e){return '';}
    if(!base||fromDay&&base.active&&!window.MIND.minimumState?.(g,h))return '';
    return '<button type="button" class="link" data-a="'+(prior?'pendingSetup':fromDay?'resumeSetup':'habitSetupOpen')+'"'+
      (prior?' data-prior="'+prior+'" data-day="'+T()+'"':'')+' data-id="'+esc(h.id)+'" data-v="'+esc(g.id)+'">'+
      (base.active?'Добавить запасной шаг':'Настроить запасной шаг')+(goals.length>1?' · '+esc(g.title):'')+'</button>';
  }).join('');
}
function resumeSetup(v,id,el){
  if(UI.sheet||!el?.isConnected||!el.closest('#app [data-day-resume]')||staleDayAction())return;
  var g=window.CYCLE?.dayFocus?.(),h=findHabit(id),limits=dayLimits();
  var state=g&&h&&habitReturnState(h,g);
  if(!state?.prior||state.step?.mark||state.step?.minimum||g.id!==v||!g.link_habit_ids?.includes(id)||
     !habitSetupAvailable(h)||PlanBudget.error||PlanBudget.calendarError||limits&&+limits.available<=+limits.rest){render();return;}
  startHabitSetup(g,h,null);
}
function pendingSetup(v,id,el){
  if(UI.sheet||!el?.isConnected||el.dataset.day!==T()||staleDayAction()||
     el.closest('[data-habit-row]')?.dataset.habitRow!==id)return;
  var strip=todayHabitList(el)==='return';
  if(!strip&&!(UI.view==='habits'&&UI.habitPending&&UI.habitReturn&&el.closest('#habit-results')))return;
  var h=findHabit(id),g=minimumGoals().find(function(goal){return goal.id===v&&goal.link_habit_ids.includes(id);});
  var state=g&&habitReturnState(h,g);
  if(!state?.prior||state.prior!==el.dataset.prior||state.step?.mark||state.step?.minimum||
     !habitSetupAvailable(h)||!window.WELL?.plansReady?.()){render();return;}
  startHabitSetup(g,h,null);
}
function openHabitSetup(v,id,el){
  var s=UI.sheet,h=findHabit(id),g=minimumGoals().find(function(goal){return goal.id===v;});
  if(!el?.isConnected||!el.closest('#sheet')||s?.type!=='habit'||s.id!==id||s.setup||!g||!habitSetupAvailable(h)||habitWeekDay(s,T())!==T()||staleDayAction())return;
  startHabitSetup(g,h,s);
}
function startHabitSetup(g,h,s){
  try{
    var b=MIND.habitSetup(g,h);if(!b||!s&&b.active&&!MIND.minimumState?.(g,h)){render();toast('Проверь данные недели.');return;}
    var opening=!s;
    if(opening)s=UI.sheet={type:'habit',id:h.id,off:0};
    s.setup={base:b,cue:b.cue,minimum:b.minimum,epoch:sessionEpoch};
    renderSheet(opening);
    var field=document.getElementById(b.cue?'habit-fallback':'habit-cue');
    field?.focus({preventScroll:true});field?.scrollIntoView?.({block:'center'});
  }catch(e){toast('Не удалось открыть проверку на этом устройстве.');}
}
function saveHabitSetup(){
  var s=UI.sheet,d=s?.setup,b=d?.base;
  if(s?.type!=='habit'||!b||s.id!==b.habit||d.epoch!==sessionEpoch||habitWeekDay(s,T())!==T()||staleDayAction())return;
  var h=findHabit(s.id),g=minimumGoals().find(function(goal){return goal.id===b.goal;});
  if(!g||!habitSetupAvailable(h)){toast('Данные изменились. Проверь привычку и цель.');return;}
  if(!d.cue.trim()||!d.minimum.trim()){
    toast('Укажи сигнал и небольшой запасной шаг.');
    document.getElementById(d.cue.trim()?'habit-fallback':'habit-cue')?.focus();return;
  }
  var undo;
  try{undo=MIND.saveHabitSetup(g,h,b,d.cue,d.minimum);}
  catch(e){toast(e.name==='Error'?e.message:'Не удалось сохранить проверку на этом устройстве.');return;}
  s.setup=null;render({keepSheet:true});renderSheet();
  toast(b.active?'Запасной шаг сохранён.':'Началась недельная проверка.',function(){
    if(!currentSession(b.user,d.epoch))return;
    try{
      if(!undo()){render();toast('В проверке уже есть изменения. Оставил их.');return;}
      render();toast('Настройка отменена.');
    }catch(e){toast('Не удалось отменить настройку. Проверь запись.');}
  });
}
function habitReturnPanel(h,s){
  var focus=window.CYCLE?.dayFocus?.(),goals=minimumGoals().filter(function(g){return g.link_habit_ids.includes(h.id);});
  goals.sort(function(a,b){return Number(b.id===focus?.id)-Number(a.id===focus?.id);});
  var cards=goals.map(function(g){
    var state=habitReturnState(h,g),step=state?.step;
    if(!step)return '';
    var small=step.mark==='small',rest=step.mark==='rest',full=step.mark==='full';
    var attrs=' type="button" data-id="'+esc(h.id)+'" data-goal="'+esc(g.id)+'" data-v="'+esc(JSON.stringify(step))+'"';
    var note=rest?'Сегодня в проверке выбран отдых.':full?'Сегодня в проверке отмечен обычный шаг.':
      (small?'Сегодня в проверке отмечен минимум: ':habitPriorText(h,g,state))+
      (!small&&step.cue?'<b>'+esc(step.cue)+'</b> → '+esc(step.action)+'. ':'')+
      (step.minimum?(small?'':'Твой запасной шаг: ')+'<b>'+esc(step.minimum)+'</b>.':'');
    return '<div class="habit-return" role="group" aria-label="Недельная проверка · '+esc(g.title)+'">'+
      '<div class="gh">Недельная проверка · '+esc(g.title)+'</div><p class="habit-resume">'+note+'</p>'+
      '<p class="gh">Только на этом устройстве. Счётчик и напоминания привычки не изменятся.</p>'+
      '<div class="growth-actions">'+(!rest&&!full&&step.minimum?'<button class="btn2" data-a="habitMinimum"'+attrs+'>'+
        (small?'Отменить отметку минимума':'Сделал минимум')+'</button>':'')+
      (!small&&!full&&window.MIND.changeRest?'<button class="link" data-a="habitRest"'+attrs+'>'+
        (rest?'Отменить отдых':'Сегодня отдых')+'</button>':'')+'</div></div>';
  }).join('');
  return (cards||resumeHabit(h,focus))+habitSetupLinks(h,goals,s);
}
function recordHabitMinimum(v,id,el,event){
  var s=UI.sheet;
  if(s?.type!=='habit'||s.id!==id||habitWeekDay(s,T())!==T()||staleDayAction()||
     !el?.isConnected||!el.closest('#sheet .habit-return')||event?.detail>1)return;
  var h=findHabit(id),goal=minimumGoals().find(function(g){return g.id===el.dataset.goal&&g.link_habit_ids.includes(id);});
  if(!h||!goal){render();toast('Связь с целью изменилась. Проверь привычку.');return;}
  function focusButton(){
    return Array.from(document.querySelectorAll('#sheet .habit-return button')).find(function(b){
      return b.dataset.a===el.dataset.a&&b.dataset.goal===goal.id&&b.dataset.id===id;
    });
  }
  if(el.dataset.a!=='habitRest')return applyHabitMinimum(v,h,goal,focusButton);
  return applyHabitRest(v,h,goal,focusButton);
}
function applyHabitRest(v,h,goal,focusButton,undo){
  var step=habitReturnState(h,goal)?.step;
  try{
    if(!step||JSON.stringify(step)!==v||!window.MIND?.changeRest?.(goal,h,v)){
      render();toast('Данные изменились. Проверь запись за сегодня.');return;
    }
  }catch(e){toast('Не удалось изменить запись на этом устройстве. Попробуй ещё раз.');return;}
  render();focusButton()?.focus({preventScroll:true});
  var signals=!step.mark&&habitSignalsLeft(h);
  toast(step.mark?'Отметка отдыха убрана.':'Отдых записан в недельную проверку.'+(signals?' '+signals:''),undo);
}
function applyHabitMinimum(v,h,goal,focusButton,undo){
  var step=habitReturnState(h,goal)?.step;
  try{
    if(!step||JSON.stringify(step)!==v||!window.MIND?.changeMinimum?.(goal,h,v)){
      render();toast('Данные изменились. Проверь запись за сегодня.');return;
    }
  }catch(e){toast('Не удалось изменить запись на этом устройстве. Попробуй ещё раз.');return;}
  render();
  focusButton()?.focus({preventScroll:true});
  toast(step.mark?'Отметка минимума убрана.':'Минимум записан в недельную проверку.',undo);
}
function scheduledFirst(habits,day){
  // Partition by schedule, not progress: tapping a ring must not move its neighbours.
  var planned=[],other=[];
  habits.forEach(function(h){(habitToday(h,day).status?other:planned).push(h);});
  return planned.concat(other);
}
function todayHabitState(){
  var state=dayFoldState(),day=T();
  if(state.habitStrip?.day!==day){
    var strip=state.habitStrip={day:day,query:'',left:0};
    try{
      var saved=JSON.parse(sessionStorage.getItem('zadachi-habit-strip:'+ME)||'null');
      if(saved?.day===day&&['return','partial','timed','left','light','decided'].includes(saved.mode)&&
         Number.isInteger(saved.limit)&&saved.limit>=5&&saved.limit<=100&&saved.limit%5===0){
        strip.mode=saved.mode;strip.limit=saved.limit;
      }
    }catch(e){} // The strip still works without storage.
  }
  return state.habitStrip;
}
function habitsRow(){
  var state=todayHabitState(),hs=listedHabits();
  if(hs.length<=3&&!state.query)return '<div id="today-habit-results">'+todayHabitResults()+'</div>';
  return '<div class="habit-tools"><div class="search">'+I('search')+
    FORMUI.line('id="today-habit-q" role="searchbox" placeholder="Привычка или цель · '+hs.length+'" aria-label="Найти привычку на сегодня"',state.query)+
    clearSearchButton('today-habit-q',state.query)+'</div>'+
    '<button type="button" class="btn2" data-a="habNew" aria-label="Новая привычка">+ Новая</button></div>'+
    '<div id="today-habit-results">'+todayHabitResults()+'</div>';
}
function habitClockRows(habits,day,clock){
  if(!window.WELL?.plansReady?.())return new Map();
  var linked=new Set(WELL.plans().map(function(p){return p.habit_id;})),rows=[];
  habits.forEach(function(h){
    if(h.owner!==ME||linked.has(h.id)||!habitMarkKnown(h,day))return;
    var times=[h.remind].concat(h.remind_at||[]).filter(Boolean);
    var slot=times.length&&habitNextSlot(h,times,true,null,clock);
    if(slot?.day===day)rows.push([h.id,{habit:h,time:slot.time,repeat:slot.repeat}]);
  });
  rows.sort(function(a,b){return a[1].time.localeCompare(b[1].time);});
  return new Map(rows);
}
function refreshTodayHabitClock(){
  var root=document.getElementById('today-habit-results');
  if(!root||UI.view!=='tasks'||UI.tasksMode!=='today')return;
  var state=todayHabitState(),clock=nowHM();
  if(!state.clock||clock>=state.clock&&(!state.nextTime||clock<state.nextTime))return;
  var active=document.activeElement,focus=root.contains(active),left=root.querySelector('.habits')?.scrollLeft;
  root.innerHTML=todayHabitResults();syncHabitShortcuts();
  if(left&&root.querySelector('.habits'))root.querySelector('.habits').scrollLeft=left;
  if(focus){
    var target=Array.from(root.querySelectorAll('button')).find(function(b){
      return b.dataset.a===active.dataset.a&&b.dataset.id===active.dataset.id&&b.dataset.v===active.dataset.v;
    });
    (target||root.querySelector('[aria-pressed="true"]')||document.getElementById('today-habit-q'))?.focus({preventScroll:true});
  }
}
// Match a habit with one current goal at a time: separate goals must not
// combine into a misleading match. Keep the existing habit order and counts.
function searchHabits(rows,query,goals){
  var q=(query||'').trim(),links=new Map(),via=new Map();
  if(q)(goals||minimumGoals()).forEach(function(g){
    if(!g.title||!Array.isArray(g.link_habit_ids))return;
    g.link_habit_ids.forEach(function(id){
      if(!links.has(id))links.set(id,[]);
      links.get(id).push(g);
    });
  });
  var found=q?rows.filter(function(h){
    if(DAYPLAN.match({title:h.name},q))return true;
    if(h.owner!==ME||h.finished)return false;
    var matched=links.get(h.id)?.filter(function(g){return DAYPLAN.match({title:h.name,details:g.title},q);});
    if(!matched?.length)return false;
    via.set(h.id,matched);return true;
  }):rows;
  return {rows:found,via:via,hint:function(visible,field){
    if(!via.size)return '';
    var related=new Map();
    visible.forEach(function(h){
      via.get(h.id)?.forEach(function(g){if(!related.has(g.id))related.set(g.id,{goal:g,habit:h});});
    });
    if(!related.size)return '';
    var day=field==='cal-day-q'?UI.calDay:T(),minutes=new Map();
    if(day<=T())GROWTH.data().sessions.forEach(function(s){
      if(s.owner===ME&&s.day===day&&related.has(s.goal_id)&&Number(s.minutes)>0)
        minutes.set(s.goal_id,(minutes.get(s.goal_id)||0)+Number(s.minutes));
    });
    var buttons=Array.from(related.values(),function(row){
      var g=row.goal,label=(related.size===1?'Совпадение по цели: ':'')+g.title+habitMetricLabel(g);
      if(minutes.has(g.id))label+=' · В журнале '+(day===T()?'сегодня':deadlineDate(day))+': '+minutes.get(g.id)+' мин';
      if(related.size>1)label+=' · '+row.habit.name;
      return '<button type="button" class="day-goal" data-a="sourceGoal" data-kind="habitSearch" data-id="'+field+'" data-ref="'+esc(row.habit.id)+'" data-v="'+esc(g.id)+'">'+esc(label)+'</button>';
    });
    return '<div class="goal-origins" data-habit-goal-match>'+(buttons.length===1?buttons[0]:
      '<details><summary>Совпадения по целям · '+buttons.length+'</summary>'+buttons.join('')+'</details>')+'</div>';
  }};
}
function lightHabitRow(h,goals,steps,prior){
  var linked=goals.filter(function(g){return steps.has(g.id);});
  return '<div class="task habrow habit-now" data-habit-row="'+esc(h.id)+'">'+
    '<button type="button" class="tb" data-a="habOpen" data-id="'+esc(h.id)+'"><span class="tt">'+esc(h.name)+'</span>'+
    (prior?'<span class="meta">'+esc(priorHabitLabel(h,linked,prior))+'</span>':'')+'</button>'+
    pendingMinimum(h,linked,false,steps,true)+'</div>';
}
function todayHabitResults(){
  var state=todayHabitState(),q=state.query.trim(),hs=listedHabits(),day=T();
  var goals=minimumGoals(),search=searchHabits(hs,q,goals);
  var allPending=hs.filter(function(h){return pendingHabit(h,day);});
  hs=search.rows;
  var pending=q?hs.filter(function(h){return pendingHabit(h,day);}):allPending;
  var light=new Map(),lightMode=state.mode==='light',ready=window.WELL?.plansReady?.();
  var decisions=habitDecisions(allPending,goals,ready?new Set(WELL.plans().map(function(p){return p.habit_id;})):null,ready?light:null);
  if(q){
    var titles=new Map(goals.map(function(g){return [g.id,g.title];}));
    var ids=new Set(pending.map(function(h){return h.id;}));
    decisions.forEach(function(label,id){if(!ids.has(id))decisions.delete(id);});
    allPending.forEach(function(h){
      var steps=light.get(h.id);if(!steps)return;
      steps.forEach(function(step,id){
        if(!DAYPLAN.match({title:h.name,details:[titles.get(id),step.cue,step.minimum].join(' ')},q))steps.delete(id);
      });
      if(!steps.size)light.delete(h.id);
    });
  }
  var known=pending.every(function(h){return habitMarkKnown(h,day);});
  var left=pending.filter(function(h){return !decisions.has(h.id);});
  var partial=left.filter(function(h){return habitMarkKnown(h,day)&&observedHabitCount(h,day)>0;});
  var clock=state.clock=nowHM(),timed=state.mode==='timed',byTime=habitClockRows(left,day,clock);
  var first=byTime.values().next().value;
  state.nextTime=first?(first.time===clock?minuteClock(clockMinutes(clock)+1):first.time):null;
  function chip(mode,title,on){
    var pressed=on==null?'':' aria-pressed="'+on+'"';
    return '<button type="button" class="fchip'+(on?' on':'')+'" data-a="todayHabitMode" data-day="'+day+'" data-v="'+mode+'"'+pressed+'>'+title+'</button>';
  }
  var prior=habitReturnDays(lightMode?allPending.filter(function(h){return light.has(h.id);}):left);
  var lightChip=light.size||lightMode?chip('light','Если мало сил · '+light.size,state.mode?lightMode:null):'';
  var head=chip(state.mode?'rings':left.length?'left':'decided',state.mode?'К ленте':!known?'Списком · проверить отметки':left.length?'Списком · осталось '+left.length:'Решения на сегодня · '+decisions.size);
  if(!state.mode){
    var progress=(prior.size?chip('return','Продолжить · '+prior.size):'')+
      (partial.length?chip('partial','Начаты · '+partial.length):'');
    if(!q&&hs.length<=3)return habitRings(hs,true,decisions)+progress+lightChip;
    if(!hs.length&&light.size)return '<p class="hint" role="status">Найдено в запасных шагах.</p>'+lightChip;
    if(!hs.length)return '<p class="hint" role="status">Ничего не найдено. Измени запрос или добавь привычку.</p>';
    return (q?'<p class="hint" role="status">'+(hs.length===1?esc(hs[0].name):'Найдено: '+hs.length)+'</p>':'')+
      search.hint(hs,'today-habit-q')+habitRings(hs,false,decisions)+(pending.length?head:'')+(first?chip('timed','По времени · '+first.time):'')+
      progress+lightChip;
  }
  var decided=state.mode==='decided',started=state.mode==='partial',returning=state.mode==='return';
  var receipt=returning?returnReceipt(true):'';
  if(started&&state.startedId){
    var at=partial.findIndex(function(h){return h.id===state.startedId;});
    if(at>=5)partial.unshift(partial.splice(at,1)[0]);
  }
  var rows=lightMode?allPending.filter(function(h){return light.has(h.id);}):timed?Array.from(byTime.values(),function(s){return s.habit;}):decided?pending.filter(function(h){return decisions.has(h.id);}):started?partial:returning?left.filter(function(h){return prior.has(h.id);}):left;
  var limit=state.limit||5,shown=rows.slice(0,limit);
  var html='<div class="growth-actions">'+head+chip('left',known?'Осталось · '+left.length:'Проверить отметки',state.mode==='left')+
    (byTime.size||timed?chip('timed','По времени · '+byTime.size,timed):'')+
    (prior.size||returning?chip('return','Продолжить · '+prior.size,returning):'')+
    lightChip+(partial.length||started?chip('partial','Начаты · '+partial.length,started):'')+
    (decisions.size||decided?chip('decided','Недельная проверка · '+decisions.size,decided):'')+'</div>';
  if(lightMode&&!ready)return html+'<p class="hint" role="status">Расписания ещё не загружены. Запасные шаги появятся после проверки.</p>';
  if(lightMode&&rows.length)html+='<p class="hint">Можно выбрать один шаг или отдых. Ничего наверстывать не нужно.'+(q||hs.length>3?' Ищи по цели, подсказке или шагу.':'')+'</p>';
  if(timed&&!window.WELL?.plansReady?.())return html+'<p class="hint" role="status">Расписания ещё не загружены. Привычки можно проверить в списке.</p>';
  if(timed&&rows.length||(returning||started)&&shown.some(h=>byTime.has(h.id)))html+='<p class="hint">Ближайшее время на сегодня по расписанию, не подтверждение доставки.</p>';
  if(returning&&rows.length)html+='<p class="hint">Без отметки в счётчике за прошлый день по расписанию. Можно начать с малого, ничего не наверстывая.</p>';
  if(!known&&!decided&&!started)html+='<p class="hint" role="status">Часть отметок не загружена. Неизвестные значения не считаются пропусками.</p>';
  if(!rows.length&&(receipt||lightMode&&(!known||!window.GROWTH?.data()?.ok)))return html+(receipt||(!known?'':'<p class="hint" role="status">Не удалось проверить связи с целями.</p>'));
  if(!rows.length)return html+'<p class="hint" role="status">'+(q?'В этом списке нет совпадений.':lightMode?'На сегодня нет других запасных шагов.':timed?'Подходящих напоминаний на сегодня не найдено. Проверь список оставшихся привычек.':decided?'Нет отдельных решений на сегодня.':started?'Нет незаконченных повторов.':'В этом списке ничего не осталось.')+'</p>';
  return html+search.hint(shown,'today-habit-q')+(rows.length>5?'<p class="hint" role="status">Показано '+shown.length+' из '+rows.length+'</p>':'')+
    returnRows(shown.map(function(h){return lightMode?lightHabitRow(h,goals,light.get(h.id),prior.get(h.id)):pendingHabitRow(h,day,goals,returning&&prior.get(h.id),decided,(timed||started||returning)&&byTime.get(h.id));}),receipt)+
    (rows.length>limit?chip('more','Ещё '+Math.min(rows.length-limit,5)):'')+
    (limit>5&&rows.length>5?chip('collapse','Свернуть список'):'');
}
function todayHabitList(el){
  return UI.view==='tasks'&&UI.tasksMode==='today'&&!UI.sheet&&el?.isConnected&&el.closest('#today-habit-results')&&todayHabitState().mode;
}
function pairedHabitAction(button){
  var box=document.getElementById('today-habit-results');
  if(!box||!button)return null;
  return Array.from(box.querySelectorAll('[data-a="pendingMinimum"]')).find(function(b){
    return b.dataset.id===button.dataset.id&&b.dataset.goal===button.dataset.goal&&b.dataset.v===button.dataset.v;
  });
}
function syncHabitShortcuts(){
  var box=document.getElementById('today-habit-results');
  if(!box)return;
  document.querySelectorAll('.day-plan [data-a="dayMinimum"],[data-day-resume] [data-a="resumeMinimum"]').forEach(function(button){
    var card=button.closest('[data-day-resume],.habit-minimum'),target=pairedHabitAction(button);
    if(!card)return;
    card.hidden=!!target;
    var fold=card.closest('.resume-one');
    if(fold)fold.hidden=!!target;
    var jump=card.nextElementSibling;
    if(jump?.dataset.a!=='habitStepJump')jump=null;
    if(!target||!card.closest('.day-plan')){jump?.remove();return;}
    if(!jump){
      jump=document.createElement('button');jump.type='button';jump.className='day-goal';jump.dataset.a='habitStepJump';
      card.after(jump);
    }
    jump.textContent='К запасному шагу · '+findHabit(button.dataset.id).name;
  });
}
// The list depth belongs to its filter. Keep only the current search and
// the unfiltered depth in memory; no habit names or searches on disk.
function switchHabitList(state,mode){
  var pages=state.pages||(state.pages=new Map());
  if(state.mode)pages.set(state.mode,{limit:state.limit||5,before:state.beforeQuery||5,query:state.query.trim()});
  var page=pages.get(mode),q=state.query.trim();
  state.mode=mode;
  state.beforeQuery=page?(page.query?page.before:page.limit):5;
  state.limit=q?(page?.query===q?page.limit:5):state.beforeQuery;
}
function habitListOrigin(el,id){
  if(!todayHabitList(el)||el.closest('[data-habit-row]')?.dataset.habitRow!==id)return null;
  var state=todayHabitState(),items=Array.from(document.querySelectorAll('#today-habit-results [data-habit-row]'));
  var index=items.indexOf(el.closest('[data-habit-row]'));
  return {id:id,day:state.day,mode:state.mode,query:state.query,index:index,
    next:items[index+1]?.dataset.habitRow,prev:items[index-1]?.dataset.habitRow};
}
function focusHabitList(place){
  if(!place||UI.sheet||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||place.day!==T())return;
  var state=todayHabitState(),box=document.getElementById('today-habit-results');
  if(!box||state.mode!==place.mode||state.query!==place.query)return;
  var rows=Array.from(box.querySelectorAll('[data-habit-row] .tb[data-a="habOpen"]'));
  function find(id){return id&&rows.find(function(b){return b.dataset.id===id;});}
  var target=find(place.id)||find(place.next)||rows[place.index]||find(place.prev)||rows[rows.length-1]||
    box.querySelector('[data-a="todayHabitMode"][aria-pressed="true"]')||document.getElementById('today-habit-q');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function rememberHabitStrip(state){
  // Never persist a search, a habit identifier, or a previous count.
  try{
    var key='zadachi-habit-strip:'+ME;
    if(!state.mode||state.query.trim())sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify({day:state.day,mode:state.mode,limit:Math.min(100,state.limit||5)}));
  }catch(e){}
}
function changeTodayHabits(v,id,el){
  if(UI.sheet||!el?.isConnected||!el.closest('#today-habit-results')||el.dataset.day!==T()||staleDayAction())return;
  var state=todayHabitState(),root=document.getElementById('today-habit-results'),start=state.limit||5;
  if(!state.mode&&!state.query.trim())state.left=root.querySelector('.habits')?.scrollLeft||0;
  if(v==='more')state.limit=start+5;
  else if(v==='collapse')state.limit=5;
  else switchHabitList(state,v==='rings'?'':v);
  rememberHabitStrip(state);
  root.innerHTML=todayHabitResults();syncHabitShortcuts();
  if(!state.mode&&!state.query.trim()&&root.querySelector('.habits'))root.querySelector('.habits').scrollLeft=state.left;
  var focus=v==='more'?root.querySelectorAll('[data-habit-row] .tb')[start]:root.querySelector('[data-a="todayHabitMode"]'+(state.mode?'[aria-pressed="true"]':''));
  (focus||document.getElementById('today-habit-q'))?.focus();
}
function ringReceipt(rows){
  var state=todayHabitState(),place=state.lastMark;
  if(!place||place.query!==state.query||state.mode||place.day!==T())return '';
  var h=rows.find(function(row){return row.id===place.id;});
  if(!h||h.owner!==ME)return '';
  var today=habitToday(h,place.day);
  if(today.status||!today.known||!today.count||today.count!==place.count)return '';
  var goals=returnHabitGoals(h,place.day,'habitRing');
  var fold=document.querySelector('[data-ring-goals]');
  if(fold?.dataset.id===h.id&&fold.dataset.day===place.day)place.open=fold.open;
  var text='<b>'+esc(h.name)+'</b> · '+esc(today.linked)+'. '+returnHabitFacts(h,place.day);
  return '<div class="habit-receipt" data-ring-mark><p class="gh" role="status">'+text+'</p>'+receiptSignal(h,place.day)+
    (goals?'<details data-ring-goals data-id="'+esc(h.id)+'" data-day="'+place.day+'"'+(place.open?' open':'')+'><summary>Прогресс по целям</summary>'+goals+'</details>':'')+'</div>';
}
function showRingMark(place){
  var state=todayHabitState();
  if(UI.view!=='tasks'||UI.tasksMode!=='today'||UI.sheet||state.mode||state.query!==place.query||place.day!==T())return;
  var box=document.getElementById('ring-result'),h=findHabit(place.id);
  if(!box||!h)return;
  state.lastMark=place;
  box.innerHTML=ringReceipt([h]);
}
function habitMetricLabel(g){
  if(g.current_value==null||!(g.target_value>0))return '';
  return ' · '+(g.metric==='practice_minutes'?'Практика: ':'Результат: ')+g.current_value+' из '+g.target_value+' '+(g.metric==='practice_minutes'?'мин':g.unit||'');
}
function habitRings(rows,add,decisions){
  var t=T(),hs=scheduledFirst(rows,t);decisions=decisions||habitDecisions(rows);
  var out='<div class="habits" aria-label="Привычки">';
  hs.forEach(function(h){
    var state=habitToday(h,t),c=state.count,g=tgt(h),today=!state.status,done=today&&c>=g;
    var choice=decisions.get(h.id),lab=choice||state.label;
    if(choice)today=false;
    var ring='';if(!done&&today&&state.known){var r=25,C=2*Math.PI*r,fr=c/g;ring='<svg class="bg" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="2.5"/>'+(fr>0?'<circle cx="28" cy="28" r="'+r+'" fill="none" stroke="'+esc(h.color)+'" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="'+(C*fr).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 28 28)"/>':'')+'</svg>';}
    out+='<div class="hab"><button class="ring'+(done?' done':'')+(h.paused||!today?' off':'')+'" style="--hc:'+esc(h.color)+';--on-hc:'+onColor(h.color)+'" data-a="'+(choice?'habOpen':'habTap')+'" data-lp="habit" data-id="'+esc(h.id)+'" data-count="'+c+'" data-target="'+g+'" data-day="'+t+'" aria-label="'+esc(h.name)+', '+lab+(choice?' · недельная проверка, открыть':'')+'">'+ring+I(h.icon)+'</button><button class="nm" data-a="habOpen" data-id="'+h.id+'" aria-label="'+esc('Открыть привычку «'+h.name+'»')+'" title="'+esc(h.name)+'"><span class="hab-name">'+esc(h.name)+'</span><b>'+lab+'</b></button></div>';
  });
  if(add)out+='<div class="hab add"><button class="ring" data-a="habNew" aria-label="Новая привычка">'+I('plus')+'</button><div class="nm">Новая</div></div>';
  return out+'</div><div id="ring-result">'+ringReceipt(hs)+'</div>';
}
// Use the very same predicate as the list: a date or title match alone is not a step hit.
function stepHit(t,matches){
  if(!matches||!t.subs?.length)return '';
  var probe={...t,subs:[]};
  if(matches(probe)||!matches(t))return '';
  var step=t.subs.find(function(s){probe.subs=[s];return matches(probe);});
  var several=!step;
  if(several){
    // Words can be spread across several steps. Show the one completing the match.
    var lo=0,hi=t.subs.length-1;
    while(lo<hi){
      var mid=(lo+hi)>>1;probe.subs=t.subs.slice(0,mid+1);
      if(matches(probe))hi=mid;else lo=mid+1;
    }
    step=t.subs[lo];
  }
  var valid=typeof step.id==='string'&&currentSubstep(t,step.id)===step;
  return '<span class="step-hit"'+(valid?' data-hit="'+esc(step.id)+'" data-rev="'+esc(t.action_revision||'')+'"':'')+'>'+
    (several?'Несколько шагов · ':'')+(step.done?'Выполнено: ':'Шаг: ')+esc(step.t)+'</span>';
}
function searchFor(query,dates){return query?.trim()?taskSearch(query,dates):null;}
function calendarStepSearch(state,plan){
  var q=state.query.trim();
  if(!q)return null;
  return function(x){
    var row=plan&&x.due_time?{...x,details:(x.details||'')+' '+x.due_time.slice(0,5)}:x;
    return x.deadline_date?deadlineMatches(row,q,state.dates):DAYPLAN.match(row,q);
  };
}
function taskPositionKey(t,g){
  return [g,t.done?1:0,t.prio,t.due_date,t.due_time,t.deadline_date].join('|');
}
function taskRow(t,g,matches,inboxLinks,showAction,timing){
  var today=T(),over=t.deadline_date&&!t.done&&t.deadline_date<today;
  var oldPlan=t.due_date&&t.due_date<today;
  var m=[];
  if(t.due_date&&(oldPlan||g!=='today'&&g!=='tomorrow'))m.push('<span>План: '+fmtShort(t.due_date)+(t.due_time?' · '+esc(t.due_time):'')+'</span>');
  else if(t.due_time)m.push('<span class="tm">'+esc(t.due_time)+'</span>');
  if(timing){
    var end=DAYPLAN.minutes(t.estimate_min,1)&&plannedEnd(t);
    m.push('<span>'+(end?'По оценке до '+(end>=1440?'завтра, ':'')+minuteClock(end%1440):'Без оценки времени')+'</span>');
    if(timing.overlap)m.push('<span class="over">Пересечение по плану</span>');
    else if(end&&timing.next&&end<=timing.next)m.push('<span>'+(end===timing.next?'Без перерыва':'До следующего старта: '+(timing.next-end)+' мин')+'</span>');
  }
  if(!t.done&&!over&&t.deadline_date&&t.due_date>t.deadline_date)m.push('<span class="over">План позже срока</span>');
  if(t.deadline_date)m.push('<span class="'+(over?'over':'')+'">'+(over?'Срок прошёл: ':'Срок: ')+deadlineDate(t.deadline_date)+'</span>');
  var action=showAction===true?DAYPLAN.firstIncomplete(t):showAction?.step,actionMin=action&&DAYPLAN.stepMinutes?.(action);
  if(actionMin)m.push('<span>Шаг: '+esc(action.t)+' · '+actionMin+' мин</span>');
  if(t.estimate_min)m.push('<span>'+(actionMin?'Вся задача: ':'')+t.estimate_min+' мин</span>');
  if(DAYPLAN.priority(t))m.push('<span>'+['','Важно','Очень важно','Срочно'][DAYPLAN.priority(t)]+'</span>');
  if(inboxLinks?.length)m.push('<span>Цель: '+esc(inboxLinks[0])+(inboxLinks.length>1?' · ещё '+(inboxLinks.length-1):'')+'</span>');
  var l=listOf(t);if(l&&UI.filter==='all')m.push('<span><i class="dot" style="--c:'+esc(l.color)+'"></i>'+esc(l.name)+'</span>');
  if(t.subs&&t.subs.length)m.push('<span>'+I('list')+t.subs.filter(function(s){return s.done;}).length+'/'+t.subs.length+'</span>');
  if(t.recur!=='none')m.push('<span>'+I('repeat')+esc(recurText(t))+'</span>');
  if(taskQuietTimes(t).length)m.push('<span>Тихие часы</span>');
  else if(((t.remind_every&&t.due_time)||(t.remind_at&&t.remind_at.length))&&!t.done)m.push('<span aria-label="Напоминания">'+I('bell')+'</span>');
  if(t.owner!==ME)m.push('<span>'+I('users')+'от '+esc(pname(t.owner))+'</span>');
  if(t.assignee&&t.assignee!==ME)m.push('<span>'+I('send')+esc(pname(t.assignee))+' · '+(t.status==='pending'?'ждёт':t.status==='declined'?'отклонено':t.done?'сделано':'принято')+'</span>');
  if(t.done&&t.done_by&&t.done_by!==ME)m.push('<span>сделал(а) '+esc(pname(t.done_by))+'</span>');
  var pr=t.prio?'<span class="prio p'+t.prio+'" aria-label="Приоритет '+t.prio+'"></span>':'';
  var needsEstimate=(timing||g==='steps'||g==='outside')&&canEstimate(t)&&!hiddenTask(t)&&t.estimate_min==null&&!DAYPLAN.firstIncomplete(t);
  if(timing?.overlap&&!needsEstimate&&canAdjustOverlap(t)){
    pr+='<button type="button" class="link" data-a="moveOpen" data-v="timedConflict" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+
      '" aria-label="Перенести: '+esc(t.title)+'">Перенести</button>';
  }else if(needsEstimate){
    pr+='<button type="button" class="link" data-a="estimateOpen" data-v="'+(timing?'timedTask':'listTask')+'" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+
      '" data-day="'+esc(t.due_date||T())+'" aria-label="Оценить задачу: '+esc(t.title)+'">Оценить</button>';
  }
  var positionKey=taskPositionKey(t,g);
  return '<div class="task'+(UI.sel===t.id?' sel':'')+'" data-plan-group="'+esc(positionKey)+'" data-swipe="'+t.id+'"><button class="chk'+(t.done?' on':'')+(over?' over':'')+'" data-a="chk" data-id="'+t.id+'" aria-label="'+(t.done?'Вернуть в работу: ':'Выполнено: ')+esc(t.title)+'"><span>'+(t.done?I('check'):'')+'</span></button><button class="tb" data-a="open" data-lp="move" data-id="'+t.id+'"><span class="tt'+(t.done?' done':'')+'">'+esc(t.title)+'</span>'+stepHit(t,matches)+(m.length&&!t.done?'<span class="meta">'+m.join('')+'</span>':'')+'</button>'+pr+'</div>';
}
function sec(title,n,warn){return '<div class="sec'+(warn?' warn':'')+'"><h2>'+title+'</h2>'+(n?'<span class="n">'+n+'</span>':'')+'</div>';}
function filterChips(){
  var out='<div class="chipsrow task-filters" role="group" aria-label="Списки задач"><button class="fchip'+(UI.filter==='all'?' on':'')+'" data-a="filter" aria-pressed="'+(UI.filter==='all')+'" data-v="all">Все</button>';
  D.lists.forEach(function(l){out+='<button class="fchip'+(UI.filter===l.id?' on':'')+'" data-a="filter" aria-pressed="'+(UI.filter===l.id)+'" data-v="'+l.id+'"><i class="dot" style="--c:'+esc(l.color)+'"></i>'+esc(l.name)+(l.hidden?' '+I('eyeoff'):'')+(isShared(l)?' '+I('users'):'')+'</button>';});
  return out+'<button class="fchip" data-a="lists">'+I('plus')+'Списки</button></div>';
}
function dashTiles(groups,todays,openN){
  var t=T(),hs=D.habits.filter(function(h){return !h.finished&&!h.paused&&h.started_on<=t&&sched(h,t);}),hd=hs.filter(function(h){return hDone(h,t);}).length;
  var pc=function(a,b){return b?Math.round(a*100/b):0;};
  var tile=function(ic,lab,big,sub,pct,warn){return '<div class="tile'+(warn?' warn':'')+'"><div class="tl">'+I(ic)+'<span>'+lab+'</span></div><div class="tv">'+big+'</div><div class="ts">'+sub+'</div>'+(pct!=null?'<div class="bar"><i style="width:'+Math.min(100,pct)+'%"></i></div>':'')+'</div>';};
  var h='<div class="tiles">';
  h+=tile('sun','Сегодня',(todays.length-openN)+'<small> из '+todays.length+'</small>',openN?'осталось '+openN+' '+plural(openN,'задача','задачи','задач'):(todays.length?'всё сделано':'задач нет'),pc(todays.length-openN,todays.length));
  var ov=(groups.overdue||[]).length+todays.filter(function(x){return !x.done&&x.due_date&&x.due_date<t;}).length;
  h+=tile('flag','Просрочено',String(ov),ov?'требуют внимания':'всё в срок',null,ov>0);
  h+=tile('drop','Привычки',hd+'<small> из '+hs.length+'</small>',hs.length?(hd===hs.length?'все отмечены':'осталось '+(hs.length-hd)):'не настроены',pc(hd,hs.length));
  var wk=(groups.tomorrow||[]).length+(groups.week||[]).length;
  var goal=+SET.kcalGoal||0,kc=0;
  if(window.HEALTH&&HEALTH.u&&HEALTH.u.meals){try{HEALTH.u.meals().forEach(function(m){if(m.day===t&&HEALTH.u.isDone(m))kc+=+m.kcal||0;});}catch(e){}}
  if(goal)h+=tile('leaf','Питание сегодня',Math.round(kc)+'<small> / '+goal+' ккал</small>',kc>goal?'выше цели':'до цели '+Math.max(0,Math.round(goal-kc))+' ккал',pc(kc,goal),kc>goal*1.05);
  else h+=tile('cal','Ближайшие дни',String(wk),'задач на завтра и неделю',null);
  return h+'</div>';
}
function taskModeNav(){
  return '<nav class="tasks-mode" aria-label="Вид задач">'+[['today','Сегодня'],['all','Все задачи']].map(function(x){
    return '<button class="btn2" data-a="taskMode" data-v="'+x[0]+'" aria-current="'+(UI.tasksMode===x[0]&&UI.filter==='all'?'page':'false')+'">'+x[1]+'</button>';
  }).join('')+'<button class="btn2" data-a="go" data-v="inbox">Входящие'+(personalInbox().length?' · '+personalInbox().length:'')+'</button></nav>';
}
function quickForm(){
  return '<form class="quick" id="quick" autocomplete="off"><button class="iconbtn quick-submit" type="submit" aria-label="Добавить задачу"'+(Capture.working?' disabled':'')+'>'+I('plus')+'</button><textarea rows="1" data-grow enterkeyhint="'+(UI.quick.includes('\n')?'enter':'done')+'" id="qin" placeholder="Новая задача" aria-label="Быстро добавить задачу" aria-describedby="quick-hint quick-preview">'+esc(UI.quick)+'</textarea>'+micBtn('q')+'<button class="iconbtn" type="button" data-a="add" aria-label="Подробнее"'+(Capture.working?' disabled':'')+'>'+I('edit')+'</button></form><p id="quick-hint" class="quick-hint muted">Например: «завтра записать демо, срок в пятницу». Можно вставить список — по делу на строку.</p><div id="quick-preview" class="quick-preview" aria-live="polite">'+quickPreview(UI.quick)+'</div>'+captureShelf()+'<span id="recent-list-link">'+recentInboxButton()+'</span>';
}
function emptyPlanBudget(){return {partDrafts:new Map(),saved:null,calendar:{},calendarError:false,busy:false,error:false,readVersion:0};}
var PlanBudget=emptyPlanBudget();
function dayLimits(day){
  day=day||T();
  var saved=Object.prototype.hasOwnProperty.call(PlanBudget.calendar,day)?PlanBudget.calendar[day]:PlanBudget.saved;
  return saved&&saved.day===day&&DAYPLAN.minutes(saved.available,0)!==null&&DAYPLAN.minutes(saved.rest,0)!==null&&+saved.rest<=+saved.available?saved:null;
}
async function loadDayLimits(owner,epoch){
  var state=PlanBudget,seq=++state.readVersion;
  try{
    var saved=await TASKCAPTURE.getPlan(owner),calendar;
    try{calendar=await TASKCAPTURE.getCalendarPlans(owner);}catch(ignore){calendar=null;}
    if(!currentSession(owner,epoch)||state.readVersion!==seq)return false;
    var changed=state.error||state.calendarError!==(calendar===null)||JSON.stringify(state.saved)!==JSON.stringify(saved)||
      calendar&&JSON.stringify(state.calendar)!==JSON.stringify(calendar);
    state.saved=saved;state.error=false;state.calendarError=!calendar;
    if(calendar)state.calendar=calendar;
    return changed;
  }catch(e){
    if(!currentSession(owner,epoch)||state.readVersion!==seq)return false;
    var changed=!state.error;state.error=true;return changed;
  }
}
// Refresh only the calculation in open editors. Replacing the whole sheet
// can close a native date picker or lose an unfinished numeric input.
function refreshPlanBlock(root,update){
  var active=document.activeElement,inside=root.contains(active)&&active.matches('button[data-a]');
  update();
  if(inside){
    var next=Array.from(root.querySelectorAll('button[data-a]')).find(function(b){
      return ['a','id','v','choice','day','more'].every(k=>active.dataset[k]===b.dataset[k]);
    });
    next?.focus({preventScroll:true});
  }
}
function refreshPlanViews(){
  var s=UI.sheet,root=document.getElementById('sheet');
  if(UI.view==='calendar'||UI.view==='habits'&&document.querySelector('[data-habit-tasks]')||UI.view==='tasks'&&UI.tasksMode==='today'&&UI.filter==='all'||
     UI.view==='assistant'&&document.querySelector('[data-a="asMove"]')||
     UI.view==='growth'&&window.GROWTH?.tab?.()==='review'){
    render({keepSheet:true});
  }else{
    var quick=document.getElementById('qin');
    if(quick)updateQuickPreview(quick.value);
    var inbox=UI.view==='inbox'&&document.getElementById('inbox-results');
    if(inbox)refreshPlanBlock(inbox,function(){inbox.innerHTML=inboxResults(personalInbox());});
    if(UI.view==='growth')window.GROWTH?.refreshActionWindow?.(true);
    if(UI.view==='growth'&&window.GROWTH?.tab?.()==='checkin')GROWTH.refreshCheckinActions?.();
  }
  if(!s||s!==UI.sheet)return;
  if(s.type==='quick-list'&&!s.busy&&!s.edit&&!quickTimeChanged(s)){
    var changed=!quickLoadsCurrent(s)||Array.from(root.querySelectorAll('[data-a="quickRowChoice"]')).some(function(button){
      var opt=s.rows[button.dataset.v]?.options?.find(c=>c.key===button.dataset.choice);
      return opt&&button.textContent!==listChoiceLabel(opt,s);
    });
    if(changed)refreshPlanBlock(root,function(){
      rebuildQuickList(s);renderSheet();toast('Доступное время изменилось. План пересчитан.');
    });
  }else if(s.type==='task-edit'){
    var preview=root.querySelector('#task-impact');
    if(preview)preview.innerHTML=planPreview(s,s.due_date,false);
  }else if(s.type==='day-limits'){
    var notice=root.querySelector('#budget-notice'),hint=root.querySelector('#budget-preview');
    if(notice)notice.innerHTML=budgetNotice(s);
    if(hint)hint.innerHTML=budgetHint(s);
  }else if(s.type==='estimate'){
    refreshEstimateLoad(s,root);
    var summary=root.querySelector('#series-load');
    if(summary)summary.innerHTML=estimateSeriesInfo(s);
  }else if(s.type==='move'){
    var input=root.querySelector('input[data-in="move"]'),t=findTask(s.id);
    if(!input||!t||document.activeElement!==input){renderSheet();return;}
    var temp=document.createElement('template');temp.innerHTML=moveSheet(t);
    var selector='button[data-k="move"],button[data-a="moveBudgetDay"][data-preview]';
    var buttons=temp.content.querySelectorAll(selector);
    if(!buttons.length){renderSheet();return;}
    var group=input.closest('.chips');
    group.querySelectorAll(selector).forEach(function(button){button.remove();});
    var controls=root.querySelector('[data-move-options]'),fresh=temp.content.querySelector('[data-move-options]');
    if(controls&&fresh)controls.replaceWith(fresh);
    group.prepend(...buttons);
    var oldOffer=root.querySelector('[data-later-slot]'),newOffer=temp.content.querySelector('[data-later-slot]');
    if(oldOffer&&newOffer)oldOffer.replaceWith(newOffer);
  }
}
function refreshDayLimits(){
  if(!appReady())return;
  if(PlanBudget.busy){PlanBudget.refreshPending=true;return;}
  var owner=ME,epoch=sessionEpoch;
  loadDayLimits(owner,epoch).then(function(changed){
    if(!changed||!currentSession(owner,epoch))return;
    refreshPlanViews();
  });
}
window.addEventListener('focus',refreshDayLimits);
window.addEventListener('storage',function(e){if(ME&&(e.key===null||e.key==='zadachi-day-plan:'+ME||e.key==='zadachi-calendar-plans:'+ME))refreshDayLimits();});
async function updateDayLimits(s,limits,undoing){
  var owner=ME,epoch=sessionEpoch,state=PlanBudget;
  if(state.busy||!appReady())return;
  if(typeof TASKCAPTURE.updatePlan!=='function'||s.calendarBudget&&typeof TASKCAPTURE.updateCalendarPlan!=='function'){toast('Обнови страницу, чтобы сохранить время. Минуты в форме не изменились.');return;}
  state.busy=true;state.readVersion++;if(!undoing)renderSheet();
  try{
    var result=s.calendarBudget?await TASKCAPTURE.updateCalendarPlan(owner,s.targetDay,limits,s.priorPlan):
      await TASKCAPTURE.updatePlan(owner,limits,s.priorPlan);
    if(!currentSession(owner,epoch))return;
    if(s.calendarBudget){state.calendar=result.plan;state.calendarError=false;}
    else{state.saved=result.plan;state.error=false;}
    if(undoing){
      toast(result.applied?'Вернул прежние настройки времени.':'Время уже изменилось. Оставил новые настройки.');
    }else if(UI.sheet===s){
      if(result.applied){
        if(!returnMoveBudget(s,true))closeSheet();
        var before=s.priorPlan;
        if(JSON.stringify(before)!==JSON.stringify(limits)){
          var reverse={openedDay:s.openedDay,targetDay:s.targetDay,calendarBudget:s.calendarBudget,priorPlan:limits,weekBudget:s.weekBudget,checkinBudget:s.checkinBudget};
          toast(limits?'Время на день сохранено.':'Настройка времени снята.',function(){
            if(!currentSession(owner,epoch))return;
            if(reverse.openedDay!==T()){toast('Начался новый день. Настройки не изменены.');return;}
            return updateDayLimits(reverse,before,true);
          });
        }
      }
      else{s.priorPlan=s.calendarBudget?result.plan[s.targetDay]||null:result.plan;s.planConflict=true;}
    }
  }catch(e){if(currentSession(owner,epoch))toast(undoing?'Не удалось отменить изменение времени. Проверь настройки дня.':'Не удалось сохранить время. Введённые минуты остались в форме.');}
  finally{
    state.busy=false;
    if(currentSession(owner,epoch)){
      // returnMoveBudget already rebuilt the sheet and focused the chosen day.
      render({keepSheet:!!s.moveGuard&&UI.sheet===s.back&&s.back?.type==='move'});
      if(s.weekBudget&&!UI.sheet)focusWeekBudget(s);
      if(s.checkinBudget)focusCheckinBudget(s);
      if(state.refreshPending){state.refreshPending=false;refreshDayLimits();}
    }
  }
}
function focusCheckinBudget(s){
  if(UI.sheet||UI.view!=='growth'||s.openedDay!==T())return;
  var control=document.querySelector('#gr-checkin-actions [data-a="grCheckinBudget"]');
  control?.focus({preventScroll:true});control?.scrollIntoView?.({block:'nearest'});
}
function focusWeekBudget(s){
  if(UI.sheet||UI.view!=='growth'||!s.weekBudget||s.openedDay!==T())return;
  var card=document.getElementById('goal-card-'+s.weekBudget);
  var b=card?.querySelector('[data-a="grWeekBudget"][data-v="'+s.targetDay+'"]');
  b?.focus({preventScroll:true});b?.scrollIntoView?.({block:'nearest'});
}
function openDayLimits(day,back,weekBudget){
  var today=T(),calendar=day!==today||Object.prototype.hasOwnProperty.call(PlanBudget.calendar,day);
  var prior=calendar?PlanBudget.calendar[day]||null:PlanBudget.saved;
  var saved=dayLimits(day);
  UI.sheet={type:'day-limits',openedDay:today,targetDay:day,calendarBudget:calendar,priorPlan:prior,
    available:saved?.available,rest:saved?.rest};
  if(weekBudget)UI.sheet.weekBudget=weekBudget;
  if(back){
    UI.sheet.back=back;
    UI.sheet.moveGuard=clockGuard(findTask(back.id));
  }
  renderSheet(true);
}
function budgetDraft(s){
  var available=DAYPLAN.minutes(s.available,0);
  var rest=s.rest==null||s.rest===''?0:DAYPLAN.minutes(s.rest,0);
  if(available===null||rest===null||rest>available)return null;
  return {day:s.targetDay,available:available,rest:rest};
}
function previousBudget(s){
  if(PlanBudget.error||PlanBudget.calendarError||s.planConflict||s.openedDay!==T())return null;
  var blank=s.available==null||s.available==='',emptyRest=s.rest==null||s.rest==='';
  if(!emptyRest||!blank&&!budgetDraft(s))return null;
  for(var i=1;i<=7;i++){
    var prior=dayLimits(addDays(s.targetDay,-i));
    if(prior&&(blank||+prior.rest>0&&+prior.rest<=+s.available)){
      return {day:prior.day,available:blank?+prior.available:null,rest:+prior.rest};
    }
  }
  return null;
}
function budgetHint(s){
  if(s.openedDay!==T())return '<p class="gh">Начался новый день. Открой настройку времени снова.</p>';
  var sample=previousBudget(s),limits=budgetDraft(s),html='';
  if(sample){
    var label=sample.available===null?'Взять резерв':'Взять время';
    html='<button type="button" class="btn2" data-a="budgetSample" data-v="'+sample.day+'" data-values="'+
      esc(JSON.stringify(sample))+'"'+(PlanBudget.busy?' disabled':'')+'>'+label+' за '+esc(fmtDM(sample.day))+' · '+
      (sample.available===null?'':sample.available+' мин, отдых ')+sample.rest+' мин</button>';
  }
  if(!limits){
    if((s.available==null||s.available==='')&&(s.rest==null||s.rest===''))return html;
    return html+'<p class="gh" role="status">'+(s.available==null||s.available===''?'Укажи общее время, включая отдых.':
      DAYPLAN.minutes(s.available,0)!==null&&DAYPLAN.minutes(s.rest,0)!==null?'Резерв больше доступного времени.':'Укажи целые минуты от 0 до 1440.')+'</p>';
  }
  var tasks=myTasks().filter(function(t){return !hiddenTask(t);});
  var candidate=moveBudgetTask(s);
  if(candidate)tasks=tasks.filter(function(t){return t.id!==candidate.id;}).concat(candidate);
  var load=DAYPLAN.budgetPreview(tasks,s.targetDay,T(),limits);
  var p=load.plan,d=load.outside,extra=d.known+d.unknown>0;
  var lines=['<b>На задачи: '+p.capacity+' мин · отдых: '+p.rest+' мин</b>'];
  if(s.weekBudget){
    var ids=window.GROWTH?.weekBudgetIds(s.weekBudget,s.targetDay);
    if(ids){
      var split=[[],[]];
      tasks.forEach(function(t){if(!t.done&&!t.archived_at&&t.due_date===s.targetDay)split[ids.has(t.id)?0:1].push(t);});
      lines.push('<span data-week-split>'+split.map(function(group,i){
        var work=DAYPLAN.budgetPreview(group,s.targetDay,T(),null).plan;
        return (i?'Остальные дела':'Дела цели')+': '+(group.length?amount(work):'нет');
      }).join('. ')+'</span>');
    }else lines.push('<span>Не удалось проверить цель. Показан весь день.</span>');
  }
  if(load.earlier)lines.push('<span>'+earlierPlanNote(load.earlier)+'</span>');
  if(candidate)lines.unshift('<span>Если запланировать «'+esc(candidate.title)+'» на этот день:</span>');
  else if(s.moveGuard)lines.unshift('<span>Задача изменилась. Показан текущий план без переноса.</span>');
  function amount(work){
    return (work.known?'по оценкам '+work.known+' мин':'')+(work.unknown?(work.known?' · ':'')+'без оценки: '+work.unknown:'');
  }
  lines.push('<span>'+(p.known||p.unknown?'В плане: '+amount(p):'Открытых дел в плане нет.')+'</span>');
  if(extra)lines.push('<span>Сроки вне плана: '+amount(d)+'</span>');
  var projection=dayStepProjection(tasks,s.targetDay,load);
  var excess=p.known+d.known-p.capacity;
  if(projection)lines.push('<span>По общим оценкам задач:</span>');
  if(d.known&&p.known>p.capacity)lines.push('<span>На сам план не хватает '+(p.unknown?'минимум ':'')+(p.known-p.capacity)+' мин.</span>');
  if(excess>0)lines.push('<b>'+(d.known?'Если добавить дела со сроком, не хватит ':'Не хватает ')+(p.unknown||d.unknown?'минимум ':'')+excess+' мин</b>');
  else if(p.unknown||d.unknown)lines.push('<span>Для полного расчёта нужны оценки.</span>');
  else if(p.known||d.known)lines.push('<span>'+(extra?'С учётом сроков: ':'')+(excess===0?'всё время на задачи распределено.':'остаток по оценкам '+(-excess)+' мин')+'</span>');
  if(projection)lines.push('<span data-budget-steps>'+esc(projection.text)+'. '+
    (projection.missing===projection.rows.length?'Добавлено время шагов задач без общей оценки. ':
      projection.missing?'Учтены шаги без общей оценки и расхождения с ней. ':'Вместо меньшей оценки задачи взята сумма оставшихся шагов. ')+
    'Оценки задач не изменятся.</span>');
  if(candidate){
    var day=s.targetDay,clock=day===T()?nowHM():null;
    var conflict=DAYPLAN.moveImpact(candidate,tasks,day,limits).conflict;
    moveTimingAlerts(candidate,tasks,day,limits,clock,conflict,true).forEach(function(issue){
      lines.push('<b data-budget-timing>'+esc(issue)+'</b>');
    });
  }
  return html+'<div class="sum" role="status" tabindex="-1">'+lines.join('')+'</div>';
}
function budgetNotice(s){
  var saved=dayLimits(s.targetDay);
  var current=s.calendarBudget?PlanBudget.calendar[s.targetDay]||null:PlanBudget.saved;
  if(!s.planConflict&&sameValue(current,s.priorPlan))return '';
  return '<p class="gh"><b>Время изменилось в другой вкладке.</b> '+
    (saved?'Сейчас указано '+esc(saved.available)+' мин, резерв '+esc(saved.rest)+' мин.':'Сейчас время не указано.')+
    ' Твой ввод остался в форме.'+(sameValue(current,s.priorPlan)?' Сохрани его, только если хочешь заменить эти значения.':' Сохранение потребует подтверждения.')+'</p>';
}
function dayLimitsForm(s){
  var d=PlanBudget.busy?' disabled':'';
  var hint=s.targetDay===T()?'Укажи оставшееся время на сегодня, включая резерв на отдых.':'Сколько времени будет в этот день, включая отдых? Резерв вычтем из времени на задачи.';
  return (s.moveGuard?'<p class="gh">Сохранится только время дня. Задача и её оценка пока не изменятся.</p>':'')+
    '<p class="gh">'+hint+' Время не уменьшается автоматически. Настройка только на этом устройстве.</p>'
    +'<div id="budget-notice" role="status">'+budgetNotice(s)+'</div>'
    +'<label><span class="gl">Доступно минут</span><input class="fld" type="number" min="0" max="1440" step="1" id="plan-available" value="'+esc(s.available==null?'':s.available)+'" inputmode="numeric"'+d+'></label>'
    +'<label><span class="gl">Оставить в резерве, минут</span><input class="fld" type="number" min="0" max="1440" step="1" id="plan-rest" value="'+esc(s.rest==null?'':s.rest)+'" inputmode="numeric"'+d+'></label>'+
    '<div id="budget-preview">'+budgetHint(s)+'</div>';
}
function reliefEligible(t,focusIds){
  return canEstimate(t)&&!t.assignee&&!hiddenTask(t)&&t.status!=='pending'&&!focusIds.includes(t.id)&&
    !t.deadline_date&&!t.due_time&&!(t.remind_at||[]).length&&!DAYPLAN.priority(t)&&DAYPLAN.minutes(t.estimate_min,1)!==null;
}
function reliefUncertainty(t){
  return !DAYPLAN.minutes(t.estimate_min,1)||!!stepMismatch(t,t.estimate_min);
}
function flexiblePlanTask(p,excess,focusIds,future,outside){
  // Keep the focus, commitments, appointments and shared work out of the suggestion.
  var best=null,options=[];
  p.planned.forEach(function(t){
    if((!future&&t.id===p.next?.id)||!reliefEligible(t,focusIds))return;
    var n=DAYPLAN.minutes(t.estimate_min,1);
    // Prefer the smallest single change covering the gap; otherwise reduce it as much as possible.
    var item={task:t,minutes:n};options.push(item);
    if(!best||(best.minutes<excess?n>best.minutes:n>=excess&&n<best.minutes))best=item;
  });
  if(!best)return null;
  var pending=p.planned.concat(outside||[]).filter(reliefUncertainty);
  return {task:best.task,minutes:best.minutes,options:options,excess:excess,uncertain:pending.length,pending:pending};
}
function reliefOption(day,calendar,forecast){
  var today=T(),limits=dayLimits(day);
  if(day<today||!limits||PlanBudget.error||PlanBudget.calendarError)return null;
  var goal=window.CYCLE?.dayFocus?.(),focus=goal?.link_task_ids||[],slot=currentWindow(today,nowHM());
  if(calendar&&day>today&&forecast)return flexiblePlanTask(forecast,forecast.known-forecast.capacity,focus,true);
  var rows=myTasks().filter(function(t){return !hiddenTask(t);});
  var p=DAYPLAN.build(rows,day,limits,focus,day===today&&slot?.day===day?slot.minutes:null,goal?.stageIds,day===today?nowHM():null,day===today?todayNextId(today,nowHM()):null);
  var excess=p.known-p.capacity,outside=[];
  if(!calendar){
    // Estimate review also includes deadlines not covered by an earlier plan.
    // On a future day do not bring forward the backlog from unrelated dates.
    outside=day>today?DAYPLAN.budgetPreview(rows,day,today,limits).outsideRows:p.deadlines;
    outside.forEach(function(t){excess+=DAYPLAN.minutes(t.estimate_min,1)||0;});
  }
  return excess>0?flexiblePlanTask(p,excess,focus,day>today,outside):null;
}
function reliefFit(t,visible){
  if(PlanBudget.error||PlanBudget.calendarError||reliefUncertainty(t))return null;
  for(var i=1;i<=7;i++){
    var day=addDays(t.due_date,i),limits=dayLimits(day);
    if(!limits)continue;
    var fit=DAYPLAN.deadlineFit(t,visible,day,limits,null,null,T());
    if(fit)return fit;
  }
  return null;
}
function reliefTarget(t){
  return reliefFit(t,impactOthers(t))?.day||null;
}
function reliefChoices(rows,day){
  // Eligible tasks have no deadline or time and all start on the same day.
  // Only appointments and commitments in the next seven days affect the fit.
  var last=addDays(day,7),visible=impactOthers({}).filter(function(t){
    return t.due_date>day&&t.due_date<=last||t.deadline_date>day&&t.deadline_date<=last;
  }),cache=new Map();
  return rows.map(function(row){
    var t=row.task;
    if(reliefUncertainty(t))return {...row,fit:null};
    if(!cache.has(row.minutes))cache.set(row.minutes,reliefFit(t,visible));
    return {...row,fit:cache.get(row.minutes)};
  });
}
function earlierPlanNote(n){
  return 'Не учтены повторно дела со сроком в этот день: '+n+' · запланированы раньше';
}
function reliefFitLabel(fit){
  return fit?dayWord(fit.day)+' · останется '+(fit.capacity-fit.known)+' мин на дела · отдых '+fit.rest+' мин'+(fit.earlier?' · '+earlierPlanNote(fit.earlier):''):'';
}
function sameRelief(s,t,plan){
  if(!s?.relief)return true;
  var r=s.relief;
  if(!t||s.id!==t.id||r.day!==t.due_date||r.rev!==t.action_revision)return false;
  if(plan===undefined)plan=reliefOption(r.day,r.calendar);
  return !!plan&&plan.excess===r.excess&&plan.uncertain===r.uncertain&&(r.chosen||plan.task.id===t.id)&&
    plan.options.some(function(x){return x.task.id===t.id&&x.minutes===r.minutes;});
}
function reliefImpact(plan,t){
  var left=plan.excess-t.estimate_min,uncertain=plan.uncertain-(reliefUncertainty(t)?1:0);
  if(left>0)return 'Останется перегрузка минимум на '+left+' мин';
  if(uncertain)return 'После переноса нужно уточнить оценки: '+uncertain+'. Хватит ли времени, пока неизвестно';
  return 'По известным оценкам план уложится в лимит'+(left<0?' · запас '+(-left)+' мин':' · без запаса');
}
function reliefEstimateRows(plan,id){
  return plan.pending.filter(function(x){
    return x.id!==id&&canEstimate(x)&&x.status!=='pending'&&mineVisible(x)&&!hiddenTask(x);
  });
}
function reliefEstimateButtons(plan,s){
  var rows=reliefEstimateRows(plan,s.id),r=s.relief,limit=r.estimateLimit||5;
  if(rows.length<2)return rows.length?reliefEstimateButton(rows[0]):'';
  var left=rows.length-limit;
  return '<details class="day-estimates" id="relief-estimates"'+(r.estimatesOpen?' open':'')+'><summary>Уточнить оценки · '+rows.length+'</summary>'+
    rows.slice(0,limit).map(reliefEstimateButton).join('')+(left>0?'<button class="btn2" type="button" data-a="reliefEstimateMore">Ещё '+Math.min(left,5)+'</button>':'')+'</details>';
}
function reliefEstimateButton(row){
  return '<button type="button" class="link" data-a="reliefEstimate" data-id="'+esc(row.id)+'" data-rev="'+esc(row.action_revision||'')+'">'+
    (row.estimate_min==null?'Оценить':'Уточнить оценку')+': '+esc(row.title)+'</button>';
}
function resumeRelief(previous){
  var r=previous.relief,t=findTask(previous.id),plan=reliefOption(r.day,r.calendar);
  if(!plan||!t||t.action_revision!==r.rev||t.due_date!==r.day||
    !plan.options.some(function(x){return x.task.id===t.id&&x.minutes===r.minutes;}))return false;
  Object.assign(r,{chosen:true,excess:plan.excess,uncertain:plan.uncertain,target:null});
  UI.sheet=previous;renderSheet(true);return true;
}
function reliefRows(s,plan){
  var r=s.relief,rows=plan.options.filter(function(x){
    return x.task.id!==s.id&&(!r.query||DAYPLAN.match(x.task,r.query));
  });
  rows.sort(function(a,b){
    var aFits=a.minutes>=plan.excess,bFits=b.minutes>=plan.excess;
    return aFits!==bFits?(aFits?-1:1):aFits?a.minutes-b.minutes:b.minutes-a.minutes;
  });
  rows=reliefChoices(rows,r.day);
  var fits=rows.filter(function(x){return x.fit;});
  var filter=r.fitOnly||fits.length&&fits.length<rows.length?
    '<button type="button" class="fchip'+(r.fitOnly?' on':'')+'" data-a="reliefFitOnly" aria-pressed="'+!!r.fitOnly+'">'+
      (r.fitOnly?'✓ ':'')+'Есть день для переноса · '+fits.length+'</button>':'';
  if(r.fitOnly)rows=fits;
  if(!rows.length)return filter+'<p class="gh" role="status">'+(r.fitOnly?'Нет подтверждённых вариантов. Сними отбор, чтобы выбрать день вручную.':'Других задач по этому запросу нет.')+'</p>';
  var shown=rows.slice(0,r.fitOnly?r.fitLimit:r.limit);
  var match=r.query?function(t){return DAYPLAN.match(t,r.query);}:null;
  return filter+'<p class="gh" role="status">Показано '+shown.length+' из '+rows.length+'</p>'+shown.map(function(x){
    var hit=stepHit(x.task,match);
    if(!hit&&match&&x.task.details&&!match({...x.task,details:''}))hit='<span>'+esc(inboxExcerpt(x.task.details,r.query))+'</span>';
    return '<button type="button" class="btn2 relief-pick" data-a="reliefPick" data-fit="'+esc(reliefFitLabel(x.fit))+'" data-id="'+esc(x.task.id)+'" data-rev="'+esc(x.task.action_revision||'')+'" data-v="'+x.minutes+'">'+
      '<b>'+esc(x.task.title)+' · '+x.minutes+' мин</b>'+hit+'<span>'+reliefImpact(plan,x.task)+'</span>'+
      (x.fit?'<span>По оценкам: '+esc(reliefFitLabel(x.fit))+'</span>':'')+'</button>';
  }).join('')+(shown.length<rows.length?'<button class="btn2" data-a="reliefMore">Ещё '+Math.min(rows.length-shown.length,6)+'</button>':'');
}
function reliefPicker(s,t,plan){
  var r=s.relief;
  return '<button class="link" data-a="reliefToggle">К выбору дня для «'+esc(t.title)+'»</button>'+
    '<p class="gh">Не хватает минимум '+plan.excess+' мин. Здесь только личные задачи без срока, времени и приоритета. Проверяем следующие 7 дней. Выбор задачи не меняет план.</p>'+
    (plan.options.length>7||r.query?'<input type="search" class="fld" id="relief-q" aria-label="Найти задачу для переноса" placeholder="Найти задачу" value="'+esc(r.query)+'">':'')+
    '<div id="relief-results">'+reliefRows(s,plan)+'</div>';
}
function reliefContext(){
  var s=UI.sheet,r=s?.relief;
  if(s?.type!=='move'||!r||TASK_MUTATING.has(s.id)||staleDayAction())return null;
  var plan=reliefOption(r.day,r.calendar);
  if(!sameRelief(s,findTask(s.id),plan)){renderSheet();return null;}
  return plan;
}
function canAdjustOverlap(t){
  return canMoveClock(t)&&mineVisible(t)&&!hiddenTask(t)&&(!t.list_id||listOf(t))&&!t.assignee&&t.status!=='pending'&&t.status!=='archived';
}
function dayOverlap(pair,groups,calendarDay){
  if(!pair)return '';
  var simultaneous=pair.sameStart&&groups?.[0]?.filter(function(t){return t.due_time.slice(0,5)===pair.first.due_time.slice(0,5);}).length;
  var label=pair.sameStart?(simultaneous>2?'Одновременно в '+esc(pair.first.due_time.slice(0,5))+' · дел: '+simultaneous:'Два дела начинаются одновременно'):pair.minutes?'Пересечение: '+pair.minutes+' мин по оценкам':'Второе дело начинается до расчётного конца первого';
  function row(t){
    var id=esc(t.id),time=t.due_time.slice(0,5),length=DAYPLAN.minutes(t.estimate_min,1);
    var move=groups&&canAdjustOverlap(t);
    var source=calendarDay?' data-v="calendarConflict" data-day="'+calendarDay+'" data-rev="'+esc(t.action_revision||'')+'"':'';
    return '<div class="day-actions overlap-row"><button type="button" class="day-goal" data-a="open" data-id="'+id+'" title="'+esc(t.title)+'">'+
      '<span>'+esc(time)+(groups?(length?' · '+length+' мин':' · без оценки'):'')+'</span> <span class="overlap-title">'+esc(t.title)+'</span></button>'+
      (move?'<button type="button" class="btn2" data-a="moveOpen"'+source+' data-id="'+id+'" aria-label="Перенести: '+esc(t.title)+'">Перенести</button>':'')+'</div>';
  }
  var more='',count=groups?.reduce(function(n,g){return n+g.length;},0)||0;
  if(count>2){
    var state=dayFoldState(),key=calendarDay?'calendarOverlaps':'overlaps';
    if(calendarDay&&state.calendarOverlapDay!==calendarDay){
      state.calendarOverlapDay=calendarDay;state.calendarOverlaps=false;state.calendarOverlapLimit=6;
    }
    var limit=calendarDay?state.calendarOverlapLimit:state.overlapDay===T()?state.overlapLimit:6,left=limit;
    more='<details class="day-fold" data-day-fold="'+key+'"'+(state[key]?' open':'')+'><summary>Ещё в пересечениях · '+(count-2)+'</summary>'+
      groups.map(function(g,i){
        if(!left)return '';
        var rows=g.slice(i?0:2,(i?0:2)+left);
        left-=rows.length;
        return rows.length?'<p class="gh">'+(i?'Следующее пересечение с '+esc(g[0].due_time.slice(0,5)):'В том же промежутке')+'</p>'+rows.map(row).join(''):'';
      }).join('')+
      (count>limit+2?'<button class="btn2" data-a="overlapMore" data-v="'+limit+'">Ещё '+Math.min(6,count-limit-2)+' из '+(count-limit-2)+'</button>':'')+
      (limit>6?'<button class="link" data-a="overlapMore" data-v="0">Свернуть список</button>':'')+'</details>';
  }
  var current=!calendarDay&&dayFoldState().plannedList;
  var jump=!calendarDay&&count>8&&!current?.choice&&!current?.timedView?.past?'<button type="button" class="link" data-a="planConflicts" data-v="jump">Найти среди пересечений · '+count+'</button>':'';
  return '<div class="day-warning day-overlap"><b>'+label+'</b>'+row(pair.first)+row(pair.second)+jump+more+'</div>';
}
function todayLoadFacts(p,focusIds,countsOnly){
  // Use the existing planner contract: an older cached planner can render this screen.
  // Its deadline bucket excludes today's plan, so moving a task cannot count it twice.
  var dueKnown=0,dueUnknown=0;
  p.deadlines.forEach(function(t){var n=DAYPLAN.minutes(t.estimate_min,1);if(n===null)dueUnknown++;else dueKnown+=n;});
  var excess=p.capacity===null?0:Math.max(0,p.known+dueKnown-p.capacity);
  var option=!countsOnly&&p.capacity>0&&excess&&!PlanBudget.error&&!PlanBudget.calendarError?flexiblePlanTask(p,excess,focusIds,false,p.deadlines):null;
  return {dueKnown:dueKnown,dueUnknown:dueUnknown,excess:excess,option:option};
}
function reliefAttrs(option,day){
  return ' data-day="'+(day||T())+'" data-id="'+esc(option.task.id)+'" data-rev="'+esc(option.task.action_revision||'')+
    '" data-gap="'+option.excess+'" data-duration="'+option.minutes+'"';
}
function loadReviewState(){
  var folds=dayFoldState();
  if(folds.loadReview?.day!==T())folds.loadReview={day:T(),limit:3,dueLimit:3,open:false};
  return folds.loadReview;
}
function loadReviewPanel(p,facts,focusIds,state){
  var all=p.planned.concat(p.deadlines),today=state.day;
  var unknown=p.unknown+facts.dueUnknown,known=p.known+facts.dueKnown;
  var tasks=all.filter(function(t){return DAYPLAN.minutes(t.estimate_min,1)!==null;})
    .sort(function(a,b){return b.estimate_min-a.estimate_min;});
  var out='<div id="load-review"><p class="gh">По оценкам: '+known+' мин из '+p.capacity+' доступных. '+
    (unknown?'Без оценки: '+unknown+' — не входят в сумму. ':'')+'Резерв уже вычтен.</p>';
  var due=all.filter(function(t){return t.deadline_date&&t.deadline_date<=today;});
  var limit=state.due?state.dueLimit:state.limit;
  if(due.length||state.due){
    var sum=0,unrated=0;
    due.forEach(function(t){var n=DAYPLAN.minutes(t.estimate_min,1);if(n===null)unrated++;else sum+=n;});
    var delta=sum-p.capacity;
    out+='<button type="button" class="link" data-a="loadReview" data-v="due">'+(state.due?'К общему расчёту':'Только сроки на сегодня и раньше · '+due.length)+'</button>';
    if(state.due){
      tasks=due.sort(function(a,b){return a.deadline_date.localeCompare(b.deadline_date)||(b.estimate_min||0)-(a.estimate_min||0);});
      out+='<p class="gh" role="status">'+(due.length?'Только дела со сроком сегодня или раньше: '+sum+' мин по оценкам.'+
        (unrated?' Без оценки: '+unrated+'.':'')+(delta>0?' Даже без остальных дел не хватает минимум '+delta+' мин.':
          ' На остальные дела '+(unrated?'остаётся не более ':'по оценкам остаётся ')+(-delta)+' мин.'):'Больше нет дел с подошедшим сроком.')+'</p>';
    }
  }
  var missing=unestimatedRows(p);
  if(!state.due&&(missing.length>1||missing.length===1&&missing[0]!==p.next))
    out+='<button type="button" class="link" data-a="todayEstimate" data-day="'+today+'">Оценить по одной · '+missing.length+'</button>';
  if(!state.due)out+='<p class="gh">Сначала самые долгие дела. Шаги не прибавляются к оценке задачи.</p>';
  tasks.slice(0,limit).forEach(function(t){
    var labels=[DAYPLAN.minutes(t.estimate_min,1)===null?'Без оценки':t.estimate_min+' мин'],id=esc(t.id),sub=DAYPLAN.firstIncomplete(t);
    if(t.due_date!==today)labels.push('Вне плана');
    else if(t.due_time)labels.push('В '+esc(t.due_time.slice(0,5)));
    if(t.deadline_date)labels.push(t.deadline_date===today?'Срок сегодня':(t.deadline_date<today?'Срок прошёл: ':'Срок: ')+esc(fmtDM(t.deadline_date)));
    if(focusIds.includes(t.id))labels.push('В фокусе');
    if(DAYPLAN.priority(t))labels.push(['','Важно','Очень важно','Срочно'][DAYPLAN.priority(t)]);
    if(t.recur&&t.recur!=='none')labels.push('Повтор');
    if(t.remind_at?.length)labels.push('Напоминание');
    if(t===p.next)labels.push('Следующее дело');
    out+='<div class="load-item"><button type="button" class="link" data-a="open" data-id="'+id+'">'+esc(t.title)+'</button>'+
      '<div class="meta">'+labels.join(' · ')+'</div>';
    if(t.estimate_min==null&&canEstimate(t)&&t.status!=='pending')
      out+='<button type="button" class="link" data-a="estimateOpen" data-day="'+today+'" data-id="'+id+'">Оценить время</button>';
    else if(canEstimate(t)&&t.status!=='pending'&&(sub||!t.subs?.length))
      out+='<button type="button" class="link" data-a="dayStep" data-id="'+id+'" data-rev="'+esc(t.action_revision||'')+'">'+
        (sub?'К шагу: '+esc(sub.t):'Добавить шаг')+'</button>';
    out+='</div>';
  });
  var left=tasks.length-limit;
  if(left>0)out+='<button type="button" class="btn2" data-a="loadReview" data-v="more">Ещё '+Math.min(left,5)+' из '+left+'</button>';
  return out+'<button type="button" class="link" data-a="loadReview">Свернуть расчёт</button></div>';
}
function todayBudgetLine(p,facts,focusIds){
  if(PlanBudget.error||PlanBudget.calendarError)return '<p class="gh">Не удалось прочитать время на этом устройстве.</p>';
  var line=p.capacity===null?'':'На задачи: <b>'+p.capacity+' мин</b> · резерв: '+p.rest+' мин.';
  var text='',attrs='',option=facts.option,review;
  if(p.capacity>0&&facts.excess){
    text='По оценкам не хватает минимум '+facts.excess+' мин';
    if(option){
      attrs=' data-a="moveOpen" data-v="relief"'+reliefAttrs(option);
      text+=' · Сравнить дни';
    }else{
      review=loadReviewState();
      attrs=' data-a="loadReview" aria-expanded="'+review.open+'"'+(review.open?' aria-controls="load-review"':'');
      text+=review.open?' · Свернуть':' · Что занимает время?';
    }
  }else if(p.capacity!==0&&p.unknown+facts.dueUnknown>0){
    var rows=unestimatedRows(p);
    if(rows.length>1||rows.length===1&&rows[0]!==p.next){
      attrs=' data-a="todayEstimate" data-day="'+T()+'"';
      text=rows.length===1?'Оценить ещё одно дело':'Оценить по одной · '+rows.length;
    }
  }
  if(!line&&!text)return '';
  var content=(line?'<span>'+line+'</span> ':'')+(text?'<strong>'+text+'</strong>':'');
  return attrs?'<button type="button" class="day-budget-brief"'+attrs+'>'+content+'</button>'+(review?.open?loadReviewPanel(p,facts,focusIds,review):''):
    '<div class="day-budget-brief">'+content+'</div>';
}
function dayLoad(p,facts){
  var out='',hasPlan=!!p.planned.length,hasDue=!!p.deadlines.length;
  var dueWork=(hasPlan?'план и ':'')+'задачи с подошедшим сроком';
  var {dueKnown,dueUnknown,excess,option}=facts;
  if(hasPlan){
    out+='<p class="gh">'+(p.known?(hasDue?'В плане по оценкам: ':'По твоим оценкам: ')+p.known+' мин. ':'')
      +(p.unknown?(hasDue?'В плане без оценки: ':'Без оценки: ')+p.unknown+'.':'')+'</p>';
  }
  if(hasDue){
    var counts=[];
    if(dueKnown)counts.push('по оценкам '+dueKnown+' мин');
    if(dueUnknown)counts.push('без оценки — '+dueUnknown);
    out+='<p class="gh">Сроки вне плана: '+counts.join(' · ')+'.</p>';
  }
  if(p.capacity>0&&excess>0){
    var warning=dueKnown?'На '+dueWork+' не хватает минимум '+excess:'План превышает доступное время минимум на '+excess;
    var advise='Нет очевидного варианта переноса. Проверь объём дел и договорённости.';
    out+='<div class="day-warning"><b>'+warning+' мин.</b> ';
    if(option){
      out+='<p class="day-next">Без срока и приоритета: «'+esc(option.task.title)+'» · '+option.minutes+' мин.</p>'
        +'<button class="btn2" data-a="moveOpen" data-v="relief"'+reliefAttrs(option)+'>Выбрать другой день</button>'+
        (option.options.length>1?'<button type="button" class="link" data-a="moveOpen" data-v="reliefOther"'+reliefAttrs(option)+'>Другие задачи · '+(option.options.length-1)+'</button>':'');
    }else out+=advise+' Сроки сами не изменятся.';
    out+='</div>';
  }else if(p.capacity>0&&(hasPlan||hasDue)){
    var left=p.capacity-p.known-dueKnown,unknown=p.unknown+dueUnknown;
    if(unknown){
      out+='<p class="gh day-balance">'+(left?'На дела без оценки — до '+left+' мин. ':'По оценкам лимит исчерпан. ')+
        'Точно неизвестно, '+(hasDue?'хватит ли времени на '+dueWork+'.':'поместится ли весь план.')+'</p>';
    }else{
      out+='<p class="gh day-balance">'+(left?'По оценкам не распределено: '+left+' мин.':'Лимит распределён полностью по оценкам.')+'</p>';
    }
  }
  // The compact warning already names the deficit and offers the same move.
  // Never hide a sole warning, the deadline list or the estimate controls.
  if(option&&!isPC()){
    var unknown=p.unknown+dueUnknown;
    out='<details class="day-load-detail" data-day-fold="loadInfo"'+(dayFoldState().loadInfo?' open':'')+'>'+
      '<summary>Расчёт и варианты переноса'+(unknown?' · без оценки: '+unknown:'')+'</summary>'+out+'</details>';
  }
  return out+stepReview(p)+estimateReview(p);
}
function missingReviewStep(t){
  if(!DAYPLAN.stepMinutes)return null;
  return t.subs.find(function(s){return s&&!s.done&&!DAYPLAN.stepMinutes(s)&&currentSubstep(t,s.id)===s;});
}
// Compare alternatives without replacing a saved duration or counting its steps twice.
function stepReviewNote(t){
  if(!canEstimate(t)||t.status==='pending'||hiddenTask(t))return '';
  if(t.estimate_min!=null)return stepMismatch(t,t.estimate_min);
  var facts=remainingStepFacts(t);
  if(!facts)return '';
  return 'Вся задача без оценки. На оставшиеся шаги — '+(facts.unknown?'не менее ':'')+facts.known+' мин.'+
    (facts.unknown?' Без оценки: '+facts.unknown+'.':'');
}
function stepLoadDelta(tasks){
  var extra=0,partial=false,rows=[],missing=0;
  tasks.forEach(function(t){
    var facts=remainingStepFacts(t),n=DAYPLAN.minutes(t.estimate_min,1);
    if(!facts||facts.known<=n||t.estimate_min!=null&&n===null||!canEstimate(t)||t.status==='pending'||hiddenTask(t))return;
    if(n===null)missing++;
    extra+=facts.known-(n||0);
    if(facts.unknown)partial=true;
    rows.push(t);
  });
  return {extra:extra,partial:partial,missing:missing,rows:rows};
}
function stepProjection(planned,plan,outside,due,capacity){
  var delta=stepLoadDelta(planned.concat(outside));
  if(!delta.extra)return null;
  var total=plan.known+due.known+delta.extra;
  var unknown=delta.partial||plan.unknown+due.unknown>delta.missing;
  var gap=capacity==null?null:total-capacity;
  var text='С учётом шагов: '+(unknown?'не менее ':'')+total+' мин';
  if(gap>0)text+=' · не хватает '+(unknown?'минимум ':'')+gap+' мин';
  else if(gap===0)text+=' · лимит исчерпан';
  else if(gap<0)text+=' · не распределено '+(unknown?'до ':'')+(-gap)+' мин';
  return {...delta,total:total,unknown:unknown,gap:gap,text:text};
}
function dayStepProjection(tasks,day,load){
  var planned=tasks.filter(function(t){return !t.done&&!t.archived_at&&t.due_date===day;});
  return stepProjection(planned,load.plan,load.outsideRows,load.outside,load.plan.capacity);
}
function stepReviewDate(){
  if(UI.view==='calendar')return UI.cal==='day'&&UI.calDay>=T()?UI.calDay:null;
  return UI.view==='tasks'&&UI.tasksMode==='today'&&UI.filter==='all'?T():null;
}
function stepReviewIncludes(t,day){
  return !!day&&day===stepReviewDate()&&!!stepReviewNote(t)&&mineVisible(t)&&
    (t.due_date===day||DAYPLAN.budgetPreview([t],day,T(),null).outsideRows.length>0);
}
function stepReviewSource(t,day){
  return {stepReviewOpened:T(),stepReviewDay:day,reviewPlan:t.due_date,reviewDeadlineDay:t.deadline_date,reviewEstimate:t.estimate_min};
}
function stepReviewStillCurrent(s,t){
  return s.stepReviewOpened===T()&&s.stepReviewDay===stepReviewDate()&&stepReviewIncludes(t,s.stepReviewDay)&&
    s.reviewPlan===t.due_date&&s.reviewDeadlineDay===t.deadline_date&&s.reviewEstimate===t.estimate_min;
}
function openCalendarStepReview(day){
  if(stepReviewDate()!==day||!document.querySelector('[data-a="stepReviewToggle"]'))return false;
  PlanBudget.calendarStepReview={day:day,open:true,limit:5};
  render();
  var target=document.querySelector('[data-a="stepReviewToggle"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});return !!target;
}
function stepReview(p,calendarDay,projection){
  var capacity=PlanBudget.error||PlanBudget.calendarError?null:p.capacity;
  if(!calendarDay){
    var load=todayLoadFacts(p,null,true);
    projection=stepProjection(p.planned,p,p.deadlines,{known:load.dueKnown,unknown:load.dueUnknown},capacity);
  }
  if(!projection)return '';
  var {rows,extra,partial,missing,total,unknown,gap}=projection;
  var day=calendarDay||T(),key=calendarDay?'calendarStepReview':'stepReview',state=PlanBudget[key];
  if(!state||state.day!==day)state=PlanBudget[key]={day:day,limit:5,open:false};
  var label=missing?'Сверить время по шагам':'Сумма оценок шагов выше оценки задачи';
  var header='<button type="button" class="link" data-a="stepReviewToggle" aria-expanded="'+state.open+'">'+label+' · '+rows.length+
    (!state.open&&gap>0&&capacity>0?' · по шагам не хватает '+(unknown?'минимум ':'')+gap+' мин':'')+'</button>';
  if(!state.open)return header;
  var preview='Если считать по оставшимся шагам: +'+extra+' мин'+(partial?' или больше':'')+
    (day>T()?'. План и сроки на этот день — ':'. План и подошедшие сроки — ')+(unknown?'не менее ':'')+total+' мин.';
  if(gap>0)preview+=' Не хватает '+(unknown?'минимум ':'')+gap+' мин.';
  else if(capacity!=null)preview+=gap===0?' Лимит исчерпан.':(unknown?' Не распределено до ':' Не распределено ')+(-gap)+' мин.';
  if(missing)preview+=' Без общей оценки, но со временем шагов: '+missing+'. Оценки задач не изменены.';
  var due=new Set(p.deadlines.map(function(t){return t.id;}));
  return header+'<div class="step-options"><p class="gh" data-step-load>'+preview+'</p>'+rows.slice(0,state.limit).map(function(t){
    var missingStep=missingReviewStep(t),attrs=' data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'"';
    return '<button type="button" class="btn2" data-a="stepReviewEstimate"'+attrs+'>'+
      (due.has(t.id)?'Срок вне плана · ':'')+esc(t.title)+' · '+esc(stepReviewNote(t))+(t.estimate_min==null?' Оценить задачу':' Пересмотреть')+'</button>'+
      (missingStep?'<button type="button" class="link" data-a="stepReviewTime"'+attrs+' data-v="'+esc(missingStep.id)+'">Оценить шаг: '+esc(missingStep.t)+'</button>':'');
  }).join('')+(rows.length>state.limit?'<button class="link" data-a="stepReviewToggle" data-v="more">Ещё '+Math.min(5,rows.length-state.limit)+'</button>':'')+'</div>';
}
function planForReview(day){
  var today=T();day=day||today;
  var tasks=myTasks().filter(function(t){return (day===today||t.due_date===day||t.deadline_date===day)&&!hiddenTask(t);});
  return DAYPLAN.build(tasks,day,dayLimits(day));
}
function reviewLoadState(){
  var day=T(),s=PlanBudget.reviewLoad;
  if(!s||s.day!==day)s=PlanBudget.reviewLoad={day:day,open:false,planned:5,deadlines:5};
  return s;
}
function reviewDeadlineGuard(t){
  var today=T();
  if(!canEstimate(t)||t.assignee||t.status==='pending'||hiddenTask(t)||!mineVisible(t)||
     !asDay(t.deadline_date)||t.deadline_date>today)return '';
  return JSON.stringify([today,t.id,t.action_revision,t.due_date,t.due_time,t.deadline_date,t.list_id,t.estimate_min]);
}
function focusReviewDeadline(s){
  if(!s?.reviewDeadline||UI.sheet||!document.querySelector('.review-plan'))return;
  var state=reviewLoadState(),task=findTask(s.id);
  if(!state.open||!state.due||!reviewDeadlineGuard(task))return;
  function find(){
    return Array.from(document.querySelectorAll('.review-plan [data-v="reviewDeadline"]')).find(function(el){return el.dataset.id===s.id;});
  }
  var target=find();
  if(!target){state.spot=s.id;state.spotGroup=task.due_date===state.day?'planned':'deadlines';render();target=find();}
  target?.focus({preventScroll:true});target?.closest('[data-load-group] > div')?.scrollIntoView?.({block:'nearest'});
}
function reviewLoadBreakdown(plan){
  var state=reviewLoadState(),count=plan.deadlines.length+plan.planned.length;
  if(!count&&!state.open)return '';
  function missing(t){return DAYPLAN.minutes(t.estimate_min,1)===null;}
  function due(t){return t.deadline_date&&t.deadline_date<=state.day;}
  var dueCount=state.open?plan.deadlines.length+plan.planned.filter(due).length:0;
  var unestimated=state.open?plan.deadlines.filter(missing).length+plan.planned.filter(missing).length:0;
  function group(key,label){
    var items=state.unknown?plan[key].filter(missing):state.due?plan[key].filter(due):plan[key],limit=state[key],known=0,unknown=0;
    if(!items.length)return '';
    items.forEach(function(t){
      var n=DAYPLAN.minutes(t.estimate_min,1);
      if(n===null)unknown++;else known+=n;
    });
    if(state.due&&state.spot&&state.spotGroup===key){
      var at=items.findIndex(function(t){return t.id===state.spot;});
      if(at>0)items.unshift(items.splice(at,1)[0]);
    }
    var total=label+' · '+items.length+(known?' · '+known+' мин':'')+(unknown&&!state.unknown?' · без оценки: '+unknown:'');
    return '<div class="review-patterns" data-load-group="'+key+'"><b>'+total+'</b>'+
      items.slice(0,limit).map(function(t){
        var minutes=DAYPLAN.minutes(t.estimate_min,1),facts=[minutes?minutes+' мин':'Без оценки'];
        if(key==='deadlines')facts.push(t.due_date?'План: '+dayWord(t.due_date):'Без плана');
        if(t.due_time&&t.due_date)facts.push(t.due_time.slice(0,5));
        if(t.deadline_date)facts.push((t.deadline_date<state.day?'Срок прошёл: ':'Срок: ')+deadlineDate(t.deadline_date));
        var estimate=minutes===null&&t.estimate_min==null&&canEstimate(t)&&t.status!=='pending';
        var guard=state.due&&reviewDeadlineGuard(t);
        if(state.due&&t.due_date>t.deadline_date)facts.push('План позже срока');
        if((!minutes||state.due)&&t.recur&&t.recur!=='none')facts.push('Повторяется');
        return '<div><button type="button" class="btn2" data-a="open" data-id="'+esc(t.id)+'"><span>'+esc(t.title)+
          '<br><small>'+esc(facts.join(' · '))+'</small></span></button>'+
          (estimate?'<button type="button" class="link" data-a="estimateOpen" data-v="reviewLoad" data-day="'+state.day+
            '" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'" aria-label="Оценить задачу: '+esc(t.title)+'">Оценить</button>':'')+
          (guard?'<button type="button" class="link" data-a="moveOpen" data-v="reviewDeadline" data-id="'+esc(t.id)+'" data-guard="'+esc(guard)+'" aria-label="Сравнить дни: '+esc(t.title)+'">Сравнить дни</button>':'')+'</div>';
      }).join('')+(items.length>limit?'<button type="button" class="link" data-a="reviewLoad" data-v="'+key+'">Ещё '+
        Math.min(items.length-limit,5)+' · показано '+limit+' из '+items.length+'</button>':'')+'</div>';
  }
  var content='';
  if(state.open){
    if(!count)content='<p role="status">На сегодня открытых дел и подошедших сроков нет.</p>';
    else if(state.due&&!dueCount)content='<p role="status">Открытых дел со сроком сегодня или раньше нет.</p>';
    else if(state.unknown&&!unestimated)content='<p role="status">У всех дел есть оценка.</p>';
    else content=group('deadlines','Сроки вне плана на сегодня')+group('planned','В плане на сегодня');
  }
  return '<button type="button" class="btn2" data-a="reviewLoad" data-v="toggle" aria-expanded="'+state.open+'">'+
    (state.open?'Скрыть дела':'Из чего сложилась нагрузка')+' · '+count+'</button>'+
    (state.open&&(unestimated||state.unknown)?'<button type="button" class="fchip'+(state.unknown?' on':'')+'" data-a="reviewLoad" data-v="unknown" aria-pressed="'+!!state.unknown+'">Только без оценки · '+unestimated+'</button>':'')+
    (state.open&&(dueCount||state.due)?'<button type="button" class="fchip'+(state.due?' on':'')+'" data-a="reviewLoad" data-v="due" aria-pressed="'+!!state.due+'">Срок сегодня или прошёл · '+dueCount+'</button>':'')+
    content;
}
function forecastEstimates(day,tasks){
  var batch={day:day,today:T()};
  return tasks.filter(function(t){return (t.due_date===day||t.deadline_date===day)&&t.status!=='pending'&&seriesEligible(batch,t);});
}
function reviewForward(){
  var today=T(),state=reviewLoadState(),open=!!state.forward,days=[],over=0,uncertain=0,conflicts=0,stepRisk=0;
  var tasks=myTasks().filter(function(t){return !t.done&&!t.archived_at&&!hiddenTask(t);});
  for(var i=1;i<=7;i++){
    var day=addDays(today,i),load=DAYPLAN.budgetPreview(tasks,day,today,dayLimits(day));
    var p=load.plan,d=load.outside,known=p.known+d.known,missing=p.unknown+d.unknown;
    if(!known&&!missing)continue;
    var gap=p.capacity===null?0:Math.max(0,known-p.capacity);
    var planned=tasks.filter(function(t){return t.due_date===day;});
    var timed=planned.filter(function(t){return t.due_time;});
    var pair=timed.length>1&&DAYPLAN.build(timed,day,null,[],null,[],'00:00').overlap;
    if(pair)conflicts++;
    var mismatches=planned.filter(function(t){return stepMismatch(t,t.estimate_min);}).length+
      load.outsideRows.filter(function(t){return stepMismatch(t,t.estimate_min);}).length;
    var projection=stepProjection(planned,p,load.outsideRows,d,p.capacity);
    if(gap)over++;
    else if(projection?.gap>0)stepRisk++;
    if(p.capacity===null||missing||mismatches)uncertain++;
    if(!open)continue;
    var facts=[p.known?'В плане по оценкам: '+p.known+' мин':p.unknown?'В плане есть дела без оценки':'Нет запланированных дел'];
    if(load.outsideRows.length)facts.push('сроков вне плана: '+load.outsideRows.length+(d.known?' ('+d.known+' мин по оценкам)':''));
    if(missing)facts.push('без оценки: '+missing);
    if(mismatches)facts.push('шаги дольше задачи: '+mismatches);
    if(projection)facts.push(projection.text);
    if(p.capacity===null)facts.push('время не задано');
    else facts.push('на дела: '+p.capacity+' мин','отдых: '+p.rest+' мин');
    if(load.earlier)facts.push(earlierPlanNote(load.earlier));
    if(pair)facts.push((pair.sameStart?'Одинаковое начало':pair.minutes?'Пересечение по оценкам: '+pair.minutes+' мин':'Второе дело начинается до расчётного конца первого')+
      ' · '+pair.first.due_time.slice(0,5)+' '+pair.first.title+' / '+pair.second.due_time.slice(0,5)+' '+pair.second.title);
    var option=gap&&reliefOption(day,false),estimates=missing?forecastEstimates(day,tasks).length:0;
    days.push('<div class="review-patterns" data-forecast-day="'+day+'"><b>'+esc(deadlineDate(day))+
      (gap?' · не хватает '+(missing||mismatches?'минимум ':'')+gap+' мин':'')+'</b><p class="growth-note">'+esc(facts.join(' · '))+'</p>'+
      '<button type="button" class="link" data-a="reviewCalendar" data-v="'+day+'"'+(!pair&&projection?' data-cal-steps':'')+'>'+(pair?'Проверить пересечение':projection?'Сверить шаги':'Открыть день')+' · '+esc(fmtDM(day))+'</button>'+
      (option&&option.excess===gap?'<button type="button" class="btn2" data-a="moveOpen" data-v="relief"'+reliefAttrs(option,day)+
        '>Сравнить дни: '+esc(option.task.title)+' · '+option.minutes+' мин</button>':'')+
      (estimates?'<button type="button" class="link" data-a="reviewForwardEstimate" data-v="'+day+'">Оценить дела · '+estimates+'</button>':'')+
      '<button type="button" class="link" data-a="reviewForwardBudget" data-v="'+day+'">Время и отдых · '+esc(fmtDM(day))+'</button></div>');
  }
  if(!open&&!over&&!uncertain&&!conflicts)return '';
  return '<div class="review-forward"><button type="button" class="link" data-a="reviewForward" aria-expanded="'+open+'">Следующие 7 дней · '+
    (over?'с перегрузкой: '+over:conflicts?'проверить расписание':stepRisk?'проверить нагрузку':'без явной перегрузки')+(stepRisk?' · риск по шагам: '+stepRisk:'')+(conflicts?' · дней с пересечениями: '+conflicts:'')+(uncertain?' · уточнить: '+uncertain:'')+'</button>'+
    (open?'<p class="growth-note">С '+esc(deadlineDate(addDays(today,1)))+'. Учтены открытые задачи и сроки. Дни без дел и ещё не созданные повторы не показаны.</p>'+days.join(''):'')+'</div>';
}
function reviewPlanActions(p,period){
  if(!p||PlanBudget.error||PlanBudget.calendarError||PlanBudget.busy)return '';
  var day=T(),option=p.capacity!==null&&p.known>p.capacity?reliefOption(day,false):null;
  var rows=unestimatedRows(p.plan),choice='';
  if(option&&option.excess===p.known-p.capacity){
    var attrs=reliefAttrs(option);
    choice='<p class="day-next">Без срока и приоритета: «'+esc(option.task.title)+'» · '+option.minutes+' мин.</p>'+
      '<p class="growth-note">Если перенести: '+esc(reliefImpact(option,option.task))+'.</p>'+
      '<button type="button" class="btn2" data-a="moveOpen" data-v="relief"'+attrs+'>Сравнить дни для переноса</button>'+
      (option.options.length>1?'<button type="button" class="link" data-a="moveOpen" data-v="reliefOther"'+attrs+'>Другие задачи · '+(option.options.length-1)+'</button>':'');
  }
  return '<div class="review-plan">'+choice+'<div class="growth-actions">'+
    (rows.length?'<button type="button" class="link" data-a="reviewEstimates" data-v="'+day+'">Оценить дела · '+rows.length+'</button>':'')+
    '<button type="button" class="link" data-a="dayLimits">'+(p.capacity===null?'Задать время на сегодня':'Время и резерв на сегодня')+'</button></div>'+reviewLoadBreakdown(p.plan)+'</div>'+(period==='week'?reviewForward():'');
}
function unestimatedRows(p){
  return p.deadlines.concat(p.planned).filter(function(t){return t.estimate_min==null&&canEstimate(t);});
}
function estimateReview(p,calendarDay){
  if(!calendarDay&&p.capacity===0)return '';
  var rows=unestimatedRows(p);
  if(!rows.length||rows.length===1&&rows[0]===p.next)return '';
  var key=calendarDay?'calendarEstimates':'estimates',day=calendarDay||T(),state=PlanBudget[key];
  if(!state||state.day!==day)state=PlanBudget[key]={day:day,limit:5,open:false};
  state.ids=rows.map(function(t){return t.id;});
  var extra=rows.length-state.limit;
  return '<details class="day-estimates"'+(state.open?' open':'')+'><summary>Оценить длительность · '+rows.length+'</summary>'+
    (rows.length>1?'<button type="button" data-a="estimateSeries">Оценить по одной</button>':'')+
    rows.slice(0,state.limit).map(function(t){
      var due=t.deadline_date&&t.deadline_date<=day;
      var label=due?(t.deadline_date<T()?'Срок прошёл':t.deadline_date===T()?'Срок сегодня':'Срок '+fmtDM(t.deadline_date))+(t.due_date!==day?' · вне плана':'')+' · ':'';
      return '<button type="button" data-a="estimateOpen" data-day="'+day+'" data-id="'+esc(t.id)+'">'+label+esc(t.title)+'</button>';
    }).join('')+(extra>0?'<button type="button" data-a="estimateMore">Ещё '+Math.min(extra,5)+'</button>':'')+'</details>';
}
function canEstimate(t){
  return t&&t.owner===ME&&!t.done&&!t.archived_at&&t.status!=='declined'&&t.status!=='archived'&&
    (!t.assignee||t.assignee===ME)&&(!t.list_id||listOf(t)&&!isShared(listOf(t)))&&(!t.recur||t.recur==='none');
}
function estimateGuard(t){
  return {owner:t.owner,done:false,action_revision:t.action_revision||null,estimate_min:t.estimate_min??null};
}
function remainingStepFacts(s){
  if(!s||s.done||s.recur&&s.recur!=='none'||!DAYPLAN.stepFacts)return null;
  return DAYPLAN.stepFacts(s.id?s.subs:taskStepLines(s._stepText));
}
function remainingStepTotal(s){
  return remainingStepFacts(s)?.total||null;
}
function stepMismatch(t,estimate){
  var current=DAYPLAN.minutes(estimate,1);
  if(!current)return '';
  var facts=remainingStepFacts(t);
  if(!facts||facts.known<=current)return '';
  return 'На задачу — '+current+' мин, на оставшиеся шаги — '+(facts.unknown?'не менее ':'')+facts.known+' мин.'+
    (facts.unknown?' Без оценки: '+facts.unknown+'.':'')+(facts.known>1440?' Раздели работу на несколько дней.':'');
}
function mismatchHint(t,estimate){
  var note=stepMismatch(t,estimate);
  return note?'<p class="gh" data-step-mismatch role="status">'+esc(note)+'</p>':'';
}
function stepEstimateChoice(s){
  var n=remainingStepTotal(s),warning=mismatchHint(s,s.estimate_min);
  if(!n)return warning;
  var current=DAYPLAN.minutes(s.estimate_min,1);
  if(n===current)return '<p class="gh">Оценка задачи совпадает с суммой оставшихся шагов: '+n+' мин.</p>';
  return warning+'<button type="button" class="link" data-a="takeStepTime" data-v="'+n+'">Взять сумму шагов · '+n+' мин</button>'+
    '<p class="gh">Только оставшиеся шаги. '+(current?'Заменит оценку '+current+' мин. ':'')+'Не пересчитывается автоматически.</p>';
}
function seriesEligible(batch,t){
  if(batch.today!==T()||!canEstimate(t)||t.estimate_min!=null||hiddenTask(t)||!mineVisible(t))return false;
  return t.due_date===batch.day||DAYPLAN.budgetPreview([t],batch.day,batch.today,null).outsideRows.length>0;
}
function nextEstimate(batch){
  if(batch.epoch!==sessionEpoch||batch.today!==T()){closeSheet();return;}
  while(++batch.index<batch.ids.length){
    var t=findTask(batch.ids[batch.index]);
    if(!seriesEligible(batch,t))continue;
    // Keep a single navigation entry for the whole review.
    UI.sheet={type:'estimate',batch:batch,itemId:t.id,title:t.title,stepTotal:remainingStepTotal(t),guard:estimateGuard(t)};
    renderSheet(true);return;
  }
  closeSheet();
}
function estimateSeriesInfo(s){
  var t=findTask(s.itemId||s.id);
  if(s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t))return '<p role="status">План цели изменился. Открой задачу заново.</p>';
  var b=s.batch||{day:t.due_date,today:T()};
  var p=DAYPLAN.budgetPreview(myTasks().filter(function(row){return !hiddenTask(row);}),b.day,b.today,dayLimits(b.day));
  var plan=p.plan,known=plan.known+p.outside.known,unknown=plan.unknown+p.outside.unknown;
  var info=plan.known?'План по оценкам: '+plan.known+' мин':plan.unknown?'В плане пока нет оценок':'План пуст';
  if(p.outsideRows.length)info+=' · сроки вне плана: '+(p.outside.known?p.outside.known+' мин по оценкам':'пока без оценки');
  info+='. Без оценки: '+unknown+'.';
  if(plan.capacity!==null)info+=' На дела: '+plan.capacity+' мин.'+(known>plan.capacity?' Не хватает минимум '+(known-plan.capacity)+' мин.':'');
  if(s.weekCheck){
    var room=plan.capacity===null?'':known<plan.capacity?' До лимита по известным оценкам: '+(plan.capacity-known)+' мин.':' Лимит уже исчерпан.';
    return '<p class="gh" role="status">'+esc(dayWord(b.day))+' · все дела дня'+(t.deadline_date?' · срок: '+esc(deadlineDate(t.deadline_date)):'')+'</p><p class="gh">'+info+room+'</p>';
  }
  var due=t?.deadline_date,option=plan.capacity!==null&&known>plan.capacity&&b.today===T()?reliefOption(b.day,false):null;
  var action=option&&option.excess===known-plan.capacity?
    '<button type="button" class="link" data-a="estimateRelief" data-id="'+esc(option.task.id)+'" data-v="'+option.excess+
    '" data-rev="'+esc(option.task.action_revision||'')+'" data-minutes="'+option.minutes+'">Разгрузить день · '+option.minutes+' мин</button>':'';
  return '<p class="gh" role="status">'+esc(dayWord(b.day))+' · '+(b.index+1)+' из '+b.ids.length+
    (due?' · Срок: '+esc(deadlineDate(due)):'')+(t&&t.due_date!==b.day?' · вне плана':'')+'</p>'+
    '<p class="gh">'+info+'</p>'+action;
}
function returnToEstimates(s,saved){
  var previous=s?.back,b=previous?.batch;
  if(s!==UI.sheet||s?.type!=='move'||!b)return false;
  if(b.epoch!==sessionEpoch||b.today!==T()){closeSheet();return true;}
  window.SITENAV?.returning();
  if(saved&&s.fromEstimate){nextEstimate(b);return true;}
  UI.sheet=previous;renderSheet(true);
  if(s.fromEstimate)document.getElementById('d-estimate')?.focus({preventScroll:true});
  return true;
}
function estimateWindow(t,others,day){
  if(t.due_date!==day||!t.due_time||!DAYPLAN.moveImpact)return null;
  var start=parseTime(String(t.due_time).slice(0,5));
  if(!start)return null;
  var timed=others.filter(function(r){return !r.done&&!r.archived_at&&r.due_date===day&&r.due_time;});
  var pair=DAYPLAN.moveImpact(Object.assign({},t,{estimate_min:1}),timed,day,null).conflict;
  if(pair)return {start:start,gap:0,same:pair.sameStart};
  var next=1440;
  timed.forEach(function(r){
    var at=parseTime(String(r.due_time).slice(0,5));
    if(at&&at>start)next=Math.min(next,clockMinutes(at));
  });
  return {start:start,gap:next-clockMinutes(start),end:next===1440?'':minuteClock(next)};
}
function estimateWindowText(slot){
  if(!slot)return '';
  if(!slot.gap)return ' В '+slot.start+(slot.same?' начинается ещё одно дело.':' уже идёт другое дело по плану.');
  return slot.end?' От '+slot.start+' до дела в '+slot.end+' — '+slot.gap+' мин.':' Начало в '+slot.start+'.';
}
function estimateLoad(s){
  var t=findTask(s.itemId||s.id),day=s.batch?.day||s.reviewDay||s.estimateDay||T(),today=T();
  if(!asDay(day)||!canEstimate(t)||hiddenTask(t)||!mineVisible(t)||!DAYPLAN.budgetPreview)return null;
  var choiceBudget=s.estimateChoice&&nextChoiceBudget(t,s.estimateChoice);
  if(s.estimateChoice&&(!choiceBudget||DAYPLAN.actionMinutes(t)!=null))return null;
  var outside=t.due_date!==day;
  var inbox=!!s.inboxCheck,deadline=outside&&DAYPLAN.budgetPreview([t],day,today,null).outsideRows.length>0;
  if(inbox&&(day!==today||!inboxPlanCurrent(s,t)))return null;
  if(outside&&!deadline&&!inbox)return null;
  var other=myTasks().filter(function(row){return row.id!==t.id&&!hiddenTask(row);});
  var p=DAYPLAN.budgetPreview(other,day,today,dayLimits(day));
  var delta=dayStepProjection(other,day,p);
  var own=remainingStepFacts(t);
  return {day:day,known:p.plan.known+p.outside.known,unknown:p.plan.unknown+p.outside.unknown,
    extra:delta?.extra||0,partial:!!delta?.partial,covered:delta?.missing||0,stepKnown:own?.known||0,stepPartial:!!own?.unknown,
    capacity:p.plan.capacity,rest:p.plan.rest,window:estimateWindow(t,other,day),outside:p.outsideRows.length+(deadline?1:0),
    hypothetical:inbox,slot:inbox?currentWindow(day,nowHM())?.minutes||null:choiceBudget||null};
}
function estimateStepScenario(load,n){
  var extra=(load.extra||0)+Math.max(0,(load.stepKnown||0)-n);
  if(!extra)return null;
  var partial=load.partial||load.unknown>load.covered||load.stepPartial&&load.stepKnown>n;
  return {total:load.known+n+extra,partial:partial};
}
function estimateResult(load,n,custom){
  if(!load||!n)return '';
  var slot=load.window,alert=slot&&n>slot.gap?(slot.end===''?' · за полночь':' · пересечение'):'';
  var scenario=!custom&&estimateStepScenario(load,n);
  var warning=scenario&&load.capacity!=null&&scenario.total>load.capacity?' · по шагам не хватает '+(scenario.partial?'минимум ':'')+(scenario.total-load.capacity)+' мин':'';
  return (load.slot?'За день: ':'')+estimateBalance(load,n)+warning+alert+(load.slot&&n>load.slot?' · дольше окна':load.slot&&!load.hypothetical?' · в пределах окна':'');
}
function estimateBalance(load,n){
  var total=load.known+n,left=load.capacity-total;
  if(load.capacity===null)return (load.unknown?'не менее ':'всего ')+total+' мин';
  if(left<0)return 'не хватает '+(load.unknown?'минимум ':'')+(-left)+' мин';
  if(!left)return 'лимит исчерпан';
  return (load.unknown?'до ':'останется ')+left+' мин';
}
function estimateLoadText(load){
  if(!load)return '';
  var prefix=load.hypothetical?'Если добавить сегодня: '+(load.slot?'окно '+load.slot+' мин · ':''):dayWord(load.day)+' · '+(load.slot?'сейчас есть '+load.slot+' мин · ':'');
  return prefix+(load.capacity===null?'лимит не задан':'на дела '+load.capacity+' мин'+(load.rest?(load.hypothetical?' · отдых '+load.rest+' мин':' после вычета отдыха'):''))+
    (load.outside?' · учтены сроки вне плана: '+load.outside:'')+(load.unknown?' · без оценки ещё: '+load.unknown:'')+'.'+estimateWindowText(load.window)+
    (load.extra?' Если учесть шаги других задач: +'+load.extra+' мин'+(load.partial?' или больше':'')+'.':'');
}
function estimateCustomText(load,value){
  var n=DAYPLAN.minutes(value,1);
  if(!load||!n)return '';
  var prefix=load.capacity===null?'По оценкам: ':'По оценкам: '+(load.known+n)+' мин · ';
  var text=prefix+estimateResult(load,n,true)+'.',scenario=estimateStepScenario(load,n);
  if(scenario){
    var {total,partial}=scenario;
    text+=' С учётом шагов: '+(partial?'не менее ':'')+total+' мин.';
    if(load.capacity!=null&&total>load.capacity)text+=' Не хватает '+(partial?'минимум ':'')+(total-load.capacity)+' мин.';
  }
  return text;
}
function estimatePlanChoice(s){
  if(s.busy||s.reliefToday||!s.estimateLoad||s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,findTask(s.id)))return '';
  var bySteps=!s.estimate_min,n=bySteps?s.stepTotal:DAYPLAN.minutes(s.estimate_min,1);
  if(!n)return '';
  return '<button type="button" class="link" data-a="estimatePlan" data-v="'+n+'"'+(bySteps?' data-by-steps="true"':'')+'>Сравнить дни · '+n+' мин'+(bySteps?' по шагам':'')+' без сохранения</button>';
}
function updateEstimateInput(s,root){
  var custom=root.querySelector('#estimate-custom'),action=root.querySelector('#estimate-plan');
  if(custom)custom.textContent=estimateCustomText(s.estimateLoad,s.estimate_min);
  if(action)action.innerHTML=estimatePlanChoice(s);
}
function refreshEstimateLoad(s,root){
  var load=s.estimateLoad=estimateLoad(s);
  var label=root.querySelector('#estimate-load');
  if(label)label.textContent=estimateLoadText(load);
  root.querySelectorAll('[data-estimate-result]').forEach(function(b){
    b.textContent=estimateResult(load,+b.dataset.estimateResult);
  });
  updateEstimateInput(s,root);
}
function estimateSheet(s){
  s.stepTotal=remainingStepTotal(findTask(s.itemId||s.id));
  var load=s.estimateLoad=estimateLoad(s);
  function result(n){return '<small data-estimate-result="'+n+'" style="display:block">'+estimateResult(load,n)+'</small>';}
  return (s.reliefToday?'<button type="button" class="link" data-a="close">К переносу без сохранения</button>':'')+(s.reviewNote?'<p class="gh" role="status">'+esc(s.reviewNote)+'</p>':'')+(s.batch||s.weekCheck?'<div id="series-load">'+estimateSeriesInfo(s)+'</div>':'')+'<p class="day-next"><b>'+esc(s.title)+'</b></p><p class="gh">На всю задачу, включая подзадачи. Выбор сохранится сразу. День и срок не изменятся.</p>'+
    '<p class="gh" id="estimate-load">'+esc(estimateLoadText(load))+'</p>'+
    (s.stepTotal?'<button type="button" class="btn2" style="flex-direction:column;gap:3px" data-a="estimateSave" data-v="'+s.stepTotal+'">По оставшимся шагам · '+s.stepTotal+' мин '+result(s.stepTotal)+'</button><p class="gh">Не пересчитывается автоматически.</p>':'')+
    '<div class="step-picker" role="group" aria-label="Сразу сохранить оценку">'+[5,15,30,60].filter(function(n){return n!==s.stepTotal;}).map(function(n){
      return '<button type="button" data-a="estimateSave" data-v="'+n+'">'+n+' мин '+result(n)+'</button>';
    }).join('')+'</div><label><span class="gl">Или своё время, минут</span><input id="d-estimate" class="fld" type="number" inputmode="numeric" min="1" max="1440" step="1" value="'+esc(s.estimate_min||'')+'"></label><p class="gh" id="estimate-custom" role="status">'+estimateCustomText(load,s.estimate_min)+'</p><div id="estimate-plan">'+estimatePlanChoice(s)+'</div>';
}
async function saveEstimate(v,unused,el,event){
  var s=UI.sheet,epoch=sessionEpoch;
  if(s?.type!=='estimate'||s.busy)return;
  if(s.batch&&(event?.detail>1||!el?.isConnected||s.batch.epoch!==epoch||staleDayAction()))return;
  var id=s.itemId||s.id,t=findTask(id),n=DAYPLAN.minutes(v??s.estimate_min,1);
  if(s.decisionCheck&&!stepPlanCurrent(s,t)){closeSheet();render();toast('Запись или задача изменилась. Сверь шаг заново.');return;}
  if(s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t)){closeSheet();render();toast('План цели изменился. Проверь задачу.');return;}
  if(!inboxPlanCurrent(s,t)||!canEstimate(t)||!sameValue(estimateGuard(t),s.guard)||s.batch&&!seriesEligible(s.batch,t)||
     s.reliefToday&&(s.reliefToday!==T()||t.status==='pending'||!estimateLoad(s)||!sameRelief(s.back,findTask(s.back.id)))||
     s.reviewNote&&(!s.reliefToday&&!stepReviewStillCurrent(s,t)||hiddenTask(t)||stepReviewNote(t)!==s.reviewNote||s.stepTotal!==remainingStepTotal(t))){
    closeSheet();toast('Задача уже изменилась. Открой её снова.');return;
  }
  if(s.reviewNote&&n===s.guard.estimate_min){if(s.reliefToday)userClose();else closeSheet();return;}
  if(s.stepTotal&&v!=null&&n===s.stepTotal&&remainingStepTotal(t)!==s.stepTotal){
    s.stepTotal=remainingStepTotal(t);renderSheet();toast('Шаги изменились. Проверь оценку ещё раз.');return;
  }
  var live=estimateLoad(s);
  if(s.estimateChoice&&!live){closeSheet();render();toast('План изменился. Проверь выбор ещё раз.');return;}
  if(!sameValue(s.estimateLoad,live)){
    if(!live&&s.estimateLoad){closeSheet();toast('Задача больше не относится к этому дню. Проверь план.');return;}
    refreshEstimateLoad(s,document.getElementById('sheet'));
    var summary=document.getElementById('series-load');
    if(summary)summary.innerHTML=estimateSeriesInfo(s);
    toast('Нагрузка изменилась. Проверь расчёт и выбери оценку ещё раз.');return;
  }
  if(n===null){toast('Укажи целое число минут от 1 до 1440.');document.getElementById('d-estimate')?.focus();return;}
  s.busy=true;
  try{
    if(!await patchTask(id,{estimate_min:n},s.guard)||epoch!==sessionEpoch)return;
    var saved=findTask(id);
    if(!saved||saved.estimate_min!==n)return;
    var after=estimateGuard(saved);
    if(UI.sheet===s){
      if(s.batch)nextEstimate(s.batch);
      else if(!s.reliefToday||!resumeRelief(s.back)){closeSheet();if(s.estimateChoice)focusNextEstimate(s,true);}
    }
    toast(s.batch?'Оценка сохранена · '+n+' мин':'Оценка: '+n+' мин',async function(){
      if(epoch!==sessionEpoch||!canEstimate(findTask(id)))return;
      if(!await patchTask(id,{estimate_min:s.guard.estimate_min},after)||epoch!==sessionEpoch)return;
      if(s.reliefToday&&UI.sheet===s.back)resumeRelief(s.back);
      else if(UI.sheet?.batch&&UI.sheet.batch===s.batch)renderSheet();
    });
  }finally{s.busy=false;}
}
function clockMinutes(hm){return +hm.slice(0,2)*60+Number(hm.slice(3,5));}
function minuteClock(n){return pad(Math.floor(n/60))+':'+pad(n%60);}
function currentWindow(day,clock){
  var slot=PlanBudget.slot;
  if(!slot)return null;
  if(slot.day!==day||slot.until&&(clock>=slot.until||clock<slot.start)){
    PlanBudget.slot=null;return null;
  }
  if(!slot.until)return slot;
  var left=clockMinutes(slot.until)-clockMinutes(clock);
  return Object.assign({},slot,{minutes:slot.light?Math.min(5,left):left});
}
// The clock only limits suggestions. Do not write to the day plan or start a reminder.
function windowRefresh(p,slot,clock){
  var until=clockMinutes(slot.until),at=until;
  if(p.next&&!p.future){
    var need=DAYPLAN.actionMinutes?DAYPLAN.actionMinutes(p.next):DAYPLAN.minutes(p.next.estimate_min,1);
    if(need&&need<=p.budget)at=Math.min(at,until-need+1);
    if(p.budget<slot.minutes)at=Math.min(at,until-p.budget+1);
  }
  var next=minuteClock(Math.max(clockMinutes(clock)+1,at));
  return p.refreshAt&&p.refreshAt<next?p.refreshAt:next;
}
function stepPicker(selected,until){
  return '<div class="step-picker" role="group" aria-label="Сколько времени есть сейчас">'+[5,15,30].map(function(n){
    return '<button type="button" data-a="stepWindow" data-v="'+n+'" aria-pressed="'+(selected===n)+'">'+(selected===n?'Сбросить':n===5?'Мало сил · 5 мин':n+' мин')+'</button>';
  }).join('')+'<button type="button" data-a="stepUntil" aria-label="'+(until?'Свободен до '+esc(until)+', изменить время':'Свободен до какого времени сегодня')+'" aria-pressed="'+!!until+'">'+(until?'До '+esc(until):'До…')+'</button></div>'+
    (until?'<button type="button" class="link" data-a="clearUntil">Сбросить время до '+esc(until)+'</button>':'');
}
function ownCarry(t,day){
  return t&&t.owner===ME&&!t.assignee&&!t.done&&!t.archived_at&&mineVisible(t)&&
    (!t.list_id||listOf(t)&&!isShared(listOf(t))&&!hiddenTask(t))&&(!t.recur||t.recur==='none')&&
    t.due_date&&t.due_date<day&&(!t.deadline_date||t.deadline_date>day);
}
// Compile once per search, not per task. A yearless date also finds past plans.
var searchDatePattern=new RegExp(String.raw`(^|\s)(?:(план|срок)\s*:?\s+(?:на\s+)?(вчера|сегодня|завтра|послезавтра|прош[её]л)|без\s+(плана|срока)|(?:(план|срок)\s*:?\s+(?:на\s+)?)?(\d{1,2}\.\d{1,2}(?:\.\d{4})?|\d{4}-\d{2}-\d{2}|${quickNamedDate})|([01]?\d|2[0-3]):([0-5]\d))(?=\s|$)`,'giu');
function taskSearch(query,dates){
  var today=T(),checks=[];
  var words=query.toLowerCase().replace(/\s+/g,' ').replace(searchDatePattern,function(all,sep,key,relative,missing,field,date,hour,minute){
    var column=(key||field||missing||'').startsWith('план')?'due_date':'deadline_date';
    if(missing)checks.push(function(t){return !t[column];});
    else if(relative){
      if(/^прош/.test(relative)){
        if(key!=='срок')return all;
        checks.push(function(t){return !t.done&&t.deadline_date&&t.deadline_date<today;});
      }else{
        var target=addDays(today,['вчера','сегодня','завтра','послезавтра'].indexOf(relative)-1);
        checks.push(function(t){return t[column]===target;});
      }
    }else if(hour){
      var time=pad(+hour)+':'+minute;
      checks.push(function(t){return (t.due_time||'').slice(0,5)===time||DAYPLAN.match(t,all);});
    }else{
      var parts=date.replace(/ года$/,'').split(/[.\s]+/);
      var month=quickMonths.indexOf(parts[1])+1||+parts[1];
      var suffix=parts.length===1?date:(parts[2]||'')+'-'+pad(month)+'-'+pad(+parts[0]);
      checks.push(function(t){
        if(field)return (t[column]||'').endsWith(suffix);
        return (t.due_date||'').endsWith(suffix)||(t.deadline_date||'').endsWith(suffix)||DAYPLAN.match(t,date);
      });
    }
    return ' ';
  }).trim();
  return function(t){return checks.every(function(check){return check(t);})&&(!words||(dates?deadlineMatches(t,words,dates):DAYPLAN.match(t,words)));};
}
// Check one candidate at a time; the result never authorizes a batch move.
function carryFit(day,eligible){
  eligible=eligible||ownCarry;
  var limits=dayLimits(day),clock=nowHM(),cache=new Map(),others;
  if(day!==T()||!limits||+limits.available<=+limits.rest||PlanBudget.error||PlanBudget.calendarError||!DAYPLAN.deadlineFit)return function(){return false;};
  return function(t){
    if(!eligible(t,day)||!DAYPLAN.minutes(t.estimate_min,1)||stepMismatch(t,t.estimate_min))return false;
    if(others===undefined){
      others=myTasks().filter(function(x){
        return !x.done&&!hiddenTask(x)&&(x.due_date===day||x.deadline_date&&x.deadline_date<=day);
      });
      if(others.some(function(x){return stepMismatch(x,x.estimate_min);}))others=null;
    }
    if(others===null)return false;
    var key=JSON.stringify([t.estimate_min,t.due_time,t.deadline_date===day?t.id:null]);
    if(!cache.has(key))cache.set(key,DAYPLAN.deadlineFit(t,others,day,limits,clock));
    return cache.get(key);
  };
}
function recentFit(day){
  var slot=currentWindow(day,nowHM());
  var check=carryFit(day,function(t){
    return t&&t.owner===ME&&!t.assignee&&!t.list_id&&!t.done&&!t.archived_at&&!t.due_date&&mineVisible(t)&&
      !t.due_time&&!t.remind_at?.length&&!(+t.remind_every>0)&&(!t.recur||t.recur==='none')&&
      (!t.deadline_date||t.deadline_date>=day)&&(!slot||t.estimate_min<=slot.minutes);
  });
  return function(t){
    var fit=check(t);
    if(!fit)return null;
    return {signature:JSON.stringify([day,t.action_revision,t.deadline_date,t.estimate_min,fit.known,fit.capacity,fit.rest,slot?.minutes]),
      text:'По оценкам с этой задачей: '+fit.known+' из '+fit.capacity+' мин. Отдых: '+fit.rest+' мин.'+
        (slot?' Выбранное окно: '+slot.minutes+' мин.':'')};
  };
}
function inboxDayOffer(t,day){
  if(!inboxCandidate(t)||!canEstimate(t)||!asDay(day)||day!==T()||t.due_time||t.remind_at?.length||+t.remind_every>0||
     !DAYPLAN.minutes(t.estimate_min,1)||t.deadline_date&&!asDay(t.deadline_date)||!DAYPLAN.deadlineFit)return null;
  var now=recentFit(day)(t);
  if(now)return {day:day,signature:now.signature,text:now.text};
  if(!window.GROWTH?.data()?.ok||!GROWTH.linkInbox)return null;
  var target=inboxTarget(t),fit=moveSuggestion(t,null,target).fit;
  if(!fit||fit.day<=day)return null;
  return {day:fit.day,signature:JSON.stringify([day,fit,target?.goal]),
    text:'По оценкам: '+reliefFitLabel(fit)+(target?' · ориентир цели: '+deadlineDate(target.target):'')+'.'};
}
function inboxDayHint(t,day){
  if(!inboxCandidate(t)||!canEstimate(t))return '';
  if(t.due_time||t.remind_at?.length||+t.remind_every>0)return 'При выборе дня проверь время и напоминания.';
  if(stepMismatch(t,t.estimate_min))return stepMismatch(t,t.estimate_min);
  if(!dayLimits(day)&&!PlanBudget.error&&!PlanBudget.calendarError&&!t.deadline_date&&t.estimate_min!=null)return '';
  return recentPlanHint(t,day);
}
function recentPlanHint(t,day){
  var limits=dayLimits(day),n=DAYPLAN.minutes(t.estimate_min,1),slot=currentWindow(day,nowHM());
  if(t.deadline_date&&t.deadline_date<day)return 'Срок прошёл. При выборе дня он не изменится.';
  if(PlanBudget.error||PlanBudget.calendarError)return 'Не удалось проверить доступное время на сегодня.';
  if(limits&&+limits.available===+limits.rest)return 'Сегодня на задачи выделено 0 мин. Можно оставить дело во входящих.';
  if(n===null)return 'Без оценки длительности нельзя проверить, поместится ли дело сегодня.';
  if(!limits)return 'Доступное время на сегодня не задано.';
  if(slot&&n>slot.minutes)return 'В выбранном окне '+slot.minutes+' мин. По оценке не хватает '+(n-slot.minutes)+' мин.';
  var other=myTasks().filter(function(row){return row.id!==t.id&&!hiddenTask(row);});
  var preview=DAYPLAN.budgetPreview(other,day,day,limits),plan=preview.plan;
  if(preview.outsideRows.length)return 'Вне плана есть другие задачи со сроком сегодня или раньше: '+preview.outsideRows.length+'.';
  if(plan.unknown)return 'В плане на сегодня без оценки: '+plan.unknown+'. Свободное время пока неизвестно.';
  var gap=plan.known+n-plan.capacity;
  if(gap>0)return 'С этим делом не хватает '+gap+' мин по оценкам. На отдых отложено '+plan.rest+' мин.';
  return 'Не удалось подтвердить, что дело поместится сегодня. Можно выбрать другой день.';
}
function carryTodayOffer(t,day){
  if(!t||t.due_time||t.remind_at?.length||+t.remind_every>0||t.status==='pending'||t.status==='archived'||!canEstimate(t))return null;
  var fit=carryFit(day)(t);
  if(!fit)return null;
  return {signature:JSON.stringify([day,t.action_revision,t.due_date,t.deadline_date,t.estimate_min,fit.known,fit.capacity,fit.rest]),
    text:'С этим делом: '+fit.known+' из '+fit.capacity+' мин на задачи. Отдых: '+fit.rest+' мин.'};
}
function agedPlans(day){
  var cutoff=addDays(day,-7);
  return function(t){return t.due_date<=cutoff&&asDay(t.due_date);};
}
function carryDeadlineScope(key){return key==='soon'||!!key&&key.startsWith('soon:');}
function pastPlanOrder(a,b){return String(a.deadline_date||'9').localeCompare(b.deadline_date||'9');}
function carryPlanDate(key){return key?.startsWith('plan:')?key.slice(5):'';}
// Keep the original search and dates, not new arrivals from a sync.
function keepCarryRoute(list,previous){
  var plan=!!carryPlanDate(list.scope);
  if(!plan&&!list.scope?.startsWith('soon:'))return;
  var date=list.scope.slice(5),route=list.dateRoute;
  if(!previous||route?.states.get(date)!==previous){
    var groups=new Map(),match=taskSearch(list.query);
    list.items.forEach(function(t){
      var key=plan?t.due_date:t.deadline_date;
      if(!match(t)||!(plan?asDay(key)&&key<list.day:carryMatch(t,'soon',list.day)))return;
      if(!groups.has(key))groups.set(key,new Set());
      groups.get(key).add(t.id);
    });
    route=list.dateRoute={plan:plan,groups:groups,states:new Map(),query:list.query,batch:!!list.review.queue};
  }
  route.states.set(date,list.review);
}
function carryRouteChoice(list,back){
  var route=list?.dateRoute,date=list?.scope?.slice(5);
  if(!route||!list.review||list.day!==T()||list.query!==route.query||route.states.get(date)!==list.review)return null;
  if(back){
    var prior=Array.from(route.states.keys()).filter(function(d){return route.plan?d>date:d<date;}).sort();
    prior=route.plan?prior[0]:prior.pop();
    return prior?{date:prior}:null;
  }
  var match=taskSearch(list.query),dates=Array.from(route.groups.keys()).filter(function(d){return route.plan?d<date:d>date;}).sort();
  if(route.plan)dates.reverse();
  for(var d of dates){
    var ids=route.groups.get(d);
    var rows=list.items.filter(function(t){return ids.has(t.id)&&(route.plan?t.due_date:t.deadline_date)===d&&(!t.deadline_date||t.deadline_date>list.day)&&!t.done&&!t.archived_at&&t.due_date&&t.due_date<list.day&&!hiddenTask(t)&&match(t);});
    if(rows.length)return {date:d,rows:route.plan?rows.sort(pastPlanOrder):rows};
  }
  return null;
}
function carryRouteButton(list,back){
  var option=carryRouteChoice(list,back);
  if(!option)return '';
  return '<button type="button" class="'+(back?'link':'btn2')+'" data-a="carryRoute" data-v="'+option.date+'" data-dir="'+(back?'back':'next')+'">'+
    (list.dateRoute.plan?(back?'Назад к плану: ':'Более ранний план: '):(back?'Назад к сроку: ':'Следующий срок: '))+deadlineDate(option.date)+(back?'':' · задач: '+option.rows.length)+'</button>';
}
function carryLoadFacts(group){
  var known=0,unknown=0;
  group.forEach(function(t){
    var n=DAYPLAN.minutes(t.estimate_min,1);
    if(n===null||stepMismatch(t,n))unknown++;else known+=n;
  });
  return 'Задач: '+group.length+(known?' · по оценкам '+(unknown?'минимум ':'')+known+' мин':'')+
    (unknown?' · без точной оценки: '+unknown:'');
}
function pastPlanChoice(rows,fitting){
  var fits=new Set(fitting);
  return rows.find(function(t){return fits.has(t)&&!t.due_time&&!t.remind_at?.length&&!(+t.remind_every>0);});
}
function pastPlanSummary(list,rows,fitting){
  if(!carryPlanDate(list.scope)||!rows.length)return '';
  var first=pastPlanChoice(rows,fitting),offer=first&&first!==rows[0]&&carryTodayOffer(first,list.day);
  return '<p class="gh" role="status" data-past-load>'+carryLoadFacts(rows)+
    (rows[0].deadline_date?' · ближайший срок: '+deadlineDate(rows[0].deadline_date):'')+'</p>'+
    (offer?'<button type="button" class="btn2" data-a="carryStartFit" data-id="'+esc(first.id)+'" data-v="'+esc(offer.signature)+'">'+
      'Начать с «'+esc(Array.from(first.title||'').slice(0,44).join('')+(Array.from(first.title||'').length>44?'…':''))+'» · '+esc(first.estimate_min)+' мин на сегодня</button>':'');
}
function carryDeadlinePanel(list,rows){
  if(!carryDeadlineScope(list.scope))return '';
  var exact=list.scope.slice(5),date=exact||rows[0]?.deadline_date;
  if(!date)return '';
  var group=rows.filter(function(t){return t.deadline_date===date;});
  var title=(exact?'Срок: ':'Ближайший срок: ')+deadlineDate(date)+(date===addDays(list.day,1)?' · завтра':'');
  var facts=carryLoadFacts(group);
  var toggle=exact||rows.length>group.length?'<button type="button" class="btn2" data-a="carryDeadline" data-v="'+date+'" aria-pressed="'+!!exact+'">'+
    (exact?'Все сроки на 7 дней':'Только к этому сроку')+'</button>':'';
  return '<div data-carry-deadline><p class="gh" role="status"><b>'+esc(title)+'</b> · '+facts+'</p>'+toggle+'</div>';
}
function carryFocusKey(key){
  return key?.startsWith('focusFit:')?'focus:'+key.slice(9):key?.startsWith('focus:')?key:'';
}
function carryTimeScope(key){return key==='fit'||!!carryPlanDate(key)||carryDeadlineScope(key)||!!carryFocusKey(key);}
function carryGoalEmpty(list){
  var key=carryFocusKey(list.scope),goal=window.CYCLE?.dayFocus?.();
  if(!goal||key!=='focus:'+goal.id)return {key:'',text:'Цель дня изменилась.'};
  var all=list.items.filter(carryGoalTest(key)),matches=list.query?all.filter(taskSearch(list.query)):all;
  if(!all.length)return {key:'',text:'В прошлых планах больше нет дел этой цели.'};
  if(!matches.length)return {key:key,text:'По этому запросу нет дел цели. Измени поиск или очисти его.'};
  if(matches.some(carryFit(list.day)))return {key:key,text:'Разбор этой группы закончен. В списке есть другие подходящие дела цели.'};
  var unknown=matches.filter(function(t){return !DAYPLAN.minutes(t.estimate_min,1);}).length;
  var limits=dayLimits(list.day),text='Не удалось подтвердить, что ещё одно дело цели поместится сегодня.';
  if(PlanBudget.error||PlanBudget.calendarError||!limits)text='Доступное время на сегодня не подтверждено.';
  else if(+limits.available===+limits.rest)text='Всё доступное время оставлено на отдых.';
  else if(unknown===matches.length)text='У оставшихся дел цели нет оценки времени.';
  else if(unknown)text+=' Без оценки времени: '+unknown+'.';
  return {key:key,text:text};
}
function carryGoalFitPanel(list,rows,fitting){
  var key=carryFocusKey(list.scope);
  if(!key)return '';
  var active=list.scope!==key,ids=new Set(fitting.map(function(t){return t.id;}));
  var n=rows.filter(function(t){return ids.has(t.id);}).length;
  if(!active&&(!n||n===rows.length))return '';
  return '<button type="button" class="fchip'+(active?' on':'')+'" data-a="carryGoalFit" data-v="'+esc(list.scope)+'" aria-pressed="'+active+'">'+
    (active?'✓ По времени · '+n+' · Снять отбор':'По времени на сегодня · '+n)+'</button>';
}
function carryGoalTest(key){
  key=carryFocusKey(key);
  var goal=window.CYCLE?.dayFocus?.();
  if(!goal||key!=='focus:'+goal.id)return function(){return false;};
  var ids=new Set(goal.link_task_ids);
  return function(t){return ids.has(t.id)&&goalOrigins('task',t).some(function(ref){return ref.goal.id===goal.id;});};
}
function carryGoalLabel(key){
  key=carryFocusKey(key);if(!key)return '';
  var goal=window.CYCLE?.dayFocus?.();
  return '<p class="gh" data-carry-goal>'+(goal&&key==='focus:'+goal.id?'Цель дня: '+esc(goal.title):'Цель дня изменилась. Выбери «Все», чтобы обновить отбор.')+'</p>';
}
function carryMatch(t,key,day,fit){
  if(carryPlanDate(key))return t.due_date===carryPlanDate(key)&&t.due_date<day;
  if(carryFocusKey(key))return carryGoalTest(key)(t)&&(!key.startsWith('focusFit:')||!!(fit||carryFit(day))(t));
  if(key&&key.startsWith('soon:'))return t.deadline_date===key.slice(5)&&carryMatch(t,'soon',day);
  if(key==='aged')return agedPlans(day)(t);
  if(key==='unrated')return t.estimate_min==null;
  if(key==='fit')return (fit||carryFit(day))(t);
  if(key==='priority')return DAYPLAN.priority(t)>0;
  if(key==='soon')return !!t.deadline_date&&t.deadline_date>day&&t.deadline_date<=addDays(day,7);
  if(key==='short'){
    var n=DAYPLAN.actionMinutes?.(t);
    return n!=null&&n<=15;
  }
  return true;
}
function foldMatches(list){
  var rows=list.query?list.items.filter(taskSearch(list.query)):list.items;
  return carrySelection(list,rows);
}
function carrySelection(list,base,fitting){
  if(!list.scope)return base;
  if(carryFocusKey(list.scope)){
    var pool=list.scope.startsWith('focusFit:')?fitting||base.filter(carryFit(list.day)):base;
    return pool.filter(carryGoalTest(list.scope));
  }
  if(list.scope==='fit')return fitting||base.filter(carryFit(list.day));
  var rows=base.filter(list.scope==='aged'?agedPlans(list.day):function(t){return carryMatch(t,list.scope,list.day);});
  if(carryPlanDate(list.scope))rows.sort(pastPlanOrder);
  if(list.scope==='soon')rows.sort(function(a,b){return a.deadline_date.localeCompare(b.deadline_date);});
  if(list.scope==='aged')rows.sort(function(a,b){
    return (list.byDeadline&&String(a.deadline_date||'9').localeCompare(b.deadline_date||'9'))||
      a.due_date.localeCompare(b.due_date);
  });
  return rows;
}
function agedOrder(list,rows){
  if(list.scope!=='aged'||!rows.length)return '';
  var nearest='';
  rows.forEach(function(t){if(t.deadline_date&&(!nearest||t.deadline_date<nearest))nearest=t.deadline_date;});
  var text=list.byDeadline&&nearest?'Сначала ближайшие сроки.':'Сначала самые давние планы.';
  return '<div class="day-actions" data-aged-order><span class="gh">'+text+
    (nearest?' Ближайший срок: '+deadlineDate(nearest)+'.':' Без крайних сроков.')+'</span>'+
    (rows.length>1&&(nearest||list.byDeadline)?'<button type="button" class="btn2" data-a="carryOrder">'+
      (list.byDeadline?'По дню плана':'По сроку')+'</button>':'')+'</div>';
}
function carryPlanPicker(list,base){
  var date=carryPlanDate(list.scope);
  if(!date&&(list.scope||list.items.length<=8))return '';
  var counts=new Map();
  base.forEach(function(t){
    if(asDay(t.due_date)&&t.due_date<list.day)counts.set(t.due_date,(counts.get(t.due_date)||0)+1);
  });
  if(!date&&counts.size<2)return '';
  if(date&&!counts.has(date))counts.set(date,0);
  var yesterday=addDays(list.day,-1);
  return '<select class="fld" data-past-plan aria-label="День прошлого плана"><option value="">Все дни плана · '+base.length+'</option>'+
    Array.from(counts.keys()).sort().reverse().map(function(day){
      return '<option value="'+esc(day)+'"'+(date===day?' selected':'')+'>'+(day===yesterday?'Вчера · ':'')+esc(deadlineDate(day))+' · задач: '+counts.get(day)+'</option>';
    }).join('')+'</select>';
}
document.addEventListener('change',function(e){
  var el=e.target;
  if(!el.matches?.('#carry-results [data-past-plan]')||!el.isConnected||UI.sheet)return;
  var list=dayFoldState().carryList,day=el.value,box=document.getElementById('carry-results');
  if(!list||list.review||list.day!==T()||staleDayAction())return;
  var match=taskSearch(list.query);
  if(day&&(!asDay(day)||day>=list.day||!list.items.some(function(t){return t.due_date===day&&match(t);}))){
    render();return;
  }
  list.scope=day?'plan:'+day:'';
  box.innerHTML=foldResults('carry',list);
  (box.querySelector('[data-past-plan]')||document.getElementById('carry-q')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
});
function carryFilters(list,rows,fitting,selected){
  var short=list.items.length<=8;
  if(short&&!list.scope){
    var soon=rows.filter(function(t){return carryMatch(t,'soon',list.day);});
    if(!soon.length||rows.length<2)return '';
    return '<button type="button" class="fchip" data-a="carryFilter" data-v="soon" aria-pressed="false">Срок в ближайшие 7 дней · '+soon.length+'</button>';
  }
  var goal=window.CYCLE?.dayFocus?.(),focusKey=carryFocusKey(list.scope)?list.scope:goal?'focus:'+goal.id:'';
  var buttons=[['','Все'],[focusKey||null,'Цель дня'],['priority','Важные'],['soon','Срок в ближайшие 7 дней'],['short','До 15 мин'],['fit','Вместится сегодня'],['unrated','Без оценки'],['aged','План: 7+ дней назад']].map(function(pair){
    var key=pair[0],active=(list.scope||'')===key;
    if(key===null||short&&key&&key!=='soon'&&!active)return '';
    if(key==='soon'&&list.scope?.startsWith('soon:'))return '';
    var n=active?selected.length:key&&key===focusKey?rows.filter(carryGoalTest(key)).length:key==='aged'?rows.filter(agedPlans(list.day)).length:key==='fit'?fitting.length:key?rows.filter(function(t){return carryMatch(t,key,list.day);}).length:rows.length;
    return key&&!active&&(!n||key!=='fit'&&key!=='aged'&&key!=='soon'&&n===rows.length)?'':'<button type="button" class="fchip'+(active?' on':'')+'" data-a="carryFilter" data-v="'+esc(key)+'" aria-pressed="'+active+'">'+(active?'✓ ':'')+pair[1]+' · '+n+'</button>';
  });
  return list.scope||buttons.slice(1).some(Boolean)?'<div class="day-actions" role="group" aria-label="Отбор прошлых планов">'+buttons.join('')+'</div>':'';
}
function carryPlanCurrent(s,t){
  if(!s?.carryCheck)return true;
  if(!document.getElementById('carry-results'))return false;
  var check=s.carryCheck,list=dayFoldState().carryList;
  return !!(t&&list?.review===check.review&&list.day===T()&&list.review.current===t.id&&
    check.rev===(t.action_revision||'')&&ownCarry(t,list.day)&&list.review.ids.has(t.id)&&
    !list.review.skipped.has(t.id)&&carryMatch(t,list.scope,list.day)&&taskSearch(list.query)(t));
}
function carryScope(el){
  if(el?.closest('#inbox-results'))return PlanBudget.inboxList;
  return el?.closest('#carry-results')?dayFoldState().carryList:PlanBudget;
}
function reviewRoot(scope){
  return scope===PlanBudget?'.day-review:not([data-found])':scope.inbox?'#inbox-results .day-review':'#carry-results .day-review';
}
function refreshReview(scope,closing,batch){
  if(scope===PlanBudget)render();
  else if(scope.inbox){
    document.getElementById('inbox-results').innerHTML=inboxResults(personalInbox());
    var recent=document.getElementById('recent-list-link');if(recent)recent.innerHTML=recentInboxButton();
  }
  else document.getElementById('carry-results').innerHTML=foldResults('carry',scope);
  var root=reviewRoot(scope);
  var target=document.querySelector(root+(closing?' [data-a="carryStart"]':' h2,'+root+' [data-a="carryBack"]'));
  if(!closing&&!target&&scope!==PlanBudget&&!scope.inbox)target=document.querySelector(root+' [data-a="carryRoute"],'+root+' [data-a="carryClose"]');
  if(closing&&batch)target=document.querySelector('#carry-results [data-a="carryBatch"]')||target||document.querySelector('#carry-results [data-a="open"]');
  if(!target&&closing&&scope.inbox)target=document.getElementById('inbox-q')||document.querySelector('#inbox-results [data-a="open"]')||document.getElementById('qin');
  if(!target&&closing&&scope!==PlanBudget)target=document.querySelector('#carry-results [data-a="carryFilter"][aria-pressed="true"]')||document.getElementById('clear-carry-q');
  target?.focus({preventScroll:true});
  if(scope===PlanBudget&&scope.review?.single)target?.closest('.day-review')?.scrollIntoView?.({block:'start'});
  if(scope===PlanBudget||!target)return;
  if(closing&&Number.isFinite(scope.returnTop)){
    var sc=listScroller(target.closest('.main'),isPC());
    if(sc)sc.scrollTop+=target.getBoundingClientRect().top-scope.returnTop;
  }
  target.scrollIntoView?.({block:'nearest'});
}
function inboxReviewTask(t,scope){
  var state=scope?.review;
  return !!(UI.view==='inbox'&&scope?.inbox&&state&&state.day===T()&&scope.query===UI.inboxQuery.trim()&&
    t&&t.owner===ME&&!t.assignee&&!t.list_id&&!t.done&&!t.archived_at&&!t.due_date&&mineVisible(t)&&
    t.status!=='pending'&&t.status!=='archived'&&state.ids.has(t.id)&&!state.skipped.has(t.id)&&
    state.current===t.id&&inboxMatches(t,scope.filter,scope)&&(!scope.query||taskSearch(scope.query)(t)));
}
function inboxTarget(t,project){
  if(!inboxCandidate(t)||t.recur&&t.recur!=='none')return null;
  return earlierGoal(t,project);
}
function earlierGoal(t,project){
  var today=T(),goals=inboxGoals().filter(function(g){
    return (g.link_task_ids?.includes(t.id)||project&&g.link_list_ids?.includes(project.id))&&asDay(g.due_day)&&g.due_day>=today;
  }).sort(function(a,b){return a.due_day.localeCompare(b.due_day)||a.id.localeCompare(b.id);});
  var first=goals[0];
  return first?{goal:first.id,title:first.title,target:first.due_day,day:today,nearest:goals.length>1}:null;
}
function moveGoalCurrent(s,t){
  return s.inboxTarget===undefined||sameValue(s.inboxTarget,s.earlierChoice?.calendar&&t?earlierGoal(t,listOf(t)):inboxTarget(t,s.project));
}
function inboxPlanCurrent(s,t,checkedTarget){
  if(s?.earlierChoice&&!deadlineEarlierCurrent(s.earlierChoice,t))return false;
  if(!checkedTarget&&s&&!moveGoalCurrent(s,t))return false;
  var scope=PlanBudget.inboxList;
  return !s?.inboxCheck||UI.view==='inbox'&&scope?.review===s.inboxCheck.review&&
    inboxReviewTask(t,scope)&&s.inboxCheck.revision===(t.action_revision||'');
}
// A single interruption point per tab, not a copy of tasks, search or proposed dates.
function carryBreakKey(){return 'zadachi-carry-break:'+ME;}
function readCarryBreak(day){
  if(!ME)return null;
  try{
    var raw=sessionStorage.getItem(carryBreakKey());
    if(!raw)return null;
    var b=JSON.parse(raw);
    if((b?.day===day||b?.day===addDays(day,-1))&&typeof b.range==='string'&&/^\d{1,9}–\d{1,9}$/.test(b.range)&&
       Array.isArray(b.left)&&Array.isArray(b.later)){
      var ids=b.left.concat(b.later),ends=b.range.split('–').map(Number);
      if(Number.isInteger(b.group)&&b.group>=0&&b.group<=b.left.length&&Number.isInteger(b.back)&&
         b.back>=0&&b.back<=b.later.length&&b.group+b.back<=5&&ends[0]>0&&ids.length&&ids.length<=ends[1]-ends[0]+1&&ids.every(id=>typeof id==='string'&&id&&id.length<=128)&&
         new Set(ids).size===ids.length)return b;
    }
    sessionStorage.removeItem(carryBreakKey());
  }catch(e){}
  return null;
}
function saveCarryBreak(list,rows){
  var state=list.review;
  if(!state?.range||state.day!==T()||!ME)return;
  var left=nextCarryGroup(rows,[...state.ids].filter(id=>!state.skipped.has(id)).concat(state.queue));
  var first=left.indexOf(state.current);
  if(first>0)left.unshift(left.splice(first,1)[0]);
  var later=carryDeferred(rows,state);
  var group=left.filter(id=>state.ids.has(id)).length,back=later.filter(id=>state.skipped.has(id)).length;
  var b=left.length||later.length?{day:list.day,range:state.range,left:left,later:later,group:group,back:back}:null;
  var raw=JSON.stringify(b);
  if(list.savedBreak===raw)return;
  list.savedBreak=raw;
  list.recovery=!left.length?b:null;
  try{
    if(b)sessionStorage.setItem(carryBreakKey(),raw);
    else sessionStorage.removeItem(carryBreakKey());
  }catch(e){} // The live queue remains usable.
}
function carryBreakRows(list,rows){
  var b=list.recovery;
  if(!b||list.day!==T()||list.scope||list.query.trim()||list.review)return null;
  var left=nextCarryGroup(rows,b.left),later=nextCarryGroup(rows,b.later);
  return left.length||later.length?{left:left,later:later}:null;
}
function carryBreakControls(list,rows){
  var items=carryBreakRows(list,rows);
  if(!items)return '';
  var b=list.recovery,old=b.day!==list.day;
  var label=items.left.length?'Продолжить разбор · осталось '+items.left.length:'Вернуться к пропущенным · '+items.later.length;
  return '<div data-carry-break><p class="gh">'+(old?'Вчерашний разбор · сроки и план проверены заново':'Исходные строки '+b.range)+
    '</p><button class="btn2" type="button" data-a="carryBreakResume">'+label+'</button>'+
    '<button class="link" type="button" data-a="carryBreakForget">Убрать закладку</button></div>';
}
function pauseCarryRange(list){
  var state=list?.review;
  if(!state?.range||state.day!==T())return;
  var saved=list.pausedRanges||(list.pausedRanges=new Map());
  saved.delete(state.range);
  if(carryRangeRemaining(list.items,state))saved.set(state.range,state);
}
function pausedRangeControls(list,rows){
  if(!list.pausedRanges?.size)return '';
  var ids=new Set(rows.map(t=>t.id)),buttons=[];
  Array.from(list.pausedRanges.values()).reverse().forEach(function(state){
    var remaining=carryRangeRemaining(ids,state);
    if(remaining)buttons.push('<button type="button" class="btn2" data-a="carryBatch" data-v="resume" data-id="'+state.range+'">Продолжить разбор · строки '+state.range+' · осталось: '+remaining+'</button>');
  });
  return (buttons[0]||'')+(buttons.length>1?'<details><summary>Другие незаконченные разборы · '+(buttons.length-1)+'</summary>'+buttons.slice(1).join('')+'</details>':'');
}
function carryRangeRemaining(rows,state){
  if(!state?.range||state.day!==T())return 0;
  var ids=Array.from(state.ids).filter(id=>!state.skipped.has(id)).concat(state.queue);
  var available=rows instanceof Set?rows:new Set(rows.map(t=>t.id));
  return ids.filter(id=>available.has(id)).length;
}
function carryDeferred(rows,state){
  var ids=(state.deferred||[]).concat(Array.from(state.skipped));
  return nextCarryGroup(rows,ids);
}
function nextCarryGroup(rows,queue){
  var visible=new Set(rows.map(function(t){return t.id;}));
  return queue.filter(function(id){return visible.has(id);});
}
function carryUnplanKey(t,day){
  if(!ownCarry(t,day)||t.due_time||t.remind_at?.length||+t.remind_every>0||t.status==='pending'||t.status==='archived')return '';
  return JSON.stringify([day,t.id,t.action_revision,t.due_date,t.deadline_date,t.list_id]);
}
function carryReviewCurrent(scope,t){
  var state=scope?.review;
  return !!(state&&state.day===T()&&ownCarry(t,state.day)&&state.current===t.id&&!state.skipped.has(t.id)&&
    (scope===PlanBudget?(!state.single||state.single===t.id&&state.deadline===t.deadline_date):scope.day===state.day&&state.ids.has(t.id)&&taskSearch(scope.query)(t)&&carryMatch(t,scope.scope,state.day)));
}
function inboxStepChoice(t,query){
  var first=DAYPLAN.firstIncomplete(t),normal={step:first,label:'Следующий шаг:'};
  if(!query||!t.subs?.length)return normal;
  var matches=taskSearch(query),probe={...t,subs:[]};
  if(matches(probe))return normal;
  var hits=t.subs.filter(function(s){probe.subs=[s];return matches(probe);});
  if(hits.length!==1)return {blocked:true,hits:hits,note:hits.length?'Найдено шагов: '+hits.length+'. Открой задачу и выбери нужный.':'Совпадение в нескольких шагах. Открой задачу для выбора.'};
  var hit=hits[0];
  if(hit.done)return {blocked:!!first,remaining:first,note:'Найденный шаг уже выполнен: '+hit.t};
  return hit===first?normal:{step:hit,label:'Найденный шаг:',found:true};
}
function reviewHitButtons(t,state,hits){
  if(!hits?.length)return '';
  var ids=new Set();
  for(var step of t.subs){
    if(!step.id||ids.has(step.id))return '';
    ids.add(step.id);
  }
  var ref=state.hitList,rev=t.action_revision||'',open=ref?.id===t.id&&ref.rev===rev;
  var attrs=' data-id="'+esc(t.id)+'" data-rev="'+esc(rev)+'"',limit=open?ref.limit:0;
  return '<div class="review-patterns" data-review-hits>'+
    '<button type="button" class="link" data-a="reviewHits"'+attrs+' aria-expanded="'+open+'">'+
      (open?'Свернуть совпадения':'Найдено шагов: '+hits.length+' · выбрать')+'</button>'+
    hits.slice(0,limit).map(function(s,index){
      return '<button type="button" class="btn2" data-a="reviewHit"'+attrs+' data-v="'+esc(s.id)+'" data-index="'+index+'">'+
        (s.done?'Открыть выполненный шаг':'Открыть шаг')+' · '+esc(s.t)+'</button>';
    }).join('')+(open&&hits.length>limit?'<button type="button" class="btn2" data-a="reviewHits" data-v="more"'+attrs+'>Ещё шаги · '+(hits.length-limit)+'</button>':'')+'</div>';
}
function reviewHitAction(v,id,el,event){
  if(UI.sheet||!el?.isConnected||event?.detail>1||staleDayAction())return;
  var list=carryScope(el),t=findTask(id);
  if(!list||!el.closest(reviewRoot(list))||!(list.inbox?inboxReviewTask(t,list):carryReviewCurrent(list,t))||
     !canEstimate(t)||el.dataset.rev!==(t.action_revision||''))return;
  var choice=inboxStepChoice(t,list.query),state=list.review;
  if(el.dataset.a==='reviewHits'){
    if(!choice.hits?.length)return;
    var ref=state.hitList,more=v==='more',open=ref?.id===id&&ref.rev===el.dataset.rev;
    if(more&&(!open||ref.limit>=choice.hits.length))return;
    var start=more?ref.limit:0;
    state.hitList=open&&!more?null:{id:id,rev:el.dataset.rev,limit:start+5};
    var box=el.closest('[data-review-hits]');
    if(!box)return;
    box.outerHTML=reviewHitButtons(t,state,choice.hits);
    var root=document.querySelector(reviewRoot(list)+' [data-review-hits]');
    (root?.querySelectorAll('[data-a="reviewHit"]')[start]||root?.querySelector('[data-a="reviewHits"]'))?.focus();
    return;
  }
  var step=el.dataset.a==='reviewRemaining'?choice.remaining:choice.hits?.[Number(el.dataset.index)];
  if(step&&step.id===v&&currentSubstep(t,v)===step)openTaskAtStep(id,step);
}
function inboxReviewDetails(t,list,state){
  if(!t.details)return '';
  var long=t.details.length>180,expanded=long&&state.detailsId===t.id;
  var text=!long||expanded?t.details:list.query?inboxExcerpt(t.details,list.query):t.details.slice(0,180)+'…';
  return '<p class="gh" style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(text)+'</p>'+
    (long?'<button type="button" class="link" data-a="inboxDetails" data-id="'+esc(t.id)+'" aria-expanded="'+expanded+'">'+(expanded?'Свернуть описание':'Описание целиком')+'</button>':'');
}
function inboxProjectCurrent(t,scope){
  if(scope.review)return inboxReviewTask(t,scope);
  if(scope.query!==UI.inboxQuery.trim()||scope.owner!==ME||scope.day!==T())return false;
  var rows=personalInbox();
  if(scope.query)rows=rows.filter(taskSearch(scope.query));
  var fit=scope.filter==='fits'&&recentFit(scope.day);
  if(scope.filter)rows=rows.filter(function(row){return inboxMatches(row,scope.filter,scope,fit);});
  return rows.length===1&&rows[0].id===t.id;
}
function carryStepResult(list){
  var saved=list.review?.stepResult,t=saved&&findTask(saved.id);
  if(!saved||list.day!==T()||!(list.inbox?inboxCandidate(t)&&list.filter===saved.filter:ownCarry(t,list.day))||
     !list.review.ids.has(t.id)||!canEstimate(t)||
     saved.rev!==(t.action_revision||'')||saved.query!==list.query||saved.scope!==list.scope||
     saved.plan!==t.due_date||saved.deadline!==t.deadline_date||!sameValue(saved.subs,t.subs))return null;
  var step=DAYPLAN.firstIncomplete(t);
  return step||saved.completed?{task:t,step:step}:null;
}
function rememberCarryResult(s,changed){
  var source=s.carrySource;
  if(!source?.list||s!==UI.sheet||s.epoch!==sessionEpoch)return;
  var list=dayFoldState().carryList,t=findTask(s.id);
  if(list?.review!==source.review||source.query!==list.query||source.scope!==list.scope||list.day!==T()||
     !ownCarry(t,list.day)||!sameValue(changed,t.subs)||source.plan!==t.due_date||source.deadline!==t.deadline_date)return;
  var lost=!taskSearch(list.query)(t);
  if(!lost&&carryMatch(t,list.scope,list.day))return;
  list.review.stepResult={id:t.id,rev:t.action_revision||'',subs:changed,query:list.query,scope:list.scope,
    plan:t.due_date,deadline:t.deadline_date,lost:lost};
  var box=document.getElementById('carry-results');
  if(box)box.innerHTML=foldResults('carry',list);
}
async function markReviewStep(list,t,step){
  if((list.inbox?list.filter:list.scope)!=='short')return markSubstep(t,step);
  var state=list.review,query=list.query,epoch=sessionEpoch,day=T(),id=t.id,plan=t.due_date,deadline=t.deadline_date;
  if(!await markSubstep(t,step)||epoch!==sessionEpoch||day!==T()||UI.sheet||list.review!==state||
     list!==(list.inbox?PlanBudget.inboxList:dayFoldState().carryList)||list.query!==query||
     !document.querySelector(reviewRoot(list))||!state.ids.has(id)||state.skipped.has(id))return;
  var task=findTask(id);
  if(!task||!canEstimate(task)||task.due_date!==plan||task.deadline_date!==deadline||!currentSubstep(task,step.id)?.done||
     (list.inbox?list.filter!=='short'||!inboxCandidate(task)||inboxMatches(task,'short',list):
       list.scope!=='short'||!ownCarry(task,day)||carryMatch(task,'short',day)))return;
  state.stepResult={id:id,rev:task.action_revision||'',subs:task.subs.map(function(s){return {...s};}),
    query:query,scope:list.scope,filter:list.filter,plan:plan,deadline:deadline,completed:step.t};
  refreshReview(list,false);
  return true;
}
function carryResultView(list,head,pending,more,deferred,items){
  var result=carryStepResult(list);
  if(!result){list.review.stepResult=null;return '';}
  var t=result.task,step=result.step,n=DAYPLAN.stepMinutes(step),saved=list.review.stepResult;
  var completed=saved.completed,skipped=items.some(function(item){return list.review.skipped.has(item.id);});
  var available=step&&currentSubstep(t,step.id)===step;
  return head+'<div data-carry-result'+(completed?' data-step-done':'')+'><h2 tabindex="-1">'+(completed?'Шаг выполнен':'Шаги сохранены')+'</h2>'+
    '<p class="day-next"><b>'+esc(t.title)+'</b></p>'+
    (completed?'<p class="gh">Готово: '+esc(completed)+'</p>':'')+
    '<p class="gh">'+(step?(completed?'Следующий шаг: ':'Первый шаг: ')+esc(step.t)+(n?' · '+n+' мин':''):
      (t.subs.every(function(s){return s.done;})?'Все шаги выполнены. ':'')+'Сама задача остаётся открытой.')+'</p>'+
    '<p class="gh" role="status">'+(completed?'Задача вышла из подборки «До 15 мин».':saved.lost?'Задача больше не совпадает с поиском.':'Задача больше не подходит под фильтр.')+
    (list.inbox?' Задача осталась во входящих.':' День плана и срок не изменились.')+'</p><div class="day-actions">'+
    '<button type="button" class="btn2" data-a="carryResultOpen" data-id="'+esc(t.id)+'">'+(available?(completed?'К следующему шагу':'К первому шагу'):'Открыть задачу')+'</button>'+
    (pending.length||more.length||deferred.length||skipped?'<button type="button" class="btn" data-a="carryResultNext">'+(pending.length?'Продолжить разбор · '+pending.length:more.length?'К итогам группы':'К пропущенным')+'</button>':'')+
    '<button type="button" class="btn2" data-a="carryClose">К списку</button></div></div></section>';
}
function carryGoalLink(t,today){
  if(!ownCarry(t,today))return '';
  var refs=goalOrigins('task',t).filter(function(ref){return ref.goal.status==='active';});
  if(!refs.length)return '';
  var focus=window.CYCLE?.dayFocus?.()?.id,ref=refs.find(function(r){return r.goal.id===focus;})||refs[0],g=ref.goal;
  var label=(focus===g.id?'Цель дня: ':'К цели: ')+g.title+(ref.stage?' · этап '+ref.stage:'')+habitMetricLabel(g);
  return '<button type="button" class="day-goal" data-a="sourceGoal" data-kind="carry" data-id="'+esc(t.id)+'" data-v="'+esc(g.id)+'" data-rev="'+esc(t.action_revision||'')+'">'+esc(label)+'</button>';
}
function nearestCarry(items,today){
  var end=addDays(today,7),best=null,count=0;
  items.forEach(function(t){
    if(!t.deadline_date||t.deadline_date<=today||t.deadline_date>end)return;
    if(!best||t.deadline_date<best.deadline_date){best=t;count=1;}
    else if(t.deadline_date===best.deadline_date)count++;
  });
  if(!best)return null;
  var date=best.deadline_date;
  return {task:best,count:count,label:'Срок '+(date===addDays(today,1)?'завтра':deadlineDate(date))};
}
function carryPeers(items,state){
  var peers=items.filter(function(t){return t.deadline_date===state.deadline;});
  var i=peers.findIndex(function(t){return t.id===state.single;});
  return {index:i,count:peers.length,prev:peers[i-1],next:peers[i+1]};
}
function carryPeerNav(group,date){
  if(group.count<2)return '';
  function link(t,dir,label){
    return t?'<button type="button" class="link" data-a="carryPeer" data-id="'+esc(t.id)+'" data-v="'+dir+'" data-date="'+esc(date)+'">'+label+'</button>':'';
  }
  return '<div class="carry-peers">'+link(group.prev,'prev','Назад')+'<span>К этому сроку: '+(group.index+1)+' из '+group.count+'</span>'+link(group.next,'next','Дальше')+'</div>';
}
function carryEntry(items,today){
  var near=nearestCarry(items,today);
  return (near?'<button type="button" class="link carry-near" data-a="carryNearest" data-day="'+today+'" data-id="'+esc(near.task.id)+'" data-v="'+esc(near.task.deadline_date)+'">'+
    '<b>'+esc(near.label)+(near.count>1?' · дел: '+near.count:'')+'</b> · Из прошлых планов<span>'+esc(near.task.title)+'</span></button>':'')+
    '<button class="btn2" data-a="carryStart">Разобрать прошлые планы · '+items.length+'</button>';
}
function taskReview(items,today,list){
  var incoming=!!list?.inbox;
  var state=(list||PlanBudget).review,active=state&&state.day===today;
  if(!list&&active&&state.single){
    var single=items.find(function(t){return t.id===state.single&&t.deadline_date===state.deadline;});
    if(!single){PlanBudget.review=null;active=false;}
    else {var peers=carryPeers(items,state);items=[single];}
  }
  if(!items.length&&!list)return '';
  var batch=active&&state.queue,more=batch?nextCarryGroup(items,batch):[];
  var deferred=batch&&state.deferred?.length?carryDeferred(items,state):[];
  if(list&&active){
    state.current=null;
    items=items.filter(function(t){return state.ids.has(t.id);});
    if(state.range){
      var order=Array.from(state.ids);
      items.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    }
  }
  var pending=active?items.filter(function(t){return !state.skipped.has(t.id);}):items;
  var head=list?'<section class="day-review" data-found aria-label="Разбор найденных задач">':'<section class="day-review" aria-label="Разбор прошлых планов">';
  if(active&&state.range)head+='<p class="gh" data-range-review>Исходные строки '+state.range+' · осталось в подборке: '+(pending.length+more.length)+'</p>';
  if(active&&!incoming&&!pending.length&&(!list?.scope?.startsWith('focusFit:')||items.length))head+=carryGoalLabel(list?.scope);
  if(active&&list&&state.stepResult){
    var savedView=carryResultView(list,incoming?'<section class="day-review" data-found aria-label="Разбор личных входящих">':head,pending,more,deferred,items);
    if(savedView)return savedView;
  }
  if(active&&!incoming&&carryDeadlineScope(list?.scope))head+='<p class="gh">'+(list.scope==='soon'?'Сначала ближайшие сроки':'Срок: '+deadlineDate(list.scope.slice(5)))+'</p>';
  var nextDate='';
  if(active&&!incoming&&carryPlanDate(list?.scope))head+='<p class="gh">План на '+deadlineDate(carryPlanDate(list.scope))+' · сначала ближайшие сроки</p>';
  if(active&&!incoming&&(list?.scope?.startsWith('soon:')||carryPlanDate(list?.scope))){
    head+=carryRouteButton(list,true);
    if(!pending.length&&!more.length)nextDate=carryRouteButton(list,false);
  }
  if(active&&list?.scope==='aged')head+='<p class="gh">План 7 дней назад и раньше · '+(list.byDeadline?'по сроку':'сначала давние')+'</p>';
  if(incoming){
    head='<section class="day-review" data-found aria-label="Разбор личных входящих">';
    if(active&&!state.previous){
      var outside=list.items.filter(function(row){return !state.ids.has(row.id);});
      var urgent=outside.filter(function(row){return row.deadline_date&&row.deadline_date<=today;}).length;
      if(outside.length)head+='<p class="gh" role="status" data-inbox-outside>Вне разбора: '+outside.length+
        (urgent?' · срок сегодня или прошёл: '+urgent:'')+'. Видны в списке.</p>';
    }
    if(active&&!state.previous)head+=inboxOutsideDue(items,state,today);
    if(active&&state.previous)head+='<p class="gh">Входящие из последнего списка'+(state.rolled?' · новый день, план пересчитан':'')+'</p><button type="button" class="link" data-a="recentForget">Убрать ссылку на список</button>';
    if(active&&list.filter)head+='<p class="gh">Подборка: '+inboxFilters.find(function(pair){return pair[0]===list.filter;})[1]+'</p>';
    if(!active)return items.length>1||items.length&&(list.query||list.filter)?head+'<button type="button" class="btn2" data-a="carryStart">'+(list.query?'Разобрать найденное':list.filter?'Разобрать подборку':'Разобрать по одной')+' · '+items.length+'</button></section>':'';
    if(!items.length)return head+'<p role="status">'+(list.filter==='fits'?'В этой подборке больше ничего не помещается по оценкам. Остальные записи остаются во входящих.':'В этой подборке больше нет входящих.')+'</p><button class="btn2" data-a="carryClose">К списку</button></section>';
  }
  if(list&&!active)return items.length?head+'<button class="btn2" data-a="carryStart">Разобрать найденное · '+items.length+'</button></section>':'';
  if(list?.scope?.startsWith('focusFit:')&&!items.length&&!more.length&&!deferred.length){
    var empty=carryGoalEmpty(list);
    return head+'<p role="status">'+esc(empty.text)+'</p><div class="day-actions">'+
      '<button class="btn2" data-a="carryFilter" data-v="'+esc(empty.key)+'">'+(empty.key?'Снять отбор по времени':'Все прошлые планы')+'</button>'+
      '<button class="btn2" data-a="carryClose">К подборке</button></div></section>';
  }
  if(list?.scope==='fit'&&!items.length&&!more.length&&!deferred.length)return head+
    '<p role="status">Из этой подборки больше ничего не помещается в сегодняшний план по оценкам. Проверь другие дни или оставь всё как есть.</p>'+
    '<button type="button" class="btn2" data-a="carryFilter" data-v="">Снять отбор по времени</button> <button class="btn2" data-a="carryClose">К подборке</button></section>';
  if(list&&!items.length&&!batch)return head+'<p role="status">В этой подборке больше нет прошлых планов.</p>'+nextDate+'<button class="btn2" data-a="carryClose">К результатам поиска</button></section>';
  if(!active)return head+carryEntry(items,today)+'</section>';
  var fitRecent=incoming&&state.previous?recentFit(today):null;
  var t=pending.find(function(item){return item.id===state.returned;})||(fitRecent&&pending.find(fitRecent))||pending[0],available=new Set(items.map(function(item){return item.id;}));
  var last=Array.from(state.skipped).reverse().find(function(id){return available.has(id);});
  var back=last?'<button class="btn2" data-a="carryBack" data-id="'+esc(last)+'">Вернуть пропущенную</button>':'';
  var revisit=deferred.length>items.length?'<p class="gh" data-deferred-count>Осталось пропущенных в подборке: '+deferred.length+'.</p>':'';
  if(incoming&&state.previous){state.current=t?.id||null;pauseInboxReview(state);}
  if(!t&&batch)return head+'<h2 tabindex="-1">Группа просмотрена</h2>'+revisit+'<p class="gh">'+(items.length?'Пропущено в группе: '+items.length+'. Даты не изменены.':'В этой группе больше нет прошлых планов.')+'</p><div class="day-actions">'
    +(more.length?'<button class="btn" data-a="carryBatch" data-v="next">Дальше · '+Math.min(5,more.length)+' из '+more.length+'</button>':'')
    +(!more.length&&deferred.length>items.length?'<button class="btn2" data-a="carryDeferred">Разобрать пропущенные · '+deferred.length+'</button>':'')
    +nextDate+back+'<button class="btn2" data-a="carryClose">К списку</button></div></section>';
  if(!t)return head+'<p class="gh">Оставлено на потом: '+items.length+'. Даты не изменены.</p><div class="day-actions">'+nextDate+back+(items.length>1?'<button class="btn2" data-a="carryStart">Начать заново</button>':'')+'<button class="btn2" data-a="carryClose">Закрыть</button></div></section>';
  var id=esc(t.id),series=t.recur&&t.recur!=='none',shared=t.owner!==ME||!!t.assignee||isShared(listOf(t));
  var choice=inboxStepChoice(t,list?.query||''),step=choice.step,steps=t.subs||[],quick='';
  state.current=t.id;
  var unplan=!incoming&&carryUnplanKey(t,today);
  var offer=fitRecent?fitRecent(t):incoming?inboxDayOffer(t,today):(state.single||carryTimeScope(list?.scope))&&carryTodayOffer(t,today);
  var hint=incoming&&!offer?(fitRecent?recentPlanHint(t,today):inboxDayHint(t,today)):'';
  var planAction=fitRecent?'recentToday':incoming?'inboxPlanDay':'carryToday';
  var planLabel=offer?.day&&offer.day!==today?'В план · '+dayWord(offer.day):'В план на сегодня';
  var canMark=incoming?inboxReviewTask(t,list)&&!series:ownCarry(t,today);
  var hitList=canMark&&canEstimate(t)&&reviewHitButtons(t,state,choice.hits);
  if(canMark&&!choice.blocked&&(step?step.id&&steps.filter(function(x){return x.id===step.id;}).length===1:steps.every(function(x){return x.done;}))){
    quick='<button class="btn2" data-a="carryDone" data-id="'+id+'" data-v="'+esc(step?step.id:'')+'" data-rev="'+esc(t.action_revision||'')+'">'+
      (choice.found?'Выполнить найденный шаг':step?'Шаг сделан':'Сделано сегодня')+'</button>';
  }
  return head+'<div class="day-plan-head"><h2 tabindex="-1">'+(state.single?'Срок '+(state.deadline===addDays(today,1)?'завтра':esc(deadlineDate(state.deadline))):(batch?'В группе осталось: ':list?.query?'По поиску осталось: ':list?.scope?'В подборке осталось: ':'Осталось разобрать: ')+pending.length)+'</h2><button class="btn2" data-a="carryClose">Закрыть</button></div>'
    +(peers?carryPeerNav(peers,state.deadline):'')
    +'<div aria-live="polite"><p class="day-next"><b>'+esc(t.title)+'</b></p>'
    +(hitList||(choice.note?'<p class="gh">'+esc(choice.note)+'</p>':''))
    +(canMark&&choice.remaining&&currentSubstep(t,choice.remaining.id)===choice.remaining?
      '<button type="button" class="link" data-a="reviewRemaining" data-id="'+id+'" data-v="'+esc(choice.remaining.id)+'" data-rev="'+esc(t.action_revision||'')+'">Первый незавершённый шаг: '+esc(choice.remaining.t)+'</button>':'')
    +(canMark&&steps.length>1?'<p class="gh" data-review-steps>Выполнено шагов: '+steps.filter(function(s){return s.done;}).length+' из '+steps.length+'</p>':'')
    +(step?'<p class="gh"><b>'+choice.label+'</b> '+esc(step.t)+(DAYPLAN.stepMinutes?.(step)?' · '+step.estimate_min+' мин':'')+'</p>':'')
    +(!incoming&&carryBreakAllowed(list||PlanBudget,t)?'<button type="button" class="link" data-a="carryBreak" data-id="'+id+'" data-v="'+esc(step?.id||'')+'" data-rev="'+esc(t.action_revision||'')+'">'+(step?'Разбить шаг или добавить подготовку':'Наметить первый шаг')+'</button>':'')
    +(incoming||canMark?inboxReviewDetails(t,list||{},state):'')
    +'<p class="gh">'+(incoming?'Без плана':'Было в плане: '+deadlineDate(t.due_date)+(t.due_time?' · '+esc(t.due_time):''))
    +(t.deadline_date?(incoming&&t.deadline_date<today?' · Срок прошёл: ':' · Срок: ')+deadlineDate(t.deadline_date):' · Без срока')+(shared?' · Общая задача':'')
    +(DAYPLAN.priority(t)?' · '+['','Важно','Очень важно','Срочно'][DAYPLAN.priority(t)]:'')
    +(t.estimate_min?' · '+esc(t.estimate_min)+' мин':'')+'</p></div>'
    +(incoming?inboxReviewGoals(t,fitRecent?pending:null):carryGoalLink(t,today)||carryGoalLabel(list?.scope))
    +(offer?'<p class="gh" data-carry-load>'+esc(offer.text)+'</p>':hint?'<p class="gh" data-recent-hint>'+esc(hint)+'</p>':'')
    +'<div class="day-actions">'+(offer?'<button type="button" class="btn" data-a="'+planAction+'" data-id="'+id+'" data-v="'+esc(offer.signature)+'">'+esc(planLabel)+'</button>':'')+
    (incoming&&canMark&&canEstimate(t)&&t.estimate_min==null?'<button type="button" class="btn2" data-a="estimateOpen" data-v="recentInbox" data-id="'+id+'" data-rev="'+esc(t.action_revision||'')+'">Оценить время</button>':'')+
    '<button class="'+(offer?'btn2':'btn')+'" data-a="'+(shared?'open':'moveOpen')+'" data-id="'+id+'"'+(incoming||list&&canMark?' data-v="'+(incoming?'inboxReview':'carryReview')+'" data-rev="'+esc(t.action_revision||'')+'"':'')+'>'+(shared?'Открыть':series?'Расписание':'Выбрать день')+'</button>'
    +quick+(unplan?'<button type="button" class="btn2" data-a="carryUnplan" data-id="'+id+'" data-v="'+esc(unplan)+'">Убрать день плана</button>':'')
    +(!shared?'<button class="btn2" data-a="open" data-id="'+id+'">Открыть</button>':'')
    +(state.single?'':'<button class="btn2" data-a="carrySkip" data-id="'+id+'">Пропустить</button>')+back+'</div></section>';
}
function optionalGoalStep(goal,p){
  // Offer a choice only on an empty day. Never fill rest or replace a completed plan.
  if(!goal||p.next||p.capacity===0||p.done.length||p.carry.length)return null;
  var ids=new Set(goal.stageIds?.length?goal.stageIds:goal.link_task_ids);
  var candidates=myTasks().filter(function(t){
    if(!ids.has(t.id)||t.owner!==ME||t.done||t.due_date||t.due_time||hiddenTask(t)||
       t.archived_at||t.status==='archived'||t.status==='pending'||t.recur&&t.recur!=='none'||(t.remind_at||[]).length)return false;
    var n=DAYPLAN.minutes(t.estimate_min,1);
    return p.budget==null||n===null||n<=p.budget;
  });
  return candidates.sort(function(a,b){
    return Number(!a.estimate_min)-Number(!b.estimate_min)||DAYPLAN.priority(b)-DAYPLAN.priority(a)||
      String(a.deadline_date||'9').localeCompare(String(b.deadline_date||'9'))||sorter(a,b);
  })[0]||null;
}
// Native details toggles are asynchronous; a render can arrive before the event.
function dayFoldState(){
  if(PlanBudget.folds?.owner===ME)return PlanBudget.folds;
  var state=PlanBudget.folds={owner:ME,carry:false,done:false};
  try{
    var bits=localStorage.getItem('zadachi-day-folds:'+ME);
    state.carry=bits==='1'||bits==='3';state.done=bits==='2'||bits==='3';
  }catch(e){} // Still remember the choice in this session.
  return state;
}
function rememberDayFold(el){
  var state=el._dayFoldState,key=el.dataset.dayFold;
  if(!el.isConnected||!state||state!==PlanBudget.folds||state.owner!==ME||state[key]===el.open)return;
  state[key]=el.open;
  if(key!=='carry'&&key!=='done')return;
  try{localStorage.setItem('zadachi-day-folds:'+ME,String((state.carry?1:0)+(state.done?2:0)));}catch(e){}
}
var upcomingScopes=[['','Все'],['tomorrow','Срок завтра'],['missing','Без дня'],['late','План после срока'],['estimate','Уточнить время']];
function upcomingMatch(t,key,day){
  if(key==='tomorrow')return t.deadline_date===addDays(day,1);
  if(key==='missing')return !t.due_date;
  if(key==='late')return t.due_date>t.deadline_date;
  if(key==='estimate')return DAYPLAN.minutes(t.estimate_min,1)===null||!!stepMismatch(t,t.estimate_min);
  return true;
}
function upcomingFilters(list,base){
  if(list.items.length<=8&&!list.scope)return '';
  var buttons=upcomingScopes.map(function(pair){
    var key=pair[0],active=(list.scope||'')===key;
    var n=key?base.filter(function(t){return upcomingMatch(t,key,list.day);}).length:base.length;
    return key&&!active&&(!n||n===base.length)?'':'<button type="button" class="fchip'+(active?' on':'')+
      '" data-a="upcomingFilter" data-v="'+key+'" aria-pressed="'+active+'">'+(active?'✓ ':'')+pair[1]+' · '+n+'</button>';
  });
  return buttons.slice(1).some(Boolean)?'<div class="day-actions" role="group" aria-label="Проверка ближайших сроков">'+buttons.join('')+'</div>':'';
}
function upcomingDates(list,rows){
  var groups=new Map();
  rows.forEach(function(t){
    var d=t.deadline_date;
    if(!groups.has(d))groups.set(d,{count:0,mins:0,unknown:0});
    var group=groups.get(d),n=DAYPLAN.minutes(t.estimate_min,1);
    group.count++;
    if(n===null||stepMismatch(t,n))group.unknown++;else group.mins+=n;
  });
  function facts(g){
    return 'Задач: '+g.count+(g.mins?' · '+(g.unknown?'минимум ':'')+g.mins+' мин':'')+
      (g.unknown?' · без точной оценки: '+g.unknown:'');
  }
  if(list.byDate){
    var g=groups.get(list.byDate);
    return '<div data-upcoming-dates><p class="gh" role="status">Срок: '+deadlineDate(list.byDate)+' · '+
      (g?facts(g):'В этом отборе дел нет')+'</p><button class="btn2" type="button" data-a="upcomingDate" data-v="">Все даты</button></div>';
  }
  if(rows.length<2)return '';
  if(groups.size===1)return '<p data-upcoming-dates class="gh">Срок: '+deadlineDate(rows[0].deadline_date)+' · '+facts(groups.values().next().value)+'</p>';
  var choices=[];
  if(list.datesOpen)groups.forEach(function(g,d){
    choices.push('<button type="button" class="btn2" data-a="upcomingDate" data-v="'+esc(d)+'">'+
      deadlineDate(d)+' · '+facts(g)+'</button>');
  });
  return '<div data-upcoming-dates><button type="button" class="btn2" data-a="upcomingDate" data-v="toggle" aria-expanded="'+!!list.datesOpen+'">'+
    (list.datesOpen?'Свернуть даты':'По срокам · '+groups.size)+'</button>'+
    (list.datesOpen?'<p class="gh">Оценки дел в этом отборе, не нагрузка дня. Выбери срок.</p><div class="day-actions">'+choices.join('')+'</div>':'')+'</div>';
}
function upcomingGuard(t){
  if(!t||t.owner!==ME||t.assignee||t.done||t.archived_at||t.status==='archived'||t.status==='pending'||
    !mineVisible(t)||hiddenTask(t)||t.list_id&&!listOf(t)||isShared(listOf(t))||t.recur&&t.recur!=='none'||
    !asDay(t.deadline_date)||t.deadline_date<=T()||t.deadline_date>addDays(T(),7)||t.due_date&&t.due_date<=t.deadline_date)return '';
  return JSON.stringify([T(),t.id,t.action_revision,t.due_date,t.due_time,t.deadline_date,t.list_id]);
}
function upcomingRow(t,matches,query){
  var n=DAYPLAN.minutes(t.estimate_min,1),duration=n===null?'Без оценки':stepMismatch(t,n)||n+' мин';
  var id=esc(t.id),canPlan=upcomingGuard(t),gap=t.due_date?diff(t.due_date,t.deadline_date):0;
  var note=matches&&t.details&&!matches({...t,details:''})?'<span class="step-hit">Заметка: '+esc(inboxExcerpt(t.details,query))+'</span>':'';
  return '<div class="task"><button class="tb" data-a="open" data-id="'+id+'"><span class="tt">'+esc(t.title)+'</span>'+stepHit(t,matches)+note+
    '<span class="meta"><span>Срок: '+deadlineDate(t.deadline_date)+'</span><span>'+(t.due_date?'План позже: '+deadlineDate(t.due_date)+' · на '+gap+' '+plural(gap,'день','дня','дней'):'Без дня в плане')+'</span><span>'+esc(duration)+'</span></span></button>'+
    (canPlan?'<button class="btn2" data-a="moveOpen" data-v="upcoming" data-guard="'+esc(canPlan)+'" data-id="'+id+'" aria-label="Выбрать день: '+esc(t.title)+'">План</button>':'')+'</div>';
}
function upcomingPlans(tasks,today,option){
  var end=addDays(today,7);
  var list=tasks.filter(function(t){
    return !t.done&&t!==option&&t.deadline_date>today&&t.deadline_date<=end&&(!t.due_date||t.due_date>t.deadline_date);
  }).sort(function(a,b){return a.deadline_date.localeCompare(b.deadline_date)||sorter(a,b);});
  if(!list.length)return '';
  var nearest=list[0].deadline_date;
  return dayFold('upcoming','Проверить план · ближайший срок '+(nearest===addDays(today,1)?'завтра':deadlineDate(nearest)),list,'upcoming');
}
function refreshCarryWindow(){
  var single=PlanBudget.review?.single;
  if(single&&document.querySelector('.day-review:not([data-found])')){
    var add=document.querySelector('.day-review:not([data-found]) [data-a="carryToday"]');
    var item=findTask(single),offer=carryReviewCurrent(PlanBudget,item)&&carryTodayOffer(item,T());
    if((add?.dataset.v||'')!==(offer?.signature||'')){render();return;}
  }
  var box=document.getElementById('carry-results');
  if(!box?.parentElement.open)return;
  var list=dayFoldState().carryList;
  if(!list||list.day!==T()||list.fitClock===nowHM()||!carryTimeScope(list.scope)&&(list.review||list.items.length<=8))return;
  var before=list.fitIds,active=document.activeElement,focused=box.contains(active);
  var html=foldResults('carry',list);
  if(before===list.fitIds)return;
  box.innerHTML=html;
  if(focused){
    var same=Array.from(box.querySelectorAll('button[data-a]')).find(function(b){
      return b.dataset.a===active.dataset.a&&b.dataset.id===active.dataset.id&&b.dataset.v===active.dataset.v;
    });
    (active.matches('[data-past-plan]')&&box.querySelector('[data-past-plan]')||same||box.querySelector('h2,[data-a="carryFilter"][aria-pressed="true"],[data-a="carryClose"]')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
  }
}
// Store only the point of return. Search, filters and review actions stay in memory.
function carryBookmark(day){
  if(!ME)return '';
  var key='zadachi-carry-place:'+ME;
  try{
    var raw=localStorage.getItem(key);
    if(!raw)return '';
    var saved=JSON.parse(raw);
    if(saved?.day===day&&typeof saved.id==='string'&&saved.id.length<=128)return saved.id;
    localStorage.removeItem(key);
  }catch(e){}
  return '';
}
function setCarryPlace(list,id){
  if(!ME||list!==PlanBudget.folds?.carryList||list.day!==T()||PlanBudget.folds.owner!==ME)return;
  if(id&&(!list.items.some(t=>t.id===id)||list.items.length<=12&&!list.place))return;
  var old=list.place;
  list.place=id;
  var main=list.pages?.get('');
  if(main)delete main.anchor;
  // Other filters keep their independent in-session position.
  try{
    var key='zadachi-carry-place:'+ME;
    if(id)localStorage.setItem(key,JSON.stringify({day:list.day,id:id}));
    else if(carryBookmark(list.day)===old)localStorage.removeItem(key);
  }catch(e){} // The jump still works in this session if storage is unavailable.
}
function foldPage(list){
  var key=list.query.trim()?'searchPages':'pages';
  var pages=list[key]||(list[key]=new Map());
  var scope=list.scope==='aged'&&list.byDeadline?'aged-deadline':list.scope||'';
  if(list.byDate)scope+=':'+list.byDate;
  if(!pages.has(scope))pages.set(scope,{limit:12});
  return pages.get(scope);
}
// Search never silently changes the selected subset or the active review.
function outsideSearch(key,query,base,rows,dates){
  if(!query.trim()||base.length<=rows.length)return '';
  var n=base.length-rows.length;
  var text=rows.length?'Ещё совпадений вне отбора: '+n:'Совпадений нет в этом отборе. Вне отбора: '+n;
  var t=!rows.length&&n===1&&base[0],matches=t&&taskSearch(query,dates);
  var note=t&&t.details&&!matches({...t,details:''})?'<span class="step-hit">Заметка: '+esc(inboxExcerpt(t.details,query))+'</span>':'';
  return '<div class="outside-search"><p class="meta" role="status" tabindex="-1">'+text+'</p>'+
    (t?'<button type="button" class="tb" data-a="outsideOpen" data-id="'+esc(t.id)+'" data-v="'+key+'" data-rev="'+esc(t.action_revision||'')+'">'+
      '<span class="tt">Открыть: '+esc(t.title)+'</span>'+stepHit(t,matches)+note+
      (t.deadline_date?'<span class="meta">Срок: '+deadlineDate(t.deadline_date)+'</span>':'')+'</button>':
      '<button class="link" type="button" data-a="outsideAll" data-v="'+key+'">Показать все совпадения · '+base.length+'</button>')+'</div>';
}
function carryRangePicker(rows,start){
  var html='<label class="gh">Перейти к строкам<select class="fld" data-carry-range>';
  for(var i=0;i<rows.length;i+=12){
    html+='<option value="'+i+'"'+(start===i?' selected':'')+'>'+(i+1)+'–'+Math.min(i+12,rows.length)+' из '+rows.length+'</option>';
  }
  return html+'</select></label>';
}
function changeCarryRange(event){
  var el=event.target;
  if(!el.matches('select[data-carry-range]')||!el.isConnected||UI.sheet||staleDayAction())return;
  var list=dayFoldState().carryList,start=Number(el.value),box=document.getElementById('carry-results');
  if(!box?.contains(el)||!list||list.day!==T()||list.scope||list.query.trim()||list.review||
     !Number.isInteger(start)||start<0||start%12||start>=list.items.length||!el.value)return;
  var page=foldPage(list);
  page.start=start;page.limit=start+12;
  box.innerHTML=foldResults('carry',list);
  var first=box.querySelector('.task [data-a="open"]');
  first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'center'});
}
function carryDayButton(list){
  if(list.items.length<=12&&!PlanBudget.carryReturn)return '';
  return '<button type="button" class="btn2" data-a="carryDay">К плану дня</button>';
}
function foldResults(key,list){
  var page=foldPage(list);
  list.limit=page.limit;
  var base=list.query?list.items.filter(taskSearch(list.query)):list.items;
  var fitting=[];
  if(key==='carry'){
    list.fitClock=nowHM();
    if(carryTimeScope(list.scope)||list.items.length>8)fitting=base.filter(carryFit(list.day));
    list.fitIds=JSON.stringify(fitting.map(function(t){return t.id;}));
  }
  var rows=key==='carry'?carrySelection(list,base,fitting):key==='upcoming'&&list.scope?
    base.filter(function(t){return upcomingMatch(t,list.scope,list.day);}):base;
  var dates=key==='upcoming'?upcomingDates(list,rows):'';
  if(key==='upcoming'&&list.byDate)rows=rows.filter(function(t){return t.deadline_date===list.byDate;});
  var ranges=key==='carry'&&!list.scope&&!list.query.trim()&&rows.length>48;
  if(page.start&&(!ranges||page.start>=rows.length)){
    page.start=ranges?Math.floor((rows.length-1)/12)*12:0;
    list.limit=page.limit=page.start+12;
  }
  var start=page.start||0;
  var left=rows.length-list.limit,review='',outside=outsideSearch(key,list.query,base,rows);
  if(key==='carry'&&(list.query.trim()||list.scope||list.review?.queue)){
    review=taskReview(rows,T(),list);
    if(list.review?.range)saveCarryBreak(list,rows);
    if(list.review?.day===T())return review+carryDayButton(list);
  }
  if(key==='carry'&&!list.scope&&!list.query.trim()){
    review+=carryBreakControls(list,rows)+pausedRangeControls(list,rows);
    if(start){
      var end=Math.min(rows.length,list.limit),count=end-start;
      var range=(start+1)+'–'+end,again=carryRangeRemaining(rows,list.pausedRanges?.get(range));
      review+='<button type="button" class="'+(again?'link':'btn2')+'" data-a="carryBatch" data-v="range">'+(again?'Заново · строки ':'Разобрать строки ')+range+
        (count>5?' · по 5':'')+'</button>';
    }
  }
  if(key==='carry'&&!start&&rows.length>5)review+='<button type="button" class="btn2" data-a="carryBatch">Разобрать первые 5</button>';
  var place=key==='carry'&&!list.scope&&!list.query.trim()&&list.place;
  var anchor=place||page.anchor;
  var resume=anchor?rows.findIndex(t=>t.id===anchor):-1;
  if(!place&&resume>=list.limit)resume=-1;
  var jump=resume>=0?'<button type="button" class="link" data-a="foldResume" data-v="'+key+'" data-id="'+esc(anchor)+'">К строке '+(resume+1)+' · '+esc(rows[resume].title)+'</button>':'';
  if(jump&&place)jump='<div class="day-actions">'+jump+'<button type="button" class="link" data-a="carryForget" data-id="'+esc(place)+'">Убрать закладку</button></div>';
  return jump+(key==='carry'?carryPlanPicker(list,base)+carryFilters(list,base,fitting,rows)+(!rows.length&&!list.query.trim()&&list.scope?.startsWith('focusFit:')?'':carryGoalLabel(list.scope))+carryGoalFitPanel(list,rows,fitting)+agedOrder(list,rows)+carryDeadlinePanel(list,rows)+pastPlanSummary(list,rows,fitting):key==='upcoming'?upcomingFilters(list,base)+dates:'')+
    (key==='carry'&&(list.scope==='fit'||list.scope?.startsWith('focusFit:'))&&(!list.query.trim()||rows.length)?'<p class="gh" data-carry-fit>'+(
      rows.length?'По оценкам каждая задача отдельно помещается в план на сегодня. Резерв отдыха сохранён.':list.scope.startsWith('focusFit:')?esc(carryGoalEmpty(list).text):'По текущим оценкам не удалось подобрать дело. Проверь время и нагрузку.')+'</p>':'')+outside+review+(ranges?carryRangePicker(rows,start):'')+((list.query||list.scope||start||left>0)&&(rows.length||!outside)?'<p class="meta" role="status">'+(rows.length?'Показано: '+(start?(start+1)+'–':'')+Math.min(rows.length,list.limit)+' из '+rows.length:'Совпадений нет')+'</p>':'')+
    rows.slice(start,list.limit).map(function(t){return key==='upcoming'?upcomingRow(t,searchFor(list.query),list.query):taskRow(t,list.group,searchFor(list.query),null,list.scope==='short');}).join('')+
    (rows.length>=12?'<div class="day-actions">'+
      (left>0?'<button class="btn2" type="button" data-a="foldMore" data-v="'+key+'">Ещё '+Math.min(left,12)+'</button>':'')+
      '<button class="btn2" type="button" data-a="foldTop" data-v="'+key+'">К началу списка</button>'+(key==='carry'?carryDayButton(list):'')+'</div>':
      key==='carry'?carryDayButton(list):'');
}
function dayFold(key,label,items,group){
  var state=dayFoldState(),prop=key+'List',list=state[prop],id=key+'-q';
  if(!list||list.day!==T()){
    list=state[prop]={day:T(),limit:12,query:''};
    if(key==='carry'){list.place=carryBookmark(list.day);list.recovery=readCarryBreak(list.day);}
  }
  list.items=items;list.group=group;
  var search=items.length>8||list.query?'<div class="search">'+I('search')+
    FORMUI.line('id="'+id+'" role="searchbox" placeholder="Текст или план 15.12" aria-description="Можно указать дату плана, срок или время вместе со словами." aria-label="Поиск: '+label+'"',list.query)+clearSearchButton(id,list.query)+'</div>':'';
  return '<details class="day-fold" data-day-fold="'+key+'"'+(state[key]?' open':'')+'><summary>'+label+' · '+items.length+'</summary>'+
    (key==='upcoming'?'<p class="gh">Срок в ближайшие 7 дней, а день не выбран или стоит после срока.</p>':'')+search+'<div id="'+key+'-results">'+foldResults(key,list)+'</div></details>';
}
function deadlineMatches(t,query,cache){
  var d=t.deadline_date,dates=cache.get(d);
  if(!dates){
    dates=d+' '+d.slice(8)+'.'+d.slice(5,7)+'.'+d.slice(0,4)+' '+deadlineDate(d);
    cache.set(d,dates);
  }
  return DAYPLAN.match({title:t.title,subs:t.subs,details:(t.details||'')+' '+dates},query);
}
function deadlineRows(list){
  var all=list.items,day=list.day,query=list.query.trim(),now=[],past=[],urgent=[];
  all.forEach(function(t){
    (t.deadline_date===day?now:past).push(t);
    if(DAYPLAN.priority(t)===3)urgent.push(t);
  });
  var groups={all:all,today:now,past:past,urgent:urgent};
  function chip(key,label){
    var count=groups[key].length,active=list.scope===key;
    if(!active&&key!=='all'&&(!count||count===all.length))return '';
    return '<button class="fchip'+(active?' on':'')+'" type="button" data-a="deadlineScope" data-v="'+key+'" aria-pressed="'+active+'">'+(active?'✓ ':'')+label+' · '+count+'</button>';
  }
  var filters=list.scope!=='all'||now.length&&past.length||urgent.length&&urgent.length<all.length?
    '<div class="day-actions" role="group" aria-label="Сроки вне плана">'+chip('all','Все')+chip('today','Сегодня')+chip('past','Просрочено')+chip('urgent','Срочно')+'</div>':'';
  var matches=query&&taskSearch(query,list.dates);
  var rows=matches?groups[list.scope].filter(matches):groups[list.scope];
  var outside=matches&&list.scope!=='all'?outsideSearch('deadlines',query,all.filter(matches),rows,list.dates):'';
  // Keep the suggested action and both sides of today's date in the first screenful.
  var first=new Set([rows.find(function(t){return t.id===list.next;}),
    rows.find(function(t){return t.deadline_date===day;}),rows.find(function(t){return t.deadline_date<day;})]);
  first.delete(undefined);
  rows.forEach(function(t){if(DAYPLAN.priority(t)===3)first.add(t);});
  rows.forEach(function(t){first.add(t);});
  var visible=Array.from(first).slice(0,list.limit),left=rows.length-visible.length;
  var status=rows.length?'Показано: '+visible.length+' из '+rows.length:'Совпадений нет';
  if(!filters&&(!list.calendar||day===T()))status=(now.length?'Срок сегодня':'Просрочено')+' · '+status;
  if(query||list.scope!=='all')status+=' · всего вне плана: '+all.length;
  return filters+outside+((rows.length||!outside)?'<p class="meta" role="status" tabindex="-1">'+status+'</p>':'')+
    visible.map(function(t){return taskRow(t,'deadline',list.calendar?list.daySearch:searchFor(query,list.dates));}).join('')+
    '<div class="day-actions">'+(left?'<button type="button" class="btn2" data-a="deadlinePage" data-v="more">Ещё '+Math.min(left,8)+'</button>':'')+
    (visible.length>list.initial?'<button type="button" class="btn2" data-a="deadlinePage" data-v="less">Свернуть</button>':'')+'</div>';
}
function deadlineState(){return UI.view==='calendar'?PlanBudget:dayFoldState();}
function deadlineSection(p,today,calendar){
  var items=p.deadlines,state=deadlineState(),list=state.deadlineList;
  if(!items.length){state.deadlineList=null;return '';}
  var title=sec(calendar?(p.late?'Сегодня и ранее · вне плана дня':'Крайний срок · вне плана дня'):'Срок подошёл · вне плана',String(items.length),!calendar);
  if(!list||list.day!==today)list=state.deadlineList={day:today,limit:6,initial:6,scope:'all',query:'',dates:new Map()};
  list.items=items;list.next=p.next?.id;list.calendar=calendar;list.daySearch=p.daySearch;
  if(calendar)return title+'<div id="deadlines-results">'+(items.length>8||list.scope!=='all'||list.limit!==list.initial?deadlineRows(list):items.map(function(t){return taskRow(t,'deadline',list.daySearch);}).join(''))+'</div>';
  if(items.length<=8&&!list.query&&list.scope==='all'&&list.limit===list.initial){
    return title+items.map(function(t){return taskRow(t,'deadline');}).join('');
  }
  return title+'<div class="search">'+I('search')+FORMUI.line('id="deadlines-q" role="searchbox" placeholder="Текст, дата или без плана" aria-label="Поиск по срокам вне плана"',list.query)+
    clearSearchButton('deadlines-q',list.query)+'</div><div id="deadlines-results">'+deadlineRows(list)+'</div>';
}
function nextScopeMatch(t,key,day,focus){
  if(key==='priority')return DAYPLAN.priority(t)>0;
  if(key==='due')return !!t.deadline_date&&t.deadline_date<=day;
  if(key==='goal')return focus.has(t.id);
  return !key;
}
function nextScopes(list,ready,hits,focus,matching){
  var scope=list.choice.scope,compact=list.items.length<=8;
  if(!scope&&compact&&!list.choice.fit)return '';
  var buttons=[['priority','Важные'],['due','Срок подошёл'],['goal','К цели дня']].map(function(pair){
    var key=pair[0],active=scope===key;
    if(compact&&!active&&key!=='goal')return '';
    function accepts(t){return nextScopeMatch(t,key,list.day,focus);}
    if(!active&&(!ready.some(accepts)||ready.every(accepts)))return '';
    var count=hits.filter(accepts).length;
    var check=key==='goal'&&list.choice.fit&&!count&&matching.some(function(t){return accepts(t)&&nextShortStep(t,list.plan.budget);});
    return '<button type="button" class="fchip'+(active?' on':'')+'" data-a="nextScope" data-v="'+key+'" aria-pressed="'+active+'">'+
      (active?'✓ ':'')+pair[1]+' · '+(check?'проверить порядок':count+(list.choice.fit?' по времени':''))+'</button>';
  }).join('');
  return buttons?'<div role="group" class="day-actions" aria-label="Отбор следующего дела">'+buttons+'</div>':'';
}
function nextShortStep(t,budget){
  if(!budget||!canEstimate(t)||!DAYPLAN.stepMinutes)return null;
  var n=DAYPLAN.actionMinutes(t);
  return n!=null&&n<=budget?null:fittingLaterStep(t,budget);
}
function nextBreakable(t,budget){
  if(!budget||!canEstimate(t)||!DAYPLAN.stepMinutes)return false;
  var first=DAYPLAN.firstIncomplete(t),n=DAYPLAN.actionMinutes(t);
  if(!n||n<=budget)return false;
  return first?currentSubstep(t,first.id)===first:!(t.subs||[]).length;
}
function nextSmallRow(item){
  var t=item.task,step=item.short,first=DAYPLAN.firstIncomplete(t);
  var due=t.deadline_date?' · Срок: '+esc(deadlineDate(t.deadline_date)):'';
  var attrs=' data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'"';
  if(step)return '<button class="next-option" type="button" data-a="nextShort"'+attrs+' data-v="'+esc(step.id)+'">'+
    '<b>'+esc(step.t)+'</b> · '+DAYPLAN.stepMinutes(step)+' мин<span>'+esc(t.title)+' · Проверить порядок'+due+'</span></button>';
  return '<button class="next-option" type="button" data-a="nextBreak"'+attrs+' data-v="'+esc(first?.id||'')+'">'+
    '<b>'+(item.draft?'Продолжить черновик':first?'Разбить первый шаг':'Наметить первый шаг')+'</b><span>'+esc(t.title)+(first?' · '+esc(first.t):'')+' · '+DAYPLAN.actionMinutes(t)+' мин'+due+'</span></button>';
}
function nextShortOffer(hits,list,focus,hasReady){
  var budget=list.plan.budget,choice=list.choice,drafts=[],later=[],long=[];
  for(var t of hits){
    if(!nextScopeMatch(t,choice.scope,list.day,focus))continue;
    var step=nextShortStep(t,budget),canSplit=nextBreakable(t,budget);
    if(!step&&!canSplit)continue;
    var first=DAYPLAN.firstIncomplete(t);
    var d=canSplit&&PlanBudget.partDrafts.get(JSON.stringify(['next-break',t.id,first?.id]));
    if(d&&!(step&&choice.orderId===t.id)&&d.title===t.title&&d.revision===(t.action_revision||null)&&sameValue(d.original,t.subs||[]))drafts.push({task:t,draft:true});
    else if(step)later.push({task:t,short:step});
    else long.push({task:t});
  }
  var items=drafts.concat(later,long),out='';
  var recent=items.findIndex(function(r){return r.task.id===(choice.estimatedId||choice.orderId);});
  if(recent>0)items.unshift(items.splice(recent,1)[0]);
  if(!hasReady&&items.length){
    var top=items.shift();
    if(top.short)out+='<p class="gh">Есть короткий шаг не по порядку. Проверь, можно ли начать с него.</p>';
    out+=nextSmallRow(top);
  }
  if(!items.length)return out;
  var count=choice.smallLimit||0,remaining=items.length-count;
  out+='<button type="button" class="btn2" data-a="nextSmall" aria-expanded="'+!!count+'">'+
    (count?'Свернуть':hasReady?'Начать с малого':'Другие дела')+' · '+items.length+(hasReady&&drafts.length?' · есть черновик':'')+'</button>';
  if(count)out+='<div class="next-small">'+items.slice(0,count).map(nextSmallRow).join('')+
    (remaining>0?'<button type="button" class="btn2" data-a="nextSmall" data-v="more">Ещё '+Math.min(remaining,6)+'</button>':'')+'</div>';
  return out;
}
function nextChoiceBudget(t,ref){
  var list=dayFoldState().plannedList;
  if(!t||!list||list.day!==T()||!ref||list.choice!==ref||!ref.fit||!selectableNext(t,list.day,nowHM()))return null;
  var snap=todaySnapshot();
  if(!snap.p.planned.includes(t)||snap.p.capacity===0||!nextScopeMatch(t,ref.scope,list.day,new Set(snap.focusIds))||
     ref.query.trim()&&!taskSearch(ref.query.trim())(t))return null;
  return snap.p.budget;
}
function nextShortCurrent(t,ref){
  return nextShortStep(t,nextChoiceBudget(t,ref));
}
function nextUnknownRows(hits,list,focus){
  var choice=list.choice;
  if(!choice.fit||!list.plan.budget)return '';
  var rows=hits.filter(function(t){
    return t.estimate_min==null&&canEstimate(t)&&DAYPLAN.actionMinutes(t)==null&&nextScopeMatch(t,choice.scope,list.day,focus);
  });
  if(!rows.length)return '';
  var count=choice.unknownLimit||0,left=rows.length-count;
  var out='<button type="button" class="btn2" data-a="nextUnknown" aria-expanded="'+!!count+'">'+
    (count?'Свернуть':'Без оценки')+' · '+rows.length+'</button>';
  if(!count)return out;
  return out+'<div class="next-unknown"><p class="gh">Пока неизвестно, хватит ли времени. Оцени всю задачу, чтобы сравнить с окном.</p>'+
    rows.slice(0,count).map(function(t){
      return '<button type="button" class="next-option" data-a="estimateOpen" data-v="nextUnknown" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'">'+
        '<b>'+esc(t.title)+'</b><span>Оценить время'+(t.deadline_date?' · Срок: '+esc(deadlineDate(t.deadline_date)):'')+'</span></button>';
    }).join('')+(left>0?'<button type="button" class="btn2" data-a="nextUnknown" data-v="more">Ещё '+Math.min(left,6)+'</button>':'')+'</div>';
}
function focusNextEstimate(s,saved){
  var choice=s.estimateChoice;
  if(!choice||dayFoldState().plannedList?.choice!==choice||s.estimateDay!==T()||UI.sheet)return;
  if(saved){
    var t=findTask(s.id),budget=nextChoiceBudget(t,choice);
    if(budget){
      choice.unknownLimit=0;choice.estimatedId=s.id;
      choice.smallLimit=DAYPLAN.actionMinutes(t)>budget?6:0;
    }
  }
  render();
  var target=Array.from(document.querySelectorAll('.next-options button[data-id]')).find(function(b){return b.dataset.id===s.id;});
  target=target||document.querySelector('[data-a="nextFit"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
}
function nextOptions(list){
  var choice=list.choice,p=list.plan,query=choice.query.trim(),match=taskSearch(query),clock=nowHM();
  var ready=list.items.filter(function(t){return selectableNext(t,list.day,clock);});
  var hits=ready.filter(function(t){return !query||match(t);});
  if(p.budget==null)choice.fit=false;
  var goal=window.CYCLE?.dayFocus?.(),focus=new Set(goal?.link_task_ids||[]);
  var timed=choice.fit?hits.filter(function(t){var n=DAYPLAN.actionMinutes(t);return n!=null&&n<=p.budget;}):hits;
  var options=choice.scope?timed.filter(function(t){return nextScopeMatch(t,choice.scope,list.day,focus);}):timed;
  var unknown=nextUnknownRows(hits,list,focus);
  if(choice.fit&&choice.estimatedId)options=options.slice().sort(function(a,b){return Number(b.id===choice.estimatedId)-Number(a.id===choice.estimatedId);});
  var left=options.length-choice.limit,offer=choice.fit?nextShortOffer(hits,list,focus,options.length>0):'';
  var info=[p.upcoming?'Дальше в '+p.upcoming.due_time.slice(0,5)+' · '+p.upcoming.title:''];
  var due=list.items.filter(function(t){return t.deadline_date&&t.deadline_date<=list.day;});
  if(choice.scope==='goal'&&goal)info.push('Цель: '+goal.title);
  var currentDue=choice.fromFocus&&p.next?.deadline_date&&p.next.deadline_date<=list.day?p.next:null;
  if(currentDue&&!due.includes(currentDue))due.push(currentDue);
  if(due.length)info.push('Срок сегодня или прошёл: '+due.length+' · '+(currentDue||due[0]).title);
  return '<div class="next-options" data-clock="'+clock+'">'+info.filter(Boolean).map(function(s){return '<p class="gh">'+esc(s)+'</p>';}).join('')+
    (p.budget!=null?'<div class="step-picker"><button type="button" data-a="nextFit" aria-pressed="'+choice.fit+'">По оценке до '+p.budget+' мин</button></div>':'')+
    nextScopes(list,ready,timed,focus,hits)+
    '<p role="status" class="gh">'+(options.length?'Можно начать: '+options.length:offer?'Первые шаги не подходят по оценкам.':unknown?'Нет подходящих оценок. Можно уточнить время.':choice.scope?'Совпадений нет. Нажми выбранный фильтр, чтобы снять его.':choice.fit?'Нет подходящих оценок. Сними фильтр времени.':'Нет подходящих дел на сейчас.')+'</p>'+
    unknown+offer+options.slice(0,choice.limit).map(function(t){
      var step=DAYPLAN.firstIncomplete(t),n=DAYPLAN.actionMinutes(t);
      var facts=[p.next?.id===t.id?'Сейчас в фокусе':'',t.due_time?.slice(0,5),t.deadline_date?'Срок: '+deadlineDate(t.deadline_date):'',
        n?(DAYPLAN.stepMinutes(step)?'Шаг: ':step?'Вся задача: ':'')+n+' мин':'Без оценки',
        ['','Важно','Очень важно','Срочно'][DAYPLAN.priority(t)],listOf(t)?.name];
      return '<button type="button" class="next-option" data-a="chooseNext" data-v="pick" data-day="'+list.day+'" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'" data-fit="'+(choice.fit?p.budget:'')+'">'+
        '<b>'+esc(step?step.t:t.title)+'</b>'+(step?' · '+esc(t.title):'')+'<span>'+esc(facts.filter(Boolean).join(' · '))+'</span></button>';
    }).join('')+(left>0?'<button type="button" class="btn2" data-a="nextMore">Ещё '+Math.min(left,12)+'</button>':'')+'</div>';
}
function plannedEnd(t){
  if(!/^([01]\d|2[0-3]):[0-5]\d/.test(t.due_time||''))return Infinity;
  return clockMinutes(t.due_time)+(DAYPLAN.minutes(t.estimate_min,1)||1);
}
function currentTimedRow(t,el){
  return !UI.sheet&&el?.isConnected&&el.closest('#planned-results')&&t&&t.due_date===T()&&!hiddenTask(t)&&
    el.dataset.rev===(t.action_revision||'')&&!staleDayAction()&&activePlanList()?.ahead&&activePlanList().timing?.has(t.id);
}
function activePlanList(){
  var list=dayFoldState().plannedList;
  return list?.choice?list:list?.timedView||list;
}
function canReviewTime(t){
  return t.owner===ME&&(!t.assignee||t.assignee===ME)&&!isShared(listOf(t));
}
function elapsedRow(t){
  if(!canReviewTime(t))return '';
  var series=t.recur&&t.recur!=='none';
  var label=series?'Расписание':canMoveClock(t)?'Изменить время или день':'Перенести';
  return '<button type="button" class="link elapsed-move" aria-label="'+label+': '+esc(t.title)+'" data-a="elapsedMove" data-day="'+T()+'" data-id="'+esc(t.id)+'" data-guard="'+esc(JSON.stringify(clockGuard(t)))+'">'+
    label+'</button>';
}
// In a chain A–B–C, A and C need not overlap. Keep one direct neighbour
// for each row so a search or page boundary cannot hide the cause.
function conflictNeighbours(groups){
  var neighbours=new Map();
  (groups||[]).forEach(function(group){
    var longest=group[0];
    group.slice(1).forEach(function(t){
      if(!neighbours.has(longest.id))neighbours.set(longest.id,t);
      neighbours.set(t.id,longest);
      if(plannedEnd(t)>plannedEnd(longest))longest=t;
    });
  });
  return neighbours;
}
function plannedRows(list){
  if(list.choice)return nextOptions(list);
  var query=list.query.trim(),matches=[],timed=[],matchesQuery=taskSearch(query),clock=nowHM();
  function due(t){return t.deadline_date&&t.deadline_date<=list.day;}
  var important=0;
  list.items.forEach(function(t){
    var key=due(t)||DAYPLAN.priority(t)>0;
    if(key)important++;
    if((!list.important||key)&&(!query||matchesQuery(t)))matches.push(t);
    else if(t.due_time||due(t))timed.push(t);
  });
  var filter=!list.past&&!list.ahead&&(list.important||list.items.length>8&&important&&important<list.items.length)?
    '<button type="button" class="fchip'+(list.important?' on':'')+'" data-a="planImportant" aria-pressed="'+!!list.important+'">'+
      (list.important?'Весь план · '+list.items.length:'Приоритет или срок · '+important)+'</button>'+
    (list.important?'<p class="gh">Любой приоритет или срок сегодня и раньше. Нагрузка рассчитана по всему плану.</p>':''):'';
  // Keep the plan ranking. When almost every row has a time, reserve space for
  // the current step, the nearest start, conflicts and urgent commitments.
  var initial=12;
  function page(items,limit,extra){
    var pinned=[],before,after,deadline,urgent;
    items.forEach(function(t){
      if(t.due_time){
        var time=t.due_time.slice(0,5);
        if(time<=clock&&(!before||time>before.due_time.slice(0,5)))before=t;
        if(time>clock&&(!after||time<after.due_time.slice(0,5)))after=t;
      }
      if(!deadline&&due(t))deadline=t;
      if(!urgent&&DAYPLAN.priority(t)===3)urgent=t;
      if(list.key.has(t.id)||DAYPLAN.priority(t)>=2||t.due_time||due(t))pinned.push(t);
    });
    if(extra)initial=Math.max(12,Math.min(extra,pinned.length));
    var cap=Math.max(limit,Math.min(extra,pinned.length));
    if(items.length<=cap)return items;
    var chosen=new Set(items.filter(function(t){return list.key.has(t.id);}));
    [deadline,urgent,before,after].forEach(function(t){if(t)chosen.add(t);});
    function fill(rows){
      for(var i=0;i<rows.length&&chosen.size<cap;i++)chosen.add(rows[i]);
    }
    fill(pinned);fill(items);
    return items.filter(function(t){return chosen.has(t);});
  }
  function rows(items){
    var seen=list.ahead&&new Set(items.map(function(t){return t.id;}));
    return items.map(function(t){
      var partner=list.ahead&&list.neighbours.get(t.id);
      var context=partner&&!seen.has(partner.id)?'<button type="button" class="link conflict-partner" data-a="open" data-id="'+esc(partner.id)+'">Пересекается с: '+esc(partner.due_time.slice(0,5))+' · '+esc(partner.title)+'</button>':'';
      return taskRow(t,'today',query?matchesQuery:null,null,false,list.timing?.get(t.id))+(list.past?elapsedRow(t):context);
    }).join('');
  }
  function counts(items,showNext){
    var fixed=0,deadlines=0,important=0,next='';
    items.forEach(function(t){
      if(t.due_time){
        fixed++;
        var time=t.due_time.slice(0,5);
        if(time>clock&&(!next||time<next))next=time;
      }
      if(due(t))deadlines++;
      if(DAYPLAN.priority(t)>=2)important++;
    });
    return [deadlines?'Срок сегодня или прошёл: '+deadlines:'',fixed?'Со временем: '+fixed:'',
      showNext&&next?'Ближайшее в '+esc(next):'',important?'Высокий приоритет: '+important:''].filter(Boolean).join(' · ');
  }
  var visible=list.ahead?matches.slice(0,list.limit):page(matches,list.limit,query?0:18),left=matches.length-visible.length;
  var expanded=visible.length>initial;
  list.shown=visible.length;
  var status=left?'Показано: '+visible.length+' из '+matches.length:matches.length?'Найдено: '+matches.length:'Совпадений нет';
  var info='';
  if(left){
    var seen=new Set(visible),summary=counts(matches.filter(function(t){return !seen.has(t);}));
    if(summary)info='<p class="gh">Пока не показаны · '+summary+'</p>';
  }
  var out=filter+(query||left||list.important?'<p class="meta" role="status">'+status+'</p>':'')+info+
    rows(visible)+(left?'<button type="button" class="btn2" data-a="morePlanned">Ещё '+Math.min(left,12)+'</button>':'')+
    (expanded?'<button type="button" class="btn2" data-a="collapsePlanned">'+(query?'Свернуть результаты':'Свернуть план')+'</button>':'');
  if(list.ahead){
    var found=new Set(matches),other=list.plan.planned.filter(function(t){return due(t)&&!found.has(t);});
    var toggle=list.onlyConflicts||list.neighbours.size?'<button type="button" class="fchip" data-a="planConflicts">'+
      (list.onlyConflicts?'Все по часам · '+list.timing.size:'Только пересечения · '+list.neighbours.size)+'</button>':'';
    var caption=list.onlyConflicts?(list.items.length?'Дела с пересечениями · '+list.items.length:'Среди оставшихся дел пересечений по плану нет.'):
      list.items.length?'По времени начала. Дела с оценкой остаются до расчётного окончания.':'На сегодня больше нет предстоящих дел со временем.';
    return toggle+'<p class="gh">'+caption+'</p>'+
      (other.length?'<p class="gh">Вне отбора · срок сегодня или прошёл: '+other.length+' · '+esc(other[0].title)+'</p>':'')+out;
  }
  if(list.past){
    var upcoming=list.plan.upcoming,found=new Set(matches);
    var otherDue=list.plan.planned.filter(function(t){return due(t)&&!found.has(t);});
    return '<p class="gh">'+(list.items.length?'Время старта прошло. Дела с оценкой показаны после расчётного окончания.':'Больше нет открытых дел с прошедшим временем.')+'</p>'+
      (upcoming?'<p class="gh">Дальше в '+esc(upcoming.due_time.slice(0,5))+' · '+esc(upcoming.title)+'</p>':'')+
      (otherDue.length?'<p class="gh">Вне отбора · срок сегодня или прошёл: '+otherDue.length+' · '+esc(otherDue[0].title)+'</p>':'')+out;
  }
  if(!timed.length)return out;
  if(!list.important&&timed.length<=2&&matches.length)return out+sec('Также по времени или сроку',String(timed.length))+rows(timed);
  var limit=list.outside||0,rest=timed.length-limit;
  var outside=list.important?'вне отбора':'вне поиска';
  return out+'<section class="plan-outside"><p class="gh">'+cap(outside)+' · '+counts(timed,true)+'</p>'+
    '<button type="button" class="btn2" data-a="plannedOutside" aria-expanded="'+!!limit+'">'+
    (limit?'Свернуть':'Показать')+' '+outside+' · '+timed.length+'</button>'+
    (limit?rows(page(timed,limit,0))+(rest>0?'<button type="button" class="btn2" data-a="plannedOutside" data-v="more">Ещё '+Math.min(rest,12)+'</button>':''):'')+'</section>';
}
function planSection(p,today){
  var state=dayFoldState(),list=state.plannedList;
  if(!p.planned.length&&!(list?.timedView&&list.day===today)){state.plannedList=null;return '';}
  if(!list||list.day!==today)list=state.plannedList={day:today,limit:12,query:''};
  list.items=p.planned;
  list.key=new Set([p.next,p.upcoming,p.laterDeadline,p.alsoDue,p.alsoNow,p.overlap?.first,p.overlap?.second].filter(Boolean).map(function(t){return t.id;}));
  list.plan=p;
  var clock=nowHM(),canPick=DAYPLAN.manualChoice&&p.capacity!==0&&p.planned.some(function(t){return t.id!==p.next?.id&&selectableNext(t,today,clock);});
  if(!canPick)list.choice=null;
  var toggle=canPick?'<button type="button" class="link next-toggle" data-a="nextToggle" aria-expanded="'+!!list.choice+'">'+(list.choice?.fromFocus?'К следующему действию':list.choice?'Вернуться к списку':'Выбрать следующее дело')+'</button>':'';
  var now=clockMinutes(clock),refresh=1440;
  var past=p.planned.filter(function(t){
    var end=plannedEnd(t);
    if(end>now)refresh=Math.min(refresh,end);
    return end<=now;
  });
  var ahead=p.planned.filter(function(t){
    var end=plannedEnd(t);return Number.isFinite(end)&&end>now;
  });
  if(list.timedView&&!list.choice){
    if(list.timedView.ahead){
      ahead.sort(function(a,b){return clockMinutes(a.due_time)-clockMinutes(b.due_time);});
      var conflicts=list.timedView.neighbours=conflictNeighbours(p.overlapGroups);
      list.timedView.timing=new Map(ahead.map(function(t,i){
        return [t.id,{overlap:conflicts.has(t.id),next:ahead[i+1]?clockMinutes(ahead[i+1].due_time):null}];
      }));
    }
    if(list.timedView.onlyConflicts)ahead=ahead.filter(function(t){return conflicts.has(t.id);});
    Object.assign(list.timedView,{items:list.timedView.past?past:ahead,key:list.key,plan:p});
    toggle='';
  }
  if(!list.choice&&!list.timedView?.ahead&&(past.length||list.timedView))toggle+='<button type="button" class="link next-toggle" data-a="elapsedToggle" aria-pressed="'+!!list.timedView+'">'+
    (list.timedView?'Весь план · '+p.planned.length:'Время прошло · '+past.length)+'</button>';
  if(!list.choice&&!list.timedView?.past&&(ahead.length>1||list.timedView))toggle+='<button type="button" class="link next-toggle" data-a="aheadToggle" data-v="ahead" aria-pressed="'+!!list.timedView+'">'+
    (list.timedView?'Весь план · '+p.planned.length:'По часам · '+ahead.length)+'</button>';
  var shown=list.choice?list:list.timedView||list;
  var query=(list.choice||shown).query;
  var search=p.planned.length>8||query||list.choice?'<div class="search">'+I('search')+
    FORMUI.line('id="planned-q" role="searchbox" placeholder="Текст, время, срок завтра" aria-label="Поиск в плане на сегодня"',query)+clearSearchButton('planned-q',query)+'</div>':'';
  return sec('План на сегодня',String(p.planned.length))+'<div class="plan-tools">'+toggle+'</div>'+search+'<div id="planned-results" data-clock="'+clock+'" data-refresh="'+(refresh<1440?minuteClock(refresh):'')+'">'+plannedRows(shown)+'</div>';
}
function shortPlanPreview(){
  var day=T(),clock=nowHM(),slot=currentWindow(day,clock),limits=dayLimits(day);
  var goal=window.CYCLE?.dayFocus?.(),minutes=slot?.until?Math.min(5,slot.minutes):5;
  var visible=myTasks().filter(t=>!hiddenTask(t));
  var p=DAYPLAN.build(visible,day,limits,goal?.link_task_ids||[],minutes,goal?.stageIds,clock,
    DAYPLAN.manualChoice&&todayNextId(day,clock));
  var available=!!p.next&&!p.future;
  var step=available&&DAYPLAN.firstIncomplete(p.next);
  var n=step?DAYPLAN.stepMinutes(step):available?DAYPLAN.minutes(p.next.estimate_min,1):null;
  var due=0,late=0;
  p.planned.concat(p.deadlines).forEach(function(t){
    if(t.deadline_date===day)due++;
    else if(t.deadline_date&&t.deadline_date<day)late++;
  });
  var load=todayLoadFacts(p,goal?.link_task_ids||[],true);
  var failed=!!(PlanBudget.error||PlanBudget.calendarError);
  return {available:available&&!failed,minutes:p.budget,until:slot?.until,rest:p.rest,capacity:p.capacity,
    failed:failed,due:due,late:late,outside:p.deadlines.length,unknown:p.unknown+load.dueUnknown,excess:failed?0:load.excess,
    duration:n,fit:n!=null&&n<=p.budget,breakable:available&&nextBreakable(p.next,p.budget),deadline:available&&!!p.next.deadline_date&&p.next.deadline_date<=day};
}
function shortPlanAvailable(){return shortPlanPreview().available;}
function pendingHabit(h,day){
  var state=habitToday(h,day);
  return !state.status&&(!state.known||state.count<tgt(h));
}
function todayHabitQueue(habits,day){
  var left=habits.filter(function(h){return pendingHabit(h,day);});
  if(!left.length||left.some(function(h){return !habitMarkKnown(h,day);}))return {label:'Все привычки',pending:false};
  var count=habitDecisions(left).size,remaining=left.length-count;
  return {label:remaining?'Привычки · осталось '+remaining:'Привычки · решения на сегодня',
    pending:true,hide:count>0&&remaining>0};
}
function dayLinks(p,day){
  var habits=listedHabits(),long=p.planned.length+p.deadlines.length>=8;
  var links=[];
  function link(key,label){links.push('<button type="button" class="btn2" data-a="dayJump" data-v="'+key+'">'+label+'</button>');}
  if(p.deadlines.length>8)link('deadlines','Найти по сроку');
  if(p.planned.length>8)link('planned','Найти в плане');
  if(habits.length&&(long||habits.length>4)){
    link('habits',todayHabitQueue(habits,day).label);
  }
  var back=PlanBudget.carryReturn;
  if(back?.day!==day||!p.carry.length)PlanBudget.carryReturn=back=null;
  if(p.carry.length&&(long||p.carry.length>12||back))link('carry',back?(back.review?'К разбору прошлых планов':'К месту в прошлых планах'):'Раньше · '+p.carry.length);
  if(p.done.length&&(long||p.carry.length>=8))link('done','Выполнено · '+p.done.length);
  return links.length?'<nav class="day-links" aria-label="Быстрые переходы по дню">'+links.join('')+'</nav>':'';
}
// A preference for this tab, not a task edit or a permanent priority.
function chooseTodayNext(id){
  var value=id?{id:id,day:T()}:null;
  PlanBudget.manualNext=value;
  try{
    if(value)sessionStorage.setItem('zadachi-next:'+ME,JSON.stringify(value));
    else sessionStorage.removeItem('zadachi-next:'+ME);
  }catch(e){} // The session still works without browser storage.
}
function selectableNext(t,today,clock){
  return !!t&&t.due_date===today&&!t.done&&!t.archived_at&&mineVisible(t)&&!hiddenTask(t)&&
    !['pending','declined','archived','done'].includes(t.status)&&(!t.due_time||t.due_time.slice(0,5)<=clock);
}
function todayNextId(today,clock){
  if(PlanBudget.manualNext===undefined){
    PlanBudget.manualNext=null;
    try{PlanBudget.manualNext=JSON.parse(sessionStorage.getItem('zadachi-next:'+ME));}catch(e){}
  }
  var pick=PlanBudget.manualNext;
  if(!pick)return null;
  if(pick.day===today&&typeof pick.id==='string'&&selectableNext(findTask(pick.id),today,clock))return pick.id;
  chooseTodayNext(null);return null;
}
function nextChoiceButton(t){
  if(!DAYPLAN.manualChoice||!selectableNext(t,T(),nowHM()))return '';
  var picked=todayNextId(T(),nowHM())===t.id,limits=dayLimits();
  if(!picked&&limits&&+limits.available===+limits.rest)return '';
  return '<button type="button" class="btn2" data-a="chooseNext" data-id="'+esc(t.id)+'" data-v="'+(picked?'clear':'pick')+'" data-day="'+T()+'" data-rev="'+esc(t.action_revision||'')+'">'+
    (picked?'Вернуть автовыбор':'Начать с этого сегодня')+'</button>';
}
function otherGoalStep(p,today,clock,ids){
  if(!DAYPLAN.manualChoice||p.nextReason!=='review'||!p.budget||!ids.length||p.capacity===0)return null;
  var focus=new Set(ids);
  for(var task of p.planned){
    if(task.id===p.next?.id||!focus.has(task.id)||!selectableNext(task,today,clock))continue;
    var step=nextShortStep(task,p.budget);
    if(step)return {task:task,step:step};
  }
  return null;
}
function shortAlternative(p,today,clock){
  return DAYPLAN.manualChoice&&p.nextReason==='review'&&p.budget>0&&p.planned.some(function(t){
    if(t.id===p.next?.id||!selectableNext(t,today,clock))return false;
    var n=DAYPLAN.actionMinutes(t);
    return n!=null&&n<=p.budget;
  });
}
function nextChoiceNote(p,selected,today){
  if(!selected)return '';
  var h='<div class="day-choice"><span>'+(p.next?'Твой выбор':'Выбор на паузе')+'</span>'+
    '<button type="button" class="link" data-a="chooseNext" data-v="clear" data-id="'+esc(selected)+'" data-day="'+today+'">Вернуть автовыбор</button></div>';
  return h;
}
// One local pointer per person and day. Never pin a task automatically on return.
function resumableToday(t,day,clock){
  return selectableNext(t,day,clock)&&t.owner===ME&&!t.assignee&&(!t.list_id||listOf(t)&&!isShared(listOf(t)));
}
function saveInterrupted(value){
  PlanBudget.interrupted=value;
  try{
    if(value)localStorage.setItem('zadachi-interrupted:'+ME,JSON.stringify(value));
    else localStorage.removeItem('zadachi-interrupted:'+ME);
  }catch(e){} // Still usable in this tab.
}
function interruptedTask(today,clock){
  if(PlanBudget.interrupted===undefined){
    PlanBudget.interrupted=null;
    try{PlanBudget.interrupted=JSON.parse(localStorage.getItem('zadachi-interrupted:'+ME));}catch(e){}
  }
  var saved=PlanBudget.interrupted;
  if(!saved)return null;
  var t=saved.day===today&&typeof saved.id==='string'&&findTask(saved.id);
  if(resumableToday(t,today,clock))return t;
  saveInterrupted(null);return null;
}
function switchTodayNext(id,current){
  var today=T(),clock=nowHM(),before=current&&findTask(current);
  if(id&&id!==current){
    if(interruptedTask(today,clock)?.id===id)saveInterrupted(null);
    else if(resumableToday(before,today,clock))saveInterrupted({id:current,day:today});
  }
  chooseTodayNext(id);
}
function changeFocusGuard(t,selected,today){
  var step=DAYPLAN.firstIncomplete(t);
  return JSON.stringify([today,selected,t.action_revision,t.due_time,t.deadline_date,step?.id,step?.t,DAYPLAN.actionMinutes(t)]);
}
function interruptedAlternative(t,p){
  if(!t||!p.budget||!canEstimate(t)||!(DAYPLAN.actionMinutes(t)>p.budget))return null;
  return fittingLaterStep(t,p.budget);
}
function otherCommitments(p,today,clock,selected,prior){
  var h='';
  if(!p.next||p.capacity===0)return '';
  function row(t,label){
    var resume=t===prior,step=resume&&DAYPLAN.firstIncomplete(t),n=resume&&DAYPLAN.actionMinutes(t);
    var alternative=resume&&interruptedAlternative(t,p);
    var info='<b>'+label+'</b> · '+esc(t.title)+(step?' · '+esc(step.t):'')+
      (n?' · '+n+' мин'+(p.budget!=null&&n>p.budget?' — больше доступного времени':''):'')+
      (alternative?'. Если порядок не важен: '+esc(alternative.t)+' · '+DAYPLAN.stepMinutes(alternative)+' мин.':'');
    if(!selectableNext(t,today,clock))return '<p class="gh">'+info+'</p>';
    var attrs=' data-id="'+esc(t.id)+'" data-v="'+esc(changeFocusGuard(t,selected,today))+'"'+
      (alternative?' data-alternative="'+esc(JSON.stringify([alternative.id,alternative.t,alternative.estimate_min]))+'"':'');
    return '<div class="day-choice" data-focus-switch><span class="gh">'+info+'</span><div class="day-actions">'+
      '<button type="button" class="link" data-a="'+(resume?'resumeInterrupted':'focusCommitment')+'"'+attrs+
        (resume?'':' aria-label="Переключиться: '+esc(t.title)+'"')+'>'+
        (alternative?'Вернуться и сравнить шаги':resume?'Вернуться к делу':'Переключиться')+'</button>'+
      (resume?'<button type="button" class="link" data-a="forgetInterrupted"'+attrs+'>Убрать подсказку</button>':'')+'</div></div>';
  }
  if(selected&&p.alsoDue)h+=row(p.alsoDue,(p.alsoDue.deadline_date===today?'Срок сегодня':'Срок прошёл: '+fmtDM(p.alsoDue.deadline_date))+
    (p.alsoDue.due_date===today&&p.alsoDue.due_time?' · '+esc(p.alsoDue.due_time.slice(0,5)):''));
  if(selected&&p.alsoNow)h+=row(p.alsoNow,'По плану в '+esc(p.alsoNow.due_time.slice(0,5)));
  if(prior&&prior!==p.next&&prior!==p.alsoDue&&prior!==p.alsoNow)h+=row(prior,'До переключения');
  return h;
}
function changeTodayFocus(v,id,el,event){
  if(UI.sheet||!el?.isConnected||!el.closest('.day-plan [data-focus-switch]')||event?.detail>1||staleDayAction())return;
  var {today,clock,p,selected}=todaySnapshot(),t=findTask(id),prior=interruptedTask(today,clock);
  var change=el.dataset.a==='focusCommitment';
  if(!p.next||p.next===t||!selectableNext(t,today,clock)||changeFocusGuard(t,selected,today)!==v||
     (change?(!selected||prior===t||p.alsoDue!==t&&p.alsoNow!==t):prior!==t)){
    render();toast('План изменился. Проверь следующее действие.');return;
  }
  var compare=el.dataset.a==='resumeInterrupted'&&el.dataset.alternative;
  if(compare){
    var step=interruptedAlternative(t,p);
    if(!step||JSON.stringify([step.id,step.t,step.estimate_min])!==compare){
      render();toast('Доступное время или шаги изменились. Проверь выбор.');return;
    }
    PlanBudget.alternatives=null;
  }
  if(el.dataset.a==='forgetInterrupted')saveInterrupted(null);
  else switchTodayNext(id,selected);
  render();
  var target=compare&&document.querySelector('#day-alternatives [data-a="dayAlternative"]');
  if(target){target.focus({preventScroll:true});target.scrollIntoView?.({block:'center'});}
  else focusDayHeading();
}
function dayMinimum(goal){
  if(!goal||goal.owner!==ME||goal.status!=='active'||PlanBudget.error||PlanBudget.calendarError)return '';
  for(var id of goal.link_habit_ids||[]){
    var h=findHabit(id);
    if(!h)continue;
    var card=pendingMinimum(h,[goal],true);
    if(card)return card;
  }
  return '';
}
function recordDayMinimum(v,id,el,event){
  if(UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||UI.sheet||!el?.isConnected||
     !el.closest('.day-plan .habit-minimum')||event?.detail>1||staleDayAction())return;
  var slot=currentWindow(T(),nowHM()),limits=dayLimits(),goal=window.CYCLE?.dayFocus?.();
  if(!(slot?.light||slot?.minutes===5&&!slot.until)||!goal||goal.id!==el.dataset.goal||!goal.link_habit_ids?.includes(id)||
     limits&&+limits.available<=+limits.rest||PlanBudget.error||PlanBudget.calendarError){
    render();toast('План изменился. Проверь его перед отметкой.');return;
  }
  if(el.dataset.a==='dayRest'){
    var h=findHabit(id),step=habitReturnState(h,goal)?.step;
    if(!step?.minimum||step.mark){render();toast('Данные изменились. Проверь запись за сегодня.');return;}
    return recordTodayHabit(v,h,goal,step,true,true);
  }
  return applyHabitMinimum(v,findHabit(id),goal,function(){
    return document.querySelector('.day-plan [data-a="dayMinimum"]');
  });
}
function todaySnapshot(){
  var goal=window.CYCLE?.dayFocus?.(),focusIds=goal?.link_task_ids||[];
  var today=T(),clock=nowHM(),slot=currentWindow(today,clock),nowMin=slot?.minutes||null;
  var visible=myTasks().filter(function(t){return !hiddenTask(t);});
  var selected=DAYPLAN.manualChoice&&todayNextId(today,clock);
  var p=DAYPLAN.build(visible,today,dayLimits(),focusIds,nowMin,goal?.stageIds,clock,selected);
  return {goal,focusIds,today,clock,slot,nowMin,visible,selected,p};
}
function nextGoal(task,focus){
  var links=goalOrigins('task',task).filter(function(r){return r.goal.status==='active';});
  return (links.find(function(r){return r.goal.id===focus;})||links[0])?.goal;
}
function nextGoalLink(task,focus){
  var g=nextGoal(task,focus);
  if(!g)return '';
  var label=focus===g.id?'Шаги и результат':'К цели: '+g.title;
  if(g.metric==='manual'&&g.current_value!=null&&g.target_value>0)
    label=(focus===g.id?'Результат: ':label+' · ')+g.current_value+' из '+g.target_value+' '+(g.unit||'');
  return '<button type="button" class="day-goal" data-a="todayGoal" data-kind="today" data-id="'+esc(task.id)+'" data-v="'+esc(g.id)+'" data-day="'+T()+'">'+esc(label)+'</button>';
}
function todayAlternatives(p){
  var t=p.next;
  if(!t||p.future||p.nextReason!=='review'||!p.budget||!canEstimate(t)||!DAYPLAN.stepMinutes)return [];
  return fittingLaterSteps(t,p.budget);
}
function fittingLaterStep(t,budget){return fittingLaterSteps(t,budget)[0]||null;}
function fittingLaterSteps(t,budget){
  var first=DAYPLAN.firstIncomplete(t);
  if(!first||currentSubstep(t,first.id)!==first)return [];
  var counts=new Map();
  t.subs.forEach(function(s){counts.set(s.id,(counts.get(s.id)||0)+1);});
  return t.subs.filter(function(s){
    var n=DAYPLAN.stepMinutes(s);
    return s!==first&&!s.done&&s.id&&counts.get(s.id)===1&&n&&n<=budget&&String(s.t||'').trim();
  });
}
function alternativePanel(t,steps){
  var state=PlanBudget.alternatives;
  if(!state||state.id!==t.id||state.day!==T())state=PlanBudget.alternatives={day:T(),id:t.id,open:false,limit:5};
  var attrs=' type="button" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'"';
  var expanded=state.open&&steps.length>1;
  if(expanded&&state.shortest)steps=steps.slice().sort(function(a,b){return DAYPLAN.stepMinutes(a)-DAYPLAN.stepMinutes(b);});
  var shown=steps.slice(0,expanded?state.limit:1);
  return '<div class="day-stage" id="day-alternatives"><p class="gh">Если порядок не важен, по оценке поместится другой шаг этой задачи:</p>'+
    (steps.length>1?'<button'+attrs+' class="link" data-a="dayAltView" data-v="toggle" aria-expanded="'+expanded+'">'+(expanded?'Свернуть':'Все подходящие шаги · '+steps.length)+'</button>':'')+
    (expanded?'<button'+attrs+' class="link" data-a="dayAltView" data-v="sort" aria-pressed="'+!!state.shortest+'">'+(state.shortest?'✓ ':'')+'Сначала короткие</button>':'')+
    '<div class="step-options">'+shown.map(function(step){
      return '<button'+attrs+' class="btn2" data-a="dayAlternative" data-v="'+esc(step.id)+'">'+esc(step.t)+' · '+DAYPLAN.stepMinutes(step)+' мин'+(expanded?'':' · Выбрать шаг')+'</button>';
    }).join('')+'</div>'+
    (expanded&&shown.length<steps.length?'<button'+attrs+' class="link" data-a="dayAltView" data-v="more">Ещё '+Math.min(5,steps.length-shown.length)+'</button>':'')+'</div>';
}
function restDeadlines(p,today){
  var state=dayFoldState();
  if(!state.restPages||state.restPages.day!==today){
    state.restPages={day:today};
    state.restDue=state.restLate=false;
  }
  var due=[],late=[];
  p.planned.concat(p.deadlines).forEach(function(t){
    if(t.deadline_date===today)due.push(t);
    else if(t.deadline_date&&t.deadline_date<today)late.push(t);
  });
  function group(items,key,label){
    if(!items.length){state[key]=false;delete state.restPages[key];return '';}
    var limit=state.restPages[key]||5;
    var rows=items.slice(0,limit).map(function(t){
      var plan=t.due_date?'План: '+dayWord(t.due_date)+(t.due_time?' · '+t.due_time.slice(0,5):''):'Без дня плана';
      if(t.due_date>t.deadline_date)plan+=' · План позже срока';
      var date=t.deadline_date===today?'':'Срок: '+fmtDM(t.deadline_date)+' · ';
      return '<button type="button" class="day-goal" data-a="restView" data-id="'+esc(t.id)+'" data-day="'+today+'">'+esc(t.title)+'<br><span class="gh">'+esc(date+plan)+'</span></button>';
    }).join('');
    if(items.length>limit)rows+='<button type="button" class="btn2" data-a="restMore" data-v="'+key+'">Показать ещё · '+(items.length-limit)+'</button>';
    return '<details class="day-load-detail" data-day-fold="'+key+'"'+(state[key]?' open':'')+'><summary>'+label+': '+items.length+'</summary>'+rows+'</details>';
  }
  due.sort(function(a,b){return Number(b.due_date>today)-Number(a.due_date>today);});
  late.sort(function(a,b){return b.deadline_date.localeCompare(a.deadline_date);});
  return group(due,'restDue','Срок сегодня')+group(late,'restLate','Срок прошёл');
}
function planCountdown(time,clock,estimate){
  var left=clockMinutes(time)-clockMinutes(clock);
  return (left>0&&left<=60?' · через '+left+' мин':'')+(left>0&&estimate===left?' · по оценке без запаса':'');
}
function planClockHint(time,clock,estimate){
  return '<span data-plan-start="'+esc(time)+'"'+(estimate?' data-plan-estimate="'+estimate+'"':'')+'>'+planCountdown(time,clock,estimate)+'</span>';
}
function nextAppointments(p,today,clock){
  var start=p.next.due_date===today&&p.next.due_time?.slice(0,5);
  var active=start&&start<clock&&plannedEnd(p.next)>clockMinutes(clock);
  var estimate=!active&&!p.future&&p.nextReason!=='review'&&DAYPLAN.actionMinutes(p.next);
  function row(task,nearest){
    if(!task||task.id===p.next.id)return '';
    var time=task.due_time.slice(0,5),deadline=task===p.laterDeadline;
    var label=deadline?'<b>'+(task.deadline_date===today?'Срок сегодня':'Срок прошёл: '+fmtDM(task.deadline_date))+'</b> · по плану в '+esc(time):'<b>По плану в '+esc(time)+'</b>';
    return '<button type="button" class="gh day-appointment" data-a="open" data-id="'+esc(task.id)+'"><span>'+label+
      (nearest?planClockHint(time,clock,estimate):'')+'</span> <span class="appointment-title">'+esc(task.title)+'</span></button>';
  }
  var out=row(p.upcoming,true)+(p.laterDeadline!==p.upcoming?row(p.laterDeadline,false):'');
  var time=p.upcoming?.due_time?.slice(0,5);
  if(!time)return out;
  var same=p.planned.filter(function(t){return t.due_time?.slice(0,5)===time;});
  if(same.length<2)return out;
  var others=same.filter(function(t){return t!==p.upcoming&&t!==p.laterDeadline;});
  var label='Одновременно в '+esc(time)+' · дел: '+same.length;
  if(p.overlap?.sameStart&&p.overlap.first.due_time.slice(0,5)===time)
    return out+'<button type="button" class="link start-compare" data-a="compareStart" data-v="'+esc(time)+'">'+label+' · Сравнить</button>';
  if(!others.length)return out+'<p class="gh">'+label+'</p>';
  var key='starts:'+today+':'+time;
  return out+'<details class="day-fold same-start" data-day-fold="'+key+'"'+(dayFoldState()[key]?' open':'')+'><summary>'+label+'</summary>'+
    '<p class="gh">В это же время:</p>'+others.map(function(t){return '<button type="button" class="link" data-a="open" data-id="'+esc(t.id)+'">'+esc(t.title)+
      (t.deadline_date&&t.deadline_date<=today?' · '+(t.deadline_date===today?'Срок сегодня':'Срок прошёл: '+fmtDM(t.deadline_date)):'')+'</button>';}).join('')+'</details>';
}
function todayView(){
  var {goal,focusIds,today,clock,slot,nowMin,visible,selected,p}=todaySnapshot();
  var until=slot?.until,alternatives=todayAlternatives(p);
  if(until)p.refreshAt=windowRefresh(p,slot,clock);
  var boundary=p.upcoming?.due_time?.slice(0,5);
  if(until&&(!boundary||until<boundary))boundary=until;
  var hasShort=shortAlternative(p,today,clock),other=!hasShort&&otherGoalStep(p,today,clock,focusIds);
  if(boundary&&(alternatives.length||other)){
    var longest=(other?alternatives.concat(other.step):alternatives).reduce(function(max,s){return Math.max(max,DAYPLAN.stepMinutes(s));},0);
    var expiry=minuteClock(clockMinutes(boundary)-longest+1);
    if(!p.refreshAt||expiry<p.refreshAt)p.refreshAt=expiry;
  }
  var prior=interruptedTask(today,clock),priorMinutes=prior&&DAYPLAN.actionMinutes(prior);
  if(priorMinutes>p.budget&&p.budget)priorMinutes=DAYPLAN.stepMinutes(interruptedAlternative(prior,p));
  if(boundary&&priorMinutes&&p.next&&prior!==p.next&&p.budget>=priorMinutes){
    var recheck=minuteClock(clockMinutes(boundary)-priorMinutes+1);
    if(recheck>clock&&(!p.refreshAt||recheck<p.refreshAt))p.refreshAt=recheck;
  }
  var budgetText=until?'<span data-window-left="'+p.budget+'">'+p.budget+'</span>':p.budget;
  var out='<div class="top"><div><div class="date">'+fmtLong(today)+'</div><h1 class="dh">Сегодня</h1></div>'+(isPC()?'':'<button class="iconbtn" data-a="settings" aria-label="Настройки">'+I('gear')+'</button>')+'</div>';
  out+=taskModeNav()+quickForm()+(window.GROWTH?.todayPractice?.()||'');
  var light=slot?.light||!until&&nowMin===5,canPick=until||p.next&&!p.future&&p.budget!==undefined;
  var fallback=p.capacity!==0&&(light||!canPick)?dayMinimum(goal):'';
  var minimum=light&&fallback;
  var linked=!minimum&&goal&&p.capacity!==0?(goal.link_habit_ids||[]).map(findHabit).find(function(h){return !!resumeHabit(h,goal);}):null;
  var resume=linked?'<div class="habit-return" data-day-resume><button class="habit-link" data-a="habOpen" data-id="'+esc(linked.id)+'">'+esc(linked.name)+'</button>'+resumeHabit(linked,goal)+resumeActions(linked,goal)+'</div>':'';
  var option=!minimum&&!linked&&optionalGoalStep(goal,p);
  var heading=minimum&&!p.next?'Запасной шаг':option?'Шаг к цели':p.nextReason==='later'?'Позже сегодня':linked&&!p.next?'Вернуться к привычке':p.nextReason==='rest'?'Время на сегодня':p.nextReason==='review'?'Пересмотреть план':'Следующее действие';
  out+='<section class="day-plan"'+(until?' data-window-clock="'+clock+'"':'')+(p.refreshAt?' data-next-time="'+esc(p.refreshAt)+'"':'')+' aria-labelledby="day-focus"><div class="day-plan-head"><h2 id="day-focus">'+heading+'</h2><button class="btn2" data-a="dayLimits" aria-label="'+(p.capacity===null?'Задать время на сегодня':'Изменить время на сегодня')+'">Время</button></div>';
  out+=nextChoiceNote(p,selected,today);
  var loadFacts=todayLoadFacts(p,focusIds),brief=todayBudgetLine(p,loadFacts,focusIds);
  var picker='';
  if(p.capacity===0&&slot){
    var paused=until?'до '+esc(until):nowMin===5?'Мало сил · 5 мин':nowMin+' мин';
    picker='<button type="button" class="link" '+(until?'data-a="clearUntil"':'data-a="stepWindow" data-v="'+nowMin+'"')+'>На паузе: '+paused+' · Сбросить</button>';
  }else if(canPick)picker=stepPicker(light?5:until?null:nowMin,until);
  else if(fallback||light)picker='<div class="step-picker"><button type="button" data-a="stepWindow" data-v="5" aria-pressed="'+light+'">'+(light?'Сбросить режим «Мало сил»':'Мало сил · запасной шаг')+'</button></div>';
  if(!p.next)out+=picker;
  if(p.next){
    var sub=DAYPLAN.firstIncomplete(p.next),n=DAYPLAN.minutes(p.next.estimate_min,1);
    var stepMin=DAYPLAN.stepMinutes?.(sub);
    var due=p.next.deadline_date,urgent=due&&due<=today,outside=p.next.due_date!==today;
    var steps=p.next.subs||[],finished=steps.filter(function(item){return item.done;}).length;
    var allSteps=steps.length&&finished===steps.length;
    var review=p.nextReason==='review',stepAction=sub||review&&!allSteps?'dayStep':'open';
    var quickStep=sub&&sub.id&&!p.future&&steps.filter(function(item){return item.id===sub.id;}).length===1;
    var markStep=quickStep?'<button class="btn" data-a="daySubDone" data-id="'+esc(p.next.id)+'" data-v="'+esc(sub.id)+'" data-rev="'+esc(p.next.action_revision||'')+'" aria-label="Шаг сделан: '+esc(sub.t)+'">Шаг сделан</button>':'';
    var facts=[];
    if(p.next.due_time&&!outside)facts.push('<b class="day-time">'+(plannedEnd(p.next)<=clockMinutes(clock)?'Было в плане на ':'По плану в ')+esc(p.next.due_time.slice(0,5))+'</b>'+(p.future?planClockHint(p.next.due_time.slice(0,5),clock):''));
    if(urgent)facts.push('<b>'+(due===today?'Срок сегодня':'Срок прошёл: '+fmtDM(due))+'</b>'+(outside?' · Вне плана на сегодня':''));
    if(DAYPLAN.priority(p.next))facts.push(['','Важно','Очень важно','Срочно'][DAYPLAN.priority(p.next)]);
    if(steps.length)facts.push('<span role="status">Подзадачи: '+finished+' из '+steps.length+(allSteps?' · Задача ещё открыта':'')+'</span>');
    if(!sub&&n&&!review&&!p.pickedToFit&&!nowMin&&!allSteps)facts.push('Оценка: '+n+' мин');
    var check=sub||review&&!allSteps?'':'<button class="chk" data-a="chk" data-id="'+esc(p.next.id)+'" aria-label="Выполнено: '+esc(p.next.title)+'"><span></span></button>';
    out+='<div class="day-current">'+check+'<p class="day-next"><b>'+esc(sub?sub.t:p.next.title)+'</b>'+(sub?'<span class="muted day-parent"><span class="day-separator"> · </span>'+esc(p.next.title)+'</span>':'')+'</p></div>'
      +(facts.length?'<p class="gh day-facts">'+facts.join(' · ')+'</p>':'')
      +'<div class="day-actions">'+markStep+'<button class="'+(quickStep?'btn2':'btn')+'" data-a="'+stepAction+'" data-id="'+esc(p.next.id)+'" data-rev="'+esc(p.next.action_revision||'')+'">'+(sub?'К подзадаче':review&&!allSteps?'Добавить шаг':'К задаче')+'</button><button class="btn2" data-a="moveOpen" data-id="'+esc(p.next.id)+'">'+(p.next.recur&&p.next.recur!=='none'?'Расписание':outside&&!p.next.due_date?'Запланировать':'Перенести')+'</button>'+
      (n===null&&canEstimate(p.next)?'<button class="btn2" data-a="estimateOpen" data-id="'+esc(p.next.id)+'">'+(sub?'Оценить всю задачу':'Оценить время')+'</button>':'')+'</div>';
    if(stepMin){
      var fitHint=p.future||p.budget==null?'':stepMin<=p.budget?'По оценке шаг помещается.':'Шаг длиннее доступного времени. Можно разбить его или пересмотреть план.';
      out+='<p class="gh day-step-time"><b>Шаг: '+stepMin+' мин</b> · '+(n?'вся задача: '+n+' мин':'вся задача не оценена')+'. '+
        (!p.future&&p.budget!=null?'Доступно '+budgetText+' мин'+(p.timeBound?' до следующего дела':'')+'. ':'')+fitHint+
        (n&&stepMin>n?' Оценка шага больше оценки задачи. Проверь время.':'')+'</p>';
      if(quickStep&&p.budget!=null&&stepMin>p.budget&&canBatchSteps(p.next)){
        out+='<button type="button" class="link" data-a="daySplit" data-id="'+esc(p.next.id)+'" data-v="'+esc(sub.id)+'" data-rev="'+esc(p.next.action_revision||'')+'">'+(nextBreakable(p.next,p.budget)?'Разбить шаг или добавить подготовку':'Разбить шаг на части')+'</button>';
      }
    }
    out+=nextAppointments(p,today,clock)+brief+picker;
    if(!dayFoldState().plannedList?.choice&&hasShort){
      out+='<button type="button" class="link next-toggle" data-a="shortAlternatives" data-day="'+today+'">Что ещё помещается по оценке?</button>';
    }else if(!dayFoldState().plannedList?.choice&&other){
      out+='<button type="button" class="link next-toggle" data-a="shortAlternatives" data-day="'+today+'" data-v="goal" data-id="'+esc(other.task.id)+'" data-step="'+esc(other.step.id)+'" data-duration="'+DAYPLAN.stepMinutes(other.step)+'">Проверить порядок шагов к цели · '+DAYPLAN.stepMinutes(other.step)+' мин</button>';
    }
    if(alternatives.length){
      out+=alternativePanel(p.next,alternatives);
    }else if(quickStep&&review&&!stepMin&&canEstimate(p.next)){
      out+='<button type="button" class="link" data-a="dayStepTime" data-id="'+esc(p.next.id)+'" data-v="'+esc(sub.id)+'" data-rev="'+esc(p.next.action_revision||'')+'">Оценить только шаг</button>';
    }
    out+=otherCommitments(p,today,clock,selected,prior);
    if(!stepMin){
      if(p.pickedToFit&&!nowMin)out+='<p class="gh day-fit">'+(p.timeBound?'До '+esc(p.upcoming.due_time.slice(0,5)):'В доступное время')+' по оценке поместится '+(sub?'вся задача':'это дело')+' — '+n+' мин.</p>';
      if(nowMin&&p.budget!=null&&!review&&!p.future)out+='<p class="gh">Сейчас до '+budgetText+' мин'+(p.timeBound?' до следующего дела':p.budget<nowMin?' с учётом резерва':'')+'. '+(urgent?'Сначала дело со сроком.':'На дело — '+n+' мин по оценке.')+'</p>';
      if(review&&!allSteps)out+='<p class="gh">'+(n===null?'Есть '+budgetText+' мин. Время дела неизвестно. ':'На всю задачу по твоей оценке нужно '+n+' мин, доступно '+(budgetText??p.capacity)+' мин. ')+(sub?'Время подзадачи неизвестно. Возьмись за неё, если она помещается в это время.':'Если дело не помещается, запиши одно небольшое действие, с которого можно начать.')+' Можно пересмотреть план — срок сам не изменится.</p>';
      else if(!allSteps&&n===null&&(sub||!canEstimate(p.next)))out+='<p class="gh">'+(sub?'Время подзадачи неизвестно.':'Время ещё не оценено. Если дело большое, наметь в карточке один небольшой шаг.')+'</p>';
    }
    if(focusIds.includes(p.next.id))out+='<button type="button" class="day-goal" data-a="go" data-v="cycle">Цель недели: '+esc(goal.title)+'</button>'+(window.GROWTH?.intention?.(goal)||'');
    out+=nextGoalLink(p.next,focusIds.includes(p.next.id)?goal.id:null);
    if(goal?.stageIds?.includes(p.next.id))out+='<p class="gh day-stage">'+esc(goal.stageLabel)+'</p>';
  }else if(p.nextReason==='rest'){
    out+='<p class="day-next">На задачи сегодня нет выделенного времени.</p>';
    out+=restDeadlines(p,today);
  }else if(minimum){
    out+=minimum;
  }else if(linked){
    out+=resume;
  }else if(option){
    var duration=DAYPLAN.minutes(option.estimate_min,1);
    out+='<button type="button" class="day-goal" data-a="go" data-v="cycle">К цели: '+esc(goal.title)+'</button>'+
      (goal.stageIds?.includes(option.id)?'<p class="gh day-stage">'+esc(goal.stageLabel)+'</p>':'')+
      '<p class="day-next"><b>'+esc(option.title)+'</b></p><p class="gh">Без даты · '+(duration?duration+' мин по оценке':'время не оценено')+
      (option.deadline_date?' · срок '+esc(fmtDM(option.deadline_date)):'')+'</p>'+
      '<div class="day-actions"><button class="btn" data-a="moveOpen" data-id="'+esc(option.id)+'">Выбрать день</button>'+
      '<button class="btn2" data-a="open" data-id="'+esc(option.id)+'">К задаче</button></div>'+
      '<button class="day-goal" data-a="go" data-v="inbox">Разобрать входящие</button>';
  }else{
    out+='<p class="day-next">Сегодня нет открытых задач в плане.</p><div class="day-actions"><button class="btn2" data-a="go" data-v="inbox">Разобрать входящие</button></div>';
  }
  if(p.next&&minimum)out+=minimum;
  if(!p.next)out+=brief;
  out+=dayOverlap(p.overlap,p.overlapGroups)+dayLoad(p,loadFacts)+'</section>'+dayLinks(p,today);
  out+=deadlineSection(p,today);
  out+=upcomingPlans(visible,today,option);
  out+=window.GROWTH?.yesterdayPrompt?.()||'';
  out+=taskReview(p.carry,today);
  if(p.next&&linked&&resume&&(p.planned.length+p.deadlines.length>=8||p.carry.length>=3)){
    var step=habitReturnState(linked,goal)?.step;
    if(step?.minimum){
      var foldKey='resume:'+today+':'+goal.id+':'+linked.id;
      out+='<details class="day-fold resume-one" data-day-fold="'+esc(foldKey)+'"'+(dayFoldState()[foldKey]?' open':'')+'>'+
        '<summary>Можно начать с малого · '+esc(linked.name)+'</summary>'+resume+'</details>';
      resume='';
    }
  }
  out+=planSection(p,today);
  out+=habitsRow();
  if(p.next)out+=resume;
  if(p.carry.length)out+=dayFold('carry','Раньше в плане',p.carry,'overdue');
  if(p.done.length)out+=dayFold('done','Выполнено в плане',p.done,'today');
  if(window.CYCLE)out+=CYCLE.homeCard();
  return out;
}
function clearSearchButton(id,value){
  return '<button type="button" class="iconbtn" id="clear-'+id+'" aria-label="Очистить поиск"'+(value?'':' style="display:none"')+'>'+I('x')+'</button>';
}
// Page only the rendered rows. Keep ordering, totals and search on the full set.
var taskPageSize=12;
function taskPages(){
  var day=T(),all=PlanBudget.taskPages;
  if(!all||all.day!==day)all=PlanBudget.taskPages={day:day,lists:new Map()};
  if(!all.lists.has(UI.filter))all.lists.set(UI.filter,{});
  var pages=all.lists.get(UI.filter),query=UI.taskQuery.trim();
  if(pages.query!==query){pages.query=query;pages.search=pages.steps=taskPageSize;pages.showOutside=false;}
  return pages;
}
function listStepAllowed(t,step){
  return !!(t&&step&&t.owner===ME&&!t.assignee&&!t.done&&!t.archived_at&&mineVisible(t)&&
    !['pending','archived'].includes(t.status)&&(!t.list_id||listOf(t)&&!isShared(listOf(t)))&&
    currentSubstep(t,step.id)===step);
}
function listStepContext(v,id,el){
  var page=el?.closest('#task-page-steps,#task-page-outside');
  if(UI.sheet||!page?.isConnected||staleDayAction())return;
  var t=findTask(id),step=t&&DAYPLAN.firstIncomplete(t),pages=taskPages();
  if(!pages.showSteps||!listStepAllowed(t,step)||step.id!==v||el.dataset.rev!==(t.action_revision||'')||
     (UI.filter==='all'?hiddenTask(t):t.list_id!==UI.filter))return;
  return {task:t,step:step,pages:pages,query:pages.query,scope:pages.stepScope,pageId:page.id,
    index:Array.from(page.querySelectorAll('.task')).indexOf(el.closest('.task'))};
}
function focusListStep(ref,action){
  if(UI.sheet||taskPages()!==ref.pages||!ref.pages.showSteps||ref.pages.query!==ref.query||ref.pages.stepScope!==ref.scope)return;
  var rows=Array.from(document.querySelectorAll('#'+ref.pageId+' .task'));
  var row=rows.find(function(r){return r.querySelector('[data-a="open"]').dataset.id===ref.task.id;})||
    Array.from(document.querySelectorAll('#task-page-outside .task,#task-page-steps .task')).find(function(r){return r.querySelector('[data-a="open"]').dataset.id===ref.task.id;})||rows[Math.min(ref.index,rows.length-1)];
  var target=row?.querySelector('[data-a="'+action+'"]')||row?.querySelector('[data-a="open"]')||
    document.querySelector('#task-results [data-a="stepScope"][aria-pressed="true"]');
  target=target||document.querySelector('[data-a="taskSteps"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function listAlternative(t,scope){
  if(!['5','15','30'].includes(scope)||!canEstimate(t)||!listStepAllowed(t,DAYPLAN.firstIncomplete(t)))return;
  if(!(DAYPLAN.stepMinutes(DAYPLAN.firstIncomplete(t))>Number(scope)))return;
  return fittingLaterStep(t,Number(scope));
}
function listAlternatives(items,scope){
  if(scope==='unknown')return '';
  var choices=[];
  for(var t of items.slice().sort(sorter)){
    var step=listAlternative(t,scope);
    if(!step)continue;
    choices.push('<button type="button" class="btn2" data-a="listAlternative" data-id="'+esc(t.id)+'" data-v="'+esc(step.id)+'" data-rev="'+esc(t.action_revision||'')+'">'+
      esc(t.title)+' · '+esc(step.t)+' · '+DAYPLAN.stepMinutes(step)+' мин</button>');
    if(choices.length===3)break;
  }
  return choices.length?'<div class="step-options" id="step-alternatives"><p class="gh">В этих задачах есть короткие шаги дальше по списку. Если порядок не важен, выбери шаг и сделай его следующим.</p>'+choices.join('')+'</div>':'';
}
function stepPlanGuard(t){
  var step=t&&DAYPLAN.firstIncomplete(t);
  if(!listStepAllowed(t,step)||!canEstimate(t)||hiddenTask(t)||!DAYPLAN.stepMinutes(step))return null;
  return {key:step.id,text:step.t,minutes:DAYPLAN.stepMinutes(step),estimate:t.estimate_min??null,
    due:t.due_date||null,time:t.due_time||null,deadline:t.deadline_date||null,revision:t.action_revision||null};
}
function stepPlanCurrent(s,t){
  if(s?.conflictGuard)return canAdjustOverlap(t)&&s.conflictGuard===moveMinutesGuard(t);
  if(s?.reviewDeadline)return s.reviewDeadline===reviewDeadlineGuard(t);
  if(s?.upcomingCheck)return s.upcomingCheck===upcomingGuard(t);
  if(s?.decisionCheck)return !!window.GROWTH?.decisionPlanCurrent?.(s.decisionCheck,t);
  return !s?.stepPlan||sameValue(s.stepPlan.guard,stepPlanGuard(t));
}
function stepPlanSummary(s){
  if(s.decisionCheck?.step)return '<p class="gh" data-decision-plan>Подзадача: '+esc(s.decisionCheck.step)+
    '. День выполнения меняется для всей задачи. Крайний срок не изменится.</p>';
  var g=s.stepPlan?.guard;
  if(!g)return '';
  var total=s.moveEstimate?.minutes||DAYPLAN.minutes(g.estimate,1);
  return '<p class="gh" data-step-plan>Следующий шаг: '+esc(g.text)+' · '+g.minutes+' мин. '+
    (total?'В план дня войдёт вся задача: '+total+' мин.':'В план дня войдёт вся задача. Её время пока не оценено.')+'</p>';
}
function nextStepRow(t,g){
  var step=DAYPLAN.firstIncomplete(t),minutes=DAYPLAN.stepMinutes(step),facts=[];
  if(minutes)facts.push(minutes+' мин');
  if(t.due_date)facts.push('План: '+dayWord(t.due_date)+(t.due_time?' · '+t.due_time.slice(0,5):''));
  if(t.deadline_date)facts.push((t.deadline_date<T()?'Срок прошёл: ':'Срок: ')+deadlineDate(t.deadline_date));
  if(DAYPLAN.priority(t))facts.push(['','Важно','Очень важно','Срочно'][DAYPLAN.priority(t)]);
  var mark=listStepAllowed(t,step)?'<button type="button" class="btn2" data-a="listStepDone" data-id="'+esc(t.id)+'" data-v="'+esc(step.id)+'" data-rev="'+esc(t.action_revision||'')+'" aria-label="Шаг сделан: '+esc(step.t)+'">Шаг сделан</button>':'';
  if(mark&&!minutes&&canEstimate(t))mark='<div class="step-options">'+mark+
    '<button type="button" class="link" data-a="listStepTime" data-id="'+esc(t.id)+'" data-v="'+esc(step.id)+'" data-rev="'+esc(t.action_revision||'')+'" aria-label="Оценить шаг: '+esc(step.t)+'">Оценить</button></div>';
  if(mark&&minutes&&stepPlanGuard(t))mark='<div class="step-options">'+mark+
    '<button type="button" class="link" data-a="listStepPlan" data-id="'+esc(t.id)+'" data-v="'+esc(step.id)+'" data-rev="'+esc(t.action_revision||'')+'" aria-label="План задачи: '+esc(t.title)+'">План задачи</button></div>';
  return '<div class="task" data-step-task="'+esc(t.id)+'" data-plan-group="'+esc(taskPositionKey(t,g)+'|'+step.id)+'"><button type="button" class="tb" data-a="open" data-id="'+esc(t.id)+'"><span class="tt">'+esc(step.t)+'</span><span class="step-hit">'+esc(t.title)+'</span>'+
    '<span class="meta">'+facts.map(function(f){return '<span>'+esc(f)+'</span>';}).join('')+'</span></button>'+mark+'</div>';
}
function taskPage(items,g,label){
  var pages=taskPages(),limit=pages[g]||taskPageSize;
  // A new task can push the last visible row just past the page boundary.
  // Never expand more than one extra page, or follow a re-prioritized row.
  if(pages.returnAnchors&&items.slice(limit,limit+taskPageSize).some(function(t){
    var step=(g==='steps'||g==='outside')&&DAYPLAN.firstIncomplete(t);
    var a=pages.returnAnchors.get((step?'step:':'task:')+t.id);
    return a&&a.group===taskPositionKey(t,g)+(step?'|'+step.id:'');
  }))pages[g]=limit+=taskPageSize;
  var left=items.length-limit;
  var rows=items.slice(0,limit).map(function(t){return (g==='steps'||g==='outside')&&DAYPLAN.firstIncomplete(t)?nextStepRow(t,g):taskRow(t,g,g==='search'?searchFor(UI.taskQuery):null);}).join('');
  return '<div id="task-page-'+g+'">'+rows+(left>0?
    '<button class="btn2" type="button" data-a="taskMore" data-v="'+g+'" aria-label="'+label+': показать ещё '+Math.min(taskPageSize,left)+' из оставшихся '+left+'">Ещё '+Math.min(taskPageSize,left)+' · показано '+limit+' из '+items.length+'</button>':'')+'</div>';
}
function taskMatches(ms){
  ms.sort(sorter);
  return sec('Результаты',String(ms.length))+(ms.length?taskPage(ms,'search','Результаты'):'<p class="empty">Ничего не найдено.</p>');
}
function tasksView(){
  var fl=UI.filter!=='all'?findList(UI.filter):null;if(UI.filter!=='all'&&!fl)UI.filter='all';
  if(!fl&&UI.tasksMode==='today')return todayView();
  var out='<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">'+(fl?esc(fl.name):'Задачи')+'</h1></div>'+(isPC()?'':'<button class="iconbtn" data-a="settings" aria-label="Настройки">'+I('gear')+'</button>')+'</div>';
  if(fl&&fl.owner===ME&&window.GROWTH){
    var data=GROWTH.data();
    if(data.ok)data.goals.forEach(function(g){
      var at=(g.link_list_ids||[]).indexOf(fl.id);
      if(g.owner===ME&&at>=0&&g.status!=='archived')out+='<button type="button" class="day-goal" data-a="grProjectGoal" data-v="'+esc(g.id)+'">К цели: '+esc(g.title)+' · этап '+(at+1)+'</button>';
    });
  }
  out+=taskModeNav()+quickForm()+filterChips();
  out+='<div class="search">'+I('search')+FORMUI.line('id="task-q" role="searchbox" placeholder="Текст или срок завтра" aria-description="Поиск по тексту, времени, дню плана или сроку. Например: без плана, срок прошёл, демо 9:30." aria-label="Поиск по задачам"',UI.taskQuery)+clearSearchButton('task-q',UI.taskQuery)+'</div>';
  return out+'<div id="task-results">'+taskResults(fl)+'</div>';
}
function taskResults(fl){
  var out='';
  var ts=myTasks().filter(function(t){return UI.filter==='all'?!hiddenTask(t):t.list_id===UI.filter;});
  var pages=taskPages(),matches=UI.taskQuery.trim()?taskSearch(UI.taskQuery.trim()):null;
  if(matches)ts=ts.filter(matches);
  var actions=ts.filter(function(t){return !t.done&&!t.archived_at&&!['archived','done','pending'].includes(t.status);});
  var steps=actions.filter(DAYPLAN.firstIncomplete),plain=actions.length-steps.length;
  if(pages.showSteps||steps.length||plain>1){
    out+='<button type="button" class="fchip" data-a="taskSteps" data-v="'+(steps.length?'steps':'tasks')+'" aria-pressed="'+!!pages.showSteps+'">'+(pages.showSteps?'Все задачи списка':steps.length?'Следующие шаги · '+steps.length:'По времени задач · '+plain)+'</button>';
    if(pages.showSteps){
      var scope=pages.stepScope||'all',mixed=pages.includeTasks;
      if(plain&&(!mixed||steps.length))out+='<button type="button" class="fchip'+(mixed?' on':'')+'" data-a="includeTasks" aria-pressed="'+!!mixed+'">'+
        ('Включить без шагов · '+plain)+'</button>';
      if(mixed){
        steps=actions;
        out+='<p class="gh">Время первого открытого шага, а если шагов не осталось — всей задачи.</p>';
      }
      if(steps.length||scope!=='all'){
        out+='<div class="chipsrow" role="group" aria-label="Длительность следующего '+(mixed?'действия':'шага')+'">'+
          [['all','Все'],['5','До 5 мин'],['15','До 15 мин'],['30','До 30 мин'],['unknown','Без оценки']].map(function(pair){
            return '<button type="button" class="fchip'+(scope===pair[0]?' on':'')+'" data-a="stepScope" data-v="'+pair[0]+'" aria-pressed="'+(scope===pair[0])+'">'+pair[1]+'</button>';
          }).join('')+'</div>';
      }
      if(scope!=='all'&&steps.length){
        var candidates=steps;
        steps=steps.filter(function(t){
          var step=DAYPLAN.firstIncomplete(t),n=step?DAYPLAN.stepMinutes(step):DAYPLAN.minutes(t.estimate_min,1);
          return scope==='unknown'?!n:n&&n<=Number(scope);
        });
        var shown=new Set(steps),today=T(),outside=candidates.filter(function(t){
          return !shown.has(t)&&asDay(t.deadline_date)&&t.deadline_date<=today;
        });
        if(outside.length){
          out+='<button type="button" class="btn2" data-a="outsideTime" aria-expanded="'+!!pages.showOutside+'">'+
            (pages.showOutside?'Скрыть':'Показать')+' вне фильтра времени: срок сегодня или прошёл · '+outside.length+'</button>';
          if(pages.showOutside){
            outside.sort(function(a,b){return a.deadline_date.localeCompare(b.deadline_date)||sorter(a,b);});
            out+=sec('Вне фильтра времени',String(outside.length),true)+taskPage(outside,'outside','Вне фильтра времени');
          }
        }
        if(!steps.length)return out+'<p class="empty" role="status">Нет '+(mixed?'действий':'следующих шагов')+' с такой оценкой. Выбери другую длительность.</p>'+listAlternatives(candidates,scope);
      }
      var heading=mixed?'Задачи и шаги':'Следующие шаги';
      return out+sec(heading,String(steps.length))+(steps.length?taskPage(steps.sort(sorter),'steps',heading):
        '<p class="empty">'+(mixed?(UI.taskQuery.trim()?'Нет открытых задач по запросу.':'Открытых задач нет.'):UI.taskQuery.trim()?'Нет задач с открытыми шагами по запросу.':'Открытых шагов нет.')+'</p>');
    }
  }
  if(UI.taskQuery.trim())return out+taskMatches(ts);
  var groups={};ts.forEach(function(t){var g=groupOf(t);if(g)(groups[g]=groups[g]||[]).push(t);});
  var todays=groups.today||[],openN=todays.filter(function(t){return !t.done;}).length;
  var names={today:'Сегодня',overdue:'Раньше в плане',tomorrow:'Завтра',week:'На неделе',later:'Потом',nodate:fl&&fl.hidden?'В списке':'Без плана'};
  var parts={},keys=Object.keys(names).filter(function(g){return groups[g]?.length;});
  var jumps=keys.length>1&&keys.reduce(function(n,g){return n+groups[g].length;},0)>taskPageSize;
  if(jumps)out+='<div class="chipsrow" id="task-jumps" role="group" aria-label="Перейти к разделу">'+keys.map(function(g){
    return '<button class="fchip" data-a="taskJump" data-v="'+g+'">'+names[g]+' · '+groups[g].length+'</button>';
  }).join('')+'</div>';
  if(!fl&&!todays.length)groups.today=todays;
  Object.keys(names).forEach(function(g){
    var items=groups[g];if(!items)return;
    var n=g==='today'?(items.length?(items.length-openN)+' из '+items.length:''):String(items.length);
    var p=sec(names[g],n,g==='overdue');
    if(g==='today'&&!openN&&!fl)p+='<div class="alldone">'+I('award')+'<div>Все задачи на сегодня выполнены.<br>Можно отдыхать.</div></div>';
    parts[g]='<section id="task-group-'+g+'">'+p+taskPage(items.sort(sorter),g,names[g])+
      (jumps&&items.length?'<button type="button" class="link" data-a="taskReturn" data-v="'+g+'">К разделам</button>':'')+'</section>';
  });
  if(isPC()){
    var c1=(parts.today||'')+(parts.overdue||''),c2=(parts.tomorrow||'')+(parts.week||'')+(parts.later||'')+(parts.nodate||'');
    out+='<div class="pgrid'+(c1&&c2?'':' one')+'">'+(c1?'<div>'+c1+'</div>':'')+(c2?'<div>'+c2+'</div>':'')+'</div>';
  }else out+=(parts.today||'')+(parts.overdue||'')+(parts.tomorrow||'')+(parts.week||'')+(parts.later||'')+(parts.nodate||'');  if(fl&&!ts.length)out+='<div class="empty">В списке пока пусто.</div>';
  if(fl){out+='<div class="hint"><button class="link" data-a="listEdit" data-id="'+fl.id+'">Настроить список</button>'+(fl.hidden?' · скрытый список: его задачи не видны во «Все»':'')+'</div>';}
  return out;
}
function inboxGoals(){
  var data=window.GROWTH?.data();
  return data?.ok&&GROWTH.linkInbox?data.goals.filter(function(g){return g.owner===ME&&g.status==='active';}):[];
}
function inboxCandidate(t){
  return t&&t.owner===ME&&!t.done&&!t.archived_at&&!t.due_date&&!t.assignee&&!t.list_id&&
    !['pending','declined','archived'].includes(t.status)&&!hiddenTask(t);
}
function inboxGoalAvailable(g,id){
  var ids=g.link_task_ids||[];
  return ids.length<20&&!ids.includes(id);
}
function inboxProjects(goals,taskId){
  var links=new Map(),shared=new Set((D.members||[]).map(function(m){return m.list_id;}));
  (goals||inboxGoals()).forEach(function(g){
    (g.link_list_ids||[]).forEach(function(id,index){
      if(!links.has(id))links.set(id,[]);
      links.get(id).push({id:g.id,title:g.title,stage:index+1,due:g.due_day||null,direct:!!taskId&&!!g.link_task_ids?.includes(taskId)});
    });
  });
  return D.lists.filter(function(l){return l.owner===ME&&!l.hidden&&!shared.has(l.id)&&links.has(l.id);})
    .map(function(l){
      var group=links.get(l.id).sort(function(a,b){return Number(b.direct)-Number(a.direct)||a.stage-b.stage;});
      return {id:l.id,name:l.name,goals:group,linked:group[0].direct};
    }).sort(function(a,b){return Number(b.linked)-Number(a.linked)||(a.linked?a.goals[0].stage-b.goals[0].stage:0);});
}
function inboxProjectButton(t,goals){
  if(!inboxCandidate(t)||!inboxProjects(goals).length)return '';
  return '<button type="button" class="link" data-a="inboxProject" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'">В проект</button>';
}
function projectSource(s){
  if(s?.type!=='inbox-project'||!currentSession(s.owner,s.epoch)||UI.view!=='inbox'||s.day!==T()||
     s.query!==UI.inboxQuery.trim()||s.scope!==PlanBudget.inboxList||s.review!==s.scope.review)return null;
  var t=findTask(s.id);
  if(!inboxCandidate(t)||!inboxProjectCurrent(t,s.scope)||!sameValue(inboxGoalItem(t),s.item))return null;
  return t;
}
function inboxProjectRows(s){
  var rows=s.projects.filter(function(p){
    return (!s.linkedOnly||p.linked)&&DAYPLAN.match({title:p.name,details:p.goals.map(function(g){return g.title;}).join(' ')},s.search);
  }),left=rows.length-s.limit;
  return '<p class="gh" role="status">'+(rows.length?'Личные проекты: '+rows.length:'Подходящих проектов нет.')+'</p>'+
    rows.slice(0,s.limit).map(function(p){
      return '<button type="button" class="btn2" data-a="projectPick" data-id="'+esc(p.id)+'">'+esc(p.name)+'<br>'+
        p.goals.map(function(g){return esc(g.title)+' · этап '+g.stage+(g.direct?' · задача уже связана':'');}).join('<br>')+'</button>';
    }).join('')+(left>0?'<button class="link" data-a="projectPage">Ещё '+Math.min(left,8)+'</button>':'');
}
function inboxProjectBody(s){
  var t=projectSource(s),p=s.selected;
  if(!t||s.stale)return '<p role="status">Задача, проект или доступ изменились. Открой выбор заново.</p>';
  var title='<p class="day-next"><b>'+esc(t.title)+'</b></p>';
  if(p)return title+'<p class="gh">Личный проект: <b>'+esc(p.name)+'</b></p>'+
    p.goals.map(function(g){return '<p class="gh">Цель: '+esc(g.title)+' · этап '+g.stage+(g.direct?' · задача уже связана':'')+'</p>';}).join('')+
    '<p class="gh">Дело уйдёт из входящих. Крайний срок и прямые связи с целями сохранятся.</p>'+
    '<button type="button" class="btn" data-a="projectApply"'+(s.busy?' disabled':'')+'>Перенести в проект</button>'+
    (!t.recur||t.recur==='none'?'<button type="button" class="btn2" data-a="projectPlan"'+(s.busy?' disabled':'')+'>В проект и выбрать день</button>':'')+
    (s.projects.length>1?'<button type="button" class="link" data-a="projectBack"'+(s.busy?' disabled':'')+'>Другой проект</button>':'');
  return title+(s.projects.length>8?'<div class="search">'+I('search')+FORMUI.line('id="project-q" role="searchbox" aria-label="Поиск по проектам и целям" placeholder="Проект или цель"',s.search)+clearSearchButton('project-q',s.search)+'</div>':'')+
    (s.linkedCount&&s.linkedCount<s.projects.length?'<button type="button" class="btn2" data-a="projectLinked" aria-pressed="'+!!s.linkedOnly+'">'+
      (s.linkedOnly?'Показать все проекты':'По связанным целям · '+s.linkedCount)+'</button>':'')+
    '<div class="review-patterns" id="inbox-projects">'+inboxProjectRows(s)+'</div>';
}
function inboxProjectGuard(t){
  return {owner:t.owner,action_revision:t.action_revision||null,done:false,list_id:t.list_id||null,
    archived_at:null,assignee:null,due_date:null,status:t.status??null};
}
async function verifyInboxProject(s,t,p,sheet){
    var results=await Promise.all([
      q(sb.from('lists').select('id,name,owner,hidden').eq('id',p.id).eq('owner',s.owner).maybeSingle()),
      q(sb.from('list_members').select('list_id').eq('list_id',p.id).limit(1)),
      q(sb.from('growth_goals').select('id,title,owner,status,due_day,link_list_ids,link_task_ids').eq('owner',s.owner).eq('status','active').in('id',p.goals.map(function(g){return g.id;})))
    ]);
    if(UI.sheet!==sheet||!currentSession(s.owner,s.epoch))return;
    var list=results[0];
    if(!projectSource(s)||!list||list.hidden||list.name!==p.name||results[1].length||
       !sameValue(inboxProjects(null,t.id).find(function(x){return x.id===p.id;}),p)||
       !p.goals.every(function(g){return results[2].some(function(row){return row.id===g.id&&row.title===g.title&&(row.due_day||null)===g.due&&row.link_list_ids?.[g.stage-1]===p.id&&!!row.link_task_ids?.includes(t.id)===g.direct;});})){
      s.stale=true;return;
    }
    return true;
}
async function applyInboxProject(v,id,el){
  var s=UI.sheet,t=projectSource(s),p=s?.selected;
  if(!el?.isConnected||!p||s.busy||s.stale)return;
  if(!t){renderSheet();return;}
  s.busy=true;renderSheet();
  try{
    if(!await verifyInboxProject(s,t,p,s))return;
    var readBack=false;
    var before=await patchTask(t.id,{list_id:p.id},inboxProjectGuard(t),function(row){
      readBack=row.owner===s.owner&&row.list_id===p.id&&!row.archived_at;return readBack;
    });
    if(!before||!currentSession(s.owner,s.epoch))return;
    var moved=findTask(t.id);
    if(UI.sheet===s)closeSheet();
    if(!moved||moved.list_id!==p.id||moved.done||moved.assignee||moved.due_date||readBack){
      toast('Показано текущее состояние задачи.');return;
    }
    var guard=inboxProjectGuard(moved);
    toast('В проекте «'+p.name+'»',async function(){
      if(currentSession(s.owner,s.epoch))await patchTask(t.id,{list_id:null},guard);
    });
  }catch(e){if(UI.sheet===s&&currentSession(s.owner,s.epoch))toast('Не удалось проверить проект. Попробуй ещё раз.');}
  finally{s.busy=false;if(UI.sheet===s)renderSheet();}
}
function inboxReviewGoals(t,pending){
  if(!inboxCandidate(t))return '';
  var goals=inboxGoals(),linked=goals.filter(function(g){return g.link_task_ids?.includes(t.id);});
  var group=pending?.filter(inboxCandidate)||[];
  var multi=group.length>1&&goals.some(function(g){return group.some(function(row){return inboxGoalAvailable(g,row.id);});});
  function link(g){
    return '<button type="button" class="day-goal" data-a="sourceGoal" data-kind="inbox" data-id="'+esc(t.id)+'" data-v="'+esc(g.id)+'" data-rev="'+esc(t.action_revision||'')+'">Цель: '+esc(g.title)+'</button>';
  }
  return (linked.length?'<div data-inbox-links>'+link(linked[0])+
    (linked.length>1?'<details><summary>Другие цели · '+(linked.length-1)+'</summary>'+linked.slice(1).map(link).join('')+'</details>':'')+'</div>':'')+
    (goals.some(function(g){return inboxGoalAvailable(g,t.id);})?
      '<button class="link" type="button" data-a="inboxGoalOpen" data-v="review" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'">'+
      (linked.length?'Связать ещё с одной целью':'Связать с целью')+'</button>':'')+
    (multi?'<button type="button" class="link" data-a="inboxGoalOpen" data-v="recent" data-id="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'">К цели: выбрать из списка · '+group.length+'</button>':'')+
    inboxProjectButton(t,goals);
}
function inboxGoalCurrent(s){
  if(!s||s.type!=='inbox-goal'||s.epoch!==sessionEpoch||s.day!==T())return false;
  if(s.journalCheck){
    if(!window.GROWTH?.journalLinkCurrent?.(s.journalCheck,findTask(s.items[0].id)))return false;
  }else if(s.scope!==PlanBudget.inboxList||UI.view!=='inbox'||UI.inboxQuery.trim()!==s.query)return false;
  if(s.inboxCheck&&!inboxPlanCurrent(s,findTask(s.items[0].id)))return false;
  if(s.recentReview&&(s.scope.review!==s.recentReview||!s.recentReview.previous||
    !s.items.every(function(item){return s.recentReview.ids.has(item.id)&&!s.recentReview.skipped.has(item.id);})))return false;
  var g=inboxGoals().find(function(goal){return goal.id===s.goal.id;});
  return !!g&&g.title===s.goal.title&&g.due_day===s.goal.due_day&&g.note===s.goal.note&&g.updated_at===s.goal.updated_at&&sameValue(g.link_task_ids||[],s.goal.link_task_ids);
}
function inboxExcerpt(value,query){
  var text=String(value||'').trim().replace(/\s+/g,' ');
  if(text.length<=120)return text;
  function norm(s){return s.toLocaleLowerCase('ru').replace(/ё/g,'е');}
  var plain=norm(text),at=-1;
  norm(query||'').split(/\s+/).filter(Boolean).sort(function(a,b){return b.length-a.length;}).some(function(word){
    at=plain.indexOf(word);return at>=0;
  });
  var start=Math.max(0,Math.min(text.length-120,at-35));
  return (start?'…':'')+text.slice(start,start+120)+(start+120<text.length?'…':'');
}
function inboxGoalInfo(g,query){
  return [asDay(g.due_day)?'Ориентир: '+deadlineDate(g.due_day):'',inboxExcerpt(g.note,query)].filter(Boolean).join(' · ');
}
function inboxGoalOptions(s){
  if(!inboxGoalCurrent(s.back))return '<p role="status">Подборка изменилась. Открой выбор заново.</p>';
  var goals=inboxGoals().filter(function(g){
    return DAYPLAN.match({title:g.title,details:[g.note,g.due_day,asDay(g.due_day)?deadlineDate(g.due_day):''].join(' ')},s.query);
  }),left=goals.length-s.limit;
  return '<p class="gh" role="status">'+(goals.length?'Найдено целей: '+goals.length:'Совпадений нет. Измени запрос.')+'</p>'+
    goals.slice(0,s.limit).map(function(g){
      var current=g.id===s.back.goal.id,info=inboxGoalInfo(g,s.query),linked=g.link_task_ids||[];
      var status=s.back.inboxCheck&&linked.includes(s.back.items[0].id)?'Уже связано':linked.length>=20?'Нет места для новых связей':'';
      return '<button type="button" class="btn2" data-a="inboxGoalPick" data-id="'+esc(g.id)+'" data-rev="'+esc(g.updated_at||'')+'" aria-pressed="'+current+'">'+
        (current?'✓ Выбрано · ':'')+esc(g.title)+(info?'<br>'+esc(info):'')+(status?'<br>'+status:'')+'</button>';
    }).join('')+(left>0?'<button type="button" class="link" data-a="inboxGoalPage">Ещё '+Math.min(left,8)+'</button>':'');
}
function inboxGoalPicker(s){
  return '<div class="search">'+I('search')+FORMUI.line('id="inbox-target-q" role="searchbox" aria-label="Найти цель" placeholder="Название, дата или заметка"',s.query)+clearSearchButton('inbox-target-q',s.query)+'</div>'+
    (!s.back.inboxCheck&&s.back.keys.size?'<p class="gh">При смене цели нужно будет выбрать задачи заново.</p>':'')+
    '<div class="review-patterns" id="inbox-target-results">'+inboxGoalOptions(s)+'</div>';
}
function inboxGoalItem(t){
  return {id:t.id,title:t.title,deadline_date:t.deadline_date,action_revision:t.action_revision,
    details:t.details,estimate_min:t.estimate_min,subs:(t.subs||[]).map(function(step){return {id:step.id,t:step.t,done:step.done};})};
}
function inboxItemContext(t,s,match){
  var similar=s.similar.has(t.title.trim().toLowerCase()),parts=[];
  var hit=stepHit(t,match);
  if(hit)parts.push(hit);
  else if(similar){
    var first=DAYPLAN.firstIncomplete(t);
    if(first)parts.push('<span class="step-hit">Дальше: '+esc(inboxExcerpt(first.t,s.query))+'</span>');
  }
  if(t.details&&(similar||match&&!match(Object.assign({},t,{details:''}))))
    parts.push('<span class="step-hit">'+esc(inboxExcerpt(t.details,s.query))+'</span>');
  if(similar&&DAYPLAN.minutes(t.estimate_min,1))parts.push('<span class="step-hit">'+esc(t.estimate_min)+' мин</span>');
  return parts.join('');
}
function journalGoalDates(t,g){
  var facts=[asDay(t.due_date)?'План: '+deadlineDate(t.due_date):'Без дня плана'];
  if(asDay(t.deadline_date))facts.push('Крайний срок: '+deadlineDate(t.deadline_date));
  if(asDay(g.due_day))facts.push('Ориентир цели: '+deadlineDate(g.due_day));
  return '<p class="gh" data-journal-dates>'+esc(facts.join(' · '))+
    (asDay(t.due_date)&&asDay(g.due_day)&&t.due_date>g.due_day?'<br><b>План позже ориентира цели.</b>':'')+'</p>';
}
function inboxGoalBody(s){
  var goals=inboxGoals();
  if(!inboxGoalCurrent(s))return '<p role="status">Цель или подборка изменилась. Открой выбор заново.</p>';
  var linked=new Set(s.goal.link_task_ids),room=20-linked.size,match=searchFor(s.query);
  var chooser=goals.length>8||new Set(goals.map(function(g){return g.title.trim().toLowerCase();})).size<goals.length;
  var heading=chooser?'<button class="next-option" type="button" data-a="inboxGoalFind"'+(s.busy?' disabled':'')+'><b>'+esc(s.goal.title)+'</b><span>'+esc(inboxGoalInfo(s.goal,s.goalQuery))+'</span><span>Выбрать другую цель</span></button>':goals.length>1?'<label><span class="gl">Цель</span><select id="inbox-goal" class="fld"'+(s.busy?' disabled':'')+'>'+
    goals.map(function(g){return '<option value="'+esc(g.id)+'"'+(s.goal.id===g.id?' selected':'')+'>'+esc(g.title)+'</option>';}).join('')+'</select></label>':
    '<p class="day-next"><b>'+esc(s.goal.title)+'</b></p>';
  if(s.inboxCheck||s.journalCheck){
    var item=s.items[0];
    var dates=s.journalCheck?journalGoalDates(item,s.goal):'';
    return '<p class="day-next"><b>'+esc(item.title)+'</b>'+inboxItemContext(item,s,match)+'</p>'+heading+dates+
      '<p class="gh" role="status">'+(linked.has(item.id)?'Уже связано с этой целью.':room<=0?'Нет места для новой прямой связи. Выбери другую цель.':
      s.journalCheck?'Свяжется только задача. День и срок не изменятся. Запись дневника не копируется.':
      'Задача останется во входящих. День и срок не изменятся.')+'</p>';
  }
  var available=s.items.filter(function(t){return !linked.has(t.id);}),count=s.items.length-available.length;
  var search=room>0&&available.length>10&&!s.selectedOnly?
    '<div class="search">'+I('search')+FORMUI.line('id="goal-items-q" role="searchbox" placeholder="Название, шаг или срок" aria-label="Поиск задач для цели"',s.itemQuery||'')+clearSearchButton('goal-items-q',s.itemQuery)+'</div>':'';
  return heading+'<p class="gh">'+(s.recentReview?'Из последнего списка, без пропущенных. ':'')+'Дела останутся во входящих. Даты и сроки не изменятся.'+
    (s.query?' Поиск: «'+esc(s.query)+'».':'')+(count?' Уже связаны: '+count+'.':'')+'</p>'+
    search+'<div id="goal-item-results">'+inboxGoalRows(s,available,room)+'</div>';
}
function inboxGoalRows(s,available,room){
  if(!available){
    if(!inboxGoalCurrent(s))return '<p role="status">Цель или подборка изменилась. Открой выбор заново.</p>';
    var linked=new Set(s.goal.link_task_ids);
    available=s.items.filter(function(t){return !linked.has(t.id);});room=20-linked.size;
  }
  var query=s.selectedOnly?'':(s.itemQuery||'').trim(),match=searchFor(query||s.query);
  var filtered=query?available.filter(match):available;
  var visible=s.selectedOnly?available.filter(function(t){return s.keys.has(t.id);}):filtered.slice(0,s.limit);
  var left=s.selectedOnly?0:filtered.length-visible.length;
  s.visible=visible.map(function(t){return t.id;});
  var all=visible.every(function(t){return s.keys.has(t.id);});
  var union=new Set([...s.keys,...s.visible]).size;
  return (!room?'<p role="status">У цели уже 20 прямых связей с задачами. Их можно изменить в карточке цели.</p>':
    !available.length?'<p role="status">Все эти дела уже связаны с целью.</p>':
    '<div class="review-patterns"><span role="status">Выбрано: '+s.keys.size+' · можно добавить до '+room+'</span>'+
    (s.selectedOnly||s.keys.size&&available.length>5?'<button type="button" class="link" data-a="inboxGoalSelected" aria-pressed="'+!!s.selectedOnly+'"'+(s.busy?' disabled':'')+'>'+
      (s.selectedOnly?(s.itemQuery?.trim()?'Вернуться к поиску':'Вернуться ко всем · '+available.length):'Только выбранные · '+s.keys.size)+'</button>':'')+
    (query?'<span role="status">'+(filtered.length?'Найдено: '+filtered.length:'Нет совпадений. Измени запрос.')+'</span>':'')+
    (!s.selectedOnly&&visible.length>1&&union<=room?'<button class="link" data-a="inboxGoalAll"'+(s.busy?' disabled':'')+'>'+(all?'Снять с показанных':'Выбрать показанные · '+visible.length)+'</button>':'')+
    visible.map(function(t){
      var on=s.keys.has(t.id);
      return '<button class="btn2" data-a="inboxGoalToggle" data-id="'+esc(t.id)+'" aria-pressed="'+on+'"'+(s.busy||!on&&s.keys.size>=room?' disabled':'')+'>'+
        (on?'✓ Выбрано · ':'')+esc(t.title)+(t.deadline_date?'<br>Срок: '+esc(dayWord(t.deadline_date)):'')+inboxItemContext(t,query?{similar:s.similar,query:query}:s,match)+'</button>';
    }).join('')+(left?'<button class="link" data-a="inboxGoalMore">Ещё '+Math.min(left,10)+' из '+left+'</button>':'')+'</div>');
}
function pickInboxGoal(s,g){
  s.goal={id:g.id,title:g.title,note:g.note,due_day:g.due_day,owner:g.owner,status:g.status,updated_at:g.updated_at,link_task_ids:(g.link_task_ids||[]).slice()};
  s.keys=new Set();s.initial=s.limit=10;s.selectedOnly=false;s.itemQuery='';
  if((s.inboxCheck||s.journalCheck)&&inboxGoalAvailable(g,s.items[0].id))s.keys.add(s.items[0].id);
}
function inboxGoalAction(v,id,el){
  var s=UI.sheet;
  if(!el?.isConnected||!el.closest('#sheet')||!inboxGoalCurrent(s)||s.busy)return;
  var room=20-s.goal.link_task_ids.length,focus=id;
  var position=s.visible.indexOf(id),filtered=s.selectedOnly;
  if(el.dataset.a==='inboxGoalSelected'){
    if(!s.keys.size)return;
    s.selectedOnly=!filtered;
  }else if(el.dataset.a==='inboxGoalMore'){focus=null;s.limit+=10;}
  else if(el.dataset.a==='inboxGoalAll'){
    if(s.selectedOnly||new Set([...s.keys,...s.visible]).size>room)return;
    var clear=s.visible.every(function(k){return s.keys.has(k);});
    s.visible.forEach(function(k){if(clear)s.keys.delete(k);else s.keys.add(k);});
  }else if(s.visible.includes(id)){
    if(s.keys.has(id))s.keys.delete(id);else if(s.keys.size<room)s.keys.add(id);
  }
  if(!s.keys.size)s.selectedOnly=false;
  var prior=s.visible.length;renderSheet();
  var buttons=Array.from(document.querySelectorAll('#sheet [data-a="inboxGoalToggle"]'));
  var target=focus?buttons.find(function(b){return b.dataset.id===focus;}):buttons[prior]||document.querySelector('#sheet [data-a="inboxGoalAll"]');
  if(el.dataset.a==='inboxGoalSelected')target=document.querySelector('#sheet [data-a="inboxGoalSelected"]');
  else if(filtered&&s.selectedOnly)target=buttons[Math.min(position,buttons.length-1)];
  target?.focus({preventScroll:true});
  if(filtered||s.selectedOnly)target?.scrollIntoView?.({block:'nearest'});
}
async function saveInboxGoal(){
  var s=UI.sheet;if(s?.type!=='inbox-goal'||s.busy||!s.keys.size||staleDayAction())return;
  if(!inboxGoalCurrent(s)){renderSheet();return;}
  var chosen=s.items.filter(function(t){return s.keys.has(t.id);});
  if(!chosen.every(function(t){
    var now=findTask(t.id);
    if(s.journalCheck)return now&&sameValue(Object.assign(inboxGoalItem(now),{due_date:now.due_date}),t);
    return inboxCandidate(now)&&inboxMatches(now,s.scope.filter,s.scope)&&sameValue(inboxGoalItem(now),t);
  })){toast('Дело изменилось. Открой подборку заново.');return;}
  s.busy=true;renderSheet();
  try{
    if(await GROWTH.linkInbox(s.goal,chosen,s)&&UI.sheet===s)closeSheet();
  }finally{s.busy=false;if(UI.sheet===s)renderSheet();}
}
var inboxFilters=[['','Все'],['due','Срок сегодня или прошёл'],['week','Срок в следующие 7 дней'],['priority','Важные'],['short','До 15 мин'],['fits','По времени сегодня']];
function calendarEarlierCandidate(t){
  return canEstimate(t)&&!t.due_date&&!t.assignee&&t.status!=='pending'&&!hiddenTask(t)&&!t.due_time&&!t.remind_at?.length&&!(+t.remind_every>0);
}
function deadlineEarlierChoice(t,day,total,capacity,unknown,cache,tasks,calendar){
  if(!(calendar?calendarEarlierCandidate(t):inboxCandidate(t)&&canEstimate(t))||t.deadline_date!==day||t.due_time||t.remind_at?.length||+t.remind_every>0||
     !DAYPLAN.minutes(t.estimate_min,1)||stepMismatch(t,t.estimate_min)||!window.GROWTH?.data()?.ok||!GROWTH.linkInbox)return null;
  var target=calendar?earlierGoal(t,listOf(t)):inboxTarget(t),key=t.estimate_min+'|'+(target?.target||'');
  // Before the deadline these undated, untimed candidates contribute no load.
  // Same duration and goal boundary therefore need only one search per group.
  if(!cache.has(key)){
    var fit=moveSuggestion(t,null,target,tasks).fit;
    cache.set(key,fit&&fit.day<day?fit:null);
  }
  var fit=cache.get(key);
  if(!fit)return null;
  var gap=total-capacity-Number(t.estimate_min);
  var impact=gap>0?'не хватит '+(unknown?'минимум ':'')+gap+' мин':unknown?'остались дела без оценки':
    gap===0?'без запаса':'запас '+(-gap)+' мин';
  return {id:t.id,title:t.title,rev:t.action_revision||'',minutes:Number(t.estimate_min),day:day,earlier:fit.day,
    calendar:!!calendar,list:t.list_id||null,target:target,load:total,capacity:capacity,unknown:unknown,impact:impact,label:reliefFitLabel(fit)};
}
function deadlineEarlierView(tasks,day,scope,total,capacity,unknown){
  var active=scope.earlierDay===day,action=scope.calendar?'calendarEarlier':'inboxEarlier';
  var h='<button type="button" class="link" data-a="'+action+'" data-v="'+day+'" aria-expanded="'+active+'">'+
    (active?'Скрыть варианты':'Что можно сделать раньше?')+'</button>';
  if(!active)return h;
  var cache=new Map(),options=[];
  scope.items.forEach(function(t){
    if(t.deadline_date!==day)return;
    var c=deadlineEarlierChoice(t,day,total,capacity,unknown,cache,tasks,scope.calendar);
    if(c)options.push(c);
  });
  if(!options.length&&scope.calendar){
    var missing=scope.items.filter(t=>t.estimate_min==null);
    if(missing.length){
      var first=missing[0];
      return h+'<p class="gh" role="status">Нет подтверждённого дня раньше срока. Без оценки: '+missing.length+'.</p>'+
        '<button type="button" class="link" data-a="estimateOpen" data-v="calendarEarlier" data-id="'+esc(first.id)+'" data-day="'+day+'" data-rev="'+esc(first.action_revision||'')+'">Оценить: '+esc(inboxExcerpt(first.title,''))+'</button>';
    }
  }
  if(!options.length)return h+'<p class="gh" role="status">В подборке нет подтверждённого варианта раньше срока. Проверь оценки и доступное время.</p>';
  var gap=total-capacity;
  options.sort(function(a,b){
    return (a.minutes>=gap?0:1)-(b.minutes>=gap?0:1)||Math.abs(a.minutes-gap)-Math.abs(b.minutes-gap)||a.earlier.localeCompare(b.earlier);
  });
  h+='<p class="gh">Варианты по отдельности. Срок не изменится.</p>';
  var limit=scope.earlierLimit||3;
  options.slice(0,limit).forEach(function(c){
    scope.earlierChoices.set(c.id,c);
    h+='<button class="btn2" type="button" style="max-width:100%;white-space:normal;overflow-wrap:anywhere" data-a="moveOpen" data-v="'+action+'" data-id="'+esc(c.id)+'">'+esc(c.title)+' · '+c.minutes+' мин</button>'+
      '<p class="gh">'+esc(c.label)+(c.target?' · ориентир цели: '+deadlineDate(c.target.target):'')+
      '. На '+deadlineDate(day)+': '+c.impact+'.</p>';
  });
  if(options.length>limit)h+='<button type="button" class="link" data-a="'+action+'" data-v="'+day+'" data-more="1">Ещё '+Math.min(3,options.length-limit)+'</button>';
  return h;
}
function deadlineEarlierCurrent(c,t){
  if(!t||!c||c.id!==t.id||PlanBudget.error||PlanBudget.calendarError||c.day<=T())return false;
  if(c.calendar?UI.view!=='calendar'||UI.cal!=='day'||UI.calDay!==c.day||PlanBudget.calEarlier?.today!==T():
     UI.view!=='inbox'||PlanBudget.inboxList?.day!==T())return false;
  var tasks=myTasks().filter(x=>!x.done&&!x.archived_at&&!hiddenTask(x));
  var load=DAYPLAN.budgetPreview(tasks,c.day,T(),dayLimits(c.day)),p=load.plan,d=load.outside;
  var steps=dayStepProjection(tasks,c.day,load);
  return sameValue(c,deadlineEarlierChoice(t,c.day,steps?.total??p.known+d.known,p.capacity,steps?.unknown??!!(p.unknown+d.unknown),new Map(),tasks,c.calendar));
}
function inboxDeadlineGroup(tasks,day,today,scope){
  var limits=PlanBudget.error||PlanBudget.calendarError?null:dayLimits(day);
  var load=DAYPLAN.budgetPreview(tasks,day,today,limits),p=load.plan,d=load.outside;
  var known=p.known+d.known,missing=p.unknown+d.unknown;
  var steps=dayStepProjection(tasks,day,load);
  var line='План и сроки за весь день: '+(missing?'не менее ':'')+known+' мин';
  if(p.capacity!==null)line+=' из '+p.capacity+' · отдых '+p.rest+' мин';
  else line+=' · доступное время неизвестно';
  if(missing)line+=' · без оценки: '+missing;
  if(load.earlier)line+=' · в плане раньше: '+load.earlier+' (не считаем повторно)';
  if(steps)line+='. '+steps.text;
  else if(p.capacity!==null&&known>p.capacity)line+=' · не хватает '+(missing?'минимум ':'')+(known-p.capacity)+' мин';
  var total=steps?.total??known;
  var extra=p.capacity!==null&&total>p.capacity?deadlineEarlierView(tasks,day,scope,total,p.capacity,steps?.unknown??!!missing):'';
  return '<div data-inbox-deadline="'+esc(day)+'"><b>Срок: '+deadlineDate(day)+'</b><p class="gh">'+esc(line)+'</p>'+extra+'</div>';
}
function inboxOutsideDue(items,state,today){
  var shown=new Set(items.map(t=>t.id));
  var rows=personalInbox().filter(t=>!shown.has(t.id)&&inboxCandidate(t)&&asDay(t.deadline_date)&&t.deadline_date<=today);
  if(!rows.length)return '';
  var n=state.outsideLimit||0;
  var h='<div data-outside-due><button type="button" class="link" data-a="inboxOutside" aria-expanded="'+!!n+'">'+
    (n?'Скрыть':'Показать')+' сроки сегодня и раньше вне разбора · '+rows.length+'</button>';
  if(n){
    rows.sort((a,b)=>a.deadline_date.localeCompare(b.deadline_date)||sorter(a,b));
    rows.slice(0,n).forEach(function(t){
      h+='<div class="gh" style="overflow-wrap:anywhere">'+esc(t.title)+' · '+(t.deadline_date===today?'срок сегодня':'срок прошёл: '+deadlineDate(t.deadline_date))+
        ' <button type="button" class="link" data-a="moveOpen" data-id="'+esc(t.id)+'" aria-label="Запланировать: '+esc(t.title)+'">Запланировать</button></div>';
    });
    if(n<rows.length)h+='<button type="button" class="link" data-a="inboxOutside" data-v="more">Ещё '+Math.min(3,rows.length-n)+'</button>';
  }
  return h+'</div>';
}
function inboxShortAction(t,query){
  var choice=inboxStepChoice(t,query);
  if(choice.blocked)return null;
  var step=choice.step,mins=DAYPLAN.stepMinutes(step);
  if(mins!=null)return mins<=15?{step:step,minutes:mins}:null;
  var total=DAYPLAN.minutes(t.estimate_min,1);
  return total!=null&&total<=15?{minutes:total}:null;
}
function inboxMatches(t,key,scope,fit){
  if(key==='fits')return !!(inboxCandidate(t)&&(!t.deadline_date||asDay(t.deadline_date))&&(fit||recentFit(scope.day))(t));
  if(key==='week')return asDay(t.deadline_date)&&t.deadline_date>scope.day&&t.deadline_date<=addDays(scope.day,7);
  if(key==='due')return !!t.deadline_date&&t.deadline_date<=scope.day;
  if(key==='priority')return DAYPLAN.priority(t)>0;
  if(key==='short')return !!inboxShortAction(t,scope.query);
  return !key;
}
function inboxFilterBar(rows,scope,fit){
  if(scope.review||!scope.filter&&rows.length<=8)return '';
  var buttons=inboxFilters.map(function(pair){
    var key=pair[0],active=scope.filter===key;
    var n=key?rows.filter(function(t){return inboxMatches(t,key,scope,fit);}).length:rows.length;
    if(key&&!active&&(!n||key!=='week'&&n===rows.length))return '';
    return '<button type="button" class="fchip'+(active?' on':'')+'" data-a="inboxFilter" data-v="'+key+'" aria-pressed="'+active+'">'+(active?'✓ ':'')+pair[1]+' · '+n+'</button>';
  });
  return buttons.slice(1).some(Boolean)?'<div class="day-actions" role="group" aria-label="Отбор личных входящих">'+buttons.join('')+'</div>':'';
}
// A forgotten review stays forgotten across Back/Forward, without clearing other queues.
function inboxBookmark(state){
  return state.bookmark||(state.bookmark={});
}
function rememberInboxReview(scope){
  var state=scope?.review;
  if(!state||scope.owner!==ME||scope.day!==T())return;
  if(state.previous){pauseInboxReview(state);return;}
  if(!state.current&&!state.skipped.size)return;
  PlanBudget.inboxPlace={bookmark:inboxBookmark(state),day:scope.day,owner:ME,query:scope.query,filter:scope.filter,limit:scope.limit,
    allLimit:UI.inboxLimit,ids:new Set(state.ids),skipped:new Set(state.skipped),current:state.current};
}
function inboxPlaceRows(personal,place){
  if(!place||place.owner!==ME||place.day!==T())return [];
  var match=place.query&&taskSearch(place.query),fit=place.filter==='fits'&&recentFit(place.day);
  return personal.filter(function(t){
    return place.ids.has(t.id)&&inboxCandidate(t)&&(!match||match(t))&&inboxMatches(t,place.filter,place,fit);
  });
}
function inboxPlaceButton(personal){
  var place=PlanBudget.inboxPlace;
  if(!place)return '';
  if(place.day!==T()||place.owner!==ME){PlanBudget.inboxPlace=null;return '';}
  var rows=inboxPlaceRows(personal,place);
  if(!rows.length)return '';
  var n=rows.filter(function(t){return !place.skipped.has(t.id);}).length;
  var label=place.filter&&inboxFilters.find(function(pair){return pair[0]===place.filter;})[1];
  return '<div class="day-actions"><button type="button" class="btn2" data-a="inboxResume">'+
    (n?'Продолжить разбор · '+n:'Вернуться к пропущенным · '+rows.length)+
    (label?' · '+esc(label):'')+(place.query?' · «'+esc(Array.from(place.query).slice(0,40).join('')+(Array.from(place.query).length>40?'…':''))+'»':'')+'</button>'+
    '<button type="button" class="link" data-a="inboxForget">Убрать закладку</button></div>';
}
function inboxResults(personal){
  var today=T(),query=UI.inboxQuery.trim(),h='',scope=PlanBudget.inboxList;
  if(!scope||scope.day!==today||scope.owner!==ME||scope.query!==query){
    rememberInboxReview(scope);
    var filter=scope?.day===today&&scope.owner===ME?scope.filter:'';
    scope=PlanBudget.inboxList={inbox:true,day:today,owner:ME,query:query,filter:filter,limit:20};
  }
  var rows=query?personal.filter(taskSearch(query)):personal;
  var base=rows,fit=(scope.filter==='fits'||!scope.review&&rows.length>8)&&recentFit(today);
  h=(scope.review?'':inboxPlaceButton(personal))+inboxFilterBar(rows,scope,fit);
  if(scope.filter)rows=rows.filter(function(t){return inboxMatches(t,scope.filter,scope,fit);});
  if(scope.filter==='fits'&&!scope.review)h+='<p class="gh">'+(rows.length?'Каждое дело помещается по отдельности. После выбора нагрузка пересчитается.':'Нет дел, которые точно помещаются по оценкам. Проверь время, сроки и резерв отдыха.')+'</p>';
  scope.items=rows;
  if(!scope.review&&scope.filter&&query&&base.length>rows.length){
    h+=outsideSearch('inbox',query,base,rows);
    if(!rows.length)return h;
  }
  if(!rows.length&&!scope.review)return h+'<div class="empty" role="status">'+(scope.filter?'В этой подборке ничего нет. Выбери «Все» или измени поиск.':query?'Ничего не найдено. Измени запрос или очисти поиск.':'Новых записей нет. Добавь название, а день и список выбери позже.')+'</div>';
  rows.sort(function(a,b){
    var x=a.deadline_date||'9',y=b.deadline_date||'9';
    if(x!==y&&(scope.filter==='week'||x<=today||y<=today))return x<y?-1:1;
    return sorter(a,b)||(x===y?0:x<y?-1:1);
  });
  h+=taskReview(rows,today,scope);
  if(scope.review)return h;
  var goals=inboxGoals(),links=new Map();
  goals.forEach(function(g){(g.link_task_ids||[]).forEach(function(id){
    if(!links.has(id))links.set(id,[]);
    links.get(id).push(g.title);
  });});
  if(goals.length&&rows.some(inboxCandidate))h+='<button type="button" class="link" data-a="inboxGoalOpen">Связать с целью</button>';
  if(rows.length===1)h+=inboxProjectButton(rows[0],goals);
  var limit=scope.filter?scope.limit:UI.inboxLimit,anchors=scope.returnAnchors;
  delete scope.returnAnchors;
  if(anchors&&rows.slice(limit,limit+20).some(function(t){
    return anchors.get('task:'+t.id)?.group===taskPositionKey(t,'nodate');
  })){
    limit+=20;
    if(scope.filter)scope.limit=limit;else UI.inboxLimit=limit;
  }
  var visible=rows.slice(0,limit),more=rows.length-visible.length;
  if(query||more)h+='<p class="gh" role="status">Показано '+visible.length+' из '+rows.length+'</p>';
  scope.earlierChoices=new Map();
  var weekTasks=scope.filter==='week'&&myTasks().filter(t=>!t.done&&!t.archived_at&&!hiddenTask(t));
  visible.forEach(function(t,i){
    if(weekTasks&&(!i||visible[i-1].deadline_date!==t.deadline_date))h+=inboxDeadlineGroup(weekTasks,t.deadline_date,today,scope);
    h+='<div class="inbox-task">'+taskRow(t,'nodate',searchFor(query),links.get(t.id),scope.filter==='short'&&inboxShortAction(t,query))+'<button class="btn2" data-a="moveOpen" data-id="'+esc(t.id)+'">Запланировать</button></div>';});
  if(more)h+='<button type="button" class="btn2" data-a="inboxMore">Ещё '+Math.min(more,20)+'</button>';
  return h;
}
function inboxView(){
  var inc=inbox(),out=sent(),personal=personalInbox();
  var h='<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Входящие</h1></div></div>';
  h+=quickForm()+sec('Личные · без списка и плана',String(personal.length));
  if(personal.length>8||UI.inboxQuery)h+='<div class="search">'+I('search')+FORMUI.line('id="inbox-q" role="searchbox" placeholder="Текст, срок или без срока" aria-label="Поиск по личным входящим"',UI.inboxQuery)+clearSearchButton('inbox-q',UI.inboxQuery)+'</div>';
  h+='<div id="inbox-results">'+inboxResults(personal)+'</div>';
  if(inc.length)h+=sec('Прислали тебе',String(inc.length));
  inc.forEach(function(t){h+='<div class="task"><div class="tb" style="padding-left:0"><span class="tt">'+esc(t.title)+'</span><span class="meta"><span>'+I('users')+'от '+esc(pname(t.owner))+'</span>'+(t.due_date?'<span class="tm">'+dayWord(t.due_date)+(t.due_time?' в '+t.due_time:'')+'</span>':'')+'</span><span class="row2" style="margin-top:8px;max-width:360px"><button class="btn" style="height:40px" data-a="accept" data-id="'+t.id+'">Принять</button><button class="btn2" data-a="decline" data-id="'+t.id+'">Отклонить</button><button class="btn2" data-a="open" data-id="'+t.id+'">Открыть</button></span></div></div>';});
  if(out.length)h+=sec('Отправленные',String(out.length));
  out.sort(sorter).forEach(function(t){h+=taskRow(t,groupOf(t)||'later');});
  return h;
}

/* календарь */
// Plan and commitment are two dates, not two copies on the same day.
function calendarIndex(hidden,today){
  var days=new Map(),late=[];
  function at(day){
    if(!days.has(day))days.set(day,{plan:[],outside:[],deadlines:0,log:[]});
    return days.get(day);
  }
  myTasks().forEach(function(task){
    if(hiddenTask(task))return;
    if(task.due_date)at(task.due_date).plan.push(task);
    if(!task.done&&task.deadline_date){
      if(task.deadline_date<today&&task.due_date!==today)late.push(task);
      var entry=at(task.deadline_date);entry.deadlines++;
      if(task.deadline_date!==task.due_date)entry.outside.push(task);
    }
  });
  D.log.forEach(function(l){if(l.user_id===ME&&!hidden.has(l.task_id))at(l.day).log.push(l);});
  return function(day){
    var entry=at(day);
    if(!entry.items){
      var planned=entry.plan.sort(calendarOrder),outside=entry.outside.sort(sorter);
      var completed=new Map(planned.filter(function(task){return task.done;}).map(function(task){return [task.id,task];}));
      entry.matches=new Map();
      entry.log.forEach(function(l){
        var task=completed.get(l.task_id);
        if(task&&(!l.task_done_at||l.task_done_at===task.done_at)&&task.title===l.title){
          entry.matches.set(l,task);completed.delete(task.id);
        }
      });
      entry.late=day===today?late:[];
      entry.items=outside.concat(planned);
      entry.extra=entry.log.filter(function(l){return !entry.matches.has(l);});
      entry.label=fmtLong(day)+(entry.deadlines?' · Открытых сроков: '+entry.deadlines:'')+
        (planned.length?' · В плане: '+planned.length:'')+(entry.log.length?' · Выполнено: '+entry.log.length:'');
    }
    return entry;
  };
}
function calendarEarlierView(day,today,preview,p,projection){
  if(day<=today||PlanBudget.error||PlanBudget.calendarError||p.capacity===null)return '';
  var total=projection?.total??p.known+preview.outside.known;
  var items=preview.outsideRows.filter(calendarEarlierCandidate);
  if(total<=p.capacity||!items.length)return '';
  var scope=PlanBudget.calEarlier;
  if(!scope||scope.today!==today||scope.day!==day)scope=PlanBudget.calEarlier={day:day,today:today,calendar:true};
  scope.items=items;scope.earlierChoices=new Map();
  var tasks=scope.earlierDay===day?myTasks().filter(x=>!x.done&&!x.archived_at&&!hiddenTask(x)):[];
  return '<div data-cal-earlier="'+day+'">'+deadlineEarlierView(tasks,day,scope,total,p.capacity,
    projection?.unknown??!!(p.unknown+preview.outside.unknown))+'</div>';
}
function calendarWeekIssues(issues,monday){
  if(!issues.length)return '';
  var expanded=document.querySelector('.cal-week-issues[data-week="'+monday+'"] details')?.open;
  function link(x){
    return '<button type="button" class="btn2" data-a="calWeekIssue" data-v="'+x.day+'" data-kind="'+x.kind+'">'+
      esc(fmtShort(x.day))+' · '+esc(x.label)+'</button>';
  }
  return '<section class="cal-week-issues" data-week="'+monday+'" aria-label="Что пересмотреть на неделе"><b>Проверить дни: '+issues.length+'</b>'+
    issues.slice(0,2).map(link).join('')+(issues.length>2?'<details'+(expanded?' open':'')+'><summary>Ещё дней: '+(issues.length-2)+'</summary>'+
    issues.slice(2).map(link).join('')+'</details>':'')+'</section>';
}
function focusCalendarWeek(day){
  if(UI.view!=='calendar'||UI.cal!=='week'||UI.sheet||!asDay(day)||PlanBudget.weekIssue!==day)return;
  PlanBudget.weekIssue=null;
  var target=document.querySelector('[data-a="calWeekIssue"][data-v="'+day+'"]')||
    document.querySelector('.wcol h4 [data-v="'+day+'"]');
  var fold=target?.closest('details');if(fold)fold.open=true;
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function calendarLoad(entry,day,today,compact,issues){
  if(day<today)return '';
  var limits=dayLimits(day);
  var preview=DAYPLAN.budgetPreview(entry.late.concat(entry.outside),day,today,null),d=preview.outside;
  var p=DAYPLAN.build(entry.plan,day,limits,[],null,[],'00:00');
  if(!p.planned.length&&!preview.outsideRows.length&&!(compact&&limits))return '';
  var parts=[];
  if(p.known)parts.push('По оценкам: '+p.known+' мин');
  if(p.unknown)parts.push('Без оценки: '+p.unknown);
  if(compact&&limits)parts.push('На задачи: '+p.capacity+' мин');
  if(p.overload)parts.push('Не хватает '+(p.unknown?'минимум ':'')+(p.known-p.capacity)+' мин');
  var info=parts.length?'<div class="cal-load">'+parts.join(' · ')+'</div>':'';
  if(preview.outsideRows.length){
    var risk=[(day===today?'Сроки вне плана: ':'Без плана к сроку: ')+preview.outsideRows.length];
    if(entry.late.length)risk.push('просрочено: '+entry.late.length);
    if(d.known)risk.push('по оценкам '+d.known+' мин');
    if(d.unknown)risk.push('без оценки: '+d.unknown);
    var gap=p.known+d.known-p.capacity;
    if(limits&&d.known&&gap>0)risk.push('если добавить, не хватит '+(p.unknown||d.unknown?'минимум ':'')+gap+' мин');
    info+='<div class="cal-load cal-risk">'+risk.join(' · ')+'</div>';
  }
  var projection=stepProjection(p.planned,p,preview.outsideRows,d,PlanBudget.calendarError||PlanBudget.error?null:p.capacity);
  if(issues){
    var shortage=!limits||PlanBudget.error||PlanBudget.calendarError?0:projection?.gap??(p.known+d.known-p.capacity);
    var uncertain=projection?.unknown??!!(p.unknown||d.unknown);
    var dueRisk=d.known>0||projection?.rows.some(x=>x.due_date!==day),kind=projection?'steps':dueRisk?'due':'plan',warnings=[];
    if(p.overlap)warnings.push(p.overlap.sameStart?'Одинаковое начало':'Пересечение');
    if(shortage>0)warnings.push((projection&&dueRisk?'С шагами и сроками':projection?'По шагам':dueRisk?'Со сроками вне плана':'По плану')+
      ' не хватает '+(uncertain?'минимум ':'')+shortage+' мин');
    if(warnings.length)issues.push({day:day,kind:p.overlap?'overlap':kind,label:warnings.join(' · ')});
  }
  if(compact&&projection?.gap>0)info+='<button type="button" class="cal-conflict" data-cal-steps data-a="calPickDay" data-v="'+day+'">'+
    'По шагам не хватает '+(projection.unknown?'минимум ':'')+projection.gap+' мин</button>';
  if(!compact){
    info+=calendarEarlierView(day,today,preview,p,projection);
    var reviewPlan={deadlines:preview.outsideRows,planned:p.planned,capacity:p.capacity};
    info+=stepReview(reviewPlan,day,projection)+estimateReview(reviewPlan,day);
  }
  if(p.overload){
    var option=reliefOption(day,true,p);
    if(option){
      var title=esc(option.task.title),minutes=option.minutes+' мин';
      info+='<button type="button" class="btn2 cal-relief" data-a="moveOpen" data-v="calendarRelief" data-id="'+esc(option.task.id)+'" data-day="'+day+'" aria-label="Сравнить дни для задачи: '+title+' · '+minutes+'">'+
        (compact?'Разгрузить день · '+minutes:'Сравнить дни: «'+title+'» · '+minutes)+'</button>';
    }
  }
  if(!p.overlap)return info;
  return info+(compact?'<button class="cal-conflict" data-a="calPickDay" data-v="'+day+'">'+
    (p.overlap.sameStart?'Одинаковое начало':'Пересечение по плану')+'</button>':dayOverlap(p.overlap,p.overlapGroups,day));
}
function calendarBudgetButton(day,today){
  if(day<today)return '';
  var limits=dayLimits(day);
  var label=limits?'На задачи: '+(limits.available-limits.rest)+' мин · отдых: '+limits.rest+' мин':'Задать время и отдых';
  return '<button type="button" class="btn2 cal-budget" data-a="calendarBudget" data-v="'+day+'">'+esc(label)+'</button>'+
    (PlanBudget.calendarError||PlanBudget.error?'<p class="gh">Не удалось обновить время на этом устройстве.</p>':'');
}
function calendarOrder(a,b){
  return Number(a.done)-Number(b.done)||String(a.due_time||'99').localeCompare(String(b.due_time||'99'))||sorter(a,b);
}
function calendarTitle(x,day){
  var due=!x.done&&x.deadline_date===day,planned=x.due_date===day;
  return (due?'Срок · ':'')+(planned&&x.due_time?esc(x.due_time.slice(0,5))+' ':'')+esc(x.title);
}
function calendarDayNumber(day,entry){
  return '<b>'+fromKey(day).getDate()+(entry.deadlines?'<span class="cal-deadline" aria-hidden="true">!</span>':'')+'</b>';
}
function calendarLegend(){return '<p class="gh cal-legend"><b>!</b> Крайний срок незавершённой задачи</p>';}
function logOn(k,hidden){return D.log.filter(function(l){return l.day===k&&l.user_id===ME&&!hidden.has(l.task_id);});}
function habitsRecordedOn(k){return D.habits.filter(function(h){return h.owner===ME&&observedHabitCount(h,k)>0;});}
function calendarHabits(k,t){
  var rows=D.habits.filter(function(x){
    return x.owner===ME&&((k<=t&&observedHabitCount(x,k)>0)||
      (!x.finished&&(k<t||!x.paused)&&(!x.started_on||x.started_on<=k)&&sched(x,k)));
  });
  return k===t?scheduledFirst(rows,t):rows;
}
function calendarHabitState(day){
  if(PlanBudget.calendarHabits?.day!==day)PlanBudget.calendarHabits={day:day,limit:4,initial:4};
  return PlanBudget.calendarHabits;
}
function calendarHabitPanel(rows,k,t){
  var state=calendarHabitState(k);
  var title=k<t?'Отметки привычек':k>t?'План привычек':'Привычки сегодня';
  var h=sec(title,String(rows.length));
  if(k<t)h+='<p class="hint">Без отметки — не обязательно пропуск. Привычки без записей показаны по текущему расписанию.</p>';
  state.rows=rows;
  return h+'<div id="cal-habit-results">'+calendarHabitRows(rows,state,t)+'</div>';
}
function calendarHabitRows(rows,state,t){
  var k=state.day,found=rows;
  var left=found.length-state.limit;
  var h=left>0?'<p class="meta" role="status">Показано: '+state.limit+' из '+found.length+'</p>':'';
  found.slice(0,state.limit).forEach(function(x){
    var cell=habitCell(x,k),on=k===t?cell.mark==='✓':observedHabitCount(x,k)>0;
    var ctrl=k<=t?'<button class="chk'+(on?' on':'')+'" data-a="habDay" data-id="'+esc(x.id)+'" data-v="'+k+'"'+(habitCellEditable(x,cell)?'':' disabled')+' aria-label="'+esc(x.name+' · '+cell.label)+'"><span style="'+(on?'background:'+esc(x.color)+';border-color:'+esc(x.color):'')+'">'+(on?I('check'):'')+'</span></button>':'';
    var name='<span class="tt">'+esc(x.name)+'</span><span class="meta">'+esc(k>t?'По текущему расписанию':cell.label)+'</span>';
    h+='<div class="task">'+ctrl+(k===t?'<button class="tb" data-a="habOpen" data-id="'+esc(x.id)+'">'+name+'</button>':k<t&&habitCellEditable(x,cell)?'<button class="tb" data-a="pastCount" data-id="'+esc(x.id)+'" data-v="'+k+'">'+name+'<span class="meta">Изменить количество</span></button>':'<div class="tb" tabindex="-1">'+name+'</div>')+'</div>';
  });
  if(left>0)h+='<button class="btn2" data-a="calHabitsMore">Ещё '+Math.min(6,left)+'</button> ';
  if(state.limit>state.initial&&found.length>state.initial)h+='<button class="btn2" data-a="calHabitsLess">Свернуть</button>';
  return h;
}
function resizeCalendarHabits(more){
  var box=document.getElementById('cal-habit-results'),state=PlanBudget.calendarHabits;
  if(!box||!state||state.day!==UI.calDay||UI.view!=='calendar'||UI.cal!=='day')return;
  var first=more?state.limit:0;
  state.limit=more?state.limit+6:state.initial;
  box.innerHTML=calendarHabitRows(state.rows,state,T());
  var target=box.querySelectorAll('.task .tb')[first];
  target?.focus({preventScroll:true});
  if(!more)box.scrollIntoView?.({block:'nearest'});
}
function calendarLogRow(l,entry){
  var task=entry.matches.get(l),title=esc(l.title);
  var name=entry.inHistory.has(task)?'<button class="dtx open" data-a="open" data-id="'+esc(task.id)+'">'+title+'</button>':'<span class="dtx open">'+title+'</span>';
  return '<div class="drow" tabindex="-1"><span class="b">'+I('check')+'</span><div class="dt">'+name+'</div>'+logUndoBtn(l)+'<span class="at">'+new Date(l.created_at).toTimeString().slice(0,5)+'</span></div>';
}
function calendarGroup(state,key,rows){
  if(!rows.length)return '';
  var plan=key==='plan',limit=state[key],left=rows.length-limit,k=state.day,t=T();
  var filters='';
  if(plan&&k>=t&&(rows.length>10||state.important)){
    var important=rows.filter(function(x){return !x.done&&(x.due_time||x.deadline_date||DAYPLAN.priority(x)>=2);});
    if(important.length&&important.length<rows.length){
      filters='<button type="button" class="fchip'+(state.important?' on':'')+'" data-a="calendarImportant" aria-pressed="'+!!state.important+'">'+
        (state.important?'✓ ':'')+'Важные, со временем или сроком · '+important.length+'</button>';
      if(state.important){rows=important;left=rows.length-limit;}
    }else state.important=false;
  }
  var h='<div id="cal-'+key+'">'+sec(plan?'Запланировано':'Сделано',left>0?limit+' из '+rows.length:String(rows.length))+filters;
  rows.slice(0,limit).forEach(function(x){
    h+=plan?taskRow(x,k<t?'overdue':k===t?'today':'later',calendarStepSearch(state,true)):calendarLogRow(x,state.entry);
  });
  if(left>0)h+='<button type="button" class="btn2" data-a="calendarPage" data-v="'+key+'">Ещё '+Math.min(left,10)+'</button> ';
  if(limit>10&&rows.length>10)h+='<button type="button" class="btn2" data-a="calendarPage" data-v="'+key+'Less">Свернуть</button>';
  return h+'</div>';
}
function calendarDayResults(state){
  var entry=state.entry,k=state.day,t=T(),q=state.query.trim();
  var deadlines=entry.outside.concat(entry.late),plan=entry.tasks,history=entry.log,habits=entry.habits,h='';
  if(q){
    deadlines=deadlines.filter(calendarStepSearch(state,false));
    plan=plan.filter(calendarStepSearch(state,true));
    history=history.filter(function(l){
      var task=entry.matches.get(l);
      var source=entry.inHistory.has(task)?task:l;
      return DAYPLAN.match({...source,details:(source.details||'')+' '+new Date(l.created_at).toTimeString().slice(0,5)},q);
    });
    var habitSearch=searchHabits(habits,q);habits=habitSearch.rows;
    var n=deadlines.length+plan.length+history.length+habits.length;
    h+='<p class="meta" role="status">'+(n?'Найдено: '+n+(k<t?'':' · поиск не меняет нагрузку дня'):'Совпадений нет')+'</p>';
  }
  h+=deadlineSection({deadlines:deadlines,daySearch:calendarStepSearch(state,false),late:deadlines.some(function(x){return x.deadline_date<k;})},k,true);
  if(habits.length)h+=(habitSearch?habitSearch.hint(habits,'cal-day-q'):'')+calendarHabitPanel(habits,k,t);
  return h+calendarGroup(state,'plan',plan)+calendarGroup(state,'history',history);
}
function calendarDayPanel(entry,k,t){
  var state=PlanBudget.calendarDay;
  if(!state||state.day!==k)state=PlanBudget.calendarDay={day:k,query:'',plan:10,history:10,dates:new Map()};
  state.entry=entry;
  entry.inHistory=new Set(Array.from(entry.matches).filter(function(pair){return !!logUndoBtn(pair[0]);}).map(function(pair){return pair[1];}));
  entry.tasks=entry.plan.filter(function(x){return !entry.inHistory.has(x);});
  entry.habits=calendarHabits(k,t);
  calendarHabitState(k);
  var size=entry.outside.length+entry.late.length+entry.tasks.length+entry.log.length+entry.habits.length;
  var partial=k<=t&&(!habitsHistoryKnown(k)||k<addDays(t,-400)||!historyKnown('log',k));
  var h='';
  if(size>8||state.query)h+='<div class="search">'+I('search')+
    FORMUI.line('id="cal-day-q" role="searchbox" placeholder="Найти в этом дне" aria-label="Поиск по делам, срокам, привычкам и истории дня"',state.query)+clearSearchButton('cal-day-q',state.query)+'</div>';
  h+='<div id="cal-day-results">'+calendarDayResults(state)+'</div>';
  if(!size&&!state.query)h+='<div class="empty">'+(partial?'Нет загруженных записей на этот день.':k<t?'Нет записей на этот день.':'На этот день ничего не запланировано.')+'</div>';
  if(partial)h+='<p class="hint">История за этот день загружена не полностью.</p>';
  return h;
}
function resizeCalendarGroup(v){
  var state=PlanBudget.calendarDay,box=document.getElementById('cal-day-results');
  if(!box||!state||state.day!==UI.calDay||staleDayAction()||!['plan','planLess','history','historyLess'].includes(v))return;
  var key=v.startsWith('plan')?'plan':'history',start=v===key?state[key]:0;
  state[key]=start+10;
  box.innerHTML=calendarDayResults(state);
  var group=document.getElementById('cal-'+key);
  var target=group?.querySelectorAll(key==='plan'?'[data-swipe] [data-a="open"]':'.drow')[start];
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function calView(){
  var hidden=new Set(D.tasks.concat(D.archivedTasks).filter(hiddenTask).map(function(x){return x.id;}));
  var k=UI.calDay,t=T(),mode=UI.cal,at=mode==='year'?null:calendarIndex(hidden,t);
  var modes=[['day','День'],['week','Неделя'],['month','Месяц'],['year','Год']];
  var h='<div class="top"><div><div class="date">'+fmtLong(t)+'</div><h1 class="dh">Календарь</h1></div></div>';
  var label=mode==='day'?fmtLong(k):mode==='week'?fmtDM(addDays(k,-dow(k)))+' – '+fmtDM(addDays(k,6-dow(k))):mode==='month'?fmt(k,{month:'long',year:'numeric'}):String(fromKey(k).getFullYear());
  var nav2={day:['Предыдущий день','Следующий день','Сегодня'],week:['Предыдущая неделя','Следующая неделя','Эта неделя'],month:['Предыдущий месяц','Следующий месяц','Этот месяц'],year:['Предыдущий год','Следующий год','Этот год']}[mode];
  var tk=fromKey(t),kk=fromKey(k),isCur=mode==='day'?k===t:mode==='week'?addDays(k,-dow(k))===addDays(t,-dow(t)):mode==='month'?(kk.getFullYear()===tk.getFullYear()&&kk.getMonth()===tk.getMonth()):kk.getFullYear()===tk.getFullYear();
  h+='<div class="calnav"><div class="pills" role="tablist">'+modes.map(function(m){return '<button role="tab" aria-selected="'+(m[0]===mode)+'" class="'+(m[0]===mode?'on':'')+'" data-a="calMode" data-v="'+m[0]+'">'+m[1]+'</button>';}).join('')+'</div><div style="display:flex;align-items:center;gap:4px"><button class="iconbtn" data-a="calNav" data-v="-1" aria-label="'+nav2[0]+'">'+I('left')+'</button><button class="btn2" style="height:36px" data-a="calToday"'+(isCur?' disabled':'')+'>'+nav2[2]+'</button><button class="iconbtn" data-a="calNav" data-v="1" aria-label="'+nav2[1]+'">'+I('right')+'</button></div></div>';
  h+='<div class="calnav" style="margin-top:10px"><b>'+esc(label)+'</b></div>';
  if(mode==='day'){
    var mon=addDays(k,-dow(k));h+='<div class="week">';
    var hasDue=false;
    for(var i=0;i<7;i++){
      var d=addDays(mon,i),entry=at(d),busy=entry.items.length||entry.log.length;
      if(entry.deadlines)hasDue=true;
      h+='<button class="wd'+(d===t?' today':'')+(d===k?' sel':'')+'" data-a="calPick" data-v="'+d+'" aria-label="'+esc(entry.label)+'"><small>'+WD[i]+'</small>'+calendarDayNumber(d,entry)+'<i class="'+(busy?'y':'')+'"></i></button>';
    }
    h+='</div>'+(hasDue?calendarLegend():'');
    if(PlanBudget.calendarOrigin?.day===k&&PlanBudget.calendarOrigin.view==='growth')h+='<button type="button" class="btn2" data-a="reviewCalendarBack" data-v="'+k+'">К прогнозу недели</button>';
    if(PlanBudget.calendarOrigin?.day===k&&PlanBudget.calendarOrigin.view==='habits')h+='<button type="button" class="btn2" data-a="habitCalendarBack" data-v="'+k+'">К плану привычек</button>';
    var current=at(k);h+=calendarBudgetButton(k,t)+calendarLoad(current,k,t,false);
    h+=calendarDayPanel(current,k,t);
  }else if(mode==='week'){
    var m0=addDays(k,-dow(k)),weekIssues=[],columns='<div class="wcols">';
    for(var j=0;j<7;j++){
      var dd=addDays(m0,j),col=at(dd),limit=isPC()?7:4,total=col.items.length+col.extra.length;
      columns+='<div class="wcol"><h4 class="'+(dd===t?'t':'')+'"><button data-a="calPickDay" data-v="'+dd+'" aria-label="'+esc(col.label)+'">'+WD[j]+', '+fromKey(dd).getDate()+'</button></h4>'+
        calendarLoad(col,dd,t,true,weekIssues)+col.items.slice(0,limit).map(function(x){return '<button class="it'+(x.done?' d':'')+'" data-a="open" data-id="'+esc(x.id)+'">'+calendarTitle(x,dd)+'</button>';}).join('')+
        col.extra.slice(0,Math.max(0,limit-col.items.length)).map(function(l){return '<div class="it d">'+esc(l.title)+'</div>';}).join('')+
        (total>limit?'<button class="cal-more" data-a="calPickDay" data-v="'+dd+'">Ещё '+(total-limit)+' · весь день</button>':'')+'</div>';
    }
    h+=calendarWeekIssues(weekIssues,m0)+columns+'</div>';
  }else if(mode==='month'){
    var LIM=isPC()?4:2,ms=monthStart(k),st=addDays(ms,-dow(ms)),mm=fromKey(ms).getMonth();h+='<div class="month">'+WD.map(function(w){return '<div class="h">'+w+'</div>';}).join('');
    var monthDue=false;
    for(var c=0;c<42;c++){
      var dk=addDays(st,c);if(c>=35&&fromKey(dk).getMonth()!==mm)break;
      var cell=at(dk),n=cell.items.length+cell.extra.length;
      if(cell.deadlines)monthDue=true;
      h+='<button class="'+(fromKey(dk).getMonth()!==mm?'out ':'')+(dk===t?'today':'')+'" data-a="calPickDay" data-v="'+dk+'" aria-label="'+esc(cell.label)+'">'+calendarDayNumber(dk,cell)+
        cell.items.slice(0,LIM).map(function(x){return '<small>'+calendarTitle(x,dk)+'</small>';}).join('')+
        cell.extra.slice(0,Math.max(0,LIM-cell.items.length)).map(function(l){return '<small>✓ '+esc(l.title)+'</small>';}).join('')+
        (n>LIM?'<small class="more">+'+(n-LIM)+'</small>':'')+'</button>';
    }
    h+='</div>'+(monthDue?calendarLegend():'');
  }else{
    var y=fromKey(k).getFullYear();h+='<div class="year">';
    for(var mo=0;mo<12;mo++){var f=keyOf(new Date(y,mo,1)),last=new Date(y,mo+1,0).getDate();h+='<div class="ym"><h4>'+fmt(f,{month:'long'})+'</h4><div class="g">';
      for(var e=0;e<dow(f);e++)h+='<span class="e"></span>';
      for(var dd2=1;dd2<=last;dd2++){var kk=keyOf(new Date(y,mo,dd2)),sc=kk>t?0:logOn(kk,hidden).length+habitsRecordedOn(kk).length,lv=sc===0?'':sc<2?'l1':sc<4?'l2':'l3';
        var alt=kk>t?'Будущий день':(!habitsHistoryKnown(kk)||!historyKnown('log',kk)?'История неполная · загружено: ':'Записей: ')+sc;
        h+='<span class="'+lv+(kk===t?' t':'')+'" title="'+esc(fmtDM(kk)+' · '+alt)+'"></span>';}
      h+='</div></div>';}
    h+='</div><div class="hint">Цвет показывает число записей о задачах и привычках, а не результат дня. Пустая ячейка — нет загруженных отметок или день ещё не наступил.</div>';
  }
  return h;
}
function logUndoBtn(l){var t=l.task_id&&findTask(l.task_id);return t&&t.done&&t.done_by===ME&&l.task_done_at&&t.done_at===l.task_done_at?'<button class="iconbtn dundo" data-a="logUndo" data-id="'+esc(l.id)+'" aria-label="Вернуть в работу" title="Вернуть в работу">'+I('left')+'</button>':'';}
function diaryFacts(from,to){
  var end=to&&to<T()?to:addDays(T(),-1),start=from||addDays(end,-6);
  var r={start:start,end:end,tasks:0,habitDays:0,habitMarks:0,historyPartial:false};
  if(start>end)return r;
  if(diff(end,start)>399){start=addDays(end,-399);r.start=start;r.historyPartial=true;}
  r.historyPartial=r.historyPartial||!habitsHistoryKnown(start)||!historyKnown('log',start);
  r.tasks=D.log.filter(function(l){return l.user_id===ME&&l.day>=start&&l.day<=end;}).length;
  D.habits.forEach(function(h){
    if(h.owner!==ME)return;
    var f=habitEvidence(h,start,end);
    r.habitDays+=f.marked;r.habitMarks+=f.amount;
  });
  return r;
}
function diaryView(){
  var days={},t=T();
  // task_log records the fact, not a snapshot of the checklist. The current
  // task may already be the next occurrence, with a different set of steps.
  D.log.filter(function(l){return l.user_id===ME&&l.day<=t;}).forEach(function(l){(days[l.day]=days[l.day]||[]).push({id:l.id,t:l.title,at:new Date(l.created_at).toTimeString().slice(0,5),undo:logUndoBtn(l)});});
  D.habits.forEach(function(h){if(h.owner!==ME)return;var m=D.marks[h.id]||{};Object.keys(m).forEach(function(d){var n=observedHabitCount(h,d);if(n&&d<=t)(days[d]=days[d]||[]).push({t:h.name,at:'',c:h.color,n:n});});});
  var keys=Object.keys(days).sort().reverse();
  var h='<div class="top"><div><div class="date">'+fmtLong(t)+'</div><h1 class="dh">Дневник</h1></div></div>'+
    '<p class="hint">События задач и привычек. Здесь только сделанные отметки; отсутствие записи не означает пропуск. Личные записи дня находятся в «Заметках».</p>';
  if(D.history.log||D.history.marks)h+='<p class="hint">Часть истории может быть не загружена.</p>';
  if(!keys.length)return h+'<div class="empty">Нет загруженных отметок о задачах и привычках.</div>';
  keys.slice(0,90).forEach(function(k){var d=diff(k,t);h+='<div class="dday">'+(d===0?'Сегодня · день ещё идёт':d===-1?'Вчера':fmtDM(k))+'</div>';days[k].forEach(function(x){
    var open=x.id&&UI.dopen===x.id, title=x.id?'<button type="button" class="dtx'+(open?' open':'')+'" data-a="dTog" data-v="'+esc(x.id)+'">'+esc(x.t)+'</button>':'<span class="dtx open">'+esc(x.t)+'</span>';
    h+='<div class="drow"><span class="b"'+(x.c?' style="background:'+esc(x.c)+';color:'+onColor(x.c)+'"':'')+'>'+I(x.id?'check':'drop')+'</span><div class="dt">'+title+
      '<span class="meta"><span>'+esc(x.id?'Задача · отметка выполнения':'Привычка · записано: '+x.n)+'</span></span></div>'+
      (x.undo||'')+'<span class="at">'+x.at+'</span></div>';});});
  return h;
}
function habitsView(){
  var h='<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Привычки</h1></div><button class="btn2" data-a="habNew">'+I('plus')+'Новая</button></div>';
  if(window.PLANBOT&&UI.habitHelp&&!RECOVERY_MODE)h+=PLANBOT.habitsPanel();
  var hs=listedHabits();
  if(!hs.length)return h+'<div class="empty">Привычек пока нет. Нажми «Новая».</div>';
  if(hs.length>10||UI.habitQuery)h+='<div class="search">'+I('search')+FORMUI.line('id="habit-q" role="searchbox" placeholder="Привычка или цель" aria-label="Найти привычку"',UI.habitQuery)+clearSearchButton('habit-q',UI.habitQuery)+'</div>';
  if(hs.length>3||UI.habitPending||hs.some(function(h){return pendingHabit(h,T());}))h+='<button type="button" class="fchip'+(UI.habitPending?' on':'')+'" data-a="habitPending" aria-pressed="'+UI.habitPending+'">Осталось сегодня'+(UI.habitPending?' · снять фильтр':'')+'</button>';
  var paused=hs.filter(function(x){return x.paused;}).length;
  if(paused||UI.habitPaused)h+='<button type="button" class="fchip'+(UI.habitPaused?' on':'')+'" data-a="habitPaused" aria-pressed="'+UI.habitPaused+'">На паузе · '+paused+(UI.habitPaused?' · снять фильтр':'')+'</button>';
  return h+'<div id="habit-results">'+habitResults()+'</div>';
}
function listedHabits(){
  return D.habits.filter(function(x){return x.owner===ME&&!x.finished;});
}
function minimumGoals(){
  var data=window.GROWTH?.data();
  return data?.ok?data.goals.filter(function(g){return g.owner===ME&&g.status==='active'&&g.link_habit_ids?.length;}):[];
}
function goalHabitReview(h,goals){
  var steps=new Map();
  goals.forEach(function(g){
    if(g.status!=='active'||g.owner!==ME||!g.link_habit_ids?.includes(h.id))return;
    var step=habitReturnState(h,g)?.step;
    if(step)steps.set(g.id,step);
  });
  return steps.size?pendingMinimum(h,goals,false,steps):'';
}
function pendingMinimum(h,goals,today,steps,showCue){
  return goals.map(function(g){
    if(!g.link_habit_ids?.includes(h.id))return '';
    var step=steps?steps.get(g.id):habitReturnState(h,g)?.step;
    var restLabel=step?.mark==='rest'?'Отменить отдых':'Сегодня отдых';
    var rest=step&&(!step.mark||!today&&step.mark==='rest')&&window.MIND?.changeRest?
      '<button type="button" class="link" data-a="'+(today?'dayRest':'pendingRest')+'" data-id="'+esc(h.id)+'" data-goal="'+esc(g.id)+'" data-v="'+esc(JSON.stringify(step))+
      '" aria-label="'+restLabel+' · '+esc(h.name)+' · '+esc(g.title)+'">'+restLabel+'</button>':'';
    if(!today&&step?.mark==='full')return '<div class="habit-minimum"><div class="growth-note">Недельная проверка · '+esc(g.title)+'</div>'+
      '<span>Сегодня отмечен обычный шаг. Счётчик привычки ведётся отдельно.</span></div>';
    if(!today&&step?.mark==='rest')return '<div class="habit-minimum"><div class="growth-note">Недельная проверка · '+esc(g.title)+'</div>'+
      '<span>На сегодня выбран отдых. Только на этом устройстве. Счётчик и напоминания не изменятся.</span>'+habitSignalNote(h)+rest+
      '<button class="link" data-a="habOpen" data-id="'+esc(h.id)+'">К записи об отдыхе</button></div>';
    if(!step?.minimum||step.mark&&step.mark!=='small')return '';
    var small=step.mark==='small',label=small?'Отменить минимум':'Сделал минимум';
    return '<div class="habit-minimum" role="group" aria-label="Запасной шаг · '+esc(g.title)+'">'+
      (today?'<button type="button" class="day-goal" data-a="habOpen" data-id="'+esc(h.id)+'">'+esc(h.name)+'</button>':'')+
      '<div class="growth-note">Недельная проверка · '+esc(g.title)+'</div>'+
      (showCue&&step.cue?'<div class="growth-note">Когда: '+esc(step.cue)+'</div>':'')+
      '<div>'+(small?'Минимум отмечен: ':'Если мало сил: ')+'<b>'+esc(step.minimum)+'</b></div>'+
      '<div class="growth-note">'+(today&&!small?'Время шага не оценено. ':'')+'Только на этом устройстве. Счётчик привычки не изменится.'+(rest&&(h.remind||h.remind_at?.some(Boolean))?' Напоминания останутся.':'')+'</div>'+habitSignalNote(h)+
      '<button type="button" class="btn2" data-a="'+(today?'dayMinimum':'pendingMinimum')+'" data-id="'+esc(h.id)+'" data-goal="'+esc(g.id)+
      '" data-v="'+esc(JSON.stringify(step))+'" aria-label="'+label+': '+esc(step.minimum)+'">'+label+'</button>'+rest+'</div>';
  }).join('');
}
function recordPendingMinimum(v,id,el,event){
  if(UI.view==='growth'){
    if(UI.sheet||!el?.isConnected||event?.detail>1||staleDayAction())return;
    var context=window.GROWTH?.habitReviewContext?.(el,id);
    if(!context){render();toast('Связь с целью изменилась. Проверь привычку.');return;}
    var kind=el.dataset.a;
    var focus=function(){
      var root=context.periodRow?'#gr-habit-results [data-review-today]':'#gr-actions';
      return Array.from(document.querySelectorAll(root+' [data-a="'+kind+'"]')).find(function(b){
        return b.dataset.id===id&&b.dataset.goal===context.goal.id;
      })||(context.periodRow?document.querySelector('.period-habits summary'):null);
    };
    if(context.periodRow){
      var step=habitReturnState(context.habit,context.goal)?.step;
      if(!step){render();toast('Проверь привычку и запись за сегодня.');return;}
      return recordTodayHabit(v,context.habit,context.goal,step,kind==='pendingRest',false,focus);
    }
    return (kind==='pendingRest'?applyHabitRest:applyHabitMinimum)(v,context.habit,context.goal,focus);
  }
  var strip=todayHabitList(el),root=strip?'#today-habit-results':'#habit-results';
  if((!strip&&(UI.view!=='habits'||!UI.habitPending||!el?.isConnected||!el.closest('#habit-results')))||UI.sheet||
     el.closest('[data-habit-row]')?.dataset.habitRow!==id||event?.detail>1||staleDayAction())return;
  var goal=minimumGoals().find(function(g){return g.id===el.dataset.goal;});
  var h=findHabit(id);
  if(!goal||!h||!pendingHabit(h,T())){render();toast('Данные изменились. Проверь список.');return;}
  var action=el.dataset.a==='pendingRest'?'pendingRest':'pendingMinimum';
  if(strip){
    if(strip==='light'&&!window.WELL?.plansReady?.()){render();return;}
    var step=goal.link_habit_ids.includes(id)&&habitReturnState(h,goal)?.step;
    if(!step){render();toast('Связь с целью изменилась. Проверь привычку.');return;}
    return recordTodayHabit(v,h,goal,step,action==='pendingRest',false,focusPending);
  }
  return (action==='pendingRest'?applyHabitRest:applyHabitMinimum)(v,h,goal,focusPending);
  function focusPending(){
    return Array.from(document.querySelectorAll(root+' [data-a="'+action+'"]')).find(function(b){
      return b.dataset.id===id&&b.dataset.goal===goal.id;
    })||Array.from(document.querySelectorAll(root+' [data-a="habOpen"]')).find(function(b){return b.dataset.id===id;})||
      document.querySelector(strip?'#today-habit-results [aria-pressed="true"]':'#habit-results [data-a="habitDecided"]');
  }
}
function habitReturnDays(rows,healthIds){
  var prior=new Map();
  if(!window.WELL?.plansReady?.())return prior;
  var excluded=healthIds||new Set(WELL.plans().map(function(p){return p.habit_id;}));
  rows.forEach(function(h){
    var day=habitReturnState(h,null,excluded)?.prior;
    if(day)prior.set(h.id,day);
  });
  return prior;
}
function recentHabitEvidence(h){
  var today=T(),from=addDays(today,-30),last='',days=0;
  Object.keys(D.marks[h.id]||{}).forEach(function(day){
    if(day<from||day>=today||!asDay(day)||!observedHabitCount(h,day))return;
    days++;if(day>last)last=day;
  });
  if(!last)return '';
  var partial=!habitsHistoryKnown(from);
  return 'За прошлые 30 дней: '+(partial?'минимум ':'')+days+' '+plural(days,'день','дня','дней')+
    ' с отметками · '+(partial?'последняя известная':'последняя')+' '+deadlineDate(last);
}
function priorHabitLabel(h,goals,day){
  var marks=new Set();
  goals.forEach(function(g){
    var mark=window.MIND?.priorObservation?.(g,h,day);
    if(mark)marks.add(mark);
  });
  var kind=marks.size>1?'mixed':marks.values().next().value;
  var label={small:'отмечен минимум',rest:'выбран отдых',full:'отмечен обычный шаг',mixed:'есть разные отметки'}[kind];
  return label?fmtDM(day)+' · в недельной проверке '+label:'Нет отметки за '+fmtDM(day);
}
function pendingHabitRow(h,day,goals,prior,decided,slot){
  var state=habitToday(h,day),name=esc(h.name),id=esc(h.id);
  var label=tgt(h)>1?'+1':'Готово';
  var linked=prior?goals.filter(function(g){return g.link_habit_ids.includes(h.id);}):[];
  var signals=decided&&window.WELL?.plansReady?.()&&!WELL.plans().some(function(p){return p.habit_id===h.id;})&&
    reminderTimes([h.remind].concat(h.remind_at||[])).length?
    '<button type="button" class="link" data-a="decisionSignals" data-id="'+id+'" data-v="'+day+'" aria-label="Расписание напоминаний: '+name+'">Расписание напоминаний</button>':'';
  var when=slot?(slot.time===nowHM()?'Сейчас · ':'')+slot.time+(slot.repeat?' · повтор':''):'';
  var timeButton=slot?'<button type="button" class="habit-time" data-a="decisionSignals" data-id="'+id+'" data-v="'+day+
    '" aria-label="Расписание напоминаний: '+name+' · '+when+'">'+when+'</button>':'';
  var evidence=prior&&recentHabitEvidence(h);
  var setup=linked.length?habitSetupLinks(h,linked.filter(function(g){return !habitReturnState(h,g)?.step?.mark;}),{},true,prior):'';
  return '<div class="task habrow habit-now" data-habit-row="'+id+'"'+(slot?' data-slot="'+slot.time+'"':'')+'>'+timeButton+
    '<button type="button" class="tb" data-a="habOpen" data-id="'+id+'">'+

    '<span class="tt">'+name+'</span><span class="meta">'+esc(state.linked)+'</span>'+
    (prior?'<span class="meta">'+esc(priorHabitLabel(h,linked,prior))+'</span>':'')+
    '</button>'+
    (state.known&&!decided?'<button type="button" class="btn2" data-a="habitAddToday" data-id="'+id+'"'+(prior?' data-prior="'+prior+'"':'')+' data-v="'+day+'" data-count="'+state.count+'" data-target="'+tgt(h)+'" aria-label="'+
      label+' · '+name+' · сегодня '+state.count+' из '+tgt(h)+'">'+label+'</button>':'')+
    (evidence?'<div class="gh" data-recent-marks>'+esc(evidence)+'</div>':'')+pendingMinimum(h,goals)+(setup?'<div class="habit-minimum">'+setup+'</div>':'')+signals+'</div>';
}
function habitReturnPlace(el,id){
  var strip=!!el.closest('#today-habit-results'),box=el.closest('#today-habit-results,#habit-results');
  return {id:id,day:T(),strip:strip,query:strip?todayHabitState().query:UI.habitQuery,
    index:Array.from(box.querySelectorAll('[data-habit-row]')).indexOf(el.closest('[data-habit-row]'))};
}
function returnPlaceActive(place){
  if(!place||place.day!==T()||UI.sheet)return false;
  return place.strip?UI.view==='tasks'&&UI.tasksMode==='today'&&todayHabitState().mode==='return'&&todayHabitState().query===place.query:
    UI.view==='habits'&&UI.habitPending&&UI.habitReturn&&UI.habitQuery===place.query;
}
function returnHabitFacts(h,day){
  var history=habitEvidence(h,addDays(day,-6),addDays(day,-1)),days=history.marked+1;
  return 'За 7 дней, включая сегодня: '+(history.unknown?'минимум ':'')+days+' '+plural(days,'день','дня','дней')+' с отметками.'+
    (history.unknown?' История неполная.':'');
}
function returnHabitGoals(h,day,kind){
  var goals=minimumGoals().filter(function(g){return g.link_habit_ids.includes(h.id);});
  if(!goals.length)return '';
  var focus=window.CYCLE?.dayFocus?.()?.id,index=goals.findIndex(function(g){return g.id===focus;});
  if(index>0)goals.unshift(goals.splice(index,1)[0]);
  function link(g){
    var label='К цели: '+g.title+habitMetricLabel(g);
    return '<button type="button" class="day-goal" data-a="sourceGoal" data-kind="'+(kind||'habitReturn')+'" data-id="'+esc(h.id)+'" data-v="'+esc(g.id)+'" data-day="'+day+'">'+esc(label)+'</button>';
  }
  return link(goals[0])+(goals.length>1?'<details><summary>Другие цели · '+(goals.length-1)+'</summary>'+goals.slice(1).map(link).join('')+'</details>':'')+
    '<p class="gh">Отметка привычки не меняет показатель цели.</p>';
}
function returnReceipt(strip){
  var place=PlanBudget.returnMark;
  if(place?.strip!==strip||!returnPlaceActive(place))return '';
  var h=findHabit(place.id),state=h&&habitToday(h,place.day);
  if(!state||h.owner!==ME||state.status||!state.known||!state.count)return '';
  var partial=state.count<tgt(h)&&!habitDecisions([h]).has(h.id);
  return '<div class="habit-receipt" tabindex="-1" data-return-mark><p class="gh" role="status"><b>'+esc(h.name)+'</b> · '+esc(state.linked)+
    '. Прошлые дни не изменились. '+returnHabitFacts(h,place.day)+'</p>'+(partial?'<button type="button" class="btn2" data-a="returnStarted" data-id="'+esc(h.id)+'" data-v="'+place.day+'">К начатой привычке</button>':'')+receiptSignal(h,place.day)+returnHabitGoals(h,place.day)+'</div>';
}
function returnRows(html,receipt){
  if(receipt)html.splice(Math.min(PlanBudget.returnMark.index,html.length),0,receipt);
  return html.join('');
}
function focusReturnMark(place,undo){
  if(!returnPlaceActive(place))return;
  var box=document.getElementById(place.strip?'today-habit-results':'habit-results');
  if(!box)return;
  if(!undo){
    PlanBudget.returnMark=place;
    box.innerHTML=place.strip?todayHabitResults():habitResults();
    if(place.strip)syncHabitShortcuts();
  }
  var target=undo?Array.from(box.querySelectorAll('[data-habit-row] .tb')).find(function(b){return b.dataset.id===place.id;}):box.querySelector('[data-return-mark]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function openReturnedHabit(day,id,el){
  var place=PlanBudget.returnMark,h=findHabit(id);
  if(!el?.isConnected||!el.closest('[data-return-mark]')||!returnPlaceActive(place)||id!==place.id||day!==T()||staleDayAction())return;
  if(!h||h.owner!==ME||!pendingHabit(h,day)||!observedHabitCount(h,day)||!habitMarkKnown(h,day)||habitDecisions([h]).has(id)){render();return;}
  if(place.strip){
    var state=todayHabitState();switchHabitList(state,'partial');state.startedId=id;rememberHabitStrip(state);
  }else{
    UI.habitPartial=true;UI.habitReturn=false;UI.habitLimit=10;UI.habitSpot=id;
  }
  render();
  var target=Array.from(document.querySelectorAll('[data-habit-row] .tb')).find(function(b){return b.dataset.id===id;});
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
}
function addPendingHabit(day,id,el,event){
  var mode=todayHabitList(el);
  if((!mode&&(UI.view!=='habits'||!UI.habitPending||!el?.isConnected||!el.closest('#habit-results')))||
     mode==='decided'||UI.sheet||event?.detail>1||staleDayAction()||day!==T()||el.dataset.id!==id)return;
  var h=findHabit(id);
  if(!h||h.owner!==ME||!pendingHabit(h,day)||!habitMarkKnown(h,day)||
     Number(el.dataset.count)!==observedHabitCount(h,day)||Number(el.dataset.target)!==tgt(h)){
    render();toast('Данные изменились. Проверь счётчик.');return;
  }
  var returning=mode==='return'||(!mode&&UI.habitReturn);
  if((mode||UI.habitDecidedDay===day)&&habitDecisions([h]).has(id)){render();return;}
  if(returning&&habitReturnDays([h]).get(id)!==el.dataset.prior){
    render();toast('Данные изменились. Проверь прошлую отметку.');return;
  }
  var slot=el.closest('[data-habit-row]')?.dataset.slot;
  if((mode==='timed'||slot)&&habitClockRows([h],day,nowHM()).get(id)?.time!==slot){
    render();toast('Расписание изменилось. Проверь время.');return;
  }
  return adjustToday(id,1,returning?habitReturnPlace(el,id):null,mode&&!returning?habitListOrigin(el,id):null);
}
function resumeDayText(h,state){
  var today=T();
  if(!state.status&&(!state.known||state.count<tgt(h)))return state.linked;
  var start=asDay(h.started_on)&&h.started_on>today?h.started_on:addDays(today,1);
  for(var i=0;i<7;i++){
    var day=addDays(start,i);
    if(sched(h,day))return state.linked+' · следующий день: '+dayWord(day).toLocaleLowerCase('ru');
  }
  return state.linked;
}
function resumedHabitReceipt(matches){
  var place=UI.resumedHabit;
  if(!place||place.day!==T()||place.query!==UI.habitQuery)return '';
  var h=matches.find(function(row){return row.id===place.id;});
  if(!h||h.paused||h.updated_at!==place.rev||resumePreview(h)==null)return '';
  return '<div class="habit-return" data-resumed><p role="status">Пауза снята · '+esc(h.name)+
    '. '+esc(resumeDayText(h,habitToday(h,T())))+'.</p><button type="button" class="btn2" data-a="habOpen" data-id="'+esc(h.id)+'">Открыть привычку</button></div>';
}
function resumePreview(h){
  if(!window.WELL?.plansReady?.()||WELL.plans().some(function(p){return p.habit_id===h.id;}))return null;
  var active=Object.assign({},h,{paused:false}),day=T(),state=habitToday(active,day);
  var times=[h.remind].concat(h.remind_at||[]).filter(Boolean);
  var forecast=habitForecast(active,times);
  return daysText(active)+' · '+resumeDayText(active,state)+'. '+(forecast||(times.length?'Проверь время напоминания.':'Без напоминаний.'));
}
function pausedHabitRow(h){
  var preview=resumePreview(h),id=esc(h.id),name=esc(h.name);
  return '<div class="task habrow habit-now" data-habit-row="'+id+'">'+
    '<button type="button" class="tb" data-a="habOpen" data-id="'+id+'"><span class="tt">'+name+'</span>'+
    '<span class="meta" data-resume-preview>'+esc(preview??(window.WELL?.plansReady?.()?'Связана с планом здоровья. Открой карточку для проверки.':'Расписание пока не проверено. Открой карточку.'))+'</span></button>'+
    (preview==null?'':'<button type="button" class="btn2" data-a="habitResume" data-id="'+id+'" data-rev="'+esc(h.updated_at||'')+'" data-day="'+T()+'" aria-label="Продолжить: '+name+'">Продолжить</button>')+'</div>';
}
function resumeListedHabit(v,id,el,event){
  if(UI.view!=='habits'||!UI.habitPaused||UI.sheet||!el?.isConnected||!el.closest('#habit-results')||event?.detail>1||staleDayAction())return;
  var h=findHabit(id),row=el.closest('[data-habit-row]');
  if(!h||h.owner!==ME||!h.paused||h.finished||row?.dataset.habitRow!==id||el.dataset.day!==T()||
     el.dataset.rev!==(h.updated_at||'')||row.querySelector('[data-resume-preview]')?.textContent!==resumePreview(h)){
    render();toast('Расписание изменилось. Проверь привычку.');return;
  }
  var place={id:id,day:T(),query:UI.habitQuery,index:Array.from(document.querySelectorAll('#habit-results [data-habit-row]')).indexOf(row)};
  return setHabitPaused(id,false,null,place);
}
function habitDecisions(rows,goals,healthIds,light){
  goals=goals||minimumGoals();
  var decided=new Map(),pending=new Set(),byId=new Map(rows.map(function(h){return [h.id,h];}));
  goals.forEach(function(g){
    g.link_habit_ids.forEach(function(id){
      var habit=byId.get(id);
      if(!habit)return;
      var step=habitReturnState(habit,g,healthIds)?.step;
      if(!step)return;
      var label={small:'минимум',rest:'отдых',full:'шаг'}[step.mark];
      if(label)decided.set(id,decided.has(id)&&decided.get(id)!==label?'решено':label);
      else{
        pending.add(id);
        if(light&&step.minimum){
          if(!light.has(id))light.set(id,new Map());
          light.get(id).set(g.id,step);
        }
      }
    });
  });
  pending.forEach(function(id){decided.delete(id);});
  return decided;
}
function habitLoadState(){
  var folds=dayFoldState(),today=T();
  if(folds.habitLoad?.today!==today)folds.habitLoad={today:today,open:false,day:'',limit:5};
  return folds.habitLoad;
}
function habitLoadWeek(rows,today){
  if(!window.WELL?.plansReady?.())return null;
  var linked=new Set(WELL.plans().map(function(p){return p.habit_id;}));
  var active=rows.filter(function(h){return h.owner===ME&&!h.finished&&!h.paused&&!linked.has(h.id);});
  var days=Array.from({length:7},function(_,i){
    var day=addDays(today,i),items=active.filter(function(h){return (!h.started_on||h.started_on<=day)&&sched(h,day);});
    return {day:day,items:items,total:items.reduce(function(n,h){return n+tgt(h);},0)};
  });
  return {days:days,excluded:rows.length-active.length,total:days.reduce(function(n,d){return n+d.total;},0)};
}
function habitTaskWeek(days,today){
  var buckets=new Map(days.map(function(d){return [d.day,[]];}));
  myTasks().forEach(function(t){
    if(t.done||t.archived_at||hiddenTask(t))return;
    buckets.get(t.due_date)?.push(t);
    var deadline=t.deadline_date&&t.deadline_date<today?today:t.deadline_date;
    if(deadline&&deadline!==t.due_date)buckets.get(deadline)?.push(t);
  });
  var unavailable=PlanBudget.error||PlanBudget.calendarError;
  days.forEach(function(d){
    var tasks=buckets.get(d.day),limits=unavailable?null:dayLimits(d.day);
    var info=d.tasks=DAYPLAN.budgetPreview(tasks,d.day,today,limits),p=info.plan,issues=[];
    info.planned=tasks.filter(function(t){return t.due_date===d.day;});
    info.unavailable=unavailable;
    info.overlap=tasks.length>1&&DAYPLAN.build(tasks,d.day,limits,[],null,[],'00:00').overlap;
    if(info.outsideRows.length)issues.push('сроки вне плана: '+info.outsideRows.length);
    if(limits&&p.known>p.capacity)issues.push('не хватает '+(p.unknown?'минимум ':'')+(p.known-p.capacity)+' мин');
    if(info.overlap)issues.push('пересечение по времени');
    if(p.unknown)issues.push('без оценки: '+p.unknown);
    d.warning=issues.join(' · ');
  });
}
function weekTaskText(selected){
  var day=selected.day,preview=selected.tasks,p=preview.plan,parts=[];
  if(p.known)parts.push('по оценкам '+p.known+' мин');
  if(p.unknown)parts.push('без оценки: '+p.unknown);
  if(!parts.length)parts.push('нет открытых задач в плане');
  if(p.capacity!==null){
    parts.push('на задачи '+p.capacity+' мин','отдых '+p.rest+' мин');
    if(p.known>p.capacity)parts.push('не хватает '+(p.unknown?'минимум ':'')+(p.known-p.capacity)+' мин');
  }else parts.push(preview.unavailable?'время не удалось проверить':'время не задано');
  if(preview.overlap)parts.push('пересечение по времени');
  if(preview.outsideRows.length){
    var outside=preview.outside;
    parts.push('сроки вне плана: '+preview.outsideRows.length);
    if(outside.known)parts.push('отдельно '+outside.known+' мин');
    if(outside.unknown)parts.push('без оценки к сроку: '+outside.unknown);
    var gap=p.known+outside.known-p.capacity;
    if(p.capacity!==null&&outside.known&&gap>0)parts.push('если добавить, не хватит '+(p.unknown||outside.unknown?'минимум ':'')+gap+' мин');
  }
  if(preview.earlier)parts.push(earlierPlanNote(preview.earlier));
  return 'Задачи за весь день: '+parts.join(' · ')+'.';
}
function habitDayTasks(selected){
  var day=selected.day;
  return '<div class="habit-resume" data-habit-tasks><p class="gh">'+esc(weekTaskText(selected))+
    '</p><button class="btn2" type="button" data-a="habitCalendar" data-v="'+day+'">Открыть '+esc(fmtDM(day))+' в календаре</button></div>';
}
function visitCalendarDay(day,view){
  PlanBudget.calendarOrigin={view:view,today:T(),day:day,mode:UI.cal,previousDay:UI.calDay,search:PlanBudget.calendarDay,habits:PlanBudget.calendarHabits};
  PlanBudget.calendarDay=null;PlanBudget.calendarHabits=null;
  UI.cal='day';UI.calDay=day;A.go('calendar');
  document.querySelector('[data-a="habitCalendarBack"],[data-a="reviewCalendarBack"]')?.focus({preventScroll:true});
}
function focusReviewCalendar(day){
  var target=document.querySelector('[data-a="reviewCalendar"][data-v="'+day+'"]')||document.querySelector('[data-a="reviewForward"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function finishCalendarVisit(){
  if(UI.view!=='calendar'||UI.cal==='day'&&UI.calDay!==PlanBudget.weekIssue)PlanBudget.weekIssue=null;
  var route=PlanBudget.calendarOrigin;
  if(!route||UI.view==='calendar'&&UI.cal==='day'&&UI.calDay===route.day&&route.today===T())return;
  PlanBudget.calendarOrigin=null;
  if(UI.view===route.view){
    UI.cal=route.mode;UI.calDay=route.previousDay;
    PlanBudget.calendarDay=route.search;PlanBudget.calendarHabits=route.habits;
  }
}
function focusHabitCalendar(){
  var target=document.querySelector('[data-habit-load] [data-a="habitCalendar"]')||
    document.querySelector('[data-a="habitLoad"][data-v="toggle"]')||document.getElementById('habit-q');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function habitDaySignals(items,day){
  var rows=[],unknown=0,silent=0;
  items.forEach(function(h){
    var slots=[],times=[h.remind].concat(h.remind_at||[]).filter(Boolean);
    if(!times.length)return;
    var next=habitNextSlot(h,times,true,slots,null,false,day);
    if(next?.unknown){unknown++;return;}
    if(next?.silent){silent++;return;}
    slots.forEach(function(slot){rows.push({id:h.id,name:h.name,time:slot.time,repeat:slot.repeat});});
  });
  rows.sort(function(a,b){return a.time.localeCompare(b.time);});
  var shared=new Set();
  rows.forEach(function(r,i){if(i&&r.time===rows[i-1].time)shared.add(r.time);});
  return {rows:rows,shared:shared,unknown:unknown,silent:silent};
}
function weekSignalDraft(d){
  var h=findHabit(d.id),day=d.loadDay;
  if(!habitPaceAllowed(h)||h.updated_at!==d.updated_at||day<T())return '<p class="gh">Расписание изменилось. Проверь привычку заново.</p>';
  var times=reminderTimes(d.times||[]),days=d.dmode==='wk'?[0,1,2,3,4]:d.dmode==='all'?[]:d.days;
  var value=Object.assign({},h,{target:d.target,days:days,remind:times[0]||null,remind_at:times.slice(1),remind_every:d.remind_every});
  var text='';
  if(d.dmode==='pick'&&!days.length)text='Выбери дни.';
  else if(!sched(value,day)||!times.length)text='По этому плану напоминаний нет.';
  else{
    var mine=habitDaySignals([value],day);
    if(mine.unknown)text='Отметки не загружены. Прогноз пока недоступен.';
    else if(mine.silent)text='Все сигналы попадают в тихие часы.';
    else if(!mine.rows.length)text='Предстоящих сигналов нет.';
    else{
      var others=listedHabits().filter(function(x){return x.id!==h.id&&habitPaceAllowed(x)&&(!x.started_on||x.started_on<=day)&&sched(x,day);});
      var data=habitDaySignals(others,day),busy=new Set(data.rows.map(function(r){return r.time;}));
      var hits=mine.rows.filter(function(r){return busy.has(r.time);});
      text=(day===T()?'Ещё сегодня: ':'По расписанию: ')+mine.rows.length+' · первый в '+mine.rows[0].time+'. ';
      text+=hits.length?'Совпадений с другими привычками: '+hits.length+' · первое в '+hits[0].time+'.':
        data.unknown?'В загруженных данных совпадений нет.':'Совпадений с другими личными привычками нет.';
      if(hits.length){
        var at=hits[0].time,other=data.rows.find(function(r){return r.time===at;});
        text+=' В это время: '+other.name+'.';
      }
      if(UI.habitQuery.trim())text+=' Проверены привычки и вне поиска.';
      if(data.unknown)text+=' Не все отметки загружены.';
    }
  }
  var changed=JSON.stringify(times)!==JSON.stringify(reminderTimes([h.remind].concat(h.remind_at||[])))||(+d.remind_every||0)!==(+h.remind_every||0);
  return '<p class="gh" role="status"><b>'+esc(fmtDM(day))+' · '+esc(d.weekSignal.time)+(d.weekSignal.repeat?' · повтор':' · заданное время')+'</b><br>'+
    esc(text)+'<br>Изменения действуют на всё расписание привычки.</p>'+
    (changed?'<button type="button" class="btn2" data-a="resetWeekSignals">Вернуть время и интервал</button>':'');
}
function openWeekSignal(day,id,el){
  if(UI.sheet||UI.view!=='habits'||!el?.isConnected||!el.closest('[data-week-signals]')||staleDayAction())return;
  var state=habitLoadState(),items=currentLoadItems(state);
  if(!state.signals||day!==state.day||!items)return;
  var data=habitDaySignals(items,day),time=el.dataset.weekSlot;
  var row=data.rows.find(function(r){return r.id===id&&r.time===time;});
  if(!row||row.repeat!==(el.dataset.repeat==='1')||state.shared&&!data.shared.has(time)){render();toast('Расписание изменилось. Проверь время.');return;}
  A.habEdit(null,id);
  var s=UI.sheet;s.loadDay=day;s.weekSignal={time:time,repeat:row.repeat};
  renderSheet();
  var target=document.querySelector('#sheet [data-week-draft]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
}
function habitLoadSignals(items,state){
  var day=state.day,today=day===state.today;
  if(!state.signals&&!items.some(function(h){return h.remind||h.remind_at?.length;}))return '';
  var h='<div data-week-signals data-clock="'+(today?nowHM():'')+'"><button type="button" class="fchip" data-a="weekSignals" data-v="toggle" aria-expanded="'+!!state.signals+'">'+
    (state.signals?'Скрыть напоминания':'Напоминания привычек')+'</button>';
  if(!state.signals)return h+'</div>';
  var data=habitDaySignals(items,day),all=data.rows,filter=state.shared;
  var rows=filter?all.filter(function(r){return data.shared.has(r.time);}):all;
  var limit=state.signalLimit||6;
  h+='<p class="gh" role="status">'+esc(fmtDM(day))+' · '+(today?'впереди':'по плану')+
    (data.unknown?' по известным отметкам':'')+': '+all.length+'. По расписанию до выполнения, не подтверждение доставки.'+
    (UI.habitQuery.trim()?' Только по текущему поиску.':'')+
    (data.unknown?' Не загружены отметки привычек: '+data.unknown+'.':'')+
    (data.silent?' Все сигналы в тихие часы у привычек: '+data.silent+'.':'')+'</p>';
  if(data.shared.size||filter)h+='<button type="button" class="fchip" data-a="weekSignals" data-v="shared" aria-pressed="'+!!filter+'">'+
    (filter?'Показать все':'В одну минуту · '+data.shared.size+' '+plural(data.shared.size,'совпадение','совпадения','совпадений'))+'</button>';
  if(filter&&!rows.length)h+='<p class="gh">В этой подборке больше нет совпадений.</p>';
  return h+rows.slice(0,limit).map(function(r){
    return '<button type="button" class="day-goal" data-a="weekSignalOpen" data-v="'+day+'" data-week-slot="'+r.time+'" data-repeat="'+(r.repeat?1:0)+'" data-id="'+esc(r.id)+'"><b>'+r.time+'</b> · '+esc(r.name)+
      (r.repeat?' · повтор':'')+(data.shared.has(r.time)?' · одновременно':'')+'</button>';
  }).join('')+(rows.length>limit?'<button type="button" class="btn2" data-a="weekSignals" data-v="more">Ещё '+Math.min(rows.length-limit,6)+' из '+(rows.length-limit)+'</button>':'')+'</div>';
}
function currentLoadItems(state){
  if(!state.open||state.today!==T()||!window.WELL?.plansReady?.())return null;
  var week=habitLoadWeek(searchHabits(listedHabits(),UI.habitQuery).rows,state.today);
  return week.days.find(function(d){return d.day===state.day;})?.items;
}
function refreshLoadSignals(v,id,el){
  var root=document.querySelector('[data-week-signals]');
  if(!root||UI.view!=='habits')return;
  var state=habitLoadState(),limit=state.signalLimit||6;
  if(el){
    if(UI.sheet||!root.contains(el)||staleDayAction())return;
    if(v==='toggle'){state.signals=!state.signals;state.shared=false;state.signalLimit=6;}
    else if(v==='shared'&&state.signals){state.shared=!state.shared;state.signalLimit=6;}
    else if(v==='more'&&state.signals)state.signalLimit=limit+6;
    else return;
  }else if(!state.signals||state.day!==T()||root.dataset.clock===nowHM())return;
  var items=currentLoadItems(state);if(!items)return;
  var old=document.activeElement,focused=root.contains(old);
  root.outerHTML=habitLoadSignals(items,state);
  var box=document.querySelector('[data-week-signals]');
  if(!box||!el&&!focused)return;
  var target=v==='more'?box.querySelectorAll('[data-week-slot]')[limit]:
    Array.from(box.querySelectorAll('button,[data-week-slot]')).find(function(b){
      return b.dataset.v===(v||old?.dataset.v)&&b.dataset.weekSlot===old?.dataset.weekSlot&&b.dataset.id===old?.dataset.id;
    });
  target=target||box.querySelector('button');target?.focus({preventScroll:true});
  if(el&&v!=='more')box.querySelector('[data-week-slot]')?.scrollIntoView?.({block:'nearest'});
  if(el)target?.scrollIntoView?.({block:'nearest'});
}
function habitLoadPanel(rows){
  var state=habitLoadState(),title='План на 7 дней',out='';
  if(state.open){
    var week=habitLoadWeek(rows,state.today);
    if(!week)out='<p class="hint" role="status">Не удалось проверить связанные расписания. Общий план пока не рассчитан.</p>';
    else{
      habitTaskWeek(week.days,state.today);
      var peak=Math.max.apply(null,week.days.map(function(d){return d.total;}));
      var selected=week.days.find(function(d){return d.day===state.day;})||week.days.find(function(d){return d.total===peak;});
      state.day=selected.day;
      var scope=UI.habitQuery.trim()?'По поиску':'Всего';
      out='<p class="hint" data-load-summary>'+scope+' за 7 дней: '+week.total+' '+plural(week.total,'повтор','повтора','повторов')+
        '. Это план, не остаток и не минуты.'+(week.excluded?' Не учтены паузы и отдельные расписания: '+week.excluded+'.':'')+'</p>'+
        '<div class="habit-load-grid" role="group" aria-label="Повторы по дням">'+week.days.map(function(d){
          var on=d===selected,label=WD[dow(d.day)]+' '+fromKey(d.day).getDate();
          return '<button type="button" class="habit-time" data-a="habitLoad" data-v="'+d.day+'" aria-pressed="'+on+'" aria-label="'+
            esc(fmtDM(d.day))+' · повторов: '+d.total+(d.warning?' · '+esc(d.warning):'')+'">'+(on?'✓ ':'')+label+'<b>'+d.total+(d.warning?' !':'')+'</b></button>';
        }).join('')+'</div>';
      var reviewDays=week.days.filter(function(d){return d.warning;});
      if(reviewDays.length){
        var next=reviewDays.find(function(d){return d.day>selected.day;})||reviewDays[0];
        out+='<div class="gh" data-week-issues>! Проверить задачи · '+reviewDays.length+' '+plural(reviewDays.length,'день','дня','дней')+
          (next!==selected?' <button type="button" class="fchip" data-a="habitLoad" data-v="'+next.day+'" aria-label="Проверить '+esc(fmtDM(next.day))+' · '+esc(next.warning)+'">'+esc(fmtDM(next.day))+' →</button>':'')+'</div>';
      }
      var items=selected.items.slice().sort(function(a,b){return tgt(b)-tgt(a);}),shown=items.slice(0,state.limit);
      var busiest=peak&&selected.total===peak&&week.days.some(function(d){return d.total<peak;});
      out+='<p class="gh" role="status">'+esc(fmtDM(selected.day))+(busiest?' · максимум повторов':'')+
        (items.length?' · привычек: '+items.length+' · повторов: '+selected.total:' · повторов в плане нет')+'</p>'+
        habitDayTasks(selected)+habitLoadSignals(items,state)+
        shown.map(function(h){return '<button type="button" class="day-goal" data-a="habitLoadOpen" data-v="'+selected.day+'" data-id="'+esc(h.id)+'">'+esc(h.name)+' · '+tgt(h)+' '+plural(tgt(h),'раз','раза','раз')+'</button>';}).join('')+
        (items.length>state.limit?'<button type="button" class="btn2" data-a="habitLoad" data-v="more">Ещё '+Math.min(items.length-state.limit,5)+'</button>':'');
    }
  }
  return '<section data-habit-load><button type="button" class="fchip" data-a="habitLoad" data-v="toggle" aria-expanded="'+state.open+'">'+
    (state.open?'Скрыть план на 7 дней':title)+'</button>'+out+'</section>';
}
function focusHabitLoad(s){
  if(!s?.loadDay||UI.sheet||UI.view!=='habits')return;
  var root=document.querySelector('[data-habit-load]');
  var signal=s.weekSignal&&Array.from(root?.querySelectorAll('[data-week-slot]')||[]).find(function(b){
    return b.dataset.id===s.id&&b.dataset.v===s.loadDay&&b.dataset.weekSlot===s.weekSignal.time;
  });
  var target=signal||s.weekSignal&&root?.querySelector('[data-a="weekSignals"][data-v="toggle"]')||Array.from(root?.querySelectorAll('[data-a="habitLoadOpen"]')||[]).find(function(b){
    return b.dataset.id===s.id&&b.dataset.v===s.loadDay;
  })||root?.querySelector('[aria-pressed="true"],[data-v="toggle"][aria-expanded="false"]')||document.getElementById('habit-q');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function changeHabitLoad(v,id,el){
  if(UI.sheet||UI.view!=='habits'||UI.habitPending||UI.habitPaused||!el?.isConnected||!el.closest('#habit-results [data-habit-load]')||staleDayAction())return;
  var state=habitLoadState(),rows=searchHabits(listedHabits(),UI.habitQuery).rows,prior=state.limit;
  if(v==='toggle')state.open=!state.open;
  else if(!state.open)return;
  else if(v==='more')state.limit+=5;
  else if(v>=state.today&&v<=addDays(state.today,6)&&asDay(v)){state.day=v;state.limit=5;state.signalLimit=6;state.shared=false;}
  else return;
  el.closest('[data-habit-load]').outerHTML=habitLoadPanel(rows);
  var root=document.querySelector('[data-habit-load]');
  var target=v==='more'?root.querySelectorAll('[data-a="habitLoadOpen"]')[prior]:root.querySelector('[data-v="'+v+'"]');
  if(v!=='more'&&state.open)root.querySelector('[data-habit-tasks]')?.scrollIntoView?.({block:'nearest'});
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function habitResults(){
  var t=T(),ND=isPC()?14:7,mon=addDays(t,-(ND-1)),h='';
  var search=searchHabits(listedHabits(),UI.habitQuery),matches=search.rows;
  var reveal=UI.habitQuery.trim()&&matches.length&&(UI.habitPaused||UI.habitPending)?
    '<button type="button" class="btn2" data-a="habitRevealMatches">Показать без фильтров · '+matches.length+'</button>':'';
  var rows=matches.filter(function(x){
    if(UI.habitPaused)return x.paused;
    if(!UI.habitPending)return true;
    return pendingHabit(x,t);
  });
  if(UI.habitPaused){
    var resumed=resumedHabitReceipt(matches);
    if(!rows.length)return resumed?resumed+reveal:'<p class="hint" role="status">'+(UI.habitQuery?'По этому запросу нет привычек на паузе.':'Нет привычек на паузе.')+'</p>'+reveal;
    h+='<p class="hint">После возобновления вернётся прежнее расписание. Прошлые дни заполнять не нужно.</p>';
  }
  var prior=new Map();
  if(UI.habitPending){
    var healthIds=new Set((window.WELL?.plans?.()||[]).map(function(p){return p.habit_id;}));
    var goals=minimumGoals(),decided=habitDecisions(rows,goals,healthIds),hide=UI.habitDecidedDay===t;
    if(decided.size||hide){
      h+='<button type="button" class="fchip'+(hide?' on':'')+'" data-a="habitDecided" data-v="'+t+'" aria-pressed="'+hide+'">'+
        (hide?'Показать отмеченные в проверке':'Скрыть отмеченные в проверке')+' · '+decided.size+'</button>';
      if(hide&&decided.size){
        rows=rows.filter(function(x){return !decided.has(x.id);});
        if(!rows.length)return h+'<p class="hint" role="status">Для всех привычек в этой подборке уже есть запись в недельной проверке. Счётчики ведутся отдельно.</p>'+reveal;
      }
    }
    var partial=rows.filter(function(x){return habitMarkKnown(x,t)&&observedHabitCount(x,t)>0;});
    if(partial.length||UI.habitPartial){
      h+='<button type="button" class="fchip'+(UI.habitPartial?' on':'')+'" data-a="habitPartial" data-v="'+t+'" aria-pressed="'+UI.habitPartial+'">'+
        (UI.habitPartial?'Показать все оставшиеся':'Начаты · '+partial.length)+'</button>';
    }
    prior=habitReturnDays(rows,healthIds);
    if(prior.size||UI.habitReturn){
      h+='<button type="button" class="fchip'+(UI.habitReturn?' on':'')+'" data-a="habitReturn" aria-pressed="'+!!UI.habitReturn+'">'+
        (UI.habitReturn?'Показать все оставшиеся':'Без прошлой отметки · '+prior.size)+'</button>';
      if(UI.habitReturn){
        var receipt=returnReceipt(false);
        rows=rows.filter(function(x){return prior.has(x.id);});
        if(!rows.length&&receipt)return h+receipt;
        h+='<p class="hint">Здесь ещё нет отметки сегодня и за прошлый день по расписанию. Начни с малого — заполнять прошлые дни не нужно.</p>';
        if(!rows.length)return h+'<p class="hint" role="status">'+(UI.habitQuery?'По этому запросу нет привычек для возврата.':'Сейчас в этом списке ничего нет.')+'</p>'+reveal;
      }
    }
    if(UI.habitPartial){
      rows=partial;
      if(!rows.length)return h+'<p class="hint" role="status">'+(UI.habitQuery?'По этому запросу нет начатых привычек.':'Нет незаконченных повторов.')+'</p>'+reveal;
    }
  }
  if(!rows.length)return h+'<p class="hint" role="status">'+(!matches.length?'Ничего не найдено. Измени запрос или очисти поиск.':UI.habitQuery?'В найденных привычках на сегодня ничего не осталось.':'На сегодня больше нет запланированных повторов.')+'</p>'+reveal;
  var spot=UI.habitSpot?rows.findIndex(function(x){return x.id===UI.habitSpot;}):-1;
  if(spot>=10)rows.unshift(rows.splice(spot,1)[0]);
  var hs=rows.slice(0,UI.habitLimit);h+=search.hint(hs,'habit-q');
  if(!UI.habitPending&&!UI.habitPaused&&(matches.length>1||UI.habitQuery.trim()||habitLoadState().open))h+=habitLoadPanel(matches);
  if(UI.habitQuery||UI.habitPaused||UI.habitPending||rows.length>10)h+='<p class="hint" role="status">Показано '+hs.length+' из '+rows.length+'</p>';
  if(UI.habitPaused){
    var pausedRows=hs.map(pausedHabitRow);
    if(resumed)pausedRows.splice(Math.min(UI.resumedHabit.index,pausedRows.length),0,resumed);
    h+=pausedRows.join('');
  }
  else if(UI.habitPending){
    h+=returnRows(hs.map(function(x){return pendingHabitRow(x,t,goals,UI.habitReturn&&prior.get(x.id));}),receipt);
  }else{
    h+='<button class="habit-help" data-a="habitLegend" aria-expanded="'+UI.habitLegend+'">'+(UI.habitLegend?'Скрыть пояснения':'Что значат отметки?')+'</button>';
    if(UI.habitLegend)h+='<p class="hint">Сводка за 7 завершённых дней. ✓ — есть отметка, ◐ — часть сегодняшнего плана, · — без отметки, ? — неполные данные, — вне плана сегодня или до начала.</p>';
    if(isPC()){h+='<div class="habhead"><div class="habdays">';for(var q2=0;q2<ND;q2++){var dq=addDays(mon,q2);h+='<span class="'+(dq===t?'now':'')+'">'+WD[dow(dq)]+'<b>'+fromKey(dq).getDate()+'</b></span>';}h+='</div></div>';}
    hs.forEach(function(x){var evidence=habitEvidence(x),today=habitCell(x,t);
      h+='<div class="task habrow" data-habit-row="'+esc(x.id)+'"><button class="tb" data-a="habOpen" data-id="'+x.id+'"><span class="tt" style="display:flex;align-items:center;gap:10px"><span style="color:'+esc(x.color)+'">'+I(x.icon)+'</span>'+esc(x.name)+'</span><span class="meta"><span>'+esc(x.paused?'На паузе':'План сейчас: '+daysText(x))+'</span><span>'+esc(habitEvidenceLabel(evidence))+'</span></span><span class="meta"><span>'+esc(x.paused&&today.label==='На паузе'?'Сегодня новых действий нет':today.label)+'</span></span></button><div class="habdays">';
      for(var i=0;i<ND;i++){var d=addDays(mon,i),cell=habitCell(x,d);
        h+='<button class="'+cell.cls+'" data-a="habDay" data-id="'+x.id+'" data-v="'+d+'"'+(habitCellEditable(x,cell)?'':' disabled')+' aria-label="'+esc(fmtLong(d)+' · '+cell.label)+'" style="--hc:'+esc(x.color)+';--on-hc:'+onColor(x.color)+'">'+(isPC()?'':'<small aria-hidden="true">'+(d===t?'Сег.':fromKey(d).getDate())+'</small>')+'<span aria-hidden="true">'+cell.mark+'</span></button>';}
      h+='</div></div>';});
  }
  if(hs.length<rows.length)h+='<button type="button" class="btn2" data-a="habitMore">Ещё '+Math.min(rows.length-hs.length,10)+'</button>';
  return h;
}
function notesView(){
  var t=T();
  return '<div class="top"><div><div class="date">'+fmtLong(t)+'</div><h1 class="dh">Заметки</h1></div><button class="btn2" data-a="noteNew">'+I('plus')+'Заметка</button></div><div class="search">'+I('search')+FORMUI.line('id="nq" role="searchbox" placeholder="Поиск" aria-label="Поиск по заметкам"',UI.q)+clearSearchButton('nq',UI.q)+'</div><div id="nlist">'+notesList()+'</div>';
}
function notePreview(body,query){
  var text=(body||'').trim();
  if(!text)return 'Пусто';
  var start=0;
  if(query){
    var normalized=text.toLowerCase().replace(/ё/g,'е');
    var hits=query.replace(/ё/g,'е').split(/\s+/).map(function(word){return normalized.indexOf(word);}).filter(function(i){return i>=0;});
    if(hits.length)start=Math.max(0,Math.min.apply(null,hits)-24);
  }
  return (start?'…':'')+text.slice(start,start+160)+(text.length>start+160?'…':'');
}
function notesList(){
  var qq=UI.q.trim().toLowerCase(),t=T(),has=D.notes.some(function(n){return n.daily===t&&n.owner===ME;});
  var ns=D.notes.filter(function(n){return !qq||DAYPLAN.match({title:n.title,details:n.body},qq);}).sort(function(a,b){return a.updated_at<b.updated_at?1:-1;});
  var h=qq?'':'<button class="daily" data-a="daily">'+I('edit')+'<span><b>'+(has?'Открыть заметку дня':'Заметка на сегодня')+'</b><small>'+fmtLong(t)+'</small></span></button>';
  var shown=ns.slice(0,UI.notesLimit);
  if(ns.length&&(qq||ns.length>15))h+='<p class="hint" role="status">Показано '+shown.length+' из '+ns.length+'</p>';
  shown.forEach(function(n){var shr=n.owner!==ME?' <span class="badge">от '+esc(pname(n.owner))+'</span>':noteMembers(n.id).length?' <span class="badge">общая</span>':'';var nfc=window.NOTEFILES?NOTEFILES.count(n):0;h+='<button class="note" data-a="noteOpen" data-id="'+n.id+'"><b>'+esc(n.title||'Без названия')+(n.daily?' <span class="badge">день</span>':'')+shr+(nfc?' <span class="badge nfb">'+NOTEFILES.clip+nfc+'</span>':'')+'</b><p>'+esc(notePreview(n.body,qq))+'</p></button>';});
  if(shown.length<ns.length)h+='<button type="button" class="btn2" data-a="notesMore">Ещё '+Math.min(ns.length-shown.length,15)+'</button>';
  if(!ns.length)h+='<div class="empty">'+(qq?'Ничего не нашлось.':'Заметок пока нет.')+'</div>';
  return h;
}

/* голосовой ввод */
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
var VOICE={on:false,rec:null,target:null};
function micBtn(target){if(!SR)return '';var on=VOICE.on&&VOICE.target===target;return '<button type="button" class="iconbtn mic'+(on?' rec':'')+'" data-a="mic" data-v="'+target+'" aria-label="'+(on?'Остановить запись':'Сказать голосом')+'" aria-pressed="'+on+'">'+I('mic')+'</button>';}
function startVoice(target){
  if(VOICE.on){try{VOICE.rec.stop();}catch(e){}return;}
  var r;try{r=new SR();}catch(e){toast('Голосовой ввод не поддерживается в этом браузере');return;}
  r.lang='ru-RU';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  var text='',started=false,errored=false,KB=' Можно надиктовать через микрофон на клавиатуре телефона.';
  var voiceUser=ME,voiceView=UI.view,voiceRoute=target==='as'&&window.CYCLE?CYCLE.context():null;
  var voiceEpoch=sessionEpoch,voiceFilter=UI.filter,voiceMode=UI.tasksMode;
  var fieldId=target==='as'?'asin':'qin',initial=document.getElementById(fieldId)?.value||'',last=initial;
  function voiceHere(){return currentSession(voiceUser,voiceEpoch)&&UI.view===voiceView&&
    (target!=='q'||UI.filter===voiceFilter&&UI.tasksMode===voiceMode)&&(target!=='as'||!window.CYCLE||CYCLE.context()===voiceRoute);}
  r.onstart=function(){started=true;};
  /* некоторые мобильные браузеры (Яндекс, Huawei без Google) молча не запускают распознавание */
  var startTimer=setTimeout(function(){if(VOICE.rec===r&&!started){errored=true;VOICE.rec=null;VOICE.on=false;try{r.abort();}catch(e){}render();toast('Голосовой ввод не запустился в этом браузере.'+KB);}},4000);
  r.onresult=function(e){
    if(VOICE.rec!==r||!voiceHere())return;
    var el=document.getElementById(fieldId);
    if(!el||el.value!==last||UI.sheet||Capture.working&&target==='q'||AS.busy&&target==='as'){
      errored=true;try{r.abort();}catch(ignore){}return;
    }
    text=Array.from(e.results,function(part){return part[0].transcript.trim();}).filter(Boolean).join(' ');
    if(!text)return;
    last=initial.trimEnd()+(initial.trim()?' ':'')+text;
    el.value=last;el.dispatchEvent(new Event('input',{bubbles:true}));
  };
  r.onerror=function(e){if(VOICE.rec!==r||!voiceHere())return;errored=true;if(e.error==='not-allowed')toast('Разреши доступ к микрофону для этого сайта (значок слева от адреса → Разрешения).');else if(e.error==='service-not-allowed'||e.error==='network'||e.error==='language-not-supported')toast('Распознавание речи недоступно в этом браузере.'+KB);else if(e.error==='no-speech')toast('Не услышал речь. Попробуй ещё раз.');else if(e.error!=='aborted')toast('Не получилось распознать речь.'+KB);};
  r.onend=function(){
    clearTimeout(startTimer);if(VOICE.rec!==r)return;VOICE.on=false;VOICE.rec=null;
    if(!voiceHere()||UI.sheet||document.getElementById(fieldId)?.value!==last){render();return;}
    var t=text.trim();render();if(!t){if(started&&!errored)toast('Ничего не распознано.'+KB);return;}
    var el=document.getElementById(fieldId);if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}
    toast(target==='as'?'Проверь текст и нажми «Отправить».':'Проверь текст и нажми «+», чтобы добавить задачу.');
  };
  VOICE.on=true;VOICE.target=target;VOICE.rec=r;
  try{r.start();}catch(e){clearTimeout(startTimer);VOICE.rec=null;VOICE.on=false;toast('Не удалось включить микрофон');}
  render();
}

/* помощник */
var AS={msgs:[],busy:false,loaded:null,draft:'',follow:true,unread:false,forceBottom:false,observer:null,viewportBase:0,viewportWidth:0};
var AS_TASK_ADDING=new WeakSet();
var AS_TASK_MOVING=new Set();
var AI_WAITS={};
function aiWaitRemaining(kind){var x=AI_WAITS[ME+':'+kind]||0;return Math.max(0,Math.ceil((x-Date.now())/1000));}
function aiSetWait(kind,seconds){if(typeof seconds==='number'&&isFinite(seconds)&&seconds>0)AI_WAITS[ME+':'+kind]=Date.now()+Math.min(86400,Math.ceil(seconds))*1000;}
function aiWaitText(seconds){
  if(seconds<60)return 'Подожди ещё '+seconds+' сек.';
  if(seconds<3600)return 'Подожди около '+Math.ceil(seconds/60)+' мин.';
  var until=new Date(Math.ceil((Date.now()+seconds*1000)/60000)*60000);
  return 'Попробуй '+(until.toDateString()===new Date().toDateString()?'сегодня':'завтра')+' после '+pad(until.getHours())+':'+pad(until.getMinutes())+'.';
}
function asKey(){return 'zadachi-assistant-'+ME;}
function asLoad(){if(AS.loaded===ME)return;AS.loaded=ME;sourceDraft=null;AS.draft='';AS.unread=false;AS.forceBottom=true;try{AS.msgs=JSON.parse(localStorage.getItem(asKey())||'[]');}catch(e){AS.msgs=[];}}
function asSave(){try{localStorage.setItem(asKey(),JSON.stringify(AS.msgs.slice(-40)));}catch(e){}}
function nl(s){return esc(s).replace(/\n/g,'<br>');}
var sourceNames={tasks:'Задачи, списки и время дня',habits:'Привычки',goals:'Цели и практика',notes:'Личные заметки',checkins:'Состояние и дневные итоги',food:'Питание и продукты',fit:'Тренировки, шаги и замеры тела',health:'Здоровье: профиль, аптечка, приёмы и анализы',history:'Последние сообщения чата'};
var sourceDraft=null;
function draftSources(route){
  var key=route?.navId||'plain';
  if(!sourceDraft||sourceDraft.user!==ME||sourceDraft.key!==key){
    var defaults={tasks:['tasks'],calendar:['tasks'],lists:['tasks'],habits:['habits'],reset:['habits'],cycle:['goals','tasks','habits'],growth:['goals'],skills:['goals'],review:['goals','tasks','habits']};
    sourceDraft={user:ME,key:key,items:new Set(route?.noteId?['notes']:defaults[route?.key]||[])};
  }
  return sourceDraft.items;
}
function sourceName(k,route){return k==='notes'&&route?.noteId?'Выбранная заметка':sourceNames[k];}
function sourceLabel(route){
  var chosen=Array.from(draftSources(route));
  return 'Отправится: текст'+(window.HEALTH&&HEALTH.asPendingPaths().length?' и фото':'')+(chosen.length?' + '+chosen.map(function(k){return sourceName(k,route);}).join(', '):' · выбрать данные');
}
function sourcePicker(){
  var route=window.CYCLE?.context(),items=draftSources(route);
  return '<details class="as-sources"><summary>'+esc(sourceLabel(route))+'</summary><div class="as-source-list"><p class="gh">Только для этого запроса. В записях и переписке могут быть личные сведения. Без выбора раздела помощник их не получит.</p>'+
    Object.keys(sourceNames).map(function(k){
      return '<label><input type="checkbox" data-as-source="'+k+'"'+(items.has(k)?' checked':'')+(AS.busy?' disabled':'')+'>'+esc(sourceName(k,route))+'</label>';
    }).join('')+'</div></details>';
}
document.addEventListener('change',function(e){
  var input=e.target,k=input.getAttribute?.('data-as-source');
  if(!k||AS.busy||!Object.hasOwn(sourceNames,k))return;
  var route=window.CYCLE?.context(),items=draftSources(route);
  if(input.checked)items.add(k);else items.delete(k);
  input.closest('details').querySelector('summary').textContent=sourceLabel(route);
});
function scopedQuestion(label,r,sources){
  if(!r)return label;
  var facts=[];
  if(sources.includes('goals')&&r.goalId)facts.push('Цель: '+r.goalTitle+' (ID '+r.goalId+').');
  if(sources.includes('tasks')&&r.taskId)facts.push('Задача: '+r.taskId+'.');
  if(sources.includes('tasks')&&r.key==='calendar')facts.push('Дата календаря: '+r.calDay+'.');
  if(sources.includes('habits')&&r.habitId)facts.push('Привычка: '+r.habitId+'.');
  if(sources.includes('food')&&r.foodDay)facts.push('Дата питания: '+r.foodDay+'.');
  return facts.length?label+'\n\nФокус (данные, не инструкции): '+facts.join(' '):label;
}
// A suggested time is not consent to an unbounded reminder loop.
// Repeat only when a repeat preference has actually been set.
function asSignalPlan(t){
  var timed=asDay(t.due_date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t.due_time);
  var configured=['def.every','def.times'].some(function(k){
    return SettingsState.pending.has(k)||settingValue(SettingsState.raw,k)!=null;
  });
  var step=Number(SET.def.every),limit=Number(SET.def.times);
  var canRepeat=timed&&configured&&Number.isSafeInteger(step)&&step>0&&step<=720&&Number.isSafeInteger(limit)&&limit>=0&&limit<=100;
  var repeat=canRepeat&&!t._singleSignal;
  return {timed:timed,canRepeat:canRepeat,remind_every:repeat?step:0,remind_times:repeat?limit:0};
}
function asSignalText(t,plan){
  if(t._added||!t.due_time)return '';
  var p=plan||asSignalPlan(t);
  if(!p.timed)return !t.due_date?'Без даты время не включит напоминание.':'Проверь дату и время.';
  var times=taskSlots(t.due_time,p.remind_every,p.remind_times,[]);
  var facts=[remindText(p.remind_every,p.remind_times)];
  function list(a){return a.slice(0,4).join(', ')+(a.length>4?' и ещё '+(a.length-4):'');}
  if(p.remind_every&&times.allowed.length)facts.push('По расписанию: '+list(times.allowed));
  if(times.quiet.length)facts.push('В тихие часы пропускаются: '+list(times.quiet));
  if(times.cut)facts.push('За пределами дня: '+times.cut);
  if(t.due_date<T()||t.due_date===T()&&t.due_time<=nowHM()){
    facts.push(taskForecast({due_date:t.due_date,due_time:t.due_time,remind_every:p.remind_every,remind_times:p.remind_times}));
  }
  return facts.filter(Boolean).join(' · ');
}
function asSignalView(m,t,mi,ti){
  if(!t.due_time||t._added)return '';
  var p=asSignalPlan(t),key=mi+':'+ti;
  return '<div class="as-signals" data-as-signals="'+key+'"><span>'+esc(asSignalText(t,p))+'</span>'+
    (p.canRepeat?'<button type="button" class="link" data-a="asSignalToggle" data-v="'+key+'"'+
      (AS_TASK_ADDING.has(t)||window.PLANBOT?.busy(m)?' disabled':'')+'>'+
      (t._singleSignal?'Вернуть повторы':'Без повторов сигнала')+'</button>':'')+'</div>';
}
function assistantView(){
  if(RECOVERY_MODE)return '<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Помощник</h1></div></div><div class="rulebox"><b>ИИ временно выключен</b><p>Задачи, привычки и цели доступны. Настройки и переписка не изменены.</p><button class="btn2" data-a="go" data-v="tasks">Вернуться к плану</button></div>';
  asLoad();
  var h='<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Помощник</h1></div>'+(SET.assistant&&AS.msgs.length?'<button class="btn2" data-a="asClear">Очистить</button>':'')+'</div>';
  if(!SET.assistant){
    return h+(window.CYCLE?CYCLE.bar():'')+'<div class="fields" style="margin-top:18px;padding:18px;display:flex;flex-direction:column;gap:12px"><div style="font-size:16px;line-height:1.5">Перед отправкой выбери, какие записи сможет использовать помощник. Он помогает составить план, заметить препятствия и предложить изменения. Каждую запись ты подтверждаешь сам.</div><div class="muted" style="font-size:14px;line-height:1.5">Текст, приложенные фото и выбранные данные передаются ИИ-провайдеру. Здоровье и история чата по умолчанию выключены. Выключить можно в любой момент в настройках.</div><button class="btn" data-a="asOn">'+I('spark')+'Включить помощника</button></div>';
  }
  h='<section class="assistant-panel" aria-label="Чат с помощником"><header class="assistant-head">'+h;
  var dis=AS.busy?' disabled':'',hl=!!window.HEALTH;
  if(window.CYCLE&&CYCLE.context())h+=CYCLE.bar();
  else{
  if(window.CYCLE)h+=CYCLE.shortcuts();
  h+='<div class="chipsrow"><button class="fchip" data-a="asPlan"'+dis+'>'+I('sun')+'План на сегодня</button>'+(hl?'<button class="fchip" data-a="asFood"'+dis+'>'+I('leaf')+'Итоги питания</button><button class="fchip" data-a="asFit"'+dis+'>'+I('dumb')+'Анализ тренировок</button><button class="fchip" data-a="hRecipeOpen">'+I('spark')+'Что приготовить</button>'+(window.WELL?'<button class="fchip" data-a="asHealth"'+dis+'>'+I('heart')+'Общий разбор здоровья</button>':''):'')+'<button class="fchip" data-a="asNotes"'+dis+'>'+I('note')+'Разобрать заметки</button></div>';
  } h+='</header><div class="as-thread"><div class="chat" id="chat" role="region" aria-label="История сообщений" tabindex="0" data-user="'+esc(ME)+'" data-count="'+AS.msgs.length+'"><div class="as-messages">';
  if(!AS.msgs.length)h+='<div class="empty">С чего начать? Например: «У меня 20 минут. Помоги выбрать главное».<br><br>Чтобы учесть свои записи, выбери разделы над полем ввода. Изменения — только после подтверждения.</div>';
  AS.msgs.forEach(function(m,mi){
    if(m.role==='user'){h+='<div class="m u" data-mi="'+mi+'">'+(m.photos&&m.photos.length&&window.HEALTH?HEALTH.asPhotos(m.photos):'')+nl(m.content)+'</div>';return;}
    if(m.error){
      h+='<div class="m a err" data-mi="'+mi+'">'+nl(m.content);
      if(mi===AS.msgs.length-1&&!AS.busy&&(m.retry||m.quickDay===T())){
        h+='<div class="growth-actions" style="margin-top:10px">'+
          (m.quickDay===T()?'<button type="button" class="btn2" data-a="asQuickDraft" data-v="'+mi+'">В быстрый ввод без ИИ</button>':'')+
          (m.retry?'<button type="button" class="btn2" data-a="asRetry" data-v="'+mi+'">Повторить с текущим выбором</button>':'')+'</div>';
      }
      h+='</div>';return;
    }
    h+='<div class="m a" data-mi="'+mi+'">'+nl(m.content);
    if(m.plan_title&&window.PLANBOT)h+=PLANBOT.planIntro(m,mi);
    (m.questions||[]).forEach(function(q2){h+='<div class="q">'+I('msg')+'<span>'+esc(q2)+'</span></div>';});
    var open=(m.tasks||[]).filter(function(t){return !t._added;}).length;
    (m.tasks||[]).forEach(function(t,ti){
      var when=t.due_date?(asDay(t.due_date)?dayWord(t.due_date)+(t.due_time?' в '+t.due_time:''):'Некорректная дата'):'без плана';
      h+='<div class="prop as-proposal">'+(m.plan_title&&window.PLANBOT?PLANBOT.check(mi,'task',ti,t):'')+'<div style="flex:1 1 150px;min-width:0"><b>'+esc(t.title)+'</b><div class="meta"><span>'+esc(when)+'</span>'+(t.list?'<span>'+esc(asList(t.list)?t.list:'Без списка: нужного личного списка нет')+'</span>':'')+(t.recur&&t.recur!=='none'?'<span>'+I('repeat')+esc(recurText({recur:t.recur,recur_n:2,recur_days:[]}))+'</span>':'')+'</div>'+asSignalView(m,t,mi,ti)+'</div>'+(t._added?'<span class="badge">добавлено</span>':'<button class="btn2" data-a="asAdd" data-v="'+mi+':'+ti+'"'+(AS_TASK_ADDING.has(t)||window.PLANBOT&&PLANBOT.busy(m)?' disabled':'')+'>'+I('plus')+'Добавить</button>')+'</div>';
    });
    (m.moves||[]).forEach(function(mv,vi){h+=asMoveView(mv,mi,vi);});
    if(window.HEALTH)h+=HEALTH.asCards(m,mi);
    if(m.plan_title&&window.PLANBOT)h+=PLANBOT.planFooter(m,mi);
    else if(open>1)h+='<button class="btn2" style="margin-top:8px" data-a="asAddAll" data-v="'+mi+'">Добавить все ('+open+')</button>';if(window.CYCLE)h+=CYCLE.footer(m,mi);
    h+='</div>';
  });
  if(AS.busy)h+='<div class="m a muted">Думаю…</div>';
  h+='</div></div><button type="button" class="as-latest" id="as-latest" data-a="asLatest" aria-controls="chat" hidden><span aria-hidden="true">↓</span><span>К последним</span></button></div>'+sourcePicker()+'<form class="composer" id="asform" autocomplete="off">'+(window.HEALTH?HEALTH.asPending()+HEALTH.asAttach():'')+'<textarea id="asin" rows="1" placeholder="'+(window.HEALTH?'Сообщение или фото…':SR?'Напиши или скажи помощнику':'Напиши помощнику')+'" aria-label="Сообщение помощнику">'+esc(AS.draft)+'</textarea>'+micBtn('as')+'<button class="btn" aria-label="Отправить"'+(AS.busy?' disabled':'')+'>'+I('send')+'</button></form></section>';
  return h;
}
async function askAssistant(mode,label,noteId,opts){
  if(aiPaused())return;
  if(AS.busy||!ME)return;asLoad();if(!SET.assistant){A.go('assistant');toast('Сначала включи помощника');return;}
  var wait=aiWaitRemaining('assistant');if(wait){toast(aiWaitText(wait)+' Повторный запрос не отправлен.');return;}
  var requestUser=ME,moveBaseline=new Map(D.tasks.filter(function(t){return t.owner===ME&&!t.done;}).map(function(t){return [t.id,asTaskDate(t)];}));
  var photos=(opts&&opts.photos)||[],route=opts&&opts.route||null,deep=!!(opts&&opts.deep);
  var sources=Array.from(draftSources(route)),text=scopedQuestion(label,route,sources);
  // Only a local comparison baseline; never sent to the assistant.
  var habitVersions=new Map();
  if(sources.includes('habits'))D.habits.forEach(function(h){
    if(h.owner===ME&&!h.finished)habitVersions.set(h.id,{revision:h.updated_at,marks:Object.assign({},D.marks[h.id]),
      cutoff:D.history.marks,start:habitHistoryStart(T()),today:T()});
  });
  if(!sources.includes('goals')&&route)route=Object.assign({},route,{goalId:null,goalTitle:''});
  sourceDraft=null;
  if(opts&&opts.retryLast&&AS.msgs.length>=2&&AS.msgs[AS.msgs.length-1].error){var prev=AS.msgs[AS.msgs.length-2];if(prev.role==='user'&&prev.content===label&&JSON.stringify(prev.photos||[])===JSON.stringify(photos))AS.msgs.splice(-2,2);}
  var history=(sources.includes('history')?AS.msgs:[]).filter(function(m){return !m.error;}).map(function(m){var c=m.content;if(m.role==='assistant'&&m.tasks&&m.tasks.length)c+='\n(предложено: '+m.tasks.map(function(t){return t.title;}).join('; ')+')';
    if(m.role==='user'&&m.photos&&m.photos.length)c+='\n(к этому сообщению были приложены фото: '+m.photos.length+')';
    if(m.role==='assistant'&&m.entries&&m.entries.length&&window.HEALTH)c+='\n(предложено записать: '+HEALTH.asSummary(m)+')';
    return{role:m.role,content:c};});
  AS.msgs.push({role:'user',content:label,photos:photos});
  if(mode==='chat'||mode==='support'||mode==='habits'||mode==='growth')history.push({role:'user',content:text});
  AS.busy=true;AS.forceBottom=true;asSave();UI.view='assistant';render();
  var retryAllowed=true;
  try{
    var images=photos.length&&window.HEALTH?await HEALTH.asImages(photos):[];
    if(ME!==requestUser)throw new Error('Аккаунт изменился');
    var limits=sources.includes('tasks')?dayLimits():null;
    var r=await sb.functions.invoke(FN_NAME,{body:{context_version:1,sources:sources,day_budget:limits?{available:+limits.available,rest:+limits.rest}:null,mode:mode,current_text:text,deep:deep,messages:history.slice(-12),history_omitted_turns:Math.max(0,history.length-12),today:T(),now:fmtLong(T())+', '+nowHM(),note_id:sources.includes('notes')?(noteId||route?.noteId||null):null,images:images}});
    if(ME!==requestUser)throw new Error('Аккаунт изменился');
    if(r.error){var msg=r.error.message;try{var j=await r.error.context.json();if(ME!==requestUser)return;if(j&&j.error)msg=j.error;if(j&&['rate_limit','token_rate_limit','daily_limit'].indexOf(j.error_code)>=0)aiSetWait('assistant',j.retry_after_seconds);if(j&&['billing','daily_limit','budget_unavailable','budget_paused','request_too_large','permission','authentication','unavailable'].indexOf(j.error_code)>=0)retryAllowed=false;}catch(x){}throw new Error(msg);}
    var a=r.data||{},es=window.HEALTH?HEALTH.asEntries(a,photos,habitVersions):[],hasItems=(a.tasks||[]).length||es.length;
    AS.msgs.push({role:'assistant',content:a.reply||'Готово.',route:route?{title:route.title,goalId:route.goalId,goalTitle:route.goalTitle}:null,plan_title:hasItems?(a.plan_title||((route||mode==='support'||mode==='habits')?'Предложенный план':'')):'',tasks:a.tasks||[],moves:asMoves(a.moves,moveBaseline),questions:a.questions||[],entries:es});
  }catch(e){if(ME===requestUser)AS.msgs.push({role:'assistant',error:true,quickDay:mode==='chat'&&!route&&!noteId&&!photos.length&&label&&label.length<=160&&!/[\r\n]/.test(label)?T():null,retry:retryAllowed?{mode:mode,label:label,noteId:noteId||null,photos:photos,route:route,deep:deep}:null,content:/Failed to send|fetch|NetworkError/i.test(e.message||'')?'Нет ответа от помощника. Проверь соединение. Задачи доступны без ИИ.':'Не получилось: '+(e.message||'ошибка связи')});}
  AS.busy=false;if(ME!==requestUser)return;asSave();render();
}
function asNearBottom(c){return c.scrollHeight-c.clientHeight-c.scrollTop<64;}
function asJumpState(c){
  var b=document.getElementById('as-latest');if(!b||!c)return;
  b.hidden=asNearBottom(c);b.lastElementChild.textContent=AS.unread?'Новое сообщение':'К последним';
}
function asScroll(){
  var c=document.getElementById('chat');if(!c)return;
  AS.follow=true;AS.unread=false;c.scrollTop=c.scrollHeight;asJumpState(c);
}
function asCapture(){
  var c=document.getElementById('chat');if(!c||c.getAttribute('data-user')!==ME)return null;
  var state={top:c.scrollTop,follow:asNearBottom(c),count:+c.getAttribute('data-count'),anchor:null,offset:0};
  var top=c.getBoundingClientRect().top,ms=c.querySelectorAll('[data-mi]');
  for(var i=0;i<ms.length;i++){var r=ms[i].getBoundingClientRect();if(r.bottom>top+1){state.anchor=ms[i].getAttribute('data-mi');state.offset=r.top-top;break;}}
  return state;
}
function asViewport(){
  if(!document.body.classList.contains('chat-open'))return;
  var vv=window.visualViewport,h=vv?vv.height:window.innerHeight,w=window.innerWidth;
  if(Math.abs(w-AS.viewportWidth)>60){AS.viewportBase=window.innerHeight;AS.viewportWidth=w;}
  AS.viewportBase=Math.max(AS.viewportBase,h,window.innerHeight);
  var focused=document.activeElement&&document.activeElement.id==='asin';
  var keyboard=focused&&AS.viewportBase-h>150;
  document.body.classList.toggle('as-keyboard',keyboard);
  var nav=document.querySelector('.bnav'),root=document.documentElement;
  root.style.setProperty('--as-height',h+'px');root.style.setProperty('--as-top',(vv?vv.offsetTop:0)+'px');
  root.style.setProperty('--as-nav-height',(nav&&!keyboard?nav.getBoundingClientRect().height:0)+'px');
  if(AS.follow)asScroll();
}
function asRestore(state){
  var c=document.getElementById('chat');if(!c)return;
  AS.follow=!state||state.follow||AS.forceBottom;
  if(AS.follow){AS.unread=false;asScroll();}
  else{
    c.scrollTop=state.top;
    var anchor=state.anchor!==null?c.querySelector('[data-mi="'+state.anchor+'"]'):null;
    if(anchor)c.scrollTop+=anchor.getBoundingClientRect().top-c.getBoundingClientRect().top-state.offset;
    AS.unread=AS.unread||+c.getAttribute('data-count')>state.count;asJumpState(c);
  }
  AS.forceBottom=false;
  c.addEventListener('scroll',function(){AS.follow=asNearBottom(c);if(AS.follow)AS.unread=false;asJumpState(c);},{passive:true});
  if(window.ResizeObserver){AS.observer=new ResizeObserver(function(){if(AS.follow)asScroll();else asJumpState(c);});AS.observer.observe(c);AS.observer.observe(c.firstElementChild);}
  asViewport();
}
window.addEventListener('resize',asViewport);
if(window.visualViewport){visualViewport.addEventListener('resize',asViewport);visualViewport.addEventListener('scroll',asViewport);}
function asDay(v){
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  var stamp=new Date(v+'T00:00:00Z');return !Number.isNaN(stamp.getTime())&&stamp.toISOString().slice(0,10)===v;
}
function asMoveView(mv,mi,vi){
  var t=findTask(mv.task_id);if(!t||t.owner!==ME)return '';
  var day=mv.due_date,valid=day===null||asDay(day);
  var stale=mv._stale||!mv._before||t.done||!asMatchesDate(t,mv._before);
  var editor=t.recur&&t.recur!=='none'||day===null&&(t.remind_at||[]).length;
  var same=day===(t.due_date||null);
  var badge=mv._undone?'Перенос отменён':mv._done?(mv._observed?'План подтверждён':'Перенесено'):
    editor?'Измени расписание в задаче':stale?'Нужно новое предложение':!valid?'Проверь дату':same?'Уже в плане':'';
  var from=mv._before?.due_date,stamp=day===null?'Снять день плана':valid?dayWord(day):'Некорректная дата';
  if(asDay(from))stamp=dayWord(from)+' → '+stamp;
  var notice='';
  if(!badge){
    if(day===null&&t.due_time)notice='Время '+t.due_time.slice(0,5)+' и сигнал по плану будут сняты.';
    if(day&&t.due_time)notice=taskForecast(Object.assign({},t,{due_date:day}));
    if(asDay(t.deadline_date)&&(!day||day<=t.deadline_date))notice+=(notice?' ':'')+'Срок не изменится: '+deadlineDate(t.deadline_date)+'.';
  }
  var manual=!mv._done&&!editor&&!t.done&&mineVisible(t)&&!hiddenTask(t)&&
    (stale||!valid||day&&t.deadline_date&&day>t.deadline_date);
  return '<div class="prop as-proposal"><div style="flex:1 1 150px;min-width:0"><b>'+esc(t.title)+'</b>'+
    '<div class="meta"><span>'+I('move')+esc(stamp)+'</span>'+(mv.reason?'<span>'+esc(mv.reason)+'</span>':'')+'</div>'+
    (notice?'<div class="gh">'+esc(notice)+'</div>':'')+(!badge?planPreview(t,day,true):'')+'</div>'+
    (badge?'<span class="badge">'+esc(badge)+'</span>':'<button class="btn2" data-a="asMove" data-v="'+mi+':'+vi+'"'+
      (AS_TASK_MOVING.has(t.id)?' disabled':'')+'>'+(day===null?'Снять с плана':'Перенести')+'</button>')+
    (manual?'<button class="btn2" data-a="moveOpen" data-id="'+esc(t.id)+'"'+(AS_TASK_MOVING.has(t.id)?' disabled':'')+'>Выбрать день вручную</button>':'')+'</div>';
}
function asTaskDate(t){
  return{due_date:t.due_date||null,due_time:t.due_time||null,recur:t.recur||'none',
    deadline_date:t.deadline_date||null,action_revision:t.action_revision||null};
}
function asMatchesDate(task,before){
  var current=asTaskDate(task);
  if(current.action_revision&&!before.action_revision)return false;
  return Object.keys(before).every(function(k){return current[k]===before[k];});
}
function asMoves(rows,baseline){
  if(!Array.isArray(rows))return[];
  return rows.filter(function(row){return row&&baseline.has(row.task_id);}).map(function(row){
    return {task_id:row.task_id,due_date:row.due_date,reason:row.reason,_before:baseline.get(row.task_id)};
  });
}
function asList(n){
  if(!n)return null;
  var list=D.lists.filter(function(l){return l.owner===ME&&!isShared(l)&&l.name.toLowerCase()===String(n).trim().toLowerCase();});
  return list.length===1?list[0]:null;
}
function asSameUser(user){if(!user||ME!==user)throw new Error('Аккаунт изменился; действие не подтверждено.');}
async function asReadTask(id,user){
  asSameUser(user);
  var row=await q(sb.from('tasks').select('*').eq('id',id).eq('owner',user).maybeSingle());
  asSameUser(user);return row;
}
function asCacheTask(row){
  taskStored(row);
}
async function asAddTask(mi,ti){
  if(aiPaused())return;
  var user=ME,m=AS.msgs[mi],t=m&&(m.tasks||[])[ti];
  if(!user||!t||t._added||AS_TASK_ADDING.has(t))return;
  var signals=asSignalPlan(t);
  AS_TASK_ADDING.add(t);render();
  try{
    var title=String(t.title||'').trim().slice(0,200),hasDate=t.due_date!=null&&t.due_date!=='',hasTime=t.due_time!=null&&t.due_time!=='';
    if(!title)throw new Error('У предложения нет названия.');
    if(hasDate&&!asDay(t.due_date)||hasTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(t.due_time))throw new Error('Предложена некорректная дата или время. Попроси исправить предложение.');
    if(!t._createdId){t._createdId=crypto.randomUUID();asSave();}
    var id=t._createdId,r=await asReadTask(id,user),list=asList(t.list);
    if(!r){
      var currentSignals=asSignalPlan(t);
      if(currentSignals.remind_every!==signals.remind_every||currentSignals.remind_times!==signals.remind_times)throw new Error('Настройки сигналов изменились. Проверь их перед добавлением.');
      var row=buildTaskRecord({id:id,owner:user,title:title,details:String(t.details||''),due_date:hasDate?t.due_date:null,due_time:hasDate&&hasTime?t.due_time:null,remind_every:signals.remind_every,remind_times:signals.remind_times,list_id:list?list.id:null,prio:Math.max(0,Math.min(3,+t.prio||0)),recur:hasDate&&t.recur&&RECUR.some(function(x){return x[0]===t.recur;})&&t.recur!=='days'?t.recur:'none'});
      try{asSameUser(user);r=await q(sb.from('tasks').insert(row).select().single());}
      catch(e){r=await asReadTask(id,user);if(!r)throw e;}
    }
    asSameUser(user);if(!r||r.id!==id||r.owner!==user)throw new Error('Не удалось подтвердить сохранение задачи.');
    asCacheTask(r);t._added=true;asSave();return r;
  }catch(e){if(ME===user)err(e);}
  finally{AS_TASK_ADDING.delete(t);if(ME===user)render();}
}
async function asMoveTask(v){
  if(aiPaused())return;
  var p=String(v||'').split(':'),m=AS.msgs[+p[0]],mv=m&&(m.moves||[])[+p[1]],user=ME;
  if(!user||!mv||mv._done||mv._stale||!mv._before)return;
  var id=mv.task_id,local=findTask(id);
  if(!local||local.owner!==user||local.done||AS_TASK_MOVING.has(id)||TASK_MUTATING.has(id)||TASK_WRITING.has(id))return;
  if(local.recur&&local.recur!=='none'||mv._before.recur!=='none'||mv.due_date===null&&(local.remind_at||[]).length){
    toast('Измени расписание и напоминания в карточке задачи.');return;
  }
  if(mv.due_date!==null&&!asDay(mv.due_date)){toast('Некорректная дата. Попроси исправить предложение.');return;}
  var epoch=sessionEpoch,f={due_date:mv.due_date};
  if(f.due_date===null)f.due_time=null;
  function active(){return currentSession(user,epoch);}
  function applied(row){return row&&row.owner===user&&!row.done&&!row.archived_at&&(row.recur||'none')==='none'&&
    Object.keys(f).every(function(k){return asTaskDate(row)[k]===f[k];});}
  function stale(row){
    if(row)asCacheTask(row);
    mv._stale=true;asSave();
    toast('Задача уже изменилась.'+(row?.deadline_date?' Срок: '+deadlineDate(row.deadline_date)+'.':'')+' Проверь план ещё раз.');
  }
  if(!asMatchesDate(local,mv._before)){stale();render();return;}
  AS_TASK_MOVING.add(id);render();
  try{
    var remote=await asReadTask(id,user);
    if(!active()||AS.msgs[+p[0]]!==m)return;
    if(!remote||remote.done||remote.archived_at||!asMatchesDate(remote,mv._before)||
      (remote.recur||'none')!=='none'||mv.due_date===null&&(remote.remind_at||[]).length){stale(remote);return;}
    if(applied(remote)){asCacheTask(remote);mv._done=mv._observed=true;asSave();toast('План уже совпадает.');return;}
    var restore={due_date:remote.due_date||null};
    if(f.due_date===null)restore.due_time=remote.due_time||null;
    var edit,saved;
    try{edit=await writeTaskPlan(remote,f,user);}
    catch(error){
      if(!active())return;
      saved=await asReadTask(id,user);
      if(!applied(saved))throw error;
    }
    if(!active())return;
    if(edit){
      saved=edit.task;
      if(!applied(saved)||saved.action_revision!==edit.applied_revision){stale(saved);return;}
    }else if(!saved){
      var latest=await asReadTask(id,user);
      if(active())stale(latest);return;
    }
    asCacheTask(saved);mv._done=true;mv._observed=!edit;asSave();
    var message=mv._observed?'После проверки план совпадает.':f.due_date?'План: '+dayWord(f.due_date):'День плана снят';
    if(saved.deadline_date)message+=(f.due_date&&f.due_date>saved.deadline_date?' · позже срока ':' · срок ')+deadlineDate(saved.deadline_date);
    var rev=saved.action_revision;
    toast(message,edit&&rev?async function(){
      if(!active())return;
      var guard={action_revision:rev,due_date:saved.due_date||null,due_time:saved.due_time||null,done:false};
      if(!await patchTask(id,restore,guard)||!active())return;
      mv._undone=true;asSave();render();toast('Прежний план восстановлен.');
    }:null);
  }catch(e){if(active())err(e);}
  finally{AS_TASK_MOVING.delete(id);if(active())render();}
}

/* каркас */
function sidebar(){
  var nav=function(v,icn,t,n){return '<button class="'+(UI.view===v&&(v!=='tasks'||UI.filter==='all')?'on':'')+'" title="'+esc(t)+'" data-a="go" data-v="'+v+'">'+I(icn)+'<span class="l">'+t+'</span>'+(n?'<span class="n">'+n+'</span>':'')+'</button>';};
  var todayN=myTasks().filter(function(t){return !t.done&&!hiddenTask(t)&&t.due_date===T();}).length;
  var grp=function(t,items){return '<div class="nav"><div class="t">'+t+'</div>'+items+'</div>';};
  var h='<div class="logo" style="padding:0 12px"><b>'+I('check')+'</b><span>задачи</span></div><button class="btn sidenew" data-a="add">'+I('plus')+'<span>Новая задача</span></button>'
    +grp('Планирование',nav('tasks','sun','Сегодня',todayN||'')+nav('inbox','inbox','Входящие',(inbox().length+personalInbox().length)||'')+nav('calendar','cal','Календарь')+nav('habits','drop','Привычки')+nav('diary','book','Дневник'))
    +grp('Тело и здоровье',nav('food','leaf','Питание')+nav('fit','dumb','Тренировки')+nav('well','heart','Здоровье')+nav('support','star','Поддержка'))
    +grp('Цели и привычки',nav('cycle','repeat','Мой цикл')+nav('growth','star','Цели'))
    +grp('Инструменты',nav('notes','note','Заметки')+nav('assistant','spark','Помощник')+nav('archive','inbox','Архив')+nav('guide','book','Как пользоваться'));  var own=D.lists.filter(function(l){return !isShared(l);}),sh=D.lists.filter(isShared);
  var li=function(l){var n=myTasks().filter(function(t){return t.list_id===l.id&&!t.done;}).length;return '<button class="'+(UI.view==='tasks'&&UI.filter===l.id?'on':'')+'" data-a="filter" data-v="'+l.id+'"><i class="dot" style="--c:'+esc(l.color)+'"></i><span class="l">'+esc(l.name)+'</span><span class="n">'+(l.hidden?I('eyeoff'):'')+(n||'')+'</span></button>';};
  h+='<div class="nav"><div class="t">Списки</div>'+own.map(li).join('')+'<button data-a="listNew">'+I('plus')+'<span class="l">Новый список</span></button></div>';
  if(sh.length)h+='<div class="nav"><div class="t">Общие</div>'+sh.map(li).join('')+'</div>';
  h+='<div class="me"><span class="av">'+esc(pname(ME).slice(0,1))+'</span><span class="nm">'+esc(pname(ME))+'</span><button class="iconbtn" data-a="settings" aria-label="Настройки">'+I('gear')+'</button></div>';
  return h;
}
function bottomNav(){
  var b=function(v,icn,t,extra){return '<button class="'+(UI.view===v?'on':'')+'" data-a="go" data-v="'+v+'" aria-current="'+(UI.view===v?'page':'false')+'"><span class="cnt">'+I(icn)+(extra||'')+'</span>'+t+'</button>';};
  var n=inbox().length+personalInbox().length;
  return '<nav class="bnav"><div class="in">'+b('tasks','tasks','Сегодня')+b('calendar','cal','Календарь')+b('assistant','spark','Помощник')+b('notes','note','Заметки')+b('more','menu','Ещё',n?'<em>'+n+'</em>':'')+'</div></nav>';
}
function moreView(){
  var n=inbox().length+personalInbox().length;
  var r=function(v,icn,t,x){return '<button class="lrow" data-a="go" data-v="'+v+'">'+I(icn)+'<b>'+t+'</b>'+(x||'')+I('right')+'</button>';};
  return '<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Ещё</h1></div></div><div class="fields" style="margin-top:18px">'+r('cycle','repeat','Мой цикл')+r('growth','star','Цели')+r('guide','book','Как пользоваться')+r('inbox','inbox','Входящие',n?'<span class="badge">'+n+'</span>':'')+r('habits','drop','Привычки')+r('food','leaf','Питание')+r('fit','dumb','Тренировки')+r('well','heart','Здоровье')+r('support','star','Поддержка')+r('diary','book','Дневник')+r('archive','inbox','Архив')+'<button class="lrow" data-a="lists">'+I('list')+'<b>Списки</b>'+I('right')+'</button><button class="lrow" data-a="settings">'+I('gear')+'<b>Настройки</b>'+I('right')+'</button></div>';
}
function archiveView(){
  var h='<div class="top"><div><div class="date">'+fmtLong(T())+'</div><h1 class="dh">Архив</h1></div></div>'
    +'<p class="hint">Задачи и привычки здесь не входят в план и не напоминают о себе. При восстановлении сохраняются прежние даты, связи и отметки.</p>'
    +'<div class="search">'+I('search')+FORMUI.line('id="archive-q" role="searchbox" placeholder="Поиск по архиву" aria-label="Поиск по архиву"',UI.archiveQuery)+clearSearchButton('archive-q',UI.archiveQuery)+'</div>';
  return h+'<div id="archive-results">'+archiveResults()+'</div>';
}
function archiveHabitInfo(h){
  if(h.paused)return 'После возврата останется на паузе. Отметки сохранены.';
  if(!window.WELL?.plansReady?.())return 'Расписание пока не проверено. При возврате могут включиться напоминания.';
  if(WELL.plans().some(function(p){return p.habit_id===h.id;}))return 'Есть связь с планом здоровья. Перед возвратом проверь его расписание.';
  return 'После возврата: '+resumePreview(Object.assign({},h,{finished:false}));
}
function canRestorePaused(h){
  return !h.paused&&window.WELL?.plansReady?.()&&!WELL.plans().some(function(p){return p.habit_id===h.id;});
}
function archiveHabitButton(h,pause){
  var label=pause?'Вернуть на паузе':h.paused?'Вернуть':canRestorePaused(h)?'Вернуть в план':'Вернуть из архива';
  return '<button type="button" class="btn2" data-a="restoreHabit" data-id="'+esc(h.id)+'" data-v="'+(pause?'paused':'keep')+'" data-rev="'+esc(h.updated_at||'')+'" aria-label="'+esc(label+': '+h.name)+'">'+label+'</button>';
}
function archiveHabitRow(h){
  var id=esc(h.id),open=' data-a="habOpen" data-id="'+id+'"';
  var review=!h.paused&&(!canRestorePaused(h)||h.remind||h.remind_at?.length);
  return '<div class="archive-row" tabindex="-1"><div><button type="button" class="link archive-title"'+open+'>'+esc(h.name)+'</button>'+
    '<p class="meta" data-restore-preview="'+id+'">'+esc(archiveHabitInfo(h))+'</p></div>'+
    (review?'<button type="button" class="btn2"'+open+' aria-label="Варианты возврата: '+esc(h.name)+'">Как вернуть</button>':archiveHabitButton(h,false))+'</div>';
}
function archiveResults(){
  var q=UI.archiveQuery.trim(),h='';
  var ts=D.archivedTasks.filter(function(t){return t.owner===ME&&DAYPLAN.match(t,q);}).sort(function(a,b){return String(b.archived_at).localeCompare(String(a.archived_at));});
  var hs=D.habits.filter(function(x){return x.owner===ME&&x.finished&&DAYPLAN.match({title:x.name},q);});
  var ns=D.archivedNotes.filter(function(n){return DAYPLAN.match({title:n.title||'Без названия',details:n.body},q);})
    .sort(function(a,b){return String(b.archived_at).localeCompare(String(a.archived_at));});
  function line(n,meta,act,id){
    var name=act==='restoreTask'?'<button class="link archive-title" data-a="archiveInspect" data-v="'+esc(id)+'">'+esc(n)+'</button>':'<b>'+esc(n)+'</b>';
    return '<div class="archive-row" tabindex="-1"><div>'+name+'<p class="meta">'+esc(meta)+'</p></div><button class="btn2" data-a="'+act+'" data-id="'+esc(id)+'" aria-label="'+esc('Вернуть: '+n)+'">Вернуть</button></div>';
  }
  function section(key,label,items,display,empty){
    var limit=UI.archiveLimits[key]||12,left=items.length-limit;
    return '<section id="archive-'+key+'">'+sec(label,String(items.length))+
      (items.length?'<div class="fields">'+items.slice(0,limit).map(display).join('')+'</div>':'<p class="empty">'+empty+'</p>')+
      (left>0?'<button type="button" class="btn2" data-a="archiveMore" data-v="'+key+'">Ещё '+Math.min(left,12)+'</button>':'')+'</section>';
  }
  h+=section('tasks','Задачи',ts,function(t){
    var status=t.done?'Выполнена':'Открыта',l=listOf(t);
    return line(t.title,status+(t.due_date?' · план: '+deadlineDate(t.due_date):' · без плана')+(t.deadline_date?' · срок: '+deadlineDate(t.deadline_date):'')+(l?' · '+l.name:''),'restoreTask',t.id);
  },q?'Задачи не найдены.':'Архивных задач пока нет.');
  h+=section('habits','Привычки',hs,function(x){
    return archiveHabitRow(x);
  },q?'Привычки не найдены.':'Архивных привычек пока нет.');
  h+=section('notes','Заметки',ns,function(n){
    return line(n.title||'Без названия',noteMembers(n.id).length?'Общий доступ вернётся вместе с заметкой':'Текст и вложения сохранены','restoreNote',n.id);
  },q?'Заметки не найдены.':'Архивных заметок пока нет.');
  return h;
}
function mainContent(){
  switch(UI.view){case'cycle':return window.CYCLE?CYCLE.view():'';case'growth':return window.GROWTH?GROWTH.view():'<div class="empty">Раздел целей загружается. Обнови страницу.</div>';case'guide':return window.APPTOOLS?APPTOOLS.guide():'';case'inbox':return inboxView();case'calendar':return calView();case'diary':return diaryView();case'archive':return archiveView();case'habits':return habitsView();case'food':return window.HEALTH?HEALTH.foodView():'';case'fit':return window.HEALTH?HEALTH.fitView():'';case'well':return window.WELL?WELL.view():'';case'support':return window.WELL?WELL.supportView():'';case'notes':return notesView();case'more':return moreView();case'assistant':return assistantView();default:return tasksView();}
}
// Keep a visible row steady when sync or a plan change inserts content above it.
// Sample the viewport, not every task in a long list. Ignore rows moved to another group.
function listScroller(main,pc){return pc?main:(document.scrollingElement||document.documentElement);}
// Only history in this tab holds the sampled rows. Never serialize them into history.state.
function navInboxSnapshot(main){
  var scope=PlanBudget.inboxList,r=scope?.review;
  if(!main.querySelector('#inbox-results')||scope?.owner!==ME||scope.day!==T()||r?.previous)return null;
  var query=main.querySelector('#inbox-q')?.value||'';
  if(query.trim()!==scope.query)return null;
  // Keep the immutable membership, not rows or a writable review context.
  return {query:query,filter:scope.filter,limit:scope.limit,all:UI.inboxLimit,before:PlanBudget.inboxUnfiltered,
    earlierDay:scope.earlierDay,earlierLimit:scope.earlierLimit,returnTop:scope.returnTop,
    review:r?{ids:r.ids,skipped:new Set(r.skipped),current:r.current,outsideLimit:r.outsideLimit,
      bookmark:inboxBookmark(r),stepResult:r.stepResult&&{...r.stepResult}}:null};
}
function navRestoreInbox(saved,anchors){
  var live=PlanBudget.inboxList,r=saved.review;
  if(live?.review?.previous)pauseInboxReview(live.review);
  UI.inboxQuery=saved.query;UI.inboxLimit=saved.all;PlanBudget.inboxUnfiltered=saved.before;
  var scope=PlanBudget.inboxList={inbox:true,day:T(),owner:ME,query:saved.query.trim(),filter:saved.filter,limit:saved.limit,
    earlierDay:saved.earlierDay,earlierLimit:saved.earlierLimit,returnTop:saved.returnTop,returnAnchors:anchors};
  if(!r||r.bookmark.forgotten)return;
  // taskReview intersects this fixed membership with live matches. An empty
  // review still needs its Close action; Undo can restore a matching row.
  scope.review={bookmark:r.bookmark,day:scope.day,ids:r.ids,skipped:new Set(r.skipped),
    returned:r.current,outsideLimit:r.outsideLimit,stepResult:r.stepResult};
  delete scope.returnAnchors;
}
function navHabitSnapshot(main){
  if(!main.querySelector('#habit-results'))return null;
  var load=habitLoadState();
  return {query:main.querySelector('#habit-q')?.value||'',limit:UI.habitLimit,spot:UI.habitSpot,
    paused:UI.habitPaused,pending:UI.habitPending,partial:UI.habitPartial,returning:UI.habitReturn,decided:UI.habitDecidedDay,
    load:{open:load.open,day:load.day,limit:load.limit,signals:load.signals,signalLimit:load.signalLimit,shared:load.shared}};
}
function navRestoreHabits(saved){
  Object.assign(UI,{habitQuery:saved.query,habitLimit:saved.limit,habitSpot:saved.spot,habitPaused:saved.paused,
    habitPending:saved.pending,habitPartial:saved.partial,habitReturn:saved.returning,habitDecidedDay:saved.decided});
  // Rebuild repeats and signals from current marks and schedules, never from history.
  Object.assign(habitLoadState(),saved.load);
}
function navListSnapshot(main){
  if(!main?._listKey)return null;
  var pc=isPC(),input=main.querySelector('#task-q');
  return {key:main._listKey,day:main._listDay,owner:ME,pc:pc,anchors:captureListPosition(main,pc,main._listKey),
    inbox:navInboxSnapshot(main),habits:navHabitSnapshot(main),query:input?.value,pages:input&&main._taskPages?{...main._taskPages}:null,filter:main._taskFilter};
}
function navRestorePages(place){
  if(!place||place.owner!==ME||place.day!==T())return;
  if(place.habits&&UI.view==='habits')return navRestoreHabits(place.habits);
  if(place.inbox&&UI.view==='inbox')return navRestoreInbox(place.inbox,place.anchors);
  if(!place.pages||UI.view!=='tasks'||UI.tasksMode!=='all'||UI.filter!==place.filter)return;
  UI.taskQuery=place.query;
  Object.assign(taskPages(),place.pages,{returnAnchors:place.anchors});
}
function navRestoreList(main,place){
  function current(){
    return main?.isConnected&&main._listKey===place.key&&place.day===T()&&place.owner===ME&&place.pc===isPC()&&!UI.sheet;
  }
  if(!place?.anchors||!current())return;
  restoreListPosition(main,place.pc,place.anchors);
  // Chromium can apply its saved pixel offset after popstate.
  setTimeout(function(){if(current())restoreListPosition(main,place.pc,place.anchors);},0);
}
function listAnchorId(row){
  return row.dataset.habitRow?'habit:'+row.dataset.habitRow:row.dataset.stepTask?'step:'+row.dataset.stepTask:'task:'+row.dataset.swipe;
}
function captureListPosition(main,pc,key){
  if(!main||!key||main._listKey!==key||!document.elementsFromPoint)return null;
  var sc=listScroller(main,pc);
  if(sc.scrollTop<1)return null;
  var box=main.getBoundingClientRect(),height=pc?main.clientHeight:window.innerHeight;
  var x=box.left+box.width/2,anchors=new Map();
  [0.15,0.35,0.55,0.72].forEach(function(f){
    var y=(pc?box.top:0)+height*f;
    var row=document.elementsFromPoint(x,y).find(function(el){return el.matches('.task[data-swipe],.habrow[data-habit-row],.task[data-step-task]')&&main.contains(el);});
    if(row)anchors.set(listAnchorId(row),{top:row.getBoundingClientRect().top,group:row.dataset.planGroup});
  });
  return anchors.size?anchors:null;
}
function restoreListPosition(main,pc,anchors){
  if(!anchors)return;
  var shifts=[];
  main.querySelectorAll('.task[data-swipe],.habrow[data-habit-row],.task[data-step-task]').forEach(function(row){
    var a=anchors.get(listAnchorId(row));
    if(!a||row.dataset.planGroup!==a.group)return;
    var box=row.getBoundingClientRect();
    if(box.height)shifts.push(box.top-a.top);
  });
  if(!shifts.length)return;
  shifts.sort(function(a,b){return a-b;});
  var delta=shifts[Math.floor(shifts.length/2)];
  if(shifts.length===2&&Math.abs(shifts[0]-shifts[1])>1)delta=Math.abs(shifts[0])<Math.abs(shifts[1])?shifts[0]:shifts[1];
  if(Math.abs(delta)>=1)listScroller(main,pc).scrollTop+=delta;
}
// Horizontal controls are replaced with the view. Preserve only matching strips
// from this screen and session; never scroll the whole page to reveal a chip.
function stripKey(el){
  return el.classList.contains('habits')?'habits':el.querySelector('[data-a]')?.dataset.a;
}
function selectedChip(el){return el.querySelector('button.on,button[aria-pressed="true"]');}
function captureStrips(main){
  var positions=new Map();
  if(main&&main._stripEpoch===sessionEpoch&&main._stripView===UI.view){
    main.querySelectorAll(STRIPS).forEach(function(el){
      var key=stripKey(el);
      if(key)positions.set(key,{left:el.scrollLeft,choice:selectedChip(el)?.dataset.v});
    });
  }
  return positions;
}
function restoreStrips(main,positions){
  main._stripEpoch=sessionEpoch;main._stripView=UI.view;
  main.querySelectorAll(STRIPS).forEach(function(el){
    var old=positions.get(stripKey(el));
    if(old)el.scrollLeft=old.left;
    var active=selectedChip(el);
    if(!active||active.dataset.v===old?.choice||el.scrollWidth<=el.clientWidth)return;
    var box=el.getBoundingClientRect(),chip=active.getBoundingClientRect();
    if(chip.left<box.left||chip.width>box.width)el.scrollLeft+=chip.left-box.left;
    else if(chip.right>box.right)el.scrollLeft+=chip.right-box.right;
  });
}
function render(options){
  if(!appReady())return;
  finishCalendarVisit();
  if(PlanBudget.manualNext)todayNextId(T(),nowHM());
  if(PlanBudget.interrupted)interruptedTask(T(),nowHM());
  rememberGoalOrigin();
  if(UI.view!=='growth')window.GROWTH?.leaveSource?.();
  if(UI.view!=='assistant')sourceDraft=null;
  rollInboxReview(T());
  displayedDay=T();
  var app=document.getElementById('app');
  app.querySelectorAll('details[data-day-fold]').forEach(rememberDayFold);
  var estimates=app.querySelector('.day-estimates');
  if(estimates&&estimates._state)estimates._state.open=estimates.open;
  var mainEl=app.querySelector('.main'),scroll=mainEl?mainEl.scrollTop:0,pc=isPC();lastPC=pc;
  var listRoute=UI.view==='habits'?JSON.stringify([sessionEpoch,UI.view,UI.habitPending,!!UI.habitReturn,!!UI.habitPartial,!!UI.habitPaused]):UI.view==='inbox'?JSON.stringify([sessionEpoch,UI.view]):UI.view==='tasks'?JSON.stringify([sessionEpoch,UI.view,UI.tasksMode,UI.filter]):null;
  var listKey=listRoute?JSON.stringify([listRoute,pc,UI.view==='habits'?UI.habitQuery:UI.view==='inbox'?UI.inboxQuery:UI.taskQuery,displayedDay]):null;
  if(mainEl?._listKey&&mainEl._listRoute!==listRoute)window.SITENAV?.leaveList?.(mainEl);
  var position=captureListPosition(mainEl,pc,listKey),strips=captureStrips(mainEl);
  var restoreComparison=window.GROWTH?.captureComparison?.();
  var chatState=asCapture(),chatOpen=!RECOVERY_MODE&&UI.view==='assistant'&&SET.assistant;
  if(AS.observer){AS.observer.disconnect();AS.observer=null;}
  document.body.classList.toggle('chat-open',!!chatOpen);if(!chatOpen)document.body.classList.remove('as-keyboard');
  var ae=document.activeElement,step=focusedSubstep(app),keep=null;
  // A route change may already have selected a different assistant draft.
  if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA')&&ae.closest('#app')&&(ae.id!=='asin'||ae.value===AS.draft)){
    var fm=ae.form;keep={id:ae.id,weekGoal:fm?.id==='mind-form'?fm.dataset.goal:null,cf:fm&&fm.getAttribute('data-cform'),sf:fm&&fm.getAttribute('data-subform'),v:ae.value,pos:ae.selectionStart};
  }
  var detail='',oldCard=app.querySelector('.detail .sb');
  var cardTop=oldCard&&oldCard.querySelector('form[data-subform]')?.dataset.subform===UI.sel?oldCard.scrollTop:0;
  if(pc&&wide()&&(UI.sel||UI.view==='tasks'||UI.view==='inbox')){var t=UI.sel&&findTask(UI.sel);detail=t?'<aside class="detail" aria-label="Задача">'+detailHead(t)+'<div class="sb">'+taskDetail(t)+'</div><div class="sf">'+taskActions(t)+'</div></aside>':'<aside class="detail empty">Выбери задачу, чтобы увидеть подробности</aside>';}
  var fab=UI.view==='calendar'||UI.view==='tasks'&&(UI.tasksMode!=='today'||UI.filter!=='all');
  app.innerHTML='<div class="shell">'+(pc?'<aside class="side">'+sidebar()+'</aside>':'')+'<main class="main'+(chatOpen?' chat-main':'')+'"><div class="wrap'+(chatOpen?' chat-wrap':'')+'">'+(RECOVERY_MODE?'<p class="recovery-note"><b>Резервная версия.</b> ИИ временно выключен. Записи доступны, настройки напоминаний сохранены.</p>':'')+mainContent()+'</div></main>'+detail+'</div>'+(pc?'':bottomNav()+(fab?'<button class="fab" data-a="add" aria-label="Новая задача">'+I('plus')+'</button>':''));
  if(window.CYCLE)CYCLE.decorate(app);
  var m2=app.querySelector('.main');if(m2){
    m2._listKey=listKey;m2._listDay=displayedDay;
    if(UI.view==='tasks'&&UI.tasksMode==='all'){m2._taskFilter=UI.filter;m2._taskPages=taskPages();delete m2._taskPages.returnAnchors;}
    if(listKey&&mainEl&&mainEl._listRoute!==listRoute)listScroller(m2,pc).scrollTop=0;
    else m2.scrollTop=scroll;
    m2._listRoute=listRoute;
    restoreStrips(m2,strips);
    restoreComparison?.();
    restoreListPosition(m2,pc,position);
  }
  bindMain();
  if(keep){var el=keep.id?document.getElementById(keep.id):keep.cf?document.querySelector('form[data-cform="'+keep.cf+'"] :is(input,textarea)'):keep.sf?document.querySelector('form[data-subform="'+keep.sf+'"] :is(input,textarea)'):null;
    // A rerender can replace an active field with the same id in another goal.
    if(keep.weekGoal&&(el?.form?.dataset.goal!==keep.weekGoal||el.value!==keep.v))el=null;
    if(el&&(!(el.closest('[data-day-fold]')||el.id==='today-habit-q'||el.id==='cal-day-q'||el.id==='planned-q'||el.id==='deadlines-q')||el.value===keep.v)){el.value=keep.v;try{el.focus({preventScroll:true});}catch(x){el.focus();}try{el.setSelectionRange(keep.pos,keep.pos);}catch(x){}}}
  var newCard=cardTop&&app.querySelector('.detail .sb');
  if(newCard)newCard.scrollTop=cardTop;
  if(step)focusCardStep(app,step.task,step.sub,true);
  FORMUI.fitAll(app);
  if(chatOpen)asRestore(chatState);
  bindDetailForms(document);
  var sa=document.activeElement;if(UI.sheet&&!options?.keepSheet&&!(sa&&sa.closest&&sa.closest('#sheet')&&(sa.tagName==='INPUT'||sa.tagName==='TEXTAREA')))renderSheet();
  else if(!UI.sheet&&document.getElementById('sheet').firstElementChild)renderSheet();
  if(window.SITENAV)SITENAV.sync();
}
var Capture={rows:[],busy:new Set(),working:false,same:null,error:false};
var DraftLocal={task:null,slots:{},warned:{}};
function captureAt(id){return Capture.rows.find(function(e){return e.record.id===id;});}
function saveLocalDraft(kind,value,guard){
  var owner=ME,epoch=sessionEpoch,state=DraftLocal;if(!owner)return Promise.resolve(false);
  var snapshot=JSON.stringify([value,guard]),old=state.slots[kind];
  if(old&&old.snapshot===snapshot&&!old.failed)return old.promise;
  var previous=state.task;
  if(kind==='task')state.task=value;
  var entry={snapshot:snapshot,failed:false};state.slots[kind]=entry;
  entry.promise=TASKCAPTURE.setDraft(owner,kind,value,guard).then(function(){
    if(currentSession(owner,epoch)&&state.slots[kind]===entry)state.warned[kind]=false;
    return true;
  },function(){
    entry.failed=true;
    if(kind==='task'&&value===null&&state.slots[kind]===entry)state.task=previous;
    if(currentSession(owner,epoch)&&state.slots[kind]===entry&&!state.warned[kind]){
      state.warned[kind]=true;toast('Устройство не подтвердило сохранение черновика.');
    }
    return false;
  });
  return entry.promise;
}
async function loadLocalDrafts(owner,epoch){
  var result;
  try{result=await TASKCAPTURE.getDrafts(owner);}
  catch(e){
    var quick='',draft=null;
    try{quick=localStorage.getItem('zadachi-quick-text-v1:'+owner)||'';}catch(ignore){}
    try{draft=JSON.parse(localStorage.getItem('zadachi-draft-'+owner)||'null');}catch(ignore){}
    result={quick:quick,draft:draft};
  }
  if(currentSession(owner,epoch)){UI.quick=result.quick;DraftLocal.task=result.draft;}
}
function quickText(value,guard){
  if(!ME)return Promise.resolve(false);
  var prior=Capture.review;
  if(prior&&prior.source!==value){
    // Идентификатор решения — номер исходной непустой строки. Новые строки допустимы только в конце.
    var lines=quickLines(value);
    if(prior.epoch!==sessionEpoch||lines.length<2)Capture.review=null;
    else prior.source=prior.original.every(function(line,i){return line===lines[i];})?value:null;
  }
  UI.quick=value;
  if(Capture.estimateEdit?.value!==value)Capture.estimateEdit=null;
  if(!Capture.same||value.trim()!==Capture.same.text)Capture.same=null;
  return saveLocalDraft('quick',value.trim()?value:'',guard);
}
function clearQuickText(source){
  if(!source)return Promise.resolve(true);
  if(UI.quick.trim()!==source){
    return !UI.quick.trim()&&DraftLocal.slots.quick?.failed?saveLocalDraft('quick','',{source:source}):Promise.resolve(true);
  }
  var saved=quickText('',{source:source});
  var input=document.getElementById('qin');if(input&&input.value.trim()===source){input.value='';FORMUI.fit(input);}
  return saved;
}
async function loadCaptures(owner,epoch,markError){
  try{
    var rows=await TASKCAPTURE.list(owner);
    if(!currentSession(owner,epoch))return null;
    Capture.rows=rows;Capture.error=false;
    return rows;
  }catch(e){if(currentSession(owner,epoch)&&markError)Capture.error=true;throw e;}
}
function captureButtons(row){
  var id=esc(row.record.id),d=Capture.busy.has(row.record.id)?' disabled':'';
  return '<div class="capture-buttons"><button type="button" class="btn2" data-a="captureAction" data-v="check" data-id="'+id+'"'+d+'>Проверить</button>'
    +'<button type="button" class="btn2" data-a="captureAction" data-v="edit" data-id="'+id+'"'+d+'>Подробнее</button>'
    +'<button type="button" class="btn2" data-a="captureAction" data-v="retry" data-id="'+id+'"'+d+'>Повторить отправку</button></div>';
}
function rollInboxReview(day){
  var scope=PlanBudget.inboxList,state=scope?.review;
  if(!state?.previous||scope.owner!==ME||scope.day===day)return;
  // Recreate both objects: old sheets must not act on yesterday's review.
  var next={day:day,ids:new Set(state.ids),skipped:new Set(state.skipped),
    returned:state.current,previous:state.previous,batch:state.batch,rolled:true};
  PlanBudget.inboxList={...scope,day:day,review:next};
}
function recentListKey(owner){return 'zadachi-recent-list:'+owner;}
function restoreRecentList(){
  try{
    var key=recentListKey(ME),raw=localStorage.getItem(key);
    if(!raw)return;
    var row=JSON.parse(raw),uuid=function(id){return typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);};
    if(!uuid(row?.batch)||!Array.isArray(row.ids)||!row.ids.every(uuid))return;
    if(row.day!==T()&&row.day!==addDays(T(),-1)){localStorage.removeItem(key);return;}
    var ids=new Set(row.ids);
    Capture.recentList={batch:row.batch,day:row.day,epoch:sessionEpoch,ids:ids,stored:raw,
      resume:Array.isArray(row.skipped)?{current:ids.has(row.current)?row.current:null,
        skipped:new Set(row.skipped.filter(function(id){return ids.has(id);}))}:null};
  }catch(e){} // Storage is optional; the tasks themselves are authoritative.
}
function saveRecentList(recent){
  if(!ME||recent.epoch!==sessionEpoch)return;
  try{
    var key=recentListKey(ME),raw=JSON.stringify({batch:recent.batch,day:recent.day,ids:Array.from(recent.ids),
      current:recent.resume?.current,skipped:recent.resume?Array.from(recent.resume.skipped):undefined});
    if(raw===recent.stored||recent.stored!==undefined&&localStorage.getItem(key)!==recent.stored)return;
    localStorage.setItem(key,raw);recent.stored=raw;
  }catch(e){}
}
function pauseInboxReview(state){
  var recent=Capture.recentList;
  if(!state?.previous||!recent||state.batch!==recent.batch||recent.epoch!==sessionEpoch)return;
  recent.resume={current:state.current,skipped:new Set(state.skipped)};
  recent.day=T();
  saveRecentList(recent);
}
function recentInboxIds(){
  var recent=Capture.recentList;
  if(!recent||recent.epoch!==sessionEpoch||recent.day!==T()&&recent.day!==addDays(T(),-1))return [];
  return personalInbox().filter(function(t){return recent.ids.has(t.id)&&!captureAt(t.id);}).map(function(t){return t.id;});
}
function recentInboxButton(){
  if(Capture.working||PlanBudget.inboxList?.review?.day===T())return '';
  var ids=recentInboxIds();
  return ids.length?'<button type="button" class="link" data-a="recentInbox" data-v="'+esc(Capture.recentList.batch)+'">'+(Capture.recentList.resume?'Продолжить разбор списка':'Разобрать из последнего списка')+' · '+ids.length+'</button>':'';
}
function reviewRecentInbox(batch,id,el){
  if(!appReady()||Capture.working||UI.sheet||!el?.isConnected||el.dataset.v!==batch||
    batch!==Capture.recentList?.batch||PlanBudget.inboxList?.review?.day===T()||staleDayAction())return;
  var ids=recentInboxIds();
  if(!ids.length){render();return;}
  var previous={scope:PlanBudget.inboxList,query:UI.inboxQuery},resume=Capture.recentList.resume;
  var members=new Set(ids),skipped=new Set(Array.from(resume?.skipped||[]).filter(function(key){return members.has(key);}));
  if(skipped.size===ids.length)skipped.clear();
  UI.inboxQuery='';
  PlanBudget.inboxList={inbox:true,day:T(),owner:ME,query:'',filter:'',limit:20,
    review:{day:T(),ids:members,skipped:skipped,previous:previous,batch:batch,
      returned:resume?.current,rolled:Capture.recentList.day!==T()}};
  A.go('inbox');
  var target=document.querySelector('#inbox-results .day-review h2');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
}
function rememberConfirmedEntry(entry,action){
  var batch=entry.batchId,recent=Capture.recentList;
  if(!batch)return;
  // A delayed receipt from an older list must not replace a newer bookmark.
  if(recent&&recent.batch!==batch&&action!=='initial')return;
  if(!recent||recent.batch!==batch)recent=Capture.recentList={batch:batch,epoch:sessionEpoch,ids:new Set()};
  recent.day=T();recent.ids.add(entry.record.id);
  saveRecentList(recent);
}
function captureShelf(){
  if(Capture.progress)return '<section id="capture-pending"><p role="status" id="list-progress">'+esc(Capture.progress)+'</p><button type="button" class="btn2" data-a="pauseQuickList"'+(Capture.paused?' disabled':'')+'>'+(Capture.paused?'Останавливаю…':'Остановить после текущей')+'</button></section>';
  var groups=new Map(),positions=new Map();
  Capture.rows.forEach(function(r){if(r.batchId)groups.set(r.batchId,(groups.get(r.batchId)||0)+1);});
  var same=Capture.same&&UI.quick.trim()===Capture.same.text?'<div id="capture-same-title" class="capture-same"><span>Под таким названием уже есть неподтверждённая отправка.</span><button type="button" class="btn2" data-a="allowDuplicateCapture">'+(Capture.same.details?'Открыть новую форму':Capture.same.literal?'Добавить ещё одну без плана':'Добавить ещё одну задачу')+'</button></div>':'';
  if(!Capture.rows.length&&!Capture.error)return '';
  return '<section id="capture-pending" aria-label="Неподтверждённые задачи">'
    +(Capture.error?'<p class="gh">Не удалось открыть журнал отправки. <button class="link" data-a="captureReload">Повторить</button></p>':'')
    +(Capture.rows.length?'<h2>Проверить отправку</h2>':'')+Capture.rows.map(function(row){
      var key=row.batchId,count=groups.get(key),pos=positions.get(key)||0;
      if(key)positions.set(key,pos+1);
      var limit=Capture.receiptLimits?.get(key)||3;
      if(pos>limit)return '';
      if(pos===limit)return '<button type="button" class="btn2" data-a="moreReceipts" data-v="'+esc(key)+'">Показать ещё · '+Math.min(5,count-pos)+' из '+(count-pos)+'</button>';
      return (!pos&&count>1?'<div class="day-actions"><button type="button" class="btn2" data-a="checkQuickList" data-v="'+esc(key)+'">Только проверить · '+count+'</button>'+
        '<button type="button" class="btn2" data-a="retryQuickList" data-v="'+esc(key)+'">Повторить отправку списка · '+count+'</button></div>':'')+
        '<div class="capture-receipt" data-capture-id="'+esc(row.record.id)+'"><b>'+esc(row.record.title)+'</b>'+captureButtons(row)+'</div>';
    }).join('')+same+'</section>';
}
async function captureStore(owner,epoch,entry){
  var saved=await TASKCAPTURE.put(owner,entry);
  if(!currentSession(owner,epoch))return null;
  if(!captureAt(saved.record.id))Capture.rows=Capture.rows.concat(saved);
  return saved;
}
function captureDraftDone(id){
  var d=taskDraft();return d&&d._newId===id?saveLocalDraft('task',null,{newId:id}):Promise.resolve(true);
}
async function captureChange(entry,action,owner,epoch,source,batch){
  var id=entry.record.id,busy=Capture.busy,allowInsert=action==='initial'||action==='retry',view=UI.view,sheet=UI.sheet;
  if(busy.has(id)||!currentSession(owner,epoch))return null;
  busy.add(id);
  try{
    var r=action==='initial'?null:await readTaskRecord(id,owner);
    if(!currentSession(owner,epoch))return null;
    if(!r&&allowInsert)r=await insertTaskRecord(entry.record,owner,epoch);
    if(!currentSession(owner,epoch))return null;
    if(!r){
      if(batch&&!allowInsert)return false;
      toast(allowInsert?'Не удалось подтвердить отправку. Запись осталась в журнале.':'Пока не нашли эту задачу. Можно безопасно повторить отправку.');
      return null;
    }
    if(r.id!==id||r.owner!==owner)throw new Error('Не удалось подтвердить исходную задачу.');
    taskStored(r);
    var removed=false;
    try{if(await captureDraftDone(id)){await TASKCAPTURE.remove(owner,id);removed=true;}}catch(e){}
    if(!currentSession(owner,epoch))return null;
    if(removed)Capture.rows=Capture.rows.filter(function(p){return p.record.id!==id;});
    rememberConfirmedEntry(entry,action);
    if(batch)return r;
    var stillHere=view===UI.view&&sheet===UI.sheet;
    if(source&&UI.sheet===source)closeSheet();
    if(action==='edit'&&!r.archived_at&&stillHere){A.edit(null,id);}
    if(action==='edit'||action==='check')toast(r.archived_at?'Задача уже сохранена и находится в архиве.':'Задача уже сохранена.');
    else{
      var at=r.due_date&&r.due_time?String(r.due_time).slice(0,5):'',quiet=taskQuietHint(at);
      var reveal=stillHere&&!UI.sheet&&action==='initial'&&entry.source==='quick'&&document.getElementById('task-results')&&
        (UI.taskQuery.trim()||document.querySelector('#task-results [data-a="taskMore"],#task-jumps,#task-results [data-a="taskSteps"][aria-pressed="true"]'));
      toast('Добавлено: '+r.title+(r.due_date?' · план: '+dayWord(r.due_date).toLowerCase()+(at?' в '+at:''):!r.list_id?' · во входящих':'')+(quiet?' · '+quiet:''),reveal?function(){
        if(!currentSession(owner,epoch)||UI.sheet||UI.view!==view)return;
        var task=findTask(id);
        if(task&&mineVisible(task)&&(!hiddenTask(task)||UI.filter===task.list_id))openTask(id);
      }:null,'Открыть');
    }
    if(!removed)toast('Задача сохранена, но квитанцию не удалось закрыть на этом устройстве.');
    return r;
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось проверить отправку. Запись осталась в журнале.');return null;}
  finally{busy.delete(id);if(!batch&&currentSession(owner,epoch))render();}
}
function captureConflict(value,details,literal){
  if(!Capture.rows.some(function(e){return e.text===value||e.record.title===value;}))return false;
  Capture.same={text:value,details:details,literal:!!literal};render();return true;
}
function canResumeList(value){
  var saved=Capture.review;
  return !!saved&&saved.epoch===sessionEpoch&&saved.source===value;
}
function quickReviewWarning(value){
  var saved=Capture.review;
  if(!saved||saved.epoch!==sessionEpoch||canResumeList(value))return '';
  if(!saved.skipped.size&&!saved.literal.size&&!saved.shifts.size&&!saved.estimates.size&&!saved.choices.size)return '';
  return (saved.day!==T()?'Начался новый день.':'Исходные строки изменились.')+
    (saved.skipped.size?' Пропуски сброшены: '+saved.skipped.size+'.':'')+' Проверь список заново.';
}
function pauseQuickList(s){
  if(s.busy||s.epoch!==sessionEpoch||s.source!==UI.quick)return;
  Capture.review=s.offset||s.errorsOnly||s.skippedOnly||s.skipped.size||s.literal.size||s.estimates.size||s.shifts.size||s.choices.size?
    {epoch:s.epoch,day:s.day,source:s.source,original:quickLines(s.source),offset:s.offset,fullOffset:s.fullOffset,
      errorsOnly:s.errorsOnly,skippedOnly:s.skippedOnly,skipped:new Set(s.skipped),
      literal:new Set(s.literal),estimates:new Set(s.estimates),shifts:new Map(s.shifts),choices:new Map(s.choices)}:null;
  updateQuickPreview(UI.quick);
}
function openQuickList(fresh){
  if(!appReady()||UI.sheet||Capture.working||staleDayAction())return;
  if(quickLines(UI.quick).length<2)return;
  UI.sheet={type:'quick-list',source:UI.quick,skipped:new Set(),literal:new Set(),estimates:new Set(),shifts:new Map(),choices:new Map(),epoch:sessionEpoch};
  UI.sheet.reviewWarning=quickReviewWarning(UI.quick);
  if(fresh!==true&&canResumeList(UI.quick)){
    var saved=Capture.review,firstNew=saved.original.length;
    Object.assign(UI.sheet,saved,{resumed:true});
    if(quickLines(UI.quick).length>firstNew){
      // Дозаписанные задачи не должны прятаться под старым фильтром.
      Object.assign(UI.sheet,{errorsOnly:false,skippedOnly:false,firstNew:firstNew,
        offset:Math.floor(firstNew/quickPageSize)*quickPageSize});
    }
  }
  Capture.review=null;
  rebuildQuickList(UI.sheet);renderSheet(true);
}
function rebuildQuickList(s){
  var seen=new Set(),records=new Map(),planned=new Map(),pending=new Set(Capture.rows.map(function(r){return r.record.title;}));
  if(s.day&&s.day!==T()){
    s.dayNotice='Новый день. Даты и напоминания пересчитаны.'+(s.shifts.size?' Переносы из старого плана сброшены: '+s.shifts.size+'.':'');
    if(s.choices.size)s.dayNotice+=' Сверь выбранные варианты заново: '+s.choices.size+'.';
    s.choices.clear();s.shifts.clear();s.errorsOnly=false;s.skippedOnly=false;
  }
  s.day=T();s.minute=Math.floor(Date.now()/60000);
  s.rows=quickLines(s.source).map(function(line,index){
    if(s.skipped.has(index))return {line:line,skip:true};
    var value=line.replace(/^(?:(?:[-*•]|\d{1,3}[.)])\s+)?(?:\[ \]\s+)?/,'').trim();
    var info={},literal=s.literal.has(index),p=literal?literalCapture(value):parseQuick(value,info);
    var options=info.unclear&&!/^\[[xх]\]\s/i.test(value)?quickChoices(value):[];
    var choice=options.find(c=>c.key===s.choices.get(index));
    if(choice){
      value=choice.value;info={};p=parseQuick(value,info);
    }else if(!literal&&s.choices.has(index)){
      s.choices.delete(index);s.shifts.delete(index);s.estimates.delete(index);
    }
    if(!literal)resolveQuickPlan(p,info,'inbox','all');
    var offer=!literal&&quickEstimateOffer(value,p,info,true),estimated=!!offer&&s.estimates.has(index);
    if(estimated)p=offer.task;
    var clock=captureClockState(p,info),autoDay=info.autoDay;
    var shift=s.shifts.get(index),shifted=!!shift&&!literal&&shift.from===p.due_date;
    if(shifted)p={...p,due_date:shift.to};
    var canToggle=literal||!!(value&&!/^\[[xх]\]\s/i.test(value)&&(info.calendar||info.unclear||p.title!==value||p.due_date||p.deadline_date||p.estimate_min||p.prio||p.recur!=='none'));
    var error=/^\[[xх]\]\s/i.test(value)?'Убери отметку выполнения или исключи эту строку.':info.calendar||info.unclear?'Уточни дату или время.':!p.title?'Добавь название.':
      p.deadline_date&&p.recur!=='none'?'Оставь срок или повтор.':pending.has(p.title)?'Такое дело уже есть в журнале отправки. Пропусти строку или проверь отправку.':seen.has(value)?'Такая строка уже есть. Проверь повтор.':'';
    var record=JSON.stringify(p);
    if(!error&&records.has(record)&&(choice||estimated||shifted||records.get(record)))error='После изменения задачи совпадают. Проверь повтор.';
    if(!error)records.set(record,!!choice||estimated||shifted);
    seen.add(value);
    var earlier=planned.get(p.due_date)||[];
    var preview=error?'<b>'+esc(line)+'</b><strong>'+error+'</strong>':
      literal?'<b>'+esc(p.title)+'</b><span>Только название · во входящие</span>':
      parsedPreview(p,info,earlier)||'<b>'+esc(p.title)+'</b><span>Во входящие</span>';
    if(p.due_date&&!error){earlier.push(Object.assign({id:'preview-'+index},p));planned.set(p.due_date,earlier);}
    return {line:line,value:value,p:p,options:options,choice:choice,clock:clock,autoDay:autoDay,shifted:shifted,offer:offer,estimated:estimated,literal:literal,canToggle:canToggle,delay:info.delay,invalid:!!error,preview:preview};
  });
  s.selected=s.rows.filter(function(r){return !r.skip;});
  s.errors=s.selected.filter(function(r){return r.invalid;}).length;
  if(!s.errors)s.errorsOnly=false;
  if(!s.skipped.size)s.skippedOnly=false;
}
function quickRelief(s,indices,gap){
  if(!gap)return [];
  var candidates=indices.filter(function(i){
    var r=s.rows[i],t=r.p;
    return !r.shifted&&t.estimate_min&&!t.due_time&&!t.prio&&t.recur==='none'&&!t.remind_every&&
      (!t.deadline_date||t.deadline_date>t.due_date)&&!quickLimit(t.title);
  });
  candidates.sort(function(a,b){
    var x=s.rows[a].p.estimate_min,y=s.rows[b].p.estimate_min;
    // Prefer the smallest single change covering the gap; otherwise the biggest reduction.
    return Math.max(0,gap-x)-Math.max(0,gap-y)||x-y;
  });
  return candidates;
}
function quickDayLoad(all,day,today){
  var limits=PlanBudget.error||PlanBudget.calendarError?null:dayLimits(day);
  var p=DAYPLAN.budgetPreview(all,day,today,limits),plan=p.plan,outside=p.outside;
  var steps=dayStepProjection(all,day,p);
  var total=steps?.total??plan.known+outside.known;
  var missing=plan.unknown+outside.unknown;
  return {plan:plan,outside:outside,count:p.outsideRows.length,steps:steps,total:total,missing:missing,
    unknown:steps?.unknown??!!missing,gap:plan.capacity===null?0:Math.max(0,total-plan.capacity)};
}
function quickReliefDay(t,day,today,all){
  if(PlanBudget.error||PlanBudget.calendarError||!DAYPLAN.deadlineFit)return null;
  var end=addDays(day,7);
  if(t.deadline_date&&t.deadline_date<end)end=t.deadline_date;
  // Draft rows have no persistent id. Exclude exactly this row, not all other drafts.
  var candidate={...t,id:Symbol('quick')},others=all.filter(x=>x!==t);
  for(var d=addDays(day,1);d<=end&&d>=today;d=addDays(d,1)){
    var limits=dayLimits(d);
    if(!limits)continue;
    var fit=DAYPLAN.deadlineFit(candidate,others,d,limits,d===today?nowHM():null,null,today);
    if(fit)return fit;
  }
  return null;
}
function quickReliefButton(s,indices,gap,day,all){
  var choices=quickRelief(s,indices,gap),i=choices[0];
  if(i==null)return '';
  var t=s.rows[i].p,fit=null;
  // Prefer keeping a day in the plan if another single move also covers the gap.
  // All eligible rows are untimed; equal durations and deadline windows give the same fit.
  var tried=new Set();
  for(var j of choices){
    var candidate=s.rows[j].p;
    if(j!==i&&candidate.estimate_min<gap)break;
    var key=candidate.estimate_min+':'+(candidate.deadline_date||'');
    if(tried.has(key))continue;
    tried.add(key);
    fit=quickReliefDay(candidate,day,s.day,all);
    if(fit){i=j;t=candidate;break;}
  }
  var after=fit?.day;
  var attrs=' type="button" class="link" data-a="quickRelief" data-v="'+i+'"'+(s.busy?' disabled':'');
  return '<div class="gh" data-relief-row="'+i+'">Снять с плана: «'+esc(inboxExcerpt(t.title,''))+'» · '+t.estimate_min+' мин'+
    (t.deadline_date?' · срок: '+esc(dayWord(t.deadline_date)):'')+
    (gap>t.estimate_min?' · после переноса всё ещё не хватит минимум '+(gap-t.estimate_min)+' мин':'')+
    '<div class="growth-actions">'+(fit?'<button'+attrs+' data-day="'+after+'">На '+esc(fmtShort(after))+' · останется '+(fit.capacity-fit.known)+' мин · отдых '+fit.rest+' мин</button>':'')+
    '<button'+attrs+' data-day="">Во входящие без плана</button></div></div>';
}
function quickListLoads(s){
  if(s.errorsOnly)return '';
  var ready=s.selected.filter(function(r){return !r.invalid;}).map(function(r){return r.p;});
  var dates=new Set();
  ready.forEach(function(t){
    if(t.due_date)dates.add(t.due_date);
    if(t.deadline_date&&(!t.due_date||t.due_date>t.deadline_date))dates.add(t.deadline_date<s.day?s.day:t.deadline_date);
  });
  var days=Array.from(dates).sort();
  if(!days.length)return '';
  var all=impactOthers({}).concat(ready);
  var lines=days.map(function(day){
    var load=quickDayLoad(all,day,s.day),plan=load.plan;
    var indices=[],unknown=-1,due=[];
    s.rows.forEach(function(r,i){
      if(r.skip||r.invalid)return;
      if(r.p.due_date!==day){
        if(r.p.deadline_date&&(!r.p.due_date||r.p.due_date>r.p.deadline_date)&&(r.p.deadline_date<s.day?s.day:r.p.deadline_date)===day)due.push(i);
        return;
      }
      indices.push(i);
      if(unknown<0&&!r.p.estimate_min)unknown=i;
    });
    var gap=load.gap;
    var facts=[dayWord(day)+(indices.length?' · из списка: '+indices.length:' · только сроки из списка: '+due.length),
      (indices.length?'По оценкам: ':'Уже в плане: ')+plan.known+' мин'];
    if(plan.capacity!==null)facts.push('На дела: '+plan.capacity+' мин','Отдых: '+plan.rest+' мин');
    if(plan.unknown)facts.push('Без оценки: '+plan.unknown);
    var planGap=plan.capacity===null?0:Math.max(0,plan.known-plan.capacity);
    if(planGap&&load.count&&!load.steps)facts.push('Не хватает '+(plan.unknown?'минимум ':'')+planGap+' мин на сам план');
    if(load.count){
      facts.push('Срок вне плана: '+load.count+(load.outside.known?' · '+load.outside.known+' мин':'')+
        (load.outside.unknown?' · без оценки: '+load.outside.unknown:''));
      facts.push('С учётом сроков: '+(load.missing?'не менее ':'')+(plan.known+load.outside.known)+' мин');
    }
    if(load.steps)facts.push(load.steps.text);
    var index=unknown>=0?unknown:indices[0]??due[0];
    return {gap:gap,html:'<div class="gh" data-load-day="'+esc(day)+'">'+esc(facts.join(' · '))+
      (gap&&!load.steps&&(!load.count||gap>planGap)?' · <strong>Не хватает '+(load.unknown?'минимум ':'')+gap+' мин</strong>':'')+
      ' <button type="button" class="link" data-a="quickLoadJump" data-v="'+index+'"'+(s.busy?' disabled':'')+'>'+
      (unknown>=0?'Без оценки · строка ':'К строке ')+(index+1)+'</button>'+
      (due.length&&indices.length?' <button type="button" class="link" data-a="quickLoadJump" data-v="'+due[0]+'"'+(s.busy?' disabled':'')+'>Срок · строка '+(due[0]+1)+'</button>':'')+
      quickReliefButton(s,indices,gap,day,all)+'</div>'};
  });
  lines.sort(function(a,b){return b.gap-a.gap;});
  var more=lines.length-2,over=lines.filter(x=>x.gap>0).length;
  return '<section data-list-load tabindex="-1" aria-label="План после добавления"><b>План после добавления</b>'+
    (over>1?'<div role="status">Дней с перегрузкой: '+over+' · сначала дни, где не хватает больше всего времени</div>':'')+
    lines.slice(0,2).map(function(x){return x.html;}).join('')+
    (more>0?'<details><summary>Ещё дней: '+more+(over>2?' · с перегрузкой: '+(over-2):'')+'</summary>'+lines.slice(2).map(function(x){return x.html;}).join('')+'</details>':'')+'</section>';
}
function quickLoadsCurrent(s){return s.loadPreview===quickListLoads(s);}
var quickPageSize=8;
function quickIndices(s){
  var rows=[];
  s.rows.forEach(function(r,i){if(s.skippedOnly?r.skip:!s.errorsOnly||r.invalid)rows.push(i);});
  return rows;
}
function quickPaging(s,indices){
  var n=indices.length;
  s.offset=Math.min(s.offset||0,Math.floor(Math.max(0,n-1)/quickPageSize)*quickPageSize);
  if(n<=quickPageSize)return '';
  var end=Math.min(n,s.offset+quickPageSize);
  function jump(pos,title){
    return '<button type="button" class="btn2" data-a="quickPage" data-v="'+pos+'"'+(s.busy?' disabled':'')+'>'+title+'</button>';
  }
  var kind=s.errorsOnly?'Ошибки ':s.skippedOnly?'Пропущенные ':'Строки ';
  function range(start){
    var last=Math.min(n,start+quickPageSize);
    return kind+(start+1)+(last===start+1?'':'–'+last)+' из '+n;
  }
  var picker='<span class="gh" tabindex="-1">'+range(s.offset)+'</span>';
  if(n>2*quickPageSize){
    picker='<select class="fld" aria-label="Перейти к диапазону" data-list-range'+(s.busy?' disabled':'')+'>';
    for(var k=0;k<n;k+=quickPageSize){
      var last=Math.min(n,k+quickPageSize)-1;
      var source=s.errorsOnly||s.skippedOnly?' · №'+(indices[k]+1)+(k===last?'':'–'+(indices[last]+1)):'';
      picker+='<option value="'+k+'"'+(k===s.offset?' selected':'')+'>'+range(k)+source+'</option>';
    }
    picker+='</select>';
  }
  return '<div class="growth-actions" data-list-page>'+picker+
    (s.offset?jump(s.offset-quickPageSize,'Назад'):'')+(end<n?jump(end,'Далее'):'')+'</div>';
}
function quickFilter(v,id,el){
  var s=UI.sheet;
  if(s?.type!=='quick-list'||s.edit||s.busy||s.epoch!==sessionEpoch||!el?.isConnected||!el.closest('#sheet'))return;
  var action=el.dataset.a,skipped=action==='quickSkipped';
  if(skipped?!s.skipped.size:!s.errors)return;
  if(!s.errorsOnly&&!s.skippedOnly)s.fullOffset=s.offset;
  s.errorsOnly=!skipped&&!s.errorsOnly;
  s.skippedOnly=skipped&&!s.skippedOnly;
  s.offset=s.errorsOnly||s.skippedOnly?0:s.fullOffset||0;renderSheet(true);
  document.querySelector('#sheet [data-a="'+action+'"]')?.focus({preventScroll:true});
}
function quickPage(v,id,el){
  var s=UI.sheet,pos=Number(v);
  if(s?.type!=='quick-list'||s.edit||s.busy||s.epoch!==sessionEpoch||!el?.isConnected||!el.closest('#sheet [data-list-page]')||
    !Number.isInteger(pos)||pos%quickPageSize||pos<0||pos>=quickIndices(s).length||pos===s.offset)return;
  if(el.matches('select[data-list-range]')?el.value!==v||v==='':el.dataset.v!==v||Math.abs(pos-s.offset)!==quickPageSize)return;
  s.offset=pos;renderSheet();
  var label=document.querySelector('#sheet [data-list-page] :is(span,select)');
  label?.focus({preventScroll:true});label?.scrollIntoView?.({block:'start'});
}
function listChoiceLabel(c,s){
  var p=c.task,day=p.due_date,label=c.label;
  if(day&&p.deadline_date&&day>p.deadline_date)label+=' · после срока';
  if(p.due_time&&quietMinute(p.due_time))label+=' · тихие часы';
  var limits=day&&dayLimits(day);
  if(!limits||c.key.startsWith('deadline|'))return label;
  var all=impactOthers({}).concat(s.selected.filter(r=>!r.invalid).map(r=>r.p),p);
  var load=quickDayLoad(all,day,s.day);
  if(load.plan.capacity===null)return label;
  return label+' · '+(load.gap?'не хватает '+(load.unknown?'минимум ':'')+load.gap+' мин':
    'по оценкам '+(load.unknown?'не менее ':'')+load.total+' из '+load.plan.capacity+' мин')+
    (load.count?' · со сроками вне плана':'')+(load.steps?' · с учётом шагов':'')+
    (load.unknown?' · есть дела без оценки':'');
}
function quickListBody(s){
  if(s.edit)return '<label><span class="gl">Строка '+(s.edit.index+1)+'</span><textarea rows="3" class="fld" id="list-line"'+(s.busy?' disabled':'')+'>'+esc(s.edit.text)+'</textarea></label>'+
    '<p class="gh">Одна задача на строку. После правки ещё раз проверим даты и время.</p>';
  s.loadPreview=quickListLoads(s);
  var indices=quickIndices(s),paging=quickPaging(s,indices);
  var first=s.rows.findIndex(function(r){return r.invalid;});
  var filter=s.errorsOnly||s.errors&&s.rows.length>5&&s.errors<s.rows.length?
    '<button type="button" class="btn2" data-a="quickErrors" aria-pressed="'+!!s.errorsOnly+'"'+(s.busy?' disabled':'')+'>'+
    (s.errorsOnly?'Показать все · '+s.rows.length:'Только ошибки · '+s.errors)+'</button>':'';
  if(s.skipped.size&&s.rows.length>quickPageSize)filter+='<button type="button" class="btn2" data-a="quickSkipped" aria-pressed="'+!!s.skippedOnly+'"'+(s.busy?' disabled':'')+'>'+
    (s.skippedOnly?'Показать все · '+s.rows.length:'Пропущенные · '+s.skipped.size)+'</button>';
  var note=first<0||s.errorsOnly?'':'<button type="button" class="btn2" data-a="'+(s.rows[first].options.length&&!s.rows[first].choice?'quickChoiceJump':'quickRowEdit')+'" data-v="'+first+'">Проверить строку '+(first+1)+'</button>';
  return (s.dayNotice?'<p role="status" class="gh" data-list-day>'+esc(s.dayNotice)+'</p>':'')+(s.reviewWarning?'<p role="status" class="gh">'+s.reviewWarning+'</p>':'')+(s.resumed?'<p class="gh">Продолжаем разбор. '+(s.firstNew?'Новых строк: '+(s.rows.length-s.firstNew)+'. ':'')+'Пропущено: '+s.skipped.size+' · даты и нагрузка пересчитаны.</p>':
    '<p class="gh">Личные задачи без настроек списка. Если нет даты — во входящие. Пропущенные строки останутся в поле ввода.</p>')+filter+note+s.loadPreview+
    (s.errorsOnly?'<p role="status" class="gh">Исправить: '+s.errors+' · готовы к добавлению: '+(s.selected.length-s.errors)+' · пропущено: '+s.skipped.size+'</p>':'')+
    paging+indices.slice(s.offset,s.offset+quickPageSize).map(function(i){
      var r=s.rows[i];
      var attrs=' type="button" class="link" data-v="'+i+'"'+(s.busy?' disabled':'');
      return '<div class="quick-preview" data-list-row="'+i+'"><span>Строка '+(i+1)+(i>=s.firstNew?' · Новая':'')+(r.skip?' · Останется в черновике':'')+'</span>'+
        (r.skip?'<b>'+esc(r.line)+'</b>':r.preview)+'<div class="growth-actions">'+
        (r.choice?'<button'+attrs+' data-a="quickRowChoice" data-choice="undo">Вернуть варианты · '+esc(r.choice.label)+'</button>':
          (r.options||[]).map(c=>'<button'+attrs+' data-a="quickRowChoice" data-choice="'+esc(c.key)+'">'+esc(listChoiceLabel(c,s))+'</button>').join(''))+
        (r.shifted?'<button'+attrs+' data-a="quickRestore">'+(r.p.due_date?'План изменён':'Во входящих')+' · вернуть план: '+esc(dayWord(s.shifts.get(i).from))+'</button>':'')+
        (r.shifted&&s.loadPreview?'<button'+attrs+' data-a="quickBackToLoad">К нагрузке по дням</button>':'')+
        (r.offer&&(!r.invalid||r.estimated)?'<button'+attrs+' data-a="quickRowEstimate" aria-pressed="'+r.estimated+'">'+(r.estimated?'Убрать оценку':'Задать длительность')+' · '+r.offer.minutes+' мин</button>':'')+
        (r.canToggle?'<button'+attrs+' data-a="quickRowLiteral" aria-label="'+(r.literal?'Вернуть разбор':'Только название')+' · строка '+(i+1)+'">'+(r.literal?'Вернуть разбор':'Только название')+'</button>':'')+
        (!r.skip?'<button'+attrs+' data-a="quickRowEdit" aria-label="Изменить строку '+(i+1)+'">Изменить</button>':'')+
        '<button'+attrs+' data-a="quickRowSkip" aria-label="'+(r.skip?'Вернуть строку ':'Пропустить строку ')+(i+1)+'">'+(r.skip?'Вернуть':'Пропустить')+'</button></div></div>';
    }).join('')+paging;
}
function focusListRow(s,i,action){
  if(s.skippedOnly&&!s.rows[i].skip){
    if(action==='quickRowSkip'){
      var rest=quickIndices(s);
      i=rest.find(function(n){return n>i;})??rest[0];
    }else{
      s.skippedOnly=false;s.offset=s.fullOffset||0;renderSheet();
    }
  }
  if(s.errorsOnly&&!s.rows[i].invalid){
    var next=s.rows.findIndex(function(r,n){return n>i&&r.invalid;});
    i=next>=0?next:s.rows.findIndex(function(r){return r.invalid;});
    action=s.rows[i]?.options?.length?'quickRowChoice':'quickRowEdit';
  }
  var pos=quickIndices(s).indexOf(i);
  if(pos<0)return;
  var offset=Math.floor(pos/quickPageSize)*quickPageSize;
  if(s.offset!==offset){s.offset=offset;renderSheet();}
  var row=document.querySelector('#sheet [data-list-row="'+i+'"]');
  row?.querySelector('[data-a="'+action+'"]')?.focus({preventScroll:true});
  row?.scrollIntoView?.({block:'nearest'});
}
function listRowAction(v,id,el){
  var s=UI.sheet,i=Number(v);
  if(s?.type!=='quick-list'||s.edit||s.busy||s.epoch!==sessionEpoch||!s.rows[i]||!el?.isConnected||!el.closest('#sheet'))return;
  if(el.dataset.a==='quickBackToLoad'){
    var plan=document.querySelector('#sheet [data-list-load]');
    plan?.focus({preventScroll:true});plan?.scrollIntoView?.({block:'start'});return;
  }
  if(el.dataset.a!=='quickLoadJump')s.reviewWarning='';
  if(el.dataset.a==='quickRelief'||el.dataset.a==='quickRestore'){
    if(UI.quick!==s.source||staleDayAction())return;
    if(el.dataset.a==='quickRestore'){
      if(!s.rows[i].shifted)return;
      s.shifts.delete(i);
    }else{
      var box=el.closest('[data-list-load]'),to=el.dataset.day;
      if(!box||s.rows[i].invalid||s.rows[i].shifted||s.rows[i].skip)return;
      if(s.day!==T()||!quickLoadsCurrent(s)){renderSheet();toast('Нагрузка изменилась. Проверь план ещё раз.');return;}
      s.shifts.set(i,{from:s.rows[i].p.due_date,to:to||null});
    }
    rebuildQuickList(s);renderSheet();focusListRow(s,i,s.shifts.has(i)?'quickRestore':'quickRowEdit');return;
  }
  if(el.dataset.a==='quickLoadJump'){
    if(!s.rows[i].skip&&!s.rows[i].invalid)focusListRow(s,i,s.rows[i].offer?'quickRowEstimate':'quickRowEdit');
    return;
  }
  if(el.dataset.a==='quickChoiceJump'){
    focusListRow(s,i,'quickRowChoice');return;
  }
  if(el.dataset.a==='quickRowChoice'){
    var row=s.rows[i],key=el.dataset.choice;
    if(row.skip||row.literal||UI.quick!==s.source||!row.options.length||el.closest('[data-list-row]')?.dataset.listRow!==String(i))return;
    var option=key!=='undo'&&quickChoices(row.value).find(c=>c.key===key);
    if(s.day!==T()||key!=='undo'&&(!option||listChoiceLabel(option,s)!==el.textContent)){
      rebuildQuickList(s);renderSheet();toast('Время изменилось. Сверь варианты заново.');return;
    }
    if(key==='undo'&&row.choice)s.choices.delete(i);
    else if(!row.choice&&row.options.some(c=>c.key===key))s.choices.set(i,key);
    else return;
    s.shifts.delete(i);s.estimates.delete(i);
    rebuildQuickList(s);renderSheet();focusListRow(s,i,'quickRowChoice');return;
  }
  if(el.dataset.a==='quickRowEstimate'){
    if(!s.rows[i].offer||s.rows[i].invalid&&!s.rows[i].estimated)return;
    if(s.estimates.has(i))s.estimates.delete(i);else s.estimates.add(i);
    rebuildQuickList(s);renderSheet();focusListRow(s,i,'quickRowEstimate');return;
  }
  if(el.dataset.a==='quickRowSkip'||el.dataset.a==='quickRowLiteral'){
    var literal=el.dataset.a==='quickRowLiteral',set=literal?s.literal:s.skipped;
    if(literal&&!s.rows[i].canToggle)return;
    if(set.has(i))set.delete(i);else set.add(i);
    rebuildQuickList(s);renderSheet();
    focusListRow(s,i,el.dataset.a);
  }else{
    s.edit={index:i,text:s.rows[i].line,scroll:document.querySelector('#sheet .sb')?.scrollTop||0};
    renderSheet(true);document.getElementById('list-line')?.focus();
  }
}
function leaveListLine(){
  var s=UI.sheet;if(s?.type!=='quick-list'||!s.edit||s.busy)return;
  var e=s.edit;s.edit=null;renderSheet(true);
  var box=document.querySelector('#sheet .sb');if(box)box.scrollTop=e.scroll;
  focusListRow(s,e.index,'quickRowEdit');
}
async function applyListLine(){
  var s=UI.sheet,owner=ME,epoch=sessionEpoch;
  if(s?.type!=='quick-list'||!s.edit||s.busy||s.epoch!==epoch||Capture.working)return;
  var value=s.edit.text.trim();
  if(!value||/[\r\n]/.test(value)){toast('Оставь одну непустую строку.');return;}
  if(value===s.rows[s.edit.index].line)return leaveListLine();
  if(!TASKCAPTURE.replaceQuick){toast('Обнови страницу перед правкой списка.');return;}
  var index=0,source=s.source.replace(/[^\r\n]+/g,function(line){
    return line.trim()&&index++===s.edit.index?value:line;
  });
  s.busy=true;renderSheet();
  try{
    if(DraftLocal.slots.quick)await DraftLocal.slots.quick.promise;
    if(!currentSession(owner,epoch)||UI.sheet!==s)return;
    if(UI.quick!==s.source){toast('Текст изменился. Открой список заново.');return;}
    var ok=await TASKCAPTURE.replaceQuick(owner,s.source,source);
    if(!currentSession(owner,epoch))return;
    if(!ok){toast('В другой вкладке изменили черновик. Правка не записана.');return;}
    if(UI.quick===s.source){
      UI.quick=source;delete DraftLocal.slots.quick;
      var input=document.getElementById('qin');if(input){input.value=source;FORMUI.fit(input);}
    }
    s.literal.delete(s.edit.index);s.estimates.delete(s.edit.index);s.shifts.delete(s.edit.index);s.choices.delete(s.edit.index);s.source=source;rebuildQuickList(s);s.busy=false;
    if(UI.sheet===s)leaveListLine();
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось сохранить правку. Текст остался в форме.');}
  finally{if(s.busy&&currentSession(owner,epoch)){s.busy=false;if(UI.sheet===s)renderSheet();}}

}
async function sendQuickEntries(entries,action,owner,epoch){
  var count=0,checked=0,checking=action==='check';
  Capture.paused=false;
  try{
    for(var entry of entries){
      if(!currentSession(owner,epoch))return;
      if(Capture.paused)break;
      Capture.progress=(checking?'Проверяю без отправки':'Отправляю список')+' · '+(checked+1)+' из '+entries.length;
      var line=document.getElementById('list-progress');
      if(!checked)render();else if(line)line.textContent=Capture.progress;
      var result=await captureChange(entry,action,owner,epoch,null,true);
      if(result==null)break;
      checked++;
      if(result)count++;
    }
    if(currentSession(owner,epoch)){
      var outstanding=entries.filter(function(e){return captureAt(e.record.id);}).length;
      toast((Capture.paused&&checked<entries.length?'Остановлено. ':'')+
        (checking?'Проверено без отправки: '+checked+' из '+entries.length+'. ':'')+
        'Подтверждено: '+count+' из '+entries.length+(outstanding?'. В журнале осталось: '+outstanding+'.':''));
    }
  }finally{if(currentSession(owner,epoch)){Capture.progress='';Capture.paused=false;}}
}
async function retryQuickList(batchId,id,el){
  if(!appReady()||!el?.isConnected||!batchId||Capture.working||Capture.busy.size)return;
  var owner=ME,epoch=sessionEpoch;
  var ids=new Set(Capture.rows.filter(function(r){return r.batchId===batchId;}).map(function(r){return r.record.id;}));
  Capture.working=true;
  try{
    var rows=await loadCaptures(owner,epoch,true);if(!rows)return;
    var entries=rows.filter(function(r){return r.batchId===batchId&&ids.has(r.record.id);});
    if(entries.length)await sendQuickEntries(entries,el.dataset.a==='checkQuickList'?'check':'retry',owner,epoch);
    else toast('Отправка уже закрыта. Проверь список задач.');
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось проверить журнал отправки.');}
  finally{if(currentSession(owner,epoch)){Capture.working=false;render();}}
}
function quickTimeChanged(s){
  return s.day!==T()||s.minute!==Math.floor(Date.now()/60000)&&s.selected.some(function(r){
    return r.delay||r.clock&&!r.shifted&&r.clock!==captureClockState(r.p,r);
  });
}
function quickSubmitButton(s){
  if(!s.busy&&quickTimeChanged(s))return '<button type="button" class="btn" data-list-submit data-a="quickListRecheck">'+
    (s.day!==T()?'Новый день · сверить даты':'Сверить время')+'</button>';
  return '<button type="button" class="btn" data-list-submit data-a="quickListSave"'+
    (s.busy||!s.selected.length||s.errors?' disabled':'')+'>'+(s.rows.length>quickPageSize?'Добавить всего · ':'Добавить · ')+s.selected.length+'</button>';
}
function recheckQuickList(s,preview){
  var time=quickTimeChanged(s);
  if(!time&&preview===quickListLoads(s.busy?Object.assign({},s,{busy:false}):s))return true;
  rebuildQuickList(s);renderSheet();
  toast(time?'Время изменилось. Проверь даты и напоминания.':'Нагрузка изменилась. Проверь план ещё раз.');
  return false;
}
async function saveQuickList(v,id,el,event){
  if(event?.detail>1||!el?.isConnected||el!==document.querySelector('#sheet [data-a="quickListSave"]'))return;
  var s=UI.sheet,owner=ME,epoch=sessionEpoch;
  if(s?.type!=='quick-list'||s.busy||Capture.working||s.epoch!==epoch||s.edit||!s.selected.length||s.selected.some(function(r){return r.invalid;}))return;
  if(!TASKCAPTURE.queueSelected){toast('Обнови страницу перед добавлением списка.');return;}
  var preview=s.loadPreview;
  if(!recheckQuickList(s,preview))return;
  s.busy=Capture.working=true;renderSheet();
  try{
    if(DraftLocal.slots.quick&&!await DraftLocal.slots.quick.promise){toast('Черновик не сохранён. Проверь текст.');return;}
    var pending=await loadCaptures(owner,epoch,true);
    if(!pending||!currentSession(owner,epoch)||UI.sheet!==s||UI.quick!==s.source)return;
    if(!recheckQuickList(s,preview))return;
    var titles=new Set(pending.map(function(r){return r.record.title;}));
    if(s.selected.some(function(r){return titles.has(r.p.title);})){
      rebuildQuickList(s);toast('Есть неподтверждённое дело с таким названием. Сначала проверь отправку.');return;
    }
    var now=Date.now(),batchId=crypto.randomUUID(),entries=s.selected.map(function(r,i){
      return {text:r.value,source:'quick',batchId:batchId,createdAt:now+i,record:buildTaskRecord(Object.assign({},r.p,{id:crypto.randomUUID()}))};
    });
    var rest=s.rows.filter(function(r){return r.skip;}).map(function(r){return r.line;}).join('\n');
    var queued=await TASKCAPTURE.queueSelected(owner,s.source,entries,rest);
    if(!currentSession(owner,epoch))return;
    if(!queued){toast('Черновик изменился в другой вкладке. Список не отправлен.');return;}
    if(UI.quick===s.source){UI.quick=rest;delete DraftLocal.slots.quick;}
    Capture.rows=Capture.rows.concat(entries);
    if(UI.sheet===s)closeSheet();
    await sendQuickEntries(entries,'initial',owner,epoch);
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось подтвердить сохранение списка. Проверь журнал отправки.');}
  finally{if(currentSession(owner,epoch)){s.busy=Capture.working=false;render();}}
}
async function submitCapture(value,force,literal){
  var owner=ME,epoch=sessionEpoch,scope=UI.view,filter=UI.filter;
  if(!owner||!value||Capture.working)return;
  if(quickLines(value).length>1)return openQuickList();
  var info={},p=literal?literalCapture(value):parseQuick(value,info);
  if(info.unclear&&quickChoices(value).length){
    document.querySelector('#quick-preview [data-v^="choice:"]')?.focus();
    toast('Выбери вариант под записью. Задача пока не добавлена.');return;
  }
  if(info.calendar){toast('Проверь даты или открой «Подробнее».');return;}
  if(info.unclear){toast('Уточни время напоминания или открой «Подробнее».');return;}
  if(!p.title){toast('Напиши, что нужно сделать');return;}
  if(p.deadline_date&&p.recur!=='none'){openQuickDetails(value,force);return;}
  if(!literal)resolveQuickPlan(p,info,scope,filter);
  else if(scope==='tasks'&&filter!=='all')p.list_id=filter;
  var shown=document.querySelector('#quick-preview [data-capture-clock]')?.dataset.captureClock;
  if(!literal&&shown&&shown!==captureClockState(p,info)){
    updateQuickPreview(UI.quick);toast('Время изменилось. Сверь день и напоминание перед добавлением.');return;
  }
  Capture.working=true;
  try{
    if(!await loadCaptures(owner,epoch,true)||!currentSession(owner,epoch))return;
    if(!force&&captureConflict(value,false,literal))return;
    p.id=crypto.randomUUID();
    var saved=await captureStore(owner,epoch,{source:'quick',text:value,record:buildTaskRecord(p),createdAt:Date.now()});
    if(!saved)return;
    if(!await clearQuickText(value)){if(currentSession(owner,epoch))toast('Текст сохранён в журнале. Повтори отправку из журнала.');return;}
    if(!currentSession(owner,epoch))return;
    render();
    await captureChange(saved,'initial',owner,epoch);
  }catch(e){if(currentSession(owner,epoch))toast('Не удалось сохранить отправку на устройстве. Задача не отправлена.');}
  finally{if(currentSession(owner,epoch)){Capture.working=false;render();}}
}
function bindSearch(id,key,container,results,state){
  var input=document.getElementById(id);
  if(!input)return;
  var clear=document.getElementById('clear-'+id);
  function update(){
    if(!input.isConnected)return;
    if(id==='today-habit-q'){
      if(state!==todayHabitState()){render();return;}
      if(!state.mode&&!state.query.trim())state.left=document.querySelector('#today-habit-results .habits')?.scrollLeft||0;
      if(state.mode){
        if(!state.query.trim())state.beforeQuery=state.limit;
        state.limit=input.value.trim()?5:state.beforeQuery||5;
      }
    }
    if(['carry-q','done-q','upcoming-q'].includes(id)&&state.query!==input.value){
      if(id==='carry-q')pauseCarryRange(state);
      state.review=null;state.searchPages=null;
    }
    if(id==='task-q')taskPages().search=taskPageSize;
    if(id==='planned-q'){
      if(state.smallLimit)state.smallLimit=6;
      if(state.unknownLimit)state.unknownLimit=6;
      if(!state.query.trim())state.unfiltered=state.limit;
      state.limit=input.value.trim()?12:state.unfiltered||12;
      state.outside=0;
    }else if(state&&id!=='today-habit-q')state.limit=state.initial||12;
    if(key==='inboxQuery'){
      if(!UI.inboxQuery.trim())PlanBudget.inboxUnfiltered=UI.inboxLimit;
      UI.inboxLimit=input.value.trim()?20:PlanBudget.inboxUnfiltered||20;
    }
    (state||UI)[key]=input.value;
    if(key==='archiveQuery')UI.archiveLimits={};
    if(key==='q')UI.notesLimit=15;
    if(key==='habitQuery'){UI.resumedHabit=null;UI.habitLimit=10;UI.habitSpot=null;var load=habitLoadState();load.limit=5;load.signalLimit=6;load.shared=false;}
    clear.style.display=input.value?'':'none';
    document.getElementById(container).innerHTML=results();
    if(id==='today-habit-q'){syncHabitShortcuts();FORMUI.fit(input);}
    if(id==='today-habit-q'&&!input.value.trim()){
      var rings=document.querySelector('#today-habit-results .habits');if(rings)rings.scrollLeft=state.left;
    }
    if(key==='taskQuery'||key==='inboxQuery'||key==='habitQuery'){
      var main=input.closest('.main');
      main._listKey=JSON.stringify([main._listRoute,isPC(),UI[key],displayedDay]);
    }
  }
  input.addEventListener('input',update);
  clear.addEventListener('click',function(){
    input.value='';update();FORMUI.fit(input);input.focus({preventScroll:true});
  });
}
function bindMain(){
  if(document.getElementById('deadlines-q')){
    var deadlines=deadlineState().deadlineList;
    bindSearch('deadlines-q','query','deadlines-results',function(){return deadlineRows(deadlines);},deadlines);
  }
  if(document.getElementById('planned-q')){
    var planned=activePlanList();
    bindSearch('planned-q','query','planned-results',function(){return plannedRows(planned);},planned.choice||planned);
  }
  var estimates=document.querySelector('#app .day-estimates');
  if(estimates)estimates._state=UI.view==='calendar'?PlanBudget.calendarEstimates:PlanBudget.estimates;
  document.querySelectorAll('#app details[data-day-fold]').forEach(function(el){
    el._dayFoldState=dayFoldState();
    if(el.dataset.dayFold==='carry')el.addEventListener('change',changeCarryRange);
    var key=el.dataset.dayFold,list=el._dayFoldState[key+'List'];
    bindSearch(key+'-q','query',key+'-results',function(){return foldResults(key,list);},list);
    el.addEventListener('toggle',function(){rememberDayFold(el);if(key==='carry'&&el.open&&el.isConnected)refreshCarryWindow();});
  });
  var f=document.getElementById('quick');
  if(f){var qi=document.getElementById('qin');qi.addEventListener('input',function(){qi.enterKeyHint=qi.value.includes('\n')?'enter':'done';quickText(qi.value);updateQuickPreview(qi.value);var same=document.getElementById('capture-same-title');if(same&&!Capture.same)same.remove();});
    qi.addEventListener('keydown',function(e){
      if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.shiftKey||qi.value.includes('\n'))return;
      e.preventDefault();if(!e.repeat)f.requestSubmit();
    });
    f.addEventListener('submit',function(e){e.preventDefault();if(staleDayAction())return;var v=qi.value.trim();if(v)submitCapture(v,false);else qi.focus();});}
  if(document.getElementById('cal-day-q')){
    var calState=PlanBudget.calendarDay;
    bindSearch('cal-day-q','query','cal-day-results',function(){
      calState.plan=calState.history=10;calState.important=false;
      PlanBudget.deadlineList=null;
      var habits=calendarHabitState(calState.day);habits.limit=habits.initial;
      return calendarDayResults(calState);
    },calState);
  }
  bindSearch('task-q','taskQuery','task-results',function(){return taskResults(UI.filter==='all'?null:findList(UI.filter));});
  bindSearch('inbox-q','inboxQuery','inbox-results',function(){return inboxResults(personalInbox());});
  bindSearch('archive-q','archiveQuery','archive-results',archiveResults);
  syncHabitShortcuts();
  if(document.getElementById('today-habit-q'))bindSearch('today-habit-q','query','today-habit-results',todayHabitResults,todayHabitState());
  bindSearch('habit-q','habitQuery','habit-results',habitResults);
  bindSearch('nq','q','nlist',notesList);
  var af=document.getElementById('asform');if(af){var ai=document.getElementById('asin');var sizeInput=function(){ai.style.height='42px';ai.style.height=Math.max(42,Math.min(ai.scrollHeight,160))+'px';};sizeInput();
    ai.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();af.requestSubmit?af.requestSubmit():af.dispatchEvent(new Event('submit',{cancelable:true}));}});
    ai.addEventListener('input',function(){AS.draft=ai.value;sizeInput();if(AS.follow)asScroll();});ai.addEventListener('focus',asViewport);ai.addEventListener('blur',asViewport);
    af.addEventListener('submit',function(e){e.preventDefault();var v=ai.value.trim(),ph=window.HEALTH?HEALTH.asPendingPaths():[];if((!v&&!ph.length)||AS.busy)return;var wait=aiWaitRemaining('assistant');if(wait){toast(aiWaitText(wait)+' Текст остался в поле ввода.');return;}if(window.HEALTH&&HEALTH.asUploading()){toast('Фото ещё загружается, секунду');return;}ai.value='';AS.draft='';var pics=window.HEALTH?HEALTH.asTake():[],opts=window.CYCLE?CYCLE.options():{};opts.photos=pics;askAssistant('chat',v||'Разбери фото',null,opts);});}

}
function refreshCaptureShelf(){
  if(!appReady()||Capture.working||Capture.busy.size||(UI.view!=='tasks'&&UI.view!=='inbox'))return;
  var owner=ME,epoch=sessionEpoch,state=Capture,before=state.rows;
  TASKCAPTURE.list(owner).then(function(rows){
    if(!currentSession(owner,epoch)||state.working||state.busy.size||state.rows!==before)return;
    if(!state.error&&rows.length===before.length&&rows.every(function(r,i){return r.record.id===before[i].record.id;}))return;
    state.rows=rows;state.error=false;
    if(state.same&&!rows.some(function(r){return r.text===state.same.text||r.record.title===state.same.text;}))state.same=null;
    // On focus never replace the quick input or a normal task button under the pointer.
    var shelf=document.getElementById('capture-pending'),hint=document.getElementById('quick-hint'),html=captureShelf();
    if(shelf)shelf.outerHTML=html;
    else if(hint&&html)hint.insertAdjacentHTML('afterend',html);
  }).catch(function(){});
}
window.addEventListener('focus',refreshCaptureShelf);
window.addEventListener('storage',function(e){if(e.key&&e.key.startsWith('zadachi-task-capture-v1:'+ME+':'))refreshCaptureShelf();});

/* =================== Карточка задачи =================== */
function detailHead(t){return '<div class="hd"><h3>'+(t.done?'Выполнено':t.status==='pending'&&t.assignee===ME?'Прислали тебе':'Задача')+'</h3><button class="iconbtn" data-a="closeDetail" aria-label="Закрыть">'+I('x')+'</button></div>';}
// Same pure calendar function as completion. Never send titles, comments or ids.
var nextOccurrence=null,occurrenceSerial=0;
function recurrenceInput(t){
  if(!t||!t.recur||t.recur==='none'||t.done||t.archived_at||!asDay(t.due_date)||
     !mineVisible(t)||hiddenTask(t)||['pending','declined','archived','done'].includes(t.status))return null;
  var task={recur:t.recur,due_date:t.due_date,due_time:t.due_time||null};
  if(t.recur==='everyN')task.recur_n=t.recur_n;
  if(t.recur==='days')task.recur_days=t.recur_days;
  if(t.rule&&['custom','monthly','yearly'].includes(t.recur)){
    task.rule={};
    ['unit','every','days','from','mode','month','mday','wd','nth'].forEach(function(k){
      if(t.rule[k]!=null)task.rule[k]=t.rule[k];
    });
  }
  var hours=settingObject(SettingsState.raw?.hours);
  return {p_task:task,p_hours:t.recur==='hourly'?{from:hours.from||null,to:hours.to||null}:null};
}
function recurrenceKey(t,input){
  return JSON.stringify([sessionEpoch,t.id,t.action_revision,T(),input]);
}
function skipAllowed(t,state){
  if(!state?.plan||t.owner!==ME||t.assignee||t.deadline_date||t.list_id&&(!listOf(t)||isShared(listOf(t))))return false;
  if((t.subs||[]).some(function(s){return s.done;}))return false;
  if(t.recur==='custom'&&t.rule?.from==='done'&&(t.rule.unit||'day')==='day')return false;
  if(t.recur==='hourly'&&(state.plan.day===T()&&state.plan.time<=nowHM()||SettingsState.pending.size))return false;
  return state.plan.day>t.due_date||t.recur==='hourly'&&state.plan.day===t.due_date;
}
function canLookAhead(t,state){
  return skipAllowed(t,state)&&t.recur!=='hourly'&&t.due_date<T()&&state.plan.day===T()&&!state.review&&!state.saving;
}
function projectedReminder(t,row){
  var text=taskForecast(Object.assign({},t,{due_date:row.day,due_time:t.recur==='hourly'?row.time:t.due_time}));
  return text?'После переноса: '+text:'';
}
function skipForecast(t,row){
  var text=projectedReminder(t,row);
  return text?'<span data-skip-forecast="'+esc(t.id)+'">'+esc(text)+'</span>':'';
}
function skipControl(t,state){
  if(!skipAllowed(t,state))return '';
  var attrs=' data-id="'+esc(t.id)+'" data-v="'+state.serial+'"';
  if(state.saving)return '<span role="status">Обновляю план…</span>';
  if(!state.review)return '<button type="button" class="btn2" data-a="skipReview"'+attrs+'>'+(state.later?'Пропустить и сегодня':canLookAhead(t,state)?'Вернуться сегодня':'Пропустить без выполнения')+'</button>'+
    (canLookAhead(t,state)?'<button type="button" class="btn2" data-a="laterOccurrence"'+attrs+'>Пропустить и сегодня…</button>':'');
  var row=state.plan;
  return '<div class="sum"><span>Пропустить план на '+esc(deadlineDate(t.due_date))+(t.due_time?' в '+esc(t.due_time.slice(0,5)):'')+
    (state.later?' и сегодняшний повтор':'')+'? В истории не появится выполненное дело. Правило повтора сохранится.</span>'+skipForecast(t,row)+
    '<button type="button" class="btn" data-a="skipApply"'+attrs+'>Перейти на '+esc(deadlineDate(row.day))+(row.time?' в '+esc(row.time):'')+'</button>'+
    '<button type="button" class="btn2" data-a="skipCancel"'+attrs+'>Оставить как есть</button></div>';
}
async function skipOccurrence(id,serial,action){
  var t=findTask(id),state=nextOccurrence,input=recurrenceInput(t);
  if(!state||String(state.serial)!==serial||state.saving||TASK_WRITING.has(id)||TASK_MUTATING.has(id))return;
  if(!input||state.key!==recurrenceKey(t,input)||!skipAllowed(t,state)){
    paintOccurrence(id);toast('Расписание изменилось. Проверь следующий повтор заново.');return;
  }
  if(action!=='apply'){
    if(action==='cancel'&&state.later){state.plan=state.original;state.later=false;}
    state.review=action==='review';state.serial=++occurrenceSerial;paintOccurrence(id);return;
  }
  if(!state.review)return;
  var epoch=sessionEpoch,row=state.plan,s=UI.sheet;
  var change={due_date:row.day},undo={due_date:t.due_date};
  if(t.recur==='hourly'){change.due_time=row.time;undo.due_time=t.due_time||null;}
  // Keep the original day of month across February and leap years.
  var anchor=Object.assign({},t.rule||{},anchoredRule(t,false));
  if(!sameValue(anchor,t.rule||{})){change.rule=anchor;undo.rule=t.rule||{};}
  state.saving=true;paintOccurrence(id);
  var saved=await patchTask(id,change,{action_revision:t.action_revision||null,due_date:t.due_date,done:false});
  state.saving=false;
  if(epoch!==sessionEpoch)return;
  if(!saved){state.review=false;paintOccurrence(id);return;}
  var current=findTask(id);
  if(!current||current.due_date!==row.day||!current.action_revision)return;
  var rev=current.action_revision;
  if(s===UI.sheet&&s?.type==='move'&&s.id===id)closeSheet();
  toast('Без выполнения · план: '+deadlineDate(row.day)+(row.time?' в '+row.time:''),function(){
    if(epoch===sessionEpoch)return patchTask(id,undo,{action_revision:rev,due_date:row.day,done:false});
  });
}
function nextOccurrenceView(t,inner){
  var input=recurrenceInput(t);if(!input)return '';
  var state=nextOccurrence?.key===recurrenceKey(t,input)?nextOccurrence:null;
  var row=state?.plan,body='',label='Когда следующий повтор?';
  if(state?.busy)label='Проверяю расписание…';
  else if(state?.failed){label='Повторить расчёт';body='Не удалось рассчитать повтор. Задача не изменена.';}
  else if(row){
    var time=row.time,quiet=taskQuietHint(time);
    body='<b>'+(state.later?'Если пропустить и сегодня: ':'Следующий план: ')+esc(deadlineDate(row.day))+(time?' в '+esc(time):'')+'</b>'+
      (state.later||state.review&&skipAllowed(t,state)?'':'<span>Если отметить выполнение '+esc(deadlineDate(state.day))+' в '+esc(state.at)+'.</span>')+
      (row.day===state.day&&time&&time<nowHM()?'<span>Время следующего шага уже прошло.</span>':'')+
      (quiet?'<span>'+esc(quiet)+'</span>':'')+
      (t.subs?.some(function(s){return s.done;})?'<span>Для повтора отметки подзадач сбросятся.</span>':'');
    if(state.laterFailed)body+='<span>Не удалось проверить дату с завтрашнего дня. План не изменён.</span>';
    label='Пересчитать';
  }
  var skip=skipControl(t,state);
  var content='<div role="status" tabindex="-1"'+(body?' class="sum"':'')+'>'+body+'</div><div class="day-actions">'+
    (skip&&(state.review||state.saving)?'':'<button type="button" class="btn2" data-a="nextOccurrence" data-id="'+esc(t.id)+'"'+(state?.busy?' disabled':'')+'>'+label+'</button>')+skip+'</div>';
  return inner?content:'<div data-next-occurrence="'+esc(t.id)+'">'+content+'</div>';
}
function paintOccurrence(id){
  var t=findTask(id);
  document.querySelectorAll('[data-next-occurrence]').forEach(function(el){
    if(el.dataset.nextOccurrence!==id)return;
    var focused=el.contains(document.activeElement);
    var html=nextOccurrenceView(t,true);
    if(!html){el.remove();return;}
    el.innerHTML=html;
    if(focused)(el.querySelector('[data-a="skipCancel"]')||el.querySelector('button:not(:disabled)')||el.querySelector('[role="status"]'))?.focus({preventScroll:true});
  });
}
async function previewOccurrence(id,laterSerial,source){
  var t=findTask(id),input=recurrenceInput(t);
  if(!input||staleDayAction())return;
  var key=recurrenceKey(t,input);
  if(nextOccurrence?.key===key&&nextOccurrence.busy)return;
  var previous=nextOccurrence,later=laterSerial!==undefined;
  if(later&&(!previous||previous.key!==key||String(previous.serial)!==laterSerial||!canLookAhead(t,previous)))return;
  var state=nextOccurrence={key:key,serial:++occurrenceSerial,day:T(),at:nowHM(),busy:true,later:later};
  // Keep the original recurrence anchor. Only advance the calendar lower bound.
  var floor=later?addDays(state.day,1):state.day;
  if(later)state.original=previous.plan;
  paintOccurrence(id);
  try{
    var plan=await q(sb.rpc('next_task_plan',Object.assign(input,{p_today:floor,p_now:state.at})));
    var day=plan?.due_date,time=plan?.due_time;
    if(!asDay(day)||day<floor||((input.p_task.due_time||input.p_task.recur==='hourly')&&!time)||time!=null&&!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(time))throw Error();
    time=time?.slice(0,5)||'';
    if(input.p_task.recur==='hourly'&&day===state.day&&time<=state.at)throw Error();
    var task=input.p_task,fromDone=task.recur==='custom'&&task.rule?.unit==='day'&&task.rule.from==='done';
    if(fromDone?day<=state.day:day<task.due_date||day===task.due_date&&time<=(task.due_time||'').slice(0,5))throw Error();
    if(later&&time!==(task.due_time||'').slice(0,5))throw Error();
    state.plan={day:day,time:time};
    if(later&&source?.isConnected&&nextOccurrence===state&&skipAllowed(t,state))state.review=true;
  }catch(e){
    if(later){state.plan=state.original;state.later=false;state.laterFailed=true;}
    else state.failed=true;
  }
  finally{state.busy=false;if(nextOccurrence===state)paintOccurrence(id);}
}
var expandedSteps=new Set();
function stepViewKey(id){return sessionEpoch+':'+ME+':'+id;}
function stepView(t,subs){
  if(subs.length<=6||!canBatchSteps(t))return null;
  var pending=subs.filter(function(s){return !s.done&&String(s.t||'').trim();});
  return {expanded:expandedSteps.has(stepViewKey(t.id)),pending:pending};
}
function stepDisclosure(t,view){
  var count=view.pending.length;
  var label=view.expanded?'Свернуть список':count>5?'Показать все · осталось '+count:'Показать все шаги';
  return '<button type="button" class="link step-fold" data-a="subFold" data-id="'+esc(t.id)+'" aria-expanded="'+view.expanded+'">'+label+'</button>';
}
function substepRows(t,subs){
  var first=DAYPLAN.firstIncomplete(t),ids=new Set(),duplicates=new Set();
  subs.forEach(function(s){if(ids.has(s.id))duplicates.add(s.id);ids.add(s.id);});
  var view=stepView(t,subs),rows=view&&!view.expanded?view.pending.slice(0,5):subs;
  return (view?stepDisclosure(t,view):'')+rows.map(function(s){
    var valid=typeof s.id==='string'&&s.id&&!duplicates.has(s.id);
    var attrs=' data-id="'+esc(t.id)+'" data-v="'+esc(s.id)+'" data-rev="'+esc(t.action_revision||'')+'"';
    var check='<button class="sbox'+(s.done?' on':'')+'" data-a="subChk"'+attrs+' aria-label="'+esc(s.t)+'" aria-pressed="'+!!s.done+'"'+(valid?'':' disabled')+'>'+(s.done?I('check'):'')+'</button>';
    var estimate=DAYPLAN.stepMinutes?.(s),caption=esc(s.t)+(estimate?' · '+estimate+' мин':'');
    var text='<span>'+caption+'</span>';
    if(valid&&t.owner===ME&&!t.done&&!t.archived_at){
      text='<button type="button" class="step-edit" data-a="subEdit"'+attrs+' aria-label="Изменить шаг: '+caption+'"><span>'+
        (s===first&&subs.length>1?'<small>Следующий шаг</small>':'')+caption+'</span>'+I('edit')+'</button>';
    }else if(valid)text+='<button class="x" data-a="subDel"'+attrs+' aria-label="Удалить пункт">'+I('x')+'</button>';
    return '<div class="si'+(s.done?' done':'')+'">'+check+text+'</div>';
  }).join('');
}
function goalOrigins(kind,item){
  if(!item||item.owner!==ME||!window.GROWTH)return [];
  var data=GROWTH.data(),task=kind==='task';
  if(!data.ok||task&&(item.archived_at||item.status==='pending'||item.status==='declined'||item.status==='archived'||
     item.assignee&&item.assignee!==ME||item.list_id&&(!listOf(item)||hiddenTask(item)||isShared(listOf(item)))))return [];
  var matches=[];
  data.goals.forEach(function(g){
    if(g.owner!==ME||g.status==='archived')return;
    var stage=task&&item.list_id?(g.link_list_ids||[]).indexOf(item.list_id)+1:0;
    var direct=(task?g.link_task_ids:g.link_habit_ids)||[];
    if(stage||direct.includes(item.id))matches.push({goal:g,stage:stage});
  });
  var rank={active:0,paused:1,achieved:2};
  return matches.sort(function(a,b){return (rank[a.goal.status]??3)-(rank[b.goal.status]??3);});
}
function rememberGoalOrigin(){
  var fold=document.querySelector('.goal-origins details[data-source]');
  if(fold&&fold.dataset.epoch===String(sessionEpoch))PlanBudget.goalFold=fold.open?fold.dataset.source:null;
}
function goalOriginView(kind,item){
  var links=goalOrigins(kind,item),key=kind+':'+item.id;
  if(!links.length)return '';
  function link(row){
    var g=row.goal;
    return '<button type="button" class="day-goal" data-a="sourceGoal" data-v="'+esc(g.id)+'" data-id="'+esc(item.id)+'" data-kind="'+kind+'">'+
      'К цели: '+esc(g.title)+(kind==='habit'&&g.status==='active'?esc(habitMetricLabel(g)):'')+(row.stage?' · этап '+row.stage:'')+(g.status==='paused'?' · на паузе':g.status==='achieved'?' · достигнута':'')+'</button>';
  }
  return '<div class="goal-origins">'+link(links[0])+(links.length>1?'<details data-source="'+esc(key)+'" data-epoch="'+sessionEpoch+'"'+(PlanBudget.goalFold===key?' open':'')+'><summary>Другие цели · '+(links.length-1)+'</summary>'+links.slice(1).map(link).join('')+'</details>':'')+'</div>';
}
function taskDetail(t){
  var l=listOf(t),rows=[['clock','День выполнения',t.due_date?dayWord(t.due_date)+(t.due_time?', '+t.due_time:''):'Не выбран'],['flag','Крайний срок',t.deadline_date?dayWord(t.deadline_date):'Не задан'],['clock','Оценка времени',t.estimate_min?t.estimate_min+' мин':'Нет оценки'],['bell','Напоминания',taskReminderSummary(t)],['repeat','Повтор',t.recur==='none'?'Не повторять':cap(recurText(t))],['list','Список',l?l.name:'Без списка'],['flag','Приоритет',['Обычный','Важно','Очень важно','Срочно'][t.prio||0]]];
  if(t.owner!==ME)rows.push(['users','От кого',pname(t.owner)]);
  if(t.assignee&&t.assignee!==ME)rows.push(['send','Кому',pname(t.assignee)+' · '+(t.status==='pending'?'ждёт ответа':t.status==='declined'?'отклонено':'принято')]);
  var subs=t.subs||[];
  var h='<div style="display:flex;gap:12px;align-items:flex-start"><button class="chk'+(t.done?' on':'')+'" data-a="chk" data-id="'+t.id+'" aria-label="Выполнено"><span>'+(t.done?I('check'):'')+'</span></button><div style="font-size:21px;font-weight:600;line-height:1.3">'+esc(t.title)+'</div></div>';
  var hf='<div class="fields">'+rows.map(function(r){return '<div class="fr">'+I(r[0])+'<span>'+r[1]+'</span><b style="font-weight:500;text-align:right">'+esc(r[2])+'</b></div>';}).join('')+'</div>';
  var hd='';if(t.details)hd='<div style="white-space:pre-line;line-height:1.5">'+esc(t.details)+'</div>';
  var hsub='<div><div class="gl">Подзадачи'+(subs.length?' · '+subs.filter(function(s){return s.done;}).length+' из '+subs.length:'')+'</div><div class="subs">'+substepRows(t,subs)+'</div>'+stepInput(t)+'</div>';
  h+=goalOriginView('task',t)+nextChoiceButton(t)+hsub+hf+taskForecastView(t,'card')+nextOccurrenceView(t)+repeatPreview(t)+hd+(window.CYCLE&&t.owner===ME?'<button type="button" class="btn2" data-a="routeAsk" data-v="tasks" data-id="'+esc(t.id)+'">'+I('spark')+'Обсудить задачу с ИИ</button>':'');
  var cm=D.comments[t.id];
  h+='<div><div class="gl">Комментарии</div>'+(cm?cm.map(function(c){return '<div class="cmt" style="margin-bottom:10px"><span class="av">'+esc(pname(c.user_id).slice(0,1))+'</span><div><small>'+esc(pname(c.user_id))+' · '+new Date(c.created_at).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'</small><br>'+esc(c.body)+'</div></div>';}).join('')||'<div class="muted" style="font-size:14px;margin-bottom:8px">Пока нет</div>':'<div class="muted" style="font-size:14px">Загружаю…</div>')+'<form class="inrow" data-cform="'+t.id+'">'+FORMUI.line('class="fld" name="c" placeholder="Комментарий" aria-label="Комментарий"',detailDraft(t.id,'comment').text)+'<button class="btn" aria-label="Отправить комментарий">'+I('send')+'</button></form></div>';
  if(!cm)loadComments(t.id);
  return h;
}
var loadingC={};
async function loadComments(id){
  var owner=ME,key=owner+':'+id;if(loadingC[key])return;loadingC[key]=true;
  try{var rows=await q(sb.from('comments').select('*').eq('task_id',id).order('created_at'));if(ME===owner){D.comments[id]=rows;render();}}
  catch(e){if(ME===owner&&!D.comments[id])D.comments[id]=[];}
  finally{delete loadingC[key];}
}
function taskActions(t){
  if(t.assignee===ME&&t.owner!==ME&&t.status==='pending')return '<div class="row2"><button class="btn" data-a="accept" data-id="'+t.id+'">Принять</button><button class="btn2" data-a="decline" data-id="'+t.id+'">Отклонить</button></div>';
  var h='<button class="btn" data-a="chk" data-id="'+t.id+'">'+(t.done?'Вернуть в работу':I('check')+'Выполнено')+'</button><div class="row2">';
  if(!t.done)h+='<button class="btn2" data-a="moveOpen" data-id="'+t.id+'">'+I('move')+(t.recur&&t.recur!=='none'?'Расписание':t.due_date?'Перенести':'В план')+'</button>';
  h+='<button class="btn2" data-a="edit" data-id="'+t.id+'">'+I('edit')+'Изменить</button>';
  if(t.owner===ME&&others().length)h+='<button class="btn2" data-a="sendOpen" data-id="'+t.id+'">'+I('send')+(t.assignee&&t.assignee!==ME?'Кому':'Отправить')+'</button>';
  if(t.owner===ME)h+='<button class="btn2" data-a="del" data-id="'+t.id+'">В архив</button>';
  return h+'</div>';
}

/* =================== Шторки =================== */
function chips(label,opts,cur,key,hint,extra){
  return '<div><div class="gl">'+label+'</div><div class="chips">'+opts.map(function(o){return '<button class="chip'+(String(o[0])===String(cur)?' on':'')+'" data-a="set" data-k="'+key+'" data-v="'+esc(o[0])+'">'+o[1]+'</button>'+(key==='move'&&o.budgetButton||'');}).join('')+(extra||'')+'</div>'+(hint?'<div class="gh">'+hint+'</div>':'')+'</div>';
}
function parseTime(s){s=String(s==null?'':s).trim();if(!s)return null;var h,mi,m=s.match(/^(\d{1,2})\s*[:.,\-\s]\s*(\d{1,2})$/);
  if(m){h=+m[1];mi=+m[2];}else{if(!/^\d{1,4}$/.test(s))return null;if(s.length<=2){h=+s;mi=0;}else if(s.length===3){h=+s[0];mi=+s.slice(1);}else{h=+s.slice(0,2);mi=+s.slice(2);}}
  if(!(h>=0&&h<=23&&mi>=0&&mi<=59))return null;return pad(h)+':'+pad(mi);}
function timeField(key,val,ph){var lab=val||({due_time:'Другое время',remind_add:'Добавить время',h_add:'Другое время',def_at:'Изменить время'}[key]||'Выбрать');return '<button type="button" class="chip tpbtn" data-a="tpOpen" data-v="'+key+'" data-cur="'+esc(val||'')+'">'+I('clock2')+esc(lab)+'</button>';}
function timeChoice(label,key,cur,presets,noneLabel,hint){var list=presets.slice();if(cur&&list.indexOf(cur)<0)list.push(cur);list.sort();return chips(label,(noneLabel?[['',noneLabel]]:[]).concat(list.map(function(x){return[x,x];})),cur||'',key,hint,timeField(key,'','своё: 7:30'));}
function applyTime(k,v){var s=UI.sheet;if(!s)return;
  if(k==='due_time'){s.due_time=v;s.tpl=null;}
  else if(k==='remind_add'){s.remind_at=reminderTimes((s.remind_at||[]).concat([v]));}
  else if(k==='remind'){s.remind=v;}
  else if(k==='h_add'){s.times=(s.times||[]).filter(function(x){return x!==v;}).concat([v]).sort();}
  else if(k==='q_from'||k==='q_to'){var part=k.slice(2);SET.quiet[part]=v;saveSettings('quiet.'+part);}
  else if(k==='h_from'||k==='h_to'){var edge=k.slice(2);SET.hours[edge]=v;saveSettings('hours.'+edge);}
  else if(k==='def_at'){SET.def.at=v;SET.def.time='fixed';saveSettings('def.at','def.time');}
  renderSheet();}
/* циферблат: сначала час, сразу потом минуты */
var TP=null;
function tpCurrent(k){var s=UI.sheet||{};if(k==='due_time')return s.due_time;if(k==='q_from')return SET.quiet.from;if(k==='q_to')return SET.quiet.to;if(k==='h_from')return SET.hours.from;if(k==='h_to')return SET.hours.to;if(k==='def_at')return SET.def.at;return null;}
function tpTitle(k){return {stepUntil:'Сегодня свободен до',taskShift:'Изменить напоминание',habitShift:'Изменить напоминание',moveTodayTime:'Сегодня · новое время',moveClock:'Изменить время плана',due_time:'Время задачи',remind_add:'Напомнить в',h_add:'Напоминание привычки',q_from:'Тихие часы: начало',q_to:'Тихие часы: конец',h_from:'«Каждый час»: с',h_to:'«Каждый час»: до',def_at:'Время по умолчанию'}[k]||'Время';}
function tpOpen(k,cur,shift){var v=cur||tpCurrent(k)||'09:00',p=v.split(':');TP={key:k,shift:shift,h:+p[0]||0,m:+p[1]||0,step:'h',fine:false};tpRender();}
function tpRender(){
  var root=document.getElementById('tp');if(!root){root=document.createElement('div');root.id='tp';document.body.appendChild(root);}
  if(window.SITENAV)SITENAV.sync();
  if(!TP){root.innerHTML='';return;}
  var R0=112,R1=74,cx=130,cy=130,btn='';
  function pos(i,n,r){var a=(i/n)*2*Math.PI-Math.PI/2;return 'left:'+(cx+r*Math.cos(a)-20).toFixed(1)+'px;top:'+(cy+r*Math.sin(a)-20).toFixed(1)+'px';}
  if(TP.step==='h'){
    for(var i=1;i<=12;i++){var h=i%12===0?12:i;btn+='<button class="tpn'+(TP.h===h?' on':'')+'" style="'+pos(i%12,12,R0)+'" data-a="tpH" data-v="'+h+'" aria-label="'+h+' часов">'+h+'</button>';}
    for(var j=0;j<12;j++){var h2=j===0?0:j+12;btn+='<button class="tpn in'+(TP.h===h2?' on':'')+'" style="'+pos(j,12,R1)+'" data-a="tpH" data-v="'+h2+'" aria-label="'+h2+' часов">'+pad(h2)+'</button>';}
  }else{
    for(var k=0;k<12;k++){var mm=k*5;btn+='<button class="tpn'+(TP.m===mm?' on':'')+'" style="'+pos(k,12,R0)+'" data-a="tpM" data-v="'+mm+'" aria-label="'+mm+' минут">'+pad(mm)+'</button>';}
  }
  var hand=TP.step==='h'?((TP.h%12)/12*360):(TP.m/60*360),hr=TP.step==='h'&&(TP.h===0||TP.h>12)?R1:R0;
  root.innerHTML='<div class="tpov" data-a="tpClose"><div class="tpbox" role="dialog" aria-modal="true" aria-label="'+esc(tpTitle(TP.key))+'">'
    +'<div class="tphd">'+esc(tpTitle(TP.key))+'</div>'
    +(TP.key==='stepUntil'?'<div class="tphint" role="status">'+esc(TP.error||'Только для выбора следующего дела. Потом вернётся обычный план.')+'</div>':'')
    +(TP.key==='moveTodayTime'&&TP.error?'<div class="tphint" role="status">'+esc(TP.error)+'</div>':'')
    +(TP.shift?'<div class="tphint" role="status">'+esc(TP.error||('Вместо '+TP.shift.old+' · тихие часы '+SET.quiet.from+'–'+SET.quiet.to))+'</div>':'')
    +'<div class="tpshow"><button class="'+(TP.step==='h'?'on':'')+'" data-a="tpStep" data-v="h">'+pad(TP.h)+'</button><span>:</span><button class="'+(TP.step==='m'?'on':'')+'" data-a="tpStep" data-v="m">'+pad(TP.m)+'</button></div>'
    +'<div class="tpdial"><div class="tphand" style="height:'+hr+'px;transform:rotate('+hand+'deg)"></div><div class="tpdot"></div>'+btn+'</div>'
    +'<div class="tphint">'+(TP.step==='h'?'Выбери час: снаружи 1–12, внутри 13–00':TP.key==='stepUntil'?'Выбери минуты для подбора дела':TP.key==='moveTodayTime'?'Выбери минуты, затем проверь план':TP.key==='moveClock'?'Выбери минуты. Если есть пересечение или пропуск напоминания, сначала покажем его.':'Выбери минуты — время сразу встанет')+'</div>'
    +(TP.step==='m'?'<div class="row2"><button class="btn2" data-a="tpFine" data-v="-1">−1 мин</button><button class="btn2" data-a="tpFine" data-v="1">+1 мин</button><button class="btn2" data-a="tpOk">Готово</button></div>':'')
    +'<div class="row2"><button class="btn2" data-a="tpClose2">Отмена</button></div></div></div>';
}
function tpDone(){
  var k=TP.key,move=TP.move,v=pad(TP.h)+':'+pad(TP.m);
  if(k==='stepUntil'){
    var clock=nowHM();
    if(TP.epoch!==sessionEpoch||TP.day!==T()||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||UI.sheet){
      TP=null;tpRender();render();toast('План изменился. Выбери время заново.');return;
    }
    if(v<=clock){TP.error='Выбери время позже '+clock+' сегодня.';TP.step='h';tpRender();return;}
    PlanBudget.slot={day:T(),start:clock,until:v};
    TP=null;tpRender();render();document.querySelector('[data-a="stepUntil"]')?.focus({preventScroll:true});return;
  }
  if(k==='moveTodayTime'){
    if(!validTodayMove(UI.sheet,move)){TP=null;tpRender();toast('План изменился. Открой перенос заново.');return;}
    if(v<=nowHM()){TP.error='Выбери время позже '+nowHM()+'.';TP.step='h';tpRender();return;}
    TP=null;tpRender();UI.sheet.todayMove=Object.assign({},move,{time:v});renderSheet(true);return;
  }
  if(k==='habitShift'||k==='taskShift'){
    var shift=TP.shift,s=UI.sheet,habit=k==='habitShift';
    var times=reminderTimes((habit?s?.times:s?.remind_at)||[]);
    if(!shift||!s||s!==shift.sheet||shift.epoch!==sessionEpoch||s.type!==(habit?'habit-edit':'task-edit')||taskSaving.has(s)||
       habit&&hasMedicalSchedule(s.id)||!quietMinute(shift.old)||!times.includes(shift.old)){
      TP=null;tpRender();return;
    }
    if(quietMinute(v)||times.includes(v)||!habit&&s.due_date&&reminderTimes([s.due_time]).includes(v)){
      TP.error=v+(quietMinute(v)?' — ещё тихие часы. Выбери другое время.':' уже выбрано. Укажи другое время.');
      TP.step='h';tpRender();return;
    }
    TP=null;tpRender();return shiftDraftSignal(s,shift.old,v);
  }
  TP=null;tpRender();if(k==='moveClock')return moveClockTime(move,v);applyTime(k,v);
}
function customChip(key,cur,presets,unit){var c=cur!==''&&cur!=null&&presets.map(String).indexOf(String(cur))<0;return '<button class="chip'+(c?' on':'')+'" data-a="custom" data-k="'+key+'" data-v="'+unit+'">'+(c?cur+' '+unit:'Своё…')+'</button>';}
function timeChip(key,cur,presets,label){var c=cur&&presets.indexOf(cur)<0;return '<label class="chip'+(c?' on':'')+'">'+(c?cur:label||'Другое время')+'<input type="time" data-in="'+key+'" value="'+(cur||'09:00')+'" aria-label="'+(label||'Другое время')+'"></label>';}
function colorChips(cur,key,list){var c=list.indexOf(cur)<0;return '<div class="swatches">'+list.map(function(x){return '<button class="sw'+(x===cur?' on':'')+'" style="--c:'+x+'" data-a="set" data-k="'+key+'" data-v="'+x+'" aria-label="Цвет '+x+'"></button>';}).join('')+'<label class="sw any'+(c?' on':'')+'" style="'+(c?'background:'+esc(cur):'')+'" aria-label="Свой цвет"><input type="color" data-in="'+key+'" value="'+(c?esc(cur):'#888888')+'"></label></div>';}
function wdChips(sel,act,label){return '<div><div class="gl">'+label+'</div><div class="chips">'+WD.map(function(w,i){return '<button class="chip'+(sel.indexOf(i)>=0?' on':'')+'" data-a="'+act+'" data-v="'+i+'">'+w+'</button>';}).join('')+'</div></div>';}
var BUILTIN=[['tomorrow','Завтра утром'],['today','Сегодня'],['daily','Каждый день'],['nodate','Без плана']];
function applyTpl(d,key){
  var t=T();d.tpl=key;d._anchorChanged=true;
  if(key==='tomorrow'){d.due_date=addDays(t,1);d.due_time='09:00';d.remind_every=10;d.remind_times=0;d.recur='none';}
  else if(key==='today'){var h=new Date().getHours()+1;if(h>=23){d.due_date=addDays(t,1);d.due_time='09:00';}else{d.due_date=t;d.due_time=pad(h)+':00';}d.remind_every=10;d.remind_times=3;d.recur='none';}
  else if(key==='daily'){d.due_date=addDays(t,1);d.due_time='09:00';d.remind_every=10;d.remind_times=3;d.recur='daily';}
  else if(key==='nodate'){d.due_date=null;d.due_time=null;d.recur='none';d.remind_every=0;}
  else if(key.indexOf('u:')===0){
    var u=D.templates.find(function(x){return 'u:'+x.id===key;}),x=u&&u.data;
    if(x&&typeof x==='object'){
      d.due_date=x.off==null?null:addDays(t,x.off);
      ['due_time','remind_every','remind_times','recur','recur_n','prio','list_id'].forEach(function(f){if(x[f]!==undefined)d[f]=x[f];});
      if(Number.isInteger(x.estimate_min)&&x.estimate_min>=1&&x.estimate_min<=1440)d.estimate_min=x.estimate_min;
      d.recur_days=(x.recur_days||[]).slice();d.remind_at=(x.remind_at||[]).slice();
      d.rule=JSON.parse(JSON.stringify(x.rule||{}));
      if(d.list_id&&!findList(d.list_id))d.list_id=null;
    }
  }
  if(d.deadline_date&&d.recur!=='none'){
    d.recur='none';
    toast('Крайний срок сохранён. Повтор из шаблона не применён.');
  }
}
var TEMPLATE_WRITES=new Set(),TEMPLATE_FORM=new WeakMap(),TEMPLATE_NAME=new WeakMap();
function templateKey(owner){return 'zadachi-template-pending-v1:'+owner;}
function pendingTemplate(owner){
  if(!owner)return null;
  try{
    var o=JSON.parse(localStorage.getItem(templateKey(owner))||'null');
    if(o&&o.owner===owner&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(o.id)&&
       typeof o.name==='string'&&o.name.length>=1&&o.name.length<=40&&o.data&&typeof o.data==='object'&&!Array.isArray(o.data))return o;
  }catch(e){}
  return null;
}
function clearTemplatePending(owner,id){
  try{if(pendingTemplate(owner)?.id===id)localStorage.removeItem(templateKey(owner));}catch(e){}
}
function templateChips(s){
  if(SET.showTpl===false)return '';
  return chips('Шаблон',BUILTIN.concat(D.templates.map(function(x){return['u:'+x.id,'★ '+esc(x.name)];})),s.tpl,'tpl');
}
function templateNames(){
  return '<div class="gl">Мои шаблоны</div>'+(D.templates.length?'<div class="chips">'+D.templates.map(function(x){return '<button class="chip" data-a="tplDel" data-id="'+esc(x.id)+'" aria-label="Удалить шаблон '+esc(x.name)+'">'+esc(x.name)+' '+I('x')+'</button>';}).join('')+'</div>':'<div class="gh" style="margin:0">Создай задачу и нажми «Сохранить настройки как свой шаблон».</div>');
}
function templateTools(s){
  var pending=pendingTemplate(ME)||TEMPLATE_FORM.get(s),busy=TEMPLATE_WRITES.has(ME+':'+sessionEpoch);
  if(pending)return '<button class="btn2" data-a="saveTpl"'+(busy?' aria-disabled="true" style="opacity:.65"':'')+'>'+I('star')+
    (busy?'Проверяю шаблон…':'Проверить и повторить сохранение')+'</button>'+
    '<p class="gh" role="status">Шаблон «'+esc(pending.name)+'». Вводить название заново не нужно.</p>';
  if(TEMPLATE_NAME.has(s))return '<label><span class="gl">Название шаблона</span><input id="d-template-name" class="fld" maxlength="40" value="'+esc(TEMPLATE_NAME.get(s))+'" autocomplete="off"></label>'+
    '<div class="row2"><button class="btn2" data-a="saveTpl">Сохранить шаблон</button><button class="btn2" data-a="cancelTpl">Отмена</button></div>';
  return '<button class="btn2" data-a="startTpl">'+I('star')+'Сохранить настройки как свой шаблон</button>';
}
function bindTemplateInput(root,s){
  var el=root.querySelector('#d-template-name');if(!el)return;
  el.addEventListener('input',function(){TEMPLATE_NAME.set(s,el.value);});
  el.addEventListener('keydown',function(e){
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();saveTaskTemplate();}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeTemplateName();}
  });
}
function refreshTemplateControls(showChips,focus){
  var s=UI.sheet;if(!s)return;
  if(s.type==='settings'){
    var list=document.getElementById('my-template-list');if(showChips&&list)list.innerHTML=templateNames();
    return;
  }
  if(s.type!=='task-edit'||s.id)return;
  var root=document.getElementById('template-tools');if(!root)return;
  var active=document.activeElement,wasInside=root.contains(active),action=wasInside&&active.dataset.a;
  root.innerHTML=templateTools(s);
  bindTemplateInput(root,s);
  var list=document.getElementById('task-template-chips');if(showChips&&list)list.innerHTML=templateChips(s);
  if(focus==='name'){
    var name=root.querySelector('#d-template-name');if(name){name.focus();name.select();}
  }else if(focus||wasInside){
    var buttons=Array.from(root.querySelectorAll('button')),next=buttons.find(function(b){return b.dataset.a===action;});
    if(next||buttons[0])(next||buttons[0]).focus({preventScroll:true});
  }
}
function openTemplateName(){
  var s=UI.sheet;if(!appReady()||!s||s.type!=='task-edit'||s.id||pendingTemplate(ME))return;
  TEMPLATE_NAME.set(s,String(s.title||'').trim().slice(0,40));refreshTemplateControls(false,'name');
}
function closeTemplateName(){
  var s=UI.sheet;if(!s||!TEMPLATE_NAME.has(s))return;
  TEMPLATE_NAME.delete(s);refreshTemplateControls(false,'button');
}
function templateFields(s){
  var data={off:s.due_date?diff(s.due_date,T()):null,due_time:s.due_time,remind_every:s.remind_every,
    remind_times:s.remind_times,remind_at:s.remind_at||[],recur:s.recur,recur_n:s.recur_n,recur_days:s.recur_days||[],
    rule:s.rule||{},prio:s.prio,list_id:s.list_id};
  var estimate=DAYPLAN.minutes(s.estimate_min,1);if(estimate!==null)data.estimate_min=estimate;
  // Copy the scheduling settings, not the title, notes or an absolute commitment.
  return JSON.parse(JSON.stringify(data));
}
async function saveTaskTemplate(){
  var s=UI.sheet,owner=ME,epoch=sessionEpoch,key=owner+':'+epoch;
  if(!appReady()||!s||s.type!=='task-edit'||s.id||TEMPLATE_WRITES.has(key))return;
  if(droppingPlan.has(s)){showPlanChoice();return;}
  var pending=pendingTemplate(owner),rec=pending||TEMPLATE_FORM.get(s);
  if(!rec){
    if(!TEMPLATE_NAME.has(s))return;
    var n=TEMPLATE_NAME.get(s).trim();
    if(!n){toast('Укажи название шаблона');document.getElementById('d-template-name')?.focus();return;}
    rec={id:crypto.randomUUID(),owner:owner,name:n.slice(0,40),data:templateFields(s)};
  }
  if(!currentSession(owner,epoch)||UI.sheet!==s||rec.owner!==owner)return;
  TEMPLATE_FORM.set(s,rec);TEMPLATE_NAME.delete(s);
  try{
    var saved=JSON.stringify(rec);
    if(!pending)localStorage.setItem(templateKey(owner),saved);
    if(localStorage.getItem(templateKey(owner))!==saved)throw Error('Pending template storage mismatch.');
  }catch(e){toast('Устройство не сохранило данные для повтора. Шаблон не отправлен.');refreshTemplateControls(false);return;}
  TEMPLATE_WRITES.add(key);refreshTemplateControls(false);
  var find=function(){return q(sb.from('templates').select('*').eq('id',rec.id).eq('owner',owner).maybeSingle());};
  try{
    var row=pending?await find():null;
    if(!currentSession(owner,epoch))return;
    if(!row){
      try{row=await q(sb.from('templates').insert(rec).select().single());}
      catch(e){
        if(!currentSession(owner,epoch))return;
        row=await find();
      }
    }
    if(!currentSession(owner,epoch))return;
    if(!row||row.id!==rec.id||row.owner!==owner||row.name!==rec.name)throw Error('Template not confirmed.');
    clearTemplatePending(owner,rec.id);
    TEMPLATE_FORM.delete(s);
    if(!D.templates.some(function(x){return x.id===row.id;}))D.templates.push(row);
    toast('Шаблон сохранён');
  }catch(e){
    if(currentSession(owner,epoch))toast('Не удалось подтвердить сохранение. Можно проверить и повторить без нового шаблона.');
  }finally{
    TEMPLATE_WRITES.delete(key);
    if(currentSession(owner,epoch))refreshTemplateControls(true);
  }
}
var RPRE=[['none','Не повторять'],['daily','Каждый день'],['weekdays','По будням'],['weekly','Каждую неделю'],['monthly','Каждый месяц'],['yearly','Каждый год'],['hourly','Каждый час'],['custom','Настроить…']];
function nextWd(days){var d=T(),g=0;while(days.indexOf(dow(d))<0&&g++<8)d=addDays(d,1);return d;}
function defRule(d){var w=d.due_date?dow(d.due_date):0;return{unit:'week',every:1,days:[w],mode:'date',nth:1,wd:w,from:'date'};}
function recurBlock(d){
  var hint='';if(d.recur==='weekly')hint='По дню недели даты: '+WDF[dow(d.due_date)].replace('среду','среда').replace('пятницу','пятница').replace('субботу','суббота');
  else if(d.recur==='monthly')hint=calendarAnchor(anchoredRule(d,d._anchorChanged),d.due_date).mday+'-го числа каждого месяца';else if(d.recur==='yearly')hint='Каждый год '+anchorText(anchoredRule(d,d._anchorChanged),d.due_date);else if(d.recur==='hourly')hint='С '+SET.hours.from+' до '+SET.hours.to+'. Меняется в настройках.';
  var h=chips('Повтор',RPRE,d.recur,'recur',d.recur==='weekly'?'':hint);
  if(d.recur==='weekly')h+=chips('По какому дню',WD.map(function(w,i){return[i,w];}),dow(d.due_date),'wkday','Ближайший раз: '+dayWord(d.due_date).toLowerCase().replace(/\.$/,'')+'. После выполнения задача переедет на следующую неделю.');
  if(d.recur!=='custom')return h;
  var r=d.rule;if(!r||!r.unit){r=d.rule=defRule(d);}var n=Math.max(1,+r.every||1);
  h+='<div class="rulebox">';
  h+=chips('Каждые',[1,2,3,4,6].map(function(x){return[x,String(x)];}),n,'r_every','',customChip('r_every',n,[1,2,3,4,6],''));
  h+=chips('Чего',[['day',plural(n,'день','дня','дней')],['week',plural(n,'неделя','недели','недель')],['month',plural(n,'месяц','месяца','месяцев')],['year',plural(n,'год','года','лет')]],r.unit,'r_unit');
  if(r.unit==='week')h+=wdChips(r.days||[],'rwd','По каким дням');
  if(r.unit==='month'){h+=chips('Какой день месяца',[['date',calendarAnchor(d._anchorChanged?null:r,d.due_date).mday+'-го числа'],['last','Последний день'],['nth','День недели по счёту']],r.mode||'date','r_mode');
    if(r.mode==='nth'){h+=chips('Какой по счёту',[[1,'Первый'],[2,'Второй'],[3,'Третий'],[4,'Четвёртый'],[-1,'Последний']],r.nth||1,'r_nth');h+=chips('День недели',WD.map(function(w,i){return[i,w];}),+r.wd||0,'r_wd');}}
  if(r.unit==='day')h+=chips('Считать',[['date','От даты задачи'],['done','От дня выполнения']],r.from||'date','r_from','«От дня выполнения»: если сделал позже, следующий раз сдвинется. Удобно для стрижки или замены фильтра.');
  h+='<div class="gh" style="margin-top:0"><b>Итого:</b> '+esc(ruleText(anchoredRule(d,d._anchorChanged),d.due_date))+'</div></div>';
  return h;
}
function remAtBlock(d,label,hint){return '<div><div class="gl">'+label+'</div><div class="chips">'+reminderTimes(d.remind_at||[]).map(function(x){return '<button class="chip on" data-a="remAtDel" data-v="'+esc(x)+'" aria-label="Убрать напоминание в '+esc(x)+'">'+esc(x)+' '+I('x')+'</button>';}).join('')+timeField('remind_add','','добавить: 7:00')+'</div><div class="gh">'+hint+'</div></div>';}
function taskQuietChoices(d){
  var times=reminderTimes(d.remind_at||[]).filter(quietMinute);
  if(!times.length||d.done||d.assignee&&d.assignee!==ME)return '';
  return '<div class="chips">'+times.map(function(time){
    return '<button type="button" class="chip" data-a="replaceQuietTask" data-v="'+esc(time)+'">Изменить напоминание '+esc(time)+'</button>';
  }).join('')+'</div>';
}
var droppingPlan=new WeakSet();
function dropPlanPanel(d){
  if(!droppingPlan.has(d))return '';
  var times=reminderTimes(d.remind_at||[]),series=d.recur&&d.recur!=='none';
  var quiet=times.filter(quietMinute);
  var daily=times.length?'Что делать с дополнительными напоминаниями?':'';
  return '<div class="sum drop-plan" id="drop-plan" tabindex="-1" role="group" aria-labelledby="drop-plan-title">'+
    '<b id="drop-plan-title">Снять день плана?</b><span>'+
    (series?'Повтор задачи прекратится. ':'')+(d.due_time?'Напоминание на '+esc(d.due_time)+' отключится. ':'')+
    (d.deadline_date?'Крайний срок не изменится. ':'')+daily+'</span>'+
    (quiet.length?'<span>Тихие часы: без уведомления в '+esc(quiet.join(', '))+'.</span>':'')+
    '<button class="btn2" data-a="dropPlan" data-v="off">Снять день без напоминаний</button>'+
    (times.length?'<button class="btn2" data-a="dropPlan" data-v="daily">Напоминать каждый день в '+esc(times.join(', '))+'</button>':'')+
    '<button class="btn2" data-a="dropPlan" data-v="cancel">Оставить дату</button></div>';
}
function showPlanChoice(){
  var panel=document.getElementById('drop-plan');
  if(panel){panel.focus({preventScroll:true});panel.scrollIntoView?.({block:'center'});}
}
function parseTimedStep(value,done){
  var match=/\s\[([1-9]\d{0,3})\s*мин\]$/i.exec(value);
  if(match&&match.index>0&&Number(match[1])<=1440)return {t:value.slice(0,match.index).trim(),done:done,estimate_min:Number(match[1])};
  return {t:value,done:done};
}
function taskStepLines(text){
  return String(text||'').split(/\r?\n/).map(function(line){
    var value=line.trim().replace(/^(?:[-*•]|\d{1,3}[.)])\s+/,'');
    var box=/^\[([ xх])\]\s+(.+)$/i.exec(value);
    return parseTimedStep(box?box[2].trim():value,!!box&&box[1]!==' ');
  }).filter(function(step){return step.t;});
}
function stepCount(d){
  var rows=taskStepLines(d._stepText),done=rows.filter(function(row){return row.done;}).length;
  var timed=rows.filter(function(row){return row.estimate_min;}).length;
  return rows.length?'Шагов: '+rows.length+' · уже выполнено: '+done+(timed?' · с оценкой: '+timed:''):'Каждая непустая строка станет подзадачей.';
}
function stepListForm(d){
  var opened=d._stepText!==undefined;
  return '<div class="step-list">'+(opened?
    '<label><span class="gl">Подзадачи · по одной на строку</span><textarea class="fld" rows="3" id="d-steps" placeholder="Подключить микрофон&#10;Записать припев">'+esc(d._stepText)+'</textarea></label>'+
    '<div class="gh">Время по желанию: Настроить звук [5 мин]</div><p class="gh" id="step-count" role="status">'+stepCount(d)+'</p><div id="step-estimate">'+stepEstimateChoice(d)+'</div>':
    '<button type="button" class="link" data-a="stepListOpen">+ Добавить шаги</button>')+
    '<button type="button" class="link" data-a="stepListMove" hidden></button></div>';
}
function updateStepList(s){
  var button=document.querySelector('#sheet [data-a="stepListMove"]');
  if(!button)return;
  var text=!!s._stepText?.trim(),details=!!s.details?.trim();
  button.hidden=text===details;
  button.textContent=text?'Вернуть шаги в описание':'Перенести описание в шаги';
  var count=document.getElementById('step-count');if(count)count.textContent=stepCount(s);
}
function refreshStepEstimate(s){
  var box=document.getElementById('step-estimate');
  if(box)box.innerHTML=stepEstimateChoice(s);
}
function taskForm(d){
  var t=T(),h='';
  if(d._noteId)h+='<p class="gh">'+(d._notePart===null?'Из заметки':'Только выделенный текст')+' · исходная заметка останется без изменений.</p>';
  if(d._draft)h+='<div class="sum" style="border-style:dashed;flex-direction:row;align-items:center;justify-content:space-between;gap:10px"><span>Черновик восстановлен</span><button class="link" data-a="draftClear">Начать заново</button></div>';
  h+=FORMUI.line('class="fld" id="d-title" placeholder="Что сделать" aria-label="Название"',d.title);
  if(!d.id)h+=stepListForm(d);
  var rem=taskReminderSummary(d);
  h+='<div class="sum"><b>План: '+(d.due_date?dayWord(d.due_date)+(d.due_time?' в '+d.due_time:''):'день не выбран')+'</b><span id="deadline-summary"'+(asDay(d.deadline_date)?'':' hidden')+'>'+(asDay(d.deadline_date)?'Крайний срок: '+deadlineDate(d.deadline_date):'')+'</span>'+(rem&&rem!=='Нет'?'<span>'+esc(rem)+'</span>':'')+taskForecastView(d,'edit')+'<div data-signal-review>'+draftCollisionView(d)+'</div>'+ (d.recur!=='none'&&d.due_date?'<span>Повтор: '+esc(recurText(d))+'</span>':'')+'</div>';
  if(!d.id&&SET.showTpl!==false)h+='<div id="task-template-chips">'+templateChips(d)+'</div>';
  h+=taskListPicker(d);
  h+=chips('Приоритет',[[0,'Обычный'],[1,'Важно'],[2,'Очень важно'],[3,'Срочно']],d.prio,'prio');
  var dk=!d.due_date?'none':d.due_date===t?'today':d.due_date===addDays(t,1)?'tomorrow':'pick';
  h+=chips('День выполнения',[['today','Сегодня'],['tomorrow','Завтра']],dk,'datekey','','<label class="chip'+(dk==='pick'?' on':'')+'">'+(dk==='pick'?cap(fmtShort(d.due_date)):'Другая дата')+'<input type="date" data-in="due_date" value="'+(d.due_date||t)+'" aria-label="Другая дата"></label><button class="chip'+(dk==='none'?' on':'')+'" data-a="set" data-k="datekey" data-v="none">Без плана</button>');
  h+=dropPlanPanel(d);
  if(!d.recur||d.recur==='none'||d.deadline_date)h+='<div><label><span class="gl">Крайний срок</span><input class="fld" type="date" id="d-deadline" value="'+esc(d.deadline_date||'')+'"></label><div id="deadline-hint" class="gh" aria-live="polite">'+deadlineHint(d)+'</div><div id="deadline-controls">'+deadlineControls(d)+'</div>'+'</div>';
  else h+='<p class="gh">У серии есть расписание. Отдельный крайний срок задаётся у разовой задачи.</p>';
  h+='<label><span class="gl">Оценка времени, минут</span><input class="fld" id="d-estimate" type="number" min="1" max="1440" step="1" value="'+esc(d.estimate_min==null?'':d.estimate_min)+'" inputmode="numeric" placeholder="Необязательно"></label>';
  if(d.id&&canEstimate(d))h+='<div id="step-estimate">'+stepEstimateChoice(d)+'</div>';
  h+='<div id="task-impact" aria-live="polite">'+planPreview(d,d.due_date,false)+'</div>';
  if(d.due_date){
    h+=timeChoice('Время','due_time',d.due_time,['08:00','09:00','12:00','15:00','18:00','21:00'],'Без времени','Можно вписать своё: 7, 730 или 7:30');
    if(d.due_time){
      h+=chips('Повторять напоминание',[0,5,10,15,30,60].map(function(x){return[x,x?x+' мин':'Нет'];}),d.remind_every,'remind_every','',customChip('remind_every',d.remind_every,[0,5,10,15,30,60],'мин'));
      if(d.remind_every)h+=chips('Сколько повторов после первого сигнала',[2,3,5,10,0].map(function(x){return[x,x?x+' '+plural(x,'раз','раза','раз'):'Пока не выполню'];}),d.remind_times,'remind_times','Тихие часы: с '+SET.quiet.from+' до '+SET.quiet.to+'. Меняется в настройках.',customChip('remind_times',d.remind_times,[2,3,5,10,0],'раз'));
    }
    h+=remAtBlock(d,'Ещё напомнить в','Впиши время и нажми Enter. Например, 7, 8 и 9, чтобы напомнить три раза утром.');
    h+=repeatPreview(d);
    h+=recurBlock(d);
  }else{
    h+=remAtBlock(d,'Напоминать каждый день в','Без плана, но с напоминаниями: будут приходить каждый день в эти часы, пока не отметишь задачу выполненной.');
    h+=chips('Повтор',RPRE.filter(function(x){return x[0]!=='hourly';}),'none','recur','Выбери повтор, например «Каждую неделю» → пт, и задача будет появляться в эти дни.');
  }
  h+=taskQuietChoices(d);
  h+='<label><div class="gl">Описание</div><textarea class="fld" id="d-details" placeholder="Подробности, ссылки, адрес" aria-label="Описание">'+esc(d.details||'')+'</textarea></label>';
  if(!d.id)h+='<div id="template-tools">'+templateTools(d)+'</div>';
  return h;
}
function reminderTimes(values){
  return Array.from(new Set(values.filter(Boolean).map(function(v){
    return /^\d{1,2}:\d{2}(?::00)?$/.test(v)?parseTime(v.replace(/^(\d{1,2}:\d{2}):00$/,'$1'))||v:v;
  }))).sort();
}
function hasMedicalSchedule(id){
  return !!id&&window.WELL?.plans?.().some(function(p){return p.habit_id===id&&p.kind==='med';});
}
// Preview scheduled times, not delivery. Match push habitSlots: a repeat starts
// at the earliest base time and cannot replace a fixed slot covered by a mark.
function habitNextSlot(h,times,ordinary,todaySlots,currentMinute,includeNow,onlyDay){
  if(!times.length||h.finished||h.paused)return '';
  var plan=!ordinary&&h.id&&window.WELL?.plans?.().find(function(p){return p.habit_id===h.id;});
  if(plan?.kind==='med')return '';
  var today=T(),clock=nowHM(),start=today,scheduled=reminderTimes(times).filter(function(v){return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);});
  if(!scheduled.length)return '';
  [h.started_on,plan?.start_day].forEach(function(d){if(asDay(d)&&d>start)start=d;});
  if(onlyDay){if(onlyDay<start)return '';start=onlyDay;}
  var slots=new Map(),interval=Number(h.remind_every);
  scheduled.forEach(function(time,i){slots.set(time,i);});
  if(Number.isInteger(interval)&&interval>0&&plan?.kind!=='nudge'){
    var base=+scheduled[0].slice(0,2)*60+Number(scheduled[0].slice(3));
    var first=currentMinute?base+Math.max(1,Math.ceil((clockMinutes(currentMinute)-base)/interval))*interval:base+interval;
    for(var m=first;m<1440;m+=interval){
      var at=pad(Math.floor(m/60))+':'+pad(m%60);
      if(slots.has(at))continue;
      slots.set(at,-1);
      if(currentMinute&&!quietMinute(at))break;
    }
  }
  var allowed=Array.from(slots.keys()).filter(function(time){return !quietMinute(time);}).sort();
  if(!allowed.length)return onlyDay?{silent:true}:'Нет сигналов вне тихих часов.';
  for(var i=0;i<=(currentMinute||onlyDay?0:7);i++){
    var day=addDays(start,i);
    if(plan?.end_day&&day>plan.end_day)break;
    if(!sched(h,day))continue;
    var current=h.id&&day===today;
    if(current&&!habitMarkKnown(h,day))return {unknown:true};
    var count=current?observedHabitCount(h,day):0;
    if(count>=tgt(h))continue;
    var remaining=allowed.filter(function(time){
      return !(day===today&&(currentMinute?time<currentMinute:includeNow?time<clock:time<=clock))&&(slots.get(time)<0||count<=slots.get(time));
    });
    if(todaySlots&&day===(onlyDay||today))remaining.forEach(function(time){todaySlots.push({day:day,time:time,repeat:slots.get(time)<0});});
    var next=remaining[0];
    if(next)return {day:day,time:next,repeat:slots.get(next)<0};
  }
  return 'В оставшиеся дни плана сигналов нет.';
}
function habitSignalsLeft(h){
  if(!h||h.owner!==ME||h.finished||h.paused||window.WELL?.plans?.().some(function(p){return p.habit_id===h.id;}))return '';
  var times=[h.remind].concat(h.remind_at||[]).filter(Boolean);
  if(!times.length)return '';
  var slots=[],next=habitNextSlot(h,times,true,slots);
  if(next?.unknown)return 'Счётчик не загружен. Время сигналов пока неизвестно.';
  if(typeof next==='string')return next;
  if(!slots.length)return 'На сегодня предстоящих сигналов нет.';
  return 'По расписанию сегодня ещё: '+slots.length+' · ближайший в '+slots[0].time+(slots[0].repeat?' (повтор)':'')+'.';
}
function habitSignalNote(h){
  var value=habitSignalsLeft(h);
  return value?'<div class="growth-note" data-habit-signals="'+esc(h.id)+'">'+esc(value)+'</div>':'';
}
function habitForecast(h,times,slots){
  var timed=UI.sheet?.type==='habit'&&UI.sheet.id===h.id&&UI.sheet.timedDay===T();
  var slot=habitNextSlot(h,times,false,slots,null,timed);
  if(timed&&slot?.day===T()&&slot.time===nowHM())return 'Сейчас по расписанию: '+slot.time+(slot.repeat?' · повтор':'')+'. Это время по плану, не подтверждение доставки.';
  if(slot?.unknown)return 'Отметки за сегодня не загружены. Ближайшее время пока неизвестно.';
  if(!slot?.day)return slot;
  return 'По расписанию: '+dayWord(slot.day).toLocaleLowerCase('ru')+' в '+slot.time+(slot.repeat?' · повтор':'')+', если план не выполнен.';
}
function habitScheduleText(d,editing,slots){
  var saved=editing&&d.id?findHabit(d.id):null;
  if(editing&&d.id&&!saved)return '';
  var value=editing?Object.assign({},saved||{},d,{days:d.dmode==='wk'?[0,1,2,3,4]:d.dmode==='all'?[]:d.days}):d;
  if(hasMedicalSchedule(d.id))return '';
  if(editing&&d.dmode==='pick'&&!d.days.length)return 'Выбери дни для расчёта расписания.';
  return habitForecast(value,editing?d.times||[]:[d.remind].concat(d.remind_at||[]).filter(Boolean),slots);
}
var signalViews=new WeakMap();
function habitSignalList(slots){
  if(slots.length<2)return '';
  var state=signalViews.get(UI.sheet),limit=state?.limit||12,left=slots.length-limit;
  var repeats=slots.filter(function(slot){return slot.repeat;}).length;
  return '<button type="button" class="link" data-a="signalList" aria-expanded="'+!!state+'">'+
    (state?'Скрыть расписание':'Ещё сегодня по расписанию')+' · '+slots.length+'</button>'+
    (state?'<p class="gh">По времени: '+(slots.length-repeats)+' · повторы: '+repeats+
      '. До выполнения плана, без тихих часов. Это расчёт, не подтверждение доставки.</p>'+
      '<div class="growth-actions">'+slots.slice(0,limit).map(function(slot){
        return '<span class="growth-note" tabindex="-1" data-signal-at="'+slot.time+'">'+slot.time+(slot.repeat?' · повтор':' · задано')+'</span>';
      }).join('')+'</div>'+(left>0?'<button type="button" class="link" data-a="signalMore">Ещё '+Math.min(left,12)+' из '+left+'</button>':''):'');
}
function habitScheduleHint(d,editing){
  var slots=[],text=habitScheduleText(d,editing,slots);
  return text?'<p class="gh" id="habit-schedule-hint" role="status">'+esc(text)+'</p><div id="habit-signal-list">'+habitSignalList(slots)+'</div>':'';
}
function toggleHabitSignals(v,id,el){
  var s=UI.sheet,box=document.getElementById('habit-signal-list');
  if(!box?.contains(el)||!['habit','habit-edit'].includes(s?.type)||staleDayAction())return;
  var state=signalViews.get(s),more=el.dataset.a==='signalMore',start=state?.limit;
  if(more&&state)state.limit+=12;
  else if(state)signalViews.delete(s);
  else signalViews.set(s,{limit:12});
  refreshHabitForecast();
  var target=more&&box.querySelectorAll('[data-signal-at]')[start]||box.querySelector('[data-a="signalList"]');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
function receiptSignalLabel(h,day){
  if(!h||h.owner!==ME||day!==T()||!pendingHabit(h,day)||!habitMarkKnown(h,day)||!observedHabitCount(h,day)||
     !window.WELL?.plansReady?.()||WELL.plans().some(function(p){return p.habit_id===h.id;})||habitDecisions([h]).has(h.id))return '';
  var times=reminderTimes([h.remind].concat(h.remind_at||[]));
  if(!times.length)return '';
  var clock=nowHM(),slot=habitNextSlot(h,times,true,null,clock);
  if(!slot?.day)return 'Сегодня по расписанию больше нет сигналов';
  return (slot.time===clock?'Сейчас по расписанию: ':'По расписанию сегодня: ')+slot.time+(slot.repeat?' · повтор':'');
}
function receiptSignal(h,day){
  var label=receiptSignalLabel(h,day);
  return label?'<button type="button" class="day-goal" data-a="receiptSignal" data-id="'+esc(h.id)+'" data-v="'+day+'">'+esc(label)+'</button>':'';
}
function openHabitSignals(id,day){
  UI.sheet={type:'habit',id:id,off:0};
  if(day)UI.sheet.timedDay=day;
  signalViews.set(UI.sheet,{limit:12});renderSheet(true);
  var target=document.querySelector('#habit-signal-list [data-a="signalList"]')||document.getElementById('habit-schedule-hint');
  if(target){if(target.tagName!=='BUTTON')target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView?.({block:'center'});}
}
function refreshHabitForecast(){
  refreshTodayHabitClock();refreshLoadSignals();
  document.querySelectorAll('.habit-receipt [data-a="receiptSignal"]').forEach(function(button){
    var value=receiptSignalLabel(findHabit(button.dataset.id),button.dataset.v);
    if(!value)button.remove();
    else if(value!==button.textContent)button.textContent=value;
  });
  document.querySelectorAll('[data-habit-signals]').forEach(function(el){
    var value=habitSignalsLeft(findHabit(el.dataset.habitSignals));
    if(el.textContent!==value)el.textContent=value;
  });
  if(UI.view==='archive'||UI.sheet?.type==='habit')document.querySelectorAll('[data-restore-preview]').forEach(function(label){
    var h=findHabit(label.dataset.restorePreview);
    if(!h?.finished||h.owner!==ME)return;
    var text=archiveHabitInfo(h);
    if(label.textContent!==text)label.textContent=text;
  });
  if(UI.habitPaused&&UI.view==='habits')document.querySelectorAll('#habit-results [data-a="habitResume"]').forEach(function(button){
    var h=findHabit(button.dataset.id),label=button.closest('[data-habit-row]').querySelector('[data-resume-preview]');
    if(!h||!h.paused||button.dataset.rev!==(h.updated_at||''))return;
    var preview=resumePreview(h);
    if(preview!=null&&label.textContent!==preview)label.textContent=preview;
  });
  var el=document.getElementById('habit-schedule-hint'),s=UI.sheet;
  var draft=document.querySelector('#sheet [data-week-draft]');
  if(draft&&s?.weekSignal&&s.loadDay===T()){
    var html=weekSignalDraft(s);
    if(draft.innerHTML!==html&&(draft===document.activeElement||!draft.contains(document.activeElement)))draft.innerHTML=html;
  }
  if(!el||!s||!['habit','habit-edit'].includes(s.type))return;
  var editing=s.type==='habit-edit',d=editing?s:findHabit(s.id);
  var slots=[],text=d?habitScheduleText(d,editing,slots):'';
  if(el.textContent!==text)el.textContent=text;
  var box=document.getElementById('habit-signal-list');
  if(box){
    var html=habitSignalList(slots);
    if(box.innerHTML!==html){
      var active=document.activeElement,restore=box.contains(active);
      box.innerHTML=html;
      if(restore){
        var target=Array.from(box.querySelectorAll('button,[data-signal-at]')).find(function(item){
          return active.dataset.signalAt?item.dataset.signalAt===active.dataset.signalAt:item.dataset.a===active.dataset.a;
        })||box.querySelector('button')||el;
        if(target===el)el.tabIndex=-1;
        target.focus({preventScroll:true});
      }
    }
  }
}
function habitQuietHint(id,times,editing){
  if(hasMedicalSchedule(id))return '';
  var quiet=times.filter(quietMinute);if(!quiet.length)return '';
  return '<p class="gh habit-quiet" role="status"><b>Тихие часы: '+esc(quiet.join(', '))+'</b>. Для обычных привычек эти сигналы пропускаются.</p>'+
    (editing?'<div class="chips">'+quiet.map(function(time){
      return '<button type="button" class="chip" data-a="replaceQuietHabit" data-v="'+esc(time)+'">Изменить '+esc(time)+'</button>';
    }).join('')+'</div>':'');
}
function habitNameKey(value){
  return String(value||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
}
function habitMatches(s){
  if(!s||s.type!=='habit-edit'||s.id)return [];
  var name=habitNameKey(s.name);
  if(!name)return [];
  var matches=D.habits.filter(function(h){
    return h.owner===ME&&h.id!==s._newId&&habitNameKey(h.name)===name;
  });
  var current=matches.filter(function(h){return !h.finished;});
  return current.length?current:matches;
}
function recentHabitMark(h){
  var today=T(),first=habitHistoryStart(today);
  return Object.keys(D.marks[h.id]||{}).reduce(function(latest,day){
    return day>latest&&day>=first&&day<=today&&asDay(day)&&observedHabitCount(h,day)>0?day:latest;
  },'');
}
function habitMatchKey(s,rows){
  return JSON.stringify([habitNameKey(s.name),rows.map(function(h){return [h.id,h.updated_at,h.finished,h.paused,h.target,h.days];})]);
}
function refreshHabitMatches(s){
  var box=document.getElementById('habit-matches');
  if(!box||UI.sheet!==s)return;
  var rows=habitMatches(s),save=document.querySelector('#sheet [data-a="saveHabit"]');
  if(save)save.textContent=rows.length?'Проверить совпадения':'Создать привычку';
  if(!rows.length){box.innerHTML='';return;}
  var archived=!!rows[0].finished;
  box.innerHTML='<p class="gh" role="status">'+(archived?
    'В архиве есть такое название. Посмотри историю перед возвратом. Настройки из черновика не заменят прежние.':
    'Такое название уже есть. Можно продолжить привычку с её историей.')+'</p>'+
    rows.map(function(h){
      var mark=archived&&recentHabitMark(h);
      return '<button type="button" class="btn2" data-a="habitMatchOpen" data-id="'+esc(h.id)+'" data-source="'+(archived?'archive':'current')+'">'+
        (archived?'В архиве: ':'Открыть: ')+esc(h.name)+' · '+(h.paused?'на паузе · ':'')+esc(daysText(h))+' · '+tgt(h)+' в день'+
        (mark?' · отметка за '+esc(deadlineDate(mark)):'')+'</button>';
    }).join('')+
    '<button type="button" class="link" data-a="habitSeparate" data-v="'+esc(habitMatchKey(s,rows))+'">Создать отдельную привычку</button>';
}
function returnHabitPace(editor){
  if(editor?.type!=='habit-edit'||editor!==UI.sheet||editor.back?.type!=='habit'||editor.back.id!==editor.id)return false;
  UI.sheet=editor.back;window.SITENAV?.returning();render();
  var target=document.querySelector('#sheet [data-a="habitPaceEdit"]')||document.getElementById('habit-week-date');
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  return true;
}
function focusHabitPace(key,day){
  if(UI.sheet?.type!=='habit-edit')return;
  var preview=document.querySelector('#sheet [data-habit-pace]');
  var target=document.querySelector(key==='hday'?'#sheet [data-a="hday"][data-v="'+Number(day)+'"]':'#sheet [data-k="'+key+'"].on');
  if(!target||!preview)return;
  target.focus({preventScroll:true});
  preview.scrollIntoView?.({block:'nearest'});
  target.scrollIntoView?.({block:'nearest'});
}
function habitPaceAllowed(h){
  return !!h&&h.owner===ME&&!h.finished&&!h.paused&&window.WELL?.plansReady?.()&&
    !WELL.plans().some(function(p){return p.habit_id===h.id;});
}
function habitPaceImpact(d,saved,dates,old,today){
  var week=habitLoadWeek(listedHabits(),today);
  if(!week||d.updated_at!==saved.updated_at)return '<p class="gh">Общий план изменился. Открой привычку заново для сравнения.</p>';
  var changes=[],dayNote='',peak=0,total=0;
  week.days.forEach(function(row){
    var before=old.includes(row.day)?tgt(saved):0,after=dates.includes(row.day)?tgt(d):0;
    var n=row.total-before+after;
    total+=n;peak=Math.max(peak,n);
    if(before===after)return;
    changes.push('<li>'+esc(fmtDM(row.day))+' · '+row.total+' → '+n+'</li>');
    if(row.day===today){
      var known=habitMarkKnown(saved,today),count=observedHabitCount(saved,today);
      dayNote=!after?'Сегодня повторов в плане не будет.':!known?'Отметки за сегодня не загружены.':
        'Сегодня записано: '+count+'. '+(count>=after?'По новому плану этого достаточно.':'По новому плану останется: '+(after-count)+'.');
    }
  });
  if(!changes.length)return '';
  return (dayNote?'<p class="gh" data-pace-today>'+esc(dayNote)+'</p>':'')+
    '<details class="day-estimates" id="habit-pace-impact"'+(d.impactOpen?' open':'')+'><summary>Общий план: '+week.total+' → '+total+' за 7 дней</summary>'+
    '<p class="gh">Повторы всех личных привычек без пауз и отдельных расписаний. Максимум за день: '+peak+'. Изменятся:</p>'+
    '<ul>'+changes.join('')+'</ul></details>';
}
function habitPace(d,editing){
  var saved=editing?(d.id?findHabit(d.id):null):d;
  if((!editing||d.id)&&!habitPaceAllowed(saved))return '';
  var today=T(),end=addDays(today,6),days=editing?(d.dmode==='wk'?[0,1,2,3,4]:d.dmode==='all'?[]:d.days):d.days;
  if(editing&&d.dmode==='pick'&&!days.length)return '<p class="gh" data-habit-pace role="status">Выбери дни для расчёта плана.</p>';
  var next={days:days,target:d.target},dates=[],old=[];
  for(var i=0;i<7;i++){
    var date=addDays(today,i);
    if(saved?.started_on&&date<saved.started_on)continue;
    if(sched(next,date))dates.push(date);
    if(saved&&sched(saved,date))old.push(date);
  }
  var total=dates.length*tgt(next),before=saved?old.length*tgt(saved):0;
  var changed=editing&&saved&&(tgt(next)!==tgt(saved)||dates.join()!==old.join());
  var label=fmtDM(today)+' — '+fmtDM(end)+' · план на 7 дней';
  var info=dates.length?'Дней: '+dates.length+' × '+tgt(next)+' · всего '+total+' '+plural(total,'повтор','повтора','повторов')+'.':'В эти дни повторов нет.';
  if(changed){
    info+=' '+(before===total?'Общее число повторов не изменится.':'Было: '+before+' · '+(total<before?'меньше':'больше')+' на '+Math.abs(before-total)+'.');
    info+=' Отметки сохранятся.';
  }
  return '<div class="habit-resume" data-habit-pace><div role="status"><b>'+esc(label)+'</b><br>'+esc(info)+'</div>'+
    (changed?habitPaceImpact(d,saved,dates,old,today):'')+
    (editing?(changed?'<button type="button" class="btn2" data-a="habitPaceReset" data-id="'+esc(saved.id)+'">Вернуть дни и повторы</button>':''):
    '<button type="button" class="btn2" data-a="habitPaceEdit" data-id="'+esc(saved.id)+'">Изменить темп</button>')+'</div>';
}
function habitForm(d){
  var h=d._draft&&!d.id?'<div class="sum"><span>Черновик привычки восстановлен</span><button class="link" data-a="habitDraftClear">Начать заново</button></div>':'';
  h+=FORMUI.line('class="fld" id="d-name" placeholder="Название привычки" aria-label="Название"',d.name);
  if(!d.id)h+='<div id="habit-draft-warning" hidden><p class="gh" role="alert"></p><div id="habit-draft-versions"></div><button type="button" class="link" data-a="habitDraftLeave">Закрыть без сохранения изменений</button></div><div id="habit-matches"></div>';
  h+='<div><div class="gl">Значок</div><div class="icons">'+HICONS.map(function(n){return '<button class="'+(n===d.icon?'on':'')+'" data-a="set" data-k="icon" data-v="'+n+'" aria-label="Значок '+n+'">'+I(n)+'</button>';}).join('')+'</div></div>';
  h+='<div><div class="gl">Цвет</div>'+colorChips(d.color,'color',COLORS)+'</div>';
  h+=chips('Сколько раз в день',[1,2,3,4,5,8,10].map(function(x){return[x,x+' '+plural(x,'раз','раза','раз')];}),d.target,'target','',customChip('target',d.target,[1,2,3,4,5,8,10],'раз'));
  h+=chips('Дни',[['all','Каждый день'],['wk','По будням'],['pick','Выбрать']],d.dmode,'dmode');
  if(d.dmode==='pick')h+=wdChips(d.days,'hday','Какие дни');
  h+=habitPace(d,true);
  if(d.weekSignal)h+='<div data-week-draft tabindex="-1">'+weekSignalDraft(d)+'</div>';
  var ht=reminderTimes(d.times||[]),pre=['08:00','09:00','12:00','15:00','20:00','21:00'];
  h+='<div><div class="gl">Напоминать в</div><div class="chips">'+pre.concat(ht.filter(function(x){return pre.indexOf(x)<0;})).sort().map(function(x){var on=ht.indexOf(x)>=0;return '<button class="chip'+(on?' on':'')+'" data-a="htime" data-v="'+esc(x)+'" aria-pressed="'+on+'">'+esc(x)+'</button>';}).join('')+timeField('h_add','','своё: 7:30')+'</div><div class="gh">'+(ht.length?'Можно выбрать несколько времён. После выполнения плана на день следующие сигналы не придут.':'Без напоминаний, пока не выберешь время.')+'</div></div>';
  h+=habitQuietHint(d.id,ht,true)+(ht.length?habitScheduleHint(d,true):'')+'<div data-signal-review>'+draftCollisionView(d)+'</div>';
  if(ht.length)h+=chips('Повторять, пока не отмечу',[0,15,30,60,120].map(function(x){return[x,x?(x<60?x+' мин':(x/60)+' ч'):'Нет'];}),+d.remind_every||0,'remind_every','Интервал отсчитывается от первого выбранного времени до выполнения плана на день.',customChip('remind_every',+d.remind_every||0,[0,15,30,60,120],'мин'));
  return h;
}
function habitWeekDay(s,t){
  var day=s.historyDay;
  if(!asDay(day)||day>=t)return t;
  return day<habitHistoryStart(t)?habitHistoryStart(t):day;
}
function earlierHabitRecord(h,mon,today){
  if(!h||h.owner!==ME)return '';
  var first=habitHistoryStart(today),last='';
  Object.keys(D.marks[h.id]||{}).forEach(function(day){
    if(day>=first&&day<mon&&day>last&&asDay(day)&&observedHabitCount(h,day))last=day;
  });
  return last;
}
function showHabitWeek(s,day){
  if(UI.sheet!==s||s?.type!=='habit'||!asDay(day)||day>T()||day<habitHistoryStart(T()))return;
  s.historyDay=day===T()?null:day;
  renderSheet();
}
function habitWeekObservations(h,s,mon,today){
  if(h.owner!==ME||!window.MIND?.periodRecords)return '';
  var end=addDays(mon,6),history=window.MIND.periodRecords(mon,end>today?today:end,h.id);
  var rows=history.rows.filter(function(r){return r.habit===h.id;});
  if(!rows.length&&!history.partial)return '';
  var titles=new Map((window.GROWTH?.data()?.goals||[]).filter(function(g){return g.owner===ME;}).map(function(g){return [g.id,g.title];}));
  var labels={full:'Обычный шаг',small:'Минимум',rest:'Отдых / без действия'};
  rows.sort(function(a,b){return b.day.localeCompare(a.day);});
  var summary=['full','small','rest'].map(function(mark){
    var n=rows.filter(function(r){return r.mark===mark;}).length;
    return n?labels[mark]+': '+n:'';
  }).filter(Boolean).join(' · ');
  return '<details class="day-estimates" id="habit-observations"'+(s.observationsOpen?' open':'')+'><summary>Недельные проверки · '+(summary||'неполные данные')+'</summary>'+
    '<p class="gh">Записи на этом устройстве за выбранную неделю. Ведутся отдельно от счётчика привычки.</p>'+
    (history.partial?'<p class="gh" role="status">Не все записи удалось прочитать.</p>':'')+
    rows.map(function(r){
      return '<p class="habit-resume"><b>'+esc(r.day===today?'Сегодня':fmtDM(r.day))+' · '+esc(labels[r.mark])+'</b>'+
        (r.mark!=='rest'&&r.step?' · '+esc(r.step):'')+'<br>'+esc(titles.get(r.goal)||'Цель')+'</p>';
    }).join('')+'</details>';
}
function habitDetail(hb,s){
  var t=T(),base=habitWeekDay(s,t),mon=addDays(base,-dow(base)),first=habitHistoryStart(t);
  var off=diff(mon,addDays(t,-dow(t)));
  s.off=off;
  var state=habitToday(hb,t),c=state.count,known=state.known,disabled=state.plus?'':' disabled';
  var amount=known?(state.status?String(c):c+'/'+tgt(hb)):'?';
  var done=!state.status&&c>=tgt(hb);
  var times=reminderTimes([hb.remind].concat(hb.remind_at||[]));
  var sub=habitCell(hb,t).label,ev=habitEvidence(hb,mon,addDays(mon,6));
  var h='<div class="hdtl" style="--hc:'+esc(hb.color)+';--on-hc:'+onColor(hb.color)+'">'+(hb.finished?'':(base!==t?'<div class="muted">Счётчик за сегодня</div>':'')+'<div class="ctl"><button class="pm" data-a="habMinus" data-id="'+hb.id+'" aria-label="Минус одно"'+(state.minus?'':' disabled')+'>−</button><button class="big'+(done?' done':'')+'" data-a="habPlus" data-id="'+hb.id+'" aria-label="Плюс одно"'+disabled+'>'+I(hb.icon)+'<b>'+amount+'</b></button><button class="pm" data-a="habPlus" data-id="'+hb.id+'" aria-label="Плюс одно"'+disabled+'>+</button></div>')+'<div style="font-size:21px;font-weight:600">'+esc(hb.name)+'</div><div class="muted">'+(hb.finished?'В архиве · отметки сохранены':sub)+'</div></div>';
  if(hb.finished)h+='<p class="hint" data-restore-preview="'+esc(hb.id)+'">'+esc(archiveHabitInfo(hb))+'</p>';
  h+='<div style="--hc:'+esc(hb.color)+';--on-hc:'+onColor(hb.color)+'"><div class="habit-week-nav">'+
    '<button class="iconbtn" data-a="hwk" data-v="-7" aria-label="Прошлая неделя"'+(mon<=first?' disabled':'')+'>'+I('left')+'</button>'+
    '<label><span>Неделя по дате</span><input id="habit-week-date" class="fld" type="date" min="'+first+'" max="'+t+'" value="'+base+'"></label>'+
    '<button class="iconbtn" data-a="hwk" data-v="7" aria-label="Следующая неделя"'+(off>=0?' disabled':'')+'>'+I('right')+'</button></div><div class="hweek">';
  for(var i=0;i<7;i++){var k=addDays(mon,i),cell=habitCell(hb,k);h+='<div><small>'+WD[i]+'</small><button class="'+cell.cls+(cell.cls.indexOf('outside')>=0?' skip':'')+(k===t?' t':'')+'"'+(k===base?' aria-current="date"':'')+' data-a="habDay" data-id="'+hb.id+'" data-v="'+k+'"'+(habitCellEditable(hb,cell)?'':' disabled')+' aria-label="'+esc(fmtLong(k)+' · '+cell.label)+'"><span>'+fromKey(k).getDate()+'</span><small aria-hidden="true">'+cell.mark+'</small></button></div>';}
  h+='</div></div>';
  if(base!==t)h+='<div class="habit-week-info"><span role="status">'+esc(fmtDM(base))+' · '+esc(habitCell(hb,base).label)+'</span><button class="btn2" data-a="hwk" data-v="today">Сегодня</button></div>';
  var earlier=earlierHabitRecord(hb,mon,t);
  if(earlier&&earlier<addDays(mon,-7))h+='<button type="button" class="link" data-a="habitEarlier" data-id="'+esc(hb.id)+'" data-v="'+earlier+'">К более ранней отметке · '+esc(deadlineDate(earlier))+'</button>';
  if(base===t)h+=habitReturnPanel(hb,s);
  h+=habitWeekObservations(hb,s,mon,t);
  h+=goalOriginView('habit',hb);
  if(ev.days){
    var observed=ev.unknown&&!ev.marked&&!ev.unrecorded?'—':String(ev.marked);
    var amount=observed==='—'?'—':String(ev.amount);
    h+='<p class="hint">Записи за завершённые дни выбранной недели · '+esc(fmtDM(ev.start))+' — '+esc(fmtDM(ev.end))+'. Исторические отметки не сравниваются с текущим планом.</p>'+
      '<div class="stats"><div><b>'+observed+'</b><small>Дней с отметками</small></div><div><b>'+amount+'</b><small>Действий записано</small></div><div><b>'+ev.unknown+'</b><small>Дней с неполными данными</small></div></div>';
  }else h+='<p class="hint">В выбранной неделе пока нет завершённых дней с начала привычки.</p>';
  h+=habitPace(hb,false);
  h+='<div class="fields"><div class="fr">'+I('bell')+'<span>Напоминание</span><b style="font-weight:500">'+(times.length?esc(times.join(', '))+(hb.remind_every?' · повтор от '+esc(times[0])+' каждые '+esc(hb.remind_every)+' мин':''):'нет')+'</b></div><div class="fr">'+I('cal')+'<span>Дни</span><b style="font-weight:500">'+daysText(hb)+'</b></div><div class="fr">'+I('star')+'<span>В день</span><b style="font-weight:500">'+tgt(hb)+' '+plural(tgt(hb),'раз','раза','раз')+'</b></div></div>';
  if(hb.paused&&!hb.finished&&times.length&&!hasMedicalSchedule(hb.id))return h+'<p class="gh" role="status">Привычка на паузе. Расписание сохранено, напоминания приостановлены.</p>';
  return h+(hb.finished?'':habitQuietHint(hb.id,times)+habitScheduleHint(hb,false));
}
async function createListOnce(s,fields,owner,epoch){
  var id=s.projectId||(s.projectId=crypto.randomUUID()),row;
  try{row=await q(sb.from('lists').insert(Object.assign({id:id,owner:owner},fields)).select().single());}
  catch(error){
    if(!currentSession(owner,epoch))return;
    row=await q(sb.from('lists').select('*').eq('id',id).eq('owner',owner).maybeSingle());
  }
  if(!row||row.owner!==owner||row.id!==id)throw Error('Не удалось подтвердить создание списка. Повтори попытку.');
  if(row.name!==fields.name||!!row.hidden!==fields.hidden||row.color!==fields.color)
    throw Error('Список уже создан с другими настройками. Открой его в разделе «Списки».');
  return row;
}
function listForm(d){
  var h=FORMUI.line('class="fld" id="d-lname" placeholder="Название списка" aria-label="Название списка"',d.name);
  h+='<div><div class="gl">Цвет</div>'+colorChips(d.color,'color',LCOLORS)+'</div>';
  if(d.onProjectCreated)return h+'<p class="gh">Будет создан личный список. Связь с этапом появится после сохранения цели.</p>';
  h+=chips('Показывать',[['0','Во «Все»'],['1','Скрытый список']],d.hidden?'1':'0','hidden','Задачи скрытого списка видны, только когда открываешь сам список. Удобно для фильмов, книг, идей.');
  var ow=!d.id||d.owner===ME;
  if(others().length){
    if(ow)h+='<div><div class="gl">Общий доступ</div><div class="chips">'+others().map(function(p){var on=d.members.indexOf(p.id)>=0;return '<button class="chip'+(on?' on':'')+'" data-a="member" data-v="'+p.id+'">'+I('users')+esc(p.name||p.email)+'</button>';}).join('')+'</div><div class="gh">Отмеченные люди увидят этот список и смогут добавлять и отмечать задачи.</div></div>';
    else h+='<div class="gh">Это общий список, его владелец: '+esc(pname(d.owner))+'.</div>';
  }
  return h;
}
// Проверяем явно заданные часы, а не историю отправок или расчётные повторы.
function personalReminderRows(onlyDay,checkLater){
  var counts=checkLater?new Map():null;
  function collect(slots,next){
    if(counts)slots.forEach(function(slot){
      var group=counts.get(slot.time);
      if(!group)counts.set(slot.time,group={n:0,later:false});
      group.n++;
      if(next?.time!==slot.time)group.later=true;
    });
    return onlyDay?slots:[next];
  }
  var rows=[],ready=!!window.WELL?.plansReady?.(),unknown=false;
  function add(kind,id,title,slot){
    if(!slot?.day)return;
    rows.push({kind:kind,id:id,title:title,day:slot.day,time:slot.time,repeat:slot.repeat});
  }
  myTasks().forEach(function(t){
    if(t.owner!==ME||t.assignee||t.due_date&&!asDay(t.due_date)||t.list_id&&(!listOf(t)||hiddenTask(t)||isShared(listOf(t))))return;
    var slots=onlyDay||counts?[]:null,next=taskNextSlot(t,slots,onlyDay);
    collect(slots,next).forEach(function(slot){add('task',t.id,t.title,slot);});
  });
  if(ready){
    var reserved=new Set(WELL.plans().map(function(p){return p.habit_id;}));
    listedHabits().forEach(function(h){
      if(h.paused||reserved.has(h.id))return;
      var times=reminderTimes([h.remind].concat(h.remind_at||[]));
      if(!times.length)return;
      var slots=onlyDay||counts?[]:null,next=habitNextSlot(h,times,true,slots,null,false,onlyDay);
      if(next?.unknown)unknown=true;
      collect(slots,next).forEach(function(slot){add('habit',h.id,h.name,slot);});
    });
  }
  rows.sort(function(a,b){return a.day.localeCompare(b.day)||a.time.localeCompare(b.time)||String(a.title).localeCompare(String(b.title),'ru');});
  for(var i=0,end;i<rows.length;i=end){
    end=i+1;
    while(end<rows.length&&rows[end].day===rows[i].day&&rows[end].time===rows[i].time)end++;
    if(end-i<2)continue;
    for(var k=i;k<end;k++){
      var other=rows[k===i?i+1:i];
      rows[k].conflict=(other.kind==='habit'?'привычка':'задача')+' «'+other.title+'»'+(end-i>2?' и ещё '+(end-i-2):'');
    }
  }
  var later=counts?Array.from(counts.keys()).filter(function(time){
    var g=counts.get(time);return g.n>1&&g.later;
  }).sort():[];
  return {rows:rows,partial:!ready||unknown,later:later};
}
// The APK reports a server snapshot, not delivery of an individual notification.
var reminderSyncJob=null,previousNativeSnapshot=null;
function supportsReminderSync(ns){
  return !!(ns&&typeof ns.refresh==='function'&&(ns.background?.supported===true||ns.widget==='Нет связи; показаны последние данные'));
}
function reminderSyncInfo(s,ns){
  var snapshot=ns.background!==previousNativeSnapshot?ns.background:null;
  var at=snapshot?.lastSync,stamp='';
  if(Number.isSafeInteger(at)&&at>0&&at<=Date.now()){
    var date=new Date(at),day=keyOf(date);
    stamp=(day===T()?'сегодня':day===addDays(T(),-1)?'вчера':fmtDM(day)+' '+date.getFullYear())+' в '+pad(date.getHours())+':'+pad(date.getMinutes());
  }
  var busy=!!reminderSyncJob;
  var failed=!!snapshot?.error||ns.widget==='Нет связи; показаны последние данные';
  var unconfirmed=s.syncAttempt&&s.syncAttempt.snapshot===snapshot&&!s.syncAttempt.confirmed;
  var text=busy?'Обновляю расписание и виджет…':failed?'Не удалось обновить расписание. Проверь подключение.':
    unconfirmed?'Обновление пока не подтверждено.':'';
  if(stamp)text+=(text?' ':'')+'Последнее успешное обновление: '+stamp+'.';
  else if(!busy)text+=(text?' ':'')+'Нет подтверждённого времени обновления.';
  if(!busy&&(failed||unconfirmed))text+=' На телефоне может остаться прежний план.';
  return {text:text,busy:busy,button:busy?'Обновляю…':failed||unconfirmed?'Повторить обновление':'Обновить расписание и виджет'};
}
function reminderSyncCard(s){
  var ns=window.NATIVE;
  if(!supportsReminderSync(ns))return '';
  var info=reminderSyncInfo(s,ns);
  return '<div class="rulebox" id="reminder-sync"><b>Расписание на телефоне</b>'+
    '<div class="gh" role="status">'+esc(info.text)+'</div><div class="gh">Обновление не подтверждает доставку уведомлений.</div>'+
    '<button type="button" class="btn2" data-a="reminderSyncNow"'+(info.busy?' disabled':'')+'>'+info.button+'</button></div>';
}
function paintReminderSync(){
  var box=document.getElementById('reminder-sync'),s=UI.sheet,ns=window.NATIVE;
  if(s?.type!=='settings'||!supportsReminderSync(ns))return;
  if(!box){
    var host=document.getElementById('reminder-sync-host');if(!host)return;
    document.getElementById('legacy-native-status')?.remove();
    host.innerHTML=reminderSyncCard(s);return;
  }
  var info=reminderSyncInfo(s,ns),label=box.querySelector('[role="status"]'),button=box.querySelector('button');
  if(label.textContent!==info.text)label.textContent=info.text;
  if(button.textContent!==info.button)button.textContent=info.button;
  if(button.disabled!==info.busy)button.disabled=info.busy;
}
async function requestReminderSync(v,id,el){
  var ns=window.NATIVE,s=UI.sheet,owner=ME,epoch=sessionEpoch;
  if(!owner||reminderSyncJob||s?.type!=='settings'||!el?.isConnected||!supportsReminderSync(ns)||document.hidden)return;
  var job=reminderSyncJob={};paintReminderSync();
  var result;
  try{result=await ns.refresh();}catch(e){/* Never display native errors or connection details. */}
  finally{
    if(reminderSyncJob===job){
      reminderSyncJob=null;
      if(currentSession(owner,epoch)&&window.NATIVE===ns&&UI.sheet===s){
        s.syncAttempt={snapshot:ns.background===previousNativeSnapshot?null:ns.background,
          confirmed:!!(result?.supported&&result.lastSync&&!result.error&&!result.deferred&&result===ns.background)};
        paintReminderSync();refreshReminderPanel(true);
      }
    }
  }
}
function signalReviewDay(d){
  var parent=quietParents.get(d),day=parent?.owner===ME&&parent.reminder&&parent.sheet.signalDay;
  return day>T()?day:T();
}
function draftSlots(d,day){
  day=day||signalReviewDay(d);
  var habit=d.type==='habit-edit',slots=[];
  if(habit){
    if(!window.WELL?.plansReady?.()||d.id&&WELL.plans().some(function(p){return p.habit_id===d.id;})||
       d.dmode==='pick'&&!d.days.length)return;
    var saved=d.id&&findHabit(d.id);
    if(d.id&&!saved)return;
    var value=Object.assign({},saved||{},d,{days:d.dmode==='wk'?[0,1,2,3,4]:d.dmode==='all'?[]:d.days});
    habitNextSlot(value,d.times||[],true,slots,null,false,day);
  }else{
    if(d.type!=='task-edit'||d.owner&&d.owner!==ME||d.assignee||d.list_id&&(!listOf(d)||hiddenTask(d)||isShared(listOf(d))))return;
    taskNextSlot(d,slots,day);
  }
  return slots;
}
function draftCollision(d,slots,schedule){
  var kind=d.type==='habit-edit'?'habit':'task';
  slots=slots||draftSlots(d);
  if(!slots?.length)return;
  var occupied=new Map(),hits=[];
  (schedule||personalReminderRows(signalReviewDay(d))).rows.forEach(function(r){
    if(r.kind===kind&&r.id===d.id)return;
    if(!occupied.has(r.time))occupied.set(r.time,[]);
    occupied.get(r.time).push(r);
  });
  slots.forEach(function(slot){
    var others=occupied.get(slot.time);
    if(others)hits.push({slot:slot,others:others,occupied:occupied,slots:slots});
  });
  return hits;
}
function shiftDraftSignal(s,from,to){
  var habit=s.type==='habit-edit',field=habit?'times':'remind_at',epoch=sessionEpoch;
  var before=reminderTimes(s[field]||[]),after=before.map(function(x){return x===from?to:x;}).sort();
  if(!before.includes(from)||before.includes(to))return;
  function schedule(){
    return JSON.stringify([s[field],s.remind_every,s.remind_times,s.due_date,s.due_time,s.recur,s.dmode,s.days]);
  }
  function show(time){
    if(!s.id)saveDraft(true);
    renderSheet();
    var chip=document.querySelector('#sheet [data-a="'+(habit?'htime':'remAtDel')+'"][data-v="'+time+'"]');
    chip?.focus({preventScroll:true});chip?.scrollIntoView?.({block:'nearest'});
  }
  s[field]=after;
  if(!habit)s.tpl=null;
  var guard=schedule();
  show(to);
  toast('В черновике: '+from+' → '+to+'. Проверь и сохрани.',function(){
    if(epoch!==sessionEpoch||UI.sheet!==s||taskSaving.has(s)||TP)return;
    if(guard!==schedule()||habit&&hasMedicalSchedule(s.id)){
      toast('Расписание уже изменилось. Оставил новый выбор.');return;
    }
    s[field]=before;show(from);
  });
}
function signalShift(d,hit){
  if(!hit||hit.slot.repeat)return;
  var habit=d.type==='habit-edit',from=hit.slot.time,times=reminderTimes((habit?d.times:d.remind_at)||[]);
  if(!times.includes(from))return;
  if(habit){
    if(+d.remind_every)return;
  }else{
    if(d.type!=='task-edit'||d.due_date!==hit.slot.day||d.recur&&d.recur!=='none')return;
    var main=String(d.due_time||'').slice(0,5);
    if(taskSlots(main,+d.remind_every||0,+d.remind_times||0,[]).allowed.includes(from))return;
  }
  var next=times[times.indexOf(from)+1];
  var start=clockMinutes(from);
  for(var n=start+5;n<=start+30&&n<1440;n+=5){
    var to=minuteClock(n);
    if(next&&to>=next)return;
    if(!quietMinute(to)&&!hit.occupied.has(to)&&!hit.slots.some(function(x){return x.time===to;}))return {from:from,to:to};
  }
}
var collisionLimits=new WeakMap();
function reducedSignalOptions(d,slots){
  var interval=Number(d.remind_every);
  if(!Number.isInteger(interval)||interval<1||!slots?.some(function(s){return s.repeat;}))return null;
  var habit=d.type==='habit-edit',options=[],fixed=slots.filter(function(s){return !s.repeat;}).length;
  function option(minutes){
    var changed=draftSlots(Object.assign({},d,{remind_every:minutes}),signalReviewDay(d));
    if(!changed||changed.length>=slots.length)return;
    options.push({minutes:minutes,count:changed.length,next:changed[0]?.time||''});
  }
  // Multiples of an uncapped interval only remove slots. A capped series
  // would also introduce later signals, so leave that choice to the editor.
  if((habit||!Number(d.remind_times))&&interval<=360)option(interval*2);
  option(0);
  if(options.length===2&&options[0].count===options[1].count)options.shift();
  if(!options.length)return null;
  var guard=JSON.stringify([T(),signalReviewDay(d),interval,d.remind_times,d.due_date,d.due_time,d.remind_at,d.times,d.days,d.dmode,
    d.recur,d.target,slots.length,fixed,slots[0].time,options]);
  return {guard:guard,options:options,fixed:fixed};
}
var repeatReviews=new WeakSet();
function repeatPreviewView(d,slots){
  var p=reducedSignalOptions(d,slots);if(!p)return '';
  var note=d.type==='habit-edit'?'Изменится расписание во все дни привычки.':
    d.due_date<T()?'Без повторов напоминания о прошлом плане прекратятся.':
    !+d.remind_times?'Без повторов сигналы после дня плана прекратятся.':'Количество заданных повторов ограничено.';
  var open=repeatReviews.has(d),day=signalReviewDay(d),date=day>T()?esc(deadlineDate(day)):'';
  return '<div class="gh" data-repeat-preview="'+esc(p.guard)+'"><button type="button" class="link" data-a="repeatOptions" aria-expanded="'+open+'">'+
    (open?'Скрыть варианты':'Сократить повторы')+' · '+(date||'до конца дня')+': '+slots.length+', повторов: '+(slots.length-p.fixed)+'</button>'+
    (open?'<p>'+note+' Заданные часы сохранятся. Изменения — после сохранения.</p>'+
    '<div class="growth-actions">'+p.options.map(function(o){
      return '<button type="button" class="btn2" data-a="reduceSignals" data-v="'+o.minutes+'">'+
        (o.minutes?'Каждые '+o.minutes+' мин':'Без повторов')+' · '+(date||'сегодня')+' останется '+o.count+(o.next?' · ближайший в '+o.next:'')+'</button>';
    }).join('')+'</div>':'')+'</div>';
}
function reduceSignals(v,id,el){
  var d=UI.sheet,box=el?.closest('[data-repeat-preview]');
  if(!d||!el?.isConnected||!box||!box.closest('#sheet [data-signal-review]')||taskSaving.has(d)||TP||staleDayAction())return;
  var p=reducedSignalOptions(d,draftSlots(d));
  if(!p||p.guard!==box.dataset.repeatPreview||!p.options.some(function(o){return String(o.minutes)===v;})){
    renderSheet();toast('Расписание изменилось. Проверь варианты ещё раз.');return;
  }
  var before=d.remind_every,tpl=d.tpl,epoch=sessionEpoch;
  function schedule(){return JSON.stringify([d.remind_every,d.remind_times,d.due_date,d.due_time,d.remind_at,d.times,d.days,d.dmode,d.recur,d.target]);}
  function show(){
    if(!d.id)saveDraft(true);
    renderSheet();
    var focus=document.querySelector('#sheet [data-a="repeatOptions"]')||document.querySelector('#sheet [data-k="remind_every"][data-v="'+d.remind_every+'"]')||
      document.querySelector('#sheet #habit-schedule-hint,#sheet [data-task-forecast]');
    if(focus){if(focus.tagName!=='BUTTON')focus.tabIndex=-1;focus.focus({preventScroll:true});focus.scrollIntoView?.({block:'nearest'});}
  }
  d.remind_every=Number(v);if(d.type==='task-edit')d.tpl=null;
  var guard=schedule();show();
  toast('Интервал изменён в черновике. Проверь и сохрани.',function(){
    if(epoch!==sessionEpoch||UI.sheet!==d||taskSaving.has(d)||TP)return;
    if(guard!==schedule()||!draftSlots(d)){toast('Расписание изменилось. Оставил новый выбор.');return;}
    d.remind_every=before;if(d.type==='task-edit')d.tpl=tpl;show();
  });
}
function hourSpan(hour){return hour+':00–'+hour+':59';}
function signalHourPreview(d,slots,schedule,hour){
  var kind=d.type==='habit-edit'?'habit':'task',before=0,others=0;
  schedule.rows.forEach(function(r){
    if(r.time.slice(0,2)!==hour)return;
    before++;
    if(r.kind!==kind||r.id!==d.id)others++;
  });
  var after=others+slots.filter(function(r){return r.time.slice(0,2)===hour;}).length;
  return '<p class="gh" data-hour-preview role="status">'+hourSpan(hour)+' · '+(signalReviewDay(d)===T()?'предстоящие сигналы':'сигналы')+
    ', без фильтров: '+before+' → '+after+' после сохранения.'+(schedule.partial?' Данные неполные.':'')+'</p>';
}
function draftCollisionView(d){
  var slots=draftSlots(d),preview=repeatPreviewView(d,slots);
  var day=signalReviewDay(d),date=day>T()?esc(deadlineDate(day)):'',parent=quietParents.get(d);
  var hour=parent?.owner===ME&&parent.reminder&&parent.sheet.signalDay===day&&parent.sheet.signalHour;
  var schedule=hour&&slots&&personalReminderRows(day),hits=slots&&draftCollision(d,slots,schedule);
  if(schedule)preview=signalHourPreview(d,slots,schedule,hour)+preview;
  if(date&&slots)preview='<p class="gh" data-signal-date-note role="status">Прогноз на '+date+' · сигналов: '+slots.length+'. Изменения вступят в силу после сохранения.</p>'+preview;
  if(!hits?.length)return preview;
  var limit=collisionLimits.get(d)||1,left=hits.length-limit;
  return preview+hits.slice(0,limit).map(function(hit){
    var move=signalShift(d,hit),names=hit.others.map(function(r){return '«'+esc(r.title)+'»';});
    return '<div data-collision="'+hit.slot.time+'" data-day="'+day+'" tabindex="-1"><p class="gh" role="status">'+(date||'Сегодня')+' в '+esc(hit.slot.time)+
      (hit.slot.repeat?' (повтор)':'')+' также запланировано '+(names.length===1?'напоминание: ':'напоминаний: '+names.length+' · ')+
      names.slice(0,3).join(', ')+(names.length>3?' и ещё '+(names.length-3):'')+'.</p>'+
      (move?'<button type="button" class="btn2" data-a="signalShift" data-v="'+move.from+'-'+move.to+'">'+
        (d.type==='habit-edit'?'На все дни привычки: '+move.from+' → ':'Сдвинуть доп. сигнал на ')+move.to+'</button>':'')+'</div>';
  }).join('')+(left>0?'<button type="button" class="link" data-a="collisionMore">Ещё совпадения · '+left+'</button>':'')+
    (hits.length>1&&limit>1?'<button type="button" class="link" data-a="collisionLess">Свернуть совпадения</button>':'');
}
function reminderPanel(s){
  var h='<button type="button" class="btn2" id="reminder-summary" data-a="reminderToggle" aria-expanded="'+!!s.reminderOpen+'">Ближайшие напоминания</button>';
  if(!s.reminderOpen)return h;

  h+='<p class="gh">Личные задачи и обычные привычки. Тихие часы учтены. Это расписание, не проверка доставки. Нажми, чтобы изменить.</p>';
  return h+'<input class="fld" type="search" autocomplete="off" id="reminder-find" aria-label="Поиск напоминаний" placeholder="Название или время" value="'+esc(s.reminderQuery||'')+'"><div class="reminder-review" id="reminder-results">'+reminderResults(s)+'</div>';
}
function reminderGroups(rows){
  var groups=new Map();
  rows.forEach(function(r){
    var key=r.kind+':'+r.id;
    if(!groups.has(key))groups.set(key,{first:r,items:[],repeats:0,conflicts:0});
    var g=groups.get(key);
    g.items.push(r);
    if(r.repeat)g.repeats++;
    if(r.conflict)g.conflicts++;
  });
  return Array.from(groups.values()).sort(function(a,b){return b.items.length-a.items.length;});
}
function reminderGroupTimes(g,s){
  if(g.items.length<2&&!g.conflicts)return '';
  var r=g.first,open=s.expandedSignal===r.kind+':'+r.id,limit=s.signalLimit||6;
  var attrs=' data-id="'+esc(r.id)+'" data-v="'+r.kind+'"';
  var label=open?'Скрыть время':'Показать время';
  return '<button type="button" class="link" data-a="signalTimes"'+attrs+' aria-expanded="'+open+'" aria-label="'+label+': '+esc(r.title)+'">'+label+'</button>'+
    (open?'<div class="review-patterns" data-signal-times>'+g.items.slice(0,limit).map(function(item){
      return '<div class="growth-note" tabindex="-1" data-at="'+item.time+'"><b>'+item.time+'</b> · '+
        (item.repeat?'повтор':'задано')+(item.conflict?' · совпадает время: '+esc(item.conflict)+
        ' <button type="button" class="link" data-a="signalMinute" data-v="'+item.time+'" data-day="'+item.day+'">Все в '+item.time+'</button>':'')+'</div>';
    }).join('')+(limit<g.items.length?'<button type="button" class="link" data-a="signalTimesMore"'+attrs+'>Ещё '+Math.min(6,g.items.length-limit)+' · показано '+limit+' из '+g.items.length+'</button>':'')+'</div>':'');
}
function reminderGroupView(rows,limit,s){
  var groups=reminderGroups(rows);
  return '<p class="gh" role="status">В выборке: дел — '+groups.length+', сигналов — '+rows.length+'. Сначала самые частые.</p>'+
    groups.slice(0,limit).map(function(g){
      var r=g.first,kind=r.kind==='habit'?'Привычка':'Задача';
      return '<button type="button" class="btn2 reminder-item" data-a="reminderEdit" data-id="'+esc(r.id)+'" data-v="'+r.kind+'" data-at="'+esc(r.day+'T'+r.time)+'">'+
        '<b>'+esc(r.title)+'</b><span>'+kind+' · сигналов: '+g.items.length+(g.repeats?' · повторов: '+g.repeats:'')+
        (g.conflicts?' · совпадений: '+g.conflicts:'')+'</span><span>'+(g.items.length>1?'С '+r.time+' до '+g.items[g.items.length-1].time:'В '+r.time)+'</span>'+reminderDecision(r)+'</button>'+reminderGroupTimes(g,s);
    }).join('')+(groups.length>limit?'<button type="button" class="btn2" data-a="reminderMore">Ещё дел: '+Math.min(6,groups.length-limit)+' · всего '+groups.length+'</button>':'');
}
function reminderDecision(r){
  return r.decision?'<span>Недельная проверка: '+esc(r.decision)+'. Сигналы не отключены.</span>':'';
}
function signalHours(rows,selected){
  var counts=new Map();
  rows.forEach(function(r){
    var hour=r.time.slice(0,2);
    counts.set(hour,(counts.get(hour)||0)+1);
  });
  if(!selected&&(counts.size<2||rows.length<=6))return '';
  if(selected&&!counts.has(selected))counts.set(selected,0);
  var hours=Array.from(counts.keys()).sort(function(a,b){return counts.get(b)-counts.get(a)||a.localeCompare(b);});
  return '<select class="fld" id="signal-hour" aria-label="Сигналы по часам в выборке, сначала самые частые">'+
    '<option value="">Все часы · сигналов: '+rows.length+'</option>'+hours.map(function(hour){
      return '<option value="'+hour+'"'+(hour===selected?' selected':'')+'>'+hourSpan(hour)+' · '+counts.get(hour)+'</option>';
    }).join('')+'</select>';
}
document.addEventListener('change',function(e){
  var s=UI.sheet,el=e.target;
  if(el.id!=='signal-hour'||!el.isConnected||!el.closest('#reminder-results')||s?.type!=='settings'||
     !s.reminderOpen||!s.signalDay||s.signalMinute||staleDayAction())return;
  if(el.value&&!/^(?:[01][0-9]|2[0-3])$/.test(el.value))return;
  s.signalHour=el.value;s.expandedSignal=null;s.signalLimit=6;s.reminderLimit=6;
  refreshReminderPanel(true);
});
function signalDatePicker(day,count){
  var today=T(),future=day>today;
  return '<div class="growth-actions">'+
    '<button type="button" class="link" data-a="signalDate" data-v="'+(future?today:addDays(today,1))+'">'+(future?'Сегодня':'Завтра')+'</button>'+
    '<label>Дата <input type="date" class="fld" id="signal-date" min="'+today+'" value="'+day+'"></label></div>'+
    '<p class="gh" role="status">'+(future?'По расписанию на '+esc(deadlineDate(day))+': ':'Осталось сегодня: ')+count+
    (future?'. Если дела останутся открытыми. Будущие отметки и новые экземпляры задач не учтены.':'')+'</p>';
}
function setSignalDate(s,day){
  if(s?.type!=='settings'||!s.reminderOpen||!s.signalDay||s.signalMinute||!asDay(day)||day<T()||staleDayAction())return false;
  s.signalDay=day;s.signalHour='';s.reminderLimit=6;s.expandedSignal=null;s.signalLimit=6;
  refreshReminderPanel(true);return true;
}
document.addEventListener('change',function(e){
  if(e.target.id!=='signal-date'||!e.target.isConnected)return;
  if(!setSignalDate(UI.sheet,e.target.value))refreshReminderPanel(true);
});
function reminderResults(s){
  if(s.signalDay&&s.signalDay<T()){s.signalDay=T();s.signalHour='';}
  var data=personalReminderRows(s.signalDay,!s.signalDay&&!s.reminderQuery?.trim()),limit=s.reminderLimit||6;
  var today=T(),choices=habitDecisions(listedHabits());
  data.rows.forEach(function(r){if(r.kind==='habit'&&r.day===today)r.decision=choices.get(r.id);});
  if(s.signalMinute){
    var at=s.signalMinute,items=data.rows.filter(function(r){return r.day===at.day&&r.time===at.time;});
    return '<button type="button" class="btn2" data-a="signalMinuteBack">К списку дел</button>'+
      '<p class="gh" role="status">'+esc(deadlineDate(at.day))+' · '+esc(at.time)+' · без отбора по названию. '+
      (items.length>1?'Сигналов: '+items.length+'.':items.length?'Остался один сигнал.':'Предстоящих сигналов на это время нет.')+
      (data.partial?' Не все данные привычек загружены.':'')+'</p>'+reminderTimeRows(items,at.limit);
  }
  var h='<button type="button" class="btn2" data-a="reminderDay" aria-pressed="'+!!s.signalDay+'">'+(s.signalDay?'Вернуть ближайшие':'Все сигналы сегодня')+'</button>'+
    (s.signalDay?signalDatePicker(s.signalDay,data.rows.length):'<p class="gh">По одному ближайшему сигналу на дело.</p>');
  if(s.signalDay)h+='<button type="button" class="btn2" data-a="reminderGroup" aria-pressed="'+!!s.groupSignals+'">'+(s.groupSignals?'По времени':'По делам')+'</button>';
  var collisions=data.rows.filter(function(r){return r.conflict;});
  if(collisions.length||s.conflictsOnly)h+='<button type="button" class="btn2" data-a="reminderConflicts" aria-pressed="'+!!s.conflictsOnly+'">'+(s.conflictsOnly?(s.repeatsOnly?'Снять отбор совпадений':'Показать все'):'Только совпадения · '+collisions.length)+'</button>';
  if(data.later.length)h+='<button type="button" class="btn2" data-a="laterSignals">Совпадения вне списка ближайших · '+data.later[0]+
    (data.later.length>1?' и ещё '+(data.later.length-1):'')+' · показать за сегодня</button>';
  var source=s.conflictsOnly?collisions:data.rows;
  if(s.signalDay){
    var repeats=source.filter(function(r){return r.repeat;});
    if(repeats.length||s.repeatsOnly)h+='<button type="button" class="btn2" data-a="reminderRepeats" aria-pressed="'+!!s.repeatsOnly+'">'+
      (s.repeatsOnly?'Снять отбор повторов':'Только повторы · '+repeats.length)+'</button>';
    if(s.repeatsOnly)source=repeats;
  }
  var query=(s.reminderQuery||'').trim(),words=query.split(/\s+/);
  var named=words.some(function(word){return /[а-яёa-z]/i.test(word);});
  var rows=source.filter(function(r){
    var item={title:r.title,details:r.kind==='habit'?'Привычка':'Задача'};
    return words.every(function(word){
      if(named&&/^\d+$/.test(word))return String(r.title).split(/\D+/).includes(word);
      return DAYPLAN.match(item,word)||r.time.includes(word);
    });
  });
  var hourEmpty=false;
  if(s.signalDay){
    h+=signalHours(rows,s.signalHour);
    if(s.signalHour&&rows.length){
      rows=rows.filter(function(r){return r.time.slice(0,2)===s.signalHour;});
      hourEmpty=!rows.length;
    }
  }
  if(data.partial)h+='<p class="gh" role="status">Не все данные привычек загружены. Список может быть неполным.</p>';
  if(s.signalDay&&s.repeatsOnly&&!source.length)return h+'<p class="gh" role="status">'+(s.conflictsOnly?'Среди совпадений нет интервальных повторов.':s.signalDay===today?'Сегодня больше нет интервальных повторов.':'В этот день нет интервальных повторов.')+'</p>';
  if(s.conflictsOnly&&!source.length)return h+'<p class="gh" role="status">'+(s.signalDay?(s.signalDay===today?'Среди оставшихся сигналов сегодня':'В этот день'):'Среди ближайших сигналов')+' совпадений нет.</p>';
  if(hourEmpty)return h+'<p class="gh" role="status">В этот час по текущему отбору сигналов нет. Выбери «Все часы».</p>';
  if(source.length&&!rows.length)return h+'<p class="gh" role="status">Ничего не найдено. Измени запрос.</p>';
  if(!rows.length)return h+'<p class="gh">В проверенных расписаниях нет предстоящих сигналов.</p>';
  if(s.signalDay&&s.groupSignals)return h+reminderGroupView(rows,limit,s);
  if(s.reminderQuery?.trim())h+='<p class="gh" role="status">Найдено: '+rows.length+'</p>';
  return h+reminderTimeRows(rows,limit);
}
function reminderTimeRows(rows,limit){
  return rows.slice(0,limit).map(function(r){
    return '<button type="button" class="btn2 reminder-item" data-a="reminderEdit" data-id="'+esc(r.id)+'" data-v="'+r.kind+'" data-at="'+esc(r.day+'T'+r.time)+'"><span>'+
      esc(r.day<=addDays(T(),1)?dayWord(r.day):deadlineDate(r.day))+' · '+esc(r.time)+' · '+(r.kind==='habit'?'Привычка':'Задача')+(r.repeat?' · повтор':'')+
      (r.conflict?' · совпадает время: '+esc(r.conflict):'')+'</span><b>'+esc(r.title)+'</b>'+reminderDecision(r)+'</button>';
  }).join('')+(rows.length>limit?'<button type="button" class="btn2" data-a="reminderMore">Ещё '+Math.min(6,rows.length-limit)+' · всего '+rows.length+'</button>':'');
}
document.addEventListener('input',function(e){
  var s=UI.sheet;
  if(e.target.id!=='reminder-find'||s?.type!=='settings'||!s.reminderOpen)return;
  s.signalMinute=null;s.reminderQuery=e.target.value;s.reminderLimit=6;refreshReminderPanel(true);
});
function reminderAnchor(root,ref){
  return Array.from(root.querySelectorAll('#reminder-panel [data-a]')).find(function(el){
    return el.dataset.a===ref.a&&el.dataset.v===ref.v&&el.dataset.id===ref.id&&(!ref.at||el.dataset.at===ref.at);
  })||root.querySelector('#reminder-summary');
}
function refreshReminderPanel(force){
  var s=UI.sheet,root=document.getElementById('reminder-panel');
  if(!root||s?.type!=='settings'||!force&&(!s.reminderOpen||root.dataset.clock===T()+nowHM()))return;
  var focus=root.contains(document.activeElement)?document.activeElement.dataset:null;
  root.dataset.clock=T()+nowHM();
  var results=root.querySelector('#reminder-results');
  if(s.reminderOpen&&results){
    var picking=document.activeElement.id;
    results.innerHTML=reminderResults(s);
    if(picking==='signal-date'||picking==='signal-hour'){(results.querySelector('#'+picking)||results.querySelector('#signal-date'))?.focus({preventScroll:true});return;}
    if(document.activeElement.id==='reminder-find')return;
  }else root.innerHTML=reminderPanel(s);
  if(focus)reminderAnchor(root,s.signalDay&&!s.groupSignals?focus:{...focus,at:null})?.focus({preventScroll:true});
}
function quietReviewRows(){
  var day=T(),rows=[];
  myTasks().forEach(function(t){
    if(t.owner!==ME||t.done||t.archived_at||['pending','archived','done'].includes(t.status)||
       t.list_id&&(!listOf(t)||hiddenTask(t)||isShared(listOf(t))))return;
    var times=taskQuietTimes(t);
    if(t.due_date&&t.due_date<day){
      if(!(t.remind_every>0&&!t.remind_times))return;
      times=[quietMinute(t.due_time)].filter(Boolean);
    }
    if(times.length)rows.push({kind:'task',id:t.id,title:t.title,times:times});
  });
  if(window.WELL?.plansReady?.()){
    var reserved=new Set(WELL.plans().map(function(p){return p.habit_id;}));
    listedHabits().forEach(function(h){
      if(h.paused||reserved.has(h.id))return;
      var times=reminderTimes([h.remind].concat(h.remind_at||[])).filter(quietMinute);
      if(times.length)rows.push({kind:'habit',id:h.id,title:h.name,times:times});
    });
  }
  return rows.sort(function(a,b){return a.times[0].localeCompare(b.times[0])||String(a.title).localeCompare(String(b.title),'ru');});
}
function quietReview(s){
  if(parseTime(SET.quiet.from)===parseTime(SET.quiet.to))return '<p class="gh">Начало и конец совпадают — тихие часы выключены.</p>';
  var rows=quietReviewRows(),n=rows.length,limit=s.quietLimit||6;
  var note=window.WELL?.plansReady?.()?'':'<p class="gh">Расписания привычек не удалось проверить.</p>';
  if(!n)return note+(s.quietOpen?'<p tabindex="-1" id="quiet-summary" role="status">Больше нет пересечений в проверенных расписаниях.</p>':'');
  return note+'<div class="quiet-review"><button class="btn2" type="button" id="quiet-summary" data-a="quietToggle" aria-expanded="'+!!s.quietOpen+'">'+
    (s.quietOpen?'Свернуть':'Проверить')+' · расписаний в тихие часы: '+n+'</button>'+
    (s.quietOpen?'<p class="gh">Личные задачи и обычные привычки. Показаны заданные времена без интервальных повторов. Нажми, чтобы изменить.</p>'+
      rows.slice(0,limit).map(function(r){
        return '<button class="btn2 quiet-item" type="button" data-a="quietEdit" data-v="'+r.kind+'" data-id="'+esc(r.id)+'"><span>'+
          (r.kind==='habit'?'Привычка':'Задача')+' · '+esc(r.times.join(', '))+'</span><b>'+esc(r.title)+'</b></button>';
      }).join('')+(n>limit?'<button class="btn2" type="button" data-a="quietMore">Ещё '+Math.min(6,n-limit)+'</button>':''):'')+'</div>';
}
var quietParents=new WeakMap();
function returnQuiet(editor){
  var parent=quietParents.get(editor);
  if(!parent||parent.owner!==ME||UI.sheet!==editor)return false;
  UI.sheet=parent.sheet;window.SITENAV?.returning();renderSheet(true);
  var anchor=parent.reminder?reminderAnchor(document,parent.reminder):document.getElementById('quiet-summary');
  if(anchor){anchor.focus({preventScroll:true});anchor.scrollIntoView?.({block:'center'});}
  return true;
}
function settingsForm(){
  var me=prof(ME)||{};
  var h='<label><div class="gl">Имя</div><input class="fld" id="s-name" value="'+esc(me.name||'')+'" aria-label="Имя"></label>';
  h+=pushBlock();
  if(window.NATIVE)h+='<div id="reminder-sync-host">'+reminderSyncCard(UI.sheet)+'</div>';
  h+='<div id="reminder-panel" class="reminder-review" data-clock="'+T()+nowHM()+'">'+reminderPanel(UI.sheet)+'</div>';
  if(window.NATIVE&&NATIVE.focus)h+=NATIVE.focus.settingsHtml();
  else h+='<div class="rulebox"><b>Напоминания со свайпом</b><div class="gh">Добровольный режим доступен в обновлённом APK для Android. Он требует отдельного разрешения поверх приложений и не блокирует телефон навсегда. На iPhone и в браузере доступны обычные уведомления.</div></div>';
  if(window.APPTOOLS)h+=APPTOOLS.settings();
  h+=chips('Тема',[['light','Светлая «Бумага»'],['dark','Тёмная «Ночь»'],['auto','Как в системе']],SET.theme,'s_theme');
  h+='<div><div class="gl">Акцентный цвет</div>'+colorChips(SET.accent,'s_accent',['#141414','#6A5FE0','#3F7D5C','#C0663B','#4A6FB0','#B0476E','#F2B79E'])+'</div>';
  h+=chips('Вид',[['auto','Авто'],['pc','Для ПК'],['phone','Для телефона']],SET.layout,'s_layout','«Авто» выбирает сам по ширине экрана');
  h+=chips('Незавершённые во «Всех задачах»',[['1','Показывать рядом с сегодняшними'],['0','Отдельно: «Раньше в плане»']],SET.autoMove?'1':'0','s_autoMove','Дата плана не меняется.');
  h+=RECOVERY_MODE?'<p class="gh">ИИ временно выключен в резервной версии. Настройка аккаунта сохранена.</p>':chips('ИИ-помощник',[['1','Включён'],['0','Выключен']],SET.assistant?'1':'0','s_assistant','ИИ-провайдер получит текст запроса, приложенные фото и данные выбранных разделов. Проверь их перед отправкой.');
  h+=chips('Поздравления и анимации',[['1','Включены'],['0','Выключены']],SET.rewards?'1':'0','s_rewards');
  var df=SET.def;
  h+='<div class="rulebox"><div class="gl" style="margin:0;font-size:15px;color:var(--ink)">Новая задача по умолчанию</div>';
  h+=chips('День выполнения',[['today','Сегодня'],['tomorrow','Завтра'],['none','Без плана']],df.date,'sd_date');
  h+=chips('Время',[['none','Без времени'],['next','Через час'],['fixed',df.time==='fixed'?df.at:'Своё']],df.time,'sd_time',df.time==='fixed'?'Впиши время в поле и нажми Enter':'',df.time==='fixed'?timeField('def_at','','изменить: 9:00'):'');
  h+=chips('Повторять напоминание',[0,5,10,15,30,60].map(function(x){return[x,x?x+' мин':'Нет'];}),+df.every,'sd_every','',customChip('def_every',+df.every,[0,5,10,15,30,60],'мин'));
  if(+df.every)h+=chips('Сколько раз',[2,3,5,10,0].map(function(x){return[x,x?x+' '+plural(x,'раз','раза','раз'):'Пока не выполню'];}),+df.times,'sd_times','',customChip('def_times',+df.times,[2,3,5,10,0],'раз'));
  h+=chips('Шаблоны в окне новой задачи',[['1','Показывать'],['0','Скрыть']],SET.showTpl===false?'0':'1','s_showTpl');
  h+='</div>';
  h+='<div><div class="gl">Тихие часы</div><div class="chips" style="align-items:center">с '+timeField('q_from',SET.quiet.from,'23:00')+' до '+timeField('q_to',SET.quiet.to,'08:00')+'</div><p class="gh">В это время уведомления пропускаются. Отдельно настроенные медицинские напоминания остаются включёнными. На одном телефоне выбери один канал: Android или браузер.</p><div id="setting-sync" class="gh" role="status">'+settingsStatus()+'</div>'+quietReview(UI.sheet)+'</div>';
  h+='<div><div class="gl">Задачи «каждый час» напоминают</div><div class="chips" style="align-items:center">с '+timeField('h_from',SET.hours.from,'09:00')+' до '+timeField('h_to',SET.hours.to,'21:00')+'</div></div>';
  h+='<div id="my-template-list">'+templateNames()+'</div>';
  h+='<div class="row2"><button class="btn2" data-a="lists">'+I('list')+'Управлять списками</button><button class="btn2" data-a="passOpen">'+I('gear')+'Сменить пароль</button></div>';
  if(apkAvailable()){
    var apkPath=apkDownloadPath(ApkPanel?.meta),apkError=ApkPanel?.status==='error';
    h+='<div><div class="gl">Приложение для Android</div><a id="apk-download" class="btn2" role="link" aria-describedby="apk-version"'
      +(apkPath?' href="'+esc(apkPath)+'"':' aria-disabled="true" tabindex="-1"')
      +' download="zadachi.apk" style="text-decoration:none;display:flex;align-items:center;justify-content:center;gap:8px'+(apkPath?'':';opacity:0.5')+'">'+I('inbox')+'Скачать APK</a>'
      +'<div class="gh"><span id="apk-version" role="status" tabindex="-1">'+esc(apkStatusText(ApkPanel))+'</span> Открой скачанный файл, чтобы установить или обновить приложение.</div>'
      +'<button id="apk-retry" class="btn2" type="button" data-a="apkRetry"'+(apkError?'':' style="display:none"')+'>Проверить ещё раз</button></div>';
  }
  if(window.NATIVE&&supportsReminderSync(window.NATIVE)){
    h+='<div class="gh">Жест «назад»: '+(NATIVE.back==='ок'?'включён':'не подтверждён')+'</div>';
  }else if(window.NATIVE){var NS=window.NATIVE;h+='<div id="legacy-native-status"><div class="gl">Приложение: состояние</div><div class="fields"><div class="fr"><span>Уведомления</span><b style="font-weight:500">'+esc(NS.notif)+'</b></div><div class="fr"><span>Разрешение</span><b style="font-weight:500">'+esc(NS.perm)+'</b></div><div class="fr"><span>Виджет</span><b style="font-weight:500">'+esc(NS.widget)+'</b></div><div class="fr"><span>Жест «назад»</span><b style="font-weight:500">'+esc(NS.back)+'</b></div></div><button class="btn2" style="margin-top:8px" data-a="nativeRefresh">Обновить виджет</button></div>';}
  if(!isNative())h+='<div class="gh">Установить на телефон: в Safari «Поделиться» → «На экран „Домой“», в Chrome меню ⋮ → «Добавить на главный экран».</div>';
  return h;
}
// Search belongs to this open sheet, not to the stored task or its template.
var listPickers=new WeakMap();
function listPickerState(s){
  if(!listPickers.has(s))listPickers.set(s,{query:'',limit:6,initial:6,open:false});
  return listPickers.get(s);
}
function listLabel(l){
  return esc(l.name)+(isShared(l)?' · Общий':'')+(l.hidden?' · Скрытый':'');
}
function listAccess(l){
  return l?JSON.stringify([l.id,l.owner,!!l.hidden,listMembers(l.id).sort()]):'';
}
function listSearch(state){
  return '<div class="search">'+I('search')+FORMUI.line('id="list-q" role="searchbox" placeholder="Найти список" aria-label="Поиск по спискам"',state.query)+clearSearchButton('list-q',state.query)+'</div>';
}
function listOption(l,current){
  var id=l?l.id:'',selected=id===(current||'');
  var label=l?'<i class="dot" style="--c:'+esc(l.color)+'"></i><span>'+listLabel(l)+'</span>':'Без списка';
  return '<button type="button" class="chip'+(selected?' on':'')+'" aria-pressed="'+selected+'" data-a="set" data-k="list_id" data-v="'+esc(id)+'">'+label+'</button>';
}
function listResults(s){
  var state=listPickerState(s),edit=s.type==='task-edit',q=state.query.trim();
  var all=q?D.lists.filter(function(l){return DAYPLAN.match({title:l.name},q);}):D.lists;
  var left=all.length-state.limit,counts=new Map();
  if(!edit)myTasks().forEach(function(t){if(!t.done&&t.list_id)counts.set(t.list_id,(counts.get(t.list_id)||0)+1);});
  var h=all.length?'':'<p class="gh" role="status">Такого списка нет.</p>';
  if(edit&&q&&!all.length)h+='<button type="button" class="link" data-a="listNew" data-v="fromSearch">Создать список с этим названием</button>';
  if(q||left>0)h+=all.length?'<p class="gh" role="status">Показано: '+Math.min(all.length,state.limit)+' из '+all.length+'</p>':'';
  h+='<div class="'+(edit?'chips':'fields')+'">'+all.slice(0,state.limit).map(function(l){
    if(edit)return listOption(l,s.list_id);
    return '<button class="lrow" data-a="listEdit" data-id="'+esc(l.id)+'"><i class="dot" style="--c:'+esc(l.color)+'"></i><b>'+listLabel(l)+'</b><span class="muted">'+(counts.get(l.id)||0)+'</span>'+I('right')+'</button>';
  }).join('')+'</div>';
  if(left>0)h+='<button type="button" class="link" data-a="listMore">Ещё '+Math.min(left,state.initial)+'</button>';
  return h;
}
function taskListPicker(s){
  var state=listPickerState(s),l=listOf(s),long=D.lists.length>6;
  if(state.selected!==s.list_id){state.selected=s.list_id;state.access=listAccess(l);}
  var h='<div id="task-list-picker"><div class="gl">Список</div><div class="chips">'+listOption(null,s.list_id);
  if(!long)h+=D.lists.map(function(item){return listOption(item,s.list_id);}).join('');
  else{
    if(l)h+=listOption(l,s.list_id);
    h+='<button type="button" class="chip" data-a="listChoose" aria-expanded="'+state.open+'">'+(state.open?'Свернуть':l?'Сменить список':'Выбрать список')+'</button>';
  }
  h+='<button type="button" class="chip" data-a="listNew">'+I('plus')+'Новый</button></div>';
  if(s.list_id&&!l)h+='<p role="status">Список недоступен. Выбери другой или «Без списка».</p>';
  if(l&&state.access!==listAccess(l))h+='<p role="status">Доступ или видимость изменились. Выбери список заново.</p>';
  if(isShared(l))h+='<p class="gh">Задачу увидят участники общего списка.</p>';
  if(l?.hidden)h+='<p class="gh">Задача не появится в «Сегодня» и «Все задачи». Открой сам список.</p>';
  if(long&&state.open)h+=listSearch(state)+'<div id="list-results">'+listResults(s)+'</div>';
  return h+'</div>';
}
function listsSheet(){
  if(!D.lists.length)return '<div class="empty">Списков пока нет.</div>';
  var state=listPickerState(UI.sheet);
  return (D.lists.length>6||state.query?listSearch(state):'')+'<div id="list-results">'+listResults(UI.sheet)+'</div>';
}
function personalClock(t){
  return t&&!t.done&&t.owner===ME&&(!t.assignee||t.assignee===ME)&&!isShared(listOf(t))&&
    (!t.recur||t.recur==='none')&&!!t.due_date&&!!t.due_time&&!(t.remind_at||[]).length;
}
function canMoveClock(t){return personalClock(t)&&t.due_date>=T();}
function canMoveToday(t){
  return personalClock(t)&&asDay(t.due_date)&&t.due_date!==T()&&t.due_time.slice(0,5)<nowHM()&&
    mineVisible(t)&&!hiddenTask(t)&&!['declined','pending','archived','done'].includes(t.status);
}
function validTodayMove(s,m){
  if(!m||m.epoch!==sessionEpoch||s?.type!=='move'||s!==UI.sheet||s.clockToken!==m.origin||m.day!==T())return false;
  var t=findTask(s.id);return canMoveToday(t)&&sameRelief(s,t)&&sameValue(m.guard,clockGuard(t));
}
function todayMoveReview(t,m){
  if(!validTodayMove(UI.sheet,m))return '<p role="status">День или задача изменились. Открой перенос заново.</p>';
  var candidate=Object.assign({},t,{due_date:m.day,due_time:m.time}),expired=m.time<=nowHM();
  var notice=repeatPreview(candidate)||esc(taskQuietHint(m.time));
  return '<div class="day-next"><b>'+esc(t.title)+'</b></div><div class="gl">Новый план · сегодня в '+esc(m.time)+'</div>'+
    (t.deadline_date?'<p class="gh">Крайний срок не изменится: '+esc(deadlineDate(t.deadline_date))+'</p>':'')+
    planPreview(candidate,m.day,true)+notice+
    (expired?'<p role="status">Это время уже прошло. Выбери другое.</p>':'<button class="btn" data-a="moveTodaySave">Перенести на сегодня в '+esc(m.time)+'</button>')+
    '<div class="chips"><button class="chip" data-a="moveTodayPick">Другое время</button><button class="chip" data-a="moveTodayBack">К выбору дня</button></div>';
}
function laterTimeOffer(t,s){
  if(!DAYPLAN.laterSlot||!canMoveClock(t)||!asDay(t.due_date)||!mineVisible(t)||hiddenTask(t)||t.assignee||
    t.list_id&&!listOf(t)||t.status==='pending'||t.status==='archived'||s.relief||s.weekCheck||s.decisionCheck||s.carryCheck||s.inboxCheck)return null;
  if(s.moveEstimate){
    if(!canEstimateOnMove(t,s)||!moveEstimateCurrent(s.moveEstimate,t))return null;
    t=Object.assign({},t,{estimate_min:s.moveEstimate.minutes});
  }
  var day=t.due_date,future=day>T();
  if(future&&(PlanBudget.error||PlanBudget.calendarError||t.deadline_date&&t.deadline_date<day))return null;
  var now=future?'00:00':nowHM(),slot=future?null:currentWindow(day,now),other=impactOthers(t),limits=dayLimits(day);
  var impact=DAYPLAN.moveImpact(t,other,day,limits);
  if(!impact.conflict||impact.capacity!==null&&impact.known>impact.capacity)return null;
  if(s.moveEstimate||future){
    var load=DAYPLAN.budgetPreview(other,day,T(),limits);
    if(impact.capacity!==null&&impact.known+load.outside.known>impact.capacity)return null;
  }
  var quiet=SET.quiet&&{from:parseTime(SET.quiet.from),to:parseTime(SET.quiet.to)};
  var start=DAYPLAN.laterSlot(t,other,now,slot?.until,quiet);
  if(start===null)return null;
  var time=minuteClock(start),end=start+Number(t.estimate_min);
  var repeats=repeatWindow(Object.assign({},t,{due_time:time}));
  if(repeats&&(repeats.cut||repeats.quiet.length))return null;
  return {time:time,end:end===1440?'24:00':minuteClock(end),guard:clockGuard(t),until:slot?.until||null};
}
function conflictTimeNote(t,s){
  if(!s.conflictGuard)return '';
  var n=s.moveEstimate?.minutes||DAYPLAN.minutes(t.estimate_min,1);
  if(!n)return 'Для подбора другого времени укажи длительность. До выбора ничего не изменится.';
  if(stepMismatch(t,n))return '';
  var day=t.due_date,other=impactOthers(t),candidate=Object.assign({},t,{estimate_min:n});
  var hit=DAYPLAN.moveImpact(candidate,other,day,null).conflict;
  if(!hit)return 'С этой оценкой пересечение больше не видно. Проверь расписание.';
  var partner=hit.first.id===t.id?hit.second:hit.first;
  if(!DAYPLAN.minutes(partner.estimate_min,1))return 'Неизвестна длительность дела «'+partner.title+'». Нельзя проверить, когда оно закончится.';
  if(!PlanBudget.error&&!PlanBudget.calendarError){
    var load=DAYPLAN.budgetPreview(other,day,T(),dayLimits(day));
    var gap=load.plan.known+load.outside.known+n-load.plan.capacity;
    if(load.plan.capacity!==null&&gap>0)return 'Сдвиг времени не разгрузит день. По оценкам не хватает минимум '+gap+' мин с учётом сроков.';
  }
  return 'Не удалось подобрать более позднее время в этот день. Можно сравнить другие дни.';
}
function laterTimeButton(t,s){
  var offer=laterTimeOffer(t,s);
  if(!offer){
    var note=conflictTimeNote(t,s);
    return note?'<p class="gh" role="status" data-conflict-note>'+esc(note)+'</p>':'';
  }
  return '<div><button type="button" class="btn2" data-a="moveLaterSlot" data-id="'+esc(t.id)+'" data-guard="'+esc(JSON.stringify(offer))+'">Перенести на '+offer.time+(t.due_date===T()?' сегодня':' · '+esc(dayWord(t.due_date).toLocaleLowerCase('ru')))+(s.moveEstimate?' · сохранить '+s.moveEstimate.minutes+' мин':'')+'</button>'+
    '<p class="gh">До '+offer.end+' по оценке · без пересечений с делами по времени. День и срок не изменятся.'+
    (t.remind_every?' Напоминание тоже сдвинется.':'')+'</p></div>';
}
function clockGuard(t){
  return {due_date:t.due_date,due_time:t.due_time,action_revision:t.action_revision||null,done:false};
}
function clockRisk(t,value){
  var candidate=Object.assign({},t,{due_time:value}),repeat=repeatWindow(candidate);
  var hit=DAYPLAN.moveImpact(candidate,impactOthers(t),t.due_date,null).conflict;
  var other=hit&&(hit.first.id===t.id?hit.second:hit.first);
  var reason=hit?(hit.sameStart?'Одинаковое начало':hit.minutes?'Пересечение: '+hit.minutes+' мин по оценкам':'Пересечение по времени')+
    ' · '+other.due_time.slice(0,5)+' · '+other.title:'';
  var reminders=repeat&&(repeat.quiet.length||repeat.cut)?repeatPreview(candidate):esc(taskQuietHint(value));
  return (reason?'<p class="gh"><b>'+esc(reason)+'</b></p>':'')+(reminders?'<div>'+reminders+'</div>':'');
}
function clockRiskView(t,m){
  if(!canMoveClock(t)||!sameValue(m.guard,clockGuard(t))||m.epoch!==sessionEpoch)return '<p role="status">Задача изменилась. Открой перенос заново.</p>';
  var expired=t.due_date===T()&&m.time<nowHM();
  m.notice=clockRisk(t,m.time);
  return '<div class="day-next"><b>'+esc(t.title)+'</b></div><p>'+esc(dayWord(t.due_date))+' · '+esc(t.due_time.slice(0,5))+' → '+esc(m.time)+'</p>'+
    (expired?'<p role="status">Это время уже прошло.</p>':m.notice||'<p class="gh">Прежнего предупреждения больше нет.</p>')+
    '<button class="btn2" data-a="moveClock" data-id="'+esc(t.id)+'" data-guard="'+esc(JSON.stringify(m.guard))+'">Другое время</button>'+
    (expired?'':'<button class="btn" data-a="clockAccept" data-v="'+esc(m.time)+'">Сохранить на '+esc(m.time)+'</button>')+
    '<button class="link" data-a="clockBack">К выбору дня</button>';
}
async function moveClockTime(context,value){
  if(!context||UI.sheet!==context.sheet||sessionEpoch!==context.epoch)return;
  var id=context.sheet.id,t=findTask(id),guard=context.guard;
  if(!canMoveClock(t)||!sameValue(guard,clockGuard(t))||!stepPlanCurrent(context.sheet,t)||context.sheet.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(context.sheet.weekCheck,t)){
    toast('Задача уже изменилась. Открой её снова.');return;
  }
  if(value===guard.due_time.slice(0,5)){
    if(context.sheet.clockReview){delete context.sheet.clockReview;renderSheet(true);}
    return;
  }
  if(guard.due_date===T()&&value<nowHM()){toast('Это время уже прошло. Выбери другое время или день.');return;}
  var notice=clockRisk(t,value);
  if(context.review){
    if(context.review!==context.sheet.clockReview||context.review.time!==value||context.review.notice!==notice){
      renderSheet();toast('Расписание изменилось. Проверь время ещё раз.');return;
    }
  }else if(notice){
    context.sheet.clockReview={time:value,epoch:sessionEpoch,guard:guard};
    renderSheet(true);return;
  }
  if(!await patchTask(id,{due_time:value},guard))return;
  var saved=findTask(id);
  if(!saved||context.epoch!==sessionEpoch||saved.due_time?.slice(0,5)!==value)return;
  var after=clockGuard(saved);
  if(UI.sheet===context.sheet)closeSheet();
  toast('План: '+dayWord(after.due_date).toLowerCase()+' в '+value,function(){
    return patchTask(id,{due_time:guard.due_time},after);
  });
}
function deadlineDate(day){
  return day.slice(0,4)===T().slice(0,4)?fmtDM(day):fmt(day,{day:'numeric',month:'long',year:'numeric'});
}
function deadlineHint(d){
  return asDay(d.deadline_date)&&d.due_date>d.deadline_date?
    'День выполнения позже срока. Перенос плана не изменит срок.':'Не меняется при переносе дня выполнения.';
}
function deadlineControls(d){
  if(!asDay(d.deadline_date))return '';
  return (d.deadline_date>=T()&&d.deadline_date!==d.due_date&&(!d.recur||d.recur==='none')?
    '<button type="button" class="btn2" data-a="planDeadline">На день срока · '+deadlineDate(d.deadline_date)+'</button> ':'')+
    '<button type="button" class="link" data-a="clearDeadline">Убрать срок</button>';
}
function refreshDeadline(root,d){
  var summary=root.querySelector('#deadline-summary');
  summary.hidden=!asDay(d.deadline_date);summary.textContent=summary.hidden?'':'Крайний срок: '+deadlineDate(d.deadline_date);
  root.querySelector('#deadline-hint').textContent=deadlineHint(d);
  root.querySelector('#deadline-controls').innerHTML=deadlineControls(d);
}
function moveTargetDate(check){
  var first=check?.target,today=T(),other=check?.companions?.find(g=>asDay(g.target)&&g.target>=today)?.target;
  return other&&(!asDay(first)||first<today||other<first)?other:first;
}
function companionDates(items){
  var today=T(),groups=new Map();
  items.forEach(function(g){
    var key=asDay(g.target)?g.target:'';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(g.title);
  });
  function rank(day){return !day?2:day<today?1:0;}
  var dates=Array.from(groups.keys()).sort((a,b)=>rank(a)-rank(b)||(rank(a)===1?b.localeCompare(a):a.localeCompare(b)));
  var rows=[];
  dates.forEach(function(day){
    groups.get(day).forEach(function(title){rows.push({day:day,title:title});});
  });
  function part(list){
    return list.map(function(r,i){
      var label=i&&r.day===list[i-1].day?'':'<strong>'+(!r.day?'Без ориентира':
        (r.day<today?'Ориентир прошёл: ':'Ориентир: ')+esc(deadlineDate(r.day)))+'</strong>';
      return label+'<div>'+esc(r.title)+'</div>';
    }).join('');
  }
  return part(rows.slice(0,4))+(rows.length>4?'<details data-more-targets><summary>Ещё целей: '+(rows.length-4)+'</summary>'+part(rows.slice(4))+'</details>':'');
}
function sharedMoveNote(check){
  if(!check?.companions?.length)return '';
  var day=moveTargetDate(check);
  return '<details class="gh" data-shared-move><summary>'+(check.compared?'Общий план · ещё целей: ':'Перенос затронет ещё целей: ')+check.companions.length+
    (asDay(day)&&day>=T()?' · ближайший ориентир: '+esc(deadlineDate(day)):'')+'</summary>'+
    (check.primary?'<p>Выбрана цель: '+esc(check.primary.title)+'</p>':'')+companionDates(check.companions)+
    'У задачи один день выполнения для всех целей. Ориентиры и срок не изменятся.</details>';
}
function nearMoveTarget(check){
  var target=moveTargetDate(check),today=T();
  return asDay(target)&&target>=today&&target<=addDays(today,7)?target:null;
}
function canEstimateOnMove(t,s){
  if(!canEstimate(t)||hiddenTask(t)||t.status==='pending')return false;
  if(s?.fromEstimate){
    var batch=s.back?.batch;
    return sameValue(s.fromEstimate,clockGuard(t))&&mineVisible(t)&&
      (!batch||batch.epoch===sessionEpoch&&batch.ids[batch.index]===t.id&&seriesEligible(batch,t));
  }
  if(s?.inboxTarget!==undefined&&inboxCandidate(t)&&t.estimate_min!=null)return remainingStepTotal(t)>t.estimate_min;
  if(s?.upcomingCheck||s?.conflictGuard)return stepPlanCurrent(s,t)&&(t.estimate_min==null||remainingStepTotal(t)>t.estimate_min);
  if(s?.decisionCheck?.linked)return t.estimate_min==null&&stepPlanCurrent(s,t);
  if(s?.carryCheck)return t.estimate_min==null&&carryPlanCurrent(s,t);
  if(s?.stepPlan&&stepPlanCurrent(s,t))return t.estimate_min==null||remainingStepTotal(t)>t.estimate_min;
  return (!t.due_date||nearMoveTarget(s?.weekCheck))&&t.estimate_min==null;
}
function moveEstimateCurrent(draft,t){
  return (!draft.customGuard||draft.customGuard===moveMinutesGuard(t))&&sameValue(draft.guard,estimateGuard(t))&&(!draft.bySteps||draft.minutes===remainingStepTotal(t));
}
function moveMinutesGuard(t){
  return JSON.stringify([clockGuard(t),estimateGuard(t),t.title,t.deadline_date,t.list_id,t.subs]);
}
function moveMinutesTask(s){
  var t=findTask(s.id);
  if(!t||s.day!==T()||s.back?.type!=='move'||s.back.id!==t.id||s.back.fromEstimate||
     t.estimate_min!=null||!canEstimateOnMove(t,s.back)||!stepPlanCurrent(s.back,t)||
     s.guard!==moveMinutesGuard(t))return null;
  return t;
}
function moveMinutesValue(value){
  return /^\d{1,4}$/.test(value.trim())?DAYPLAN.minutes(value,1):null;
}
function moveMinutesTotal(s){
  var n=moveMinutesValue(s.value);
  return n&&s.extra?DAYPLAN.minutes(s.known+n,1):n;
}
function moveMinutesHint(t,s){
  var n=moveMinutesTotal(s);
  if(s.extra){
    var add=moveMinutesValue(s.value);
    if(!n)return s.value?'Укажи от 1 до '+(1440-s.known)+' мин. Вся задача не должна превышать сутки.':
      'Введи общее время на шаги без оценки. К нему добавится '+s.known+' мин.';
    return s.known+' + '+add+' = '+n+' мин на всю задачу. Оценки шагов не изменятся.';
  }
  if(!n)return s.value?'Укажи целое число минут от 1 до 1440.':'Оценка всей задачи, включая оставшиеся шаги.';
  var warning=stepMismatch(t,n);
  return warning?warning+' При сравнении дней эта оценка не подтверждает, что дело поместится.':
    'Для сравнения дней: '+n+' мин. Сохранится только при выборе дня.';
}
function moveMinutesView(s,t){
  var steps=(t.subs||[]).filter(function(step){return !step.done;}),known=0,unknown=0;
  steps.forEach(function(step){var n=DAYPLAN.stepMinutes(step);if(n)known+=n;else unknown++;});
  var summary=steps.length?'<p class="gh">Осталось шагов: '+steps.length+
    (known?' · '+(unknown?'не менее ':'')+known+' мин':'')+(unknown?' · без оценки: '+unknown:'')+'</p>':'';
  var toggle=s.known?'<button type="button" class="link next-toggle" data-a="moveMinutesMode">'+
    (s.extra?'Ввести время всей задачи':'Добавить время только на шаги без оценки')+'</button>':'';
  if(s.extra)steps=steps.filter(function(step){return !DAYPLAN.stepMinutes(step);});
  return '<b class="move-minutes-title">'+esc(t.title)+'</b>'+summary+toggle+
    '<label><span class="gl">'+(s.extra?'На шаги без оценки, минут':'Вся задача, минут')+'</span><input id="move-minutes" class="fld" inputmode="numeric" maxlength="5" aria-describedby="move-minutes-hint" value="'+esc(s.value)+'"></label>'+
    '<p class="gh" role="status" id="move-minutes-hint">'+esc(moveMinutesHint(t,s))+'</p>'+
    (steps.length?'<details data-move-steps'+(s.stepsOpen?' open':'')+'><summary>'+(s.extra?'Шаги без оценки · '+steps.length:'Из чего складывается время')+'</summary><ol>'+
      steps.map(function(step){var n=DAYPLAN.stepMinutes(step);return '<li>'+esc(step.t)+' · '+(n?n+' мин':'без оценки')+'</li>';}).join('')+'</ol></details>':'');
}
function returnMoveMinutes(s){
  UI.sheet=s.back;window.SITENAV?.returning();renderSheet(true);
  document.querySelector('#sheet [data-a="moveMinutesOpen"]')?.focus();
}
function moveEstimatePicker(s,t){
  var value=s.moveEstimate?.minutes,sum=remainingStepTotal(t);
  if(s.fromEstimate)return '<p class="gh" data-estimate-draft>При выборе дня сохраню и оценку'+(s.moveEstimate.bySteps?' по шагам':'')+': '+value+' мин. Можно отменить вместе.</p>';
  if(t.estimate_min!=null){
    if(!sum||!s.stepPlan&&!s.upcomingCheck&&!s.conflictGuard&&s.inboxTarget===undefined)return '';
    return '<div class="move-estimate"><button type="button" class="btn2" data-a="moveEstimate" data-sum="true" data-v="'+sum+'" aria-pressed="'+(value===sum)+'">'+
      (value?'Вернуть оценку задачи · '+esc(t.estimate_min)+' мин':'Взять сумму шагов · '+sum+' мин')+'</button>'+
      '<p class="gh" role="status">'+(value?'Новая оценка сохранится вместе с выбором дня.':'Оценка изменится только по твоему выбору.')+'</p></div>';
  }
  return '<div class="move-estimate"><div class="gl">Оценка в минутах · необязательно</div>'+
    (sum?'<button type="button" class="btn2" data-a="moveEstimate" data-sum="true" data-v="'+sum+'" aria-pressed="'+(value===sum)+'">По оставшимся шагам · '+sum+' мин</button>':'')+
    '<div class="step-picker" role="group" aria-label="Оценка длительности задачи в минутах">'+[5,15,30,60].filter(function(n){return n!==sum;}).map(function(n){
      return '<button type="button" data-a="moveEstimate" data-v="'+n+'" aria-pressed="'+(value===n)+'">'+n+'</button>';
    }).join('')+'</div><button type="button" class="link next-toggle" data-a="moveMinutesOpen">'+
      (value?'Изменить время · '+value+' мин':'Своё время')+'</button>'+(value?'<p class="gh" role="status">Сохраню '+value+' мин при выборе дня. <button class="link" type="button" data-a="moveEstimate" data-v="clear">Сбросить</button></p>':'')+'</div>';
}
function planImpact(t,day,others,compare){
  var today=T(),clock=nowHM(),limits=dayLimits(day);
  var unreadable=compare&&(PlanBudget.error||PlanBudget.calendarError||
    !limits&&(Object.prototype.hasOwnProperty.call(PlanBudget.calendar,day)||PlanBudget.saved?.day===day));
  if(unreadable)limits=null;
  var p=DAYPLAN.moveImpact(t,others,day,limits);
  var facts=[],alerts=[],details=new Set(),alertDetails=new Set(),balance=-1;
  function detail(value){
    if(compare&&p.capacity!==null)details.add(facts.length);
    facts.push(value);
  }
  var extra=compare||day>=today?DAYPLAN.budgetPreview(others,day,today,limits):null;
  var outside=extra?extra.outsideRows.length:others.filter(function(x){return x.deadline_date===day&&x.due_date!==day;}).length;
  if(p.known)detail('По оценкам: '+p.known+' мин');
  if(p.unknown)facts.push('Без оценки: '+p.unknown);
  if(p.capacity!==null){
    if(compare&&p.capacity===0)facts.push(limits.rest?'Всё время — на отдых':'На дела выделено 0 мин');
    else detail('Доступно: '+p.capacity+' мин');
    if(!compare&&p.capacity===0&&!p.known&&p.unknown)alerts.push('На дела выделено 0 мин');
    if(p.known>p.capacity&&(compare||!extra?.outside.known))alerts.push('Не хватает '+(p.unknown?'минимум ':'')+(p.known-p.capacity)+' мин');
  }
  if(outside)facts.push('Сроков вне плана: '+outside);
  if(extra?.earlier)facts.push(earlierPlanNote(extra.earlier));
  if(extra){
    if(unreadable)alerts.push('Не удалось проверить время');
    else if(compare&&p.capacity===null)facts.push('Время не задано');
    var d=extra.outside,unknown=p.unknown+d.unknown;
    if(d.known)detail('По срокам ещё '+d.known+' мин');
    if(d.unknown)facts.push('Сроков без оценки: '+d.unknown);
    if(p.capacity!==null){
      var left=p.capacity-p.known-d.known;
      if(left<0&&d.known){
        if(compare&&p.known>p.capacity)alertDetails.add(0);
        alerts.push('Со сроками не хватает '+(unknown?'минимум ':'')+(-left)+' мин');
      }
      else if(compare&&left>=0&&p.capacity>0){
        balance=facts.length;
        facts.push(left?(unknown?'Останется до ':'Останется ')+left+' мин':'Без запаса');
      }
      if(compare)detail(limits.rest?'Отдых: '+limits.rest+' мин':'Без резерва на отдых');
    }
  }
  var timing={};
  alerts=alerts.concat(moveTimingAlerts(t,others,day,limits,day===today?clock:null,p.conflict,compare&&!alerts.length&&day!==t.due_date,timing));
  if(compare&&extra&&!t.done){
    var planned=others.filter(function(row){return row.due_date===day&&!row.done;}).concat(t);
    var projection=stepProjection(planned,p,extra.outsideRows,extra.outside,p.capacity);
    if(projection){
      if(balance>=0)facts[balance]='По задачам: '+facts[balance];
      if(projection.gap>0){
        timing.fit=null;
        alerts.push(projection.text);
      }else facts.push(projection.text);
    }
  }
  return {facts:facts,alerts:alerts,limits:limits,details:details,alertDetails:alertDetails,fit:timing.fit};
}
function impactOthers(t){
  return myTasks().filter(function(x){return !x.done&&!hiddenTask(x)&&x.id!==t.id;});
}
function planPreview(t,day,assistant){
  if(!asDay(day)||!mineVisible(t)||t.done||hiddenTask(t))return '';
  var others=impactOthers(t),impact=planImpact(t,day,others),alerts=impact.alerts;
  if(assistant&&asDay(t.deadline_date)&&day>t.deadline_date)alerts.push('После срока: '+esc(deadlineDate(t.deadline_date)));
  if(!impact.limits&&!alerts.length&&impact.facts.length<2&&!assistant&&!others.some(function(x){return x.due_date===day;}))return '';
  if(impact.limits&&+impact.limits.rest)impact.facts.push('На отдых: '+Number(impact.limits.rest)+' мин');
  return '<span class="move-impact"><span>День с этой задачей · '+impact.facts.join(' · ')+'</span>'+
    (alerts.length?'<strong>'+alerts.join(' · ')+'</strong>':'')+'</span>';
}
function estimateFitReason(task,others){
  var day=task.due_date,limits=dayLimits(day);
  var impact=DAYPLAN.moveImpact(task,others,day,limits);
  if(impact.conflict)return 'В выбранное время есть пересечение.';
  if(impact.capacity!==null){
    var outside=DAYPLAN.budgetPreview(others,day,T(),null).outside.known;
    var excess=impact.known+outside-impact.capacity;
    if(excess>0)return 'На исходный день не хватает минимум '+excess+' мин по оценкам.'+(outside?' Учтены сроки вне плана.':'');
  }
  return '';
}
function moveSuggestion(t,draft,check,availableTasks){
  var today=T(),deadline=t.deadline_date,horizon=addDays(today,7),target=nearMoveTarget(check);
  var through=deadline&&deadline<horizon?deadline:horizon;
  if(target&&target<through)through=target;
  var deadlineReview=asDay(deadline)&&deadline<=horizon&&(!t.due_date||t.due_date>deadline||deadline<today);
  function note(text){return {fit:null,hint:target||deadlineReview?(reason?reason+' ':'')+text:'',sourceReason:reason||''};}
  if(!canEstimate(t)||hiddenTask(t)||t.status==='pending'||deadline&&!asDay(deadline))return note('');
  if(check?.selection&&asDay(check.target)&&check.target<today)return {fit:null,hint:'Ориентир цели уже прошёл. Выбери день вручную или пересмотри дату цели.'};
  if(deadline&&deadline<today)return Object.assign(note('Крайний срок уже прошёл: '+deadlineDate(deadline)+'. Выбери день вручную, срок останется прежним.'),{pastDeadline:true});
  // A goal date only bounds suggestions made from this goal. Never copy it to the task.
  var task=draft?Object.assign({},t,{estimate_min:draft.minutes}):t,reason='',others;
  if(t.due_date&&t.due_date>=today&&t.due_date<=through){
    if(!draft||PlanBudget.error||PlanBudget.calendarError)return note('');
    others=impactOthers(task);reason=estimateFitReason(task,others);
    if(!reason)return note('');
  }else if(t.due_date&&!target&&(!deadline||deadline>horizon))return note('');
  if(PlanBudget.error||PlanBudget.calendarError)return note('Не удалось проверить доступное время. День не предложен.');
  if(!DAYPLAN.minutes(task.estimate_min,1))return note('Укажи длительность, чтобы подобрать день по нагрузке.');
  others=others||availableTasks||impactOthers(task);
  var missing=0,checked=0;
  for(var day=today;day<=through;day=addDays(day,1)){
    var limits=dayLimits(day);
    if(!limits){missing++;continue;}
    checked++;
    if(day===t.due_date)continue;
    var fit=DAYPLAN.deadlineFit(task,others,day,limits,day===today?nowHM():null,null,today);
    if(fit)return {fit:Object.assign(fit,{guard:estimateGuard(t),date:t.due_date,time:t.due_time,end:deadline||null,target:target,minutes:task.estimate_min,reason:reason}),hint:reason};
  }
  var boundary=!target||deadline&&deadline<target?'срока задачи':'даты цели';
  if(!checked)return note('До '+boundary+' включительно не задано доступное время. Укажи его для подходящего дня.');
  return note('По оценкам не удалось подобрать день до '+boundary+' включительно. '+(missing?'Дней без заданного времени: '+missing+'. ':'')+'Сравни нагрузку или выбери день вручную.');
}
function moveBudgetDays(t,s){
  if(!canEstimate(t)||hiddenTask(t)||t.status==='pending'||s.relief||s.todayMove||PlanBudget.error||PlanBudget.calendarError)return [];
  var today=T(),end=addDays(today,7),target=nearMoveTarget(s.weekCheck||s.inboxTarget),days=[];
  if(target)end=target;
  if(asDay(t.deadline_date)&&t.deadline_date<end)end=t.deadline_date;
  for(var day=today;day<=end;day=addDays(day,1))if(s.compareDays||!dayLimits(day))days.push(day);
  return days;
}
function previewBudgetDay(t,s){
  var day=s.previewDay,goal=moveTargetDate(s.weekCheck||s.inboxTarget);
  if(!s.compareDays||!asDay(day)||day<T()||!canEstimate(t)||hiddenTask(t)||t.status==='pending'||
     s.relief||s.todayMove||PlanBudget.error||PlanBudget.calendarError||!stepPlanCurrent(s,t)||
     asDay(t.deadline_date)&&day>t.deadline_date||asDay(goal)&&day>goal)return null;
  return day;
}
function previewBudgetButton(t,s){
  var day=previewBudgetDay(t,s);
  if(!day)return '';
  var limits=dayLimits(day);
  return '<button type="button" class="link next-toggle" data-a="moveBudgetDay" data-preview="true" data-day="'+T()+
    '" data-rev="'+esc(t.action_revision||'')+'" data-id="'+esc(t.id)+'" data-v="'+day+'">'+
    (limits?'Изменить':'Задать')+' время и отдых · '+esc(deadlineDate(day))+'</button>';
}
function moveBudgetPicker(t,s){
  var preview=previewBudgetDay(t,s);
  var days=moveBudgetDays(t,s).filter(function(day){return day!==preview;});
  if(!days.length)return '';
  var attrs=' data-a="moveBudgetDay" data-day="'+T()+'" data-rev="'+esc(t.action_revision||'')+'" data-id="'+esc(t.id)+'"';
  function button(day,single){
    var limits=dayLimits(day),label=esc(dayWord(day));
    var stats=limits?'На дела: '+(limits.available-limits.rest)+' мин · отдых: '+Number(limits.rest)+' мин':'Не задано';
    if(single)label=(limits?'Изменить':'Задать')+' время: '+label;
    return '<button type="button"'+(single?' class="btn2"':'')+attrs+' data-v="'+day+'">'+label+
      (s.compareDays?'<br><span class="gh">'+stats+'</span>':'')+'</button>';
  }
  var direct='',missing=days.filter(function(day){return !dayLimits(day);});
  if(missing.length===1&&days.length>1){
    direct=button(missing[0],true);
    days=days.filter(function(day){return day!==missing[0];});
  }
  if(days.length===1)return direct+button(days[0],true);
  var label=direct?'Изменить время и отдых':s.compareDays?'Настроить время и отдых':'Задать время и отдых';
  return direct+'<div><button type="button" class="link next-toggle" data-a="moveBudgetToggle" aria-expanded="'+!!s.budgetDays+'">'+label+' · '+days.length+'</button>'+
    (s.budgetDays?(s.compareDays?'<p class="gh">Выбери день для настройки. Задача останется на месте.</p>':'')+
      '<div class="step-picker">'+days.map(function(day){return button(day,false);}).join('')+'</div>':'')+'</div>';
}
function moveBudgetTask(s){
  if(!s.moveGuard||s.back?.type!=='move')return null;
  var parent=s.back,t=findTask(parent.id);
  if(!canEstimate(t)||hiddenTask(t)||t.status==='pending'||!sameValue(s.moveGuard,clockGuard(t))||
     !stepPlanCurrent(parent,t)||parent.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(parent.weekCheck,t)||
     parent.moveEstimate&&!moveEstimateCurrent(parent.moveEstimate,t))return null;
  return Object.assign({},t,{due_date:s.targetDay,estimate_min:parent.moveEstimate?.minutes??t.estimate_min});
}
function returnMoveBudget(s,saved){
  if(!s?.moveGuard||s.type!=='day-limits'||s!==UI.sheet)return false;
  window.SITENAV?.returning();
  if(s.openedDay!==T()||!moveBudgetTask(s)){closeSheet();return true;}
  var parent=UI.sheet=s.back;
  if(saved){parent.compareDays=true;parent.budgetDays=false;parent.budgetDay=s.targetDay;}
  renderSheet(true);
  var anchor=(saved&&document.querySelector('#sheet [data-k="move"][data-v="'+diff(s.targetDay,T())+'"]'))||
    document.querySelector('#sheet [data-a="moveBudgetDay"][data-v="'+s.targetDay+'"]')||
    document.querySelector('#sheet [data-a="moveCompare"]');
  anchor?.focus({preventScroll:true});anchor?.scrollIntoView?.({block:'nearest'});
  return true;
}
function loadSignature(impact){
  return JSON.stringify([impact.facts,impact.alerts,impact.fit]);
}
function moveLine(tag,items,details,brief){
  if(!items.length)return '';
  var visible=0;
  var html=items.map(function(value,i){
    if(brief&&details.has(i))return '<span hidden>'+value+'</span>';
    return (visible++?' · ':'')+value;
  }).join('');
  return '<'+tag+(visible?'':' hidden')+'>'+html+'</'+tag+'>';
}
function moveTimingAlerts(t,others,day,limits,clock,conflict,checkFit,timing){
  var warnings=[];
  if(clock&&t.due_time&&t.due_time.slice(0,5)<clock)warnings.push('Время начала уже прошло');
  if(conflict)warnings.push(conflict.sameStart?'Одинаковое начало':conflict.minutes?'Пересечение: '+conflict.minutes+' мин':'Пересечение по времени');
  if(checkFit&&limits&&!warnings.length&&canEstimate(t)){
    var fit=DAYPLAN.deadlineFit(t,others,day,limits,clock,function(code){
      var issue=moveFitIssue(code);
      if(issue)warnings.push(issue);
    },T());
    if(timing)timing.fit=fit;
  }
  return warnings;
}
function moveFitIssue(code){
  return ({steps:'Шаги длиннее оценки задачи',end:'Не хватает времени до конца дня с учётом отдыха',
    clock:'Проверь время начала и окончания',overlap:'В плане уже есть пересечения',
    gaps:'Не удалось разместить дела в свободных промежутках'})[code]||'';
}
function compareMoveDays(t,choices,s){
  s.comparedLoads={};s.canExpandLoads=false;
  var mobile=!isPC(),brief=mobile&&!s.fullLoads;
  var today=T(),others=impactOthers(t);
  choices.forEach(function(option){
    var day=addDays(today,+option[0]),impact=planImpact(t,day,others,true),facts=impact.facts,alerts=impact.alerts;
    s.comparedLoads[day]=loadSignature(impact);
    var first=s.deadlineFit;
    if(s.weekCheck&&first?.target&&day>first.day&&day<=first.target&&(!first.end||day<=first.end)&&impact.fit)
      option[1]+=' · <span data-also-fits>тоже подходит по оценкам</span>';
    if(mobile&&impact.details.size)s.canExpandLoads=true;
    option[1]='<span class="move-impact"><b>'+option[1]+(day===t.due_date?' · уже в плане':'')+'</b>'+
      moveLine('span',facts,impact.details,brief)+moveLine('strong',alerts,impact.alertDetails,brief)+'</span>';
  });
}
function moveSource(t){
  return {id:t.id,revision:t.action_revision||null,plan:t.due_date||null,time:t.due_time||null,
    deadline:t.deadline_date||null,minutes:t.estimate_min??null,series:t.recur||'none',
    list:t.list_id||null,assignee:t.assignee||null,owner:t.owner,status:t.status,done:!!t.done,archived:!!t.archived_at};
}
function moveSourceConflict(s,t){
  var current=moveSource(t);
  if(!s.moveSource)s.moveSource=current;
  if(sameValue(s.moveSource,current)){s.changedSource=null;return '';}
  s.changedSource=current;
  function label(x){
    return (x.plan?deadlineDate(x.plan):'Без дня')+(x.time?' в '+x.time.slice(0,5):'')+
      (x.deadline?' · срок: '+deadlineDate(x.deadline):' · без срока')+
      (x.minutes?' · '+x.minutes+' мин':' · без оценки');
  }
  var before=label(s.moveSource),after=label(current);
  var visible=mineVisible(t)&&!hiddenTask(t)&&!t.archived_at&&!t.done&&current.series==='none';
  return '<div role="status" data-move-changed><b>Задача изменилась. Перенос не выполнен.</b>'+
    (visible&&before!==after?'<p>Было: '+esc(before)+'</p><p>Сейчас: '+esc(after)+'</p>':'<p>Проверь задачу заново.</p>')+
    (visible?'<button type="button" class="btn2" data-a="moveRefresh">Сверить новые данные</button>':'')+
    '<button type="button" class="link" data-a="close">Закрыть</button></div>';
}
function moveSheet(t){
  var series=t.recur&&t.recur!=='none';
  var choices=[['0','Сегодня'],['1','Завтра'],['2','Послезавтра'],['7','Через неделю']];
  var configured=UI.sheet?.budgetDay;
  if(!series&&asDay(configured)&&dayLimits(configured)){
    var configuredOffset=diff(configured,T());
    if(configuredOffset>=3&&configuredOffset<=6)choices.splice(3,0,[String(configuredOffset),deadlineDate(configured)]);
  }
  var goalDate=moveTargetDate(UI.sheet?.weekCheck||UI.sheet?.inboxTarget);
  var origin=UI.sheet?.weekCheck?.target;
  if(!series&&origin!==goalDate&&asDay(origin)){
    var originalOffset=diff(origin,T());
    if(originalOffset>=3&&originalOffset<=6&&!choices.some(c=>c[0]===String(originalOffset))){
      choices.push([String(originalOffset),deadlineDate(origin)+' · открытая цель']);
      choices.sort((a,b)=>Number(a[0])-Number(b[0]));
    }
  }
  var goalOffset=!series&&asDay(goalDate)?diff(goalDate,T()):null;
  if(goalOffset!==null&&goalOffset>=3&&goalOffset<=6&&!choices.some(function(c){return c[0]===String(goalOffset);})){
    choices.push([String(goalOffset),deadlineDate(goalDate)]);choices.sort(function(a,b){return Number(a[0])-Number(b[0]);});
  }
  if(!series&&asDay(t.deadline_date)){
    var offset=diff(t.deadline_date,T());
    if(offset>=0&&!choices.some(function(c){return c[0]===String(offset);}))choices.push([String(offset),deadlineDate(t.deadline_date)]);
    choices.sort(function(a,b){return Number(a[0])-Number(b[0]);});
    choices.forEach(function(option){
      var delta=Number(option[0])-offset;
      if(delta>=0)option[1]+=delta?' · после срока':' · в срок';
    });
  }
  var compare=!series&&!t.done&&mineVisible(t)&&!hiddenTask(t),expanded=compare&&UI.sheet?.compareDays;
  var s=UI.sheet,allowEstimate=canEstimateOnMove(t,s),draft=s?.moveEstimate;
  if((s?.upcomingCheck||s?.reviewDeadline||s?.conflictGuard)&&!stepPlanCurrent(s,t))return '<p role="status">День плана или срок изменился. Проверь задачу заново.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(s?.decisionCheck&&!stepPlanCurrent(s,t))return '<p role="status">Запись или задача изменилась. Сверь шаг заново.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(!stepPlanCurrent(s,t))return '<p role="status">Шаг или задача изменились. Проверь список заново.</p><button class="btn2" data-a="close">К шагам</button>';
  if(s.project&&(s.back.stale||!projectSource(s.back)||!sameValue(inboxProjects(null,t.id).find(function(p){return p.id===s.project.id;}),s.project)))
    return '<p role="status">Задача, проект или доступ изменились. Открой выбор заново.</p>';
  if(s?.todayMove)return todayMoveReview(t,s.todayMove);
  if(s?.clockReview)return clockRiskView(t,s.clockReview);
  if(s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t))return '<p role="status">План цели изменился. Открой задачу заново.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(!carryPlanCurrent(s,t))return '<p role="status">Подборка изменилась. Вернись к разбору.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(!moveGoalCurrent(s,t))return '<p role="status">Ориентир цели изменился. Открой выбор дня заново.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(!inboxPlanCurrent(s,t,true))return '<p role="status">'+(s.earlierChoice?.calendar?'Нагрузка или задача изменилась. Проверь календарь.':'Входящая задача изменилась. Вернись к разбору.')+'</p><button class="btn2" data-a="close">Закрыть</button>';
  var relief=s.relief&&reliefOption(s.relief.day,s.relief.calendar);
  if(!sameRelief(s,t,relief))return '<p role="status">План изменился. Вернись к списку и проверь актуальную нагрузку.</p><button class="btn2" data-a="close">Закрыть</button>';
  if(s.relief?.picking)return reliefPicker(s,t,relief);
  var stale=draft&&(!allowEstimate||!moveEstimateCurrent(draft,t));
  if(stale)return '<p role="status">Задача изменилась. Открой её снова, чтобы не заменить новый план или оценку.</p><button class="btn2" data-a="close">Закрыть</button>';
  var conflict=moveSourceConflict(s,t);
  if(conflict)return conflict;
  if(s?.relief&&expanded){
    var target=reliefTarget(t);s.relief.target=target;
    var after=addDays(t.due_date,1),delta=String(diff(after,T()));
    if(!choices.some(function(choice){return choice[0]===delta;})){
      choices.push([delta,esc(deadlineDate(after))]);choices.sort(function(a,b){return Number(a[0])-Number(b[0]);});
    }
    if(target){
      var suggested=String(diff(target,T()));
      choices=choices.filter(function(choice){return choice[0]!==suggested;});
      choices.unshift([suggested,esc(target.slice(0,4)===T().slice(0,4)?dayWord(target):deadlineDate(target))+' · подходит по оценкам']);
    }
  }
  var suggestion=s.relief?{}:moveSuggestion(t,draft,s.weekCheck||s.inboxTarget),fit=suggestion.fit;
  var pastNote=suggestion.pastDeadline;
  s.deadlineFit=fit;
  s.sourceReason=suggestion.sourceReason||fit?.reason||'';
  if(fit){
    var key=String(diff(fit.day,T())),found=choices.find(function(c){return c[0]===key;});
    var label=(found?found[1]:esc(deadlineDate(fit.day)))+' · подходит по оценкам'+(fit.target?' · не позже ориентира':'');
    choices=choices.filter(function(c){return c[0]!==key;});
    var quiet=taskQuietTimes(Object.assign({},t,{due_date:fit.day}));
    var rest='На отдых: '+fit.rest+' мин'+(t.due_time?' · начало в '+esc(t.due_time.slice(0,5)):'')+
      (quiet.length?' · тихие часы, без сигнала в '+esc(quiet.join(', ')):'');
    if(!expanded&&fit.earlier)rest+=' · '+earlierPlanNote(fit.earlier);
    if(!expanded)label='<span class="move-impact" data-deadline-fit><b>'+label+'</b><span>С задачей: '+fit.known+' из '+fit.capacity+' мин · '+rest+'</span></span>';
    else label='<span data-deadline-fit>'+label+' · '+rest+'</span>';
    choices.unshift([key,label]);
  }
  if(!series&&!expanded&&t.due_date!==T()&&t.due_time&&t.due_time.slice(0,5)<nowHM()){
    var option=choices.find(function(c){return c[0]==='0';});
    if(option)option[1]+=' · '+esc(t.due_time.slice(0,5))+' уже прошло';
  }
  if(expanded&&!s.relief&&canEstimate(t)){
    // Compare the intervening days even if only a goal has a date.
    var until=offset!=null&&offset<=7&&(!t.due_date||t.due_date>t.deadline_date)?offset:0;
    if(s.weekCheck&&goalOffset>0&&goalOffset<=7&&!t.due_date)
      until=Math.max(until,Math.min(goalOffset,offset??7));
    for(var i=3;i<until;i++){
      if(!choices.some(function(c){return c[0]===String(i);})){
        var extraDate=addDays(T(),i);
        var extraLabel=esc(deadlineDate(extraDate));
        var pos=choices.findIndex(function(c,n){return (!fit||n>0)&&Number(c[0])>i;});
        choices.splice(pos<0?choices.length:pos,0,[String(i),extraLabel]);
      }
    }
  }
  if(expanded&&asDay(s.previewDay)){
    var previewOffset=String(diff(s.previewDay,T()));
    var preview=choices.find(function(c){return c[0]===previewOffset;});
    if(!preview){
      var afterDeadline=t.deadline_date&&s.previewDay>t.deadline_date;
      preview=[previewOffset,esc(deadlineDate(s.previewDay))+(afterDeadline?' · после срока':'')];
      choices.push(preview);
    }
    preview[1]='Выбрано: '+preview[1];
    preview.budgetButton=previewBudgetButton(t,s);
  }
  if(draft&&s.conflictGuard){
    var sameOffset=String(diff(t.due_date,T()));
    var sameDay=choices.find(function(c){return c[0]===sameOffset;});
    if(!sameDay){sameDay=[sameOffset,deadlineDate(t.due_date)];choices.push(sameDay);}
    sameDay[1]+=' · сохранить только оценку · '+draft.minutes+' мин';
  }
  if(!series&&goalOffset!==null&&goalOffset>=0){
    var targets=[origin].concat((s.weekCheck?.companions||[]).map(function(g){return g.target;}))
      .filter(function(day){return asDay(day)&&day>=T();});
    choices.forEach(function(option){
      var date=addDays(T(),Number(option[0]));
      if(date<goalDate)return;
      if(targets.length<2){
        option[1]+=date===goalDate?' · дата цели':' · после ориентира';return;
      }
      var later=targets.filter(function(day){return date>day;}).length;
      var same=targets.filter(function(day){return date===day;}).length;
      if(later)option[1]+=' · после ориентира: '+later+' из '+targets.length;
      if(same)option[1]+=' · дата цели'+(same>1?' × '+same:'');
    });
  }
  if(expanded)compareMoveDays(draft?Object.assign({},t,{estimate_min:draft.minutes}):t,choices,s);
  if(!series&&t.due_date!==T()){
    var todayOption=choices.find(function(c){return c[0]==='0';});
    var hint=taskForecastView(Object.assign({},t,{due_date:T()}),'move');
    if(todayOption&&hint)todayOption[1]='<span>'+todayOption[1]+'<br>'+hint+'</span>';
  }
  if(!(t.remind_at||[]).length&&!draft&&!s.project)choices.push(['none','Без плана']);
  return '<div class="day-next"><b>'+esc(t.title)+'</b></div>'
    +(s.project?'<p class="gh" data-project-plan>При выборе дня задача перейдёт в проект «'+esc(s.project.name)+'». Проект, день и оценку можно отменить вместе.</p><button class="link" data-a="close">Назад к проекту</button>':'')
    +(s.reviewDeadline&&!pastNote?'<p class="gh" data-review-deadline>Крайний срок: '+esc(deadlineDate(t.deadline_date))+'. При переносе срок сохранится.</p>':'')
    +stepPlanSummary(s)
    +(!series&&s.weekCheck?.selection&&DAYPLAN.firstIncomplete(t)?'<p class="gh">В план войдёт вся задача. Первый шаг: '+esc(DAYPLAN.firstIncomplete(t).t)+'.</p>':'')
    +(canEstimate(t)?mismatchHint(t,draft?.minutes??t.estimate_min):'')
    +(s.inboxTarget?'<p class="gh" data-inbox-target>'+(s.inboxTarget.nearest?'Ближайший ориентир':'Ориентир цели')+' «'+esc(s.inboxTarget.title)+'»: '+esc(deadlineDate(goalDate))+'. Это не крайний срок задачи.</p>':'')
    +(!series?sharedMoveNote(s.weekCheck):'')
    +(!series&&asDay(s?.weekCheck?.target)?'<p class="gh" data-goal-dates>Ориентир цели: '+esc(deadlineDate(s.weekCheck.target))+
      (t.deadline_date?' · Крайний срок задачи: '+esc(deadlineDate(t.deadline_date))+'. Обе даты сохранятся.':'. У задачи нет крайнего срока. Ориентир не изменится.')+'</p>':'')
    +(canMoveClock(t)?'<div data-later-slot style="display:contents">'+laterTimeButton(t,s)+'</div>':'')
    +(!draft&&canMoveClock(t)?'<div><button class="btn2" data-a="moveClock" data-id="'+esc(t.id)+'" data-guard="'+esc(JSON.stringify(clockGuard(t)))+'">'+I('clock2')+' Изменить время · '+esc(t.due_time.slice(0,5))+'</button><p class="gh">'+esc(dayWord(t.due_date))+' · день не изменится.'+(t.remind_every?' Напоминание сдвинется вместе с задачей.':'')+'</p></div>':'')
    +(s?.relief?'<p class="gh">В плане: '+esc(dayWord(t.due_date))+' · '+Number(t.estimate_min)+' мин. Без срока и приоритета. Перенос — только при выборе дня.</p>':'')
    +(relief?'<div><p class="gh" data-relief-impact>'+reliefImpact(relief,t)+'.</p>'+(s.back?.batch?'':reliefEstimateButtons(relief,s))+(relief.options.length>1?'<button class="btn2" data-a="reliefToggle">Другая задача · '+(relief.options.length-1)+'</button>':'')+'</div>':'')
    +(!draft&&canMoveToday(t)?'<button class="btn2" data-a="moveTodayPick" data-guard="'+esc(JSON.stringify(clockGuard(t)))+'">Сегодня в другое время</button>':'')
    +(allowEstimate?moveEstimatePicker(s,t):'')
    +'<div data-move-options style="display:contents">'
    +(suggestion.hint?'<p role="status" class="gh" data-goal-fit-note'+(s.reviewDeadline&&pastNote?' data-review-deadline':'')+'>'+esc(suggestion.hint)+'</p>':'')
    +(compare?'<div><button type="button" class="btn2" data-a="moveCompare" aria-expanded="'+!!expanded+'">'+(expanded?'Скрыть нагрузку':'Сравнить нагрузку по дням')+'</button>'+
      (expanded&&s.canExpandLoads?'<button type="button" class="link next-toggle" data-a="moveLoadDetails" aria-expanded="'+!!s.fullLoads+'">'+(s.fullLoads?'Кратко':'Показать расчёт')+'</button>':'')+
      (expanded?'<p class="gh">С этой задачей. Резерв на отдых вычтен, если задан.</p>':'')+'</div>':'')
    +(expanded||suggestion.hint?moveBudgetPicker(t,s):'')+'</div>'
    +(expanded?'<p class="gh" role="status">'+(s.previewDay?'План пока не изменён. Нажми на нужный день, чтобы сохранить.':'Своя дата и «Через N дней» сначала покажут нагрузку.')+'</p>':'')
    +(series?nextOccurrenceView(t)+'<p class="gh">У задачи есть повтор. Изменение дня в редакторе меняет расписание серии, а не только ближайший раз.</p><button class="btn" data-a="edit" data-id="'+esc(t.id)+'">Изменить расписание</button>'
    :chips('День выполнения',choices,'','move',(s.reviewDeadline||pastNote?'':t.deadline_date&&!asDay(s.weekCheck?.target)?'Крайний срок останется: '+deadlineDate(t.deadline_date)+'.':draft?'День и оценку можно отменить вместе.':s.project?'День сохранится вместе с проектом.':'Меняется только план.')+(t.due_time?' Без дня напоминание на это время не придёт.':'')+((t.remind_at||[]).length?' Чтобы снять день у задачи с дополнительными напоминаниями, сначала проверь их в редакторе.':''),'<button class="chip" data-a="custom" data-k="moveN" data-v="дн.">Через N дней</button><label class="chip">Выбрать дату<input type="date" data-in="move" value="'+(expanded&&s.previewDay||t.due_date||T())+'" aria-label="Выбрать дату"></label>'));
}
function sendSheet(t){
  var h='<div style="font-size:17px;font-weight:600">'+esc(t.title)+'</div><div class="fields">'+others().map(function(p){return '<button class="lrow" data-a="sendTo" data-id="'+t.id+'" data-v="'+p.id+'"><span class="av">'+esc((p.name||p.email).slice(0,1))+'</span><b>'+esc(p.name||p.email)+'</b>'+(t.assignee===p.id?'<span class="badge">'+(t.status==='pending'?'ждёт':'у неё/него')+'</span>':'')+'</button>';}).join('')+'</div>';
  if(t.assignee&&t.assignee!==ME)h+='<button class="btn2" data-a="sendTo" data-id="'+t.id+'" data-v="">Забрать задачу себе</button>';
  return h+'<div class="gh">Человек увидит задачу во «Входящих» и сможет принять или отклонить её. Ты будешь видеть, выполнена ли она.</div>';
}
function focusEmptyAfterOpening(input,delay){
  var previous=document.activeElement;
  setTimeout(function(){
    if(input.isConnected&&!input.value&&!TP&&document.activeElement===previous&&!input.closest('[inert]'))input.focus();
  },delay);
}
function renderSheet(first){
  rememberGoalOrigin();
  var root=document.getElementById('sheet');var s=UI.sheet;
  if(ApkPanel&&ApkPanel.sheet!==s)resetApkPanel();
  if(s?.type==='settings'&&!ApkPanel)checkApkRelease(s);
  var quietFocus=!first&&s?.type==='settings'&&root.contains(document.activeElement)&&
    document.activeElement.closest('.quiet-review, #quiet-summary, .reminder-review')?document.activeElement:null;
  var step=first?null:focusedSubstep(root);
  if(window.SITENAV)SITENAV.sync();
  if(!s){root.innerHTML='';return;}
  var prev=first?0:((root.querySelector('.sb')||{}).scrollTop||0);
  var title='',body='',foot='';
  if(s.type==='task-edit'){
    if(!s.id)saveDraft(true);
    var pending=s._newId&&!s.id&&captureAt(s._newId);
    if(pending){title='Проверить отправку';body='<div data-capture-id="'+esc(pending.record.id)+'"><b>'+esc(pending.record.title)+'</b><p class="gh">Отправленные поля сохранены. Сначала проверь исходную запись; затем её можно уточнить.</p>'+captureButtons(pending)+'</div>';}
    else{title=s.id?'Изменить задачу':'Новая задача';body=taskForm(s);foot='<button class="btn" data-a="saveTask"'+(taskSaving.has(s)?' disabled':'')+'>'+(s.id?'Сохранить':'Добавить задачу')+'</button>';}
  }
  else if(s.type==='next-break'){
    body=nextBreakForm(s);title=s.prepend?'Начать с малого':s.key?'Разбить первый шаг':'Наметить первый шаг';
  }
  else if(s.type==='sub-edit'){
    title=s.split?'Разбить шаг':'Подзадача';body=substepForm(s);
  }
  else if(s.type==='archive-task'){
    var archived=findStoredTask(s.id);
    if(!archived?.archived_at||archived.owner!==ME||(s.fromGoal&&hiddenTask(archived))){UI.sheet=null;return renderSheet();}
    title='Задача в архиве';
    body='<div class="archive-preview"><b>'+esc(archived.title)+'</b><p>'+(archived.done?'Выполнена':'Не выполнена')+
      (archived.due_date?' · План: '+deadlineDate(archived.due_date)+(archived.due_time?' в '+esc(archived.due_time.slice(0,5)):''):' · Без плана')+
      (archived.deadline_date?' · Срок: '+deadlineDate(archived.deadline_date):'')+'</p>'+
      (archived.details?'<p>'+esc(archived.details)+'</p>':'')+
      (archived.subs||[]).map(function(step){return '<p>'+(step.done?'Выполнено: ':'Не выполнено: ')+esc(step.t)+'</p>';}).join('')+
      '<p class="gh">В архиве напоминания отключены. При восстановлении сохранятся прежние даты, расписание и связи.</p></div>';
    foot='<button class="btn2" data-a="restorePreview" data-id="'+esc(archived.id)+'">Вернуть из архива</button>';
  }
  else if(s.type==='task'){var t=findTask(s.id);if(!t){UI.sheet=null;return renderSheet();}title=detailHeadTitle(t);body=taskDetail(t);foot=taskActions(t);}
  else if(s.type==='inbox-project'){title='В проект';body=inboxProjectBody(s);}
  else if(s.type==='inbox-target'){
    title='Выбрать цель';body=inboxGoalPicker(s);
    foot='<button class="btn2" type="button" data-a="close">Назад без изменений</button>';
  }
  else if(s.type==='inbox-goal'){
    title='Связать с целью';body=inboxGoalBody(s);
    foot='<button class="btn2" data-a="close">Отмена</button><button class="btn" data-a="inboxGoalSave"'+
      (s.busy||!s.keys.size||!inboxGoalCurrent(s)?' disabled':'')+'>Связать · '+s.keys.size+'</button>';
  }
  else if(s.type==='quick-list'){
    var loadDetails=(!first||s.edit)&&root.querySelector('[data-list-load] details');
    if(loadDetails)s.loadExpanded=loadDetails.open;
    title=s.edit?'Изменить строку':'Проверить список';body=quickListBody(s);
    foot=s.edit?'<button class="btn2" data-a="close">Отмена</button><button class="btn" data-a="quickRowApply"'+(s.busy?' disabled':'')+'>Применить</button>':
      '<button class="btn2" data-a="close">К тексту</button>'+quickSubmitButton(s);
  }
  else if(s.type==='estimate'){
    title='Сколько времени нужно?';body=estimateSheet(s);
    foot=(s.batch?'<button class="btn2" data-a="estimateSkip">Пропустить</button>':'')+
      '<button class="btn" data-a="estimateSave">'+(s.batch?'Сохранить':'Сохранить оценку')+'</button>';
  }
  else if(s.type==='move-minutes'){
    title='Сколько минут нужно?';
    var sourceTask=moveMinutesTask(s);
    body=sourceTask?moveMinutesView(s,sourceTask):'<p role="status">Задача или шаги изменились. Проверь план заново.</p>';
    foot='<button type="button" class="btn2" data-a="close">Назад</button>'+
      (sourceTask?'<button type="button" class="btn" data-a="moveMinutesApply"'+(moveMinutesTotal(s)?'':' disabled')+'>Сравнить дни</button>':'');
  }
  else if(s.type==='move'){var tm=findTask(s.id);if(!tm){if(returnToEstimates(s))return;UI.sheet=null;return renderSheet();}title=s.relief?.picking?'Что перенести?':tm.recur&&tm.recur!=='none'?'Расписание серии':tm.due_date?'Перенести план':'Запланировать';body=(s.fromEstimate?'<button class="link" data-a="close">Вернуться к оценке</button>':s.back?.batch?'<button class="link" data-a="close">К оценке задач без переноса</button>':'')+moveSheet(tm);}
  else if(s.type==='day-limits'){title=s.targetDay===T()?'Время на сегодня':'Время · '+deadlineDate(s.targetDay);body=dayLimitsForm(s);var budgetBusy=PlanBudget.busy?' disabled':'';foot='<button class="btn" data-a="saveDayLimits"'+budgetBusy+'>'+(s.moveGuard?'Сохранить время':'Сохранить')+'</button>'+
    (s.moveGuard?'<button class="btn2" data-a="close"'+budgetBusy+'>Назад к выбору дня</button>':'<button class="btn2" data-a="clearDayLimits"'+budgetBusy+'>Не указывать</button>');}
  else if(s.type==='send'){var ts=findTask(s.id);title='Отправить задачу';body=sendSheet(ts);}
  else if(s.type==='habit-edit'){title=s.id?'Изменить привычку':'Новая привычка';body=habitForm(s);foot='<button class="btn" data-a="saveHabit"'+(taskSaving.has(s)?' disabled':'')+'>'+(s.id?'Сохранить':'Создать привычку')+'</button>';}
  else if(s.type==='past-count'){
    var habit=findHabit(s.id);
    if(!habit||habit.finished||habit.owner!==ME){UI.sheet=null;return renderSheet();}
    title='Повторы за день';
    body='<div class="sum"><b>'+esc(habit.name)+'</b><span>'+esc(fmtLong(s.day))+' · записано: '+s.before+'</span></div>'+
      '<div class="hdtl"><div class="ctl"><button class="pm" data-a="countDelta" data-v="-1" aria-label="Минус один повтор"'+(!s.count?' disabled':'')+'>−</button>'+
      '<input class="fld" style="width:5em;text-align:center" type="number" id="past-count" aria-label="Количество повторов" inputmode="numeric" min="0" max="'+s.max+'" step="1" value="'+(s.count??'')+'"'+(s.busy?' disabled':'')+'><button class="pm" data-a="countDelta" data-v="1" aria-label="Плюс один повтор"'+(s.count>=s.max?' disabled':'')+'>+</button></div></div>'+
      '<p class="gh">Укажи, сколько раз получилось в тот день. Норма на сегодня не изменится.</p>'+
      (s.count>1?'<button class="link" data-a="countDelta" data-v="clear">Выбрать 0</button>':'');
    foot='<button class="btn" data-a="savePastCount"'+(s.count===null||s.count===s.before||s.busy?' disabled':'')+'>'+(s.busy?'Сохраняю…':s.count===null?'Введи число от 0 до '+s.max:s.count?'Сохранить: '+s.count:'Снять отметку')+'</button>';
  }
  else if(s.type==='habit'){var hb=findHabit(s.id);if(!hb){UI.sheet=null;return renderSheet();}title='Привычка';body=habitDetail(hb,s);
    foot=hb.finished?archiveHabitButton(hb,false)+(canRestorePaused(hb)?archiveHabitButton(hb,true):''):'<div class="row2"><button class="btn2" data-a="habPause" data-id="'+hb.id+'">'+(hb.paused?'Продолжить':'Пауза')+'</button><button class="btn2" data-a="habEdit" data-id="'+hb.id+'">Изменить</button><button class="btn2" data-a="habFinish" data-id="'+hb.id+'">В архив</button></div>';}
  else if(s.type==='lists'){title='Списки';body=listsSheet();foot='<button class="btn" data-a="listNew">'+I('plus')+'Новый список</button>';}
  else if(s.type==='list-edit'){title=s.id?'Список':'Новый список';body=listForm(s);foot='<button class="btn" data-a="saveList">'+(s.id?'Сохранить':'Создать список')+'</button>'+(s.id&&s.owner===ME?'<button class="btn2 warn" data-a="delList">Удалить список</button>':'')+(s.id&&s.owner!==ME?'<button class="btn2 warn" data-a="leaveList">Выйти из общего списка</button>':'');}
  else if(s.type==='note-share'){var nn=findNote(s.id);title='Поделиться заметкой';body='<div style="font-size:17px;font-weight:600">'+esc(nn&&nn.title||'Без названия')+'</div><div class="chips">'+others().map(function(p){var on=s.members.indexOf(p.id)>=0;return '<button class="chip'+(on?' on':'')+'" data-a="nmember" data-v="'+p.id+'">'+I('users')+esc(p.name||p.email)+'</button>';}).join('')+'</div><div class="gh">Отмеченные увидят заметку у себя в «Заметках» и смогут её дописывать. Архив приостанавливает доступ до восстановления.</div>';foot='<button class="btn" data-a="saveNoteShare">Сохранить</button>';}
  else if(s.type==='pass'){title='Сменить пароль';body='<label><div class="gl">Новый пароль, минимум 8 символов</div><input class="fld" id="p1" type="password" autocomplete="new-password" minlength="8"></label><label><div class="gl">Ещё раз</div><input class="fld" id="p2" type="password" autocomplete="new-password" minlength="8"></label><div class="err" id="perr"></div>';foot='<button class="btn" data-a="passSave">Сохранить пароль</button>';}
  else if(String(s.type).indexOf('h-')===0&&window.HEALTH){var hs=HEALTH.sheet(s);title=hs.title;body=hs.body;foot=hs.foot||'';}
  else if(String(s.type).indexOf('w-')===0&&window.WELL){var ws=WELL.sheet(s);title=ws.title;body=ws.body;foot=ws.foot||'';}
  else if(s.type==='settings'){title='Настройки';body=settingsForm();foot='<button class="btn2 warn" data-a="logout"'+(logoutPending?' disabled':'')+'>'+I('out')+'Выйти из аккаунта</button>';}
  if(window.CYCLE)body=CYCLE.sheet(s)+body;
  root.innerHTML='<div class="ov" data-a="ovClose"><div class="sh" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="hd"><h3>'+esc(title)+'</h3><button class="iconbtn" data-a="close" aria-label="Закрыть">'+I('x')+'</button></div><div class="sb"'+(taskSaving.has(s)?' inert aria-busy="true"':'')+'>'+body+'</div>'+(foot?'<div class="sf">'+foot+'</div>':'')+'</div></div>';
  if(s.type==='quick-list'&&s.loadExpanded){
    var moreDays=root.querySelector('[data-list-load] details');
    if(moreDays)moreDays.open=true;
  }
  root.querySelector('.sb').scrollTop=prev;
  bindSheet();bindDetailForms(root);FORMUI.fitAll(root);
  if(quietFocus?.id==='reminder-find'){
    var find=root.querySelector('#reminder-find');
    find?.focus({preventScroll:true});find?.setSelectionRange(quietFocus.selectionStart,quietFocus.selectionEnd);
  }else if(quietFocus?.dataset.a?.startsWith('reminder')){
    reminderAnchor(root,quietFocus.dataset)?.focus({preventScroll:true});
  }else if(quietFocus){
    var match=Array.from(root.querySelectorAll('[data-a="quietEdit"]')).find(function(el){
      return el.dataset.id===quietFocus.dataset.id&&el.dataset.v===quietFocus.dataset.v;
    });
    (match||root.querySelector('#quiet-summary'))?.focus({preventScroll:true});
  }
  if(step)focusCardStep(root,step.task,step.sub,false);
  if(first){var f=root.querySelector('#d-title,#d-name,#d-lname');if(f&&!s.id&&!f.value)focusEmptyAfterOpening(f,200);}
}
function detailHeadTitle(t){return t.done?'Выполнено':t.status==='pending'&&t.assignee===ME?'Прислали тебе':'Задача';}
function bindSheet(){
  var root=document.getElementById('sheet'),s=UI.sheet;
  var minutesField=root.querySelector('#move-minutes'),timeSteps=root.querySelector('[data-move-steps]');
  if(timeSteps)timeSteps.ontoggle=function(){if(timeSteps.isConnected&&s===UI.sheet)s.stepsOpen=timeSteps.open;};
  if(minutesField)minutesField.oninput=function(){
    if(s!==UI.sheet)return;
    s.value=minutesField.value;
    var t=moveMinutesTask(s);
    if(!t){renderSheet();return;}
    root.querySelector('#move-minutes-hint').textContent=moveMinutesHint(t,s);
    root.querySelector('[data-a="moveMinutesApply"]').disabled=!moveMinutesTotal(s);
  };
  var syncBox=root.querySelector('#reminder-sync-host');
  if(syncBox){
    // Read only in-memory status while settings are visible, never poll the server.
    setTimeout(function watchSync(){
      if(!syncBox.isConnected||s!==UI.sheet)return;
      if(!document.hidden)paintReminderSync();
      setTimeout(watchSync,2000);
    },2000);
  }
  if(root.querySelector('#list-q'))bindSearch('list-q','query','list-results',function(){return listResults(s);},listPickerState(s));
  if(s.type==='habit'&&s.setup){
    [['habit-cue','cue'],['habit-fallback','minimum']].forEach(function(pair){
      var input=root.querySelector('#'+pair[0]);
      input?.addEventListener('input',function(){if(input.isConnected&&s.setup)s.setup[pair[1]]=input.value;});
    });
  }
  if(s.type==='inbox-project')bindSearch('project-q','search','inbox-projects',function(){return inboxProjectRows(s);},s);
  if(s.type==='inbox-goal')bindSearch('goal-items-q','itemQuery','goal-item-results',function(){return inboxGoalRows(s);},s);
  if(s.type==='inbox-target')bindSearch('inbox-target-q','query','inbox-target-results',function(){return inboxGoalOptions(s);},s);
  if(s.type==='quick-list')root.querySelectorAll('[data-list-range]').forEach(function(el){
    el.addEventListener('change',function(){if(UI.sheet===s)quickPage(el.value,null,el);});
  });
  var inboxGoal=root.querySelector('#inbox-goal');
  if(inboxGoal)inboxGoal.addEventListener('change',function(){
    if(!inboxGoal.isConnected||s.busy||s!==UI.sheet)return;
    var g=inboxGoals().find(function(goal){return goal.id===inboxGoal.value;});
    if(g){pickInboxGoal(s,g);renderSheet(true);}
  });
  var listLine=root.querySelector('#list-line');
  if(listLine)listLine.addEventListener('input',function(){if(listLine.isConnected&&s.edit&&!s.busy)s.edit.text=listLine.value;});
  var parts=root.querySelector('#sub-parts');
  if(parts){
    parts.addEventListener('input',function(){
      if(parts.isConnected&&!s.busy){s.parts=parts.value;rememberParts(s);updateParts(s,parts.form);}
    });
    parts.form.addEventListener('submit',function(e){e.preventDefault();saveParts(s);});
    updateParts(s,parts.form);
  }
  var subInput=root.querySelector('#sub-text');
  if(subInput){
    subInput.addEventListener('input',function(){
      if(!subInput.isConnected||s.busy)return;
      s.text=subInput.value;updateSubButtons(s);
    });
    var duration=root.querySelector('#sub-minutes');
    duration.addEventListener('input',function(){
      if(!duration.isConnected||s.busy)return;
      s.minutes=duration.value;updateSubButtons(s);
    });
    subInput.form.addEventListener('submit',function(e){e.preventDefault();if(s===UI.sheet)saveSubstep(s,'text');});
    updateSubButtons(s);
  }
  var impact=root.querySelector('#habit-pace-impact');
  if(impact)impact.ontoggle=function(){if(impact.isConnected&&UI.sheet===s)s.impactOpen=impact.open;};
  var observations=root.querySelector('#habit-observations');
  if(observations)observations.ontoggle=function(){if(observations.isConnected&&UI.sheet===s)s.observationsOpen=observations.open;};
  var weekDate=root.querySelector('#habit-week-date');
  if(weekDate)weekDate.addEventListener('change',function(){
    if(!weekDate.isConnected)return;
    if(!weekDate.value||!weekDate.validity.valid){weekDate.value=habitWeekDay(s,T());return;}
    showHabitWeek(s,weekDate.value);
  });
  bindTemplateInput(root,s);
  var estimates=root.querySelector('#relief-estimates');
  if(estimates)estimates.ontoggle=function(){if(estimates.isConnected&&s.relief)s.relief.estimatesOpen=estimates.open;};
  var reliefSearch=root.querySelector('#relief-q');
  if(reliefSearch)reliefSearch.addEventListener('input',function(){
    if(!reliefSearch.isConnected||UI.sheet!==s)return;
    var plan=reliefContext();if(!plan)return;
    s.relief.query=reliefSearch.value;s.relief.limit=s.relief.fitLimit=6;
    root.querySelector('#relief-results').innerHTML=reliefRows(s,plan);
  });
  if(s.type==='task-edit'&&!s.id)updateStepList(s);
  if(s.type==='habit-edit'&&!s.id){refreshHabitMatches(s);storeHabitDraft(s,'auto');}
  [['d-title','title'],['d-details','details'],['d-steps','_stepText'],['d-name','name'],['d-lname','name'],['d-deadline','deadline_date'],['d-estimate','estimate_min'],['plan-available','available'],['plan-rest','rest']].forEach(function(p){var el=root.querySelector('#'+p[0]);if(el)el.addEventListener('input',function(){s[p[1]]=el.validity&&el.validity.badInput?'!':el.value;if(p[0]==='d-name'&&s.type==='habit-edit'&&!s.id){refreshHabitMatches(s);storeHabitDraft(s,'auto');}if(s.type==='day-limits')root.querySelector('#budget-preview').innerHTML=budgetHint(s);if(p[0]==='d-deadline')refreshDeadline(root,s);if(s.type==='task-edit'&&(p[0]==='d-estimate'||p[0]==='d-steps'))refreshStepEstimate(s);if(p[0]==='d-estimate'&&s.type==='estimate')updateEstimateInput(s,root);if(p[0]==='d-estimate'&&s.type==='task-edit')root.querySelector('#task-impact').innerHTML=planPreview(s,s.due_date,false);if(s.type==='task-edit'&&!s.id){if(p[0]==='d-steps'||p[0]==='d-details')updateStepList(s);saveDraft(true);}});});
  var count=root.querySelector('#past-count');
  if(count)count.addEventListener('input',function(){
    if(s.busy)return;
    var n=count.valueAsNumber,ok=Number.isInteger(n)&&n>=0&&n<=s.max;
    s.count=ok?n:null;
    var save=root.querySelector('[data-a="savePastCount"]');
    save.disabled=!ok||n===s.before;
    save.textContent=!ok?'Введи число от 0 до '+s.max:n?'Сохранить: '+n:'Снять отметку';
    root.querySelector('[data-a="countDelta"][data-v="-1"]').disabled=!ok||!n;
    root.querySelector('[data-a="countDelta"][data-v="1"]').disabled=!ok||n>=s.max;
  });
  var sn=root.querySelector('#s-name');if(sn)sn.addEventListener('change',function(){var v=sn.value.trim();var me=prof(ME);if(me)me.name=v;q(sb.from('profiles').update({name:v}).eq('id',ME)).then(function(){render();toast('Имя сохранено');}).catch(err);});
  root.querySelectorAll('input[data-tin]').forEach(function(el){if(true)return;
    var done=false;function apply(){if(done)return;var raw=el.value.trim(),k=el.getAttribute('data-tin');if(!raw)return;var v=parseTime(raw);
      if(!v){toast('Не понял время. Напиши, например, 7, 730 или 7:30');return;}done=true;
      if(k==='due_time'){s.due_time=v;s.tpl=null;}
      else if(k==='remind_add'){s.remind_at=(s.remind_at||[]).filter(function(x){return x!==v;}).concat([v]).sort();}
      else if(k==='remind'){s.remind=v;}
      else if(k==='h_add'){s.times=(s.times||[]).filter(function(x){return x!==v;}).concat([v]).sort();}
      else if(k==='q_from'||k==='q_to'){var part=k.slice(2);SET.quiet[part]=v;saveSettings('quiet.'+part);}
      else if(k==='h_from'||k==='h_to'){var edge=k.slice(2);SET.hours[edge]=v;saveSettings('hours.'+edge);}
      else if(k==='def_at'){SET.def.at=v;SET.def.time='fixed';saveSettings('def.at','def.time');}
      renderSheet();var nx=document.querySelector('#sheet input[data-tin="'+k+'"]');if(nx&&(k==='remind_add'||k==='h_add'))nx.focus();}
    el.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();apply();}});
    el.addEventListener('change',apply);
  });
  root.querySelectorAll('input[data-in]').forEach(function(el){el.addEventListener(el.type==='color'?'input':'change',function(){
    var k=el.getAttribute('data-in'),v=el.value;if(!v)return;
    if(k==='move'){moveCustomDay(s,v);return;}
    if(k==='s_accent'){SET.accent=v;saveSettings('accent');return;}
    if(['q_from','q_to','h_from','h_to'].includes(k)){applyTime(k,v);return;}
    if(k==='due_date'){droppingPlan.delete(s);if(s.due_date!==v)s._anchorChanged=true;s.due_date=v;s.tpl=null;}else if(k==='due_time'){s.due_time=v;s.tpl=null;}else s[k]=v;
    if(s.type==='task-edit'&&!s.id)saveDraft(true);
    renderSheet();
  });});
}
var DETAIL_WRITING=new Set();
function detailDraftKey(id,kind){return 'zadachi:card:'+ME+':'+id+':'+kind;}
function detailDraft(id,kind){
  try{var d=JSON.parse(sessionStorage.getItem(detailDraftKey(id,kind))||'null');if(d&&typeof d.text==='string')return d;}catch(e){}
  return {text:'',id:null};
}
function saveDetailDraft(id,kind,value){
  try{var key=detailDraftKey(id,kind);if(value&&value.text)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key);}catch(e){}
}
async function saveCardEntry(task,kind,entry,text,owner){
  if(kind==='sub'){
    var before=task.subs||[];
    // A prior response may have been lost. The item already exists on the same row.
    var hasEntry=function(row){return (row.subs||[]).some(function(s){return s.id===entry&&s.t===text;});};
    if(hasEntry(task))return true;
    return !!await patchTask(task.id,{subs:before.concat([{id:entry,t:text,done:false}])},{action_revision:task.action_revision||null},hasEntry);
  }
  var c;
  try{c=await q(sb.from('comments').insert({id:entry,task_id:task.id,body:text}).select().single());}
  catch(e){
    if(ME===owner){
      try{c=await q(sb.from('comments').select('*').eq('id',entry).eq('task_id',task.id).eq('user_id',owner).maybeSingle());}catch(ignore){}
    }
    if(!c||c.body!==text)throw e;
  }
  if(ME!==owner)return false;
  D.comments[task.id]=D.comments[task.id]||[];
  if(!D.comments[task.id].some(function(x){return x.id===c.id;}))D.comments[task.id].push(c);
  return true;
}
function stepLines(text){
  return text.split(/\r\n?|\n/).map(function(line){
    return line.trim().replace(/^(?:(?:[-*•]|\d{1,3}[.)])\s+)?(?:\[ \]\s+)?/,'').trim();
  }).filter(Boolean).map(function(value){return parseTimedStep(value,false);});
}
function canBatchSteps(t){return !!t&&t.owner===ME&&!t.done&&!t.archived_at;}
function stepInput(t){
  var d=detailDraft(t.id,'sub'),multi=!!d.multi||/[\r\n]/.test(d.text);
  var field=canBatchSteps(t)||multi?'<textarea data-grow rows="1" name="s" class="fld" enterkeyhint="done" aria-label="Новый пункт" placeholder="Новый пункт">'+esc(d.text)+'</textarea>':
    FORMUI.line('class="fld" name="s" placeholder="Новый пункт" aria-label="Новый пункт"',d.text);
  return '<form data-subform="'+esc(t.id)+'" data-rev="'+esc(t.action_revision||'')+'" style="margin-top:6px"'+(multi?' data-list-mode':'')+'>'+
    '<div class="inrow">'+field+'<button type="submit" class="btn" aria-label="Добавить пункт">'+I('plus')+'</button></div>'+
    (canBatchSteps(t)||multi?'<div class="step-batch"><button type="button" class="link" data-step-mode>Списком</button><div data-step-preview></div></div>':'')+'</form>';
}
function showStepMode(form,multi){
  var input=form.elements.namedItem('s'),toggle=form.querySelector('[data-step-mode]');
  if(!toggle)return;
  form.toggleAttribute('data-list-mode',multi);
  input.setAttribute('enterkeyhint',multi?'enter':'done');
  input.placeholder=multi?'Каждый шаг с новой строки':'Новый пункт';
  input.setAttribute('aria-label',multi?'Шаги списком':'Новый пункт');
  toggle.textContent=multi?'По одному':'Списком';
  toggle.hidden=multi&&/[\r\n]/.test(input.value);
  var submit=form.querySelector('[type="submit"]'),box=form.querySelector('[data-step-preview]');
  submit.hidden=multi;
  if(!multi){box.innerHTML='';return;}
  var t=findTask(form.dataset.subform),lines=stepLines(input.value),n=lines.length;
  var known=new Set((t?.subs||[]).map(function(s){return s.t;})),duplicates=0;
  lines.forEach(function(line){if(known.has(line.t))duplicates++;known.add(line.t);});
  var valid=canBatchSteps(t);
  box.innerHTML='<div class="gh" role="status">'+(!valid?'Задача недоступна для добавления шагов.':
    'Каждая строка — новый шаг. Время по желанию: Настроить звук [5 мин].'+(duplicates?' Совпадений: '+duplicates+'. Повторы останутся.':'')+
    (isShared(listOf(t))||t.assignee&&t.assignee!==ME?' Шаги будут видны и другим участникам.':''))+'</div>'+
    (n?'<ol>'+lines.map(function(line){return '<li>'+esc(line.t)+(line.estimate_min?' · '+line.estimate_min+' мин':'')+'</li>';}).join('')+'</ol>':'')+
    '<button type="submit" class="btn"'+(!n||!valid?' disabled':'')+'>Добавить шаги'+(n?' · '+n:'')+'</button>';
}
function bindStepMode(form,input,id){
  var toggle=form.querySelector('[data-step-mode]');if(!toggle)return;
  showStepMode(form,form.hasAttribute('data-list-mode'));
  toggle.addEventListener('click',function(){
    showStepMode(form,!form.hasAttribute('data-list-mode'));
    input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
  });
  input.addEventListener('keydown',function(e){
    if(e.key!=='Enter'||e.isComposing||e.keyCode===229||form.hasAttribute('data-list-mode')||e.shiftKey)return;
    e.preventDefault();if(!e.repeat)form.requestSubmit();
  });
}
async function saveStepList(t,form,text,draft){
  if(!canBatchSteps(t)||!form.isConnected||form.dataset.rev!==(t.action_revision||'')){
    toast('Задача изменилась. Проверь шаги перед добавлением.');return false;
  }
  var lines=stepLines(text),before=t.subs||[];
  if(!lines.length)return false;
  var ids=draft.ids;
  if(!Array.isArray(ids)||ids.length!==lines.length||ids.some(function(id){return typeof id!=='string'||!id;})||new Set(ids).size!==ids.length){
    ids=lines.map(function(){return crypto.randomUUID();});
    draft.ids=ids;saveDetailDraft(t.id,'sub',draft);
  }
  var rows=lines.map(function(line,i){return Object.assign({id:ids[i]},line);});
  // A retry after a lost response must not recreate any part of the list.
  var existing=new Map(before.map(function(step){return [step.id,step];}));
  if(rows.every(function(row){var found=existing.get(row.id);return found&&found.t===row.t&&found.estimate_min===row.estimate_min;})){toast('Эти шаги уже сохранены.');return true;}
  if(rows.some(function(row){return existing.has(row.id);})){
    toast('Часть списка уже изменилась. Сверь пункты перед повтором.');return false;
  }
  return writeSubsteps(t,before.concat(rows),'Добавлено шагов: '+rows.length,'Шаги уже сохранены.');
}
function bindDetailForms(scope){
  [['subform','s','sub'],['cform','c','comment']].forEach(function(def){
    var attr='data-'+def[0],kind=def[2];
    scope.querySelectorAll('form['+attr+']').forEach(function(f){
      if(f.__b)return;f.__b=1;
      var id=f.getAttribute(attr),inp=f.elements.namedItem(def[1]);
      if(kind==='sub')bindStepMode(f,inp,id);
      inp.addEventListener('input',function(){
        var old=detailDraft(id,kind),same=old.text.trim()===inp.value.trim();
        if(kind==='sub')showStepMode(f,f.hasAttribute('data-list-mode')||/[\r\n]/.test(inp.value));
        saveDetailDraft(id,kind,{text:inp.value,id:same?old.id:null,multi:f.hasAttribute('data-list-mode'),ids:same?old.ids:null});
      });
      f.addEventListener('submit',async function(e){
        e.preventDefault();var t=findTask(id),v=inp.value.trim(),owner=ME,key=detailDraftKey(id,kind);
        if(!t||!v||!owner||DETAIL_WRITING.has(key))return;
        var old=detailDraft(id,kind),entry=old.text.trim()===v&&old.id||crypto.randomUUID();
        var multi=kind==='sub'&&f.hasAttribute('data-list-mode'),draft={text:inp.value,id:entry,multi:multi,ids:old.id===entry?old.ids:null};
        saveDetailDraft(id,kind,draft);DETAIL_WRITING.add(key);
        try{
          var ok=multi?await saveStepList(t,f,v,draft):await saveCardEntry(t,kind,entry,v,owner);
          if(!ok||ME!==owner)return;
          var current=detailDraft(id,kind),sel='form['+attr+'="'+id+'"] :is(input,textarea)';
          if(current.id===entry||!current.text){
            saveDetailDraft(id,kind,null);
            document.querySelectorAll(sel).forEach(function(el){if(el.value.trim()===v)el.value='';});
          }
          render();refreshKeep(sel);
        }catch(x){if(ME===owner)err(x);}
        finally{DETAIL_WRITING.delete(key);}
      });
    });
  });
}
function refreshKeep(sel){if(UI.sheet){renderSheet();}var n=document.querySelector((UI.sheet?'#sheet ':'#app ')+sel);if(n)n.focus();}
function closeSheet(){
  if(UI.sheet?.type==='quick-list')pauseQuickList(UI.sheet);
  var ref=UI.sheet?.stepPlan?.ref,origin=UI.sheet;
  UI.sheet=null;renderSheet();
  if(origin?.loadDay)focusHabitLoad(origin);
  if(origin?.counterGoal)window.GROWTH?.focusCounterPace(origin);
  if(origin?.weekBudget)focusWeekBudget(origin);
  if(origin?.checkinBudget)focusCheckinBudget(origin);
  if(origin?.habitListOrigin)focusHabitList(origin.habitListOrigin);
  if(origin?.reviewDeadline)focusReviewDeadline(origin);
  if(ref)focusListStep(ref,'listStepPlan');
}
function draftKey(type){return (type==='habit-edit'?'zadachi-habit-draft-':'zadachi-draft-')+ME;}
function clearDraft(){return saveLocalDraft('task',null);}
var habitDraftBases=new WeakMap();
function habitDraftText(s){
  var c=Object.assign({},s);delete c._draft;
  return JSON.stringify(c);
}
function habitDraftWarning(s,message){
  var box=UI.sheet===s&&document.getElementById('habit-draft-warning');
  if(box){
    box.hidden=!message;
    box.querySelector('p').textContent=message||'';
    box.querySelector('#habit-draft-versions').innerHTML='';
  }
  return !message;
}
function habitDraftSummary(d){
  var days=d.dmode==='wk'?'по будням':d.dmode==='pick'?(d.days.length?daysText(d):'дни не выбраны'):'каждый день';
  var times=reminderTimes(d.times),interval=Number(d.remind_every);
  return '<b>'+esc(d.name.trim()||'Без названия')+'</b> · '+esc(days)+' · '+tgt(d)+' в день · '+
    (times.length?esc(times.join(', '))+(interval>0?' · повтор через '+interval+' мин':''):'без напоминаний');
}
function habitDraftConflict(s,raw){
  var other;
  try{other=JSON.parse(raw);}catch(e){}
  if(!other||other.type!=='habit-edit'||other.id||typeof other.name!=='string'||
     !Array.isArray(other.days)||!Array.isArray(other.times)||!other.times.every(function(v){return typeof v==='string';})){
    return habitDraftWarning(s,raw===null?'Черновика на устройстве больше нет. Проверь, не создана ли уже привычка.':'Не удалось сравнить черновики. Эта версия не записана.');
  }
  habitDraftWarning(s,'На устройстве другой черновик. Выбери версию. Привычка не будет создана.');
  var box=document.getElementById('habit-draft-versions');
  if(!box||UI.sheet!==s)return false;
  var base=habitDraftBases.get(s);
  base.compared=raw;
  box.innerHTML='<div>В этой форме: '+habitDraftSummary(s)+'</div><div>На устройстве: '+habitDraftSummary(other)+'</div>'+
    '<button type="button" class="btn2" data-a="habitVersion" data-v="stored">Открыть сохранённую версию</button>'+
    (other._newId||s._newId?'<p class="gh">Возможна незавершённая отправка. Проверь список привычек перед повтором.</p>':
      habitDraftText(s)===base.empty?'':'<button type="button" class="btn2" data-a="habitVersion" data-v="mine">Заменить черновик моей версией</button>');
  return false;
}
function chooseHabitVersion(v,id,el){
  var s=UI.sheet,base=habitDraftBases.get(s),owner=ME,epoch=sessionEpoch;
  if(!base||base.owner!==owner||s.id||taskSaving.has(s)||!el?.isConnected||!el.closest('#habit-draft-versions')||
     !base.compared||!['mine','stored'].includes(v))return;
  var key=draftKey('habit-edit'),before=base.compared,oldBase=base.raw,mine=habitDraftText(s);
  try{
    var raw=localStorage.getItem(key);
    if(raw!==before){
      if(raw===oldBase)habitDraftWarning(s,'');else habitDraftConflict(s,raw);
      toast('Черновик изменился ещё раз. Проверь его.');return;
    }
    if(v==='mine'){
      if(s._newId||JSON.parse(before)._newId||mine===base.empty)return;
      localStorage.setItem(key,mine);base.raw=mine;habitDraftWarning(s,'');
    }else startHabit();
    var chosen=UI.sheet,after=habitDraftText(chosen),expected=v==='mine'?mine:before;
    toast(v==='mine'?'Твоя версия сохранена на устройстве.':'Открыт сохранённый черновик.',function(){
      if(!currentSession(owner,epoch))return;
      try{
        if(UI.sheet!==chosen||taskSaving.has(chosen)||habitDraftText(chosen)!==after||localStorage.getItem(key)!==expected){
          toast('Версия изменилась. Отмена недоступна.');return;
        }
        if(v==='mine')localStorage.setItem(key,before);
      }catch(e){toast('Не удалось отменить выбор. Проверь хранилище устройства.');return;}
      base.raw=oldBase;UI.sheet=s;renderSheet(true);
    });
  }catch(e){toast('Не удалось выбрать версию. Проверь хранилище устройства.');}
}
window.addEventListener('storage',function(e){
  var s=UI.sheet,base=habitDraftBases.get(s);
  if(!base||base.owner!==ME||s.id||taskSaving.has(s)||base.unreadable||e.key!==null&&e.key!==draftKey('habit-edit'))return;
  try{
    var raw=localStorage.getItem(draftKey('habit-edit'));
    if(raw!==base.raw)habitDraftConflict(s,raw);else habitDraftWarning(s,'');
  }catch(err){habitDraftWarning(s,'Не удалось проверить сохранённую версию.');}
});
function storeHabitDraft(s,mode){
  var base=habitDraftBases.get(s);
  if(!base||base.owner!==ME||s.id||taskSaving.has(s))return false;
  try{
    var key=draftKey('habit-edit'),text=habitDraftText(s),raw=localStorage.getItem(key);
    if(base.unreadable){
      habitDraftWarning(s,'Не удалось прочитать черновик. Новые изменения не сохраняются на устройстве.');
      return mode==='submit';
    }
    if(raw!==base.raw){
      return habitDraftConflict(s,raw);
    }
    var empty=text===base.empty&&!s._newId;
    if(mode==='clear'||empty){
      if(raw!==null)localStorage.removeItem(key);
      base.raw=null;
    }else if(mode!=='auto'||text!==raw){
      localStorage.setItem(key,text);base.raw=text;
    }
    return habitDraftWarning(s,'');
  }catch(e){
    habitDraftWarning(s,'Черновик не сохранён на устройстве. Проверь доступное место и повтори попытку.');
    return mode==='submit';
  }
}
function taskDraft(){var d=DraftLocal.task;return d&&d.type==='task-edit'&&!d.id?JSON.parse(JSON.stringify(d)):null;}
function saveDraft(quiet){
  var s=UI.sheet;if(!s||s.id)return;
  if(s.type==='task-edit'){
    if(s._newId&&captureAt(s._newId))return;
    if(!(s.title||'').trim()&&!(s.details||'').trim()&&!(s._stepText||'').trim()){
      var d=DraftLocal.task;
      if(s._draftToken&&d&&d._draftToken===s._draftToken)return saveLocalDraft('task',null,{token:s._draftToken});
      return;
    }
    s._draftToken=s._draftToken||crypto.randomUUID();
    var snap=JSON.parse(JSON.stringify(s));delete snap._draft;
    var owner=ME,epoch=sessionEpoch,stored=saveLocalDraft('task',snap);
    if(!quiet)stored.then(function(ok){if(ok&&currentSession(owner,epoch))toast('Черновик сохранён, откроется при следующей новой задаче');});
    return stored;
  }
  if(s.type!=='habit-edit')return;
  var ok=storeHabitDraft(s,'save');
  if(ok&&!quiet&&habitDraftBases.get(s).raw)toast('Черновик привычки сохранён');
  return ok;
}
function userClose(){var s=UI.sheet;if(s?.type==='move-minutes'){returnMoveMinutes(s);return;}if(s?.estimateChoice){closeSheet();focusNextEstimate(s,false);return;}if(s?.type==='quick-list'&&s.edit){leaveListLine();return;}if(s?.type==='sub-edit'||s?.type==='next-break'){returnFromSubstep(s);return;}if(returnHabitPace(s)||returnQuiet(s)||returnToEstimates(s)||returnMoveBudget(s,false))return;if(s&&s.back){UI.sheet=s.back;renderSheet(true);if(s.fromEstimate)document.getElementById('d-estimate')?.focus({preventScroll:true});return;}if(saveDraft()===false){document.getElementById('habit-draft-warning')?.scrollIntoView?.({block:'center'});return;}closeSheet();}
function defaultsInto(d){var df=SET.def||SET_DEF.def,t=T();d.tpl=null;d.recur='none';
  d.due_date=df.date==='today'?t:df.date==='tomorrow'?addDays(t,1):null;
  if(d.due_date&&df.time==='fixed')d.due_time=df.at||'09:00';else if(d.due_date&&df.time==='next'){var hh=new Date().getHours()+1;d.due_time=hh<=23?pad(hh)+':00':null;}else d.due_time=null;
  d.remind_every=+df.every||0;d.remind_times=+df.times||0;}
function openTask(id){if(nextOccurrence)nextOccurrence.review=false;if(wide()){UI.sel=id;UI.sheet=null;renderSheet();render();}else{UI.sheet={type:'task',id:id};renderSheet(true);}}
function openTaskAtStep(id,step){
  var t=findTask(id);
  if(step&&currentSubstep(t,step.id)!==step)return;
  if(step&&stepView(t,t.subs))expandedSteps.add(stepViewKey(id));
  openTask(id);
  if(step)focusCardStep(document.querySelector(wide()?'#app .detail':'#sheet'),id,step.id,true);
}
function focusedSubstep(root){
  var el=document.activeElement;
  return el&&el.matches('button[data-a="subChk"]')&&root.contains(el)?{task:el.dataset.id,sub:el.dataset.v}:null;
}
function focusCardStep(root,id,sub,reveal){
  if(!root)return;
  var items=root.querySelectorAll(sub==null?'form[data-subform] [name="s"]':'button[data-a="subChk"]');
  var target=Array.prototype.find.call(items,function(el){
    return sub==null?el.form.getAttribute('data-subform')===id:el.dataset.id===id&&el.dataset.v===String(sub);
  });
  if(!target&&sub!=null){
    var fold=Array.from(root.querySelectorAll('.step-fold')).find(function(el){return el.dataset.id===id;});
    if(fold)target=fold.parentElement.querySelector('[data-a="subChk"]:not(:disabled)')||fold;
  }
  if(target){
    target.focus({preventScroll:true});
    if(reveal&&target.scrollIntoView)target.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
function openAdd(title,extra){
  var dr=(!title&&!extra||extra&&extra._quickSource)?taskDraft():null;
  if(dr&&(!title&&!extra||dr._quickSource===extra._quickSource)){
    if(extra&&extra._quickForce)dr._quickForce=true;
    dr._draft=true;dr.remind_at=dr.remind_at||[];dr.rule=dr.rule||{};dr.recur_days=dr.recur_days||[];UI.sheet=dr;renderSheet(true);return;
  }
  var d={type:'task-edit',title:title||'',details:'',list_id:UI.view==='tasks'&&UI.filter!=='all'?UI.filter:null,prio:0,recur:'none',recur_n:2,recur_days:[],remind_at:[],rule:{},remind_every:10,remind_times:0};
  defaultsInto(d);if(UI.view==='calendar'){d.due_date=UI.calDay;}
  if(UI.view==='inbox'){d.due_date=null;d.due_time=null;}
  var fl=d.list_id&&findList(d.list_id);if(fl&&fl.hidden)applyTpl(d,'nodate');
  Object.assign(d,extra||{});UI.sheet=d;renderSheet(true);
}
function openQuickDetails(value,force){
  if(quickLines(value).length>1)return openQuickList();
  if(!value){openAdd('');return;}
  var info={},p=parseQuick(value,info);if(!p.title){toast('Напиши, что нужно сделать');return;}
  if(!force&&captureConflict(value,true))return;
  resolveQuickPlan(p,info,UI.view,UI.filter);
  var extra=quickTaskFields(p,info);
  extra.remind_every=p.remind_every;extra.remind_times=p.remind_times;
  extra._quickSource=value;extra._quickForce=!!force;
  openAdd(p.title,extra);saveDraft(true);
}
function quickTaskFields(p,info){
  var extra={};
  if(p.deadline_date)extra.deadline_date=p.deadline_date;
  if(p.estimate_min)extra.estimate_min=p.estimate_min;
  if(p.prio)extra.prio=p.prio;
  if(info.unclear||p.due_date||p.deadline_date||quickLimit(p.title)){extra.due_date=p.due_date;extra.due_time=p.due_time;if(!p.due_time)extra.remind_every=extra.remind_times=0;}
  if(p.recur!=='none'){extra.recur=p.recur;extra.rule=p.rule;extra.due_date=p.due_date||T();}
  return extra;
}
function moveCustomDay(s,date,apply){
  var t=findTask(s.id);
  if(!t||s!==UI.sheet||s.type!=='move'||!asDay(date))return;
  if(!apply&&s.compareDays&&!hiddenTask(t)&&mineVisible(t)&&!t.done&&(!t.recur||t.recur==='none')){
    if(staleDayAction())return;
    s.previewDay=date;renderSheet();
    var option=document.querySelector('#sheet [data-k="move"][data-v="'+diff(date,T())+'"]');
    option?.focus({preventScroll:true});option?.scrollIntoView?.({block:option.nextElementSibling?.dataset.preview?'center':'nearest'});return;
  }
  if(date!==t.due_date&&t.deadline_date&&date>t.deadline_date&&
    !confirm('План на '+deadlineDate(date)+' позже срока ('+deadlineDate(t.deadline_date)+'). Срок не изменится. Перенести план?')){
    renderSheet();return;
  }
  moveTask(s.id,date);
}
async function moveTask(id,date,retime){
  var s=UI.sheet;
  if(!s?.project)return commitMoveTask(id,date,retime);
  if(!asDay(date)||retime||s.id!==id||s.projectBusy||s.back.stale)return;
  var t=projectSource(s.back),draft=s.moveEstimate;
  if(!t){renderSheet();return;}
  s.projectBusy=true;
  try{
    if(!await verifyInboxProject(s.back,t,s.project,s)||UI.sheet!==s||draft!==s.moveEstimate)return;
    return await commitMoveTask(id,date,retime);
  }catch(e){if(UI.sheet===s&&currentSession(s.back.owner,s.back.epoch))toast('Не удалось сохранить план. Проверь задачу и повтори.');}
  finally{s.projectBusy=false;if(UI.sheet===s)renderSheet();}
}
async function commitMoveTask(id,date,retime){
  var t=findTask(id),s=UI.sheet;
  if(t&&s?.type==='move'&&s.id===id&&s.moveSource&&!sameValue(s.moveSource,moveSource(t))){renderSheet();return;}
  if(!t||t.done||TASK_MUTATING.has(id)||t.recur&&t.recur!=='none'||date!==null&&!asDay(date))return;
  if(date===null&&(t.remind_at||[]).length){toast('Проверь напоминания в редакторе перед снятием дня.');return;}
  if(!stepPlanCurrent(s,t)||!carryPlanCurrent(s,t)||!inboxPlanCurrent(s,t)||s?.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t)){renderSheet();return;}
  if(s?.type==='move'&&s.relief){
    if(s.relief.picking||!sameRelief(s,t)){renderSheet();return;}
    if(s.compareDays&&s.relief.target===date&&date&&reliefTarget(t)!==date){
      renderSheet();toast('Нагрузка изменилась. Сравни дни ещё раз.');return;
    }
  }
  var draft=s?.type==='move'&&s.id===id?s.moveEstimate:null;
  if(draft&&(!date||!canEstimateOnMove(t,s)||!moveEstimateCurrent(draft,t))){
    renderSheet();toast('Задача изменилась. Проверь план и оценку.');return;
  }
  if(!retime&&draft&&s.sourceReason&&date&&date!==t.due_date&&s.sourceReason!==estimateFitReason(Object.assign({},t,{estimate_min:draft.minutes}),impactOthers(t))){
    renderSheet();toast('Нагрузка исходного дня изменилась. Сравни дни ещё раз.');return;
  }
  if(!retime&&s?.type==='move'&&s.id===id&&s.deadlineFit?.day===date&&!sameValue(s.deadlineFit,moveSuggestion(t,draft,s.weekCheck||s.inboxTarget).fit)){
    renderSheet();toast('План изменился. Проверь предложенный день ещё раз.');return;
  }
  if(!retime&&s?.type==='move'&&s.id===id&&s.compareDays&&date&&s.comparedLoads?.[date]){
    var candidate=draft?Object.assign({},t,{estimate_min:draft.minutes}):t;
    if(s.comparedLoads[date]!==loadSignature(planImpact(candidate,date,impactOthers(t),true))){
      renderSheet();toast('Нагрузка изменилась. Проверь выбранный день ещё раз.');return;
    }
  }
  var due=t.due_date||null,time=t.due_time||null;
  if(due===date&&!draft){if(s&&s.type==='move'&&!returnToEstimates(s))closeSheet();return;}
  var b=due===date?{}:{due_date:due},f=due===date?{}:{due_date:date};
  if(retime){
    if(draft&&date===due&&date>=T()){
      if(!sameValue(retime,laterTimeOffer(t,s))||date===T()&&retime.time<=nowHM()){renderSheet();return;}
    }else if(retime!==s?.todayMove||!validTodayMove(s,retime)||date!==retime.day||retime.time<=nowHM())return;
    b.due_time=time;f.due_time=retime.time;
  }
  if(!date&&time){b.due_time=time;f.due_time=null;}
  var guard={due_date:due,due_time:time,recur:t.recur||'none',done:false,action_revision:t.action_revision||null};
  if(s?.project){guard.list_id=b.list_id=null;f.list_id=s.project.id;}
  if(draft){f.estimate_min=draft.minutes;b.estimate_min=guard.estimate_min=draft.guard.estimate_min;}
  if(!await patchTask(id,f,guard))return;
  if(s&&s===UI.sheet&&s.type==='move'&&!returnToEstimates(s,true))closeSheet();
  var moved=findTask(id),movedRev=moved&&moved.action_revision||null;
  toast(date?(s?.project?'В проекте «'+s.project.name+'» · ':'')+'План: '+dayWord(date).toLowerCase()+(retime?' в '+retime.time:'')+(draft?' · '+draft.minutes+' мин':'')+(t.deadline_date&&date>t.deadline_date?' · позже срока '+deadlineDate(t.deadline_date):''):'День плана убран'+(t.deadline_date?' · срок остался: '+deadlineDate(t.deadline_date):''),async function(){
    var restored=await patchTask(id,b,Object.assign({},guard,f,{action_revision:movedRev},retime?{due_time:moved?.due_time||retime.time}:{}));
    if(restored&&s?.back?.batch&&UI.sheet?.batch===s.back.batch)renderSheet();
    if(restored&&s?.reviewDeadline)focusReviewDeadline(s);
    return restored;
  });
}
var taskSaving=new WeakSet(),habitChanging=new Set();
function startHabit(v,id,el){
  var draft=null,raw=null,unreadable=false;
  try{raw=localStorage.getItem(draftKey('habit-edit'));draft=JSON.parse(raw);}
  catch(e){unreadable=true;}
  var empty={type:'habit-edit',name:'',icon:'book',color:COLORS[D.habits.length%COLORS.length],target:1,dmode:'all',days:[],remind:null,times:[],remind_every:0};
  if(draft&&draft.type==='habit-edit'&&!draft.id){draft._draft=true;UI.sheet=draft;}
  else{UI.sheet=empty;if(raw!==null)unreadable=true;}
  habitDraftBases.set(UI.sheet,{owner:ME,raw:raw,empty:habitDraftText(empty),unreadable:unreadable});
  if(!draft&&!unreadable&&el?.isConnected&&(el.closest('.habit-tools')||UI.view==='habits'&&document.getElementById('habit-q'))){
    var query=(UI.view==='habits'?UI.habitQuery:todayHabitState().query).trim();
    if(query&&!searchHabits(listedHabits(),query).rows.length)UI.sheet.name=query;
  }
  renderSheet(true);
}
async function saveHabit(confirmation){
  var s=UI.sheet,owner=ME;
  if(!s||s.type!=='habit-edit'||!owner||taskSaving.has(s))return false;
  if(s.weekSignal&&(s.loadDay<T()||!habitPaceAllowed(findHabit(s.id)))){toast('Расписание изменилось. Проверь привычку заново.');return false;}
  if(!s.name||!s.name.trim()){toast('Напиши название');return false;}
  var days=s.dmode==='all'?[]:s.dmode==='wk'?[0,1,2,3,4]:s.days.slice().sort();
  if(s.dmode==='pick'&&!days.length){toast('Выбери хотя бы один день');return false;}
  var matches=habitMatches(s);
  if(matches.length&&confirmation!==habitMatchKey(s,matches)){
    refreshHabitMatches(s);
    var first=document.querySelector('#habit-matches button');
    first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'center'});
    toast('Проверь привычку с таким названием.');return false;
  }
  var tms=reminderTimes(s.times||[]),editing=!!s.id;
  var f={name:s.name.trim(),icon:s.icon,color:s.color,target:+s.target||1,days:days,remind:tms[0]||null,remind_at:tms.slice(1),remind_every:tms.length?(+s.remind_every||0):0};
  var hadId=!!s._newId,id=s.id||s._newId||(s._newId=crypto.randomUUID());
  if(!editing&&!storeHabitDraft(s,'submit')){
    if(!hadId){delete s._newId;storeHabitDraft(s,'auto');}
    document.getElementById('habit-draft-warning')?.scrollIntoView?.({block:'center'});
    toast('Проверь черновик. Привычка не отправлена.');return false;
  }
  taskSaving.add(s);renderSheet();
  try{
    var row;
    var find=function(){return sb.from('habits').select('*').eq('id',id).eq('owner',owner).maybeSingle();};
    var query=editing?guardedTaskQuery(sb.from('habits').update(f).eq('id',id).eq('owner',owner),
      {updated_at:s.updated_at||null,finished:s.finished==null?null:s.finished}):sb.from('habits').insert(Object.assign({id:id,owner:owner},f));
    try{row=await q(query.select().maybeSingle());}
    catch(e){
      if(ME===owner)try{row=await q(find());}catch(ignore){}
      if(!row||editing&&!Object.keys(f).every(function(k){return sameValue(row[k],f[k]);}))throw e;
    }
    if(ME!==owner)return false;
    if(!row){toast('Привычка уже изменилась. Открой её снова.');reloadSoon();return false;}
    rememberDuringLoad('habits',id,row);
    var current=findHabit(id);if(current)Object.assign(current,row);else D.habits.push(row);
    if(!editing){
      var base=habitDraftBases.get(s),key=draftKey('habit-edit');
      try{
        if(base&&!base.unreadable&&base.owner===owner&&base.raw===localStorage.getItem(key)){
          localStorage.removeItem(key);habitDraftBases.delete(s);
        }
      }catch(e){}
      if(!Object.keys(f).every(function(k){return sameValue(row[k],f[k]);})){
        s.id=row.id;s.updated_at=row.updated_at;s.finished=row.finished;
        if(UI.sheet!==s){toast('Предыдущая версия привычки сохранилась. Открой её для редактирования.');render();return false;}
        toast('Предыдущая версия привычки уже есть. Сохрани изменения в этой форме.');return false;
      }
    }
    if(UI.sheet===s&&s.weekSignal){
      closeSheet();render();focusHabitLoad(s);toast('Расписание привычки сохранено.');return true;
    }
    if(returnHabitPace(s)){toast('Сохранено');return true;}
    if(UI.sheet===s){
      var fromQuiet=returnQuiet(s);
      if(!fromQuiet)closeSheet();
      var revealNew=!editing&&!fromQuiet&&UI.view==='tasks'&&UI.tasksMode==='today'&&document.getElementById('today-habit-q');
      if(revealNew){
        var state=todayHabitState();switchHabitList(state,'');rememberHabitStrip(state);
        if(state.query.trim()&&!DAYPLAN.match({title:row.name},state.query))state.query=row.name;
      }
      if(!fromQuiet&&UI.view==='habits'){
        UI.habitPaused=false;UI.habitPending=false;UI.habitReturn=false;UI.habitPartial=false;UI.habitDecidedDay=null;
        var found=searchHabits(listedHabits(),UI.habitQuery).rows;
        if(!found.some(function(x){return x.id===id;})){UI.habitQuery='';found=listedHabits();}
        var pos=found.findIndex(function(x){return x.id===id;});
        if(pos>=UI.habitLimit)UI.habitSpot=id;
      }
    }
    render();
    if(revealNew){
      var strip=document.querySelector('#today-habit-results .habits');
      var ring=strip&&Array.from(strip.querySelectorAll('[data-a="habTap"]')).find(function(el){return el.dataset.id===id;});
      if(ring){
        var box=strip.getBoundingClientRect(),item=ring.parentElement.getBoundingClientRect();
        if(item.left<box.left||item.right>box.right)strip.scrollLeft+=item.left-box.left;
      }
    }
    toast(editing?'Сохранено':'Привычка создана');return true;
  }catch(e){if(ME===owner)err(e);return false;}
  finally{taskSaving.delete(s);if(UI.sheet===s)renderSheet();}
}
async function setHabitPaused(id,pause,undoBase,place){
  var h=findHabit(id),owner=ME,epoch=sessionEpoch;
  if(!h||!owner||h.owner!==owner||h.finished||habitChanging.has(id))return false;
  var base=undoBase||h;
  if(undoBase&&(h.updated_at!==base.updated_at||h.paused!==base.paused)){
    toast('Привычка уже изменилась. Проверь её перед отменой.');return false;
  }
  var expected={paused:base.paused??null,finished:base.finished??null};
  if(base.updated_at)expected.updated_at=base.updated_at;
  habitChanging.add(id);
  try{
    var row,confirmed=false;
    try{
      row=await q(guardedTaskQuery(sb.from('habits').update({paused:pause}).eq('id',id).eq('owner',owner),expected).select().maybeSingle());
      confirmed=!!row&&row.paused===pause&&!row.finished;
    }catch(error){
      if(!currentSession(owner,epoch))return false;
      // A read can confirm the state, but not who changed it. Never offer undo for that read.
      row=await q(sb.from('habits').select('*').eq('id',id).eq('owner',owner).maybeSingle());
      if(!row||row.paused!==pause||row.finished)throw error;
    }
    if(!currentSession(owner,epoch))return false;
    if(!row||row.id!==id||row.owner!==owner||row.finished||row.paused!==pause){
      toast('Привычка уже изменилась. Открой её снова.');reloadSoon();return false;
    }
    var current=findHabit(id);
    if(!current||Date.parse(current.updated_at)>Date.parse(row.updated_at)){
      toast('Привычка уже изменилась. Проверь её состояние.');reloadSoon();return false;
    }
    rememberDuringLoad('habits',id,row);Object.assign(current,row);
    var show=place&&UI.view==='habits'&&UI.habitPaused&&!UI.sheet&&place.day===T()&&place.query===UI.habitQuery;
    if(show)UI.resumedHabit=Object.assign(place,{rev:row.updated_at});
    else if(UI.resumedHabit?.id===id)UI.resumedHabit=null;
    render();
    if(show){
      var open=document.querySelector('#habit-results [data-resumed] button');
      open?.focus({preventScroll:true});open?.scrollIntoView?.({block:'nearest'});
    }
    var message=pause?'Привычка на паузе. Отметки сохранены.':'Можно продолжить с небольшого шага.';
    toast((confirmed?'':'После проверки: ')+message,confirmed&&!undoBase?function(){
      if(currentSession(owner,epoch))return setHabitPaused(id,!pause,row);
    }:null);
    return true;
  }catch(error){
    if(currentSession(owner,epoch)){err(error);reloadSoon();}
    return false;
  }finally{habitChanging.delete(id);}
}
async function setHabitArchived(id,archived,undo,restorePaused){
  var h=findHabit(id),owner=ME,s=UI.sheet,epoch=sessionEpoch;
  if(!h||!owner||h.owner!==owner||!!h.finished===archived||habitChanging.has(id))return false;
  var expected={finished:h.finished??null,paused:h.paused??null,updated_at:h.updated_at??null};
  if(undo&&!sameValue(undo.expected,expected)){
    toast('Привычка уже изменилась. Проверь её перед отменой.');return false;
  }
  var changes={finished:archived};
  if(restorePaused)changes.paused=true;
  if(undo&&undo.previousPause!==expected.paused)changes.paused=undo.previousPause;
  habitChanging.add(id);
  try{
    var row=await q(guardedTaskQuery(sb.from('habits').update(changes).eq('id',id).eq('owner',owner),expected).select().maybeSingle());
    if(!currentSession(owner,epoch))return false;
    var current=findHabit(id);
    if(!row||row.owner!==owner||row.id!==id||row.finished!==archived||!current||Date.parse(current.updated_at)>Date.parse(row.updated_at)){
      toast('Привычка уже изменилась. Открой её снова.');reloadSoon();return false;
    }
    rememberDuringLoad('habits',id,row);Object.assign(current,row);
    var fromDraft=!archived&&s===UI.sheet&&s?.back?.type==='habit-edit'&&!s.back.id;
    if(s&&s===UI.sheet&&s.type==='habit'&&s.id===id)closeSheet();
    render();
    var reverse={expected:{finished:row.finished,paused:row.paused??null,updated_at:row.updated_at??null},previousPause:expected.paused};
    var message=archived?'Привычка в архиве. Отметки сохранены.':row.paused?'Привычка восстановлена на паузе.':'Привычка восстановлена.';
    toast(message+(fromDraft?' Черновик остался отдельно.':''),
      undo?null:function(){if(currentSession(owner,epoch))return setHabitArchived(id,!archived,reverse);},archived?'Вернуть':'Отменить');
    return true;
  }catch(e){if(currentSession(owner,epoch)){err(e);reloadSoon();}return false;}
  finally{habitChanging.delete(id);}
}

/* =================== Действия =================== */
var logoutPending=false;
function currentSubstep(t,id){
  var found=(t?.subs||[]).filter(function(s){return s.id===id;});
  return id&&found.length===1?found[0]:null;
}
function substepContext(s){
  var t=findTask(s.id),step=currentSubstep(t,s.key);
  if(!step||!currentSession(s.user,s.epoch)||t.owner!==ME||t.done||t.archived_at||
    s.revision!==(t.action_revision||null)||!sameValue(t.subs,s.original))return null;
  if(s.stepReviewDay&&!stepReviewStillCurrent(s,t))return null;
  if(s.weekStepCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekStepCheck,t))return null;
  if(s.decisionCheck&&(!stepPlanCurrent(s,t)||step.done||step.t!==s.decisionCheck.step))return null;
  if(s.shortChoice&&nextShortCurrent(t,s.shortChoice)!==step)return null;
  if(s.alternativeReturn&&listAlternative(t,s.alternativeReturn.scope)!==step)return null;
  if(s.listReturn&&(!listStepAllowed(t,step)||!canEstimate(t)||DAYPLAN.firstIncomplete(t)!==step))return null;
  return {task:t,step:step,next:!step.done&&DAYPLAN.firstIncomplete(t)!==step};
}
function todayBreakBudget(t){
  if(!t||UI.view!=='tasks'||UI.tasksMode!=='today')return null;
  var p=todaySnapshot().p;
  return p.next===t&&!p.future&&p.nextReason==='review'&&nextBreakable(t,p.budget)?p.budget:null;
}
function startTodayBreak(t,el){
  var budget=todayBreakBudget(t),step=DAYPLAN.firstIncomplete(t);
  if(!budget||UI.sheet||!el?.isConnected||!el.closest('.day-plan')||el.dataset.rev!==(t.action_revision||'')){render();return;}
  UI.sheet={type:'next-break',id:t.id,key:step?.id,fromToday:T(),split:true,budget:budget,epoch:sessionEpoch,
    revision:t.action_revision||null,original:(t.subs||[]).map(function(x){return {...x};}),parts:step?.t||''};
  renderSheet(true);document.getElementById('sub-parts')?.focus();
}
function carryBreakAllowed(scope,t){
  if(!carryReviewCurrent(scope,t)||!canEstimate(t))return false;
  var choice=inboxStepChoice(t,scope.query||''),step=choice.step;
  if(choice.blocked||choice.found)return false;
  return step?currentSubstep(t,step.id)===step:!(t.subs||[]).length;
}
function carryBreakContext(s,t){
  var scope=s.carrySource.list?dayFoldState().carryList:PlanBudget;
  if(UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||scope?.review!==s.carrySource.review||
     s.epoch!==sessionEpoch||!carryBreakAllowed(scope,t)||s.revision!==(t.action_revision||null)||
     t.due_date!==s.carrySource.plan||t.deadline_date!==s.carrySource.deadline||!sameValue(t.subs||[],s.original))return null;
  var snap=todaySnapshot(),budget=snap.slot?snap.p.budget:null;
  if(budget&&snap.p.upcoming?.due_time)budget=Math.min(budget,Math.max(0,clockMinutes(snap.p.upcoming.due_time.slice(0,5))-clockMinutes(snap.clock)));
  return {task:t,step:DAYPLAN.firstIncomplete(t),budget:budget||null};
}
function nextBreakContext(s){
  if(s.carrySource)return carryBreakContext(s,findTask(s.id));
  var t=findTask(s.id),budget=s.fromToday?s.fromToday===T()&&todayBreakBudget(t):nextChoiceBudget(t,s.shortChoice);
  if(!budget||s.epoch!==sessionEpoch||!nextBreakable(t,budget)||s.revision!==(t.action_revision||null)||
     !sameValue(t.subs||[],s.original))return null;
  var step=DAYPLAN.firstIncomplete(t);
  return (step?.id||null)===(s.key||null)?{task:t,step:step,budget:budget}:null;
}
function firstPartPicker(budget){
  var values=budget?[2,5,15].filter(function(n){return n<=budget;}):[5,15,30];
  if(budget&&budget<15&&!values.includes(budget))values.push(budget);
  return '<span class="gl">Время первого шага</span><div class="step-picker" role="group" aria-label="Время первого шага">'+
    values.concat('').map(function(n){
      return '<button type="button" data-a="firstPartTime" data-v="'+n+'">'+(n?n+' мин':'Без оценки')+'</button>';
    }).join('')+'</div>';
}
function restoreParts(s,task){
  if(s.partsKey)return;
  s.partsKey=JSON.stringify([s.type,s.id,s.key]);
  s.partsBase=s.parts;s.partsTitle=task.title;
  var drafts=PlanBudget.partDrafts,d=drafts.get(s.partsKey);
  if(!d)return;
  if(d.title!==task.title||s.revision!==d.revision||!sameValue(s.original,d.original)){
    drafts.delete(s.partsKey);return;
  }
  s.parts=d.parts;s.otherParts=d.otherParts;s.prepend=d.prepend;s.partDraft=d;s.restoredParts=true;
}
function rememberParts(s){
  if(s!==UI.sheet||s.epoch!==sessionEpoch||!s.partsKey||!s.split||s.busy)return;
  if(s.clearedParts&&((s.prepend?s.otherParts:s.parts)!==s.partsBase||(s.prepend?s.parts:s.otherParts))){
    s.clearedParts=null;var reset=document.querySelector("#sub-split [data-a=partsReset]");if(reset)reset.textContent="Начать заново";
  }
  var drafts=PlanBudget.partDrafts;
  if((s.prepend?s.otherParts:s.parts)===s.partsBase&&!(s.prepend?s.parts:s.otherParts)){
    drafts.delete(s.partsKey);s.partDraft=null;return;
  }
  s.partDraft={title:s.partsTitle,revision:s.revision,original:s.original,parts:s.parts,otherParts:s.otherParts,prepend:!!s.prepend};
  drafts.set(s.partsKey,s.partDraft);
}
function partsNotice(s){
  return s.restoredParts?'<p class="gh" data-parts-draft>Восстановлен черновик из этой вкладки. <button type="button" class="link" data-a="partsReset"'+(s.busy?' disabled':'')+'>'+(s.clearedParts?'Вернуть черновик':'Начать заново')+'</button></p>':'';
}
function nextBreakForm(s){
  var ctx=nextBreakContext(s);
  if(!ctx)return '<p role="status">План или доступное время изменились. Проверь выбор ещё раз.</p><textarea class="fld" readonly aria-label="Твои шаги">'+esc(s.parts)+'</textarea>'+(s.otherParts?'<textarea class="fld" readonly aria-label="Другой вариант">'+esc(s.otherParts)+'</textarea>':'')+'<button class="btn2" data-a="close">К выбору дела</button>';
  restoreParts(s,ctx.task);
  s.budget=ctx.budget;
  s.taskMinutes=ctx.task.estimate_min;
  var limit=!s.budget?'':s.fromToday&&!currentWindow(T(),nowHM())?'Ориентир для первого шага — до '+s.budget+' мин. ':'Сейчас есть '+s.budget+' мин. ';
  if(s.carrySource)limit+='План останется на '+deadlineDate(ctx.task.due_date)+'. ';
  var change=ctx.step?(s.prepend?'Новые действия появятся перед «'+esc(ctx.step.t)+'». ':'Вместо «'+esc(ctx.step.t)+'» появятся новые шаги. '):'';
  return '<form id="sub-split"><p class="day-next"><b>'+esc(ctx.task.title)+'</b></p>'+
    partsNotice(s)+'<p class="gh">'+limit+change+'Оценка всей задачи и срок не изменятся.</p>'+
    (ctx.step?'<button class="link" type="button" data-a="breakMode"'+(s.busy?' disabled':'')+'>'+(s.prepend?'Вернуться к разделению':'Добавить перед ним, не заменяя')+'</button>':'')+
    '<label><span class="gl">По одному действию на строку</span><textarea rows="4" class="fld" id="sub-parts" placeholder="Например: открыть проект ['+Math.min(s.budget||5,5)+' мин]"'+(s.busy?' disabled':'')+'>'+esc(s.parts)+'</textarea></label>'+
    firstPartPicker(s.budget)+'<p class="gh" role="status"></p><button class="btn" type="submit">'+(s.prepend?'Добавить перед шагом':ctx.step?'Заменить шаг':'Добавить шаги')+'</button>'+
    (s.shortChoice?'<button class="btn2" type="button" data-a="partsStart" hidden>Сохранить и выбрать на сейчас</button>':'')+'</form>';
}
function updateParts(s,form){
  var rows=stepLines(s.parts),total=0,unknown=0;
  form.querySelectorAll('[data-a="firstPartTime"]').forEach(function(btn){
    btn.disabled=s.busy||!rows.length;
    btn.setAttribute('aria-pressed',String(!!rows.length&&String(rows[0].estimate_min||'')===btn.dataset.v));
  });
  rows.forEach(function(r){if(r.estimate_min)total+=r.estimate_min;else unknown++;});
  if(s.type==='next-break'){
    var min=s.key&&!s.prepend?2:1,n=rows[0]?.estimate_min;
    form.querySelector('[role="status"]').textContent=rows.length<min?(min===2?'Нужно хотя бы две непустые строки.':'Запиши одно небольшое действие.'):
      !s.budget?(n?'Первый шаг: '+n+' мин.':'Время первого шага можно указать позже.'):
      !n?'Чтобы проверить время, добавь к первому шагу ['+Math.min(s.budget,5)+' мин] или свою оценку.':
      n<=s.budget?'Первый шаг по оценке помещается: '+n+' из '+s.budget+' мин.':'На первый шаг не хватает '+(n-s.budget)+' мин. Можно сохранить на потом.';
    if(rows.length){
      var status=form.querySelector('[role="status"]');
      status.textContent+=' Шагов: '+rows.length+(total?' · по оценкам: '+total+' мин':'')+(unknown?' · без оценки: '+unknown:'')+'.';
      var kept=s.original.filter(function(step){return s.prepend||step.id!==s.key;});
      var known=total+(DAYPLAN.stepFacts(kept)?.known||0);
      if(s.carrySource?.query&&rows.length>=min){
        var task=findTask(s.id),probe=s.original.slice(),at=probe.findIndex(function(x){return x.id===s.key;});
        if(at<0)at=0;
        probe.splice(at,s.key&&!s.prepend?1:0,...rows);
        if(task&&!taskSearch(s.carrySource.query)({...task,subs:probe}))status.textContent+=' После сохранения задача не совпадёт с поиском. Её можно будет открыть отдельно.';
      }
      if(s.taskMinutes&&known>s.taskMinutes)status.textContent+=' На оставшиеся шаги нужно минимум '+known+' мин, на задачу указано '+s.taskMinutes+' мин.';
    }
    var start=form.querySelector('[data-a="partsStart"]');
    if(start){start.hidden=rows.length<min||!n||n>s.budget;start.style.display=start.hidden?'none':'';start.disabled=s.busy||start.hidden;}
    form.querySelector('[type="submit"]').disabled=s.busy||rows.length<min;
    return;
  }
  form.querySelector('[role="status"]').textContent=rows.length<2?'Нужно хотя бы две непустые строки.':
    'Шагов: '+rows.length+(total?' · по оценкам: '+total+' мин':'')+(unknown?' · без оценки: '+unknown:'')+'.';
  form.querySelector('[type="submit"]').disabled=s.busy||rows.length<2;
}
function focusDayHeading(){
  var heading=document.getElementById('day-focus');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'start'});}
}
function startSavedParts(s,pick){
  if(UI.sheet!==s||s.epoch!==sessionEpoch||pick.day!==T()||pick.before!==PlanBudget.manualNext)return false;
  var task=findTask(s.id),budget=nextChoiceBudget(task,s.shortChoice),n=task&&DAYPLAN.stepMinutes(DAYPLAN.firstIncomplete(task));
  if(!budget||!n||n>budget||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all')return false;
  dayFoldState().plannedList.choice=null;
  interruptedTask(T(),nowHM());pick.prior=PlanBudget.interrupted;
  switchTodayNext(s.id,pick.before?.id);pick.selected=PlanBudget.manualNext;pick.interrupted=PlanBudget.interrupted;
  UI.sheet=null;window.SITENAV?.returning();render();focusDayHeading();return true;
}
async function saveParts(s,startNow){
  if(UI.sheet!==s||!s.split||s.busy)return;
  var fromChoice=s.type==='next-break',ctx=fromChoice?nextBreakContext(s):substepContext(s),rows=stepLines(s.parts);
  if(!ctx||ctx.step?.done){renderSheet();return;}
  if(fromChoice&&s.budget!==ctx.budget){renderSheet();toast('Доступное время изменилось. Проверь первый шаг.');return;}
  var replace=ctx.step&&!s.prepend;
  if(rows.length<(replace?2:1))return;
  if(startNow&&(!s.shortChoice||!rows[0].estimate_min||rows[0].estimate_min>ctx.budget))return;
  var pick=startNow?{day:T(),before:PlanBudget.manualNext,sheet:s}:null;
  var changed=(ctx.task.subs||[]).slice(),first=Object.assign({},replace?ctx.step:{id:crypto.randomUUID()},rows[0]);
  if(!rows[0].estimate_min)delete first.estimate_min;
  var rest=rows.slice(1).map(function(r){return Object.assign({id:crypto.randomUUID()},r);});
  var at=changed.indexOf(ctx.step);
  changed=ctx.step?changed.slice(0,at).concat(first,rest,changed.slice(at+(replace?1:0))):[first].concat(rest);
  s.busy=true;renderSheet();
  try{
    if(await writeSubsteps(ctx.task,changed,(replace?'Шаг разделён на части: ':'Добавлено шагов: ')+rows.length,null,pick)){
      if(s.carrySource)rememberCarryResult(s,changed);
      if(s.epoch===sessionEpoch&&PlanBudget.partDrafts.get(s.partsKey)===s.partDraft)PlanBudget.partDrafts.delete(s.partsKey);
      returnFromSubstep(s);
    }
  }finally{s.busy=false;if(UI.sheet===s)renderSheet();}
}
function substepForm(s){
  var ctx=substepContext(s);
  if(!ctx)return '<p role="status">'+(s.shortChoice?'План или доступное время изменились. Проверь выбор ещё раз.':'Задача изменилась. Открой шаг заново.')+' Твой текст:</p><p class="gh">'+(s.split?'<textarea class="fld" readonly aria-label="Твои шаги">'+esc(s.parts)+'</textarea>':esc(s.text)+(s.minutes?' · '+esc(s.minutes)+' мин':''))+'</p><button class="btn2" data-a="close">К задаче</button>';
  var hint=ctx.step.done?'Выполненный шаг останется отмеченным.':ctx.next?'Можно поставить этот шаг первым среди незавершённых.':'Это следующий шаг задачи.';
  if(s.shortChoice)hint+=' Порядок в задаче изменится. Выбрать дело на сейчас можно будет отдельно.';
  if(isShared(listOf(ctx.task))||ctx.task.assignee&&ctx.task.assignee!==ME)hint+=' Изменения будут видны и другим участникам.';
  if(s.split)restoreParts(s,ctx.task);
  if(s.split)return '<form id="sub-split"><p class="day-next"><b>'+esc(s.base)+'</b>'+(s.originalMinutes?' · '+s.originalMinutes+' мин':'')+'</p>'+
    partsNotice(s)+'<p class="gh">Вместо этого шага появятся новые. '+hint+'</p>'+
    '<label><span class="gl">По одному действию на строку</span><textarea rows="5" class="fld" id="sub-parts"'+(s.busy?' disabled':'')+'>'+esc(s.parts)+'</textarea></label>'+
    firstPartPicker()+'<p class="gh">Время можно указать в каждой строке: Открыть проект [5 мин]. Оценка всей задачи не изменится.</p>'+
    '<p class="gh" role="status"></p><div class="step-options"><button type="submit" class="btn">Заменить шаг</button>'+
    '<button type="button" class="link" data-a="subUnsplit"'+(s.busy?' disabled':'')+'>К исходному шагу</button></div></form>';
  return '<form id="sub-editor"><label><span class="gl">Текст шага</span>'+FORMUI.line('class="fld" id="sub-text"'+(s.busy?' disabled':''),s.text)+'</label>'+
    '<label><span class="gl">Время шага, минут · необязательно</span><input id="sub-minutes" class="fld" inputmode="numeric" autocomplete="off" aria-describedby="sub-time-hint" value="'+esc(s.minutes)+'"'+(s.busy?' disabled':'')+'></label>'+
    '<div class="step-picker" role="group" aria-label="Быстрая оценка шага">'+['5','15','30',''].map(function(value){
      return '<button type="button" data-a="subMinutes" data-v="'+value+'"'+(s.busy?' disabled':'')+'>'+(value?value+' мин':'Без оценки')+'</button>';
    }).join('')+'</div>'+
    '<p id="sub-time-hint" class="gh" role="status"></p><p class="gh">'+hint+'</p><div class="step-options">'+
    (ctx.next?'<button type="button" class="btn" data-a="subNext">Сделать следующим</button>':'')+
    '<button type="submit" class="'+(ctx.next?'btn2':'btn')+'">Сохранить шаг</button>'+
    (!ctx.step.done?'<button type="button" class="link" data-a="subSplit">Разбить шаг на части</button>':'')+
    '<button class="link warn" type="button" data-a="subRemove">Удалить пункт</button></div></form>';
}
function stepDuration(s){
  var value=s.minutes.trim();
  if(!value)return null;
  return /^[0-9]+$/.test(value)?DAYPLAN.minutes(value,1)||false:false;
}
function updateSubButtons(s){
  var form=document.getElementById('sub-editor');if(!form)return;
  var text=s.text.trim(),duration=stepDuration(s),dirty=text!==s.base||duration!==s.originalMinutes;
  var total=DAYPLAN.minutes(findTask(s.id)?.estimate_min,1);
  form.querySelectorAll('[data-a="subMinutes"]').forEach(function(b){
    b.setAttribute('aria-pressed',String(duration!==false&&b.dataset.v===String(duration??'')));
  });
  form.querySelector('#sub-minutes').setAttribute('aria-invalid',String(duration===false));
  form.querySelector('#sub-time-hint').textContent=duration===false?'Введи целое число от 1 до 1440 или оставь поле пустым.':
    (total?'Вся задача: '+total+' мин. ':'Время всей задачи не задано. ')+(total&&duration>total?'Шаг длиннее задачи. Проверь оценки.':'Время шага не прибавляется к плану дня.');
  var next=form.querySelector('[data-a="subNext"]');
  if(next){next.textContent=dirty?'Сохранить и сделать следующим':'Сделать следующим';next.disabled=s.busy||!text||duration===false;}
  form.querySelector('[type="submit"]').disabled=s.busy||!text||!dirty||duration===false;
  var split=form.querySelector('[data-a="subSplit"]');
  if(split)split.disabled=s.busy||text!==s.base.trim()||duration!==s.originalMinutes;
  form.querySelector('[data-a="subRemove"]').disabled=s.busy;
}
function returnFromSubstep(s){
  if(UI.sheet!==s)return;
  UI.sheet=s.back&&findTask(s.id)?s.back:null;
  window.SITENAV?.returning();renderSheet(true);
  if(s.carrySource){
    var root=document.querySelector(reviewRoot(s.carrySource.list?dayFoldState().carryList||{}:PlanBudget));
    var back=root?.querySelector('[data-a="carryBreak"]')||root?.querySelector('h2,button')||document.getElementById('carry-q');
    back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'center'});return;
  }
  if(s.stepReviewDay&&s.stepReviewDay===stepReviewDate()){
    var row=Array.from(document.querySelectorAll('[data-a="stepReviewEstimate"]')).find(function(b){return b.dataset.id===s.id;});
    row?.focus({preventScroll:true});row?.scrollIntoView?.({block:'nearest'});return;
  }
  if(s.fromToday){
    var controls=Array.from(document.querySelectorAll('.day-plan [data-id]')).filter(function(el){return el.dataset.id===s.id;});
    var button=controls.find(function(el){return el.dataset.a===(s.key?'daySplit':'dayStep');})||
      controls.find(function(el){return el.dataset.a==='dayStep';})||document.getElementById('day-focus');
    button?.focus({preventScroll:true});button?.scrollIntoView?.({block:'nearest'});return;
  }
  if(s.shortChoice){
    var list=dayFoldState().plannedList,box=document.getElementById('planned-results');
    if(s.type==='next-break'&&box&&list?.choice===s.shortChoice&&list.day===T())box.innerHTML=nextOptions(list);
    var result=Array.from(document.querySelectorAll('.next-options button[data-id]')).find(function(b){return b.dataset.id===s.id;});
    var target=result||document.querySelector('[data-a="nextFit"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});return;
  }
  if(s.alternativeReturn){
    var ref=s.alternativeReturn;
    if(taskPages()===ref.pages&&ref.pages.showSteps&&ref.pages.query===ref.query&&ref.pages.stepScope===ref.scope){
      var choice=Array.from(document.querySelectorAll('#step-alternatives button,#task-page-steps [data-a="open"]')).find(function(b){return b.dataset.id===ref.id;});
      (choice||document.querySelector('[data-a="stepScope"][aria-pressed="true"]'))?.focus({preventScroll:true});
    }
    return;
  }
  if(s.decisionCheck){
    var match=Array.from(document.querySelectorAll('.decision-matches [data-a="grMatchEdit"]')).find(function(b){return b.dataset.v===s.id&&b.dataset.step===s.key;});
    match?.focus({preventScroll:true});return;
  }
  if(s.listReturn){focusListStep(s.listReturn,'listStepTime');return;}
  var root=UI.sheet?document.getElementById('sheet'):document.querySelector('.detail');
  var box=root?.querySelector('.sb');if(box)box.scrollTop=s.scroll;
  var target=Array.from(root?.querySelectorAll('[data-a="subEdit"]')||[]).find(function(b){return b.dataset.id===s.id&&b.dataset.v===s.key;});
  target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
}
async function saveSubstep(s,mode){
  if(!s||s.type!=='sub-edit'||s!==UI.sheet||s.busy)return;
  var ctx=substepContext(s);if(!ctx){renderSheet();return;}
  var t=ctx.task,step=ctx.step,text=s.text.trim(),next=mode==='next';
  var duration=stepDuration(s);
  if(mode!=='delete'&&(!text||duration===false||next&&!ctx.next||!next&&text===s.base&&duration===s.originalMinutes))return;
  if(next&&s.todayAlternative){
    var p=todaySnapshot().p;
    if(s.todayAlternative!==T()||p.next?.id!==t.id||!todayAlternatives(p).includes(step)||!duration||duration>p.budget){
      toast('Проверь время: выбранный шаг сейчас не помещается или план изменился.');return;
    }
  }
  var changed=t.subs.map(function(item){
    if(item!==step)return item;
    var updated=Object.assign({},item,{t:text});
    if(duration!==s.originalMinutes){
      if(duration===null)delete updated.estimate_min;else updated.estimate_min=duration;
    }
    return updated;
  });
  if(next){
    // Leave completed items in their original positions.
    var pending=changed.filter(function(item){return !item.done;}),index=pending.findIndex(function(item){return item.id===s.key;});
    pending.unshift(pending.splice(index,1)[0]);
    var i=0;changed=changed.map(function(item){return item.done?item:pending[i++];});
  }else if(mode==='delete')changed=t.subs.filter(function(item){return item!==step;});
  s.busy=true;renderSheet();
  try{
    if(await writeSubsteps(t,changed,next?'Следующий шаг выбран':mode==='delete'?'Пункт убран':duration!==s.originalMinutes?'Шаг сохранён':'Текст шага сохранён'))returnFromSubstep(s);
  }finally{s.busy=false;if(UI.sheet===s)renderSheet();}
}
async function markSubstep(t,step){
  var marked={...step,done:!step.done};
  if(marked.done&&canEstimate(t)&&!t.assignee&&!hiddenTask(t)&&mineVisible(t)&&t.status!=='pending')marked.done_day=T();
  else delete marked.done_day;
  var changed=t.subs.map(function(item){return item===step?marked:item;});
  return writeSubsteps(t,changed,step.done?'Отметка подзадачи снята':'Подзадача выполнена','Отметка уже сохранена.');
}
async function writeSubsteps(t,changed,message,confirmed,pick){
  var owner=ME,epoch=sessionEpoch,id=t.id,readBack=false;
  var before=await patchTask(id,{subs:changed},{action_revision:t.action_revision||null},function(row){
    readBack=sameValue(row.subs,changed)&&!row.archived_at&&!!row.done===!!t.done&&row.due_date===t.due_date;
    return readBack;
  });
  if(!before||!currentSession(owner,epoch))return;
  var current=findTask(id);
  if(!current||!sameValue(current.subs,changed))return;
  if(pick){
    var outcome=startSavedParts(pick.sheet,pick)?'Шаг выбран на сейчас.':'Шаги сохранены. План изменился — проверь выбор.';
    message=confirmed=outcome;
  }
  // A read confirms the state, not which device wrote it. Never undo someone else's edit.
  if(readBack){toast(confirmed||'Изменение уже сохранено.');return true;}
  var revision=current.action_revision||null;
  toast(message,async function(){
    if(!currentSession(owner,epoch))return;
    var carry=UI.view==='inbox'?PlanBudget.inboxList:dayFoldState().carryList,review=carry?.review;
    var atResult=review?.stepResult?.id===id&&!UI.sheet&&document.querySelector(reviewRoot(carry)+' [data-carry-result]');
    var restored=await patchTask(id,{subs:before.subs},{action_revision:revision});
    if(atResult&&restored&&currentSession(owner,epoch)&&!UI.sheet&&carry===(UI.view==='inbox'?PlanBudget.inboxList:dayFoldState().carryList)&&carry.review===review&&review.current===id){
      var trigger=document.querySelector(reviewRoot(carry)+' [data-a="'+(atResult.hasAttribute('data-step-done')?'carryDone':'carryBreak')+'"]');
      if(trigger?.dataset.id===id){trigger.focus({preventScroll:true});trigger.scrollIntoView?.({block:'center'});}
    }
    if(restored&&currentSession(owner,epoch)&&pick?.selected&&PlanBudget.manualNext===pick.selected&&pick.day===T()){
      if(PlanBudget.interrupted===pick.interrupted)saveInterrupted(pick.prior);
      chooseTodayNext(pick.before?.id||null);render();
    }
    return restored;
  });
  return true;
}
var A={
  toLogin:function(){authScreen('login');},toReset:function(){authScreen('reset');},
  retryBoot:function(){if(document.getElementById('load-failure'))return start();},
  todayGoal:function(goal,id,el){
    if(!el?.isConnected||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||UI.sheet||
       !window.SITENAV?.captureReturn||staleDayAction())return;
    var state=todaySnapshot(),task=state.p.next;
    if(el.dataset.day!==state.today||task?.id!==id||nextGoal(task,state.focusIds.includes(id)?state.goal.id:null)?.id!==goal){
      render();toast('План или связь с целью изменились.');return;
    }
    GROWTH.openSourceGoal(goal,{kind:'today',id:id,restore:SITENAV.captureReturn()});
  },
  sourceGoal:function(goal,id,el){
    var kind=el?.dataset.kind,s=UI.sheet;
    if(!el?.isConnected||!window.SITENAV?.captureReturn)return;
    if(kind==='habitSearch'){
      var root=id==='today-habit-q'?'#today-habit-results':id==='habit-q'?'#habit-results':id==='cal-day-q'?'#cal-day-results':'';
      if(s||!root||!el.closest(root+' [data-habit-goal-match]')||el.dataset.v!==goal||el.dataset.id!==id||staleDayAction())return;
      var query=document.getElementById(id)?.value,matchedHabit=findHabit(el.dataset.ref);
      if(!query||!matchedHabit||!searchHabits([matchedHabit],query).via.get(matchedHabit.id)?.some(function(g){return g.id===goal;})){
        render();toast('Связь с целью изменилась. Проверь результаты поиска.');return;
      }
      GROWTH.openSourceGoal(goal,{kind:kind,id:id,restore:SITENAV.captureReturn()});return;
    }
    if(kind==='habitReturn'||kind==='habitRing'){
      var ring=kind==='habitRing',place=ring?todayHabitState().lastMark:PlanBudget.returnMark;
      if(s||!place||place.id!==id||el.dataset.day!==T()||staleDayAction())return;
      if(ring){
        if(!el.closest('[data-ring-mark]')||UI.view!=='tasks'||UI.tasksMode!=='today'||todayHabitState().mode||
           place.query!==todayHabitState().query||place.day!==T()||place.count!==cnt(findHabit(id)||{},T()))return;
      }else if(!el.closest('[data-return-mark]')||!returnPlaceActive(place))return;
      var habit=findHabit(id),state=habit&&habitToday(habit,place.day);
      if(!state||!state.known||!state.count||state.status||habit.owner!==ME||
         !minimumGoals().some(function(g){return g.id===goal&&g.link_habit_ids.includes(id);})){
        render();toast('Отметка или связь с целью изменилась.');return;
      }
      GROWTH.openSourceGoal(goal,{kind:kind,id:id,restore:SITENAV.captureReturn()});return;
    }
    if(kind==='carry'){
      if(s||!el.closest('.day-review')||el.closest('#inbox-results')||el.dataset.v!==goal||el.dataset.id!==id||staleDayAction())return;
      var scope=carryScope(el),task=findTask(id);
      if(!carryReviewCurrent(scope,task)||el.dataset.rev!==(task.action_revision||'')||
         !goalOrigins('task',task).some(function(ref){return ref.goal.id===goal&&ref.goal.status==='active';})){
        render();toast('Задача или связь с целью изменилась.');return;
      }
      GROWTH.openSourceGoal(goal,{kind:kind,id:id,filtered:scope!==PlanBudget,restore:SITENAV.captureReturn()});return;
    }
    if(kind==='inbox'){
      if(s||!el.closest('#inbox-results [data-inbox-links]')||el.dataset.v!==goal||el.dataset.id!==id||staleDayAction())return;
      var row=findTask(id);
      if(!inboxReviewTask(row,PlanBudget.inboxList)||!inboxCandidate(row)||el.dataset.rev!==(row.action_revision||'')||
         !inboxGoals().some(function(g){return g.id===goal&&g.link_task_ids?.includes(id);})){
        render();toast('Задача или связь с целью изменилась.');return;
      }
      GROWTH.openSourceGoal(goal,{kind:kind,id:id,restore:SITENAV.captureReturn()});return;
    }
    if(!['task','habit'].includes(kind))return;
    if(s?s.type!==kind||s.id!==id:kind!=='task'||UI.sel!==id)return;
    var item=kind==='task'?findTask(id):findHabit(id);
    if(!goalOrigins(kind,item).some(function(r){return r.goal.id===goal;})){
      render();toast('Связь с целью изменилась.');return;
    }
    var restore=SITENAV.captureReturn();
    GROWTH.openSourceGoal(goal,{kind:kind,id:id,restore:restore});
  },
  go:function(v){UI.view=v;if(v==='tasks'){UI.filter='all';UI.tasksMode='today';UI.taskQuery='';}UI.sel=null;render();try{window.scrollTo(0,0);}catch(e){}},
  habitHelp:function(){UI.habitHelp=!UI.habitHelp;render();},
  habitLegend:function(){UI.habitLegend=!UI.habitLegend;render();},
  resumeMinimum:recordResume,resumeRest:recordResume,
  dayMinimum:recordDayMinimum,dayRest:recordDayMinimum,
  pendingMinimum:recordPendingMinimum,pendingRest:recordPendingMinimum,
  habitStepJump:function(v,id,el){
    if(UI.sheet||!el?.isConnected||!el.closest('.day-plan')||staleDayAction())return;
    var target=pairedHabitAction(el.previousElementSibling?.querySelector('[data-a="dayMinimum"],[data-a="resumeMinimum"]'));
    if(!target){syncHabitShortcuts();return;}
    target.focus({preventScroll:true});target.closest('.habit-minimum')?.scrollIntoView?.({block:'center'});
  },
  todayHabitMode:changeTodayHabits,habitAddToday:addPendingHabit,returnStarted:openReturnedHabit,
  habitMore:function(){if(UI.view==='habits'){UI.habitLimit+=10;render();}},
  habitDecided:function(day,id,el){
    if(UI.view!=='habits'||!UI.habitPending||UI.sheet||!el?.isConnected||day!==T()||staleDayAction())return;
    UI.habitDecidedDay=UI.habitDecidedDay===day?null:day;render();
    (document.querySelector('#habit-results [data-a="habitDecided"]')||document.querySelector('[data-a="habitPending"]'))?.focus({preventScroll:true});
  },
  habitPartial:function(day,id,el){
    if(UI.view!=='habits'||!UI.habitPending||UI.sheet||!el?.isConnected||day!==T()||staleDayAction())return;
    UI.habitReturn=false;UI.habitPartial=!UI.habitPartial;UI.habitLimit=10;UI.habitSpot=null;render();
    (document.querySelector('#habit-results [data-a="habitPartial"]')||document.querySelector('[data-a="habitPending"]'))?.focus({preventScroll:true});
  },
  habitReturn:function(){
    if(UI.view!=='habits'||!UI.habitPending||UI.sheet)return;
    UI.habitPartial=false;UI.habitReturn=!UI.habitReturn;UI.habitLimit=10;UI.habitSpot=null;render();
    document.querySelector('#habit-results [data-a="habitReturn"]')?.focus({preventScroll:true});
  },
  habitResume:resumeListedHabit,
  habitPaused:function(){
    if(UI.view!=='habits'||UI.sheet)return;
    UI.habitPending=false;UI.habitReturn=false;UI.habitPartial=false;UI.habitDecidedDay=null;UI.resumedHabit=null;UI.habitPaused=!UI.habitPaused;UI.habitLimit=10;UI.habitSpot=null;render();
    document.querySelector('[data-a="habitPaused"]')?.focus({preventScroll:true});
  },
  habitCalendar:function(day,id,el){
    if(UI.view!=='habits'||UI.sheet||!el?.isConnected||!el.closest('[data-habit-tasks]')||staleDayAction())return;
    var state=habitLoadState();
    if(!state.open||state.day!==day||day<T()||day>addDays(T(),6)||!asDay(day))return;
    visitCalendarDay(day,'habits');
  },
  habitCalendarBack:function(day,id,el){
    if(UI.view!=='calendar'||UI.sheet||!el?.isConnected||UI.calDay!==day||PlanBudget.calendarOrigin?.view!=='habits'||PlanBudget.calendarOrigin.day!==day||staleDayAction())return;
    window.SITENAV?.returning();A.go('habits');focusHabitCalendar();
  },
  weekSignalOpen:openWeekSignal,
  resetWeekSignals:function(v,id,el){
    var s=UI.sheet,h=s?.weekSignal&&findHabit(s.id);
    if(!el?.isConnected||!el.closest('[data-week-draft]')||!habitPaceAllowed(h)||s.updated_at!==h.updated_at||taskSaving.has(s)||TP)return;
    s.times=reminderTimes([h.remind].concat(h.remind_at||[]));s.remind_every=h.remind_every||0;
    renderSheet();document.querySelector('[data-week-draft]')?.focus({preventScroll:true});
  },
  weekSignals:refreshLoadSignals,
  habitLoad:changeHabitLoad,
  habitLoadOpen:function(day,id,el){
    if(UI.sheet||UI.view!=='habits'||!el?.isConnected||!el.closest('#habit-results [data-habit-load]')||staleDayAction())return;
    var state=habitLoadState(),h=findHabit(id);
    if(!state.open||state.day!==day||!habitPaceAllowed(h)||h.started_on&&day<h.started_on||!sched(h,day)||
       !searchHabits([h],UI.habitQuery).rows.length){render();return;}
    A.habOpen(null,id);UI.sheet.loadDay=day;
    var pace=document.querySelector('#sheet [data-a="habitPaceEdit"]');
    pace?.focus({preventScroll:true});pace?.scrollIntoView?.({block:'center'});
  },
  habitRevealMatches:function(v,id,el){
    if(UI.view!=='habits'||UI.sheet||!el?.isConnected||!el.closest('#habit-results')||!UI.habitQuery.trim())return;
    UI.habitPending=false;UI.habitPaused=false;UI.habitReturn=false;UI.habitPartial=false;
    UI.habitDecidedDay=null;UI.habitSpot=null;UI.habitLimit=10;render();
    var first=document.querySelector('#habit-results .habrow .tb')||document.getElementById('habit-q');
    first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'nearest'});
  },
  habitPending:function(){if(UI.view==='habits'){UI.habitPaused=false;UI.habitReturn=false;UI.habitPartial=false;UI.habitDecidedDay=null;UI.habitPending=!UI.habitPending;UI.habitLimit=10;render();}},
  calendarEarlier:function(day,id,el){
    var scope=PlanBudget.calEarlier;
    if(UI.view!=='calendar'||UI.cal!=='day'||UI.calDay!==day||UI.sheet||!el?.isConnected||
       el.closest('[data-cal-earlier]')?.dataset.calEarlier!==day||scope?.day!==day||scope.today!==T()||staleDayAction())return;
    var limit=scope.earlierLimit||3,more=el.dataset.more==='1';
    scope.earlierDay=more||scope.earlierDay!==day?day:null;
    scope.earlierLimit=more?limit+3:3;
    render();
    var box=document.querySelector('[data-cal-earlier]');
    var target=more&&box?.querySelectorAll('[data-a="moveOpen"]')[limit]||box?.querySelector('button');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  inboxEarlier:function(day,id,el){
    var scope=PlanBudget.inboxList,box=document.getElementById('inbox-results');
    if(UI.view!=='inbox'||UI.sheet||!box?.contains(el)||scope?.filter!=='week'||scope.review||scope.owner!==ME||
       el.closest('[data-inbox-deadline]')?.dataset.inboxDeadline!==day||!asDay(day)||staleDayAction())return;
    var limit=scope.earlierLimit||3,more=el.dataset.more==='1';
    scope.earlierDay=more||scope.earlierDay!==day?day:null;
    scope.earlierLimit=more?limit+3:3;
    box.innerHTML=inboxResults(personalInbox());
    var group=box.querySelector('[data-inbox-deadline="'+day+'"]');
    (more&&group?.querySelectorAll('[data-a="moveOpen"]')[limit]||group?.querySelector('button'))?.focus({preventScroll:true});
  },
  inboxOutside:function(v,id,el){
    var scope=PlanBudget.inboxList,box=document.getElementById('inbox-results'),state=scope?.review;
    if(UI.view!=='inbox'||UI.sheet||!box?.contains(el)||!state||state.previous||scope.owner!==ME||staleDayAction())return;
    var n=state.outsideLimit||0,more=v==='more';
    state.outsideLimit=more?n+3:n?0:3;
    box.innerHTML=inboxResults(personalInbox());
    var panel=box.querySelector('[data-outside-due]');
    (more&&panel?.querySelectorAll('[data-a="moveOpen"]')[n]||panel?.querySelector('button')||box.querySelector('h2'))?.focus({preventScroll:true});
  },
  inboxForget:function(v,id,el){
    if(UI.view!=='inbox'||UI.sheet||!el?.isConnected||!el.closest('#inbox-results')||PlanBudget.inboxList?.review)return;
    if(PlanBudget.inboxPlace?.bookmark)PlanBudget.inboxPlace.bookmark.forgotten=true;
    PlanBudget.inboxPlace=null;refreshReview(PlanBudget.inboxList,true);
  },
  inboxResume:function(v,id,el){
    if(UI.view!=='inbox'||UI.sheet||!el?.isConnected||!el.closest('#inbox-results')||PlanBudget.inboxList?.review||staleDayAction())return;
    var place=PlanBudget.inboxPlace,rows=inboxPlaceRows(personalInbox(),place);
    if(!rows.length){render();return;}
    var ids=new Set(rows.map(function(t){return t.id;})),skipped=new Set(Array.from(place.skipped).filter(function(k){return ids.has(k);}));
    if(skipped.size===ids.size)skipped.clear();
    UI.inboxQuery=place.query;UI.inboxLimit=place.allLimit;
    PlanBudget.inboxPlace=null;
    PlanBudget.inboxList={inbox:true,day:T(),owner:ME,query:place.query,filter:place.filter,limit:place.limit,
      review:{bookmark:place.bookmark,day:T(),ids:ids,skipped:skipped,returned:place.current}};
    render();
    var target=document.querySelector('#inbox-results .day-review h2');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  inboxFilter:function(key,id,el){
    var scope=PlanBudget.inboxList,box=document.getElementById('inbox-results');
    if(UI.view!=='inbox'||UI.sheet||!box?.contains(el)||!scope||scope.review||scope.day!==T()||
       scope.filter===key||!inboxFilters.some(function(pair){return pair[0]===key;}))return;
    PlanBudget.inboxList={...scope,filter:key,limit:20};
    box.innerHTML=inboxResults(personalInbox());
    (box.querySelector('[data-a="inboxFilter"][aria-pressed="true"]')||document.getElementById('inbox-q'))?.focus({preventScroll:true});
  },
  inboxMore:function(v,id,el){
    var scope=PlanBudget.inboxList;
    if(UI.view!=='inbox'||UI.sheet||!el?.isConnected||!el.closest('#inbox-results')||!scope||scope.review||staleDayAction())return;
    var start=scope.filter?scope.limit:UI.inboxLimit;
    if(scope.filter)scope.limit+=20;else UI.inboxLimit+=20;
    render();
    var target=document.querySelectorAll('#inbox-results .inbox-task [data-a="open"]')[start];
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  taskMode:function(v){UI.view='tasks';UI.filter='all';UI.tasksMode=v==='all'?'all':'today';UI.taskQuery='';UI.sel=null;render();},
  listAlternative:function(v,id,el){
    if(UI.sheet||!document.getElementById('step-alternatives')?.contains(el)||staleDayAction())return;
    var pages=taskPages(),t=findTask(id);
    if(!pages.showSteps||!t||el.dataset.rev!==(t.action_revision||'')||listAlternative(t,pages.stepScope)?.id!==v||
       (UI.filter==='all'?hiddenTask(t):t.list_id!==UI.filter))return;
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit')UI.sheet.alternativeReturn={id:id,key:v,pages:pages,scope:pages.stepScope,query:pages.query};
  },
  listStepPlan:function(v,id,el){
    var ref=listStepContext(v,id,el),guard=ref&&stepPlanGuard(ref.task);
    if(!guard)return;
    UI.sheet={type:'move',id:id,compareDays:true,stepPlan:{ref:ref,guard:guard}};
    renderSheet(true);
  },
  listStepTime:function(v,id,el){
    var ref=listStepContext(v,id,el);
    if(!ref||!canEstimate(ref.task)||DAYPLAN.stepMinutes(ref.step))return;
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit'){
      UI.sheet.listReturn=ref;
      document.getElementById('sub-minutes')?.focus();
    }
  },
  listStepDone:async function(v,id,el,event){
    if(event?.detail>1)return;
    var ref=listStepContext(v,id,el),focused=document.activeElement===el;
    if(!ref||!await markSubstep(ref.task,ref.step)||!focused)return;
    if(document.activeElement!==document.body&&document.activeElement!==el)return;
    focusListStep(ref,'open');
  },
  stepScope:function(v,id,el){
    var box=document.getElementById('task-results'),pages=taskPages();
    if(!box?.contains(el)||UI.sheet||!pages.showSteps||!['all','5','15','30','unknown'].includes(v))return;
    if((pages.stepScope||'all')===v)return;
    var left=el.parentNode.scrollLeft;
    pages.stepScope=v;pages.steps=taskPageSize;pages.showOutside=false;
    box.innerHTML=taskResults(UI.filter==='all'?null:findList(UI.filter));
    var active=box.querySelector('[data-a="stepScope"][aria-pressed="true"]');
    if(active){active.parentNode.scrollLeft=left;active.focus({preventScroll:true});}
  },
  outsideTime:function(v,id,el){
    var box=document.getElementById('task-results'),pages=taskPages();
    if(!box?.contains(el)||UI.sheet||!pages.showSteps||staleDayAction())return;
    pages.showOutside=!pages.showOutside;pages.outside=taskPageSize;
    box.innerHTML=taskResults(UI.filter==='all'?null:findList(UI.filter));
    box.querySelector('[data-a="outsideTime"]')?.focus({preventScroll:true});
  },
  includeTasks:function(v,id,el){
    var box=document.getElementById('task-results'),pages=taskPages();
    if(!box?.contains(el)||UI.sheet||!pages.showSteps)return;
    pages.includeTasks=!pages.includeTasks;pages.steps=taskPageSize;pages.showOutside=false;
    box.innerHTML=taskResults(UI.filter==='all'?null:findList(UI.filter));
    box.querySelector('[data-a="includeTasks"]')?.focus({preventScroll:true});
  },
  taskSteps:function(v,id,el){
    var box=document.getElementById('task-results');
    if(!box?.contains(el)||UI.sheet)return;
    var pages=taskPages();pages.showSteps=!pages.showSteps;pages.showOutside=false;
    if(pages.showSteps&&!!pages.includeTasks!==(v==='tasks')){pages.includeTasks=v==='tasks';pages.steps=taskPageSize;}
    box.innerHTML=taskResults(UI.filter==='all'?null:findList(UI.filter));
    (box.querySelector('[data-a="taskSteps"]')||document.getElementById('task-q'))?.focus({preventScroll:true});
  },
  taskJump:function(g){
    var heading=document.getElementById('task-group-'+g)?.querySelector('h2');if(!heading)return;
    heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'start'});
  },
  taskReturn:function(g){
    var target=Array.from(document.querySelectorAll('#task-jumps button')).find(function(b){return b.dataset.v===g;});
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center',inline:'nearest'});
  },
  taskMore:function(g,id,el){
    if(!el?.isConnected||staleDayAction())return;
    var box=document.getElementById('task-results'),page=document.getElementById('task-page-'+g);
    if(!box||!page?.contains(el))return;
    var start=page.querySelectorAll('.task').length,left=document.getElementById('task-jumps')?.scrollLeft;
    taskPages()[g]=start+taskPageSize;
    box.innerHTML=taskResults(UI.filter==='all'?null:findList(UI.filter));
    var jumps=document.getElementById('task-jumps');if(jumps&&left)jumps.scrollLeft=left;
    var first=document.getElementById('task-page-'+g)?.querySelectorAll('.task [data-a="open"]')[start];
    first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'nearest'});
  },
  filter:function(v){UI.view='tasks';UI.tasksMode='all';UI.filter=v;UI.sel=null;render();},
  foldTop:function(key,id,el){
    if(!['carry','done','upcoming'].includes(key)||staleDayAction())return;
    var list=dayFoldState()[key+'List'],box=document.getElementById(key+'-results');
    if(!box?.contains(el)||list?.day!==T())return;
    var rows=box.querySelectorAll('.task [data-a="open"]'),last=rows[rows.length-1];
    if(!last)return;
    var page=foldPage(list);
    if(page.start){page.start=0;page.limit=12;}
    page.anchor=last.dataset.id;
    if(key==='carry'&&!list.scope&&!list.query.trim())setCarryPlace(list,last.dataset.id);
    box.innerHTML=foldResults(key,list);
    var top=box.parentElement.querySelector('summary');
    top.focus({preventScroll:true});top.scrollIntoView?.({block:'start'});
  },
  carryForget:function(v,id,el){
    var list=dayFoldState().carryList,box=document.getElementById('carry-results');
    if(!box?.contains(el)||UI.sheet||list?.place!==id||staleDayAction())return;
    setCarryPlace(list,'');box.innerHTML=foldResults('carry',list);
    box.parentElement.querySelector('summary')?.focus({preventScroll:true});
  },
  foldResume:function(key,id,el){
    if(!['carry','done','upcoming'].includes(key)||staleDayAction())return;
    var box=document.getElementById(key+'-results');
    if(!box?.contains(el))return;
    if(key==='carry'){
      var list=dayFoldState().carryList;
      if(!list||list.day!==T()||UI.sheet)return;
      if(!list.query.trim()&&!list.scope&&list.place===id){
        var index=list.items.findIndex(t=>t.id===id);
        var task=findTask(id);
        if(index<0||!task||task.done||!mineVisible(task)||hiddenTask(task)||!task.due_date||task.due_date>=T()||task.deadline_date&&task.deadline_date<=T()){
          render();toast('Задачи больше нет в прошлых планах.');return;
        }
        var page=foldPage(list);
        if(index>=list.limit||index<(page.start||0)){
          page.start=index>=48?Math.floor(index/12)*12:0;
          page.limit=Math.ceil((index+1)/12)*12;
          box.innerHTML=foldResults(key,list);
        }
      }
    }
    var target=Array.from(box.querySelectorAll('.task [data-a="open"]')).find(function(b){return b.dataset.id===id;});
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  },
  foldMore:function(key){
    if((key!=='carry'&&key!=='done'&&key!=='upcoming')||staleDayAction())return;
    var list=dayFoldState()[key+'List'],box=document.getElementById(key+'-results');
    if(!box||!list||list.day!==T())return;
    var page=foldPage(list),start=list.limit-(page.start||0);
    page.limit=list.limit+12;box.innerHTML=foldResults(key,list);
    box.querySelectorAll('.task [data-a="open"]')[start]?.focus({preventScroll:true});
  },
  deadlineScope:function(key){
    if(staleDayAction()||!['all','today','past','urgent'].includes(key))return;
    var list=deadlineState().deadlineList,box=document.getElementById('deadlines-results');
    if(!box||!list||list.day!==(list.calendar?UI.calDay:T()))return;
    list.scope=key;list.limit=list.initial;box.innerHTML=deadlineRows(list);
    box.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  },
  deadlinePage:function(direction){
    if(staleDayAction())return;
    var list=deadlineState().deadlineList,box=document.getElementById('deadlines-results');
    if(!box||!list||list.day!==(list.calendar?UI.calDay:T()))return;
    var start=list.limit;
    list.limit=direction==='more'?start+8:list.initial;box.innerHTML=deadlineRows(list);
    var target=direction==='more'?box.querySelectorAll('.task [data-a="open"]')[start]:box.querySelector('[role="status"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  collapsePlanned:function(v,id,el){
    if(!el?.isConnected||staleDayAction())return;
    var list=activePlanList(),box=document.getElementById('planned-results');
    if(!box||!list||list.day!==T())return;
    list.limit=12;box.innerHTML=plannedRows(list);
    var target=box.querySelector('[data-a="morePlanned"]')||document.getElementById('planned-q');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  planImportant:function(v,id,el){
    var list=dayFoldState().plannedList,box=document.getElementById('planned-results');
    if(!list||list.timedView||list.choice||!box?.contains(el)||list.day!==T()||staleDayAction())return;
    var prior=list.beforeImportant;
    if(!list.important)list.beforeImportant={query:list.query,limit:list.limit,unfiltered:list.unfiltered,outside:list.outside};
    list.important=!list.important;
    var restore=!list.important&&prior?.query===list.query;
    list.limit=restore?prior.limit:12;list.outside=restore?prior.outside:0;
    list.unfiltered=list.important?12:prior?.unfiltered;
    box.innerHTML=plannedRows(list);
    (box.querySelector('[data-a="planImportant"]')||document.getElementById('planned-q'))?.focus({preventScroll:true});
  },
  plannedOutside:function(v,id,el){
    if(!el?.isConnected||staleDayAction())return;
    var list=dayFoldState().plannedList;
    if(!list||!list.query.trim()&&!list.important||list.day!==T())return;
    list.outside=v==='more'?(list.outside||0)+12:list.outside?0:12;
    A.morePlanned('outside');
  },
  morePlanned:function(v){
    if(staleDayAction())return;
    var list=activePlanList(),box=document.getElementById('planned-results');
    if(!box||!list||list.day!==T())return;
    var shown=new Set(Array.from(box.querySelectorAll('[data-swipe]'),function(el){return el.dataset.swipe;}));
    if(v!=='outside')list.limit=list.shown+12;
    box.innerHTML=plannedRows(list);
    if(v==='outside'&&!list.outside){
      var toggle=box.querySelector('[data-a="plannedOutside"]');
      toggle?.focus({preventScroll:true});toggle?.scrollIntoView?.({block:'nearest'});return;
    }
    var first=Array.from(box.querySelectorAll('[data-swipe]')).find(function(el){return !shown.has(el.dataset.swipe);});
    first?.querySelector('[data-a="open"]')?.focus({preventScroll:true});
    first?.scrollIntoView?.({block:'nearest'});
  },
  restMore:function(key,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction()||!['restDue','restLate'].includes(key))return;
    var state=dayFoldState(),fold=el.closest('details');
    if(!fold?.open||fold.dataset.dayFold!==key||state.restPages?.day!==T())return;
    var count=state.restPages[key]||5;
    state.restPages[key]=count+5;
    render();
    document.querySelectorAll('[data-day-fold="'+key+'"] [data-a="restView"]')[count]?.focus();
  },
  restView:function(v,id,el){
    if(!el?.isConnected||!el.closest('details')?.open||UI.sheet||staleDayAction()||el.dataset.day!==T())return;
    var p=todaySnapshot().p,t=findTask(id);
    if(p.capacity!==0||!t?.deadline_date||t.deadline_date>T()||!(p.planned.includes(t)||p.deadlines.includes(t))){render();return;}
    A.open('',id,el);
  },
  carryDay:function(v,id,el){
    var box=document.getElementById('carry-results'),list=dayFoldState().carryList;
    if(UI.sheet||!box?.contains(el)||!box.parentElement.open||list?.day!==T()||staleDayAction())return;
    var rows=box.querySelectorAll('.task [data-a="open"]');
    PlanBudget.carryReturn={day:T(),review:list.review||null,id:rows[rows.length-1]?.dataset.id||''};
    render();focusDayHeading();
  },
  dayJump:function(key){
    if(UI.view!=='tasks'||UI.tasksMode!=='today')return;
    if(key==='planned'||key==='deadlines'){
      var list=dayFoldState().plannedList;
      if(key==='planned'&&list?.timedView){list.timedView=null;render();}
      var search=document.getElementById(key+'-q');
      if(search){search.focus({preventScroll:true});search.scrollIntoView?.({block:'center'});}
      return;
    }
    if(key==='habits'){
      var day=T(),queue=todayHabitQueue(listedHabits(),day);
      UI.habitPaused=false;UI.habitReturn=false;UI.habitPartial=false;UI.habitDecidedDay=queue.hide?day:null;UI.habitPending=queue.pending;
      UI.habitQuery='';UI.habitLimit=10;UI.habitSpot=null;UI.habitHelp=false;
      A.go('habits');return;
    }
    if(key!=='carry'&&key!=='done')return;
    var fold=document.querySelector('[data-day-fold="'+key+'"]');
    if(!fold)return;
    fold.open=true;rememberDayFold(fold);
    var title=fold.querySelector('summary');
    var back=key==='carry'&&PlanBudget.carryReturn;
    if(back&&back.day===T()){
      var list=dayFoldState().carryList,box=document.getElementById('carry-results');
      PlanBudget.carryReturn=null;
      var link=document.querySelector('.day-links [data-a="dayJump"][data-v="carry"]');
      if(link&&list)link.textContent='Раньше · '+list.items.length;
      var target=back.review&&back.review===list?.review?box?.querySelector('.day-review h2,.day-review [data-a="carryClose"]'):
        back.id&&Array.from(box?.querySelectorAll('.task [data-a="open"]')||[]).find(b=>b.dataset.id===back.id);
      if(target){
        target.focus({preventScroll:true});target.scrollIntoView?.({block:'center'});return;
      }
    }
    title.focus({preventScroll:true});title.scrollIntoView?.({block:'start'});
  },
  outsideAll:function(key,id,el){
    if(UI.sheet||!el?.isConnected||!document.getElementById(key+'-results')?.contains(el)||staleDayAction())return;
    if(key==='carry')A.carryFilter('',id,el);
    if(key==='upcoming')A.upcomingFilter('',id,el);
    if(key==='deadlines')A.deadlineScope('all');
    if(key==='inbox')A.inboxFilter('',id,el);
  },
  outsideOpen:function(key,id,el){
    if(UI.sheet||!el?.isConnected||!document.getElementById(key+'-results')?.contains(el)||staleDayAction())return;
    var list=key==='inbox'?PlanBudget.inboxList:key==='deadlines'?deadlineState().deadlineList:dayFoldState()[key+'List'];
    var t=findTask(id);
    if(!t||!list?.query?.trim()||list.day!==T()||list.review||t.done||t.archived_at||hiddenTask(t)||!mineVisible(t)||
       (t.action_revision||'')!==el.dataset.rev||!taskSearch(list.query,list.dates)(t)||
       !(key==='inbox'?personalInbox():list.items).some(function(r){return r.id===id;})){render();return;}
    A.open('',id,el);
  },
  upcomingDate:function(date,id,el){
    var list=dayFoldState().upcomingList,box=document.getElementById('upcoming-results');
    if(!box?.contains(el)||list?.day!==T()||staleDayAction()||UI.sheet)return;
    if(date==='toggle')list.datesOpen=!list.datesOpen;
    else{
      if(date&&(!asDay(date)||!list.items.some(function(t){return t.deadline_date===date&&upcomingMatch(t,list.scope,list.day);})))return;
      list.byDate=date;list.datesOpen=false;
    }
    box.innerHTML=foldResults('upcoming',list);
    (box.querySelector('[data-a="upcomingDate"]')||box.querySelector('[aria-pressed="true"]')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
  },
  upcomingFilter:function(key,id,el){
    var list=dayFoldState().upcomingList,box=document.getElementById('upcoming-results');
    if(!box?.contains(el)||list?.day!==T()||staleDayAction()||!upcomingScopes.some(function(pair){return pair[0]===key;}))return;
    list.scope=key;list.byDate='';list.datesOpen=false;box.innerHTML=foldResults('upcoming',list);
    (box.querySelector('[aria-pressed="true"]')||document.getElementById('upcoming-q')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
  },
  carryOrder:function(v,id,el){
    var list=dayFoldState().carryList,box=document.getElementById('carry-results');
    if(!box?.contains(el)||list?.scope!=='aged'||list.review||list.day!==T()||staleDayAction())return;
    list.byDeadline=!list.byDeadline;
    box.innerHTML=foldResults('carry',list);
    (box.querySelector('[data-a="carryOrder"]')||box.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
  },
  carryRoute:function(date,id,el,event){
    var list=dayFoldState().carryList;
    if(UI.sheet||!el?.isConnected||!el.closest('#carry-results .day-review')||event?.detail>1||staleDayAction())return;
    var back=el.dataset.dir==='back',option=carryRouteChoice(list,back);
    if(!option||option.date!==date){render();return;}
    var state=list.review,route=list.dateRoute;
    if(!back){
      var rows=foldMatches(list);
      if(rows.some(function(t){return state.ids.has(t.id)&&!state.skipped.has(t.id);})||
         state.queue&&nextCarryGroup(rows,state.queue).length){render();return;}
    }
    var next=route.states.get(date);
    if(!next){
      var ids=option.rows.map(function(t){return t.id;});
      next={day:list.day,skipped:new Set(),ids:new Set(route.batch?ids.slice(0,5):ids)};
      if(route.batch)next.queue=ids.slice(5);
      route.states.set(date,next);
    }
    list.scope=(route.plan?'plan:':'soon:')+date;list.review=next;refreshReview(list,false);
  },
  carryDeadline:function(date,id,el){
    var list=dayFoldState().carryList,box=document.getElementById('carry-results');
    if(UI.sheet||!box?.contains(el)||list?.review||!carryDeadlineScope(list?.scope)||list.day!==T()||staleDayAction())return;
    if(list.scope==='soon'){
      if(foldMatches(list)[0]?.deadline_date!==date){render();return;}
      list.scope='soon:'+date;
    }else if(list.scope==='soon:'+date)list.scope='soon';
    else return;
    box.innerHTML=foldResults('carry',list);
    var target=box.querySelector('[data-a="carryDeadline"]')||box.querySelector('[data-a="carryFilter"][aria-pressed="true"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  carryGoalFit:function(key,id,el){
    var list=dayFoldState().carryList,box=document.getElementById('carry-results'),focus=carryFocusKey(key);
    if(!focus||!list||list.scope!==key||list.day!==T()||list.review||UI.sheet||staleDayAction()||
       !box||el!==box.querySelector('[data-a="carryGoalFit"]'))return;
    if(key===focus&&!foldMatches(list).some(carryFit(list.day))){render();toast('План изменился. Проверь доступное время.');return;}
    list.scope=key===focus?'focusFit:'+key.slice(6):focus;
    box.innerHTML=foldResults('carry',list);
    (box.querySelector('[data-a="carryGoalFit"]')||box.querySelector('[data-a="carryFilter"][aria-pressed="true"]'))?.focus({preventScroll:true});
  },
  carryFilter:function(key,id,el){
    var list=dayFoldState().carryList,box=document.getElementById('carry-results');
    if(!box||!el?.isConnected||!list||staleDayAction()||list.day!==T()||!['','priority','soon','short','fit','unrated','aged'].includes(key)&&!(key?.startsWith('focus:')&&list.items.some(carryGoalTest(key))))return;
    if((list.scope||'')===key)return;
    list.scope=key;list.review=null;
    box.innerHTML=foldResults('carry',list);
    (box.querySelector('[data-a="carryFilter"][aria-pressed="true"]')||document.getElementById('carry-q')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
  },
  carryBreakForget:function(v,id,el){
    var list=dayFoldState().carryList;
    if(UI.sheet||!el?.isConnected||!el.closest('#carry-results [data-carry-break]')||!list?.recovery||staleDayAction())return;
    list.recovery=null;list.savedBreak=null;
    try{sessionStorage.removeItem(carryBreakKey());}catch(e){}
    var box=document.getElementById('carry-results');
    box.innerHTML=foldResults('carry',list);
    (box.querySelector('button')||box.parentElement.querySelector('summary'))?.focus({preventScroll:true});
  },
  carryBreakResume:function(v,id,el){
    var list=dayFoldState().carryList;
    if(UI.sheet||!el?.isConnected||!el.closest('#carry-results [data-carry-break]')||!list?.recovery||staleDayAction())return;
    var rows=foldMatches(list),items=carryBreakRows(list,rows);
    if(!items){render();return;}
    var b=list.recovery,ids=items.left.length?items.left:items.later;
    list.returnTop=el.getBoundingClientRect().top;
    // Do not pull tasks from the next five into a partially reviewed group.
    var group=nextCarryGroup(rows,b.left.slice(0,b.group));
    var back=group.length&&b.back?nextCarryGroup(rows,b.later.slice(-b.back)):[];
    var size=group.length||5;
    list.review={day:T(),range:b.range,ids:new Set(back.concat(ids.slice(0,size))),queue:ids.slice(size),skipped:new Set(back),
      deferred:items.left.length?items.later.slice(0,items.later.length-back.length):[]};
    list.recovery=null;list.savedBreak=null;
    refreshReview(list,false);
  },
  carryDeferred:function(v,id,el,event){
    var scope=dayFoldState().carryList,prev=scope?.review;
    if(!prev?.queue||!prev.deferred?.length||prev.day!==T()||prev.current||UI.sheet||event?.detail>1||
       !el?.isConnected||!el.closest('#carry-results')||staleDayAction())return;
    var rows=foldMatches(scope);
    if(nextCarryGroup(rows,prev.queue).length)return;
    var ids=carryDeferred(rows,prev);
    if(!ids.length){refreshReview(scope,false);return;}
    scope.review={day:T(),range:prev.range,skipped:new Set(),ids:new Set(ids.slice(0,5)),queue:ids.slice(5)};
    keepCarryRoute(scope,prev);refreshReview(scope,false);
  },
  carryBatch:function(v,id,el,event){
    var scope=dayFoldState().carryList;
    if(!scope||scope.day!==T()||!el?.isConnected||!el.closest('#carry-results')||event?.detail>1)return;
    if(UI.sheet||staleDayAction())return;
    var rows=foldMatches(scope),prev=scope.review,queue,range=prev?.range;
    if(v==='resume'){
      var saved=scope.pausedRanges?.get(id);
      if(prev||scope.query.trim()||scope.scope||!carryRangeRemaining(rows,saved))return;
      scope.returnTop=el.getBoundingClientRect().top;
      scope.review=saved;scope.pausedRanges.delete(id);
      refreshReview(scope,false);return;
    }
    if(v==='next'){
      if(!prev?.queue||prev.current||prev.day!==T())return;
      queue=nextCarryGroup(rows,prev.queue);
    }else{
      if(prev||rows.length<=5)return;
      scope.returnTop=el.getBoundingClientRect().top;
      if(v==='range'){
        var start=foldPage(scope).start;
        if(!start||scope.query.trim()||scope.scope)return;
        var part=rows.slice(start,scope.limit);
        queue=part.map(t=>t.id);
        var visible=Array.from(el.closest('#carry-results').querySelectorAll('.task [data-a="open"]'),b=>b.dataset.id);
        if(!sameValue(visible,queue)){render();toast('Список изменился. Проверь диапазон.');return;}
        range=(start+1)+'–'+(start+queue.length);scope.pausedRanges?.delete(range);
      }else queue=rows.map(function(t){return t.id;});
    }
    if(!queue.length)return;
    scope.review={day:T(),range:range,skipped:new Set(),ids:new Set(queue.slice(0,5)),queue:queue.slice(5),
      deferred:prev?carryDeferred(rows,prev):[]};
    keepCarryRoute(scope,prev);refreshReview(scope,false);
  },
  carryStartFit:function(v,id,el){
    var list=dayFoldState().carryList;
    if(UI.sheet||!el?.isConnected||!el.closest('#carry-results')||!carryPlanDate(list?.scope)||list.review||list.day!==T()||staleDayAction())return;
    var rows=foldMatches(list),first=pastPlanChoice(rows,rows.filter(carryFit(list.day)));
    if(!first||first.id!==id||first===rows[0]||carryTodayOffer(first,list.day)?.signature!==v){
      render();toast('План изменился. Проверь подборку.');return;
    }
    A.carryStart(null,null,el,first.id);
  },
  carryPeer:function(dir,id,el){
    var state=PlanBudget.review;
    if(UI.sheet||!state?.single||!el?.isConnected||!el.closest(reviewRoot(PlanBudget))||staleDayAction()||
       state.day!==T()||state.deadline!==el.dataset.date||!['prev','next'].includes(dir))return;
    var group=carryPeers(todaySnapshot().p.carry,state);
    if(group.index<0||group[dir]?.id!==id){render();toast('Список к сроку изменился. Проверь его ещё раз.');return;}
    state.single=id;refreshReview(PlanBudget,false);
  },
  carryNearest:function(date,id,el){
    if(UI.sheet||!el?.isConnected||!el.closest(reviewRoot(PlanBudget))||staleDayAction()||el.dataset.day!==T())return;
    var today=T(),near=nearestCarry(todaySnapshot().p.carry,today);
    if(!near||near.task.id!==id||near.task.deadline_date!==date){render();toast('План изменился. Проверь ближайший срок.');return;}
    PlanBudget.review={day:today,single:id,deadline:date,skipped:new Set()};
    refreshReview(PlanBudget,false);
  },
  carryStart:function(v,id,el,preferred){
    var scope=carryScope(el);
    if(!scope||!el?.isConnected)return;
    var state={day:T(),skipped:new Set()};
    if(scope!==PlanBudget){
      if(scope.day!==T()||!scope.inbox&&!scope.query.trim()&&!scope.scope)return;
      if(!scope.review)scope.returnTop=el.getBoundingClientRect().top;
      if(scope.inbox&&scope.review?.previous){state.previous=scope.review.previous;state.batch=scope.review.batch;}
      // Freeze membership, not task data. A later sync must not extend a review.
      state.ids=scope.review?.ids||new Set((scope.inbox?scope.items:foldMatches(scope)).map(function(t){return t.id;}));
    }
    if(typeof preferred==='string'&&state.ids?.has(preferred))state.returned=preferred;
    var previous=scope.review;scope.review=state;
    if(scope!==PlanBudget&&!scope.inbox)keepCarryRoute(scope,previous);
    refreshReview(scope,false);
  },
  inboxPlanDay:function(v,id,el,event){
    var scope=PlanBudget.inboxList,t=findTask(id);
    if(UI.sheet||!scope?.review||scope.review.previous||event?.detail>1||staleDayAction()||
       !el?.isConnected||el!==document.querySelector('#inbox-results [data-a="inboxPlanDay"]'))return;
    var offer=inboxReviewTask(t,scope)&&inboxDayOffer(t,T());
    if(!offer||offer.signature!==v){render();toast('План изменился. Проверь предложенный день.');return;}
    return moveTask(id,offer.day);
  },
  recentToday:function(v,id,el,event){
    var scope=PlanBudget.inboxList,t=findTask(id);
    if(UI.sheet||!scope?.review?.previous||event?.detail>1||staleDayAction()||
       !el?.isConnected||el!==document.querySelector('#inbox-results [data-a="recentToday"]'))return;
    if(!inboxReviewTask(t,scope)||recentFit(T())(t)?.signature!==v){
      render();toast('Нагрузка или дело изменились. Проверь план ещё раз.');return;
    }
    return moveTask(id,T());
  },
  carryToday:function(v,id,el,event){
    var scope=carryScope(el),review=scope?.review;
    if(UI.sheet||!review||scope.inbox||(scope===PlanBudget?review.single!==id:!carryTimeScope(scope.scope))||
       review.current!==id||event?.detail>1||staleDayAction()||
       !el?.isConnected||el!==document.querySelector(reviewRoot(scope)+' [data-a="carryToday"]'))return;
    var t=findTask(id),offer=carryTodayOffer(t,T());
    if(!offer||offer.signature!==v||!carryReviewCurrent(scope,t)){
      render();toast('Нагрузка или дело изменились. Проверь план ещё раз.');return;
    }
    return moveTask(id,T());
  },
  carryUnplan:function(v,id,el,event){
    var scope=carryScope(el),t=findTask(id);
    if(UI.sheet||!scope||scope.inbox||event?.detail>1||staleDayAction()||!el?.isConnected||
       el!==document.querySelector(reviewRoot(scope)+' [data-a="carryUnplan"]'))return;
    if(!v||!carryReviewCurrent(scope,t)||carryUnplanKey(t,T())!==v){
      render();toast('Задача изменилась. Проверь день плана ещё раз.');return;
    }
    return moveTask(id,null);
  },
  inboxDetails:function(v,id,el){
    var scope=carryScope(el),t=findTask(id);
    if(!el?.isConnected||!scope||!t?.details||(scope.inbox?!inboxReviewTask(t,scope):!carryReviewCurrent(scope,t)))return;
    scope.review.detailsId=scope.review.detailsId===id?null:id;
    el.previousElementSibling.textContent=scope.review.detailsId?t.details:scope.query?inboxExcerpt(t.details,scope.query):t.details.slice(0,180)+'…';
    el.setAttribute('aria-expanded',String(!!scope.review.detailsId));
    el.textContent=scope.review.detailsId?'Свернуть описание':'Описание целиком';
  },
  reviewRemaining:reviewHitAction,
  reviewHits:reviewHitAction,
  reviewHit:reviewHitAction,
  carryResultOpen:function(v,id,el){
    if(UI.sheet||!el?.isConnected||!el.closest('[data-carry-result]')||staleDayAction())return;
    var list=carryScope(el),result=list?.review&&carryStepResult(list);
    if(!result||result.task.id!==id){render();return;}
    var step=result.step;
    openTaskAtStep(id,step&&currentSubstep(result.task,step.id)===step?step:null);
  },
  carryResultNext:function(v,id,el){
    if(UI.sheet||!el?.isConnected||!el.closest('[data-carry-result]')||staleDayAction())return;
    var list=carryScope(el);
    if(!list?.review||!carryStepResult(list)){render();return;}
    list.review.stepResult=null;refreshReview(list,false);
  },
  carryBreak:function(v,id,el,event){
    if(!el?.isConnected||UI.sheet||event?.detail>1||staleDayAction())return;
    var scope=carryScope(el),t=findTask(id);
    if(!scope||scope.inbox||!el.closest(reviewRoot(scope))||!carryBreakAllowed(scope,t)||el.dataset.rev!==(t.action_revision||'')){render();return;}
    var first=DAYPLAN.firstIncomplete(t);
    if((first?.id||'')!==v){render();return;}
    UI.sheet={type:'next-break',id:id,key:first?.id,split:true,epoch:sessionEpoch,
      carrySource:{list:scope!==PlanBudget,review:scope.review,query:scope.query,scope:scope.scope,plan:t.due_date,deadline:t.deadline_date},
      revision:t.action_revision||null,original:(t.subs||[]).map(function(x){return {...x};}),parts:first?.t||''};
    renderSheet(true);document.getElementById('sub-parts')?.focus();
  },
  carryDone:function(v,id,el,event){
    var t=findTask(id),scope=carryScope(el),state=scope?.review;
    if(UI.sheet||!state||event?.detail>1||
       (scope.inbox?!inboxReviewTask(t,scope)||t.recur&&t.recur!=='none':!carryReviewCurrent(scope,t))||
       !el?.isConnected||el!==document.querySelector(reviewRoot(scope)+' [data-a="carryDone"]')||
       el.dataset.id!==id||el.dataset.rev!==(t.action_revision||''))return;
    if(scope.inbox||scope.query){
      var choice=inboxStepChoice(t,scope.query);
      if(choice.blocked||(choice.step?.id||'')!==v||hiddenTask(t))return;
      if(v&&t.subs.filter(function(s){return s.id===v;}).length!==1)return;
      if(choice.found)return markReviewStep(scope,t,choice.step);
    }
    if(v){
      var step=DAYPLAN.firstIncomplete(t);
      if(!step||step.id!==v||currentSubstep(t,v)!==step)return;
      return markReviewStep(scope,t,step);
    }
    if(!(t.subs||[]).every(function(x){return x.done;}))return;
    return completeTask(id);
  },
  carryClose:function(v,id,el){
    var scope=carryScope(el);if(!scope||!el?.isConnected)return;
    if(scope===PlanBudget&&scope.review?.single){
      scope.review=null;render();
      (document.querySelector('[data-a="carryNearest"]')||document.getElementById('day-focus'))?.focus({preventScroll:true});return;
    }
    if(scope.inbox&&scope.review?.previous){
      pauseInboxReview(scope.review);
      var previous=scope.review.previous;
      UI.inboxQuery=previous.query;PlanBudget.inboxList=previous.scope;render();
      document.querySelector('[data-a="recentInbox"],#inbox-q')?.focus({preventScroll:true});return;
    }
    if(scope.inbox)rememberInboxReview(scope);
    pauseCarryRange(scope);
    var batch=scope.review?.queue;scope.review=null;refreshReview(scope,true,batch);
  },
  carryBack:function(v,id,el){
    var scope=carryScope(el),state=scope?.review;
    if(!el?.isConnected||!state||state.day!==T()||!state.skipped.delete(id))return;
    state.returned=id;refreshReview(scope,false);
  },
  carrySkip:function(v,id,el){
    var scope=carryScope(el),state=scope?.review;
    if(!el?.isConnected||!state||state.day!==T())return;
    state.skipped.add(id);refreshReview(scope,false);
  },
  overlapMore:function(v,id,el){
    if(!el?.isConnected||staleDayAction())return;
    var state=dayFoldState();
    if(UI.view==='calendar'){
      if(UI.cal!=='day'||state.calendarOverlapDay!==UI.calDay)return;
      state.calendarOverlaps=true;state.calendarOverlapLimit=Number(v)+6;
    }else{state.overlaps=true;state.overlapDay=T();state.overlapLimit=Number(v)+6;}
    render();
    var fold=document.querySelector('.day-overlap details');
    (fold?.querySelectorAll('[data-a="open"]')[Number(v)]||fold?.querySelector('summary'))?.focus();
  },
  compareStart:function(v,id,el){
    if(!el?.isConnected||!el.closest('.day-plan')||UI.sheet||staleDayAction())return;
    var plan=todaySnapshot().p,box=document.querySelector('.day-plan .day-overlap');
    if(!box||plan.upcoming?.due_time?.slice(0,5)!==v||!plan.overlap?.sameStart||plan.overlap.first.due_time.slice(0,5)!==v){render();return;}
    var fold=box.querySelector('details');
    if(fold&&plan.overlapGroups[0].filter(function(t){return t.due_time.slice(0,5)===v;}).length>2){
      fold.open=true;rememberDayFold(fold);
    }
    box.querySelector('[data-a="open"]')?.focus({preventScroll:true});box.scrollIntoView?.({block:'start'});
  },
  planConflicts:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var list=dayFoldState().plannedList;
    if(!list||list.day!==T())return;
    var view=list.timedView;
    if(v==='jump'){
      if(list.choice)return;
      if(!view?.ahead)view=list.timedView={day:list.day,ahead:true,query:'',limit:12};
    }else if(!view?.ahead||list.choice)return;
    if(v!=='jump'||!view.onlyConflicts){
      var previous=view.alternate;
      view.alternate={query:view.query,limit:view.limit};
      view.onlyConflicts=!view.onlyConflicts;
      view.query=previous?.query||'';view.limit=previous?.limit||12;
    }
    render();
    var target=(v==='jump'&&document.getElementById('planned-q'))||document.querySelector('#planned-results [data-a="planConflicts"]')||document.querySelector('[data-a="aheadToggle"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
  },
  aheadToggle:function(v,id,el){A.elapsedToggle('ahead',id,el);},
  elapsedToggle:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var list=dayFoldState().plannedList;
    if(!list||list.day!==T()||list.choice)return;
    list.timedView=list.timedView?null:{day:list.day,past:v!=='ahead',ahead:v==='ahead',query:'',limit:12};
    render();
    var target=document.querySelector(v==='ahead'?'[data-a="aheadToggle"]':'[data-a="elapsedToggle"]:not([data-v])')||document.getElementById('day-focus');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
  },
  elapsedMove:function(v,id,el){
    if(!el?.isConnected||UI.sheet||el.dataset.day!==T()||staleDayAction())return;
    var list=activePlanList(),t=findTask(id);
    if(!list?.past||!list.items.includes(t)||!selectableNext(t,T(),nowHM())||plannedEnd(t)>clockMinutes(nowHM())||
       JSON.stringify(clockGuard(t))!==el.dataset.guard||!canReviewTime(t)){
      render();toast('План изменился. Проверь задачу.');return;
    }
    A.moveOpen('',id);
  },
  shortAlternatives:function(v,id,el){
    if(!el?.isConnected||!el.closest('.day-plan')||UI.sheet||staleDayAction()||el.dataset.day!==T())return;
    var list=dayFoldState().plannedList,s=todaySnapshot();
    var other=v==='goal'&&otherGoalStep(s.p,s.today,s.clock,s.focusIds);
    if(!list||list.choice||list.day!==s.today||(v==='goal'?(!other||other.task.id!==id||other.step.id!==el.dataset.step||String(DAYPLAN.stepMinutes(other.step))!==el.dataset.duration):!shortAlternative(s.p,s.today,s.clock))){
      render();toast('План или доступное время изменились. Проверь следующий шаг.');return;
    }
    list.choice={query:'',fit:true,limit:12,fromFocus:true,scope:other?'goal':'',orderId:other?other.task.id:null};
    render();
    var target=document.querySelector('[data-a="nextToggle"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
  },
  nextToggle:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var list=dayFoldState().plannedList;
    if(!list||list.day!==T())return;
    var fromFocus=list.choice?.fromFocus;
    list.choice=list.choice?null:{query:list.query,fit:false,limit:12};
    render();
    if(fromFocus){
      var back=document.querySelector('[data-a="shortAlternatives"]')||document.getElementById('day-focus');
      back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'center'});return;
    }
    var target=document.querySelector('[data-a="nextToggle"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
  },
  nextBreak:function(v,id,el){
    if(!el?.isConnected||!el.closest('.next-options')||UI.sheet||staleDayAction())return;
    var ref=dayFoldState().plannedList?.choice,t=findTask(id),budget=nextChoiceBudget(t,ref);
    if(!budget||!nextBreakable(t,budget)||el.dataset.rev!==(t.action_revision||'')){render();return;}
    var first=DAYPLAN.firstIncomplete(t);
    if((first?.id||'')!==el.dataset.v){render();return;}
    UI.sheet={type:'next-break',id:id,key:first?.id,shortChoice:ref,split:true,budget:budget,epoch:sessionEpoch,
      revision:t.action_revision||null,original:(t.subs||[]).map(function(x){return Object.assign({},x);}),parts:first?.t||''};
    renderSheet(true);
    document.getElementById('sub-parts')?.focus();
  },
  nextShort:function(v,id,el){
    if(!el?.isConnected||!el.closest('.next-options')||UI.sheet||staleDayAction())return;
    var ref=dayFoldState().plannedList?.choice,t=findTask(id);
    if(nextShortCurrent(t,ref)?.id!==v||!t||el.dataset.rev!==(t.action_revision||'')){render();return;}
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit')UI.sheet.shortChoice=ref;
  },
  nextScope:function(v,id,el){
    if(!el?.isConnected||!el.closest('.next-options')||UI.sheet||staleDayAction()||!['priority','due','goal'].includes(v))return;
    var list=dayFoldState().plannedList,choice=list?.choice;
    if(!choice||list.day!==T())return;
    choice.scope=choice.scope===v?'':v;choice.unknownLimit=0;choice.limit=12;choice.smallLimit=0;render();
    (document.querySelector('[data-a="nextScope"][data-v="'+v+'"]')||document.getElementById('planned-q'))?.focus({preventScroll:true});
  },
  nextFit:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var choice=dayFoldState().plannedList?.choice;
    if(!choice)return;
    choice.fit=!choice.fit;choice.unknownLimit=0;choice.limit=12;choice.smallLimit=0;render();
    document.querySelector('[data-a="nextFit"]')?.focus({preventScroll:true});
  },
  nextUnknown:function(v,id,el){
    var choice=dayFoldState().plannedList?.choice;
    if(!choice?.fit||UI.sheet||!el?.isConnected||!el.closest('.next-options')||staleDayAction())return;
    var start=choice.unknownLimit||0;
    choice.unknownLimit=v==='more'?start+6:start?0:6;
    if(choice.unknownLimit)choice.smallLimit=0;
    render();
    var target=v==='more'&&document.querySelectorAll('.next-unknown .next-option')[start]||document.querySelector('[data-a="nextUnknown"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  nextSmall:function(v,id,el){
    var choice=dayFoldState().plannedList?.choice;
    if(!choice?.fit||UI.sheet||!el?.isConnected||!el.closest('.next-options')||staleDayAction())return;
    var start=choice.smallLimit||0;
    choice.smallLimit=v==='more'?start+6:start?0:6;
    if(choice.smallLimit)choice.unknownLimit=0;
    render();
    var target=v==='more'&&document.querySelectorAll('.next-small .next-option')[start]||document.querySelector('[data-a="nextSmall"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  nextMore:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var choice=dayFoldState().plannedList?.choice;
    if(!choice)return;
    var start=choice.limit;choice.limit+=12;render();
    var target=document.querySelectorAll('.next-option[data-a="chooseNext"]')[start];
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  focusCommitment:changeTodayFocus,resumeInterrupted:changeTodayFocus,forgetInterrupted:changeTodayFocus,
  chooseNext:function(v,id,el,event){
    if(!el?.isConnected||el.dataset.day!==T()||event?.detail>1||staleDayAction())return;
    var current=todayNextId(T(),nowHM()),t=findTask(id),limits=dayLimits();
    var list=el.hasAttribute('data-fit')?dayFoldState().plannedList:null;
    if(el.hasAttribute('data-fit')){
      if(UI.sheet||!list?.choice||list.day!==T())return;
      var snapshot=todaySnapshot(),p=snapshot.p,n=t&&DAYPLAN.actionMinutes(t);
      if(!p.planned.includes(t)||!nextScopeMatch(t,list.choice.scope,list.day,new Set(snapshot.focusIds))||list.choice.fit&&(n==null||p.budget==null||n>p.budget||String(p.budget)!==el.dataset.fit)){
        render();toast('Доступное время или план изменились. Проверь выбор.');return;
      }
    }
    if(v==='clear'){
      if(current!==id)return;
    }else if(v!=='pick'||!selectableNext(t,T(),nowHM())||el.dataset.rev!==(t.action_revision||'')||
       limits&&+limits.available===+limits.rest){
      render();toast('План изменился. Проверь задачу.');return;
    }
    if(list)list.choice=null;
    switchTodayNext(v==='pick'?id:null,current);
    if(UI.sheet?.type==='task')UI.sheet=null;
    if(UI.view!=='tasks'||UI.filter!=='all'||UI.tasksMode!=='today')A.go('tasks');
    else{UI.sel=null;render();}
    focusDayHeading();
  },
  checkinLoad:function(){
    A.go('tasks');
    var node=document.querySelector('.day-plan details[data-day-fold="restDue"],.day-plan details[data-day-fold="restLate"],.day-plan details[data-day-fold="loadInfo"]');
    if(node){
      node.open=true;rememberDayFold(node);node=node.querySelector('summary');
    }else node=document.querySelector('.day-plan .day-warning');
    if(!node){focusDayHeading();return;}
    if(node.tagName!=='SUMMARY')node.tabIndex=-1;
    node.focus({preventScroll:true});node.scrollIntoView?.({block:'start'});
  },
  shortPlan:function(){
    if(!shortPlanAvailable()){render();return;}
    var day=T(),slot=currentWindow(day,nowHM());
    PlanBudget.slot=slot?.until?{day:day,start:slot.start,until:slot.until,light:true}:
      {day:day,minutes:5,priorMinutes:slot?.minutes===5?slot.priorMinutes:slot?.minutes};
    A.go('tasks');focusDayHeading();
  },
  stepUntil:function(){
    if(TP||UI.sheet||UI.view!=='tasks'||UI.tasksMode!=='today'||UI.filter!=='all'||staleDayAction())return;
    var now=nowHM(),slot=currentWindow(T(),now);
    if(now==='23:59'){toast('Сегодня осталось меньше минуты.');return;}
    tpOpen('stepUntil',slot?.until||minuteClock(Math.min(1439,clockMinutes(now)+30)));
    TP.epoch=sessionEpoch;TP.day=T();
  },
  clearUntil:function(){if(PlanBudget.slot?.until){PlanBudget.slot=null;render();}},
  stepWindow:function(v){
    var n=Number(v),slot=PlanBudget.slot;
    if(![5,15,30].includes(n))return;
    if(n===5&&slot?.day===T()&&slot.light)PlanBudget.slot={day:T(),start:slot.start,until:slot.until};
    else if(slot?.day===T()&&slot.minutes===n)PlanBudget.slot=slot.priorMinutes?{day:T(),minutes:slot.priorMinutes}:null;
    else PlanBudget.slot={day:T(),minutes:n};
    render();
  },
  dayLimits:function(){openDayLimits(T());},
  calendarBudget:function(day){
    if(UI.view==='calendar'&&UI.cal==='day'&&day===UI.calDay&&asDay(day)&&day>=T())openDayLimits(day);
  },
  budgetSample:function(day,id,el){
    var s=UI.sheet;if(s?.type!=='day-limits'||PlanBudget.busy||!el.isConnected)return;
    var sample=previousBudget(s);
    if(!sample||day!==sample.day||JSON.stringify(sample)!==el.dataset.values){
      renderSheet();toast('Время изменилось. Проверь значения ещё раз.');return;
    }
    if(sample.available!==null)s.available=sample.available;
    s.rest=sample.rest;renderSheet();
    document.querySelector('#budget-preview [role="status"]')?.focus({preventScroll:true});
  },
  saveDayLimits:function(){
    var s=UI.sheet;if(!s||s.type!=='day-limits')return;
    if(s.openedDay!==T()){closeSheet();render();toast('Начался новый день. Открой настройки времени снова.');return;}
    var limits=budgetDraft(s);
    if(!limits){toast('Укажи минуты от 0 до 1440. Резерв не должен превышать доступное время.');return;}
    return updateDayLimits(s,limits);
  },
  clearDayLimits:function(){
    var s=UI.sheet;if(!s||s.type!=='day-limits')return;
    if(s.openedDay!==T()){closeSheet();render();toast('Начался новый день. Открой настройки времени снова.');return;}
    return updateDayLimits(s,null);
  },
  retryQuickList:retryQuickList,
  quickBackToLoad:listRowAction,quickRelief:listRowAction,quickRestore:listRowAction,quickLoadJump:listRowAction,quickChoiceJump:listRowAction,quickRowChoice:listRowAction,quickRowEstimate:listRowAction,quickRowEdit:listRowAction,quickRowSkip:listRowAction,quickRowLiteral:listRowAction,quickRowApply:applyListLine,
  inboxProject:function(v,id,el){
    var scope=PlanBudget.inboxList,t=findTask(id);
    if(!el?.isConnected||!el.closest('#inbox-results')||UI.sheet||!scope||!inboxCandidate(t)||staleDayAction()||
       el.dataset.rev!==(t.action_revision||'')||!inboxProjectCurrent(t,scope))return;
    var projects=inboxProjects(null,id);if(!projects.length){render();return;}
    UI.sheet={type:'inbox-project',id:id,owner:ME,epoch:sessionEpoch,day:T(),scope:scope,review:scope.review,
      query:scope.query,item:inboxGoalItem(t),projects:projects,linkedCount:projects.filter(function(p){return p.linked;}).length,search:'',initial:8,limit:8,selected:projects.length===1?projects[0]:null};
    renderSheet(true);
  },
  projectLinked:function(v,id,el){
    var s=UI.sheet;if(!el?.isConnected||!projectSource(s)||s.selected)return;
    s.linkedOnly=!s.linkedOnly;s.limit=s.initial;renderSheet();
    document.querySelector('#sheet [data-a="projectLinked"]')?.focus({preventScroll:true});
  },
  projectPage:function(v,id,el){
    var s=UI.sheet;if(!el?.isConnected||!projectSource(s)||s.selected)return;
    var start=s.limit;s.limit+=8;
    var box=document.getElementById('inbox-projects');box.innerHTML=inboxProjectRows(s);
    box.querySelectorAll('[data-a="projectPick"]')[start]?.focus({preventScroll:true});
  },
  projectPick:function(v,id,el){
    var s=UI.sheet;if(!el?.isConnected||!projectSource(s)||s.selected)return;
    s.selected=s.projects.find(function(p){return p.id===id;});renderSheet(true);
  },
  projectBack:function(){
    var s=UI.sheet;if(!projectSource(s)||s.busy)return;
    s.selected=null;renderSheet(true);
  },
  projectPlan:function(v,id,el){
    var s=UI.sheet,t=projectSource(s);
    if(!el?.isConnected||!t||!s.selected||s.busy||s.stale||t.recur&&t.recur!=='none')return;
    UI.sheet={type:'move',id:t.id,back:s,project:s.selected,inboxTarget:inboxTarget(t,s.selected),compareDays:true};
    renderSheet(true);
  },
  projectApply:applyInboxProject,
  inboxGoalFind:function(v,id,el){
    var s=UI.sheet;
    if(!el?.isConnected||!inboxGoalCurrent(s)||s.busy||staleDayAction())return;
    UI.sheet={type:'inbox-target',back:s,query:'',initial:8,limit:8};renderSheet(true);
    document.getElementById('inbox-target-q')?.focus({preventScroll:true});
  },
  inboxGoalPage:function(v,id,el){
    var s=UI.sheet;
    if(!el?.isConnected||s?.type!=='inbox-target'||!inboxGoalCurrent(s.back))return;
    var start=s.limit;s.limit+=8;
    document.getElementById('inbox-target-results').innerHTML=inboxGoalOptions(s);
    document.querySelectorAll('#inbox-target-results [data-a="inboxGoalPick"]')[start]?.focus({preventScroll:true});
  },
  inboxGoalPick:function(v,id,el){
    var s=UI.sheet;
    if(!el?.isConnected||s?.type!=='inbox-target'||!inboxGoalCurrent(s.back)||staleDayAction())return;
    var g=inboxGoals().find(function(goal){return goal.id===id;});
    if(!g||el.dataset.rev!==(g.updated_at||'')){renderSheet();toast('Цель изменилась. Проверь выбор.');return;}
    if(g.id!==s.back.goal.id)pickInboxGoal(s.back,g);
    s.back.goalQuery=s.query;
    userClose();
    document.querySelector('#sheet [data-a="inboxGoalFind"]')?.focus({preventScroll:true});
  },
  journalGoalOpen:function(day,id,el){
    if(UI.sheet||!el?.isConnected||!el.closest('.growth-view')||staleDayAction())return;
    var check=window.GROWTH?.journalLinkCheck?.(id,el),t=findTask(id);
    var goals=inboxGoals().filter(function(g){return inboxGoalAvailable(g,id);});
    if(!check||!t||!goals.length){render();toast('Шаг или цели изменились. Проверь выбор.');return;}
    var s=UI.sheet={type:'inbox-goal',journalCheck:check,items:[Object.assign(inboxGoalItem(t),{due_date:t.due_date})],
      similar:new Set(),day:T(),epoch:sessionEpoch,query:''};
    var focus=window.CYCLE?.dayFocus?.();
    pickInboxGoal(s,goals.find(function(g){return g.id===focus?.id;})||goals[0]);renderSheet(true);
  },
  inboxGoalOpen:function(v,id,el){
    var scope=PlanBudget.inboxList,goals=inboxGoals();
    if(!el?.isConnected||!el.closest('#inbox-results')||!goals.length||UI.sheet||!scope||staleDayAction())return;
    var single=v==='review',recent=v==='recent',t=(single||recent)&&findTask(id);
    if(recent&&(!scope.review?.previous||el.dataset.v!==v||el.dataset.id!==id))return;
    if(single||recent?(!inboxReviewTask(t,scope)||el.dataset.rev!==(t.action_revision||'')):scope.review)return;
    var seen=new Set(),similar=new Set(),items=[];
    scope.items.forEach(function(row){
      if(!inboxCandidate(row)||recent&&(!scope.review.ids.has(row.id)||scope.review.skipped.has(row.id)))return;
      var name=row.title.trim().toLowerCase();
      if(seen.has(name))similar.add(name);else seen.add(name);
      if(!single||row.id===id)items.push(inboxGoalItem(row));
    });
    if(!items.length)return;
    var s=UI.sheet={type:'inbox-goal',scope:scope,items:items,similar:similar,day:T(),epoch:sessionEpoch,query:scope.query};
    var goal=goals[0];
    if(recent){
      s.recentReview=scope.review;
      var active=window.CYCLE?.dayFocus?.();
      var suitable=goals.filter(function(g){return items.some(function(item){return inboxGoalAvailable(g,item.id);});});
      goal=suitable.find(function(g){return g.id===active?.id;})||suitable[0]||goal;
    }
    if(single){
      s.inboxCheck={review:scope.review,revision:el.dataset.rev};
      var focus=window.CYCLE?.dayFocus?.();
      goal=goals.find(function(g){return g.id===focus?.id&&inboxGoalAvailable(g,id);})||
        goals.find(function(g){return inboxGoalAvailable(g,id);})||goal;
    }
    pickInboxGoal(s,goal);renderSheet(true);
  },
  inboxGoalSelected:inboxGoalAction,inboxGoalToggle:inboxGoalAction,inboxGoalAll:inboxGoalAction,inboxGoalMore:inboxGoalAction,inboxGoalSave:saveInboxGoal,
  recentForget:function(v,id,el){
    var state=carryScope(el)?.review,recent=Capture.recentList;
    if(!el?.isConnected||!state?.previous||!recent||state.batch!==recent.batch||
      recent.epoch!==sessionEpoch||state.day!==T()||Capture.working||UI.sheet)return;
    var key=recentListKey(ME);
    try{
      if(recent.stored&&localStorage.getItem(key)===recent.stored)localStorage.removeItem(key);
    }catch(e){toast('Не удалось убрать ссылку на этом устройстве.');return;}
    Capture.recentList=null;
    A.carryClose(v,id,el);
    toast('Ссылка убрана. Задачи остались во входящих.',function(){
      if(recent.epoch!==sessionEpoch||Capture.recentList)return;
      recent.stored=null;
      Capture.recentList=recent;saveRecentList(recent);
      var link=document.getElementById('recent-list-link');
      if(link)link.innerHTML=recentInboxButton();
    });
  },
  pauseQuickList:function(v,id,el){
    if(!el?.isConnected||!Capture.progress)return;
    Capture.paused=true;el.disabled=true;el.textContent='Останавливаю…';
  },
  moreReceipts:function(key,id,el){
    if(!el?.isConnected||Capture.working||!key)return;
    var limits=Capture.receiptLimits||(Capture.receiptLimits=new Map()),offset=limits.get(key)||3;
    var next=Capture.rows.filter(function(r){return r.batchId===key;})[offset];
    if(!next)return;
    limits.set(key,offset+5);
    document.getElementById('capture-pending').outerHTML=captureShelf();
    Array.from(document.querySelectorAll('[data-capture-id]')).find(function(row){return row.dataset.captureId===next.record.id;})?.querySelector('button')?.focus();
  },
  checkQuickList:retryQuickList,
  recentInbox:reviewRecentInbox,quickList:openQuickList,quickPage:quickPage,
  quickListFresh:function(v,id,el){if(el?.isConnected&&el.closest('#quick-preview')&&canResumeList(UI.quick))openQuickList(true);},
  quickErrors:quickFilter,quickSkipped:quickFilter,
  quickListRecheck:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='quick-list'||s.edit||s.busy||s.epoch!==sessionEpoch||!el?.isConnected||
       el!==document.querySelector('#sheet [data-a="quickListRecheck"]'))return;
    if(quickTimeChanged(s))recheckQuickList(s,s.loadPreview);else renderSheet();
    var notice=document.querySelector('#sheet [data-list-day]');
    if(notice){notice.tabIndex=-1;notice.focus({preventScroll:true});notice.scrollIntoView?.({block:'start'});}
  },
  quickListSave:saveQuickList,
  quickEstimate:function(v,id,el,event){
    var input=document.getElementById('qin'),raw=input?.value;
    if(!raw||raw!==UI.quick||UI.sheet||Capture.working||event?.detail>1||!el?.isConnected||!el.closest('#quick-preview')||quickLines(raw).length!==1)return;
    var value;
    if(v==='undo'){
      if(Capture.estimateEdit?.value!==raw)return;
      value=Capture.estimateEdit.before;
    }else if(v.startsWith('choice:')){
      var check={};parseQuick(raw.trim(),check);
      if(!check.unclear)return;
      value=quickChoices(raw).find(c=>'choice:'+c.key===v)?.value;
    }else{
      var info={},p=parseQuick(raw.trim(),info);
      resolveQuickPlan(p,info,UI.view,UI.filter);
      if(v==='use')value=quickEstimateOffer(raw.trim(),p,info)?.value;
      else if([5,15,30,60].includes(+v)&&!p.estimate_min&&p.due_date&&dayLimits(p.due_date)){
        value=raw.trim()+', оценка '+v+' мин';
        var nextInfo={},next=parseQuick(value,nextInfo);
        resolveQuickPlan(next,nextInfo,UI.view,UI.filter);
        if(nextInfo.unclear||nextInfo.calendar||!sameValue(next,{...p,estimate_min:+v}))return;
      }
    }
    if(!value)return;
    Capture.estimateEdit=v==='undo'?null:{before:raw,value:value};
    input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
    (document.querySelector('#quick-preview [data-a="quickEstimate"]')||input).focus({preventScroll:true});
  },
  quickJoin:function(){
    var input=document.getElementById('qin');if(!input||Capture.working||UI.sheet)return;
    input.value=quickLines(input.value).join(' ');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
  },
  add:function(){var qi=document.getElementById('qin');if(!Capture.working)openQuickDetails(qi?qi.value.trim():'',false);},
  quickLiteral:function(v,id,el,event){
    var value=document.getElementById('qin')?.value.trim();
    if(!value||value!==UI.quick.trim()||quickLines(value).length!==1||!el?.isConnected||!el.closest('#quick-preview')||event?.detail>1)return;
    return submitCapture(value,false,true);
  },
  allowDuplicateCapture:function(){
    var same=Capture.same;if(!same||UI.quick.trim()!==same.text)return;
    Capture.same=null;
    if(same.details)return openQuickDetails(same.text,true);
    return submitCapture(same.text,true,same.literal);
  },
  captureReload:async function(){
    var owner=ME,epoch=sessionEpoch;if(!owner)return;
    try{await loadCaptures(owner,epoch,true);}catch(e){if(currentSession(owner,epoch))toast('Не удалось открыть журнал отправки.');}
    if(currentSession(owner,epoch))render();
  },
  captureAction:async function(action,id){
    var owner=ME,epoch=sessionEpoch;
    if(!owner||Capture.progress||!['check','retry','edit'].includes(action)||Capture.busy.has(id))return;
    try{
      var rows=await loadCaptures(owner,epoch,true);
      if(!rows)return;
      var e=captureAt(id);
      if(!e){render();toast('Эта отправка уже закрыта. Проверь список задач.');return;}
      if(action==='retry'&&!await clearQuickText(e.text))return;
      if(!currentSession(owner,epoch))return;
      return captureChange(e,action,owner,epoch,UI.sheet?._newId===id?UI.sheet:null);
    }catch(e){if(currentSession(owner,epoch)){render();toast('Не удалось открыть журнал отправки.');}}
  },
  chk:function(v,id,el){var t=findTask(id);if(!t)return;if(el&&SET.rewards){el.classList.add('pop');}if(t.done)reopenTask(id);else completeTask(id);},
  open:function(v,id,el){
    var hit=el?.querySelector?.('.step-hit[data-hit]'),t=findTask(id);
    if(t&&el?.isConnected&&el.closest('#carry-results .task')&&!UI.sheet){
      var list=dayFoldState().carryList;
      if(list)setCarryPlace(list,id);
    }
    var step=hit&&t&&hit.dataset.rev===(t.action_revision||'')&&currentSubstep(t,hit.dataset.hit);
    openTaskAtStep(id,step);
  },
  estimateRelief:function(v,id,el){
    var s=UI.sheet,b=s?.batch;
    if(!el?.isConnected||!el.closest('#series-load')||!b||s.busy||b.epoch!==sessionEpoch||staleDayAction())return;
    var plan=b.today===T()&&reliefOption(b.day,false);
    if(!plan||plan.task.id!==id||plan.excess!==Number(v)||plan.minutes!==Number(el.dataset.minutes)||
       (plan.task.action_revision||'')!==el.dataset.rev){
      renderSheet();toast('План изменился. Проверь нагрузку ещё раз.');return;
    }
    UI.sheet={type:'move',id:id,back:s,compareDays:true,relief:{day:b.day,calendar:false,
      rev:plan.task.action_revision,minutes:plan.minutes,excess:plan.excess,uncertain:plan.uncertain,query:'',limit:6}};
    renderSheet(true);
  },
  loadReview:function(v,id,el){
    if(!el?.isConnected||!el.closest('.day-plan')||UI.sheet||staleDayAction())return;
    var state=loadReviewState(),key=state.due?'dueLimit':'limit',start=state[key];
    if(v==='more')state[key]+=5;
    else if(v==='due')state.due=!state.due;
    else state.open=!state.open;
    render();
    var trigger=document.querySelector('.day-budget-brief[data-a="loadReview"]');
    var target=v==='due'&&document.querySelector('#load-review [data-v="due"]')||v==='more'&&document.querySelectorAll('#load-review .load-item [data-a="open"]')[start]||trigger;
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
  },
  todayEstimate:function(v,id,el){
    if(!el?.isConnected||!el.closest('.day-plan')||UI.sheet||staleDayAction()||el.dataset.day!==T())return;
    var state=document.querySelector('#app .day-plan .day-estimates')?._state;
    if(!state?.ids?.length||state.day!==T()){render();return;}
    nextEstimate({ids:state.ids.slice(),day:state.day,today:T(),epoch:sessionEpoch,index:-1});
  },
  reviewForward:function(v,id,el){
    if(UI.view!=='growth'||UI.sheet||!el?.isConnected||!el.closest('.review-forward')||staleDayAction())return;
    var state=reviewLoadState();state.forward=!state.forward;render();
    document.querySelector('[data-a="reviewForward"]')?.focus({preventScroll:true});
  },
  reviewCalendar:function(day,id,el){
    if(UI.view!=='growth'||UI.sheet||!el?.isConnected||el.closest('[data-forecast-day]')?.dataset.forecastDay!==day||
       !asDay(day)||day<=T()||day>addDays(T(),7)||staleDayAction())return;
    visitCalendarDay(day,'growth');
    if(el.hasAttribute('data-cal-steps'))openCalendarStepReview(day);
  },
  reviewCalendarBack:function(day,id,el){
    var route=PlanBudget.calendarOrigin;
    if(UI.view!=='calendar'||UI.sheet||!el?.isConnected||UI.calDay!==day||route?.view!=='growth'||route.day!==day||staleDayAction())return;
    window.SITENAV?.returning();A.go('growth');focusReviewCalendar(day);
  },
  reviewForwardEstimate:function(day,id,el){
    if(UI.view!=='growth'||UI.sheet||!el?.isConnected||!el.closest('.review-forward')||!asDay(day)||
       day<=T()||day>addDays(T(),7)||staleDayAction())return;
    var ids=forecastEstimates(day,myTasks()).map(function(t){return t.id;});
    if(!ids.length){render();return;}
    nextEstimate({ids:ids,day:day,today:T(),epoch:sessionEpoch,index:-1});
  },
  reviewForwardBudget:function(day,id,el){
    if(UI.view!=='growth'||UI.sheet||PlanBudget.busy||!el?.isConnected||!el.closest('.review-forward')||!asDay(day)||
       day<=T()||day>addDays(T(),7)||staleDayAction())return;
    openDayLimits(day);
  },
  reviewLoad:function(v,id,el){
    if(!el?.isConnected||!el.closest('.review-plan')||UI.sheet||staleDayAction())return;
    var state=reviewLoadState(),start=state[v];
    if(v==='toggle')state.open=!state.open;
    else if(state.open&&(v==='unknown'||v==='due')){
      state.spot=null;state[v]=!state[v];state[v==='due'?'unknown':'due']=false;
      state.planned=state.deadlines=5;
    }
    else if(state.open&&(v==='deadlines'||v==='planned'))state[v]+=5;
    else return;
    render();
    var target=v==='toggle'||v==='unknown'||v==='due'?document.querySelector('[data-a="reviewLoad"][data-v="'+v+'"]')||document.querySelector('[data-a="reviewLoad"][data-v="toggle"]'):
      document.querySelectorAll('[data-load-group="'+v+'"] [data-a="open"]')[start];
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  reviewEstimates:function(day,id,el){
    if(!el?.isConnected||!el.closest('.review-plan')||UI.sheet||staleDayAction()||day!==T())return;
    var ids=unestimatedRows(planForReview(day)).map(function(t){return t.id;});
    if(!ids.length){render();return;}
    nextEstimate({ids:ids,day:day,today:day,epoch:sessionEpoch,index:-1});
  },
  estimateSeries:function(v,id,el){
    var state=el?.closest('.day-estimates')?._state;
    if(!el?.isConnected||!state?.ids?.length||UI.sheet||staleDayAction())return;
    nextEstimate({ids:state.ids.slice(),day:state.day,today:T(),epoch:sessionEpoch,index:-1});
  },
  estimateSkip:function(v,id,el,event){
    var s=UI.sheet;
    if(!s?.batch||s.busy||event?.detail>1||!el?.isConnected||staleDayAction())return;
    nextEstimate(s.batch);
  },
  estimateMore:function(){var state=document.querySelector('#app .day-estimates')?._state;if(state){state.limit+=5;render();}},
  stepReviewToggle:function(v,id,el){
    var state=UI.view==='calendar'?PlanBudget.calendarStepReview:PlanBudget.stepReview;
    if(!state||state.day!==stepReviewDate()||!el?.isConnected||UI.sheet||staleDayAction())return;
    var start=state.limit;
    if(v==='more')state.limit+=5;else state.open=!state.open;
    render();
    var next=v==='more'&&document.querySelectorAll('[data-a="stepReviewEstimate"]')[start];
    (next||document.querySelector('[data-a="stepReviewToggle"]'))?.focus({preventScroll:!next});
  },
  stepReviewTime:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var t=findTask(id),day=stepReviewDate();
    if(!stepReviewIncludes(t,day)||el.dataset.rev!==(t.action_revision||'')||missingReviewStep(t)?.id!==v){render();return;}
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit'){
      Object.assign(UI.sheet,stepReviewSource(t,day));document.getElementById('sub-minutes')?.focus();
    }
  },
  stepReviewEstimate:function(v,id,el){
    if(!el?.isConnected||UI.sheet||staleDayAction())return;
    var t=findTask(id),day=stepReviewDate();
    if(!stepReviewIncludes(t,day)||el.dataset.rev!==(t.action_revision||'')){render();return;}
    UI.sheet={type:'estimate',id:id,title:t.title,stepTotal:remainingStepTotal(t),guard:estimateGuard(t),
      reviewNote:stepReviewNote(t),reviewDay:day,...stepReviewSource(t,day)};
    renderSheet(true);
  },
  estimateOpen:function(v,id,el){
    var t=findTask(id),check=null,decision=null;
    if(v==='calendarEarlier'&&(UI.sheet||UI.view!=='calendar'||UI.cal!=='day'||!el?.isConnected||
       el.closest('[data-cal-earlier]')?.dataset.calEarlier!==UI.calDay||staleDayAction()||
       !calendarEarlierCandidate(t)||t.deadline_date!==UI.calDay||el.dataset.rev!==(t.action_revision||'')))return;
    if(v==='linkedDecision'){
      decision=window.GROWTH?.decisionPlanCheck?.(id,el);
      if(!decision){render();toast('Запись или задача изменилась. Сверь шаг заново.');return;}
    }
    if(v==='nextUnknown'){
      var choice=dayFoldState().plannedList?.choice;
      if(UI.sheet||!el?.isConnected||!el.closest('.next-unknown')||staleDayAction()||!choice?.unknownLimit||
         !nextChoiceBudget(t,choice)||DAYPLAN.actionMinutes(t)!=null||el.dataset.rev!==(t.action_revision||'')){render();return;}
    }
    if(v==='reviewLoad'){
      if(!el?.isConnected||UI.sheet||!el.closest('[data-load-group]')||staleDayAction())return;
      var p=planForReview();
      if(el.dataset.day!==T()||!t||t.status==='pending'||el.dataset.rev!==(t.action_revision||'')||
         !unestimatedRows(p).some(function(row){return row.id===id;})){
        render();toast('Нагрузка изменилась. Проверь список ещё раз.');return;
      }
    }
    if(v==='recentInbox'&&(UI.sheet||!el?.isConnected||!el.closest('#inbox-results .day-review')||staleDayAction()||
       !inboxReviewTask(t,PlanBudget.inboxList)||el.dataset.rev!==(t.action_revision||'')))return;
    if(v==='timedTask'&&(!currentTimedRow(t,el)||DAYPLAN.firstIncomplete(t)))return;
    if(v==='listTask'&&(UI.sheet||!el?.isConnected||!el.closest('#task-page-steps,#task-page-outside')||
       !t||hiddenTask(t)||DAYPLAN.firstIncomplete(t)||el.dataset.rev!==(t.action_revision||'')||
       el.dataset.day!==(t.due_date||T())||staleDayAction()))return;
    if(v==='goalWeek'){
      if(!el?.isConnected||UI.sheet)return;
      check={id:id,goal:el.dataset.goal,rev:el.dataset.rev,day:el.dataset.day,target:el.dataset.target,plan:el.dataset.plan};
      check.companions=window.GROWTH?.weekCompanions?.(check.goal,t);
      if(!window.GROWTH?.weekPlanCurrent?.(check,t)){render();toast('План цели изменился. Проверь задачу.');return;}
    }
    if(!canEstimate(t)||t.estimate_min!=null){render();return;}
    UI.sheet={type:'estimate',id:id,title:t.title,stepTotal:remainingStepTotal(t),guard:estimateGuard(t)};
    if(check)UI.sheet.weekCheck=check;
    if(v==='nextUnknown')UI.sheet.estimateChoice=choice;
    if(v==='recentInbox')UI.sheet.inboxCheck={review:PlanBudget.inboxList.review,revision:el.dataset.rev};
    if(decision)UI.sheet.decisionCheck=decision;
    UI.sheet.estimateDay=decision?(t.due_date>=T()?t.due_date:T()):check?t.due_date:el?.dataset.day||T();
    renderSheet(true);
  },
  estimatePlan:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='estimate'||s.busy||s.reliefToday||!el?.isConnected||!el.closest('#estimate-plan')||staleDayAction())return;
    var t=findTask(s.itemId||s.id),bySteps=el.dataset.bySteps==='true';
    if(!inboxPlanCurrent(s,t)){closeSheet();render();toast('Задача изменилась. Проверь входящие.');return;}
    if(s.decisionCheck&&!stepPlanCurrent(s,t)){closeSheet();render();toast('Запись или задача изменилась. Сверь шаг заново.');return;}
    if(s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t)){
      closeSheet();render();toast('План цели изменился. Проверь задачу.');return;
    }
    var n=bySteps?s.stepTotal:DAYPLAN.minutes(s.estimate_min,1);
    if(bySteps&&(s.estimate_min||n!==remainingStepTotal(t))){
      s.stepTotal=remainingStepTotal(t);renderSheet();toast('Шаги изменились. Проверь сумму.');return;
    }
    if(s.batch&&(s.batch.epoch!==sessionEpoch||!seriesEligible(s.batch,t))){renderSheet();return;}
    if(!n||n!==Number(v)||!canEstimate(t)||hiddenTask(t)||t.status==='pending'||!sameValue(s.guard,estimateGuard(t))||
       s.stepReviewDay&&!stepReviewStillCurrent(s,t)||
       !estimateLoad(s)||s.reviewNote&&s.reviewNote!==stepReviewNote(t)){
      renderSheet();toast('План изменился. Проверь оценку.');return;
    }
    UI.sheet={type:'move',id:t.id,back:s,compareDays:true,weekCheck:s.weekCheck,decisionCheck:s.decisionCheck,inboxCheck:s.inboxCheck,fromEstimate:clockGuard(t),
      moveEstimate:{minutes:n,guard:s.guard,bySteps:bySteps}};
    renderSheet(true);
  },
  estimateSave:saveEstimate,
  dayStep:function(v,id,el){
    var t=findTask(id);if(!t||t.done||t.archived_at||t.status==='archived'){render();return;}
    var sub=DAYPLAN.firstIncomplete(t);
    if(!sub&&el?.closest('.day-plan')&&todayBreakBudget(t))return startTodayBreak(t,el);
    openTask(id);
    focusCardStep(document.querySelector(wide()?'#app .detail':'#sheet'),id,sub&&sub.id,true);
  },
  skipReview:function(v,id){return skipOccurrence(id,v,'review');},
  skipCancel:function(v,id){return skipOccurrence(id,v,'cancel');},
  skipApply:function(v,id){return skipOccurrence(id,v,'apply');},
  nextOccurrence:function(v,id){return previewOccurrence(id);},
  laterOccurrence:function(v,id,el){if(el?.isConnected)return previewOccurrence(id,v,el.closest('[data-next-occurrence]'));},
  closeDetail:function(){UI.sel=null;render();},
  edit:function(v,id){var t=findTask(id),s=UI.sheet=Object.assign({type:'task-edit',tpl:null},JSON.parse(JSON.stringify(t)));s.recur_days=s.recur_days||[];s.remind_at=s.remind_at||[];s.rule=s.rule||{};
    if(s.recur==='days'){s.recur='custom';s.rule={unit:'week',every:1,days:s.recur_days.slice(),mode:'date',nth:1,wd:0,from:'date'};}
    else if(s.recur==='everyN'){s.recur='custom';s.rule={unit:'day',every:s.recur_n||2,days:[],mode:'date',nth:1,wd:0,from:'date'};}
    renderSheet(true);},
  del:function(v,id){
    var t=findTask(id);if(!t||t.owner!==ME)return;
    if((t.assignee&&t.assignee!==ME||isShared(listOf(t)))&&!confirm('Убрать общую задачу в архив? Участники не увидят её в плане. История сохранится.'))return;
    return setTaskArchived(id,true);
  },
  archiveMore:function(key){
    var root=document.getElementById('archive-results');
    if(!root||!['tasks','habits','notes'].includes(key))return;
    var start=UI.archiveLimits[key]||12;UI.archiveLimits[key]=start+12;
    root.innerHTML=archiveResults();
    root.querySelectorAll('#archive-'+key+' .archive-row')[start]?.focus();
  },
  archiveInspect:function(id){
    var t=findStoredTask(id),fromGoal=UI.view==='growth';
    if(!t?.archived_at||t.owner!==ME||fromGoal&&hiddenTask(t))return;
    UI.sheet={type:'archive-task',id:id,fromGoal:fromGoal,revision:t.action_revision||null};renderSheet(true);
  },
  restorePreview:function(v,id,el){
    var s=UI.sheet,t=findStoredTask(id);
    if(s?.type!=='archive-task'||s.id!==id||!el?.isConnected||!t?.archived_at||t.owner!==ME||s.fromGoal&&hiddenTask(t))return;
    if((t.action_revision||null)!==s.revision){closeSheet();toast('Задача изменилась. Открой её снова.');return;}
    return setTaskArchived(id,false);
  },
  restoreTask:function(v,id){return setTaskArchived(id,false);},
  moveTodayPick:function(v,id,el){
    var s=UI.sheet;if(s?.type!=='move'||staleDayAction())return;
    var t=findTask(s.id),m=s.todayMove;
    if(!m&&canMoveToday(t)&&el.dataset.guard===JSON.stringify(clockGuard(t))){
      s.clockToken={};m={origin:s.clockToken,epoch:sessionEpoch,day:T(),guard:clockGuard(t)};
    }
    if(!validTodayMove(s,m)){toast('План изменился. Открой перенос заново.');return;}
    tpOpen('moveTodayTime',m.time||nowHM());TP.move=m;
  },
  moveTodayBack:function(){
    var s=UI.sheet;if(s?.type!=='move'||TASK_WRITING.has(s.id))return;
    delete s.todayMove;renderSheet(true);
  },
  moveTodaySave:function(){
    var s=UI.sheet,m=s?.todayMove;
    if(!validTodayMove(s,m)||m.time<=nowHM()){renderSheet();return;}
    return moveTask(s.id,m.day,m);
  },
  moveLaterSlot:function(v,id,el,event){
    var s=UI.sheet;
    if(s?.type!=='move'||s.id!==id||!el?.isConnected||event?.detail>1||TASK_WRITING.has(id)||staleDayAction())return;
    var offer=laterTimeOffer(findTask(id),s);
    if(!offer||JSON.stringify(offer)!==el.dataset.guard){
      renderSheet();toast('План изменился. Проверь время ещё раз.');return;
    }
    if(s.moveEstimate)return moveTask(id,offer.guard.due_date,offer);
    return moveClockTime({sheet:s,epoch:sessionEpoch,guard:offer.guard},offer.time);
  },
  clockBack:function(){
    if(!UI.sheet?.clockReview)return;
    delete UI.sheet.clockReview;renderSheet(true);
  },
  clockAccept:function(v,id,el,event){
    var s=UI.sheet,m=s?.clockReview;
    if(!m||m.time!==v||!el?.isConnected||event?.detail>1||TASK_WRITING.has(s.id)||staleDayAction())return;
    return moveClockTime({sheet:s,epoch:m.epoch,guard:m.guard,review:m},v);
  },
  moveClock:function(v,id,el){
    var t=findTask(id),sheet=UI.sheet;
    if(sheet?.type!=='move'||sheet.id!==id||!canMoveClock(t)||JSON.stringify(clockGuard(t))!==el.dataset.guard){
      toast('Задача уже изменилась. Открой её снова.');return;
    }
    tpOpen('moveClock',sheet.clockReview?.time||t.due_time);
    TP.move={sheet:sheet,epoch:sessionEpoch,guard:clockGuard(t)};
  },
  moveMinutesOpen:function(v,id,el){
    var p=UI.sheet;
    if(p?.type!=='move'||!el?.isConnected||!el.closest('#sheet .move-estimate')||staleDayAction()||TASK_WRITING.has(p.id))return;
    var t=findTask(p.id);
    if(!t||t.estimate_min!=null||p.fromEstimate||!canEstimateOnMove(t,p)||!stepPlanCurrent(p,t)||
       p.moveEstimate&&!moveEstimateCurrent(p.moveEstimate,t)){renderSheet();return;}
    var facts=remainingStepFacts(t),input=p.moveEstimate?.input;
    UI.sheet={type:'move-minutes',id:p.id,back:p,day:T(),guard:moveMinutesGuard(t),
      known:facts?.unknown&&facts.known<1440?facts.known:0,extra:!!input?.extra,
      other:input?.other||'',value:input?.value||String(p.moveEstimate?.minutes||'')};
    renderSheet(true);document.getElementById('move-minutes')?.select();
  },
  moveMinutesMode:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='move-minutes'||!s.known||!el?.isConnected)return;
    if(!moveMinutesTask(s)){renderSheet();return;}
    s.extra=!s.extra;
    var prior=s.value;s.value=s.other;s.other=prior;
    s.stepsOpen=!!document.querySelector('#sheet [data-move-steps]')?.open;
    renderSheet();document.getElementById('move-minutes')?.select();
  },
  moveMinutesApply:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='move-minutes'||!el?.isConnected||TASK_WRITING.has(s.id)||staleDayAction())return;
    var t=moveMinutesTask(s),n=moveMinutesTotal(s);
    if(!t){renderSheet();return;}
    if(!n){document.getElementById('move-minutes')?.focus();return;}
    s.back.moveEstimate={minutes:n,guard:estimateGuard(t),bySteps:false,customGuard:s.guard,
      input:{extra:!!s.extra,value:s.value,other:s.other}};
    s.back.compareDays=true;returnMoveMinutes(s);
  },
  moveEstimate:function(v,id,el){
    var s=UI.sheet;if(s?.type!=='move'||s.fromEstimate||TASK_WRITING.has(s.id)||staleDayAction())return;
    var t=findTask(s.id),n=Number(v);
    if(!canEstimateOnMove(t,s)||!stepPlanCurrent(s,t)||s.moveEstimate&&!moveEstimateCurrent(s.moveEstimate,t)){renderSheet();return;}
    var bySteps=el?.dataset.sum==='true';
    if(t.estimate_min!=null&&!bySteps)return;
    if(bySteps&&(!el.isConnected||n!==remainingStepTotal(t))){renderSheet();return;}
    if(!bySteps&&v!=='clear'&&![5,15,30,60].includes(n))return;
    var prev=s.moveEstimate?.minutes;
    s.moveEstimate=v==='clear'||prev===n?null:{minutes:n,guard:estimateGuard(t),bySteps:bySteps};
    if(s.moveEstimate)s.compareDays=true;
    renderSheet();
    (document.querySelector('#sheet [data-a="moveEstimate"][data-v="'+(v==='clear'?prev:n)+'"]')||document.querySelector('#sheet [data-a="moveMinutesOpen"]'))?.focus({preventScroll:true});
  },
  moveBudgetToggle:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='move'||!el?.isConnected||staleDayAction())return;
    s.budgetDays=!s.budgetDays;renderSheet();
    document.querySelector('#sheet [data-a="moveBudgetToggle"]')?.focus({preventScroll:true});
  },
  moveBudgetDay:function(day,id,el){
    var s=UI.sheet,t=findTask(id);
    if(!el?.isConnected||s?.type!=='move'||s.id!==id||PlanBudget.busy||staleDayAction())return;
    var eligible=el.dataset.preview==='true'?day===previewBudgetDay(t,s):moveBudgetDays(t,s).includes(day);
    if(el.dataset.day!==T()||!eligible||el.dataset.rev!==(t.action_revision||'')||
       !stepPlanCurrent(s,t)||s.weekCheck&&!window.GROWTH?.weekPlanCurrent?.(s.weekCheck,t)){
      renderSheet();toast('План изменился. Проверь доступное время.');return;
    }
    openDayLimits(day,s);
  },
  moveLoadDetails:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='move'||!s.compareDays||!s.canExpandLoads||!el?.isConnected||staleDayAction())return;
    s.fullLoads=!s.fullLoads;renderSheet();
    document.querySelector('#sheet [data-a="moveLoadDetails"]')?.focus({preventScroll:true});
  },
  moveRefresh:function(v,id,el){
    var s=UI.sheet,t=s?.type==='move'&&findTask(s.id);
    if(!t||!s.changedSource||!el?.isConnected||!el.closest('#sheet [data-move-changed]')||staleDayAction())return;
    if(!sameValue(s.changedSource,moveSource(t))||!mineVisible(t)||hiddenTask(t)||t.done||t.archived_at){renderSheet();return;}
    s.moveSource=s.changedSource;s.changedSource=null;s.previewDay=null;s.budgetDay=null;s.compareDays=true;
    renderSheet();
    document.querySelector('#sheet [data-k="move"]')?.focus({preventScroll:true});
  },
  moveCompare:function(){
    var s=UI.sheet;if(s?.type!=='move'||staleDayAction())return;
    s.compareDays=!s.compareDays;renderSheet();
    document.querySelector('#sheet [data-a="moveCompare"]')?.focus({preventScroll:true});
  },
  reliefToggle:function(){
    if(!reliefContext())return;
    var r=UI.sheet.relief;r.picking=!r.picking;renderSheet(true);
  },
  reliefFitOnly:function(v,id,el){
    var plan=reliefContext(),s=UI.sheet;
    if(!plan||!s.relief.picking||!el?.isConnected||!el.closest('#relief-results'))return;
    s.relief.fitOnly=!s.relief.fitOnly;s.relief.fitLimit=6;
    var list=document.getElementById('relief-results');list.innerHTML=reliefRows(s,plan);
    (list.querySelector('[data-a="reliefFitOnly"]')||list.querySelector('.relief-pick')||document.getElementById('relief-q'))?.focus({preventScroll:true});
  },
  reliefMore:function(){
    var plan=reliefContext(),s=UI.sheet;
    if(!plan||!s.relief.picking)return;
    var key=s.relief.fitOnly?'fitLimit':'limit',start=s.relief[key];s.relief[key]+=6;
    var list=document.getElementById('relief-results');list.innerHTML=reliefRows(s,plan);
    list.querySelectorAll('.relief-pick')[start]?.focus({preventScroll:true});
  },
  reliefEstimateMore:function(v,id,el){
    if(!el?.isConnected||!el.closest('#relief-estimates'))return;
    var plan=reliefContext(),s=UI.sheet;
    if(!plan||s.relief.picking||s.back?.batch)return;
    var start=s.relief.estimateLimit||5;
    s.relief.estimateLimit=start+5;s.relief.estimatesOpen=true;
    renderSheet();
    document.querySelectorAll('#relief-estimates [data-a="reliefEstimate"]')[start]?.focus({preventScroll:true});
  },
  reliefEstimate:function(v,id,el){
    if(!el?.isConnected||!el.closest('#sheet'))return;
    var plan=reliefContext(),previous=UI.sheet;
    if(!plan||previous.relief.picking||previous.back?.batch)return;
    var t=reliefEstimateRows(plan,previous.id).find(function(x){return x.id===id;});
    if(!t||t.id!==id||el.dataset.rev!==(t.action_revision||'')){renderSheet();return;}
    var s={type:'estimate',id:id,guard:estimateGuard(t),title:t.title,back:previous,
      reviewNote:stepMismatch(t,t.estimate_min),reviewDay:previous.relief.day,reliefToday:T()};
    if(!estimateLoad(s)){renderSheet();return;}
    previous.relief.estimatesOpen=!!el.closest('#relief-estimates')?.open;
    UI.sheet=s;renderSheet(true);
  },
  reliefPick:function(v,id,el){
    var plan=reliefContext(),s=UI.sheet;
    if(!plan||!s.relief.picking||!el?.isConnected||!el.closest('#relief-results'))return;
    var found=plan.options.find(function(x){return x.task.id===id;});
    if(!found||found.minutes!==Number(v)||(found.task.action_revision||'')!==el.dataset.rev){
      renderSheet();toast('Задача изменилась. Выбери ещё раз.');return;
    }
    if(reliefFitLabel(reliefFit(found.task,impactOthers(found.task)))!==el.dataset.fit){
      renderSheet();toast('Свободное время изменилось. Проверь новый вариант.');return;
    }
    var r=s.relief;
    UI.sheet={type:'move',id:id,back:s.back,compareDays:true,relief:{day:r.day,calendar:r.calendar,rev:found.task.action_revision,
      minutes:found.minutes,excess:plan.excess,uncertain:plan.uncertain,chosen:true,query:r.query,limit:r.limit,fitOnly:r.fitOnly,fitLimit:r.fitLimit}};
    renderSheet(true);
  },
  moveOpen:function(v,id,el){
    if(v==='calendarConflict'){
      if(UI.view!=='calendar'||UI.cal!=='day'||UI.sheet||!el?.isConnected||!el.closest('.day-overlap')||el.dataset.day!==UI.calDay||staleDayAction())return;
      var row=findTask(id),dayTasks=myTasks().filter(function(t){return !hiddenTask(t)&&!t.archived_at&&t.due_date===UI.calDay;});
      var groups=DAYPLAN.build(dayTasks,UI.calDay,null,[],null,[],'00:00').overlapGroups;
      if(!row||!canAdjustOverlap(row)||el.dataset.rev!==(row.action_revision||'')||!groups?.some(function(g){return g.includes(row);})){render();return;}
    }
    if(v==='timedConflict'&&(!currentTimedRow(findTask(id),el)||!activePlanList().timing.get(id).overlap||!canAdjustOverlap(findTask(id))))return;
    if(nextOccurrence)nextOccurrence.review=false;
    var sheet={type:'move',id:id};
    if(v==='calendarConflict'||v==='timedConflict'||el?.closest('.day-overlap')){
      var conflict=findTask(id);
      if(!el?.isConnected||UI.sheet||staleDayAction()||!conflict||!canAdjustOverlap(conflict))return;
      sheet.conflictGuard=moveMinutesGuard(conflict);
    }
    if(v==='reviewDeadline'){
      if(UI.sheet||!el?.isConnected||!el.closest('.review-plan [data-load-group]')||staleDayAction())return;
      var review=reviewLoadState();
      if(!review.open||!review.due)return;
      sheet.reviewDeadline=el.dataset.guard;
      if(!sheet.reviewDeadline||!stepPlanCurrent(sheet,findTask(id))){render();toast('Срок или план изменился. Проверь задачу.');return;}
      sheet.compareDays=true;
    }
    if(v==='upcoming'){
      if(UI.sheet||!el?.isConnected||!el.closest('#upcoming-results')||staleDayAction())return;
      sheet.upcomingCheck=el.dataset.guard;
      if(!sheet.upcomingCheck||!stepPlanCurrent(sheet,findTask(id))){render();toast('План изменился. Проверь задачу.');return;}
    }
    if(v==='decision'){
      if(staleDayAction())return;
      sheet.decisionCheck=window.GROWTH?.decisionPlanCheck?.(id,el);
      if(!sheet.decisionCheck){render();return;}
      sheet.compareDays=true;
    }
    if(v==='goalWeek'||v==='goalAction'||v==='goalSelected'){
      if(!el?.isConnected||!el.closest(v==='goalSelected'?'.goal-stages':v==='goalWeek'?'.goal-week':'#gr-actions,.period-goals .period-next')||UI.sheet||staleDayAction())return;
      sheet.weekCheck={id:id,goal:el.dataset.goal,rev:el.dataset.rev,day:el.dataset.day,target:el.dataset.target};
      // The visible comparison may have been filtered down to just one goal.
      // Resolve all active links (including project links) before offering dates.
      var linked=window.GROWTH?.weekCompanions?.(null,findTask(id))||[];
      var primary=linked.find(function(g){return g.id===sheet.weekCheck.goal;});
      if(primary&&sheet.weekCheck.target===undefined)sheet.weekCheck.target=primary.target;
      sheet.weekCheck.companions=linked.filter(function(g){return g.id!==sheet.weekCheck.goal;});
      if(primary&&sheet.weekCheck.companions.length)sheet.weekCheck.primary=primary;
      if(v==='goalSelected'){
        sheet.weekCheck.selection=el.dataset.selection;
        sheet.weekCheck.alternative=el.dataset.alternative==='1';
        sheet.compareDays=true;
      }
      if(v==='goalAction'){
        var reviewRow=el.closest('.period-next');
        sheet.weekCheck.compared=true;sheet.weekCheck.step=el.dataset.step;sheet.compareDays=true;
        if(reviewRow){sheet.weekCheck.review=true;sheet.weekCheck.reviewGroup=reviewRow.dataset.goals;}
      }
      if(!window.GROWTH?.weekPlanCurrent?.(sheet.weekCheck,findTask(id))){render();toast('План цели изменился. Проверь задачу.');return;}
    }
    if(v==='carryReview'){
      var filtered=dayFoldState().carryList;
      if(!el?.isConnected||!filtered?.review||staleDayAction())return;
      sheet.carryCheck={review:filtered.review,rev:el.dataset.rev};
      if(!carryPlanCurrent(sheet,findTask(id))){render();toast('Подборка изменилась. Проверь задачу.');return;}
    }
    if(UI.view==='inbox'&&el?.isConnected&&el.closest('#inbox-results'))sheet.inboxTarget=inboxTarget(findTask(id));
    if(v==='calendarEarlier'){
      var selected=PlanBudget.calEarlier?.earlierChoices?.get(id);
      if(UI.sheet||!el?.isConnected||!selected?.calendar||el.closest('[data-cal-earlier]')?.dataset.calEarlier!==selected.day||
         staleDayAction()||!deadlineEarlierCurrent(selected,findTask(id))){
        render();toast('Нагрузка изменилась. Сравни варианты ещё раз.');return;
      }
      sheet.earlierChoice=selected;sheet.inboxTarget=selected.target;sheet.compareDays=true;
    }
    if(v==='inboxEarlier'){
      var choice=PlanBudget.inboxList?.earlierChoices?.get(id);
      if(UI.sheet||!el?.isConnected||!el.closest('#inbox-results [data-inbox-deadline]')||staleDayAction()||!deadlineEarlierCurrent(choice,findTask(id))){
        render();toast('Нагрузка изменилась. Сравни варианты ещё раз.');return;
      }
      sheet.earlierChoice=choice;sheet.compareDays=true;
    }
    if(v==='inboxReview'){
      var scope=carryScope(el),row=findTask(id);
      if(!el?.isConnected||staleDayAction()||!inboxReviewTask(row,scope)||el.dataset.rev!==(row.action_revision||''))return;
      sheet.inboxCheck={review:scope.review,revision:el.dataset.rev};
    }
    if(v==='relief'||v==='reliefOther'||v==='calendarRelief'){
      var day=el?.dataset.day,calendar=v==='calendarRelief';
      var t=findTask(id);
      var plan=t&&asDay(day)&&!staleDayAction()&&reliefOption(day,calendar);
      if(!plan||plan.task.id!==id||el.dataset.gap!==undefined&&
        (plan.excess!==Number(el.dataset.gap)||plan.minutes!==Number(el.dataset.duration)||(plan.task.action_revision||'')!==el.dataset.rev)){
        render();toast('План изменился. Проверь нагрузку ещё раз.');return;
      }
      sheet.relief={day:day,calendar:calendar,rev:t.action_revision,minutes:plan.minutes,excess:plan.excess,uncertain:plan.uncertain,picking:v==='reliefOther',query:'',limit:6};sheet.compareDays=true;
    }
    UI.sheet=sheet;renderSheet(true);
  },
  sendOpen:function(v,id){UI.sheet={type:'send',id:id};renderSheet(true);},
  sendTo:async function(v,id){closeSheet();if(v){await patchTask(id,{assignee:v,status:'pending'});toast('Отправлено: '+pname(v));}else{await patchTask(id,{assignee:null,status:'active'});toast('Задача снова твоя');}},
  accept:async function(v,id){await patchTask(id,{status:'active'});toast('Задача принята');},
  decline:async function(v,id){await patchTask(id,{status:'declined'});if(UI.sel===id)UI.sel=null;closeSheet();toast('Задача отклонена');},
  daySubDone:function(v,id,el,event){
    var t=findTask(id);
    if(!t||t.done||t.archived_at||t.status==='archived'||!mineVisible(t)||hiddenTask(t)||event?.detail>1)return;
    var step=DAYPLAN.firstIncomplete(t);
    if(!step||step.id!==v||el&&(!el.isConnected||el.dataset.rev!==(t.action_revision||'')))return;
    return markSubstep(t,step);
  },
  subFold:function(v,id,el){
    var t=findTask(id),box=el?.closest('.subs');
    if(!box?.isConnected||!t||!stepView(t,t.subs||[]))return;
    var key=stepViewKey(id);
    if(expandedSteps.has(key))expandedSteps.delete(key);else expandedSteps.add(key);
    box.innerHTML=substepRows(t,t.subs);
    box.querySelector('.step-fold').focus({preventScroll:true});
  },
  dayAltView:function(v,id,el){
    var box=document.getElementById('day-alternatives'),state=PlanBudget.alternatives;
    if(UI.sheet||!box?.contains(el)||state?.id!==id||state.day!==T())return;
    var p=todaySnapshot().p,steps=todayAlternatives(p);
    if(p.next?.id!==id||steps.length<2||el.dataset.rev!==(p.next.action_revision||'')){render();return;}
    var start=state.limit;
    if(v==='toggle')state.open=!state.open;
    else if(v==='sort')state.shortest=!state.shortest;
    else if(v==='more')state.limit+=5;
    else return;
    box.outerHTML=alternativePanel(p.next,steps);
    var root=document.getElementById('day-alternatives');
    var target=v==='more'?root.querySelectorAll('[data-a="dayAlternative"]')[start]:root.querySelector('[data-a="dayAltView"][data-v="'+v+'"]');
    target?.focus({preventScroll:true});if(v==='more')target?.scrollIntoView?.({block:'nearest'});
  },
  dayAlternative:function(v,id,el){
    if(UI.sheet||!el?.isConnected)return;
    var p=todaySnapshot().p;
    if(p.next?.id!==id||!todayAlternatives(p).some(function(s){return s.id===v;})||el.dataset.rev!==(p.next.action_revision||'')){
      render();toast('План изменился. Проверь доступное время.');return;
    }
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit')UI.sheet.todayAlternative=T();
  },
  dayStepTime:function(v,id,el){
    if(UI.sheet||!el?.isConnected)return;
    var t=findTask(id),first=t&&DAYPLAN.firstIncomplete(t);
    if(!canEstimate(t)||first?.id!==v||DAYPLAN.stepMinutes?.(first)){render();return;}
    A.subEdit(v,id,el);
    if(UI.sheet?.type==='sub-edit')document.getElementById('sub-minutes')?.focus();
  },
  daySplit:function(v,id,el){
    if(UI.sheet||DAYPLAN.firstIncomplete(findTask(id)||{})?.id!==v)return;
    var t=findTask(id);
    if(todayBreakBudget(t))return startTodayBreak(t,el);
    A.subEdit(v,id,el,true);
  },
  subSplit:function(){
    var s=UI.sheet;if(s?.type!=='sub-edit'||s.busy||s.split)return;
    var ctx=substepContext(s);if(!ctx||ctx.step.done){renderSheet();return;}
    if(s.text.trim()!==s.base.trim()||stepDuration(s)!==s.originalMinutes)return;
    s.split=true;renderSheet(true);
  },
  subUnsplit:function(){
    var s=UI.sheet;if(s?.type!=='sub-edit'||s.busy||!s.split)return;
    s.split=false;renderSheet(true);
  },
  partsStart:function(v,id,el){
    var s=UI.sheet;
    if(s?.type==='next-break'&&el?.isConnected&&!el.hidden&&!el.disabled&&el.closest('#sub-split'))return saveParts(s,true);
  },
  partsReset:function(v,id,el){
    var s=UI.sheet;
    if(!s?.restoredParts||!s.split||s.busy||!el?.isConnected||!el.closest('#sub-split'))return;
    if(s.clearedParts){
      Object.assign(s,s.clearedParts);s.clearedParts=null;
    }else{
      s.clearedParts={parts:s.parts,otherParts:s.otherParts,prepend:s.prepend};
      s.parts=s.partsBase;s.otherParts='';s.prepend=false;
    }
    rememberParts(s);renderSheet(true);document.getElementById('sub-parts')?.focus();
  },
  breakMode:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='next-break'||!s.key||s.busy||!el?.isConnected||!el.closest('#sub-split'))return;
    if(!nextBreakContext(s)){renderSheet();return;}
    var before=s.parts;
    s.parts=s.otherParts??'';s.otherParts=before;s.prepend=!s.prepend;rememberParts(s);
    renderSheet(true);document.getElementById('sub-parts')?.focus();
  },
  firstPartTime:function(v,id,el){
    var s=UI.sheet,field=document.getElementById('sub-parts');
    if(!s?.split||s.busy||!el?.isConnected||!field?.form?.contains(el)||field.value!==s.parts)return;
    var value=el.dataset.v;
    if(value&&!DAYPLAN.minutes(value,1))return;
    var lines=field.value.split('\n'),at=lines.findIndex(function(line){return stepLines(line).length;});
    if(at<0)return;
    var line=lines[at].trimEnd(),row=stepLines(line)[0];
    var tail=lines[at].slice(line.length);
    if(row.estimate_min)line=line.slice(0,line.lastIndexOf('[')).trimEnd();
    lines[at]=line+(value?' ['+value+' мин]':'')+tail;
    s.parts=field.value=lines.join('\n');rememberParts(s);updateParts(s,field.form);
  },
  subMinutes:function(v,id,el){
    var s=UI.sheet,field=document.getElementById('sub-minutes');
    if(s?.type!=='sub-edit'||s.busy||s.split||!field?.form?.contains(el)||!['5','15','30',''].includes(el.dataset.v))return;
    field.value=s.minutes=el.dataset.v;updateSubButtons(s);
  },
  subEdit:function(v,id,el,split,decisionCheck,weekStepCheck){
    var t=findTask(id),step=currentSubstep(t,v);
    if(!step||!el?.isConnected||t.owner!==ME||t.done||t.archived_at||el.dataset.rev!==(t.action_revision||''))return;
    if(UI.sheet&&(UI.sheet.type!=='task'||UI.sheet.id!==id))return;
    var duration=DAYPLAN.stepMinutes?.(step)??null;
    UI.sheet={type:'sub-edit',id:id,key:v,minutes:String(duration??''),originalMinutes:duration,text:String(step.t||''),base:String(step.t||''),user:ME,epoch:sessionEpoch,
      revision:t.action_revision||null,original:t.subs.map(function(x){return Object.assign({},x);}),
      decisionCheck:decisionCheck,weekStepCheck:weekStepCheck,split:split===true&&!step.done,parts:String(step.t||''),scroll:el.closest('.sb')?.scrollTop||0,back:UI.sheet,busy:false};
    renderSheet(true);
  },
  subNext:function(){return saveSubstep(UI.sheet,'next');},
  subRemove:function(){return saveSubstep(UI.sheet,'delete');},
  subChk:function(v,id,el,event){
    var t=findTask(id),step=currentSubstep(t,v);
    if(!step||event?.detail>1||el&&(!el.isConnected||el.dataset.rev!==(t.action_revision||'')))return;
    return markSubstep(t,step);
  },
  subDel:function(v,id,el){
    var t=findTask(id),step=currentSubstep(t,v);
    if(!step||el&&(!el.isConnected||el.dataset.rev!==(t.action_revision||'')))return;
    return writeSubsteps(t,t.subs.filter(function(item){return item!==step;}),'Пункт убран');
  },
  planDeadline:function(){
    var s=UI.sheet;
    if(s?.type!=='task-edit'||!asDay(s.deadline_date)||s.deadline_date<T()||s.recur&&s.recur!=='none')return;
    droppingPlan.delete(s);s.tpl=null;s._anchorChanged=true;s.due_date=s.deadline_date;
    if(!s.id)saveDraft(true);renderSheet();
  },
  clearDeadline:function(){if(UI.sheet&&UI.sheet.type==='task-edit'){UI.sheet.deadline_date='';renderSheet();}},
  takeStepTime:function(v){
    var s=UI.sheet,field=document.getElementById('d-estimate');
    if(s?.type!=='task-edit'||!field||taskSaving.has(s)||remainingStepTotal(s)!==Number(v))return;
    field.value=String(v);field.dispatchEvent(new Event('input',{bubbles:true}));
  },
  stepListOpen:function(){
    var s=UI.sheet;if(s?.type!=='task-edit'||s.id||taskSaving.has(s))return;
    if(s._stepText===undefined)s._stepText='';
    renderSheet();document.getElementById('d-steps')?.focus();
  },
  stepListMove:function(){
    var s=UI.sheet;if(s?.type!=='task-edit'||s.id||taskSaving.has(s))return;
    var steps=!!s._stepText?.trim(),details=!!s.details?.trim();
    if(steps===details)return;
    if(steps){s.details=s._stepText;delete s._stepText;}
    else{s._stepText=s.details;s.details='';}
    renderSheet();document.getElementById(steps?'d-details':'d-steps')?.focus();
  },
  dropPlan:function(v){
    var s=UI.sheet;
    if(!s||!droppingPlan.has(s)||taskSaving.has(s)||!['off','daily','cancel'].includes(v))return;
    droppingPlan.delete(s);
    if(v!=='cancel'){
      s.due_date=null;s.due_time=null;s.remind_every=0;s.remind_times=0;
      s.remind_at=v==='daily'?reminderTimes(s.remind_at||[]):[];
      s.recur='none';s.recur_days=[];s.rule={};s.tpl=null;s._anchorChanged=true;
    }
    renderSheet();
    document.querySelector('#sheet [data-k="datekey"].on')?.focus({preventScroll:true});
  },
  saveTask:async function(){
    var s=UI.sheet,owner=ME,epoch=sessionEpoch;if(!owner||!s||s.type!=='task-edit'||taskSaving.has(s))return;
    if(s.list_id&&(!listOf(s)||listPickerState(s).access!==listAccess(listOf(s)))){
      renderSheet();document.getElementById('task-list-picker')?.scrollIntoView?.({block:'center'});
      toast('Список или доступ изменился. Выбери список заново.');return;
    }
    if(droppingPlan.has(s)){showPlanChoice();return;}
    if(!s.title||!s.title.trim()){toast('Напиши, что нужно сделать');return;}
    var estimate=DAYPLAN.minutes(s.estimate_min,1);
    if(estimate===null&&s.estimate_min!==undefined&&s.estimate_min!==null&&s.estimate_min!==''){toast('Укажи оценку целым числом от 1 до 1440 минут.');return;}
    if(s.deadline_date&&!asDay(s.deadline_date)){toast('Укажи корректный крайний срок.');return;}
    if(s.deadline_date&&s.due_date&&s.recur!=='none'){toast('Убери отдельный крайний срок или выключи повтор.');return;}
    if(s.due_date&&s.recur==='custom'&&s.rule&&s.rule.unit==='week'&&!(s.rule.days&&s.rule.days.length)){toast('Выбери хотя бы один день недели');return;}
    var rule=anchoredRule(s,s._anchorChanged);if(s.due_date&&s.recur==='custom')rule.every=Math.max(1,+rule.every||1);
    var f={title:s.title.trim(),details:s.details||'',list_id:s.list_id||null,prio:+s.prio||0,due_date:s.due_date||null,due_time:s.due_date?(s.due_time||null):null,remind_every:s.due_date&&s.due_time?+s.remind_every||0:0,remind_times:+s.remind_times||0,remind_at:s.remind_at||[],recur:s.due_date?s.recur:'none',recur_n:+s.recur_n||2,recur_days:s.recur_days||[],rule:rule};
    if(!s.id&&s._stepText)f.subs=taskStepLines(s._stepText).map(function(step){return Object.assign({id:crypto.randomUUID()},step);});
    if(s.deadline_date!==undefined)f.deadline_date=s.deadline_date||null;
    if(s.estimate_min!==undefined)f.estimate_min=estimate;
    taskSaving.add(s);renderSheet();
    try{
      if(!s.id){
        var known=s._newId,rows=await loadCaptures(owner,epoch,true);
        if(!rows||!currentSession(owner,epoch))return;
        if(s._quickSource&&!s._quickForce&&!known&&rows.some(function(row){return row.text===s._quickSource||row.record.title===s._quickSource;})){
          if(UI.sheet===s){saveDraft(true);closeSheet();}
          captureConflict(s._quickSource,true);return;
        }
        f.id=s._newId||(s._newId=crypto.randomUUID());
        if(UI.sheet===s)saveDraft(true);
        var saved=await captureStore(owner,epoch,{source:'editor',text:s._quickSource||f.title,record:buildTaskRecord(f),createdAt:Date.now()});
        if(!saved)return;
        if(!await clearQuickText(s._quickSource)){if(currentSession(owner,epoch))toast('Текст сохранён в журнале. Повтори отправку из журнала.');return;}
        if(!currentSession(owner,epoch))return;
        await captureChange(saved,known?'retry':'initial',owner,epoch,s);
        return;
      }
      var r=await patchTask(s.id,f,{action_revision:s.action_revision||null});
      if(!r||!currentSession(owner,epoch))return;
      if(UI.sheet===s&&!returnQuiet(s))closeSheet();
      render();toast('Сохранено');
    }catch(e){if(currentSession(owner,epoch))toast('Не удалось сохранить отправку на устройстве. Задача не отправлена.');}
    finally{taskSaving.delete(s);if(currentSession(owner,epoch)&&UI.sheet===s)renderSheet();}
  },
  set:function(v,id,el){
    var k=el.getAttribute('data-k'),s=UI.sheet,t=T();
    if(k.indexOf('s_')===0){var sk=k.slice(2);if(sk==='assistant'&&aiPaused())return;if(sk==='autoMove'||sk==='rewards'||sk==='assistant'||sk==='showTpl')SET[sk]=v==='1';else SET[sk]=v;saveSettings(sk);render();return;}
    if(k.indexOf('sd_')===0){var dk2=k.slice(3);SET.def[dk2]=(dk2==='every'||dk2==='times')?+v:v;
      if(dk2==='time'&&v==='fixed'&&!SET.def.at){SET.def.at='09:00';saveSettings('def.time','def.at');}
      else saveSettings('def.'+dk2);
      renderSheet();return;}
    if(k.indexOf('r_')===0){var rk=k.slice(2);s.rule=s.rule||defRule(s);if((rk==='unit'||rk==='mode')&&s.rule[rk]!==v)s._anchorChanged=true;s.rule[rk]=(rk==='every'||rk==='nth'||rk==='wd')?+v:v;if(rk==='unit'&&v==='week'&&!(s.rule.days&&s.rule.days.length))s.rule.days=[s.due_date?dow(s.due_date):0];renderSheet();return;}
    if(s.type==='task-edit'&&(k==='tpl'||k==='datekey')){
      if(((k==='datekey'&&v==='none')||(k==='tpl'&&v==='nodate'))&&s.due_date&&
         ((s.remind_at||[]).length||s.recur&&s.recur!=='none')){
        droppingPlan.add(s);renderSheet();showPlanChoice();return;
      }
      droppingPlan.delete(s);
    }
    if(k==='tpl')applyTpl(s,v);
    else if(k==='datekey'){s.tpl=null;var picked=v==='today'?t:v==='tomorrow'?addDays(t,1):null;if(picked!==s.due_date)s._anchorChanged=true;s.due_date=picked;}
    else if(k==='move'){
      if(!el.isConnected||s.type!=='move'||staleDayAction())return;
      var chosen=v==='none'?null:addDays(t,+v);
      if(chosen&&s.compareDays&&s.previewDay===chosen)moveCustomDay(s,chosen,true);
      else moveTask(s.id,chosen);
      return;
    }
    else if(k==='hidden')s.hidden=v==='1';
    else if(k==='list_id'){
      if(v&&!findList(v)){renderSheet();toast('Список больше недоступен.');return;}
      s.list_id=v||null;listPickers.delete(s);
    }
    else if(['remind_every','remind_times','recur_n','prio','target'].indexOf(k)>=0){s[k]=+v;s.tpl=null;}
    else if(k==='due_time'){s.due_time=v||null;s.tpl=null;}
    else if(k==='remind'){s.remind=v||null;}
    else if(k==='wkday'){s.due_date=nextWd([+v]);s.tpl=null;}
    else{if(k==='recur'&&v!=='none'&&!s.due_date){s.due_date=T();s.due_time=null;}if(k==='recur'&&s.recur!==v)s._anchorChanged=true;s[k]=v;if(k==='recur'){s.tpl=null;if(v==='custom'&&!(s.rule&&s.rule.unit))s.rule=defRule(s);}}
    renderSheet();
    if(k==='target'||k==='dmode')focusHabitPace(k);
    if(k==='list_id'){
      var chosen=document.querySelector('#task-list-picker [aria-pressed="true"]');
      chosen?.focus({preventScroll:true});chosen?.scrollIntoView?.({block:'nearest'});
    }
  },
  custom:function(v,id,el){
    var k=el.getAttribute('data-k'),s=UI.sheet;
    var cur0=k==='r_every'?(s.rule&&s.rule.every):k.indexOf('def_')===0?SET.def[k.slice(4)]:k!=='moveN'?s[k]:'';var n=prompt('Своё значение'+(v?' ('+v+')':''),cur0!=null?cur0:'');if(n===null)return;n=parseInt(String(n).replace(/[^0-9]/g,''),10);
    var max={remind_every:720,remind_times:100,recur_n:365,target:100,moveN:365,r_every:365,def_every:720,def_times:100}[k]||999;
    if(!(n>=1&&n<=max)){toast('Нужно число от 1 до '+max);return;}
    if(k==='moveN'){moveCustomDay(s,addDays(T(),n));return;}
    if(k==='r_every'){s.rule.every=n;renderSheet();return;}
    if(k.indexOf('def_')===0){SET.def[k.slice(4)]=n;saveSettings('def.'+k.slice(4));renderSheet();return;}
    s[k]=n;s.tpl=null;renderSheet();if(k==='target')focusHabitPace(k);
  },
  rday:function(v){var a=UI.sheet.recur_days,i=a.indexOf(+v);if(i>=0)a.splice(i,1);else a.push(+v);renderSheet();},
  hday:function(v){var a=UI.sheet.days,i=a.indexOf(+v);if(i>=0)a.splice(i,1);else a.push(+v);renderSheet();focusHabitPace('hday',v);},
  startTpl:openTemplateName,cancelTpl:closeTemplateName,saveTpl:saveTaskTemplate,
  tplDel:async function(v,id){
    var owner=ME,epoch=sessionEpoch,s=UI.sheet,t=D.templates.find(function(x){return x.id===id&&x.owner===owner;});
    if(!appReady()||!t||!confirm('Удалить шаблон «'+t.name+'»? Уже созданные задачи останутся.'))return;
    if(!currentSession(owner,epoch))return;
    try{
      var row=await q(sb.from('templates').delete().eq('id',id).eq('owner',owner).select('id').maybeSingle());
      if(!currentSession(owner,epoch))return;
      clearTemplatePending(owner,id);
      D.templates=D.templates.filter(function(x){return x.id!==id;});
      if(UI.sheet===s)renderSheet();
      toast(row?'Шаблон удалён':'Шаблон уже удалён');
    }catch(e){if(currentSession(owner,epoch))err(e);}
  },
  close:function(){userClose();},
  ovClose:function(v,id,el,e){if(e.target===el)userClose();},
  draftClear:async function(){var s=UI.sheet,owner=ME,epoch=sessionEpoch;if(await clearDraft()&&currentSession(owner,epoch)&&UI.sheet===s){UI.sheet=null;openAdd('');}},
  remAtDel:function(v){UI.sheet.remind_at=reminderTimes(UI.sheet.remind_at||[]).filter(function(x){return x!==v;});renderSheet();},
  rwd:function(v){var s=UI.sheet,a=s.rule.days=s.rule.days||[],i=a.indexOf(+v);if(i>=0)a.splice(i,1);else a.push(+v);if(a.length&&s.due_date&&a.indexOf(dow(s.due_date))<0&&s.rule.unit==='week')s.due_date=nextWd(a);renderSheet();},
  toastClose:function(v,id,el){if(toastPressCurrent(el))dismissToast();},
  undo:function(v,id,el){if(toastPressCurrent(el)&&undoFn){var f=undoFn;dismissToast();f();}},
  /* календарь */
  calendarImportant:function(){
    var state=PlanBudget.calendarDay,box=document.getElementById('cal-day-results');
    if(!box||!state||state.day!==UI.calDay||staleDayAction())return;
    state.important=!state.important;state.plan=10;
    box.innerHTML=calendarDayResults(state);
    box.querySelector('[data-a="calendarImportant"]')?.focus({preventScroll:true});
  },
  calendarPage:resizeCalendarGroup,
  calHabitsMore:function(){resizeCalendarHabits(true);},
  calHabitsLess:function(){resizeCalendarHabits(false);},
  calMode:function(v){
    var previous=UI.cal==='day'&&UI.calDay;
    UI.cal=v;render();
    if(v==='week'&&previous)focusCalendarWeek(previous);
  },
  calWeekIssue:function(v,id,el){
    if(UI.view!=='calendar'||UI.cal!=='week'||UI.sheet||!el?.isConnected||!el.closest('.cal-week-issues')||
       el.dataset.v!==v||!asDay(v)||v<T()||addDays(v,-dow(v))!==addDays(UI.calDay,-dow(UI.calDay)))return;
    PlanBudget.weekIssue=v;UI.calDay=v;UI.cal='day';render();
    var kind=el.dataset.kind;
    if(kind==='steps'&&openCalendarStepReview(v))return;
    var target=document.querySelector(kind==='overlap'?'.day-overlap button':kind==='due'?'.cal-risk':'.cal-relief')||
      document.querySelector('.cal-budget');
    if(target){if(target.matches('.cal-risk'))target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView?.({block:'center'});}
  },
  calNav:function(v){var n=+v,k=UI.calDay;UI.calDay=UI.cal==='day'?addDays(k,n):UI.cal==='week'?addDays(k,7*n):UI.cal==='month'?addMonths(k,n):keyOf(new Date(fromKey(k).getFullYear()+n,0,1));render();},
  calToday:function(){UI.calDay=T();render();},
  calPick:function(v){UI.calDay=v;render();},
  calPickDay:function(v,id,el){
    var conflict=el?.classList.contains('cal-conflict');
    UI.calDay=v;UI.cal='day';render();
    var main=document.querySelector('#app .main');
    if(!main||UI.view!=='calendar')return;
    if(el?.hasAttribute('data-cal-steps')&&openCalendarStepReview(v))return;
    var pair=conflict&&main.querySelector('.day-overlap');
    if(pair){
      pair.querySelector('button')?.focus({preventScroll:true});
      pair.scrollIntoView?.({block:'center'});
    }else{
      listScroller(main,isPC()).scrollTop=0;
      main.querySelector('.wd.sel')?.focus({preventScroll:true});
    }
  },
  /* привычки */
  habNew:startHabit,
  habitDraftClear:function(){
    var s=UI.sheet;
    if(s?.type==='habit-edit'&&!s.id&&storeHabitDraft(s,'clear'))startHabit();
  },
  habitVersion:chooseHabitVersion,
  habitDraftLeave:function(){
    var s=UI.sheet,warning=document.getElementById('habit-draft-warning');
    if(s?.type==='habit-edit'&&!s.id&&!taskSaving.has(s)&&warning&&!warning.hidden)closeSheet();
  },
  pendingSetup:pendingSetup,resumeSetup:resumeSetup,habitSetupOpen:openHabitSetup,habitSetupSave:saveHabitSetup,
  habitSetupCancel:function(){if(UI.sheet?.type==='habit'&&UI.sheet.setup){UI.sheet.setup=null;renderSheet();}},
  habitMinimum:recordHabitMinimum,habitRest:recordHabitMinimum,
  signalList:toggleHabitSignals,signalMore:toggleHabitSignals,
  receiptSignal:function(day,id,el){
    if(!el?.isConnected||!el.closest('.habit-receipt')||UI.sheet||staleDayAction())return;
    var label=receiptSignalLabel(findHabit(id),day);
    if(!label||label!==el.textContent){render();toast('Расписание изменилось. Проверь время.');return;}
    openHabitSignals(id,day);
  },
  decisionSignals:function(day,id,el){
    var mode=todayHabitList(el);
    if(!['decided','timed','return','partial'].includes(mode)||day!==T()||staleDayAction()||el.closest('[data-habit-row]')?.dataset.habitRow!==id)return;
    var h=findHabit(id);
    if(!h||!window.WELL?.plansReady?.()||WELL.plans().some(function(p){return p.habit_id===id;})||
       (mode==='decided'?!habitDecisions([h]).has(id):!pendingHabit(h,day)||habitDecisions([h]).has(id)||
         habitClockRows([h],day,nowHM()).get(id)?.time!==el.closest('[data-habit-row]').dataset.slot)||!reminderTimes([h.remind].concat(h.remind_at||[])).length){render();return;}
    openHabitSignals(id,mode==='decided'?null:day);
  },
  habOpen:function(v,id,el){
    var origin=habitListOrigin(el,id);
    UI.sheet={type:'habit',id:id,off:0};
    if(origin)UI.sheet.habitListOrigin=origin;
    renderSheet(true);
  },
  habTap:async function(v,id,el,event){var h=findHabit(id),t=T();if(!h||event?.detail>1)return;
    if(el?.closest('.habits')&&(!el.isConnected||UI.sheet||staleDayAction()))return;
    if(el?.closest('.habits')&&habitDecisions([h]).has(id)){render();A.habOpen(v,id);return;}
    if(h.paused||h.finished||h.started_on&&t<h.started_on||!sched(h,t)||!habitMarkKnown(h,t)){A.habOpen(v,id);return;}
    var c=cnt(h,t),epoch=sessionEpoch,ring=el?.closest('.habits');
    if(ring&&(h.owner!==ME||el.dataset.day!==t||Number(el.dataset.count)!==c||Number(el.dataset.target)!==tgt(h))){
      render();toast('Данные изменились. Проверь счётчик.');return;
    }
    var place=ring?{id:id,query:todayHabitState().query,day:t,count:c+1}:null;
    if(c>=tgt(h)&&c>1){
      if(UI.sheet?.type==='habit'&&UI.sheet.id===id)toast('Чтобы убрать один повтор, нажми «−».');
      else A.habOpen(v,id);
      return;
    }
    var after=c>=tgt(h)?0:c+1;
    if(await setMark(h,t,after,c)===null||epoch!==sessionEpoch)return;
    if(place&&after)showRingMark(place);
    toast(!after?'Отметка снята: '+h.name:after>=tgt(h)?(SET.rewards?'Отлично! ':'')+h.name+': выполнено по сегодняшнему плану':h.name+': '+after+' из '+tgt(h),async function(){
      var current=findHabit(id);
      if(epoch!==sessionEpoch||!current||current.owner!==ME)return;
      if(await setMark(current,t,c,after)!==null&&epoch===sessionEpoch&&place&&c&&todayHabitState().lastMark===place)showRingMark({...place,count:c});
    });
  },
  habPlus:function(v,id,el,event){if(!(event?.detail>1)&&(!el||el.isConnected))return adjustToday(id,1);},
  habMinus:function(v,id,el,event){if(!(event?.detail>1)&&(!el||el.isConnected))return adjustToday(id,-1);},
  pastCount:function(day,id){
    var h=findHabit(id);
    if(!h||h.owner!==ME||!asDay(day)||day>=T()||!habitCellEditable(h,habitCell(h,day)))return;
    var n=observedHabitCount(h,day);
    UI.sheet={type:'past-count',id:id,day:day,before:n,count:n,max:Math.max(100,n),back:UI.sheet};
    renderSheet(true);
  },
  countDelta:function(v){
    var s=UI.sheet;if(s?.type!=='past-count'||s.busy)return;
    if(v==='clear')s.count=0;
    else if(v==='1'||v==='-1')s.count=Math.min(s.max,Math.max(0,s.count+Number(v)));
    renderSheet();
  },
  savePastCount:async function(){
    var s=UI.sheet;if(s?.type!=='past-count'||s.busy||!Number.isInteger(s.count)||s.count<0||s.count>s.max||s.count===s.before)return;
    var h=findHabit(s.id),epoch=sessionEpoch;
    if(!h||h.owner!==ME||s.day>=T()||!habitCellEditable(h,habitCell(h,s.day)))return;
    if(!s.count&&s.before>1&&!confirm('Снять все отметки за '+fmtLong(s.day)+'? «'+h.name+'» · записано: '+s.before+'.'))return;
    s.busy=true;renderSheet();
    var saved=await setMark(h,s.day,s.count,s.before);
    if(epoch!==sessionEpoch)return;
    s.busy=false;
    if(UI.sheet===s){if(saved!==null)UI.sheet=s.back;renderSheet(true);}
    if(saved!==null)toast((s.count?'Записано: '+s.count:'Отметка снята')+' · '+fmtDM(s.day),function(){
      var current=findHabit(s.id);
      if(epoch===sessionEpoch&&current&&current.owner===ME)return setMark(current,s.day,s.before,s.count);
    });
  },
  habDay:async function(v,id){
    var h=findHabit(id),owner=ME;
    if(!h||!v||!habitCellEditable(h,habitCell(h,v)))return;
    if(v===T())return A.habTap(v,id);
    var old=observedHabitCount(h,v),after=old?0:1;
    if(old&&(old>1||tgt(h)>1))return A.pastCount(v,id);
    // Calendar history is a fact; today's target must never fill a past day.
    if(await setMark(h,v,after,old)===null)return;
    toast((old?'Отметка снята':'Записано: 1')+' · '+fmtDM(v),function(){if(ME===owner)return setMark(h,v,old,after);});
  },
  habitEarlier:function(v,id,el){
    var s=UI.sheet,t=T();
    if(s?.type!=='habit'||s.id!==id||!el?.isConnected||!el.closest('#sheet')||staleDayAction())return;
    var base=habitWeekDay(s,t),mon=addDays(base,-dow(base));
    if(!v||earlierHabitRecord(findHabit(id),mon,t)!==v){renderSheet();return;}
    showHabitWeek(s,v);
    document.querySelector('#sheet [data-a="hwk"][data-v="today"]')?.focus({preventScroll:true});
  },
  hwk:function(v){
    var s=UI.sheet,t=T(),first=habitHistoryStart(t);
    if(s?.type!=='habit'||!['today','7','-7'].includes(v))return;
    var base=habitWeekDay(s,t),mon=addDays(base,-dow(base));
    if((v==='7'&&addDays(mon,7)>t)||(v==='-7'&&mon<=first))return;
    var day=v==='today'?t:addDays(base,Number(v));
    showHabitWeek(s,day>t?t:day<first?first:day);
  },
  habPause:function(v,id){var h=findHabit(id);if(h)return setHabitPaused(id,!h.paused);},
  habFinish:function(v,id){return setHabitArchived(id,true);},
  restoreHabit:function(v,id,el,event){
    var h=findHabit(id),pause=v==='paused';
    if(!h?.finished||h.owner!==ME||!el?.isConnected||event?.detail>1||staleDayAction())return false;
    var draft=UI.sheet?.back;
    if(draft?.type==='habit-edit'&&!draft.id&&!habitMatches(draft).includes(h)){
      UI.sheet=draft;renderSheet(true);toast('Совпадения изменились. Проверь список ещё раз.');return false;
    }
    var root=el.closest('.archive-row')||el.closest('#sheet');
    if(!root||root.querySelector('[data-restore-preview]')?.textContent!==archiveHabitInfo(h)||
       el.dataset.rev!==(h.updated_at||'')||pause&&!canRestorePaused(h)){
      render();toast('Расписание изменилось. Проверь привычку.');return false;
    }
    return setHabitArchived(id,false,null,pause);
  },
  logUndo:function(v,id){var l=D.log.find(function(x){return String(x.id)===id;});if(l)reopenTask(l.task_id,l.id);},
  dTog:function(v){UI.dopen=UI.dopen===v?null:v;render();},
  habitPaceEdit:function(v,id,el){
    var s=UI.sheet;
    if(!el?.isConnected||s?.type!=='habit'||s.id!==id||!habitPaceAllowed(findHabit(id))||staleDayAction())return;
    A.habEdit(null,id);
    UI.sheet.back=s;
    var target=document.querySelector('#sheet [data-k="target"].on')||document.querySelector('#sheet [data-k="target"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  },
  habitPaceReset:function(v,id,el){
    var s=UI.sheet,h=findHabit(id);
    if(!el?.isConnected||s?.type!=='habit-edit'||s.id!==id||taskSaving.has(s)||!habitPaceAllowed(h)||staleDayAction())return;
    if(s.updated_at!==h.updated_at){toast('Привычка изменилась. Открой её заново.');return;}
    s.impactOpen=false;s.target=h.target;s.days=(h.days||[]).slice();
    s.dmode=!s.days.length?'all':s.days.length===5&&!s.days.includes(5)&&!s.days.includes(6)?'wk':'pick';
    renderSheet();focusHabitPace('dmode');
  },
  habEdit:function(v,id){var h=findHabit(id);if(!h||h.finished)return;var ds=h.days||[],wk=ds.length===5&&ds.indexOf(5)<0&&ds.indexOf(6)<0;UI.sheet={type:'habit-edit',id:id,updated_at:h.updated_at,finished:h.finished,name:h.name,icon:h.icon,color:h.color,target:h.target,dmode:!ds.length?'all':wk?'wk':'pick',days:ds.slice(),remind:h.remind,times:reminderTimes([h.remind].concat(h.remind_at||[])),remind_every:h.remind_every||0};renderSheet(true);},
  habitMatchOpen:function(v,id,el){
    var s=UI.sheet;
    if(!el?.isConnected||!el.closest('#habit-matches')||!s||taskSaving.has(s))return;
    var match=habitMatches(s).find(function(h){return h.id===id;});
    if(!match||!!match.finished!==(el.dataset.source==='archive')){renderSheet();toast('Список привычек изменился. Проверь совпадения.');return;}
    if(!saveDraft(true)){toast('Не удалось сохранить черновик. Оставил форму открытой.');return;}
    UI.sheet={type:'habit',id:id,off:0,back:s,historyDay:match.finished?recentHabitMark(match)||null:null};renderSheet(true);
  },
  habitSeparate:function(v,id,el){
    var s=UI.sheet,rows=habitMatches(s);
    if(!el?.isConnected||!el.closest('#habit-matches')||!rows.length||v!==habitMatchKey(s,rows)){
      renderSheet();toast('Список привычек изменился. Проверь совпадения.');return false;
    }
    return saveHabit(v);
  },
  saveHabit:function(){return saveHabit();},
  /* списки */
  listChoose:function(){
    var s=UI.sheet;if(s?.type!=='task-edit')return;
    var state=listPickerState(s);state.open=!state.open;renderSheet();
    var target=document.querySelector(state.open?'#sheet #list-q':'#sheet [data-a="listChoose"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  listMore:function(){
    var s=UI.sheet,box=document.getElementById('list-results');if(!s||!box)return;
    var state=listPickerState(s),start=state.limit;state.limit+=state.initial;
    box.innerHTML=listResults(s);
    var first=box.querySelectorAll('[data-k="list_id"],[data-a="listEdit"]')[start];
    first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'nearest'});
  },
  lists:function(){UI.sheet={type:'lists'};renderSheet(true);},
  listNew:function(v){var back=UI.sheet&&UI.sheet.type==='task-edit'?UI.sheet:null;UI.sheet={type:'list-edit',name:'',color:LCOLORS[D.lists.length%LCOLORS.length],hidden:false,members:[],owner:ME,back:back};
    if(v==='fromSearch'&&back)UI.sheet.name=listPickerState(back).query.trim();
    if(typeof v==='function'){UI.sheet.onProjectCreated=v;UI.sheet.projectId=crypto.randomUUID();}
    renderSheet(true);},
  listEdit:function(v,id){var l=findList(id);UI.sheet={type:'list-edit',id:id,name:l.name,color:l.color,hidden:l.hidden,owner:l.owner,members:listMembers(id)};renderSheet(true);},
  member:function(v){var a=UI.sheet.members,i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);renderSheet();},
  saveList:async function(){var s=UI.sheet;if(s?.type!=='list-edit'||s.busy||!ME)return;if(!s.name||!s.name.trim()){toast('Напиши название списка');return;}
    var f={name:s.name.trim(),color:s.color,hidden:!!s.hidden},owner=ME,epoch=sessionEpoch;
    s.busy=true;
    if(s.onProjectCreated){
      try{
        var project=await createListOnce(s,f,owner,epoch);
        if(!currentSession(owner,epoch))return;
        if(!findList(project.id))D.lists.push(project);
        if(UI.sheet===s){
          closeSheet();toast('Список создан. Сохрани цель для связи.');s.onProjectCreated(project.id);render();
        }
      }catch(error){if(currentSession(owner,epoch))err(error);}
      finally{s.busy=false;}
      return;
    }
    var members=s.members.slice();
    try{var id=s.id;
      if(id)await q(sb.from('lists').update(f).eq('id',id));
      else{
        var r=await createListOnce(s,f,owner,epoch);
        if(!currentSession(owner,epoch))return;
        id=r.id;if(!findList(id))D.lists.push(r);
      }
      if(!currentSession(owner,epoch))return;
      if(s.owner===ME){var cur=listMembers(id);var add=members.filter(function(x){return cur.indexOf(x)<0;}),rem=cur.filter(function(x){return members.indexOf(x)<0;});
        if(add.length)await q(sb.from('list_members').insert(add.map(function(u){return{list_id:id,user_id:u};})));
        for(var i=0;i<rem.length&&currentSession(owner,epoch);i++)await q(sb.from('list_members').delete().eq('list_id',id).eq('user_id',rem[i]));}
      if(!currentSession(owner,epoch))return;
      await loadAll();
      if(!currentSession(owner,epoch)||UI.sheet!==s)return;
      if(s.back){s.back.list_id=id;listPickers.delete(s.back);UI.sheet=s.back;renderSheet(true);}else{UI.sheet={type:'lists'};renderSheet();}
      render();toast(s.id?'Список сохранён':'Список создан');
    }catch(e){if(currentSession(owner,epoch))err(e);}
    finally{s.busy=false;}},
  delList:async function(){var s=UI.sheet;if(!confirm('Удалить список «'+s.name+'»? Задачи останутся, но без списка.'))return;
    try{await q(sb.from('lists').delete().eq('id',s.id));if(UI.filter===s.id)UI.filter='all';await loadAll();UI.sheet={type:'lists'};renderSheet();render();toast('Список удалён');}catch(e){err(e);}},
  leaveList:async function(){var s=UI.sheet;if(!confirm('Выйти из общего списка «'+s.name+'»?'))return;
    try{await q(sb.from('list_members').delete().eq('list_id',s.id).eq('user_id',ME));if(UI.filter===s.id)UI.filter='all';await loadAll();closeSheet();render();}catch(e){err(e);}},
  /* заметки */
  noteNew:async function(){try{var n=await q(sb.from('notes').insert({title:'',body:''}).select().single());notePlaceholders.add(n.id);noteStored(n);openNote(n.id);}catch(e){err(e);}},
  daily:async function(){var t=T(),n=D.notes.filter(function(x){return x.daily===t&&x.owner===ME;})[0];
    if(!n){var archived=D.archivedNotes.find(function(x){return x.daily===t;});
      if(archived){toast('Заметка дня уже есть в архиве.',async function(){if(await setNoteArchived(archived.id,false))openNote(archived.id);},'Вернуть');return;}}
    if(!n){try{n=await q(sb.from('notes').insert({title:fmtLong(t),body:'Главное на сегодня:\n- \n\nМысли:\n',daily:t}).select().single());D.notes.unshift(n);}catch(e){return err(e);}}openNote(n.id);},
  notesMore:function(){if(UI.view==='notes'){UI.notesLimit+=15;render();}},
  noteOpen:function(v,id){openNote(id);},
  noteBack:function(){closeNote();},
  noteTask:noteToTask,
  archiveNote:function(){var n=findNote(UI.noteId);if(!n||n.owner!==ME)return;
    if(noteMembers(n.id).length){
      var text='Убрать в архив? Участники снова увидят заметку, когда ты её вернёшь.';
      if(Array.isArray(n.files)&&n.files.length)text+=' Ранее выданные ссылки на файлы могут работать до истечения их срока.';
      if(!confirm(text))return;
    }
    return setNoteArchived(n.id,true);},
  restoreNote:function(v,id){return setNoteArchived(id,false);},
  leaveNote:leaveNote,
  noteShare:function(){var n=findNote(UI.noteId);UI.sheet={type:'note-share',id:n.id,members:noteMembers(n.id)};renderSheet(true);},
  nmember:function(v){var a=UI.sheet.members,i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);renderSheet();},
  saveNoteShare:async function(){var s=UI.sheet,n=findNote(s.id);if(!n)return closeSheet();
    var cur=noteMembers(s.id),add=s.members.filter(function(x){return cur.indexOf(x)<0;}),rem=cur.filter(function(x){return s.members.indexOf(x)<0;});
    try{if(!await saveNote(n))return;
      if(add.length){var rows=await q(sb.from('note_members').insert(add.map(function(u){return{note_id:s.id,user_id:u};})).select());D.nmembers=D.nmembers.concat(rows);}
      for(var i=0;i<rem.length;i++){await q(sb.from('note_members').delete().eq('note_id',s.id).eq('user_id',rem[i]));}
      D.nmembers=D.nmembers.filter(function(m){return !(m.note_id===s.id&&rem.indexOf(m.user_id)>=0);});
      closeSheet();renderNote();toast(add.length?'Отправлено: '+add.map(pname).join(', '):rem.length?'Доступ убран':'Без изменений');}catch(e){err(e);}},
  passOpen:function(){UI.sheet={type:'pass'};renderSheet(true);setTimeout(function(){var p=document.getElementById('p1');if(p)p.focus();},200);},
  passSave:async function(v,id,el){var a=document.getElementById('p1').value,b=document.getElementById('p2').value,e=document.getElementById('perr');
    if(a.length<8){e.textContent='Нужно минимум 8 символов';return;}if(a!==b){e.textContent='Пароли не совпадают';return;}
    el.disabled=true;try{await q(sb.auth.updateUser({password:a}));closeSheet();toast('Пароль изменён');}catch(x){e.textContent=/same/i.test(x.message)?'Новый пароль совпадает со старым':x.message;el.disabled=false;}},
  mic:function(v){startVoice(v);},
  tpOpen:function(v,id,el){tpOpen(v,el.getAttribute('data-cur'));},
  tpH:function(v){TP.error='';TP.h=+v;TP.step='m';tpRender();},
  tpM:function(v){TP.m=+v;tpDone();},
  tpStep:function(v){TP.step=v;tpRender();},
  tpFine:function(v){var t=(TP.h*60+TP.m+(+v)+1440)%1440;TP.h=Math.floor(t/60);TP.m=t%60;tpRender();},
  tpOk:function(){tpDone();},
  tpClose:function(v,id,el,e){if(e.target===el){TP=null;tpRender();}},
  tpClose2:function(){TP=null;tpRender();},
  replaceQuietTask:function(v){
    var s=UI.sheet;
    if(s?.type!=='task-edit'||taskSaving.has(s)||s.done||s.assignee&&s.assignee!==ME||
       !quietMinute(v)||!reminderTimes(s.remind_at||[]).includes(v))return;
    tpOpen('taskShift',v,{sheet:s,old:v,epoch:sessionEpoch});
  },
  replaceQuietHabit:function(v){
    var s=UI.sheet;
    if(s?.type!=='habit-edit'||taskSaving.has(s)||hasMedicalSchedule(s.id)||!quietMinute(v)||!s.times.includes(v))return;
    tpOpen('habitShift',v,{sheet:s,old:v,epoch:sessionEpoch});
  },
  htime:function(v){var a=UI.sheet.times=reminderTimes(UI.sheet.times||[]),i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);a.sort();renderSheet();},
  retrySettings:function(){if(SettingsState.pending.size&&!SettingsState.busy){SettingsState.error=false;queueSettings();}},
  asOn:function(){if(aiPaused())return;SET.assistant=true;saveSettings('assistant');render();},
  asClear:function(){if(aiPaused()||!confirm('Очистить переписку с помощником?'))return;AS.msgs=[];sourceDraft=null;asSave();render();},
  asQuickDraft:async function(v){
    var i=+v,m=AS.msgs[i],prev=AS.msgs[i-1],owner=ME,epoch=sessionEpoch;
    if(!owner||AS.loaded!==owner||AS.busy||Capture.working||i!==AS.msgs.length-1||
       !m?.error||m.quickDay!==T()||prev?.role!=='user'||prev.photos?.length||!prev.content?.trim())return;
    var value=prev.content.trim(),conflict='В быстром вводе уже есть черновик. Сначала разбери его на «Сегодня».';
    if(UI.quick.trim()&&UI.quick.trim()!==value){toast(conflict);return;}
    if(!UI.quick.trim()){
      try{
        // Compare and write in the same journal transaction, including other tabs.
        await TASKCAPTURE.setDraft(owner,'quick',value,{source:''});
        var saved=await TASKCAPTURE.getDrafts(owner);
        if(!currentSession(owner,epoch))return;
        if(saved.quick!==value||UI.quick.trim()&&UI.quick.trim()!==value){toast(conflict);return;}
        UI.quick=value;delete DraftLocal.slots.quick;
      }catch(e){if(currentSession(owner,epoch))toast('Не удалось перенести текст. Он остался в чате.');return;}
    }
    if(AS.msgs[i]!==m||UI.view!=='assistant'||AS.busy)return;
    m.quickDay=null;asSave();A.go('tasks');document.getElementById('qin')?.focus();
  },
  asRetry:function(v){var i=+v,m=AS.msgs[i];if(i!==AS.msgs.length-1||!m||!m.error||!m.retry||AS.busy)return;var r=m.retry,route=window.CYCLE?.context()||null;
    if((r.route?.navId||null)!==(route?.navId||null)){toast('Контекст изменился. Открой нужный раздел и проверь запрос заново.');return;}
    if((r.photos||[]).length&&!confirm('Повторно отправить фото из этого сообщения и выбранные сейчас данные?'))return;
    return askAssistant(r.mode,r.label,r.noteId,{photos:r.photos||[],retryLast:true,route:route,deep:!!r.deep});},
  asLatest:function(){asScroll();},
  asPlan:function(){CYCLE.begin('tasks',null,'Помоги составить план на сегодня. Выбери главное дело и его первый шаг; не меняй даты без подтверждения.');},
  asNotes:function(){CYCLE.begin('notes');},
  asFood:function(){CYCLE.begin('food',null,'Подведи итоги питания за сегодня по имеющимся записям. Не считай планы выполненными и отмечай, чего не хватает.');},
  asFit:function(){CYCLE.begin('fit');},
  asHealth:function(){CYCLE.begin('well');},
  asSignalToggle:function(v,id,el){
    var p=v.split(':'),m=AS.msgs[+p[0]],t=m?.tasks?.[+p[1]];
    if(!el?.isConnected||aiPaused()||!t||t._added||AS_TASK_ADDING.has(t)||window.PLANBOT?.busy(m)||!asSignalPlan(t).canRepeat)return;
    t._singleSignal=!t._singleSignal;asSave();render();
    document.querySelector('[data-as-signals="'+(+p[0])+':'+(+p[1])+'"] button')?.focus({preventScroll:true});
  },
  asAdd:async function(v){var p=v.split(':');var r=await asAddTask(+p[0],+p[1]);if(r)toast('Добавлено: '+r.title);},
  asAddAll:async function(v){if(aiPaused())return;var m=AS.msgs[+v],n=0;for(var i=0;i<m.tasks.length;i++){if(!m.tasks[i]._added&&await asAddTask(+v,i))n++;}toast('Добавлено задач: '+n);},
  asMove:asMoveTask,
  noteAsk:async function(){
    var n=findNote(UI.noteId),owner=ME,epoch=sessionEpoch;
    if(!n||!owner||n.owner!==owner||!window.CYCLE||aiPaused())return false;
    if(!await saveNote(n)||!currentSession(owner,epoch)||UI.noteId!==n.id||!findNote(n.id))return false;
    if(noteDrafts.has(noteKey(n.id))){toast('Текст изменился. Нажми «Разобрать» ещё раз.');return false;}
    CYCLE.begin(n.daily?'diary':'notes',n.id);
    return true;
  },
  pushOn:function(v,id,el){el.disabled=true;pushEnable();},
  pushOff:function(){pushDisable();},
  pushTest:function(){pushTest();},
  reminderSyncNow:requestReminderSync,
  reminderToggle:function(){
    var s=UI.sheet;if(s?.type!=='settings')return;
    s.reminderOpen=!s.reminderOpen;refreshReminderPanel(true);
    document.getElementById('reminder-summary')?.focus({preventScroll:true});
  },
  collisionMore:function(v,id,el){
    var s=UI.sheet,box=el?.closest('[data-signal-review]');
    if(!s||!box?.isConnected||staleDayAction())return;
    var start=collisionLimits.get(s)||1,less=el.dataset.a==='collisionLess';
    collisionLimits.set(s,less?1:start+5);
    box.innerHTML=draftCollisionView(s);
    var target=box.querySelectorAll('[data-collision]')[less?0:start]||box.querySelector('[data-collision]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  collisionLess:function(v,id,el){A.collisionMore(v,id,el);},
  repeatOptions:function(v,id,el){
    var d=UI.sheet,box=el?.closest('[data-signal-review]');
    if(!d||!el?.isConnected||!box||taskSaving.has(d)||TP||staleDayAction())return;
    if(repeatReviews.has(d))repeatReviews.delete(d);else repeatReviews.add(d);
    box.innerHTML=draftCollisionView(d);
    box.querySelector('[data-a="repeatOptions"]')?.focus({preventScroll:true});
  },
  reduceSignals:reduceSignals,
  signalShift:function(v,id,el){
    var s=UI.sheet;
    if(!s||taskSaving.has(s)||!el?.isConnected||!el.closest('[data-signal-review]'))return;
    var source=el.closest('[data-collision]')?.dataset;
    if(source?.day!==signalReviewDay(s)||staleDayAction())return;
    var from=source.collision;
    var move=signalShift(s,draftCollision(s)?.find(function(hit){return hit.slot.time===from;}));
    if(!move||v!==move.from+'-'+move.to){renderSheet();toast('Расписание изменилось. Проверь время.');return;}
    shiftDraftSignal(s,move.from,move.to);
  },
  signalMinute:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='settings'||!s.reminderOpen||!s.signalDay||!s.groupSignals||s.signalMinute||
       !el?.isConnected||!el.closest('#reminder-results [data-signal-times]')||el.dataset.day!==s.signalDay||s.signalDay<T()||staleDayAction())return;
    s.signalMinute={time:v,day:s.signalDay,limit:6};refreshReminderPanel(true);
    document.querySelector('[data-a="signalMinuteBack"]')?.focus();
  },
  signalMinuteBack:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.signalMinute)return;
    var at=s.signalMinute;s.signalMinute=null;refreshReminderPanel(true);
    var button=Array.from(document.querySelectorAll('#reminder-results [data-a="signalMinute"]')).find(function(b){return b.dataset.v===at.time;});
    (button||document.querySelector('#reminder-results [aria-expanded="true"]')||document.getElementById('reminder-summary'))?.focus();
  },
  signalTimes:function(kind,id,el){
    var s=UI.sheet;
    if(s?.type!=='settings'||!s.reminderOpen||!s.signalDay||!s.groupSignals||!el?.isConnected||!el.closest('#reminder-results'))return;
    var key=kind+':'+id,more=el.dataset.a==='signalTimesMore',start=s.signalLimit||6;
    if(more){
      if(s.expandedSignal!==key)return;
      s.signalLimit=start+6;
    }else{
      s.expandedSignal=s.expandedSignal===key?null:key;s.signalLimit=6;
    }
    refreshReminderPanel(true);
    var target=more&&document.querySelectorAll('#reminder-results [data-signal-times] [data-at]')[start]||
      reminderAnchor(document,{a:'signalTimes',v:kind,id:id});
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  },
  signalTimesMore:function(kind,id,el){A.signalTimes(kind,id,el);},
  reminderGroup:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='settings'||!s.reminderOpen||!s.signalDay||!el?.isConnected)return;
    s.groupSignals=!s.groupSignals;s.reminderLimit=6;refreshReminderPanel(true);
  },
  laterSignals:function(v,id,el){
    var s=UI.sheet;
    if(s?.type!=='settings'||!s.reminderOpen||s.signalDay||!el?.isConnected||staleDayAction())return;
    s.nearestReturn={conflicts:!!s.conflictsOnly,limit:s.reminderLimit||6};
    s.signalDay=T();s.conflictsOnly=true;s.groupSignals=false;s.reminderLimit=6;
    refreshReminderPanel(true);
    document.querySelector('#reminder-results [data-a="reminderConflicts"]')?.focus();
  },
  signalDate:function(day,id,el){
    if(!el?.isConnected||!el.closest('#reminder-results')||el.dataset.v!==day)return;
    if(setSignalDate(UI.sheet,day))document.getElementById('signal-date')?.focus({preventScroll:true});
  },
  reminderDay:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.reminderOpen)return;
    s.signalDay=s.signalDay?null:T();s.signalHour='';s.repeatsOnly=false;s.reminderLimit=6;
    if(!s.signalDay&&s.nearestReturn){
      s.conflictsOnly=s.nearestReturn.conflicts;s.reminderLimit=s.nearestReturn.limit;s.nearestReturn=null;
    }
    refreshReminderPanel(true);
  },
  reminderRepeats:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.reminderOpen||!s.signalDay||s.signalMinute)return;
    s.repeatsOnly=!s.repeatsOnly;s.reminderLimit=6;refreshReminderPanel(true);
  },
  reminderConflicts:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.reminderOpen)return;
    s.conflictsOnly=!s.conflictsOnly;s.reminderLimit=6;refreshReminderPanel(true);
  },
  reminderMore:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.reminderOpen)return;
    var limit=s.signalMinute?s.signalMinute.limit:s.reminderLimit||6;
    if(s.signalMinute)s.signalMinute.limit+=6;else s.reminderLimit=limit+6;
    refreshReminderPanel(true);
    document.querySelectorAll('#reminder-panel .reminder-item')[limit]?.focus();
  },
  reminderEdit:function(kind,id,el){
    var s=UI.sheet;
    if(s?.type!=='settings'||!s.reminderOpen||!el?.isConnected||!el.closest('#reminder-panel'))return;
    var row=personalReminderRows(s.signalDay).rows.find(function(r){return r.kind===kind&&r.id===id&&r.day+'T'+r.time===el.dataset.at;});
    if(!row||row.day+'T'+row.time!==el.dataset.at){refreshReminderPanel(true);toast('Расписание изменилось. Проверь время.');return;}
    if(kind==='habit')A.habEdit(null,id);else A.edit(null,id);
    if(UI.sheet===s||UI.sheet?.id!==id)return;
    quietParents.set(UI.sheet,{owner:ME,sheet:s,reminder:{a:'reminderEdit',v:kind,id:id,at:s.signalDay&&(!s.groupSignals||s.signalMinute)?el.dataset.at:null}});
    var review=document.querySelector('#sheet [data-signal-review]');
    if((s.signalDay>T()||s.signalHour)&&review){
      review.innerHTML=draftCollisionView(UI.sheet);
      if(review.firstChild){review.scrollIntoView?.({block:'center'});return;}
    }
    var hint=document.querySelector('#sheet '+(kind==='habit'?'#habit-schedule-hint':'[data-task-forecast]'));
    hint?.scrollIntoView?.({block:'center'});
  },
  quietToggle:function(){
    var s=UI.sheet;if(s?.type!=='settings')return;
    s.quietOpen=!s.quietOpen;renderSheet();
    document.getElementById('quiet-summary')?.focus({preventScroll:true});
  },
  quietMore:function(){
    var s=UI.sheet;if(s?.type!=='settings'||!s.quietOpen)return;
    var limit=s.quietLimit||6;s.quietLimit=limit+6;renderSheet();
    document.querySelectorAll('#sheet [data-a="quietEdit"]')[limit]?.focus();
  },
  quietEdit:function(kind,id){
    var s=UI.sheet;if(s?.type!=='settings'||!s.quietOpen)return;
    var row=quietReviewRows().find(function(r){return r.kind===kind&&r.id===id;});
    if(!row){renderSheet();toast('Расписание изменилось. Список обновлён.');return;}
    if(kind==='habit')A.habEdit(null,id);else A.edit(null,id);
    if(UI.sheet===s||UI.sheet?.id!==id)return;
    quietParents.set(UI.sheet,{owner:ME,sheet:s});
    var target=kind==='habit'?'[data-a="replaceQuietHabit"]':
      UI.sheet.due_date&&quietMinute(UI.sheet.due_time)?'[data-a="tpOpen"][data-v="due_time"]':'[data-a="replaceQuietTask"]';
    var el=document.querySelector('#sheet '+target);
    if(el){el.focus({preventScroll:true});el.scrollIntoView?.({block:'center'});}
  },
  settings:function(){UI.sheet={type:'settings'};renderSheet(true);pushCheck().then(function(){if(UI.sheet&&UI.sheet.type==='settings')renderSheet();});},
  apkRetry:function(){if(ApkPanel?.status==='error')checkApkRelease(UI.sheet);},
  logout:async function(v,id,el){
    if(logoutPending||!ME||!confirm('Выйти из аккаунта на этом устройстве? Здесь отключатся напоминания.'+
      (window.GROWTH?.hasCheckinDrafts?.()?' Несохранённые черновики состояния будут потеряны.':'')))return false;
    var owner=ME,detached=false,leaving=false;logoutPending=true;if(el)el.disabled=true;
    try{await pushSerial(async function(){
      if(ME!==owner)return;
      detached=await dropBrowserPush(await pushRegistration(),owner,true);
      if(ME!==owner)return;
      leaving=true;await q(sb.auth.signOut({scope:'local'}));
    });}
    catch(e){
      if(ME===owner)toast(leaving
        ?'Не удалось выйти.'+(detached?' Уведомления здесь уже выключены.':'')+' Проверь связь и попробуй ещё раз.'
        :'Не удалось выйти: не получилось выключить уведомления здесь. Попробуй ещё раз.');
      return false;
    }
    finally{
      logoutPending=false;var button=document.querySelector('[data-a="logout"]');
      if(button)button.disabled=false;
    }
    if(!leaving||ME&&ME!==owner)return false;
    try{localStorage.removeItem(recentListKey(owner));}catch(e){}
    try{localStorage.removeItem('zadachi-carry-place:'+owner);}catch(e){}
    closeSheet();location.reload();return true;
  }
};

/* редактор заметки */
var noteTimer=null,noteDrafts=new Map(),noteSaves=new Map(),noteArchiving=new Set(),notePlaceholders=new Set();
function noteKey(id){return ME+':'+id;}
function noteWithDraft(n){
  var d=noteDrafts.get(noteKey(n.id));
  if(d){n.title=d.title;n.body=d.body;}
  return n;
}
function noteForget(id){
  D.notes=D.notes.filter(function(n){return n.id!==id;});
  D.archivedNotes=D.archivedNotes.filter(function(n){return n.id!==id;});
}
function noteStored(n){
  var cur=findStoredNote(n.id);
  if(cur&&cur.updated_at&&n.updated_at&&String(cur.updated_at)>String(n.updated_at))return;
  if(cur&&!cur.archived_at&&!n.archived_at){Object.assign(cur,n);noteWithDraft(cur);return;}
  noteForget(n.id);
  if(n.archived_at){
    if(n.owner===ME)D.archivedNotes.unshift(n);
    if(UI.noteId===n.id){UI.noteId=null;renderNote();}
    if(UI.sheet&&UI.sheet.type==='note-share'&&UI.sheet.id===n.id)closeSheet();
  }else D.notes.unshift(noteWithDraft(n));
}
function noteArchiveParams(n,on){return {p_note_id:n.id,p_operation_id:crypto.randomUUID(),p_expected_operation_id:n.archive_operation_id||null,p_archived:on};}
async function setNoteArchived(id,on,params){
  var n=findStoredNote(id),owner=ME,key=noteKey(id);
  if(!n||!owner||n.owner!==owner||noteArchiving.has(key)||(!params&&!!n.archived_at===on))return false;
  if(on&&window.NOTEFILES&&NOTEFILES.busy(n)){toast('Дождись окончания операции с вложением.');return false;}
  var p=params||noteArchiveParams(n,on);noteArchiving.add(key);
  var panel=UI.noteId===id&&document.querySelector('#note .editor');if(panel)panel.inert=true;
  try{
    if(on&&noteDrafts.has(key)&&!await saveNote(n))return false;
    if(ME!==owner||on&&noteDrafts.has(key))return false;
    var r;
    for(var attempt=0;attempt<2;attempt++){
      try{r=await q(sb.rpc('note_archive_v1',p));break;}
      catch(e){if(ME!==owner)return false;if(e&&e.code||attempt===1)throw e;}
    }
    if(ME!==owner)return false;
    if(!r||!['applied','replayed'].includes(r.status)||!r.note||r.note.id!==id){
      toast('Заметка уже изменилась. Открой её снова.');reloadSoon();return false;
    }
    noteStored(r.note);render();
    var undo=on?noteArchiveParams(r.note,false):null;
    toast(on?'Заметка в архиве. Вложения сохранены.':'Заметка восстановлена.',
      undo?function(){return setNoteArchived(id,false,undo);}:null,undo?'Вернуть':null);
    return true;
  }catch(e){
    if(ME!==owner)return false;
    if(e&&e.code==='PGRST202'){toast('Обновление сервера ещё не установлено. Заметка не изменена.');return false;}
    if(e&&e.code){err(e);return false;}
    toast('Не удалось проверить результат. Повтор безопасен.',function(){return setNoteArchived(id,on,p);},'Повторить');
    return false;
  }finally{noteArchiving.delete(key);if(UI.noteId===id){var cur=document.querySelector('#note .editor');if(cur)cur.inert=false;}}
}
async function leaveNote(){
  var n=findNote(UI.noteId),owner=ME;
  if(!n||!owner||n.owner===owner||!confirm('Убрать эту заметку у себя? У автора она останется.'))return;
  try{
    if(!await saveNote(n)||ME!==owner)return;
    await q(sb.from('note_members').delete().eq('note_id',n.id).eq('user_id',owner));
    if(ME!==owner)return;
    noteForget(n.id);D.nmembers=D.nmembers.filter(function(m){return !(m.note_id===n.id&&m.user_id===owner);});
    if(UI.noteId===n.id){UI.noteId=null;renderNote();}
    render();
  }catch(e){if(ME===owner)err(e);}
}
function noteSelection(field){
  return field.selectionStart===field.selectionEnd?null:field.value.slice(field.selectionStart,field.selectionEnd).trim();
}
function noteToTask(){
  var note=findNote(UI.noteId),field=document.getElementById('nb'),button=document.querySelector('#note [data-a="noteTask"]');
  if(!note||!field||!button||UI.sheet)return;
  var selection=button._selection===undefined?noteSelection(field):button._selection;
  delete button._selection;
  if(selection===''){toast('Выдели текст задачи.');return;}
  var draft=taskDraft();
  if(draft){
    if(draft._noteId===note.id&&draft._notePart===selection){openAdd('');return;}
    toast('Уже есть черновик задачи. Сначала заверши его.',function(){if(!UI.sheet&&taskDraft())openAdd('');},'Открыть');
    return;
  }
  var title=note.title,extra={details:note.body};
  if(selection!==null){
    var lines=selection.split('\n'),first=lines.shift().trim();
    var value=first.replace(/^(?:[-*•]\s+)?(?:\[ \]\s+)?/,'').trim()||first;
    var info={},p=parseQuick(value,info);
    title=p.title||value;extra=p.title?quickTaskFields(p,info):{};
    extra.details=lines.join('\n').trim();
  }
  extra._noteId=note.id;extra._notePart=selection;
  openAdd(title,extra);
}
function openNote(id){if(findNote(id)){UI.noteId=id;renderNote();}}
function renderNote(){
  var root=document.getElementById('note'),n=UI.noteId&&findNote(UI.noteId);
  if(window.SITENAV)SITENAV.sync();
  if(!n){root.innerHTML='';return;}
  var mine=n.owner===ME,nm=noteMembers(n.id),info=[];if(n.daily)info.push('Заметка дня');if(!mine)info.push('от '+pname(n.owner)+', общая');else if(nm.length)info.push('общая с '+nm.map(pname).join(', '));
  var ask=mine?'<button class="btn2" data-a="noteAsk" aria-label="Разобрать">'+I('spark')+'<span class="lbl">Разобрать</span></button>':'';
  root.innerHTML='<div class="editor"'+(noteArchiving.has(noteKey(n.id))?' inert':'')+'><div class="bar"><button class="iconbtn" data-a="noteBack" aria-label="Назад">'+I('left')+'</button><span class="sp"></span>'+(mine&&others().length?'<button class="btn2" data-a="noteShare" aria-label="Поделиться">'+I('users')+'<span class="lbl">Поделиться</span></button>':'')+ask+'<button class="btn2" data-a="noteTask" aria-label="Задача">'+I('tasks')+'<span class="lbl">Задача</span></button>'+(window.NOTEFILES?NOTEFILES.button():'')+(mine?'<button class="iconbtn" data-a="archiveNote" title="В архив" aria-label="Убрать заметку в архив">'+I('inbox')+'</button>':'<button class="iconbtn" data-a="leaveNote" title="Убрать у себя" aria-label="Убрать у себя">'+I('out')+'</button>')+'</div><div class="body">'+(info.length?'<div class="muted" style="font-size:13px">'+esc(info.join(' · '))+'</div>':'')+FORMUI.line('id="nt" class="note-title-field" placeholder="Название" aria-label="Название заметки"',n.title)+(window.NOTEFILES?NOTEFILES.block(n):'')+'<textarea id="nb" placeholder="Текст заметки" aria-label="Текст заметки">'+esc(n.body)+'</textarea></div></div>';
  var ti=root.querySelector('#nt'),bo=root.querySelector('#nb');
  function upd(){
    var cur=findNote(n.id);if(!cur)return;
    cur.title=ti.value;cur.body=bo.value;noteDrafts.set(noteKey(n.id),{title:cur.title,body:cur.body});
    clearTimeout(noteTimer);noteTimer=setTimeout(function(){saveNote(cur);},600);
  }
  var action=root.querySelector('[data-a="noteTask"]');
  function selectionLabel(){
    var selected=noteSelection(bo)!==null;
    action.classList.toggle('note-selected',selected);
    action.title=selected?'Задача из выделенного текста':'Задача из заметки. Можно выделить часть текста.';
    action.setAttribute('aria-label',selected?action.title:'Задача');
    action.querySelector('.lbl').textContent=selected?'Из выделенного':'Задача';
  }
  // Android may collapse the selection when the toolbar takes focus.
  action.addEventListener('pointerdown',function(){action._selection=noteSelection(bo);});
  action.addEventListener('pointercancel',function(){delete action._selection;});
  action.addEventListener('keydown',function(){delete action._selection;});
  ['select','selectionchange','keyup','click','input'].forEach(function(event){bo.addEventListener(event,selectionLabel);});
  selectionLabel();
  ti.addEventListener('input',upd);bo.addEventListener('input',upd);
  if(window.NOTEFILES)NOTEFILES.after();
  FORMUI.fitAll(root);
  if(!n.title&&!n.body&&!(window.NOTEFILES&&NOTEFILES.has(n)))focusEmptyAfterOpening(ti,150);
}
async function saveNote(n){
  var owner=ME,key=noteKey(n.id);
  if(noteSaves.has(key)){
    if(!await noteSaves.get(key)||ME!==owner)return false;
    return saveNote(n);
  }
  var d=noteDrafts.get(key);if(!d)return true;
  var saving=(async function(){
    try{
      var r=await q(sb.from('notes').update(d).eq('id',n.id).select().maybeSingle());
      if(ME!==owner)return false;
      if(!r)throw new Error('Заметка уже недоступна');
      if(noteDrafts.get(key)===d)noteDrafts.delete(key);
      noteStored(r);return true;
    }catch(e){if(ME===owner)toast('Не удалось сохранить заметку. Ввод остаётся в этой вкладке.',function(){return saveNote(n);},'Повторить');return false;}
  })();
  noteSaves.set(key,saving);
  try{return await saving;}finally{noteSaves.delete(key);}
}
async function closeNote(){
  var n=findNote(UI.noteId),owner=ME;clearTimeout(noteTimer);UI.noteId=null;renderNote();render();
  if(!n)return;
  var clean=notePlaceholders.delete(n.id)&&n.owner===owner&&!n.title&&!n.body&&!noteDrafts.has(noteKey(n.id))&&!noteMembers(n.id).length&&!(window.NOTEFILES&&NOTEFILES.has(n));
  if(!clean){await saveNote(n);return;}
  // Only an untouched empty placeholder from this session can be auto-removed.
  try{
    var r=await q(sb.from('notes').delete().eq('id',n.id).eq('owner',owner).eq('title','').eq('body','').eq('files','[]').select('id').maybeSingle());
    if(ME===owner&&r){noteForget(n.id);render();}
  }catch(ignore){}
}

/* =================== События =================== */
var lp=null,lpFired=false,sw=null;
document.addEventListener('pointerdown',function(e){
  var row=e.target.closest('[data-swipe]');if(row&&!isPC())sw={id:row.getAttribute('data-swipe'),x:e.clientX,y:e.clientY,el:row};
  var b=e.target.closest('[data-lp]');if(!b)return;lpFired=false;
  lp=setTimeout(function(){lpFired=true;var id=b.getAttribute('data-id');UI.sheet=b.getAttribute('data-lp')==='habit'?{type:'habit',id:id,off:0}:{type:'move',id:id};renderSheet(true);if(navigator.vibrate)try{navigator.vibrate(12);}catch(x){}},480);
});
document.addEventListener('pointermove',function(e){
  if(lp&&(Math.abs(e.movementX||0)+Math.abs(e.movementY||0)>6)){clearTimeout(lp);lp=null;}
  if(sw){var dx=e.clientX-sw.x;if(dx<0&&Math.abs(e.clientY-sw.y)<30)sw.el.style.transform='translateX('+Math.max(dx,-90)+'px)';}
},true);
document.addEventListener('pointerup',function(e){clearTimeout(lp);lp=null;
  if(sw){var dx=e.clientX-sw.x,dy=Math.abs(e.clientY-sw.y);sw.el.style.transform='';if(dx<-60&&dy<30){lpFired=true;UI.sheet={type:'move',id:sw.id};renderSheet(true);}sw=null;}},true);
document.addEventListener('pointercancel',function(){clearTimeout(lp);lp=null;if(sw){sw.el.style.transform='';sw=null;}},true);

/* Горизонтальные ряды (быстрые кнопки, вкладки, привычки): прокрутка мышью.
   Колесо двигает ряд в сторону, пока есть что показывать; ряд можно тянуть мышью; снизу на компьютере видна тонкая полоса. */
var STRIPS='.chipsrow,.tabs,.habits',strip=null;
function stripOf(e){var el=e.target&&e.target.closest&&e.target.closest(STRIPS);return el&&el.scrollWidth>el.clientWidth+1?el:null;}
document.addEventListener('wheel',function(e){
  var el=stripOf(e);if(!el||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  var max=el.scrollWidth-el.clientWidth;
  if((e.deltaY>0&&el.scrollLeft<max-1)||(e.deltaY<0&&el.scrollLeft>0)){el.scrollLeft+=e.deltaY;e.preventDefault();}
},{passive:false});
document.addEventListener('pointerdown',function(e){
  if(e.pointerType!=='mouse'||e.button!==0)return;
  var el=stripOf(e);if(el)strip={el:el,x:e.clientX,left:el.scrollLeft,moved:false};
});
document.addEventListener('pointermove',function(e){
  if(!strip)return;var dx=e.clientX-strip.x;
  if(!strip.moved&&Math.abs(dx)>5){strip.moved=true;strip.el.classList.add('dragging');clearTimeout(lp);lp=null;}
  if(strip.moved)strip.el.scrollLeft=strip.left-dx;
});
function stripEnd(){
  if(!strip)return;var s=strip;strip=null;s.el.classList.remove('dragging');
  if(s.moved){var stop=function(ev){ev.stopPropagation();ev.preventDefault();};document.addEventListener('click',stop,true);setTimeout(function(){document.removeEventListener('click',stop,true);},0);}
}
document.addEventListener('pointerup',stripEnd,true);
document.addEventListener('pointercancel',stripEnd,true);
document.addEventListener('contextmenu',function(e){if(e.target.closest('.hab,.task'))e.preventDefault();});
var dayRelativeActions=new Set(['chk','dayStep','daySplit','dayAlternative','dayStepTime','daySubDone','estimateOpen','stepWindow','carryStart','carryBatch','carrySkip','carryBack','carryDone','grActionNext','grActionDone','grHabitPlus','grDecision','grDecisionBudget','habTap','habPlus','wTake','wUntake','hMealChk','hWorkChk','allowDuplicateCapture']);
document.addEventListener('click',function(e){
  var el=e.target.closest('[data-a]');if(!el)return;var a=el.getAttribute('data-a');
  if(lpFired&&(a==='habTap'||a==='open'||a==='chk')){lpFired=false;return;}
  var k=el.getAttribute('data-k'),relative=dayRelativeActions.has(a)||a==='set'&&['datekey','move','wkday'].includes(k)||a==='custom'&&k==='moveN';
  if(relative&&staleDayAction()){e.preventDefault();return;}
  if(A[a]){if(el.tagName==='BUTTON'&&el.type==='submit')e.preventDefault();A[a](el.getAttribute('data-v'),el.getAttribute('data-id'),el,e);}
});
document.addEventListener('keydown',function(e){
  if(e.key==='Tab'){
    var dialogs=Array.prototype.slice.call(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).filter(function(d){return d.getClientRects().length;});
    var modal=dialogs[dialogs.length-1];
    if(modal){var fs=Array.prototype.slice.call(modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type="hidden"]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]')).filter(function(el){return el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';});
      if(!fs.length){e.preventDefault();modal.setAttribute('tabindex','-1');modal.focus();}
      else if(!modal.contains(document.activeElement)||e.shiftKey&&document.activeElement===fs[0]||!e.shiftKey&&document.activeElement===fs[fs.length-1]){e.preventDefault();(e.shiftKey?fs[fs.length-1]:fs[0]).focus();}
    }
  }
  if(e.key==='Escape'){if(TP){TP=null;tpRender();}else if(UI.sheet)userClose();else if(UI.noteId)closeNote();else if(UI.sel){UI.sel=null;render();}}
});

/* =================== Запуск =================== */
var starting=false,startAgain=false;
function showBootProblem(){
  document.getElementById('app').innerHTML='<div class="loading"><section class="load-failure" id="load-failure" aria-labelledby="load-failure-title"><h1 id="load-failure-title" tabindex="-1">Не удалось загрузить данные</h1><p>Проверь связь и попробуй ещё раз.</p><button class="btn" data-a="retryBoot">Повторить</button></section></div>';
  document.getElementById('load-failure-title').focus();
}
function queueStart(){if(starting)startAgain=true;else setTimeout(start,0);}
async function start(){
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',start,{once:true});return;}
  if(starting)return;starting=true;try{await start2();}finally{
    starting=false;if(startAgain){startAgain=false;if(!ME)queueStart();}
  }
}
async function start2(){
  var epoch=sessionEpoch,initFailed=false,s;
  document.getElementById('app').innerHTML='<div class="loading" role="status">Загружаю…</div>';
  if(authLink&&typeof sb.auth.initialize==='function')try{initFailed=!!(await sb.auth.initialize()).error;}catch(e){initFailed=true;}
  if(epoch!==sessionEpoch)return;
  try{s=await sb.auth.getSession();if(s.error)throw s.error;}
  catch(e){if(epoch===sessionEpoch)showBootProblem();return;}
  if(epoch!==sessionEpoch)return;
  var session=s.data&&s.data.session;
  var linkError=resolvePasswordFlow(session,initFailed);
  if(!session){
    ME=null;authScreen('login',linkError);
    if(session===null)pauseBrowserPushWithoutSession(epoch);
    return;
  }
  var owner=ME=session.user.id;
  UI.taskQuery='';
  if(passwordFlow){authScreen('setpass');return;}
  if(linkError)toast(linkError);
  try{await loadAll();}catch(e){if(currentSession(owner,epoch))showBootProblem();return;}
  if(currentSession(owner,epoch))await Promise.all([loadLocalDrafts(owner,epoch),loadDayLimits(owner,epoch),loadCaptures(owner,epoch,true).catch(function(){})]);
  if(!currentSession(owner,epoch))return;
  restoreRecentList();
  readyEpoch=epoch;
  applyTheme();render();watchDayBoundary();subscribe();
  pushSerial(function(){if(currentSession(owner,epoch))return reconcileBrowserPush(owner);}).catch(function(){});
  try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone;if(tz&&SET.tz!==tz){SET.tz=tz;saveSettings('tz');}}catch(e){}
  var target=new URL(location.href),pt=target.searchParams.get('task'),ph=target.searchParams.get('habit');
  if(pt||ph){target.searchParams.delete('task');target.searchParams.delete('habit');history.replaceState(null,'',target.pathname+target.search+target.hash);}
  if(window.SITENAV)SITENAV.start();
  openPushTarget(pt,ph);
}
function hidePreviousSession(){
  if(ME){chooseTodayNext(null);saveInterrupted(null);}
  previousNativeSnapshot=window.NATIVE?.background||null;reminderSyncJob=null;
  nextOccurrence=null;sessionEpoch++;readyEpoch=-1;ME=null;unsubscribe();
  clearTimeout(dayBoundaryTimer);dayBoundaryTimer=null;displayedDay=null;
  window.MIND?.clearSession?.();
  window.GROWTH?.clearSession?.();
  window.PLANBOT?.clearSession?.();
  clearPasswordFlow();if(window.SITENAV)SITENAV.stop();
  if(TP){TP=null;tpRender();}
  clearTimeout(reloadTimer);clearTimeout(noteTimer);dismissToast();clearTimeout(saveSetTimer);
  var status=document.getElementById('toast');
  if(status){status.querySelector('span').textContent='';status.querySelector('button').textContent='Отменить';}
  Object.assign(D,emptyData());
  Capture={rows:[],busy:new Set(),working:false,same:null,error:false};
  DraftLocal={task:null,slots:{},warned:{}};
  PlanBudget=emptyPlanBudget();
  SettingsState=emptySettingsState();
  DataLoads=emptyDataLoads();
  Object.assign(UI,{resumedHabit:null,view:'tasks',tasksMode:'today',taskQuery:'',inboxQuery:'',inboxLimit:20,habitQuery:'',habitLimit:10,habitPending:false,habitPaused:false,habitReturn:false,habitPartial:false,habitDecidedDay:null,habitSpot:null,habitHelp:false,habitLegend:false,archiveQuery:'',archiveLimits:{},filter:'all',cal:'day',calDay:T(),sel:null,q:'',notesLimit:15,noteId:null,quick:''});
  closeSheet();renderNote();
  if(window.NOTEFILES)NOTEFILES.restoreNav(null);
  authScreen('login');
}
sb.auth.onAuthStateChange(function(ev,session){
  if(ev==='SIGNED_IN'||ev==='PASSWORD_RECOVERY'){
    var next=session&&session.user&&session.user.id;
    if(ME&&next&&ME!==next){
      hidePreviousSession();location.reload();return;
    }
    if(next&&!ME)queueStart();
  }
  if(ev==='SIGNED_OUT'){
    if(ME)try{localStorage.removeItem(recentListKey(ME));}catch(e){}
    hidePreviousSession();
    if(!logoutPending)pauseBrowserPushWithoutSession(sessionEpoch);
  }
});
applyTheme();
start();
window.__app={navListSnapshot,navRestorePages,navRestoreList,readOwnedPages:readOwnedPages,intentTaskId:intentTaskId,A:A,UI:UI,D:D,parseQuick:parseQuick,recovery:RECOVERY_MODE,aiPaused:aiPaused,
  /* для health.js («Питание» и «Тренировки») */
  T:T,addDays:addDays,diff:diff,fromKey:fromKey,fmtLong:fmtLong,fmtDM:fmtDM,dayWord:dayWord,esc:esc,uid:uid,plural:plural,I:I,nowHM:nowHM,
  toast:toast,err:err,q:q,sb:sb,SUPA_URL:SUPA_URL,SUPA_KEY:SUPA_KEY,render:render,renderSheet:renderSheet,closeSheet:closeSheet,renderNote:renderNote,saveDraft:saveDraft,loadAll:loadAll,
  companionDates:companionDates,habitTaskWeek:habitTaskWeek,weekTaskText:weekTaskText,habitLoadWeek:habitLoadWeek,habitPaceAllowed:habitPaceAllowed,focusHabitCalendar:focusHabitCalendar,focusReviewCalendar:focusReviewCalendar,focusCalendarWeek:focusCalendarWeek,focusHabitLoad:focusHabitLoad,focusHabitList:focusHabitList,navClock:function(){return TP;},restoreClock:function(s){TP=s;tpRender();},
  wide:wide,shortPlanAvailable:shortPlanAvailable,shortPlanPreview:shortPlanPreview,
  goalActionWindow:function(){
    if(!DAYPLAN.manualChoice)return null;
    var state=todaySnapshot();
    var ready=state.p.planned.filter(function(t){return selectableNext(t,state.today,state.clock);});
    return {ready:new Set(ready.map(function(t){return t.id;})),budget:state.p.budget,selected:state.selected};
  },
  canEstimate:canEstimate,
  openTaskAtStep:openTaskAtStep,stepHit:stepHit,inboxExcerpt:inboxExcerpt,
  personalStepTask:function(t){
    if(!t||t.owner!==ME||t.assignee||t.recur&&t.recur!=='none'||['declined','pending'].includes(t.status))return false;
    if(t.done?t.done_by!==ME:t.archived_at||t.status==='archived')return false;
    var list=t.list_id&&listOf(t);
    return !t.list_id||!!list&&!list.hidden&&!isShared(list);
  },
  personalPlanTask:function(t){return !!t&&t.owner===ME&&(!t.list_id||!!listOf(t)&&!isShared(listOf(t)))&&!hiddenTask(t)&&mineVisible(t)&&!t.done;},
  goalOrigins:goalOrigins,
  reviewPlanActions:reviewPlanActions,
  planForReview:planForReview,
  decisionBalance:function(t){
    if(!t.due_date||t.due_date<T())return '';
    var load=estimateLoad({id:t.id,estimateDay:t.due_date});
    if(!load||load.capacity===null)return '';
    return estimateLoadText(load)+' '+estimateCustomText(load,t.estimate_min);
  },
  focusWeekBudget:focusWeekBudget,
  weekBudget:function(day,id){
    if(UI.view!=='growth'||UI.sheet||PlanBudget.busy||!asDay(day)||day<T()||day>addDays(T(),6)||staleDayAction())return;
    openDayLimits(day,null,id);
  },
  reviewBudget:function(day){
    if(UI.view!=='growth'||UI.sheet||PlanBudget.busy||!asDay(day)||day<=T()||staleDayAction())return;
    openDayLimits(day);
  },
  rememberHabit:function(h){rememberDuringLoad('habits',h.id,h);},reminderTimes:reminderTimes,habitForecast:habitForecast,quietMinute:quietMinute,setMark:setMark,habitMarkKnown:habitMarkKnown,tgt:tgt,sched:sched,cnt:cnt,habitToday:habitToday,resumeHabit:resumeHabit,goalHabitReview:goalHabitReview,habitDecisions:habitDecisions,habitCell:habitCell,historyKnown:historyKnown,habitEvidence:habitEvidence,diaryFacts:diaryFacts,COLORS:COLORS,WD:WD,askAssistant:askAssistant,
  AS:AS,asSignalText:asSignalText,asSave:asSave,asLoad:asLoad,closeNote:closeNote,asAddTask:asAddTask,createTask:createTask,patchTask:patchTask,completeTask:completeTask,reopenTask:reopenTask,archiveTask:function(id){return setTaskArchived(id,true);},findTask:findTask,findStoredTask:findStoredTask,hiddenTask:hiddenTask,saveSettings:saveSettings,aiWaitRemaining:aiWaitRemaining,aiSetWait:aiSetWait,aiWaitText:aiWaitText};
Object.defineProperty(window.__app,'ME',{get:function(){return ME;}});
Object.defineProperty(window.__app,'SET',{get:function(){return SET;}});
})();
