/* Цели: результат → связанные действия → практика → восстановление → обзор.
   Все записи принадлежат пользователю. Минуты практики не равны уровню навыка. */
(function () {
  'use strict';
  var X=window.__app;if(!X||!X.sb)return;
  var q=X.q,sb=X.sb,E=X.esc,T=X.T,A=X.A;
  var CS=window.CHECKINSYNC;
  var DOMAINS={effectiveness:'Эффективность',skills:'Навыки',body:'Сила и движение',calm:'Спокойствие',health:'Здоровье',care:'Уход и комфорт'};
  var STATUS={active:'В работе',paused:'На паузе',achieved:'Достигнута',archived:'В архиве'};
  var confirmedGoalRejections=new WeakSet();
  var G={goals:[],sessions:[],checkins:[],user:null,epoch:0,ok:false,error:'',loading:null,saving:false,practicePending:null,goalPending:null};
  var UI={tab:'goals',showArchived:false,goal:null,practice:null,checkin:null,checkinDirty:{},checkinDrafts:{},checkinConflict:null,checkinPhase:''};
  function emptyGoal(){return{id:null,title:'',domain:'skills',metric:'manual',target_value:'1',current_value:'0',unit:'раз',started_on:T(),due_day:'',note:'',link_task_ids:[],link_habit_ids:[]};}
  function emptyPractice(){return{id:null,skill_name:'',goal_id:'',day:T(),minutes:'20',focus:'',result:''};}
  function emptyCheckin(day){return{day:day||T(),sleep_hours:'',energy:'',stress:'',win:'',obstacle:'',next_step:''};}
  function resetUser(user){G.epoch++;G.goals=[];G.sessions=[];G.checkins=[];G.ok=false;G.error='';G.loading=null;G.saving=false;G.practicePending=null;G.goalPending=null;G.user=user;UI.goal=emptyGoal();UI.practice=emptyPractice();UI.checkin=emptyCheckin();UI.checkinDirty={};UI.checkinDrafts={};UI.checkinConflict=null;UI.checkinPhase='';UI.tab='goals';UI.showArchived=false;}
  function ownRows(rows,user){return(rows||[]).filter(function(r){return r&&r.owner===user;});}
  async function load(){
    var user=X.ME;if(!user)return;
    if(G.user!==user)resetUser(user);
    if(G.loading)return G.loading;
    var epoch=G.epoch;
    var pending=(async function(){
      try{
        var since=X.addDays(T(),-89),rows=await Promise.all([
          q(sb.from('growth_goals').select('*').eq('owner',user).order('created_at',{ascending:false}).limit(300)),
          q(sb.from('skill_sessions').select('*').eq('owner',user).gte('day',since).order('day',{ascending:false}).order('created_at',{ascending:false}).limit(2000)),
          q(sb.from('daily_checkins').select('*').eq('owner',user).gte('day',since).order('day',{ascending:false}).limit(100)),
          readPracticePending(user,epoch).catch(function(){}),readGoalPending(user,epoch).catch(function(){})
        ]);
        if(!sameGrowthUser(user)||G.epoch!==epoch)return;
        var historical=G.checkins.filter(function(r){return r.day<since;});
        G.goals=ownRows(rows[0],user);G.sessions=ownRows(rows[1],user);G.checkins=ownRows(rows[2],user).concat(historical);G.ok=true;G.error='';hydrateCheckin();
      }catch(e){if(sameGrowthUser(user)&&G.epoch===epoch){G.ok=false;G.error='Не удалось загрузить цели. Попробуй обновить раздел. Если он ещё не подключён, требуется миграция growth.';}}
    })();G.loading=pending;
    try{await pending;}finally{if(G.loading===pending)G.loading=null;}
  }
  async function refreshAfterWrite(user,epoch){if(G.loading)await G.loading;if(!user||sameGrowthUser(user,epoch))await load();}
  function ensure(){if(G.user!==X.ME)resetUser(X.ME);if(!G.ok&&!G.loading&&!G.error)load().then(X.render);}
  function text(n){return String(n==null?'':n);}
  function num(v){if(v===''||v==null)return null;var n=Number(String(v).replace(',','.'));return Number.isFinite(n)?n:null;}
  function realDay(day){return /^\d{4}-\d{2}-\d{2}$/.test(day)&&!isNaN(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;}
  function practiceKey(user){return 'zd-practice-pending-v1:'+user;}
  function goalPendingKey(user){return 'zd-goal-pending-v1:'+user;}
  var practiceDb=null;
  function openPracticeDb(){
    if(practiceDb)return practiceDb;
    practiceDb=new Promise(function(ok,fail){
      var opening=window.indexedDB.open('zadachi-practice',1);
      opening.onupgradeneeded=function(){opening.result.createObjectStore('pending');};
      opening.onsuccess=function(){
        var db=opening.result;db.onversionchange=function(){db.close();practiceDb=null;};
        ok(db);
      };
      opening.onerror=opening.onblocked=function(){fail(new Error('Не удалось открыть журнал отправки.'));};
    }).catch(function(e){practiceDb=null;throw e;});
    return practiceDb;
  }
  async function submissionStorage(user,op,value,goal){
    var key=goal?goalPendingKey(user):practiceKey(user);
    var decode=goal?function(raw){return decodeGoalPending(raw,user);}:decodePracticePending;
    if(!window.indexedDB){
      // Fallback for environments without IndexedDB. Never bypass a failed transaction.
      var previous=localStorage.getItem(key);
      if(op==='read')return previous;
      if(op==='add'){if(previous!==null)throw new Error('Сначала проверь предыдущую отправку.');localStorage.setItem(key,JSON.stringify(value));}
      else if(decode(previous)?.id===value)localStorage.removeItem(key);
      return;
    }
    var db=await openPracticeDb();
    return new Promise(function(ok,fail){
      // Wait for durable completion, not just for put()/add() to return.
      var tx=op==='read'?db.transaction('pending','readonly'):db.transaction('pending','readwrite',{durability:'strict'});
      var store=tx.objectStore('pending'),raw=null;
      tx.oncomplete=function(){ok(raw);};
      tx.onabort=function(){fail(tx.error||new Error('Не удалось сохранить состояние отправки.'));};
      if(op==='add'){store.add(JSON.stringify(value),key);return;}
      var req=store.get(key);
      req.onsuccess=function(){
        raw=req.result??null;
        if(op==='remove'&&raw!==null){
          try{if(decode(raw)?.id===value)store.delete(key);}
          catch(e){tx.abort();}
        }
      };
    });
  }
  function decodePracticePending(raw){
    try{
      if(raw===null)return null;
      var p=JSON.parse(raw),r=p&&p.row,uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
      if(r&&typeof p.id==='string'&&uuid.test(p.id)&&typeof r.skill_name==='string'&&r.skill_name.trim()&&r.skill_name.length<=120&&
        (r.goal_id===null||typeof r.goal_id==='string'&&uuid.test(r.goal_id))&&typeof r.day==='string'&&realDay(r.day)&&
        Number.isInteger(r.minutes)&&r.minutes>=1&&r.minutes<=240&&typeof r.focus==='string'&&r.focus.length<=1000&&typeof r.result==='string'&&r.result.length<=1000)
        return {id:p.id,row:{skill_name:r.skill_name,goal_id:r.goal_id,day:r.day,minutes:r.minutes,focus:r.focus,result:r.result}};
    }catch(e){}
    throw new Error('Не удалось прочитать состояние записи в браузере. Новая запись не отправлена.');
  }
  async function readPracticePending(user,epoch){
    var p=decodePracticePending(await submissionStorage(user,'read'));
    if(sameGrowthUser(user,epoch))G.practicePending=p;
    return p;
  }
  function visiblePracticePending(){
    if(!sameGrowthUser(X.ME))return null;
    if(window.indexedDB)return G.practicePending;
    try{return decodePracticePending(localStorage.getItem(practiceKey(X.ME)));}catch(e){return null;}
  }
  function activeGoals(){return G.goals.filter(function(g){return g.status==='active';});}
  function fieldDisabled(kind,key){return G.saving||kind==='checkin'&&key!=='day'&&UI.checkinPhase==='loading'?' disabled':'';}
  function field(kind,key,label,value,extra){return '<label'+(extra&&extra.wide?' class="growth-wide"':'')+'><span class="gl">'+label+'</span>'+FORMUI.smart('class="fld" id="gr-'+kind+'-'+key+'" data-gr-field="'+kind+':'+key+'" '+(extra&&extra.attrs||'')+fieldDisabled(kind,key),value)+'</label>';}
  function area(kind,key,label,value,max){return '<label class="growth-wide"><span class="gl">'+label+'</span><textarea class="fld" id="gr-'+kind+'-'+key+'" data-gr-field="'+kind+':'+key+'" rows="2" maxlength="'+(max||1000)+'"'+fieldDisabled(kind,key)+'>'+E(value)+'</textarea></label>';}
  function select(kind,key,label,value,options,wide){return '<label'+(wide?' class="growth-wide"':'')+'><span class="gl">'+label+'</span><select class="fld" id="gr-'+kind+'-'+key+'" data-gr-field="'+kind+':'+key+'"'+fieldDisabled(kind,key)+'>'+options.map(function(p){return '<option value="'+E(p[0])+'"'+(String(value)===String(p[0])?' selected':'')+'>'+E(p[1])+'</option>';}).join('')+'</select></label>';}
  function button(action,title,value,cls){return '<button type="button" class="'+(cls||'btn2')+'" data-a="'+action+'"'+(value!=null?' data-v="'+E(value)+'"':'')+(G.saving?' disabled':'')+'>'+title+'</button>';}
  function goalOptions(selectedId){return [['','Не привязывать к цели']].concat(G.goals.filter(function(g){return g.status==='active'||g.status==='paused'||g.id===selectedId;}).map(function(g){return[g.id,g.title+(g.status==='achieved'||g.status==='archived'?' · '+STATUS[g.status]:'')];}));}
  function linksForm(d){
    var choose=function(rows,key,available){var owned=rows.filter(function(r){return r.owner===X.ME;}),linked=owned.filter(function(r){return d[key].indexOf(r.id)>=0;});return linked.concat(owned.filter(function(r){return d[key].indexOf(r.id)<0&&available(r);}).slice(0,60));};
    var tasks=choose((X.D.tasks||[]).concat(X.D.archivedTasks||[]),'link_task_ids',function(t){return !t.archived_at&&!t.done&&t.status!=='declined';}),habits=choose(X.D.habits||[],'link_habit_ids',function(h){return !h.finished;});
    var list=function(rows,key,name){var displayed=rows.slice();d[key].forEach(function(id){if(!displayed.some(function(r){return r.id===id;})){var missing={id:id};missing[name]='Связь удалена или недоступна — можно убрать';displayed.push(missing);}});return displayed.map(function(row){return '<label class="chip"><input type="checkbox" id="gr-link-'+key+'-'+row.id+'" data-gr-link="'+key+'" value="'+E(row.id)+'"'+(d[key].indexOf(row.id)>=0?' checked':'')+(G.saving?' disabled':'')+'> '+E(row[name])+(row.archived_at||row.finished?' · в архиве':row.done?' · выполнено':'')+'</label>';}).join('');};
    return '<div class="growth-wide"><div class="gl">Связанные задачи</div><div class="growth-links chips">'+(list(tasks,'link_task_ids','title')||'<span class="muted">Нет открытых личных задач. Их можно добавить в разделе «Задачи».</span>')+'</div></div><div class="growth-wide"><div class="gl">Привычки, которые помогают цели</div><div class="growth-links chips">'+(list(habits,'link_habit_ids','name')||'<span class="muted">Обычных привычек пока нет.</span>')+'</div></div>';
  }
  function pendingGoalForm(p){
    return '<form class="growth-card growth-form" data-gr-form="goal" data-goal-pending="'+E(p.id)+'">'+
      '<h2 class="growth-wide">Проверить отправку цели</h2><p class="growth-wide"><b>'+E(p.row.title)+'</b></p>'+
      '<p class="growth-note growth-wide">Приложение проверит сохранение. Если записи ещё нет, отправит тот же вариант без повторного ввода.</p>'+
      '<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+
      (G.saving?'Проверяю…':'Проверить и при необходимости повторить')+'</button></div></form>';
  }
  function goalForm(){
    var d=UI.goal||(UI.goal=emptyGoal());
    return '<form class="growth-card growth-form" data-gr-form="goal"><h2 class="growth-wide">'+(d.id?'Изменить цель':'Новая цель')+'</h2>'+field('goal','title','Наблюдаемый результат',d.title,{wide:true,attrs:'required maxlength="160" placeholder="Например: сыграть песню без подсказок"'})+
      select('goal','domain','Направление',d.domain,Object.keys(DOMAINS).map(function(k){return[k,DOMAINS[k]];}))+select('goal','metric','Как считать прогресс',d.metric,[['manual','Я отмечаю измеренный результат'],['practice_minutes','Минуты из журнала практики']])+
      field('goal','target_value','Целевое значение',d.target_value,{attrs:'type="number" min="0.01" max="1000000" step="any" required'})+
      field('goal','unit','Единица результата',d.metric==='practice_minutes'?'мин':d.unit,{attrs:'maxlength="40"'+(d.metric==='practice_minutes'?' disabled':'')})+
      field('goal','current_value','Измеренный результат сейчас',d.metric==='practice_minutes'?'считается из практики':d.current_value,{attrs:d.metric==='practice_minutes'?'disabled':'type="number" min="0" max="10000000" step="any" required'})+
      field('goal','due_day','Ориентир по сроку — необязательно',d.due_day,{attrs:'type="date" min="'+d.started_on+'"'})+
      area('goal','note','Зачем это тебе и как проверить результат',d.note,2000)+linksForm(d)+'<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+(G.saving?'Сохраняю…':d.id?'Сохранить цель':'Добавить цель')+'</button>'+button('grGoalClear','Очистить форму')+'</div><div class="growth-note growth-wide">Выбирай свои критерии. Минуты показывают объём практики, а не талант, мастерство или ценность человека.</div></form>';
  }
  function goalLinks(g){
    var h='';(g.link_task_ids||[]).forEach(function(id){var t=X.findStoredTask(id);if(t&&t.owner===X.ME)h+=t.archived_at?button('go',E(t.title)+' · в архиве','archive','chip'):button('grOpenTask',E(t.title)+(t.done?' · выполнено':' · задача'),id,'chip');});
    (g.link_habit_ids||[]).forEach(function(id){var habit=X.D.habits.find(function(v){return v.id===id&&v.owner===X.ME;});if(habit)h+=button('grOpenHabit',E(habit.name)+' · '+(habit.finished?'в архиве':habit.paused?'пауза':X.cnt(habit,T())+'/'+X.tgt(habit)+' сегодня'),id,'chip');});
    return h?'<div class="growth-links chips" aria-label="Связанные действия">'+h+'</div>':'<div class="growth-note">Пока без связанных задач и привычек. Добавь одно небольшое действие в настройках цели.</div>';
  }
  function goalCard(g){
    var value=+g.current_value||0,target=+g.target_value||1,percent=Math.max(0,Math.min(100,value/target*100));
    return '<article class="growth-card"><div class="meta"><span>'+E(DOMAINS[g.domain]||g.domain)+'</span><span>'+E(STATUS[g.status]||g.status)+'</span></div><h2>'+E(g.title)+'</h2><div class="growth-number">'+E(Math.round(value*10)/10)+' <span class="muted">из '+E(target)+' '+E(g.unit)+'</span></div><progress class="growth-meter" max="100" value="'+percent+'" aria-label="Прогресс цели: '+E(g.title)+'">'+Math.round(percent)+'%</progress>'+
      (g.due_day?'<div class="growth-note">Ориентир: '+E(X.fmtDM(g.due_day))+(g.due_day<T()&&g.status==='active'?' · можно пересмотреть срок':'')+'</div>':'')+(g.note?'<p>'+E(g.note).replace(/\n/g,'<br>')+'</p>':'')+goalLinks(g)+'<div class="growth-actions">'+button('grGoalEdit','Изменить',g.id)+(g.status==='active'?button('grGoalState','Пауза',g.id+':paused')+button('grGoalState','Достигнута',g.id+':achieved'):g.status==='paused'||g.status==='achieved'?button('grGoalState','Продолжить',g.id+':active'):'')+(g.status!=='archived'?button('grGoalState','В архив',g.id+':archived'):button('grGoalState','Вернуть в работу',g.id+':active'))+'</div></article>';
  }
  function goalsView(){var goals=G.goals.filter(function(g){return UI.showArchived||g.status!=='archived';});return '<div class="growth-health-hint">Не нужно улучшать всё одновременно. Выбери 1–3 важные цели, привяжи посильные действия и оставь место восстановлению. Уход и внешний вид — по твоим критериям комфорта, без оценок привлекательности.</div><div class="growth-actions">'+button('grArchive',UI.showArchived?'Скрыть архив':'Показать архив')+button('grAsk','Помощник: выбрать следующий шаг')+'</div>'+(G.goalPending?pendingGoalForm(G.goalPending):'')+'<div class="growth-grid">'+(goals.map(goalCard).join('')||'<div class="growth-empty">Целей пока нет. Начни с одного конкретного результата — например, освоить песню, регулярно тренироваться или спокойнее завершать день.</div>')+'</div>'+(G.goalPending?'':goalForm());}
  function pendingPracticeForm(p){
    var r=p.row,g=G.goals.find(function(goal){return goal.id===r.goal_id;});
    return '<form class="growth-card growth-form" data-gr-form="practice" data-practice-pending="'+E(p.id)+'"><h2 class="growth-wide">Проверить запись практики</h2>'+
      '<div class="growth-wide"><b>'+E(r.skill_name)+'</b><p>'+E(X.fmtDM(r.day))+' · '+r.minutes+' мин'+(g?' · '+E(g.title):'')+'</p>'+
      (r.focus?'<p>'+E(r.focus)+'</p>':'')+(r.result?'<p>'+E(r.result)+'</p>':'')+'</div>'+
      '<p class="growth-note growth-wide">Сначала проверь прошлую отправку. Если записи ещё нет, приложение повторит её с теми же данными. После подтверждения можно исправить запись или добавить новое занятие.</p>'+
      '<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+(G.saving?'Проверяю…':'Проверить и при необходимости повторить')+'</button></div></form>';
  }
  function practiceView(){var d=UI.practice||(UI.practice=emptyPractice()),p=visiblePracticePending(),week=G.sessions.filter(function(s){return s.day>=X.addDays(T(),-6)&&s.day<=T();}),mins=week.reduce(function(n,s){return n+s.minutes;},0);
    var form=p?pendingPracticeForm(p):'<form class="growth-card growth-form" data-gr-form="practice"><h2 class="growth-wide">'+(d.id?'Исправить запись практики':'Записать реальную практику')+'</h2>'+field('practice','skill_name','Навык',d.skill_name,{attrs:'required maxlength="120" placeholder="Вокал, монтаж, язык…"'})+select('practice','goal_id','Связанная цель',d.goal_id,goalOptions(d.goal_id))+field('practice','day','Дата занятия',d.day,{attrs:'type="date" max="'+T()+'" required'})+field('practice','minutes','Сколько минут занимался',d.minutes,{attrs:'type="number" min="1" max="240" step="1" required'})+area('practice','focus','Что именно отрабатывал',d.focus)+area('practice','result','Что получилось и что пробовать дальше',d.result)+'<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+(d.id?'Сохранить исправление':'Записать занятие')+'</button>'+(d.id?button('grPracticeClear','Отменить редактирование'):'')+'</div><div class="growth-note growth-wide">Записывай фактическое время, не запланированное. Короткое занятие тоже учитывается; отдых не обнуляет накопленную практику.</div></form>';
    return '<div class="growth-stats"><div class="growth-stat"><b>'+mins+'</b><span>минут практики за 7 дней</span></div><div class="growth-stat"><b>'+week.length+'</b><span>записанных занятий</span></div></div>'+form+'<h2>Последние занятия</h2><div class="growth-grid">'+(G.sessions.slice(0,30).map(function(s){var goal=G.goals.find(function(g){return g.id===s.goal_id;});return '<article class="growth-card growth-log"><div class="meta">'+E(X.dayWord(s.day))+' · '+s.minutes+' мин'+(goal?' · '+E(goal.title):'')+'</div><b>'+E(s.skill_name)+'</b>'+(s.focus?'<p>'+E(s.focus)+'</p>':'')+(s.result?'<p class="muted">'+E(s.result)+'</p>':'')+(p?'' : '<div class="growth-actions">'+button('grPracticeEdit','Исправить',s.id)+button('grPracticeDelete','Удалить запись',s.id)+'</div>')+'</article>';}).join('')||'<div class="growth-empty">За последние 90 дней занятий пока не записано. Это отсутствие данных, а не оценка твоих навыков.</div>')+'</div>';
  }
  var CHECKIN_LABELS={sleep_hours:'Сон, часов',energy:'Энергия',stress:'Напряжение',win:'Что получилось',obstacle:'Что помешало',next_step:'Следующий шаг'};
  function rememberCheckin(){
    var d=UI.checkin;if(!d)return;
    if(Object.keys(UI.checkinDirty).length||UI.checkinConflict)UI.checkinDrafts[d.day]={values:Object.assign({},d),dirty:Object.assign({},UI.checkinDirty),conflict:UI.checkinConflict};
    else delete UI.checkinDrafts[d.day];
  }
  function hydrateCheckin(){
    var d=UI.checkin;if(!d)return;var found=G.checkins.find(function(c){return c.day===d.day;});
    CS.fields.forEach(function(k){if(!Object.hasOwn(UI.checkinDirty,k))d[k]=found&&found[k]!=null?found[k]:'';});rememberCheckin();
  }
  function rememberSavedCheckin(row,day){
    G.checkins=G.checkins.filter(function(r){return r.day!==day;});
    if(row)G.checkins.push(row);
    G.checkins.sort(function(a,b){return b.day.localeCompare(a.day);});
  }
  async function loadHistoricalCheckin(d){
    var user=currentUser(),epoch=G.epoch;
    var active=function(){return sameGrowthUser(user)&&G.epoch===epoch&&UI.checkin===d;};
    UI.checkinPhase='loading';X.render();
    try{
      var row=await CS.read(sb,user,d.day,active);
      if(active()){rememberSavedCheckin(row,d.day);hydrateCheckin();UI.checkinPhase='';}
    }catch(e){if(active())UI.checkinPhase='error';}
    if(active())X.render();
  }
  function checkinFor(day,force){
    if(!realDay(day)||day<'2000-01-01'||day>T())return;
    if(!force)rememberCheckin();var cached=!force&&UI.checkinDrafts[day];
    UI.checkin=cached?Object.assign({},cached.values):emptyCheckin(day);UI.checkinDirty=cached?Object.assign({},cached.dirty):{};
    UI.checkinConflict=cached?.conflict||null;UI.checkinPhase='';hydrateCheckin();
    if(!force&&day<X.addDays(T(),-89)&&!G.checkins.some(function(r){return r.day===day;}))loadHistoricalCheckin(UI.checkin);
  }
  function setCheckinField(k,v){
    if(G.saving||UI.checkinPhase==='loading'||!CS.fields.includes(k)||!UI.checkin)return;
    var d=UI.checkin,base=UI.checkinDirty;
    if(!Object.hasOwn(base,k))base[k]=CS.value(k,d[k]);
    d[k]=v;if(CS.value(k,v)===base[k])delete base[k];
    rememberCheckin();
  }
  function checkinConflictView(){
    var c=UI.checkinConflict;if(!c)return '';
    var details=c.fields.map(function(k){
      var v=CS.value(k,c.row?.[k]);
      return '<p><b>'+CHECKIN_LABELS[k]+'</b> · Сохранено: '+E(v===null||v===''?'нет отметки':v)+'</p>';
    }).join('');
    return '<section class="growth-card growth-wide" id="checkin-conflict" aria-labelledby="checkin-conflict-title"><h2 id="checkin-conflict-title" tabindex="-1">Та же отметка изменилась в другом окне</h2><p>Твои правки остались в форме. Выбери, что оставить.</p>'+details+
      '<div class="growth-actions">'+button('grCheckinUseSaved','Взять сохранённые')+button('grCheckinKeepMine','Сохранить мои правки')+'</div></section>';
  }
  function checkinView(){
    var d=UI.checkin||(UI.checkin=emptyCheckin());
    var notice=UI.checkinPhase==='loading'?'<p class="growth-note growth-wide" role="status">Читаю запись за этот день…</p>':UI.checkinPhase==='error'?'<p class="growth-note growth-wide" role="status">Не удалось прочитать прежнюю запись. '+button('grCheckinLookup','Повторить чтение')+'</p>':'';
    return '<div class="growth-health-hint">Короткая проверка состояния — чтобы подобрать нагрузку, а не поставить себе оценку. Все поля, кроме даты, необязательны.</div><form class="growth-card growth-form" data-gr-form="checkin">'+field('checkin','day','Дата',d.day,{attrs:'type="date" min="2000-01-01" max="'+T()+'" required'})+notice+checkinConflictView()+field('checkin','sleep_hours','Сон за ночь, часов',d.sleep_hours,{attrs:'type="number" min="0" max="24" step="any" placeholder="Если знаешь"'})+select('checkin','energy','Энергия по ощущениям',d.energy,[['','Не отмечать'],[1,'1 — очень мало'],[2,'2 — мало'],[3,'3 — средне'],[4,'4 — достаточно'],[5,'5 — много']])+select('checkin','stress','Напряжение по ощущениям',d.stress,[['','Не отмечать'],[1,'1 — спокойно'],[2,'2 — небольшое'],[3,'3 — среднее'],[4,'4 — сильное'],[5,'5 — очень сильное']])+area('checkin','win','Что получилось или поддержало тебя',d.win)+area('checkin','obstacle','Что помешало или потребовало сил',d.obstacle)+area('checkin','next_step','Один посильный следующий шаг',d.next_step)+'<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving||UI.checkinPhase?' disabled':'')+'>Сохранить проверку дня</button>'+button('grCheckinToday','Сегодня')+'</div></form><div class="growth-note">Это личные наблюдения, не диагностика и не медицинские нормы. Приложение не обещает здоровье, спокойствие или внешние изменения по одной записи.</div>';
  }
  function reviewData(){var start=X.addDays(T(),-6),cs=G.checkins.filter(function(c){return c.day>=start&&c.day<=T()&&CS.hasObservation(c);}),ss=G.sessions.filter(function(s){return s.day>=start&&s.day<=T();});function avg(k){var rows=cs.filter(function(c){return c[k]!=null;});return{value:rows.length?Math.round(rows.reduce(function(n,c){return n+ +c[k];},0)/rows.length*10)/10:null,count:rows.length};}return{start:start,checkins:cs,sessions:ss,minutes:ss.reduce(function(n,s){return n+s.minutes;},0),sleep:avg('sleep_hours'),energy:avg('energy'),stress:avg('stress')};}
  function nextStep(r){if(!activeGoals().length)return 'Выбери одно важное направление и сформулируй проверяемый результат.';if(!r.checkins.length)return 'Заполни короткую проверку дня: так будет проще выбрать посильную нагрузку.';if((r.energy.value!=null&&r.energy.value<=2)||(r.stress.value!=null&&r.stress.value>=4))return 'По твоим отметкам неделя потребовала сил. Можно уменьшить план и выбрать один небольшой шаг; отдых тоже помогает устойчиво двигаться к целям.';if(!r.sessions.length&&activeGoals().some(function(g){return g.domain==='skills';}))return 'Выбери небольшое упражнение для навыка, затем запиши фактическую практику и результат.';if(activeGoals().some(function(g){return g.due_day&&g.due_day<T();}))return 'Проверь просроченные ориентиры: пересмотри объём, срок или связанные действия без наказания себя.';return 'Посмотри, какое действие действительно продвигало цель. Сохрани его на следующую неделю, не добавляя лишнего.';}
  function reviewView(){var r=reviewData();function stat(label,a,suffix){return '<div class="growth-stat"><b>'+(a.value==null?'Нет данных':E(a.value)+(suffix||''))+'</b><span>'+label+'</span><small>'+a.count+' '+X.plural(a.count,'запись','записи','записей')+'</small></div>';}
    return '<div class="date">Последние 7 дней: '+E(X.fmtDM(r.start))+' — '+E(X.fmtDM(T()))+'</div><div class="growth-stats"><div class="growth-stat"><b>'+r.minutes+'</b><span>минут записанной практики</span><small>'+r.sessions.length+' занятий</small></div>'+stat('средний отмеченный сон',r.sleep,' ч')+stat('энергия по ощущениям',r.energy,' / 5')+stat('напряжение по ощущениям',r.stress,' / 5')+'</div><div class="growth-card"><h2>Следующий посильный шаг</h2><p>'+E(nextStep(r))+'</p><div class="growth-actions">'+button('grAsk','Разобрать неделю с помощником')+button('grReviewTask','Поставить задачу на следующий обзор')+'</div><div class="growth-note">Никакого общего рейтинга «силы» или «идеальности». Цели, практика и восстановление — разные сигналы; незаполненные дни не считаются провалом.</div></div><div class="growth-grid">'+(r.checkins.map(function(c){return '<article class="growth-card"><div class="meta">'+E(X.dayWord(c.day))+'</div>'+(c.win?'<p><b>Получилось:</b> '+E(c.win)+'</p>':'')+(c.obstacle?'<p><b>Потребовало сил:</b> '+E(c.obstacle)+'</p>':'')+(c.next_step?'<p><b>Дальше:</b> '+E(c.next_step)+'</p>':'')+button('grCheckinEdit','Изменить запись',c.day)+'</article>';}).join('')||'<div class="growth-empty">Проверок дня пока нет. Начать можно сегодня, без восстановления всей прошлой истории.</div>')+'</div>';
  }
  function view(){ensure();var h='<section class="growth-view"><div class="top"><div><div class="date">'+E(X.fmtLong(T()))+'</div><h1 class="dh">Цели</h1></div>'+button('grReload','Обновить')+'</div>';
    if(!G.ok)return h+'<div class="empty">'+E(G.error||'Загружаю цели и практику…')+'</div></section>';
    h+='<div class="tabs growth-tabs">'+[['goals','Цели'],['skills','Практика'],['checkin','Состояние'],['review','Обзор недели']].map(function(p){return '<button type="button" data-a="grTab" data-v="'+p[0]+'" class="'+(UI.tab===p[0]?'on':'')+'" aria-pressed="'+(UI.tab===p[0])+'"'+(G.saving?' disabled':'')+'>'+p[1]+'</button>';}).join('')+'</div>';
    return h+(UI.tab==='skills'?practiceView():UI.tab==='checkin'?checkinView():UI.tab==='review'?reviewView():goalsView())+'</section>';
  }
  function currentUser(){if(!X.ME||G.user!==X.ME)throw new Error('Сначала войди в свой аккаунт');return X.ME;}
  async function onceInsert(table,row,draft,user,epoch,checkFirst){
    function active(){return sameGrowthUser(user,epoch);}
    if(!active())return null;
    if(!draft.id)draft.id=crypto.randomUUID();
    var find=function(){return q(sb.from(table).select('*').eq('id',draft.id).eq('owner',user).maybeSingle());};
    function confirmed(rec){
      if(rec&&(rec.owner!==user||rec.id!==draft.id))throw Error('Не удалось подтвердить запись.');
      return rec;
    }
    if(checkFirst){
      var old=await find();if(!active())return null;
      if(old)return confirmed(old);
    }
    try{
      var saved=await q(sb.from(table).insert(Object.assign({},row,{id:draft.id,owner:user})).select().single());
      if(!active())return null;
      if(!saved)throw Error('Не удалось подтвердить запись.');
      return confirmed(saved);
    }catch(e){
      if(!active())return null;
      var checked=await find();if(!active())return null;
      if(checked)return confirmed(checked);
      if(/^(22[0-9A-Z]{3}|23502|23503|23514|42501)$/.test(e?.code||'')){
        var rejected=Error('Сервер отклонил цель. Проверь данные и связи.');
        confirmedGoalRejections.add(rejected);throw rejected;
      }
      throw e;
    }
  }
  function validateGoal(d){var target=num(d.target_value),value=num(d.current_value);if(!d.title.trim())throw new Error('Сформулируй наблюдаемый результат');if(!DOMAINS[d.domain]||['manual','practice_minutes'].indexOf(d.metric)<0)throw new Error('Выбери направление и способ подсчёта');if(!(target>0&&target<=1000000))throw new Error('Цель должна быть больше нуля');if(d.metric==='manual'&&!(value>=0&&value<=10000000))throw new Error('Проверь текущий результат');if(d.due_day&&(!realDay(d.due_day)||d.due_day<d.started_on))throw new Error('Срок не может быть раньше начала цели');if(d.link_task_ids.length>20||d.link_habit_ids.length>20)throw new Error('Свяжи не больше 20 задач и привычек');return{title:d.title.trim().slice(0,160),domain:d.domain,metric:d.metric,target_value:target,current_value:d.metric==='practice_minutes'?0:value,unit:d.metric==='practice_minutes'?'мин':d.unit.trim().slice(0,40)||'раз',started_on:d.started_on,due_day:d.due_day||null,note:d.note.slice(0,2000),link_task_ids:d.link_task_ids.slice(),link_habit_ids:d.link_habit_ids.slice()};}
  function decodeGoalPending(raw,user){
    if(raw===null)return null;
    try{
      var p=JSON.parse(raw),r=p&&p.row,uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
      if(p.owner===user&&uuid.test(p.id)&&r&&realDay(r.started_on)&&typeof r.title==='string'&&
         typeof r.note==='string'&&typeof r.unit==='string'&&Array.isArray(r.link_task_ids)&&Array.isArray(r.link_habit_ids)&&
         r.link_task_ids.concat(r.link_habit_ids).every(function(id){return typeof id==='string'&&uuid.test(id);}))
        return {id:p.id,owner:user,row:Object.assign({status:'active'},validateGoal(r))};
    }catch(e){}
    throw Error('Браузер не смог прочитать квитанцию цели. Новая запись не отправлена.');
  }
  async function readGoalPending(user,epoch){
    var p=decodeGoalPending(await submissionStorage(user,'read',null,true),user);
    if(sameGrowthUser(user,epoch))G.goalPending=p;
    return p;
  }
  async function saveGoal(d,user,epoch){
    var row=validateGoal(d),base=d.base_goal;
    if(!base)throw Error('Для новой цели нужна квитанция отправки.');
    // Send only edits: a stale form must not undo newer measurements or links.
    var original=validateGoal(base),changes={};
    Object.keys(row).forEach(function(key){
      if(JSON.stringify(row[key])!==JSON.stringify(original[key]))changes[key]=row[key];
    });
    var keys=Object.keys(changes);
    if(!keys.length)return;
    // Avoid placing long free text in the URL. Guard structured edits atomically.
    var guards=new Set(keys.filter(function(key){return key!=='title'&&key!=='note';}));
    if(guards.has('current_value')||guards.has('unit')||guards.has('target_value'))guards.add('metric');
    if(Object.hasOwn(changes,'metric')){
      // Changing the unit of measurement must use the result the user saw.
      ['current_value','unit','target_value'].forEach(function(key){guards.add(key);});
    }
    var query=sb.from('growth_goals').update(changes).eq('id',d.id).eq('owner',user);
    guards.forEach(function(key){
      var value=base[key];
      query=value==null?query.is(key,null):query.eq(key,Array.isArray(value)?'{'+value.join(',')+'}':value);
    });
    var saved=await q(query.select().maybeSingle());
    if(!saved){
      await refreshAfterWrite(user,epoch);
      throw new Error('Цель или её связи уже изменились. Открой цель снова, чтобы не потерять новые данные.');
    }
    return saved;
  }
  function sameGrowthUser(user,epoch){return !!user&&X.ME===user&&G.user===user&&(epoch===undefined||G.epoch===epoch);}
  function practiceHasInput(d){return d.id||d.skill_name||d.focus||d.result||d.day!==T()||String(d.minutes)!=='20'||(d.goal_id&&d.goal_id!==d.goal_prefill);}
  function practiceRow(d){
    var min=num(d.minutes);
    if(!d.skill_name.trim()||!Number.isInteger(min)||min<1||min>240||!realDay(d.day)||d.day>T())throw new Error('Нужны навык, прошедшая дата или сегодня и от 1 до 240 фактических минут');
    if(d.goal_id&&!G.goals.some(function(g){return g.id===d.goal_id;}))throw new Error('Связанная цель недоступна');
    return {skill_name:d.skill_name.trim().slice(0,120),goal_id:d.goal_id||null,day:d.day,minutes:min,focus:d.focus.slice(0,1000),result:d.result.slice(0,1000)};
  }
  async function clearPracticePending(user,id,epoch){
    if(!sameGrowthUser(user,epoch))return;
    await submissionStorage(user,'remove',id);
    if(sameGrowthUser(user,epoch))await readPracticePending(user,epoch);
  }
  async function sendPractice(user,p,retry,epoch){
    var find=function(){return q(sb.from('skill_sessions').select('id').eq('id',p.id).eq('owner',user).maybeSingle());};
    if(retry){
      var found=await find();
      if(!sameGrowthUser(user,epoch))return false;
      if(found)return true;
    }
    if(!sameGrowthUser(user,epoch))return false;
    try{
      var saved=await q(sb.from('skill_sessions').insert(Object.assign({id:p.id,owner:user},p.row)).select('id').single());
      if(!saved||saved.id!==p.id)throw new Error('Не удалось подтвердить запись практики.');
      return sameGrowthUser(user,epoch);
    }catch(e){
      if(!sameGrowthUser(user,epoch))return false;
      var checked=await find();
      if(!sameGrowthUser(user,epoch))return false;
      if(checked)return true;
      throw e;
    }
  }
  async function savePractice(retryId){
    if(G.saving)return;
    var user=X.ME,d=UI.practice||emptyPractice(),epoch=G.epoch,token={};
    function active(){return sameGrowthUser(user,epoch);}
    G.saving=token;X.render();
    try{
      var work=async function(){
        if(!active())return;
        var pending=await readPracticePending(user,epoch);
        if(!active())return;
        if(retryId&&(!pending||retryId!==pending.id))throw new Error('Состояние записи уже изменилось. Проверь журнал.');
        if(!retryId&&pending)throw new Error('Сначала проверь предыдущую отправку. Новый ввод не отправлен.');
        if(!pending){
          var row=practiceRow(d);
          if(d.id){
            await q(sb.from('skill_sessions').update(row).eq('id',d.id).eq('owner',user).select('id').single());
            if(!active())return;
            UI.practice=emptyPractice();X.toast('Практика записана');await refreshAfterWrite();return;
          }
          pending={id:crypto.randomUUID(),row:row};
          try{await submissionStorage(user,'add',pending);}
          catch(e){throw new Error('Браузер не смог сохранить черновик. Практика не отправлена.');}
          if(!active())return;
          G.practicePending=pending;
          UI.practice=emptyPractice();X.render();
        }
        try{if(!await sendPractice(user,pending,!!retryId,epoch))return;}
        catch(e){
          if(!active())return;
          var code=e.code||'',missingGoal=false;
          if((code==='23503'||code==='42501')&&pending.row.goal_id){
            // A linked goal may have been removed after the first attempt.
            try{missingGoal=!await q(sb.from('growth_goals').select('id').eq('id',pending.row.goal_id).eq('owner',user).maybeSingle());}catch(ignore){}
          }
          if(!active())return;
          if(missingGoal||!retryId&&/^(22[0-9A-Z]{3}|23502|23503|23514|42501)$/.test(code)){
            // The server explicitly rejected the write, and the UUID probe found no row.
            await clearPracticePending(user,pending.id,epoch);
            if(!active())return;
            UI.practice=!retryId||practiceHasInput(d)?d:Object.assign(emptyPractice(),pending.row);
            if(missingGoal){
              if(UI.practice.goal_id===pending.row.goal_id)UI.practice.goal_id=UI.practice.goal_prefill='';
              await refreshAfterWrite();
              throw new Error('Связанная цель больше недоступна. Практика не отправлена. Выбери другую цель или оставь запись без привязки.');
            }
          }
          throw e;
        }
        if(!active())return;
        await clearPracticePending(user,pending.id,epoch);
        if(!active())return;
        X.toast(retryId?'Сохранение практики подтверждено':'Практика записана');
        await refreshAfterWrite();
      };
      if(navigator.locks&&navigator.locks.request)await navigator.locks.request(practiceKey(user),work);
      else await work();
    }catch(e){if(active())X.err(e);}
    finally{if(G.saving===token){G.saving=false;X.render();}}
  }
  async function saveCheckin(keepMine){
    var d=UI.checkin,c=UI.checkinConflict;
    if(G.saving||UI.checkinPhase||!d||keepMine&&!c)return;
    var keys=Object.keys(UI.checkinDirty),desired={},base=Object.assign({},UI.checkinDirty);
    if(!keys.length){UI.checkinConflict=null;hydrateCheckin();X.render();X.toast('Нет изменений для сохранения.');return;}
    keys.forEach(function(k){desired[k]=CS.value(k,d[k]);});
    if(!realDay(d.day)||d.day<'2000-01-01'||d.day>T()||keys.some(function(k){return !CS.valid(k,desired[k]);})){
      X.toast('Проверь дату и значения проверки дня.');return;
    }
    if(keepMine)c.fields.forEach(function(k){if(Object.hasOwn(base,k))base[k]=CS.value(k,c.row?.[k]);});
    var user=currentUser(),epoch=G.epoch,token={},conflicted=false;
    function active(){return sameGrowthUser(user)&&G.epoch===epoch&&UI.checkin===d;}
    G.saving=token;X.render();
    try{
      var result=await CS.save(sb,user,d.day,desired,base,active);
      if(!active())return;
      if(result.status==='saved'||result.status==='confirmed'){
        rememberSavedCheckin(result.row,d.day);checkinFor(d.day,true);
        X.toast(result.status==='confirmed'?'Сохранение подтверждено':'Проверка дня сохранена');
      }else if(result.status==='conflict'){
        rememberSavedCheckin(result.row,d.day);UI.checkinConflict=result;hydrateCheckin();conflicted=true;
      }else X.toast('Не удалось подтвердить сохранение. Правки остались в форме.');
    }catch(e){if(active())X.toast('Не удалось подтвердить сохранение. Правки остались в форме.');}
    finally{
      if(G.saving===token){G.saving=false;X.render();
        if(conflicted&&X.UI.view==='growth'&&UI.tab==='checkin')document.getElementById('checkin-conflict-title')?.focus();}
    }
  }
  function useSavedCheckin(){
    var c=UI.checkinConflict;if(!c||G.saving)return;
    c.fields.forEach(function(k){delete UI.checkinDirty[k];});
    UI.checkinConflict=null;hydrateCheckin();X.render();
    if(Object.keys(UI.checkinDirty).length)X.toast('Остальные правки можно сохранить.');
  }
  async function save(kind,retryId){
    if(kind==='practice')return savePractice(retryId);
    if(kind==='checkin')return saveCheckin(false);
    if(kind!=='goal'||G.saving||!sameGrowthUser(X.ME))return;
    var user=currentUser(),epoch=G.epoch,d=UI.goal,token={};
    function active(){return sameGrowthUser(user,epoch);}
    G.saving=token;X.render();
    try{
      var p=await readGoalPending(user,epoch);
      if(!active())return;
      if(retryId&&p?.id!==retryId)throw Error('Квитанция изменилась. Проверь текущий список целей.');
      if(p&&!retryId)throw Error('Сначала проверь предыдущую отправку цели.');
      if(d.base_goal&&!retryId){
        await saveGoal(d,user,epoch);
      }else{
        if(!p){
          p={id:crypto.randomUUID(),owner:user,row:Object.assign({status:'active'},validateGoal(d))};
          try{await submissionStorage(user,'add',p,true);}
          catch(e){throw Error('Браузер не сохранил черновик. Цель не отправлена.');}
          if(!active())return;
          G.goalPending=p;X.render();
        }
        try{if(!await onceInsert('growth_goals',p.row,p,user,epoch,!!retryId))return;}
        catch(e){
          if(!active())return;
          if(confirmedGoalRejections.has(e)){
            // Only a definitive INSERT rejection followed by a successful empty read
            // can turn the pending send back into an editable, unsent draft.
            await submissionStorage(user,'remove',p.id,true);
            if(!active())return;
            var remaining=await readGoalPending(user,epoch);
            if(!active())return;
            if(retryId&&!remaining&&UI.goal===d)UI.goal=Object.assign(emptyGoal(),p.row,{due_day:p.row.due_day||''});
            throw e;
          }
          throw Error('Сохранение цели не подтверждено. Можно проверить и повторить с теми же данными.');
        }
        if(!active())return;
        await submissionStorage(user,'remove',p.id,true);
        if(!active())return;
        await readGoalPending(user,epoch);
      }
      if(!active())return;
      if(UI.goal===d)UI.goal=emptyGoal();
      X.toast('Цель сохранена');
      await refreshAfterWrite(user,epoch);
    }catch(e){if(active())X.err(e);}
    finally{if(G.saving===token){G.saving=false;X.render();}}
  }
  function summaryText(){if(!G.ok||G.user!==X.ME)return 'Цели: данные ещё не загружены.';var r=reviewData();return 'Цели (наблюдаемый результат, не оценка человека):\n'+G.goals.filter(function(g){return g.status!=='archived';}).slice(0,12).map(function(g){return g.id+' | '+g.title+' | '+DOMAINS[g.domain]+' | '+g.current_value+'/'+g.target_value+' '+g.unit+' | '+STATUS[g.status]+(g.due_day?' | до '+g.due_day:'');}).join('\n')+'\nЗа последние 7 дней записано '+r.minutes+' минут практики, '+r.checkins.length+' проверок состояния. '+(r.energy.value!=null?'Средняя энергия по отметкам: '+r.energy.value+'/5. ':'')+(r.stress.value!=null?'Среднее напряжение: '+r.stress.value+'/5. ':'')+'Последние наблюдения: '+r.checkins.slice(0,3).map(function(c){return c.day+': '+c.win+'; помешало: '+c.obstacle+'; следующий шаг: '+c.next_step;}).join('\n');}
  function homeCard(){ensure();return '<section class="growth-card"><div class="growth-actions"><div><b>Цели без перегруза</b><div class="muted">'+(G.ok?activeGoals().length+' '+X.plural(activeGoals().length,'активная цель','активные цели','активных целей')+' · цели, практика и восстановление':'Цели, практика и восстановление в одном месте')+'</div></div>'+button('grOpen','Открыть цели')+'</div></section>';}
  async function exportData(){var user=currentUser(),out={schemaVersion:1,exported_at:new Date().toISOString(),goals:[],skill_sessions:[],daily_checkins:[],coverage:{}};for(var table of ['growth_goals','skill_sessions','daily_checkins']){var all=[],more=false;for(var page=0;page<20;page++){var rows=await q(sb.from(table).select('*').eq('owner',user).order('id').range(page*500,page*500+499));if(X.ME!==user)throw new Error('Аккаунт изменился во время экспорта');all=all.concat(ownRows(rows,user));if(rows.length<500){more=false;break;}more=true;}out[table==='growth_goals'?'goals':table]=all;out.coverage[table]={rows:all.length,truncated:more};}return out;}
  async function addGoalProposal(d,opts){
    var user=X.ME,epoch=G.epoch;if(!user)throw Error('Сначала войди в свой аккаунт');
    if(G.user!==user){await load();epoch++;}
    if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');
    var draft=Object.assign(emptyGoal(),{title:String(d.title||''),domain:d.domain,metric:d.metric||'manual',target_value:d.target_value,current_value:0,unit:d.unit||'раз',due_day:d.target_date||d.due_day||'',note:String(d.outcome||d.note||''),link_task_ids:Array.isArray(d.link_task_ids)?Array.from(new Set(d.link_task_ids)):[],link_habit_ids:Array.isArray(d.link_habit_ids)?Array.from(new Set(d.link_habit_ids)):[]});
    if(opts&&realDay(opts.startedOn)&&opts.startedOn<=T())draft.started_on=opts.startedOn;
    var row=validateGoal(draft),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if(row.link_task_ids.concat(row.link_habit_ids).some(function(id){return typeof id!=='string'||!uuid.test(id);}))throw new Error('Некорректная ссылка на действие');
    for(var link of [['tasks',row.link_task_ids],['habits',row.link_habit_ids]]){if(!link[1].length)continue;var linked=await q(sb.from(link[0]).select('id,owner').eq('owner',user).in('id',link[1]));if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');if(ownRows(linked,user).length!==link[1].length)throw new Error('Связанное действие недоступно. Попроси обновить предложение.');}
    var existing=await q(sb.from('growth_goals').select('*').eq('owner',user).limit(1000));
    if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');
    var norm=function(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();};
    var duplicate=existing.find(function(g){return g.owner===user&&g.status!=='archived'&&g.domain===row.domain&&norm(g.title)===norm(row.title);});
    if(duplicate){await refreshAfterWrite(user,epoch);if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');return{row:duplicate,existing:true};}
    if(X.ME!==user)throw new Error('Аккаунт изменился');
    if(!d._growth_id){d._growth_id=crypto.randomUUID();X.asSave();}draft.id=d._growth_id;
    var saved=await onceInsert('growth_goals',Object.assign({status:'active'},row),draft,user,epoch,true);if(!saved)throw Error('Аккаунт изменился');await refreshAfterWrite(user,epoch);if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');return{row:saved,existing:false};
  }
  function ask(){if(window.CYCLE)CYCLE.begin(UI.tab==='review'?'review':'growth');}
  Object.assign(A,{
    grOpen:function(){A.go('growth');},grTab:function(v){if(['goals','skills','checkin','review'].indexOf(v)>=0){UI.tab=v;if(v==='checkin'&&!UI.checkin)checkinFor(T());X.render();}},
    grReload:function(){G.error='';load().then(X.render);},grArchive:function(){UI.showArchived=!UI.showArchived;X.render();},grAsk:ask,
    grGoalEdit:function(id){
      var goal=G.goals.find(function(g){return g.id===id;});if(!goal||G.saving)return;
      if(G.goalPending){X.toast('Сначала проверь предыдущую отправку цели.');return;}
      var tasks=goal.link_task_ids||[],habits=goal.link_habit_ids||[],active=document.activeElement;
      if(active&&active.closest('[data-gr-form="goal"]'))active.blur();
      var base=Object.assign(emptyGoal(),goal,{link_task_ids:tasks.slice(),link_habit_ids:habits.slice()});
      UI.goal=Object.assign({},base,{link_task_ids:tasks.slice(),link_habit_ids:habits.slice(),base_goal:base,due_day:base.due_day||''});
      UI.tab='goals';X.render();
      setTimeout(function(){var e=document.getElementById('gr-goal-title');if(e){e.scrollIntoView({block:'center'});e.focus();}},0);
    },
    grGoalClear:function(){if(G.saving||G.goalPending)return;UI.goal=emptyGoal();X.render();},
    grGoalState:async function(v){
      if(G.saving||!sameGrowthUser(X.ME))return;
      var user=currentUser(),epoch=G.epoch,token={},p=String(v).split(':');
      var goal=G.goals.find(function(g){return g.id===p[0]&&g.owner===user;});if(!goal||!Object.hasOwn(STATUS,p[1])||goal.status===p[1])return;
      G.saving=token;X.render();
      try{
        var saved=await q(sb.from('growth_goals').update({status:p[1]}).eq('id',goal.id).eq('owner',user).eq('status',goal.status).select().maybeSingle());
        if(!sameGrowthUser(user,epoch))return;
        if(!saved||saved.owner!==user||saved.id!==goal.id){
          await refreshAfterWrite(user,epoch);
          if(sameGrowthUser(user,epoch))X.toast('Статус уже изменился. Проверь карточку цели.');
          return;
        }
        G.goals=G.goals.map(function(g){return g.id===goal.id?saved:g;});
        X.toast(STATUS[p[1]]);
      }catch(e){if(sameGrowthUser(user,epoch))X.err(e);}
      finally{if(G.saving===token){G.saving=false;X.render();}}
    },
    grCheckinToday:function(){if(G.saving)return;checkinFor(T());X.render();},
    grCheckinEdit:function(day){if(G.saving||!realDay(day))return;UI.tab='checkin';checkinFor(day);X.render();},
    grCheckinLookup:function(){if(!G.saving&&UI.checkin&&UI.checkinPhase==='error')return loadHistoricalCheckin(UI.checkin);},
    grCheckinUseSaved:useSavedCheckin,grCheckinKeepMine:function(){return saveCheckin(true);},
    grPracticeEdit:function(id){if(G.saving||visiblePracticePending())return;var s=G.sessions.find(function(s){return s.id===id;});if(!s)return;UI.practice=Object.assign(emptyPractice(),s,{goal_id:s.goal_id||''});UI.tab='skills';X.render();},
    grPracticeForGoal:function(id){
      if(G.saving||G.user!==X.ME||!G.goals.some(function(g){return g.id===id&&g.owner===X.ME&&g.status==='active';}))return;
      if(visiblePracticePending()){UI.tab='skills';A.go('growth');return;}
      var p=UI.practice||(UI.practice=emptyPractice());
      var keep=practiceHasInput(p);
      if(!keep)p.goal_id=p.goal_prefill=id;
      UI.tab='skills';A.go('growth');
      if(keep&&p.goal_id!==id)X.toast('Открытая запись не изменена. Сохрани её перед новой записью по цели.');
      var el=document.getElementById('gr-practice-skill_name');if(el)el.focus();
    },
    grPracticeClear:function(){if(G.saving)return;UI.practice=emptyPractice();X.render();},
    grPracticeDelete:async function(id){if(G.saving||visiblePracticePending())return;var s=G.sessions.find(function(s){return s.id===id;});if(!s||!confirm('Удалить запись «'+s.skill_name+'», '+s.minutes+' мин? Связанный счётчик минут будет пересчитан.'))return;G.saving=true;X.render();try{await q(sb.from('skill_sessions').delete().eq('id',id).eq('owner',currentUser()));if(UI.practice&&UI.practice.id===id)UI.practice=emptyPractice();await refreshAfterWrite();X.toast('Запись практики удалена');}catch(e){X.err(e);}finally{G.saving=false;X.render();}},
    grOpenTask:function(id){if(!X.D.tasks.some(function(t){return t.id===id&&t.owner===X.ME;}))return;A.go('tasks');A.open(null,id);},grOpenHabit:function(id){if(!X.D.habits.some(function(h){return h.id===id&&h.owner===X.ME;}))return;A.go('habits');A.habOpen(null,id);},
    grReviewTask:async function(){
      if(G.saving)return;
      var title='Обзор целей и восстановления',day=X.addDays(T(),7);
      if(X.D.tasks.some(function(t){return t.owner===X.ME&&!t.done&&t.title===title&&t.due_date===day;})){X.toast('Такой обзор уже запланирован');return;}
      G.saving=true;X.render();
      try{
        var saved=await X.createTask({title:title,due_date:day,due_time:null,details:'Открыть «Цели → Обзор недели». Проверить факты, нагрузку и выбрать один посильный следующий шаг.',recur:'none'},{key:'weekly-review:'+day});
        if(saved)X.toast(saved.archived_at?'Обзор на эту дату в архиве. Его можно вернуть.':saved.done?'Обзор на эту дату уже выполнен.':'Обзор запланирован на '+X.fmtDM(saved.due_date));
      }finally{G.saving=false;X.render();}
    }
  });
  document.addEventListener('input',function(e){var key=e.target.getAttribute&&e.target.getAttribute('data-gr-field');if(!key)return;var p=key.split(':');
    if(p[0]==='checkin'){setCheckinField(p[1],e.target.value);return;}
    var d=UI[p[0]];if(d)d[p[1]]=e.target.value;
  });
  document.addEventListener('change',function(e){var key=e.target.getAttribute&&e.target.getAttribute('data-gr-field');if(key){
    var p=key.split(':');if(key==='checkin:day'){if(!G.saving&&realDay(e.target.value)){checkinFor(e.target.value);X.render();}}
    else if(p[0]==='checkin')setCheckinField(p[1],e.target.value);
    else {var d=UI[p[0]];if(d)d[p[1]]=e.target.value;if(key==='goal:metric')X.render();}}
    var link=e.target.getAttribute&&e.target.getAttribute('data-gr-link');if(link&&UI.goal){var ids=UI.goal[link]||[];UI.goal[link]=e.target.checked?Array.from(new Set(ids.concat([e.target.value]))):ids.filter(function(id){return id!==e.target.value;});}
  });
  document.addEventListener('submit',function(e){var kind=e.target.getAttribute&&e.target.getAttribute('data-gr-form');if(!kind)return;e.preventDefault();save(kind,e.target.getAttribute('data-practice-pending')||e.target.getAttribute('data-goal-pending'));});
  window.addEventListener('storage',function(e){if(X.ME&&X.UI.view==='growth'&&UI.tab==='skills'&&e.key===practiceKey(X.ME))X.render();});
  window.addEventListener('focus',function(){
    if(!X.ME||X.UI.view!=='growth'||G.saving)return;
    var user=X.ME,epoch=G.epoch;
    if(UI.tab==='skills')readPracticePending(user,epoch).then(X.render).catch(function(){});
    if(UI.tab==='goals'){
      var old=G.goalPending?.id;
      readGoalPending(user,epoch).then(function(p){if(sameGrowthUser(user,epoch)&&old!==p?.id)X.render();}).catch(function(){});
    }
  });
  window.GROWTH={load:load,view:view,refresh:refreshAfterWrite,clearSession:function(){resetUser(null);},tab:function(){return UI.tab;},restoreNav:function(s){if(['goals','skills','checkin','review'].includes(s))UI.tab=s;},summaryText:summaryText,homeCard:homeCard,exportData:exportData,addGoalProposal:addGoalProposal,
    data:function(){return G.user===X.ME?{goals:G.goals.slice(),sessions:G.sessions.slice(),checkins:G.checkins.slice(),ok:G.ok,error:G.error}:{goals:[],sessions:[],checkins:[],ok:false,error:''};},
    helpers:{realDay:realDay,validateGoal:validateGoal,reviewData:reviewData,nextStep:nextStep}};
  if(X.ME&&X.D.profiles.length)load().then(X.render);
})();
