/* Цели: результат → связанные действия → практика → восстановление → обзор.
   Все записи принадлежат пользователю. Минуты практики не равны уровню навыка. */
(function () {
  'use strict';
  var X=window.__app;if(!X||!X.sb)return;
  var q=X.q,sb=X.sb,E=X.esc,T=X.T,A=X.A;
  var CS=window.CHECKINSYNC;
  var DOMAINS={effectiveness:'Эффективность',skills:'Навыки',body:'Сила и движение',calm:'Спокойствие',health:'Здоровье',care:'Уход и комфорт'};
  var suggestedAreas=new Map([
    ['Работа','effectiveness'],['Творчество БУДУЛАЯ','skills'],['Движение','body'],
    ['Питание','health'],['Сон','calm'],['Восстановление','calm'],['Уход','care'],
    ['Обучение','skills'],['Личные дела','effectiveness'],['Отношения','calm']
  ]);
  var areaFilter='',pins=[],areasOpen=false,balanceOpen=false,periodHabitsOpen=false;
  function areaOf(g){return g.life_area||DOMAINS[g.domain]||g.domain;}
  function cleanArea(v){return text(v).trim().replace(/\s+/g,' ');}
  function pinKey(){return 'zd-goal-areas-v1:'+G.user;}
  function readPins(){
    try{
      var rows=JSON.parse(localStorage.getItem(pinKey())||'[]');
      return Array.isArray(rows)?Array.from(new Set(rows.filter(function(k){return typeof k==='string'&&k.length<=48&&!!cleanArea(k);}))).slice(0,24):[];
    }catch(e){return [];}
  }
  function areaList(stable){
    return Array.from(new Set((stable?[]:pins).concat(Array.from(suggestedAreas.keys()),G.goals.map(areaOf),Object.values(DOMAINS),pins)));
  }
  function areaField(d){
    var current=areaOf(d),names=areaList();
    if(current&&!names.includes(current)&&!d.customArea)names.push(current);
    return '<label><span class="gl">Направление</span><select class="fld" id="gr-goal-area"'+fieldDisabled('goal','life_area')+'>'+
      names.map(function(name){return '<option value="'+E(name)+'"'+(!d.customArea&&name===current?' selected':'')+'>'+E(name)+'</option>';}).join('')+
      '<option value=""'+(d.customArea?' selected':'')+'>Своё направление…</option></select></label>'+
      (d.customArea?'<label><span class="gl">Своё направление</span><input id="gr-goal-life_area" class="fld" data-gr-field="goal:life_area" value="'+E(d.life_area||'')+'" required maxlength="48"'+fieldDisabled('goal','life_area')+'></label>':'');
  }
  function areaControls(){
    var used=Array.from(new Set(G.goals.filter(function(g){return g.status!=='archived'||UI.showArchived;}).map(areaOf)));
    var visible=pins.length?pins:used;
    if(areaFilter&&!visible.includes(areaFilter))areaFilter='';
    return '<details class="day-fold area-pins"'+(areasOpen?' open':'')+'><summary>Мои направления'+(pins.length?' · '+pins.length:'')+'</summary>'+
      '<p class="growth-note">Закрепи нужные на этом устройстве. Остальные цели останутся в разделе «Все». Своё направление можно вписать в форме цели.</p>'+
      '<div class="area-options">'+areaList(true).map(function(name){
        return '<label><input type="checkbox" data-pin-area="'+E(name)+'"'+(pins.includes(name)?' checked':'')+'>'+E(name)+'</label>';
      }).join('')+'</div></details>'+
      (visible.length?'<div class="chipsrow area-chips" aria-label="Отбор целей">'+[''].concat(visible).map(function(name){
        return '<button class="fchip" data-a="grArea" data-v="'+E(name)+'" aria-pressed="'+(areaFilter===name)+'">'+E(name||'Все')+'</button>';
      }).join('')+'</div>':'');
  }
  function changeArea(d,name){
    var legacy=Object.keys(DOMAINS).find(function(k){return DOMAINS[k]===name;});
    d.domain=legacy||suggestedAreas.get(name)||G.goals.find(function(g){return g.life_area===name;})?.domain||'effectiveness';
    d.life_area=legacy?null:name;d.customArea=!name;
  }
  function balance(r){
    var previous=document.querySelector('.area-balance');
    if(previous&&previous.dataset.epoch===String(G.epoch))balanceOpen=previous.open;
    var groups=new Map(),most=null,quiet=null;
    pins.forEach(function(k){groups.set(k,[]);});
    activeGoals().forEach(function(g){
      var k=areaOf(g);if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(g);
    });
    if(!groups.size)return '';
    var lines=[];
    groups.forEach(function(goals,name){
      var days=new Set(),tasks=new Set(),habits=new Set(),minutes=0;
      goals.forEach(function(g){
        taskIds(g,true).forEach(function(id){tasks.add(id);});
        (g.link_habit_ids||[]).forEach(function(id){habits.add(id);});
        r.sessions.forEach(function(s){if(s.goal_id===g.id){days.add(s.day);minutes+=Number(s.minutes);}});
      });
      X.D.log.forEach(function(l){if(l.user_id===X.ME&&tasks.has(l.task_id)&&l.day>=r.start&&l.day<=T())days.add(l.day);});
      X.D.habits.forEach(function(h){
        if(h.owner!==X.ME||!habits.has(h.id))return;
        Object.keys(X.D.marks[h.id]||{}).forEach(function(d){if(d>=r.start&&d<=T()&&X.cnt(h,d)>0)days.add(d);});
      });
      if(goals.length&&!days.size&&!quiet)quiet={name:name,goal:goals[0]};
      if(days.size>=2&&(!most||days.size>most.count))most={name:name,count:days.size};
      var label=!goals.length?'Нет активной цели':!days.size?'Нет записей за период':days.size+' '+X.plural(days.size,'день','дня','дней')+' с действиями';
      lines.push('<li><b>'+E(name)+'</b> · '+label+(minutes?' · практика '+minutes+' мин':'')+'</li>');
    });
    var partial=!X.historyKnown('marks',r.start)||!X.historyKnown('log',r.start);
    var hint='';
    if(!partial&&most&&quiet){
      hint='<div class="balance-hint"><p>«'+E(most.name)+'» — '+most.count+' '+X.plural(most.count,'день','дня','дней')+' с действиями. «'+E(quiet.name)+'» — нет записей. Если это направление сейчас важно, проверь следующий шаг.</p>'+
        button('grProjectGoal','К цели «'+E(quiet.goal.title)+'»',quiet.goal.id)+'</div>';
    }
    return '<details class="day-fold area-balance" data-epoch="'+G.epoch+'"'+(balanceOpen?' open':'')+'><summary>Баланс направлений · '+groups.size+'</summary>'+hint+'<ul>'+lines.join('')+
      '</ul><p class="growth-note">По текущим связям активных целей: занятия, выполненные дела и отметки привычек. Один день на направление считается один раз. Отсутствие записи не означает пропуск.</p>'+
      (partial?'<p>История может быть неполной.</p>':'')+'</details>';
  }
  var STATUS={active:'В работе',paused:'На паузе',achieved:'Достигнута',archived:'В архиве'};
  var confirmedGoalRejections=new WeakSet();
  var G={goals:[],sessions:[],checkins:[],user:null,epoch:0,ok:false,error:'',loading:null,saving:false,practicePending:null,goalPending:null};
  var UI={tab:'goals',showArchived:false,goal:null,practice:null,checkin:null,checkinDirty:{},checkinDrafts:{},checkinConflict:null,checkinPhase:''};
  function emptyGoal(){return{id:null,title:'',aspiration:'',domain:'skills',metric:'manual',target_value:'1',current_value:'0',unit:'раз',started_on:T(),due_day:'',note:'',link_list_ids:[],link_task_ids:[],link_habit_ids:[]};}
  function emptyPractice(){return{id:null,skill_name:'',goal_id:'',day:T(),minutes:'',focus:'',result:''};}
  // One new entry per form, kept only in the current user's session.
  var held={};
  function changedFields(d,base,fields){
    return fields.some(function(k){return String(d[k]??'')!==String(base[k]??'');});
  }
  function goalHasInput(d){
    var blank=emptyGoal();
    return d&&(d.id||d.areaEdited||d.customArea||changedFields(d,blank,Object.keys(blank).filter(function(k){return k!=='domain';})));
  }
  function focusEntry(kind){
    var e=document.getElementById(kind==='goal'?'gr-goal-title':'gr-practice-skill_name');
    if(e){e.scrollIntoView?.({block:'center'});e.focus({preventScroll:true});}
  }
  function startEdit(kind,row){
    var d=UI[kind],goal=kind==='goal',base=d?.base_goal||d?.base_practice;
    if(base){
      var fields=goal?Object.keys(emptyGoal()).concat('life_area'):Object.keys(emptyPractice());
      var same=d.id===row.id;
      if(same&&!d.editConflict&&!changedFields(row,base,fields)){focusEntry(kind);return false;}
      if(changedFields(d,base,fields)&&!confirm(same?'Запись изменилась. Отменить свои правки и открыть свежую версию?':'Отменить несохранённые правки и открыть другую запись?'))return false;
    }else if(d&&(goal?goalHasInput(d):practiceHasInput(d)||d.goal_id))held[kind]=d;
    if(document.activeElement?.closest('[data-gr-form]'))document.activeElement.blur();
    return true;
  }
  function finishEdit(kind){
    // Do not restore a focused field from the editor into the returned draft.
    if(document.activeElement?.closest('[data-gr-form]')?.dataset.grForm===kind)document.activeElement.blur();
    if(held[kind]){UI[kind]=held[kind];delete held[kind];return;}
    if(kind==='practice'){UI.practice=emptyPractice();return;}
    UI.goal=emptyGoal();if(areaFilter)changeArea(UI.goal,areaFilter);
  }
  function draftNotice(kind){
    return held[kind]?'<div class="growth-note growth-wide">После сохранения или отмены вернём черновик. До перезагрузки он остаётся здесь.</div>':'';
  }
  function emptyCheckin(day){return{day:day||T(),sleep_hours:'',energy:'',stress:'',win:'',obstacle:'',next_step:''};}
  function resetUser(user){obstacleHistory=null;reflection=null;effectLinks=new Map();completedSteps.clear();quietStep=null;pauseWatch(running);lastWatch=null;watches=new WeakMap();resetPeriodGoals();entries.clear();entryReceipt=null;measureDrafts.clear();goalChoices.clear();actionPickers.clear();goalWeeks.clear();pastLinks.clear();resetDays();daysOpen=false;compareOpen=false;compareHabit='';comparePractice='';revealGoal();practiceSearch='';practiceLimit=10;practiceMenus.clear();held={};decisionLink=null;period='week';journal=null;historyPanel=null;G.epoch++;G.goals=[];G.sessions=[];G.checkins=[];G.ok=false;G.error='';G.loading=null;G.saving=false;G.practicePending=null;G.goalPending=null;G.user=user;if(user){restoreCompletedSteps(user);loadGoalChoices();}areaFilter='';areasOpen=false;balanceOpen=false;periodHabitsOpen=false;habitReview=newHabitReview();pins=user?readPins():[];UI.goal=emptyGoal();UI.practice=emptyPractice();UI.checkin=emptyCheckin();UI.checkinDirty={};UI.checkinDrafts={};syncDraftGuard();UI.checkinConflict=null;UI.checkinPhase='';UI.tab='goals';UI.showArchived=false;}
  function ownRows(rows,user){return(rows||[]).filter(function(r){return r&&r.owner===user;});}
  function readPages(table,user,epoch,scope,max){
    return X.readOwnedPages(table,user,scope,max,function(){return sameGrowthUser(user,epoch);});
  }
  async function load(){
    var user=X.ME;if(!user)return;
    if(G.user!==user)resetUser(user);
    if(G.loading)return G.loading;
    var epoch=G.epoch;
    var pending=(async function(){
      try{
        var since=X.addDays(T(),-89),rows=await Promise.all([
          readPages('growth_goals',user,epoch,function(q){return q.order('created_at',{ascending:false});}),
          readPages('skill_sessions',user,epoch,function(q){return q.gte('day',since).order('day',{ascending:false}).order('created_at',{ascending:false});}),
          readPages('daily_checkins',user,epoch,function(q){return q.gte('day',since).order('day',{ascending:false});}),
          readPracticePending(user,epoch).catch(function(){}),readGoalPending(user,epoch).catch(function(){})
        ]);
        if(!sameGrowthUser(user)||G.epoch!==epoch)return;
        var historical=G.checkins.filter(function(r){return r.day<since;});
        journal=null;historyPanel=null;G.goals=ownRows(rows[0],user);G.sessions=ownRows(rows[1],user);G.checkins=ownRows(rows[2],user).concat(historical);G.ok=true;G.error='';reconcilePractice();hydrateCheckin();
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
  function personalAction(t){
    return t&&t.owner===X.ME&&!t.archived_at&&!['archived','declined','pending'].includes(t.status)&&(!t.assignee||t.assignee===X.ME);
  }
  // Index once for the whole result set, not once per goal or stage.
  function goalsWithoutStep(rows){
    var lists=new Map(X.D.lists.map(function(l){return [l.id,l];})),tasks=new Set(),projects=new Set(),habits=new Set();
    X.D.tasks.forEach(function(t){
      if(t.done||!personalAction(t))return;
      var list=lists.get(t.list_id);
      if(list?.hidden)return;
      tasks.add(t.id);
      if(list&&list.owner===X.ME)projects.add(list.id);
    });
    X.D.habits.forEach(function(h){if(h.owner===X.ME&&!h.paused&&!h.finished)habits.add(h.id);});
    return rows.filter(function(g){
      return g.owner===X.ME&&g.status==='active'&&
        !(g.link_task_ids||[]).some(function(id){return tasks.has(id);})&&
        !(g.link_list_ids||[]).some(function(id){return projects.has(id);})&&
        !(g.link_habit_ids||[]).some(function(id){return habits.has(id);});
    });
  }
  function projectStages(g){
    if(!g||g.owner!==X.ME)return [];
    var byId=new Map(X.D.lists.filter(function(l){return l.owner===X.ME;}).map(function(l){return [l.id,l];}));
    return (g.link_list_ids||[]).map(function(id,index){
      var list=byId.get(id);
      var tasks=list&&!list.hidden?X.D.tasks.filter(function(t){
        return t.list_id===id&&personalAction(t);
      }):[];
      return {id:id,list:list,number:index+1,tasks:tasks,open:tasks.filter(function(t){return !t.done;})};
    });
  }
  function taskIds(g,includeArchived){
    // Visibility is a view filter. Never remove hidden IDs from the saved goal.
    var ids=new Set((g.link_task_ids||[]).filter(function(id){
      var task=X.findStoredTask(id);return !task||!X.hiddenTask(task);
    }));
    projectStages(g).forEach(function(stage){
      stage.tasks.forEach(function(t){ids.add(t.id);});
      if(includeArchived&&stage.list&&!stage.list.hidden)(X.D.archivedTasks||[]).forEach(function(t){
        if(t.owner===X.ME&&t.list_id===stage.id)ids.add(t.id);
      });
    });
    return Array.from(ids);
  }
  function stageAction(stage){
    if(!stage)return null;
    // Show one existing task, not a promise that it fits the rest of the day.
    var plan=DAYPLAN.build(stage.open,T(),null,[],null,[],X.nowHM());
    return plan.next||plan.carry[0]||stage.open.slice().sort(function(a,b){
      return Number(!!a.due_date)-Number(!!b.due_date)||
        String(a.due_date||'').localeCompare(String(b.due_date||''))||
        DAYPLAN.priority(b)-DAYPLAN.priority(a)||
        String(a.deadline_date||'9').localeCompare(String(b.deadline_date||'9'));
    })[0];
  }
  var goalChoices=new Map(),actionPickers=new Map();
  // A local preference, not a task edit or a second copy of the goal.
  function choiceKey(){return 'zd-goal-actions-v1:'+G.user;}
  function readGoalChoices(){
    var raw=localStorage.getItem(choiceKey()),map=new Map(),day=T();
    if(!raw)return map;
    var record;
    try{record=JSON.parse(raw);}catch(e){return map;}
    if(!Array.isArray(record?.choices))return map;
    if(record.day!==day){
      if(typeof record.day==='string'&&realDay(record.day)&&record.day<day&&localStorage.getItem(choiceKey())===raw)
        localStorage.removeItem(choiceKey());
      return map;
    }
    record.choices.forEach(function(row){
      if(!Array.isArray(row)||row.length!==3||!row.every(function(v){return typeof v==='string'&&v.length<=128;})||!row[0]||!row[1])return;
      map.set(row[0],{day:day,id:row[1],stage:row[2]||undefined});
    });
    return map;
  }
  function loadGoalChoices(){
    try{goalChoices=readGoalChoices();}catch(e){} // Storage may be disabled.
  }
  function saveGoalChoice(id,value,expired){
    if(!sameGrowthUser(X.ME))return;
    if(value)goalChoices.set(id,value);else goalChoices.delete(id);
    try{
      // Merge just this goal, preserving newer choices made in another tab.
      var latest=readGoalChoices(),prior=latest.get(id);
      if(expired&&(!prior||prior.id!==expired.id||prior.stage!==expired.stage||prior.day!==expired.day))return;
      if(value)latest.set(id,value);else latest.delete(id);
      if(!latest.size)localStorage.removeItem(choiceKey());
      else localStorage.setItem(choiceKey(),JSON.stringify({day:T(),choices:Array.from(latest,function(pair){
        return [pair[0],pair[1].id,pair[1].stage||''];
      })}));
    }catch(e){if(!expired)X.toast('Выбор изменён только в этом окне. На устройстве сохранить не удалось.');}
  }
  window.addEventListener('storage',function(e){
    if(!sameGrowthUser(X.ME)||e.key!==null&&e.key!==choiceKey())return;
    loadGoalChoices();
    if(X.UI.view==='growth'&&UI.tab==='goals'&&G.ok)X.render();
  });
  function goalActions(g,current){
    if(g.status!=='active')return [];
    if(current)return current.open;
    var ids=new Set(g.link_task_ids||[]),byId=new Map();
    if(ids.size>8)X.D.tasks.forEach(function(t){if(ids.has(t.id))byId.set(t.id,t);});
    return Array.from(ids).map(function(id){return ids.size>8?byId.get(id):X.findTask(id);}).filter(function(t){
      return personalAction(t)&&!t.done&&!X.hiddenTask(t);
    });
  }
  function selectedAction(g,current,options){
    var saved=goalChoices.get(g.id);
    var chosen=saved&&saved.day===T()&&saved.stage===current?.id&&options.find(function(t){return t.id===saved.id;});
    if(chosen)return chosen;
    if(saved&&G.ok&&g.owner===G.user)saveGoalChoice(g.id,null,saved);
    return options.length?stageAction({open:options}):null;
  }
  function actionTiming(t,sub){
    var minutes=DAYPLAN.minutes(t.estimate_min,1),step=DAYPLAN.stepMinutes?.(sub||DAYPLAN.firstIncomplete(t));
    function when(day){return day.slice(0,4)===T().slice(0,4)?X.dayWord(day):targetLabel(day);}
    var plan=t.due_date?'План: '+when(t.due_date)+(t.due_time?' в '+t.due_time.slice(0,5):''):'Без даты плана';
    return plan+(t.deadline_date?' · Срок: '+when(t.deadline_date):'')+
      (step?' · шаг: '+step+' мин':'')+(minutes?(step?' · вся задача: ':' · ')+minutes+' мин':'');
  }
  function choiceContext(id){
    if(!sameGrowthUser(X.ME)||G.saving||UI.tab!=='goals')return;
    var g=G.goals.find(function(item){return item.id===id&&item.owner===X.ME&&item.status==='active';});
    if(!g)return;
    var stage=projectStages(g).find(function(s){return s.open.length;});
    return {goal:g,stage:stage,options:goalActions(g,stage)};
  }
  function chooseAction(id,value){
    var ctx=choiceContext(id);if(!ctx)return;
    if(value==='auto')saveGoalChoice(id,null);
    else if(ctx.options.some(function(t){return t.id===value;}))saveGoalChoice(id,{day:T(),stage:ctx.stage?.id,id:value});
    actionPickers.delete(id);updateGoalList();
    var target=document.getElementById('goal-card-'+id)?.querySelector('.goal-stages [data-a="grOpenTask"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  }
  function currentPickerResult(id,value,el){
    if(!el?.isConnected||!el.closest('.action-rows')||X.UI.sheet)return false;
    var state=actionPickers.get(id),ctx=choiceContext(id);
    var t=ctx?.options.find(function(item){return item.id===value;});
    if(!t||!state||state.day!==T()||state.stage!==ctx.stage?.id||
       (t.action_revision||'')!==el.dataset.rev||!DAYPLAN.match(t,state.query)){
      updateGoalList();return false;
    }
    return true;
  }
  function actionPlanKey(t,stage){
    var step=DAYPLAN.firstIncomplete(t);
    return JSON.stringify([stage||'',t.list_id,t.due_date,t.due_time,t.deadline_date,t.estimate_min,step?.id,step?.t,step?.estimate_min]);
  }
  function actionPlanButton(g,t,stage,alternative){
    if(!X.personalPlanTask?.(t))return '';
    var series=t.recur&&t.recur!=='none';
    if(series&&alternative)return '';
    return '<button type="button" class="btn2" data-a="grPlanAction" data-v="'+E(g.id)+'" data-goal="'+E(g.id)+'" data-id="'+E(t.id)+
      '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-target="'+E(g.due_day||'')+
      '" data-selection="'+E(actionPlanKey(t,stage))+'"'+(alternative?' data-alternative="1" aria-label="'+(t.due_date?'Перенести план: ':'Выбрать день: ')+E(t.title)+'"':'')+'>'+
      (series?'Расписание':t.due_date?'Перенести план':'Выбрать день')+'</button>';
  }
  function actionRows(g,state,options){
    var id=g.id;
    var query=state.query.trim(),matches=function(t){return DAYPLAN.match(t,query);};
    var hits=options.filter(function(t){return query?matches(t):t.id!==state.selected;});
    var shown=hits.slice(0,state.limit);
    var html='<span class="growth-note" role="status">'+(hits.length?'Показано '+shown.length+' из '+hits.length:'Совпадений нет. Измени запрос.')+'</span>';
    shown.forEach(function(t){
      var step=DAYPLAN.firstIncomplete(t),selected=t.id===state.selected;
      var hit=query&&X.stepHit(t,matches),note=query&&t.details&&!matches({...t,details:''})?X.inboxExcerpt(t.details,query):'';
      var attrs=' data-id="'+E(id)+'" data-v="'+E(t.id)+'" data-rev="'+E(t.action_revision||'')+'"';
      html+='<div class="action-result">';
      if(!selected)html+='<button type="button" class="btn2" data-a="grChooseAction"'+attrs+'><b>'+(query?'Выбрать: ':'')+E(t.title)+'</b>'+
        (step?'<span>Следующий шаг: '+E(step.t)+'</span>':'')+'<span>'+E(actionTiming(t))+'</span></button>';
      if(selected||hit||note)html+='<button type="button" class="link" data-a="grActionHit"'+attrs+'>'+
        (selected?'Уже выбрано · открыть: '+E(t.title):'Открыть совпадение')+
        (hit||'')+(note?'<span>Заметка: '+E(note)+'</span>':'')+'</button>';
      if(query&&!selected)html+=actionPlanButton(g,t,state.stage,true);
      html+='</div>';
    });
    if(hits.length>shown.length)html+=button('grActionMore','Ещё '+Math.min(6,hits.length-shown.length),id);
    return html;
  }
  function actionPicker(g,options){
    var id=g.id,state=actionPickers.get(id);
    var toggle='<button type="button" class="btn2" data-a="grActionPicker" data-v="'+E(id)+'" aria-expanded="'+!!state+'">'+
      (state?'Скрыть варианты':'Другие задачи · '+(options.length-1))+'</button>';
    return toggle+(state?'<div class="action-picker">'+
      '<input class="fld" type="search" id="gr-action-'+E(id)+'" data-action-search="'+E(id)+'" value="'+E(state.query)+'" autocomplete="off" placeholder="Задача, заметка или шаг" aria-label="Поиск действий: '+E(g.title)+'">'+
      (goalChoices.has(id)?'<button type="button" class="link" data-a="grChooseAction" data-id="'+E(id)+'" data-v="auto">Вернуть подсказку</button>':'')+
      '<div class="action-rows">'+actionRows(g,state,options)+'</div></div>':'');
  }
  function updateActionRows(id,more,query){
    var state=actionPickers.get(id),input=document.getElementById('gr-action-'+id),ctx=choiceContext(id);
    if(!state||!input||!ctx)return;
    if(state.stage!==ctx.stage?.id||state.day!==T()){actionPickers.delete(id);updateGoalList();return;}
    var start=state.limit;
    if(more)state.limit+=6;else{state.query=query;state.limit=6;}
    var list=input.closest('.action-picker').querySelector('.action-rows');
    list.innerHTML=actionRows(ctx.goal,state,ctx.options);
    if(more)list.querySelectorAll('.action-result')[start]?.querySelector('button')?.focus();
  }
  // Finishing an action never writes a goal measurement. For repeated tasks only
  // offer the current occurrence; the editor remains available for future ones.
  function goalCompletion(t){
    if(!X.personalPlanTask?.(t)||t.archived_at||t.assignee&&t.assignee!==X.ME||
       ['pending','declined','archived'].includes(t.status))return null;
    var repeat=t.recur&&t.recur!=='none';
    if(repeat&&(!t.due_date||t.due_date>T()))return null;
    var steps=t.subs||[],step=DAYPLAN.firstIncomplete(t);
    if(step&&(!step.id||steps.filter(function(s){return s.id===step.id;}).length!==1))return null;
    if(!step&&steps.some(function(s){return !s.done;}))return null;
    return {key:step?step.id:'',label:step?'Шаг сделан':repeat?'Повтор выполнен':'Задача выполнена',name:step?step.t:t.title};
  }
  function goalDoneButton(t,g,current){
    var mark=goalCompletion(t);if(!mark)return '';
    return '<button type="button" class="btn" data-a="grActionDone" data-v="'+E(g.id)+'" data-id="'+E(t.id)+
      '" data-day="'+T()+'" data-stage="'+E(current?.id||'')+'" data-step="'+E(mark.key)+'" data-rev="'+E(t.action_revision||'')+
      '" aria-label="'+E(mark.label+': '+mark.name)+'"'+(G.saving?' disabled':'')+'>'+mark.label+'</button>';
  }
  function stageActionButton(t,g,current,options){
    var state=actionPickers.get(g.id);
    if(state&&(options.length<=8||state.day!==T()||state.stage!==current?.id||state.selected!==t?.id))actionPickers.delete(g.id);
    if(!t)return '';
    var other=options.length>8?actionPicker(g,options):options.length>1?'<select class="fld goal-alternative" data-goal-choice="'+E(g.id)+'" aria-label="Выбрать другое действие: '+E(g.title)+'">'+
      '<option value="" selected disabled>Другие задачи · '+(options.length-1)+'</option>'+
      options.filter(function(x){return x.id!==t.id;}).map(function(x){
        return '<option value="'+E(x.id)+'">'+E(x.title)+(x.deadline_date?' · срок '+E(X.dayWord(x.deadline_date)):'')+'</option>';
      }).join('')+(goalChoices.has(g.id)?'<option value="auto">Вернуть подсказку</option>':'')+'</select>':'';
    if(options.length===1&&goalChoices.has(g.id))other='<button type="button" class="link" data-a="grChooseAction" data-id="'+E(g.id)+'" data-v="auto">Вернуть подсказку</button>';
    var move=actionPlanButton(g,t,current?.id,false);

    var sub=DAYPLAN.firstIncomplete(t),meta=actionTiming(t),done=goalDoneButton(t,g,current);
    return '<button type="button" class="btn2" data-a="grOpenTask" data-v="'+E(t.id)+'"><span>'+(goalChoices.has(g.id)?'Выбранное действие · до конца дня':current?'Задача этапа':'Следующее действие')+'</span><b>'+E(t.title)+'</b>'+
      (sub?'<span>Шаг: '+E(sub.t)+'</span>':'')+'<span>'+E(meta)+'</span></button>'+
      (done||move||other?'<div class="goal-choice">'+done+move+other+'</div>':'');
  }
  function projectSummary(stages,current,action){
    if(!stages.length&&!action)return '';
    return '<div class="goal-stages">'+(stages.length?'<b>Этапы · списки задач</b>':'')+stages.map(function(s){
      if(!s.list)return '<p class="growth-note">Этап '+s.number+' · список недоступен. Связь можно убрать в редакторе.</p>';
      var label=s.list.hidden?'Скрыт':!s.tasks.length?'Нет личных задач':s.open.length?'Осталось: '+s.open.length+' из '+s.tasks.length:'Личные задачи выполнены';
      return '<button type="button" class="btn2" data-a="grProject" data-v="'+E(s.id)+'"><b>'+s.number+'. '+E(s.list.name)+'</b><span>'+(s===current?'Текущий этап · ':'')+label+'</span></button>'+(s===current?action:'');
    }).join('')+(current?'':action)+'</div>';
  }
  function projectDraft(d){
    var ids=d.link_list_ids||[],own=X.D.lists.filter(function(l){return l.owner===X.ME;});
    var options=own.filter(function(l){return !l.hidden&&!ids.includes(l.id);});
    return '<div class="gl">Этапы и проекты · необязательно</div>'+
      '<div class="growth-note">Выбери свои списки по порядку. Новые личные задачи из них появятся в цели автоматически. Удаление связи не меняет список.</div>'+
      ids.map(function(id,i){
        var l=own.find(function(x){return x.id===id;});
        return '<div class="project-edit"><span>'+ (i+1)+'. '+(l?E(l.name)+(l.hidden?' · скрыт':''):'Список недоступен')+'</span>'+
          (i?'<button class="btn2" type="button" data-a="grEarlier" data-v="'+E(id)+'" aria-label="Поднять этап '+(i+1)+'">↑</button>':'')+
          button('grDetach','Убрать',id)+'</div>';
      }).join('')+
      (ids.length>=20?'<div class="growth-note">Добавлено 20 этапов.</div>':
        (options.length?'<select class="fld" id="gr-project" aria-label="Добавить список как этап"><option value="">Добавить список…</option>'+options.map(function(l){return '<option value="'+E(l.id)+'">'+E(l.name)+'</option>';}).join('')+'</select>':'')+
        button('grNewProject','Создать список'));
  }
  function refreshProjects(){
    var box=document.getElementById('gr-projects');
    if(box&&UI.goal){box.innerHTML=projectDraft(UI.goal);box.focus({preventScroll:true});}
  }
  function attachProject(id){
    if(!UI.goal||G.saving||!sameGrowthUser(X.ME)||!X.D.lists.some(function(l){return l.id===id&&l.owner===X.ME&&!l.hidden;}))return;
    var ids=UI.goal.link_list_ids||[];
    if(ids.length>=20||ids.includes(id))return;
    UI.goal.link_list_ids=ids.concat(id);refreshProjects();
  }
  // Queries and expansion belong to a draft, not to the goal we send to the server.
  var pickerStates=new WeakMap();
  function pickerState(d,key){
    if(!pickerStates.has(d))pickerStates.set(d,{});
    var state=pickerStates.get(d);
    return state[key]||(state[key]={query:'',limit:8});
  }
  function linkRows(d,key){
    var task=key==='link_task_ids',state=pickerState(d,key),query=state.query.trim();
    var source=task?(X.D.tasks||[]).concat(X.D.archivedTasks||[]):X.D.habits||[];
    var rows=new Map(),selected=new Set(d[key]),others=[];
    source.forEach(function(r){
      if(r.owner!==X.ME||rows.has(r.id))return;
      rows.set(r.id,r);
      if(selected.has(r.id)||(task?X.hiddenTask(r)||r.archived_at||r.done||r.status==='declined':r.finished))return;
      others.push(r);
    });
    var matches=query?others.filter(function(r){return DAYPLAN.match(task?r:{title:r.name},query);}):others;
    var ids=d[key].concat(matches.slice(0,state.limit).map(function(r){return r.id;}));
    var html=ids.map(function(id){
      var row=rows.get(id);
      if(task&&row&&X.hiddenTask(row))return '<span class="growth-note">Задача в скрытом списке · связь сохранена</span>';
      var label=row?(task?row.title:row.name):'Связь удалена или недоступна — можно убрать';
      var status=row&&(row.archived_at||row.finished)?' · в архиве':row?.done?' · выполнено':'';
      return '<label class="chip"><input type="checkbox" id="gr-link-'+key+'-'+E(id)+'" data-gr-link="'+key+'" value="'+E(id)+'"'+(selected.has(id)?' checked':'')+(G.saving?' disabled':'')+'><span>'+E(label)+status+'</span></label>';
    }).join('');
    var left=matches.length-state.limit;
    if(left>0)html+=button('grLinksMore','Ещё '+Math.min(left,8)+' из '+left,key);
    if(query&&!matches.length)html+='<span class="muted" role="status">Других совпадений нет.</span>';
    if(!html)html='<span class="muted">'+(task?'Нет открытых личных задач. Их можно добавить в разделе «Задачи».':'Обычных привычек пока нет.')+'</span>';
    return {html:html,search:!!state.query||others.length+selected.size>8};
  }
  function linkPicker(d,key,label,placeholder){
    var data=linkRows(d,key);
    return '<div class="growth-wide goal-picker"><div class="gl">'+label+' · <span id="gr-selected-'+key+'">Выбрано: '+d[key].length+'</span></div>'+
      (data.search?'<input type="search" class="fld" id="gr-search-'+key+'" data-gr-search="'+key+'" aria-label="'+placeholder+'" placeholder="'+placeholder+'" value="'+E(pickerState(d,key).query)+'" autocomplete="off" maxlength="160"'+(G.saving?' disabled':'')+'>':'')+
      '<div class="growth-links chips" id="gr-options-'+key+'">'+data.html+'</div></div>';
  }
  function updateLinks(key){
    var list=document.getElementById('gr-options-'+key);
    if(list&&UI.goal)list.innerHTML=linkRows(UI.goal,key).html;
  }
  function linksForm(d){
    return '<div class="growth-wide goal-stages" tabindex="-1" id="gr-projects">'+projectDraft(d)+'</div>'+
      linkPicker(d,'link_task_ids','Связанные задачи','Найти задачу для цели')+
      linkPicker(d,'link_habit_ids','Связанные привычки','Найти привычку для цели');
  }
  function pendingGoalForm(p){
    return '<form class="growth-card growth-form" data-gr-form="goal" data-goal-pending="'+E(p.id)+'">'+
      '<h2 class="growth-wide">Проверить отправку цели</h2><p class="growth-wide"><b>'+E(p.row.title)+'</b></p>'+
      '<p class="growth-note growth-wide">Приложение проверит сохранение. Если записи ещё нет, отправит тот же вариант без повторного ввода.</p>'+
      '<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+
      (G.saving?'Проверяю…':'Проверить и при необходимости повторить')+'</button></div></form>';
  }
  var goalTextLabels={title:'Наблюдаемый результат',aspiration:'Ради чего',note:'Заметки'};
  var practiceTextLabels={skill_name:'Навык',focus:'Упражнение',result:'Заметка о занятии'};
  function goalTextPanel(d,practice){
    var conflict=d.textConflict;
    if(!conflict)return '';
    var key=conflict.keys[0];
    return '<section class="growth-wide" id="gr-goal-conflict" tabindex="-1" aria-labelledby="gr-conflict-label">'+
      '<h3 id="gr-conflict-label">Две версии · '+(practice?practiceTextLabels:goalTextLabels)[key]+'</h3>'+
      '<p class="growth-note">Это поле изменилось после открытия '+(practice?'занятия':'цели')+'. Выбор изменит только черновик. Затем проверь его и сохрани '+(practice?'занятие':'цель')+'.</p>'+
      '<b>В черновике</b><p data-draft-text>'+E(d[key]||'Пусто')+'</p><b>Сохранено</b><p>'+E(conflict.values[key]||'Пусто')+'</p>'+
      '<div class="growth-actions">'+button('grTextChoice','Оставить мой текст',key+':mine')+button('grTextChoice','Взять сохранённый',key+':saved')+'</div></section>';
  }
  function focusGoalConflict(){
    var panel=document.getElementById('gr-goal-conflict');
    if(panel){panel.focus({preventScroll:true});panel.scrollIntoView?.({block:'nearest'});}
  }
  function chooseGoalText(value,unused,el){
    var kind=el?.closest('[data-gr-form]')?.dataset.grForm;
    if(!['practice','goal'].includes(kind))return;
    var d=UI[kind],c=d?.textConflict,key=c?.keys[0];
    if(!key||G.saving||!el?.isConnected||!el.closest('#gr-goal-conflict')||![key+':mine',key+':saved'].includes(value))return;
    if(value===key+':saved')d[key]=c.values[key];
    c.keys.shift();
    if(!c.keys.length)delete d.textConflict;
    X.render();
    if(d.textConflict)focusGoalConflict();
    else document.getElementById('gr-'+kind+'-'+key)?.focus();
  }
  function goalForm(){
    var d=UI.goal||(UI.goal=emptyGoal());
    return '<form class="growth-card growth-form" data-gr-form="goal"><h2 class="growth-wide">'+(d.id?'Изменить цель':'Новая цель')+'</h2>'+draftNotice('goal')+field('goal','title','Наблюдаемый результат',d.title,{wide:true,attrs:'required maxlength="160" placeholder="Например: сыграть песню без подсказок"'})+
      '<div class="growth-wide">'+field('goal','aspiration','Ради чего · необязательно',d.aspiration,{attrs:'maxlength="160" placeholder="Например: выступить со своей программой"'})+reuseWhy('gr-goal-aspiration',fieldDisabled('goal','aspiration'))+'</div>'+
      areaField(d)+select('goal','metric','Как считать прогресс',d.metric,[['manual','Я отмечаю измеренный результат'],['practice_minutes','Минуты из журнала практики']])+
      field('goal','target_value','Целевое значение',d.target_value,{attrs:'type="number" min="0.01" max="1000000" step="any" required'})+
      field('goal','unit','Единица результата',d.metric==='practice_minutes'?'мин':d.unit,{attrs:'maxlength="40"'+(d.metric==='practice_minutes'?' disabled':'')})+
      field('goal','current_value','Измеренный результат сейчас',d.metric==='practice_minutes'?'считается из практики':d.current_value,{attrs:d.metric==='practice_minutes'?'disabled':'type="number" min="0" max="10000000" step="any" required'})+
      field('goal','due_day','Ориентир по сроку — необязательно',d.due_day,{attrs:'type="date" min="'+d.started_on+'"'})+
      area('goal','note','Как проверишь результат · заметки',d.note,2000)+linksForm(d)+goalTextPanel(d)+'<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving||d.textConflict?' disabled':'')+'>'+(G.saving?'Сохраняю…':d.id?'Сохранить цель':'Добавить цель')+'</button>'+button('grGoalClear',d.id?'Отменить редактирование':'Очистить форму')+'</div><div class="growth-note growth-wide">Выбирай свои критерии. Минуты показывают объём практики, а не талант, мастерство или ценность человека.</div></form>';
  }
  var goalWeeks=new Map();
  function approachingTarget(g){
    var today=T();
    return g.owner===X.ME&&g.status==='active'&&realDay(g.due_day)&&g.due_day>=today&&g.due_day<=X.addDays(today,6);
  }
  function weekItems(g,stages){
    var seen=new Set(),rows=[],today=T(),end=X.addDays(today,6),target=approachingTarget(g)?g.due_day:null;
    function include(t,stage){
      if(!personalAction(t)||t.done||X.hiddenTask(t)||seen.has(t.id))return;
      seen.add(t.id);
      var plan=t.due_date,due=t.deadline_date,inside=!!plan&&plan>=today&&plan<=end;
      var risk=due&&due<today?'Срок прошёл':due&&plan&&plan>due&&due<=end?'План позже срока':
        plan&&plan<today?'Раньше в плане':!plan&&due&&due<=end?'Срок без плана':'';
      var after=!!(target&&plan&&plan>target);
      if(!inside&&!risk&&plan&&!after)return;
      rows.push({task:t,stage:stage,inside:inside,after:after,risk:risk,date:risk&&due?due:plan||due||'9999'});
    }
    stages.forEach(function(stage){stage.open.forEach(function(t){include(t,stage);});});
    goalActions(g,null).forEach(function(t){include(t,null);});
    return rows;
  }
  function companionLookup(goal){
    var links=new Map(),projects=new Map(),lists=new Set(X.D.lists.filter(function(l){return l.owner===X.ME&&!l.hidden;}).map(function(l){return l.id;}));
    function add(map,key,other){
      if(!map.has(key))map.set(key,new Set());
      map.get(key).add(other);
    }
    G.goals.forEach(function(other){
      if(other.owner!==X.ME||other.status!=='active'||other.id===goal)return;
      (other.link_task_ids||[]).forEach(function(id){add(links,id,other);});
      (other.link_list_ids||[]).forEach(function(id){if(lists.has(id))add(projects,id,other);});
    });
    return function(t){
      var goals=new Set(links.get(t.id));
      if(t.list_id)projects.get(t.list_id)?.forEach(other=>goals.add(other));
      return goals;
    };
  }
  function weekCompanions(goal,t){
    if(!t||!personalAction(t)||t.done||X.hiddenTask(t))return [];
    return Array.from(companionLookup(goal)(t),g=>({id:g.id,title:g.title,target:g.due_day||''}))
      .sort((a,b)=>(a.target||'9').localeCompare(b.target||'9')||a.id.localeCompare(b.id));
  }
  function sharedWeekNote(r){
    if(!r.others.size)return '';
    var day=r.task.due_date,today=T();
    var items=Array.from(r.others).sort((a,b)=>(a.due_day||'9').localeCompare(b.due_day||'9'));
    var first=items.find(g=>realDay(g.due_day)&&g.due_day>=today);
    var late=first&&day>first.due_day;
    return '<details data-week-shared class="growth-note"><summary>Ещё целей: '+items.length+
      (late?' · план позже ориентира '+E(targetLabel(first.due_day)):'')+'</summary>'+
      X.companionDates(items.map(g=>({title:g.title,target:g.due_day})))+'</details>';
  }
  function weekPlanCurrent(check,t){
    if(check?.targetRoute&&(periodGoal?.targetRoute!==check.targetRoute||check.targetRoute.key==='free'&&t?.due_date||check.targetRoute.key==='after'&&!(t?.due_date>check.target)))return false;
    if(!check||!t||check.day!==T()||!sameGrowthUser(X.ME)||!G.ok||!X.personalPlanTask?.(t)||
       t.id!==check.id||(t.action_revision||'')!==check.rev||UI.tab!==(check.review?'review':'goals')||X.UI.view!=='growth')return false;
    var g=G.goals.find(function(g){return g.id===check.goal&&g.status==='active'&&g.owner===X.ME;});
    if(!g||check.target!==undefined&&check.target!==(g.due_day||''))return false;
    if(check.companions&&JSON.stringify(check.companions)!==JSON.stringify(weekCompanions(g.id,t)))return false;
    if(check.selection){
      var ctx=choiceContext(g.id);
      if(!ctx||actionPlanKey(t,ctx.stage?.id)!==check.selection)return false;
      if(!check.alternative)return selectedAction(g,ctx.stage,ctx.options)?.id===t.id;
      var state=actionPickers.get(g.id);
      return !!state&&state.day===T()&&state.stage===ctx.stage?.id&&state.query.trim()!==''&&
        state.selected!==t.id&&ctx.options.some(function(item){return item.id===t.id;})&&DAYPLAN.match(t,state.query);
    }
    if(check.weekStep&&(!X.canEstimate?.(t)||t.due_date!==T()||DAYPLAN.firstIncomplete(t)?.id!==check.weekStep||
       goalWeeks.get(g.id)?.key!=='today'))return false;
    if(check.review){
      if(periodFilter!=='grPeriodSteps'||G.saving||t.due_date||check.step!==(DAYPLAN.firstIncomplete(t)?.id||''))return false;
      var row=periodSteps(G.goals).get(g.id);
      return row?.task.id===t.id&&periodGroupKey(row)===check.reviewGroup&&periodPlanMatches(g,row);
    }
    if(check.compared)return compareActions&&!G.saving&&!t.due_date&&check.step===(DAYPLAN.firstIncomplete(t)?.id||'')&&
      comparedActions([g],goalSearchIndex())[0]?.task.id===t.id;
    return weekItems(g,projectStages(g)).some(function(r){return r.task.id===t.id&&(check.plan===undefined||r.inside&&t.due_date===check.plan&&t.estimate_min==null&&X.canEstimate?.(t));});
  }
  function weekStepMode(t,step,slot){
    if(!step?.id||!X.canEstimate?.(t)||t.subs.filter(function(item){return item.id===step.id;}).length!==1)return '';
    var n=DAYPLAN.stepMinutes(step);
    if(n&&(!slot?.ready.has(t.id)||!slot.budget||n<=slot.budget))return '';
    return n?'split':'time';
  }
  function weekStepEdit(g,t,step,slot){
    var mode=weekStepMode(t,step,slot);if(!mode)return '';
    return '<button type="button" class="link" data-a="grWeekStep" data-goal="'+E(g.id)+'" data-v="'+E(step.id)+
      '" data-id="'+E(t.id)+'" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-mode="'+mode+'">'+
      (mode==='split'?'Разбить шаг на части':'Оценить только шаг')+'</button>';
  }
  function weekBudgetIds(id,day){
    var state=goalWeeks.get(id),g=G.goals.find(function(g){return g.id===id&&g.owner===X.ME&&g.status==='active';});
    if(!G.ok||!g||!state?.compare||state.day!==T()||state.date!==day||!sameGrowthUser(X.ME)||UI.tab!=='goals')return null;
    return new Set(weekItems(g,projectStages(g)).filter(function(r){return r.inside&&r.task.due_date===day;}).map(function(r){return r.task.id;}));
  }
  function goalWeekDays(g,plan,state,lookup){
    var open=state.compare,selected=state.date,today=T();
    if(!plan.length&&!open)return '';
    var head='<button type="button" class="btn2" data-a="grWeekDays" data-v="'+E(g.id)+'" aria-expanded="'+!!open+'">'+
      (open?'Свернуть сравнение':'Сравнить с планом дня')+'</button>';
    if(!open)return head;
    var counts=new Map();
    plan.forEach(function(r){var day=r.task.due_date;counts.set(day,(counts.get(day)||0)+1);});
    if(selected&&!counts.has(selected))counts.set(selected,0);
    var days=(selected?[selected]:Array.from(counts.keys()).sort()).map(function(day){return {day:day};});
    if(!days.length)return head+'<p class="growth-note">На ближайшие семь дней у цели нет дел в плане.</p>';
    X.habitTaskWeek(days,today);
    var own=new Set(plan.map(function(r){return r.task.id;}));
    return head+'<div class="goal-stages" data-week-days><p class="growth-note">'+(selected?'Нажми дату ещё раз, чтобы вернуться к сравнению.':'Все открытые дела на эти даты. Общие задачи учтены один раз. Выбери дату для разбора дел цели.')+'</p>'+
      days.map(function(d){
        var others=new Map(),shared=0,extra=0;
        d.tasks.planned.forEach(function(t){
          if(!personalAction(t))return;
          var goals=lookup(t);
          if(!goals.size)return;
          if(own.has(t.id))shared++;else extra++;
          goals.forEach(function(other){
            if(!others.has(other))others.set(other,{total:0,shared:0});
            var count=others.get(other);
            count.total++;
            if(own.has(t.id))count.shared++;
          });
        });
        var on=selected===d.day;
        var overlaps=others.size?'<details><summary>Другие цели: '+others.size+' · общих дел: '+shared+' · отдельных: '+extra+'</summary>'+
          Array.from(others,function(pair){return '<p class="growth-note">'+E(pair[0].title)+' · дел: '+pair[1].total+' · общих: '+pair[1].shared+' · отдельных: '+(pair[1].total-pair[1].shared)+'</p>';}).join('')+'</details>':'';
        return '<div class="goal-stages" data-week-day="'+d.day+'"><button type="button" class="fchip" data-a="grWeekDate" data-id="'+E(g.id)+
          '" data-v="'+d.day+'" aria-pressed="'+on+'">'+(on?'✓ ':'')+E(X.fmtDM(d.day))+' · дел цели: '+counts.get(d.day)+'</button>'+
          '<div class="growth-note">'+E(X.weekTaskText(d))+'</div>'+overlaps+
          (on?'<button type="button" class="link next-toggle" data-a="grWeekBudget" data-id="'+E(g.id)+'" data-v="'+d.day+'">Время и отдых · '+E(X.fmtDM(d.day))+'</button>':'')+'</div>';
      }).join('')+'</div>';
  }
  function goalWeek(g,stages,route){
    if(g.status!=='active'||g.owner!==X.ME)return '';
    var rows=weekItems(g,stages),state=route||goalWeeks.get(g.id),today=T();
    if(state&&state.day!==today){goalWeeks.delete(g.id);state=null;}
    if(!rows.length&&!state)return '';
    var near=approachingTarget(g);
    if(state&&!near&&['until','after'].includes(state.key))state.key='all';
    var plan=rows.filter(function(r){return r.inside;}),risk=rows.filter(function(r){return r.risk;});
    var title='Ближайшие 7 дней · в плане: '+plan.length+(risk.length?' · проверить: '+risk.length:'');
    var until=near?plan.filter(function(r){return !r.after;}):[],after=rows.filter(function(r){return r.after;});
    var beyond=after.filter(function(r){return !r.inside;}).length;
    if(near)title+=' · к '+targetLabel(g.due_day)+': '+until.length+(after.length?' · позже: '+after.length:'');
    var head='<button type="button" class="btn2" data-a="grWeekToggle" data-v="'+E(g.id)+'" aria-expanded="'+!!state+'">'+title+'</button>';
    if(!state)return '<div class="goal-stages goal-week">'+head+'</div>';
    var known=0,unknown=0;
    plan.forEach(function(r){var m=DAYPLAN.minutes(r.task.estimate_min,1);if(m)known+=m;else unknown++;});
    var daily=plan.filter(function(r){return r.task.due_date===today;});
    var immediate=!state.date&&state.key==='now',dayView=immediate||!state.date&&state.key==='today';
    var slot=dayView?X.goalActionWindow?.():null;
    state.clock=dayView?today+X.nowHM():'';
    state.window=dayView?windowKey(slot):'';
    var lookup=companionLookup(g.id);
    var shared=rows.filter(function(r){r.others=lookup(r.task);return r.others.size;});
    var groups={all:rows,shared:shared,risk:risk,plan:plan,today:daily,now:daily.filter(function(r){
      return weekFits(r.task,slot);
    }),until:until,after:after,unknown:plan.filter(function(r){return r.task.estimate_min==null;}),free:rows.filter(function(r){return !r.task.due_date;})};
    var links=[['all','Все'],['today','Сегодня'],['risk','Проверить'],['until','К ориентиру'],['after','После ориентира'],['shared','Общие'],['plan','В плане'],['unknown','Без оценки'],['free','Без дня']].map(function(pair){
      var key=pair[0],n=groups[key].length;
      return n||state.key===key||key==='today'&&immediate?'<button type="button" class="fchip" data-a="grWeekFilter" data-v="'+key+'" data-id="'+E(g.id)+'" aria-pressed="'+(!state.date&&state.key===key)+'">'+pair[1]+' · '+n+'</button>':'';
    }).join('');
    if(daily.length||dayView)links+='<button type="button" class="fchip" data-a="grWeekFilter" data-id="'+E(g.id)+'" data-v="now" aria-pressed="'+immediate+'">'+
      (immediate?'✓ ':'')+'Сейчас'+(dayView?' · '+groups.now.length:'')+'</button>';
    var filtered=(state.date?plan.filter(function(r){return r.task.due_date===state.date;}):groups[state.key]).slice().sort(function(a,b){
      return (state.key==='plan'?0:Number(!!b.risk)-Number(!!a.risk))||
        (immediate?comparedMinutes(a.task)-comparedMinutes(b.task):0)||
        String(state.key==='plan'?a.task.due_date:a.date).localeCompare(String(state.key==='plan'?b.task.due_date:b.date))||
        (a.stage?.number||0)-(b.stage?.number||0);
    });
    var limit=state.date?state.dateLimit:state.limit,left=filtered.length-limit;
    var body=filtered.slice(0,limit).map(function(r){
      var t=r.task,stage=r.stage?'Этап '+r.stage.number+' · '+E(r.stage.list.name):'Напрямую с целью';
      var step=dayView&&DAYPLAN.firstIncomplete(t);
      var edit=!state.date&&state.key==='today'?weekStepEdit(g,t,step,slot):'';
      var next=dayView&&X.personalPlanTask?.(t)&&(weekFits(t,slot)||slot?.selected===t.id)?comparedStart(t,[g],slot):'';
      return '<div class="goal-stages week-item">'+(route&&!r.stage?'':'<div class="growth-note">'+stage+'</div>')+
        (r.risk?'<b>'+r.risk+'</b>':'')+(r.after&&!route?'<span>План после ориентира цели</span>':'')+button('grOpenTask',(step?E(step.t)+'<span>Задача: '+E(t.title)+'</span>':E(t.title))+'<span>'+E(actionTiming(t))+'</span>',t.id)+
        (dayView&&step&&!comparedMinutes(t)?'<span class="growth-note">Шаг без оценки времени</span>':'')+next+edit+
        (r.inside&&t.estimate_min==null?(X.canEstimate?.(t)?'<button type="button" class="btn2" data-a="estimateOpen" data-v="goalWeek" data-target="'+E(g.due_day||'')+'" data-plan="'+E(t.due_date)+'" data-day="'+today+'" data-goal="'+E(g.id)+'" data-rev="'+E(t.action_revision||'')+'" data-id="'+E(t.id)+'">'+(step?'Оценить всю задачу':'Оценить время')+'</button>':'<span class="growth-note">Без оценки</span>'):'')+
        (X.personalPlanTask?.(t)?'<button type="button" class="link" data-a="moveOpen" data-v="goalWeek" data-target="'+E(g.due_day||'')+'" data-day="'+today+'" data-goal="'+E(g.id)+'" data-rev="'+E(t.action_revision||'')+'" data-id="'+E(t.id)+'">'+
          (t.recur&&t.recur!=='none'?'Расписание':t.due_date?'Перенести план':'Выбрать день')+'</button>':'')+sharedWeekNote(r)+'</div>';
    }).join('');
    if(route)return '<section class="goal-stages goal-week" data-target-route="'+route.key+'">'+
      '<div class="growth-actions">'+button('grTargetBack','К дате цели',g.id)+'</div>'+
      '<b tabindex="-1" role="status">'+(route.key==='after'?'План после '+E(targetLabel(g.due_day)):'Без дня · ориентир '+E(targetLabel(g.due_day)))+' · '+filtered.length+'</b>'+
      (body||'<p class="growth-note">В этой подборке больше нет дел.</p>')+
      (left>0?button('grTargetMore','Ещё '+Math.min(left,6)+' из '+left,g.id):'')+'</section>';
    return '<div class="goal-stages goal-week">'+head+'<p class="growth-note">'+E(X.fmtDM(today))+' — '+E(X.fmtDM(X.addDays(today,6)))+
      ' · открытые дела цели в плане: '+plan.length+(known?' · по оценкам '+known+' мин':'')+(unknown?' · без оценки: '+unknown:'')+
      '. Также показаны прошлые планы и дела без дня. Срок и план могут относиться к одному делу.</p>'+
      (near?'<p class="growth-note">В плане по '+E(targetLabel(g.due_day))+' включительно: '+until.length+'. Позже: '+after.length+(beyond?' (за пределами недели: '+beyond+')':'')+'. Ориентир цели не меняет сроки задач.</p>':'')+
      goalWeekDays(g,plan,state,lookup)+'<div class="growth-actions">'+links+'</div>'+
      (state.date?'<b role="status">Дела цели на '+E(X.fmtDM(state.date))+' · '+filtered.length+'</b>':'')+
      (dayView?'<p class="growth-note">'+(slot?.budget==null?'Лимит времени не задан.':slot.budget===0?'Время на дела исчерпано.':'На действие сейчас: до '+slot.budget+' мин.')+
        ' В «Сейчас» — только оценённые действия без будущего старта.</p>':'')+
      (body||(immediate?'<p role="status">Сейчас нет подходящих шагов. Весь план дня — в «Сегодня».</p>':'<p role="status">Здесь больше нет дел.</p>'))+
      (left>0?button('grWeekMore','Ещё '+Math.min(left,6)+' из '+left,g.id):'')+'</div>';
  }
  var pastLinks=new Map();
  function linkedTask(t){
    return button(t.archived_at?'archiveInspect':'grOpenTask',E(t.title)+(t.archived_at?' · в архиве':t.done?' · выполнено':' · задача'),t.id,'chip');
  }
  function linkedHistory(g,items){
    if(items.length<=3)return items.length?'<div class="growth-links chips">'+items.map(linkedTask).join('')+'</div>':'';
    var limit=pastLinks.get(g.id)||0;
    var left=items.length-limit;
    return '<div class="linked-history"><button class="btn2" data-a="grPastLinks" data-v="'+E(g.id)+'" aria-expanded="'+!!limit+'">'+
      (limit?'Скрыть':'Показать')+' выполненные и архивные · '+items.length+'</button>'+
      (limit?'<div class="growth-links chips">'+items.slice(0,limit).map(linkedTask).join('')+'</div>'+
        (left>0?button('grPastMore','Ещё '+Math.min(left,6),g.id):''):'')+'</div>';
  }
  function habitReviewContext(el,id){
    if(!sameGrowthUser(X.ME)||!G.ok||G.saving||X.UI.view!=='growth'||el.dataset.id!==id)return;
    var comparison=!!habitReview.compareToday;
    var periodRow=UI.tab==='review'&&habitReview.today===id&&el.closest((comparison?'.period-compare':'#gr-habit-results')+' [data-review-today]')?.dataset.reviewToday===id;
    if(!periodRow&&(UI.tab!=='goals'||!compareActions||!el.closest('#gr-actions')||el.closest('article')?.dataset.key!=='habit:'+id))return;
    var goal=G.goals.find(function(g){return g.id===el.dataset.goal&&g.status==='active'&&g.owner===X.ME&&g.link_habit_ids?.includes(id);});
    var habit=X.D.habits.find(function(h){return h.id===id&&h.owner===X.ME;});
    if(goal&&habit)return {goal:goal,habit:habit,periodRow:periodRow,comparison:comparison&&periodRow};
  }
  function goalHabit(g,id,decision){
    var habit=X.D.habits.find(function(h){return h.id===id&&h.owner===X.ME;});
    if(!habit)return '';
    var day=T(),state=X.habitToday(habit,day);
    var label=decision?'Недельная проверка: '+decision+' · счётчик '+state.label:state.linked;
    var open=button('grOpenHabit',E(habit.name)+' · '+E(label),id,'chip');
    if(g.status!=='active'||g.owner!==X.ME||state.status||!state.plus||decision)return open;
    return '<div class="goal-habit">'+open+'<button type="button" class="btn2" data-a="grHabitPlus" data-v="'+E(g.id)+
      '" data-id="'+E(id)+'" data-day="'+day+'" data-count="'+state.count+'" aria-label="Отметить сегодня: '+E(habit.name)+
      '"'+(G.saving?' disabled':'')+'>+1</button></div>';
  }
  function goalLinks(g,decisions){
    var rows=projectStages(g),current=rows.find(function(s){return s.open.length;});
    var options=goalActions(g,current),action=selectedAction(g,current,options);
    var stages=projectSummary(rows,current,stageActionButton(action,g,current,options)),h='',past=[];
    var shownIds=new Set(options.map(function(t){return t.id;})),remaining=new Set(g.link_task_ids||[]);
    shownIds.forEach(function(id){remaining.delete(id);});
    var byId=new Map();
    if(remaining.size>8)X.D.archivedTasks.concat(X.D.tasks).forEach(function(t){if(remaining.has(t.id))byId.set(t.id,t);});
    remaining.forEach(function(id){
      var t=remaining.size>8?byId.get(id):X.findStoredTask(id);
      if(!t||t.owner!==X.ME||X.hiddenTask(t))return;
      if(t.done||t.archived_at)past.push(t);else h+=linkedTask(t);
    });
    new Set(g.link_habit_ids||[]).forEach(function(id){h+=goalHabit(g,id,decisions.get(id));});
    var links=stages+(periodGoal?.id===g.id&&periodGoal.targetRoute?'':goalWeek(g,rows))+(h?'<div class="growth-links chips" aria-label="Связанные действия">'+h+'</div>':'');
    var pastHtml=linkedHistory(g,past);
    if(g.status==='active'&&g.owner===X.ME&&window.CYCLE?.goalStepView){
      var form=CYCLE.goalStepView(g);
      if(form||!action)return links+(form||button('cycleStepOpen','Добавить следующий шаг',g.id,'btn'))+pastHtml;
    }
    return (links+pastHtml)||'<div class="growth-note">Нет доступных связанных действий.</div>';
  }
  // Load on demand, independently of the main goals query (older servers still work).
  var historyPanel=null;
  async function showHistory(id){
    var user=G.user,epoch=G.epoch;
    if(!G.ok||!sameGrowthUser(user,epoch)||!G.goals.some(function(g){return g.id===id&&g.owner===user;}))return;
    if(historyPanel?.id===id&&!historyPanel.error){historyPanel=null;X.render();return;}
    var state=historyPanel={id:id,rows:null,error:false};
    X.render();
    try{
      var rows=await readPages('goal_measurements',user,epoch,function(q){return q.eq('goal_id',id);},8);
      state.rows=ownRows(rows,user).filter(function(row){return row.goal_id===id;});
    }catch(e){state.error=true;}
    if(historyPanel===state&&sameGrowthUser(user,epoch))X.render();
  }
  function measurementRow(row){
    var at=new Date(row.recorded_at);
    if(!Number.isFinite(at.getTime()))return '';
    var prev=row.previous_value!=null,changed=prev&&(row.previous_metric!==row.metric||row.previous_unit!==row.unit);
    var label=!prev?'Начало учёта':changed?'Изменился способ измерения':
      +row.previous_value===+row.current_value?'Изменился ориентир':row.metric==='practice_minutes'?'Практика':'Результат';
    function amount(v,target,unit){return E(v)+' из '+E(target)+' '+E(unit);}
    var old=prev?amount(row.previous_value,row.previous_target,row.previous_unit)+' → ':'';
    return '<li><div class="growth-note">'+E(at.toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}))+' · '+label+'</div>'
      +old+'<b>'+amount(row.current_value,row.target_value,row.unit)+'</b></li>';
  }
  function historyView(g){
    var h=historyPanel;
    if(h?.id!==g.id)return '';
    var body=h.error?'История недоступна. Текущий результат сохранён.':!h.rows?'Загружаю историю…':
      !h.rows.length?'Изменений пока нет. История начнётся со следующего замера.':
      '<p class="growth-note">Последние изменения · время записи, не дата занятия</p><ol>'+h.rows.map(measurementRow).join('')+'</ol>';
    return '<div class="goal-history" role="status">'+body+'</div>';
  }
  function intention(g){
    if(!g||g.owner!==X.ME||!g.aspiration)return '';
    return '<p class="goal-why"><span>Ради чего</span> '+E(g.aspiration)+'</p>';
  }
  function reuseWhy(fieldId,disabled){
    var seen=new Set(),opts='';
    if(!G.ok||G.user!==X.ME||disabled)return '';
    ownRows(G.goals,X.ME).forEach(function(g){
      if(g.status==='archived'||!g.aspiration||seen.has(g.aspiration))return;
      seen.add(g.aspiration);
      opts+='<option value="'+E(g.id)+'">'+E(g.aspiration)+'</option>';
    });
    return opts?'<select class="fld why-pick" aria-label="Взять личную причину из своих целей" data-why-field="'+fieldId+'"><option value="">Выбрать из своих целей…</option>'+opts+'</select>':'';
  }
  document.addEventListener('change',function(e){
    var id=e.target.dataset?.whyField;
    if(!id||!G.ok||G.user!==X.ME||!['gr-goal-aspiration','cycle-start-aspiration'].includes(id))return;
    var el=document.getElementById(id),g=G.goals.find(function(row){return row.owner===X.ME&&row.id===e.target.value&&row.status!=='archived';});
    e.target.value='';
    if(!el||el.disabled||!g?.aspiration||el.form!==e.target.form)return;
    el.value=g.aspiration;el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();
  });
  var measureDrafts=new Map();
  function manualGoal(id){
    if(!G.ok||!sameGrowthUser(X.ME))return null;
    return G.goals.find(function(g){return g.id===id&&g.owner===X.ME&&g.status==='active'&&g.metric==='manual';});
  }
  function sameMeasure(a,b){
    return !!a&&!!b&&['id','owner','metric','status','current_value','unit','target_value','updated_at'].every(function(k){return a[k]===b[k];});
  }
  function measureNumber(text){
    var raw=String(text).trim().replace(',','.');
    if(!/^(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+)$/.test(raw))return null;
    var n=Number(raw);
    // Reject an entry that would silently round to a different decimal.
    var canonical=raw.replace(/^0+(?=[0-9])/,'').replace(/^[.]/,'0.');
    if(canonical.includes('.'))canonical=canonical.replace(/0+$/,'').replace(/[.]$/,'');
    if(n>10000000||!Number.isFinite(n))return null;
    return measureDecimal(n)===canonical?n:null;
  }
  function measureDecimal(n){
    var decimal=String(n);
    if(decimal.includes('e-')){
      var parts=decimal.split('e-');
      decimal='0.'+'0'.repeat(+parts[1]-1)+parts[0].replace('.','');
    }
    return decimal;
  }
  // Align decimal places before arithmetic; never round a draft to fit storage.
  function measureChange(a,b,subtract){
    var x=measureDecimal(a).split('.'),y=measureDecimal(b).split('.');
    var scale=Math.max((x[1]||'').length,(y[1]||'').length);
    function scaled(pair){return BigInt(pair[0]+(pair[1]||'').padEnd(scale,'0'));}
    var digits=String(subtract?scaled(x)-scaled(y):scaled(x)+scaled(y)).padStart(scale+1,'0');
    return scale?(digits.slice(0,-scale)+'.'+digits.slice(-scale)).replace(/0+$/,'').replace(/[.]$/,''):digits;
  }
  function measureTotal(d){
    var n=measureNumber(d.text);
    if(!d.add||n===null)return n;
    var old=+d.base.current_value;
    if(!Number.isFinite(old)||old<0||old>10000000)return null;
    return measureNumber(measureChange(old,n,false));
  }
  function measureHint(d){
    if(!d.text.trim())return d.add?'Сейчас: '+d.base.current_value+' из '+d.base.target_value+'. Укажи только прибавку.':'Укажи новое общее значение, не прибавку.';
    var n=measureTotal(d),old=+d.base.current_value;
    if(d.add&&n===null)return 'Проверь прибавку. Итог должен быть точным и не больше 10 000 000.';
    if(n===null)return 'Введи число от 0 до 10 000 000.';
    if(n===old)return 'Значение не изменилось.';
    return old+(d.add?' + '+measureNumber(d.text):'')+' → '+n+' из '+d.base.target_value+' '+d.base.unit+(n>=+d.base.target_value?' · Отметить цель достигнутой можно отдельно.':'');
  }
  // A goal entry shares the journal's write receipt, never its editing draft.
  var entries=new Map(),entryReceipt=null;
  function entryGoal(id){
    return sameGrowthUser(X.ME)&&G.ok&&G.goals.find(function(g){
      return g.id===id&&g.owner===X.ME&&g.status==='active'&&g.metric==='practice_minutes';
    });
  }
  function exerciseSource(g,d){
    if(!g||d.focus||!d.skill_name.trim()||!realDay(d.day)||d.day>T()||d.day<g.started_on)return null;
    return G.sessions.find(function(s){
      return s.owner===X.ME&&s.goal_id===g.id&&s.day>=g.started_on&&s.day<=d.day&&
        text(s.skill_name).trim().toLowerCase()===d.skill_name.trim().toLowerCase()&&text(s.focus).trim()&&s.focus.length<=1000;
    });
  }
  function exerciseChoice(g,d){
    var source=exerciseSource(g,d);if(!source)return '';
    return '<p class="growth-note">Из занятия за '+E(X.fmtDM(source.day))+'</p><p data-exercise-text>'+E(source.focus)+'</p>'+
      button('grEntryExercise','Повторить в этом занятии',source.id);
  }
  function entryPanel(g){
    var id=g.id,p=visiblePracticePending(),d=entries.get(id);
    if(p?.row.goal_id===id)return pendingPracticeForm(p);
    if(g.started_on>T())return '<p class="growth-note">Практика по цели начнётся '+E(X.dayWord(g.started_on))+'.</p>';
    var today=T(),minutes=G.sessions.reduce(function(sum,s){
      return s.owner===X.ME&&s.goal_id===id&&s.day===today?sum+Number(s.minutes):sum;
    },0);
    var fromHabits=periodGoal?.id===id&&periodGoal.source?.kind==='habitSearch';
    var recorded=minutes?'<p class="growth-note">Сегодня по цели уже записано: '+minutes+' мин</p>':'';
    if(fromHabits)recorded+='<p class="growth-note">Минуты практики не меняют счётчик привычки.</p>';
    if(!d||d.closed)return recorded+'<div class="growth-actions">'+button('grEntryOpen',d?(watches.get(d)===running?'Идёт отсчёт · открыть':'Продолжить запись'):'Записать практику',id)+'</div>';
    var kind='entry-'+E(id);
    return recorded+'<form class="growth-form" data-entry-goal="'+E(id)+'">'+
      field(kind,'skill_name','Навык',d.skill_name,{attrs:'required maxlength="120" placeholder="Например, вокал"'})+
      field(kind,'day','Дата занятия · с '+E(X.fmtDM(g.started_on)),d.day,{attrs:'type="date" min="'+E(g.started_on)+'" max="'+T()+'" required'})+
      practiceDuration(d,kind)+
      '<details class="day-fold growth-wide" data-entry-exercise'+((d.exerciseOpen??!!d.focus)?' open':'')+'><summary>Упражнение (необязательно)</summary>'+
      area(kind,'focus','Что тренировал',d.focus)+'<div data-exercise-choice>'+exerciseChoice(g,d)+'</div></details>'+
      area(kind,'result','Что получилось или что изменить (необязательно)',d.result)+
      '<div class="growth-actions growth-wide"><button type="submit" class="btn"'+(G.saving?' disabled':'')+'>Записать занятие</button>'+
      button('grEntryClose','Свернуть',id)+'</div></form>';
  }
  function entryInput(el){
    var form=el.closest?.('[data-entry-goal]');if(!form)return false;
    var id=form.dataset.entryGoal,d=entries.get(id),key=el.dataset.grField?.split(':')[1];
    if(d&&!d.closed&&!G.saving&&el.isConnected&&sameGrowthUser(X.ME)&&['skill_name','day','minutes','result','focus'].includes(key)&&d[key]!==el.value){
      d[key]=el.value;
      if(key==='minutes'||key==='day')refreshWatches();
      var choice=form.querySelector('[data-exercise-choice]');
      if(choice&&(key==='day'||key==='skill_name'||key==='focus'))choice.innerHTML=exerciseChoice(entryGoal(id),d);
    }
    return true;
  }
  function measurePanel(g){
    if(g.metric==='practice_minutes'&&g.status==='active'&&g.owner===X.ME&&UI.goal?.id!==g.id)return entryPanel(g);
    if(g.status!=='active'||g.metric!=='manual'||g.owner!==X.ME||UI.goal?.id===g.id)return '';
    var d=measureDrafts.get(g.id);
    if(!d)return '<div class="growth-actions">'+button('grMeasure','Записать результат',g.id)+'</div>';
    var stale=!sameMeasure(d.base,g);
    var note='';
    if(periodGoal?.id===g.id&&periodGoal.fromActivity&&periodDay===T()){
      var session=periodSessions(periodGoal.fromActivity,T(),g.id).find(function(s){return s.result?.trim();});
      if(session){
        var chars=Array.from(session.result.trim());
        note='<p class="growth-note measure-source">Из практики · '+E(X.fmtDM(session.day))+': '+
          E(chars.slice(0,140).join(''))+(chars.length>140?'…':'')+'</p>';
      }
      note+=periodDoneNote(g);
      var marks=periodGoalHabits([g],periodGoal.fromActivity,T()).get(g.id);
      if(marks)note+='<p class="growth-note" data-measure-habits>'+(periodGoal.fromActivity>periodStart(T())?'После дня замера · ':'')+
        habitActivityText(marks)+'. Отметки не прибавляются к результату.</p>';
    }
    return '<div class="goal-measure">'+note+(stale?'':button('grMeasureMode',d.add?'Ввести общий итог':'Ввести прибавку',g.id,'link'))+
      '<label><span class="gl">'+(d.add?'Прибавка':'Новый итог')+' · '+E(d.base.unit)+'</span>'+
      '<input class="fld" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" id="measure-'+E(g.id)+'" data-measure="'+E(g.id)+'" value="'+E(d.text)+'"'+(G.saving||stale?' disabled':'')+'></label>'+
      '<p class="growth-note" role="status">'+(stale?'Цель изменилась. Проверь новое значение и открой замер заново.':E(measureHint(d)))+'</p>'+
      '<div class="growth-actions">'+(stale?'':button('grMeasureSave','Сохранить итог',g.id,'btn'))+button('grMeasureClose','Закрыть',g.id)+'</div></div>';
  }
  async function writeMeasure(base,value,undo){
    var user=G.user,epoch=G.epoch,id=base.id,token={};
    if(G.saving||!sameGrowthUser(user,epoch))return;
    if(!sameMeasure(base,manualGoal(id))||UI.goal?.id===id){
      X.toast('Цель изменилась или открыта в редакторе. Проверь её перед записью.');return;
    }
    G.saving=token;X.render();
    try{
      var request=sb.from('growth_goals').update({current_value:value}).eq('id',id).eq('owner',user)
        .eq('status','active').eq('metric','manual').eq('unit',base.unit).eq('target_value',base.target_value).eq('current_value',base.current_value);
      if(base.updated_at)request=request.eq('updated_at',base.updated_at);
      var saved=await q(request.select().maybeSingle());
      if(!sameGrowthUser(user,epoch))return;
      if(!saved||saved.owner!==user||saved.id!==id||+saved.current_value!==value){
        await refreshAfterWrite(user,epoch);
        if(sameGrowthUser(user,epoch))X.toast('Цель уже изменилась. Проверь актуальный результат.');
        return;
      }
      G.goals=G.goals.map(function(g){return g.id===id?saved:g;});
      journal=null;
      if(!undo)measureDrafts.delete(id);
      if(historyPanel?.id===id){historyPanel=null;showHistory(id);}
      X.toast(undo?'Прежнее значение восстановлено. Исправление останется в истории.':'Результат: '+value+' из '+saved.target_value+' '+saved.unit,
        undo?null:function(){if(sameGrowthUser(user,epoch))return writeMeasure(saved,+base.current_value,true);});
    }catch(error){
      if(!sameGrowthUser(user,epoch))return;
      await refreshAfterWrite(user,epoch);
      if(!sameGrowthUser(user,epoch))return;
      var actual=manualGoal(id);
      if(actual&&actual.unit===base.unit&&+actual.current_value===value){
        if(!undo)measureDrafts.delete(id);
        X.toast('После проверки в цели: '+value+' из '+actual.target_value+' '+actual.unit);
      }else X.toast('Не удалось подтвердить запись. Проверь значение перед повтором.');
    }finally{
      if(G.saving===token){G.saving=false;X.render();}
    }
  }
  function unfinishedEntry(id){
    var d=entries.get(id);
    return !!d&&(watches.has(d)||!!d.minutes||!!d.result||!!d.focus||d.skill_name!==d.initialSkill||d.day!==T());
  }
  function reconcilePractice(){
    if(!running)return;
    entries.forEach(function(d,id){
      if(watches.get(d)!==running)return;
      var g=entryGoal(id);
      if(!g||g.started_on>T())pauseWatch(running);
    });
  }
  function hiddenEntryNote(g){
    if(g.status==='active'||!unfinishedEntry(g.id))return '';
    return '<p class="growth-note">Занятие не записано. В «Практике» можно продолжить без цели или вернуть цель в работу до перезагрузки.</p>';
  }
  // Update only direct task links. Never submit the rest of a possibly stale goal editor.
  async function linkInbox(goal,items,source,restore){
    var user=G.user,epoch=G.epoch,token={},id=goal.id,undo=Array.isArray(restore);
    if(!G.ok||G.saving||!sameGrowthUser(goal.owner)||goal.status!=='active')return false;
    var before=(goal.link_task_ids||[]).slice(),ids=items.map(function(t){return t.id;});
    var after=undo?restore:before.concat(ids);
    if(!ids.length||after.length>20||new Set(after).size!==after.length)return false;
    G.saving=token;
    try{
      if(!undo){
        var journal=source?.journalCheck;
        var [rows,record]=await Promise.all([
          q(sb.from('tasks').select('id,owner,title,action_revision,done,archived_at,status,assignee,list_id,due_date')
            .eq('owner',user).in('id',ids)),
          journal?q(sb.from('daily_checkins').select('next_step').eq('owner',user).eq('day',journal.day).maybeSingle()):null
        ]);
        if(!sameGrowthUser(user,epoch)||X.UI.sheet!==source)return false;
        if(journal&&(items.length!==1||text(record?.next_step).trim()!==items[0].title||!journalLinkCurrent(journal,X.D.tasks.find(function(row){return row.id===journal.id;})))){
          X.toast('Шаг изменился. Проверь связь заново.');return false;
        }
        if(!items.every(function(t){return rows.some(function(r){
          return r.id===t.id&&r.title===t.title&&r.owner===user&&!r.done&&!r.archived_at&&!r.assignee&&!r.list_id&&(journal?(r.due_date||null)===(t.due_date||null):!r.due_date)&&
            !['pending','declined','archived'].includes(r.status)&&(r.action_revision||null)===(t.action_revision||null);
        });})){
          X.toast(journal?'Задача изменилась. Обнови её перед привязкой.':'Состав входящих изменился. Обнови задачи перед привязкой.');return false;
        }
      }
      var request=sb.from('growth_goals').update({link_task_ids:after}).eq('id',id).eq('owner',user)
        .eq('status','active').eq('link_task_ids','{'+before.join(',')+'}');
      if(goal.updated_at)request=request.eq('updated_at',goal.updated_at);
      var saved=await q(request.select().maybeSingle());
      if(!sameGrowthUser(user,epoch))return false;
      if(!saved||saved.owner!==user||saved.id!==id||JSON.stringify(saved.link_task_ids)!==JSON.stringify(after)){
        await refreshAfterWrite(user,epoch);
        if(sameGrowthUser(user,epoch))X.toast('Цель изменилась. Проверь связи заново.');
        return false;
      }
      G.goals=G.goals.map(function(g){return g.id===id?saved:g;});
      X.toast(undo?'Новые связи отменены':'Связано с целью «'+saved.title+'»: '+ids.length,undo?null:function(){
        if(sameGrowthUser(user,epoch))return linkInbox(saved,items,null,before);
      });
      return true;
    }catch(error){
      if(!sameGrowthUser(user,epoch))return false;
      await refreshAfterWrite(user,epoch);
      if(!sameGrowthUser(user,epoch))return false;
      var actual=G.ok&&G.goals.find(function(g){return g.id===id;});
      var confirmed=!!actual&&JSON.stringify(actual.link_task_ids)===JSON.stringify(after);
      X.toast(confirmed?'Связи подтверждены после проверки.':'Не удалось подтвердить связи. Проверь цель перед повтором.');
      return confirmed;
    }finally{if(G.saving===token){G.saving=false;X.render();}}
  }
  async function changeGoalState(goal,next,undo){
    if(G.saving||!G.ok||!sameGrowthUser(goal.owner)||!Object.hasOwn(STATUS,next)||goal.status===next)return;
    var user=currentUser(),epoch=G.epoch,token={},id=goal.id;
    if(goal.status==='active'){
      if(visiblePracticePending()?.row.goal_id===id){
        X.toast('Сначала проверь отправку занятия в разделе «Практика».');return;
      }
      if(unfinishedEntry(id)){
        var question=next==='paused'?'Приостановить цель?':next==='achieved'?'Отметить цель достигнутой?':'Убрать цель в архив?';
        if(!confirm(question+' Занятие не записано. До перезагрузки можно продолжить без цели в «Практике» или вернуть цель в работу.'+
          (watches.get(entries.get(id))===running?' Секундомер встанет на паузу.':'')))return;
      }
    }
    G.saving=token;X.render();
    try{
      var request=sb.from('growth_goals').update({status:next}).eq('id',id).eq('owner',user).eq('status',goal.status);
      if(goal.updated_at)request=request.eq('updated_at',goal.updated_at);
      var saved=await q(request.select().maybeSingle());
      if(!sameGrowthUser(user,epoch))return;
      if(!saved||saved.owner!==user||saved.id!==id||saved.status!==next){
        await refreshAfterWrite(user,epoch);
        if(sameGrowthUser(user,epoch))X.toast('Статус уже изменился или цель обновлена. Проверь карточку цели.');
        return;
      }
      G.goals=G.goals.map(function(g){return g.id===id?saved:g;});
      reconcilePractice();
      X.toast((undo?'Статус восстановлен: ':'Цель: ')+STATUS[next],undo?null:function(){
        if(sameGrowthUser(user,epoch))return changeGoalState(saved,goal.status,true);
      });
    }catch(error){
      if(!sameGrowthUser(user,epoch))return;
      await refreshAfterWrite(user,epoch);
      if(!sameGrowthUser(user,epoch))return;
      var actual=G.ok&&G.goals.find(function(g){return g.id===id;});
      X.toast(actual?'После проверки: '+STATUS[actual.status]+'.':'Не удалось проверить статус. Обнови цели перед повтором.');
    }finally{if(G.saving===token){G.saving=false;X.render();}}
  }
  function pastTarget(g){
    return g.owner===X.ME&&g.status==='active'&&realDay(g.due_day)&&g.due_day<T();
  }
  function targetLabel(day){
    return day?X.fmtDM(day)+(day.slice(0,4)===T().slice(0,4)?'':' '+day.slice(0,4)):'без даты';
  }
  function targetPreview(g,day){
    if(!g||!realDay(day)||day<T()||day<g.started_on)return '';
    var ids=new Set(taskIds(g)),late=[],missing=0;
    X.D.tasks.forEach(function(t){
      if(!ids.has(t.id)||!personalAction(t)||t.done||X.hiddenTask(t))return;
      if(!t.due_date)missing++;
      else if(t.due_date>day)late.push(t);
    });
    late.sort(function(a,b){return a.due_date.localeCompare(b.due_date);});
    if(!late.length&&!missing)return '';
    return '<p class="growth-note">После выбранной даты в плане: '+late.length+(missing?' · без дня: '+missing:'')+'</p>'+
      late.slice(0,3).map(function(t){return '<p class="growth-note">'+E(targetLabel(t.due_date))+' · '+E(t.title)+
        (t.deadline_date?' · срок: '+E(targetLabel(t.deadline_date)):'')+'</p>';}).join('')+
      (late.length>3?'<p class="growth-note">Ещё: '+(late.length-3)+'</p>':'');
  }
  function targetReview(g){
    if(!periodGoal||periodGoal.source||periodGoal.id!==g.id)return '';
    var d=periodGoal.target,near=approachingTarget(g),route=periodGoal.targetRoute;
    if(route){
      if(near&&route.target===g.due_day&&route.day===T())return goalWeek(g,projectStages(g),route);
      delete periodGoal.targetRoute;
    }
    if(!pastTarget(g)&&!near)return '';
    if(near&&(!d||d.old!==g.due_day||d.version!==g.updated_at)){
      var rows=weekItems(g,projectStages(g)),after=rows.filter(r=>r.after).length,free=rows.filter(r=>!r.task.due_date).length;
      function link(key,label,n){
        return n?'<button type="button" class="link" data-a="grTargetTasks" data-v="'+key+'" data-id="'+E(g.id)+'" data-target="'+E(g.due_day)+'">'+label+' · '+n+'</button>':'';
      }
      return button('grTargetToggle','Ориентир: '+E(targetLabel(g.due_day))+' · Пересмотреть',g.id)+
        (after||free?'<div class="growth-actions">'+link('after','После ориентира',after)+link('free','Без дня',free)+'</div>':'');
    }

    if(!d||d.old!==g.due_day||d.version!==g.updated_at){
      d=periodGoal.target={old:g.due_day,version:g.updated_at,day:''};
    }
    var locked=G.saving?' disabled':'';
    return '<section class="goal-target-review"><b>'+(near?'Ориентир: ':'Ориентир прошёл · ')+E(targetLabel(g.due_day))+'</b>'+
      '<p class="growth-note">Это дата цели. План и крайние сроки задач не изменятся.</p>'+
      '<label>Новая дата<input class="fld" type="date" id="gr-target-day" min="'+(realDay(g.started_on)&&g.started_on>T()?g.started_on:T())+'" value="'+E(d.day)+'"'+locked+'></label>'+
      '<div data-target-preview role="status">'+targetPreview(g,d.day)+'</div>'+
      '<div class="growth-actions"><button type="button" class="btn" data-a="grTargetDate" data-v="save"'+
      (locked||(!realDay(d.day)||d.day<T()||d.day<g.started_on||d.day===d.old?' disabled':''))+'>Сохранить дату</button>'+
      '<button type="button" class="btn2" data-a="grTargetDate" data-v="clear"'+locked+'>Убрать дату</button>'+(near?button('grTargetToggle','Отмена',g.id):'')+'</div></section>';
  }
  async function changeTargetDate(g,day,undo){
    if(G.saving||!G.ok||!sameGrowthUser(g.owner)||g.status!=='active')return;
    if(!undo&&(!pastTarget(g)&&!approachingTarget(g)||day===g.due_day||day!==null&&(!realDay(day)||day<T()||day<g.started_on)))return;
    var user=currentUser(),epoch=G.epoch,token={},id=g.id;
    G.saving=token;X.render();
    try{
      var request=sb.from('growth_goals').update({due_day:day}).eq('id',id).eq('owner',user).eq('status','active');
      request=g.due_day==null?request.is('due_day',null):request.eq('due_day',g.due_day);
      request=g.updated_at?request.eq('updated_at',g.updated_at):request.is('updated_at',null);
      var saved=await q(request.select().maybeSingle());
      if(!sameGrowthUser(user,epoch))return;
      if(!saved||saved.owner!==user||saved.id!==id||saved.due_day!==day){
        await refreshAfterWrite(user,epoch);
        if(sameGrowthUser(user,epoch))X.toast('Цель уже изменилась. Проверь актуальную дату.');
        return;
      }
      G.goals=G.goals.map(function(item){return item.id===id?saved:item;});
      if(periodGoal?.id===id)delete periodGoal.target;
      X.toast((undo?'Дата восстановлена: ':'Ориентир: ')+targetLabel(day),undo?null:function(){
        if(sameGrowthUser(user,epoch))return changeTargetDate(saved,g.due_day,true);
      });
    }catch(error){
      if(!sameGrowthUser(user,epoch))return;
      await refreshAfterWrite(user,epoch);
      if(!sameGrowthUser(user,epoch))return;
      var actual=G.ok&&G.goals.find(function(item){return item.id===id;});
      X.toast(actual?'После проверки: '+targetLabel(actual.due_day)+'.':'Не удалось проверить дату. Обнови цели.');
    }finally{
      if(G.saving===token){
        G.saving=false;X.render();
        if(periodGoal?.id===id&&UI.tab==='goals'){
          var target=document.querySelector('#gr-target-day,[data-a="grTargetToggle"]')||document.querySelector('[data-a="grPeriodBack"]');
          target?.focus({preventScroll:true});
        }
      }
    }
  }
  function readyResult(g){
    return g.owner===X.ME&&g.status==='active'&&+g.target_value>0&&Number.isFinite(+g.current_value)&&+g.current_value>=+g.target_value;
  }
  function resultStatus(g){
    if(g.owner!==X.ME||g.status!=='active'||!(+g.target_value>0)||!Number.isFinite(+g.current_value))return '';
    if(readyResult(g))return '<div class="growth-note goal-result">Показатель достигнут. '+
      (g.metric==='practice_minutes'?'Время практики набрано. Получается то, чему учишься?':'Проверь, получен ли сам результат.')+'</div>'+
      '<div class="growth-actions">'+button('grGoalState','Цель достигнута',g.id+':achieved')+'</div>';
    var left=+g.current_value>=0&&+g.target_value<=10000000?measureChange(+g.target_value,+g.current_value,true):g.target_value-g.current_value;
    return '<div class="growth-note goal-result">Осталось ('+E(g.unit)+'): '+E(String(left).replace('.',','))+'</div>';
  }
  function goalStepNotes(shown){
    var direct=new Map(),projects=new Map(),groups=new Map(),notes=new Map(),today=T();
    var visible=new Set(X.D.lists.filter(function(l){return l.owner===X.ME&&!l.hidden;}).map(function(l){return l.id;}));
    function bind(map,id,g){
      if(!map.has(id))map.set(id,new Set());
      map.get(id).add(g);
    }
    shown.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active'||g.metric!=='manual')return;
      (g.link_task_ids||[]).forEach(function(id){bind(direct,id,g);});
      (g.link_list_ids||[]).forEach(function(id){if(visible.has(id))bind(projects,id,g);});
    });
    if(!direct.size&&!projects.size)return notes;
    stepProgressRows(today,function(t){return direct.has(t.id)||projects.has(t.list_id);}).forEach(function(r){
      var goals=new Set([...(direct.get(r.task.id)||[]),...(projects.get(r.task.list_id)||[])]);
      goals.forEach(function(g){
        if(!groups.has(g))groups.set(g,[]);
        groups.get(g).push(r);
      });
    });
    groups.forEach(function(rows,g){
      var previous=document.getElementById('goal-card-'+g.id)?.querySelector('.goal-marks');
      var key=G.epoch+':'+today,same=previous?.dataset.key===key;
      var count=rows.reduce(function(n,r){return n+r.marked.length;},0),size=5;
      var start=same?Math.min(+previous.dataset.start||0,Math.floor((count-1)/size)*size):0;
      var end=Math.min(start+size,count),offset=0,body='';
      rows.some(function(r){
        var from=offset;offset+=r.marked.length;
        if(offset>start)body+='<strong>'+E(r.task.title)+'</strong><ul>'+
          r.marked.slice(Math.max(0,start-from),end-from).map(function(s){return '<li>'+E(s.t)+'</li>';}).join('')+'</ul>';
        return offset>=end;
      });
      notes.set(g,'<details class="day-fold goal-marks" data-key="'+E(key)+'" data-start="'+start+'"'+(same&&previous.open?' open':'')+'><summary>Шаги за сегодня · '+count+'</summary>'+
        '<p class="growth-note">Отметки шагов не меняют показатель цели.</p>'+
        (count>size?'<p tabindex="-1" class="growth-note mark-range">'+(start+1===end?'Шаг '+end:'Шаги '+(start+1)+'–'+end)+' из '+count+'</p>':'')+body+
        (count>size?'<div class="growth-actions">'+(start?button('grMarksBack','Назад',g.id):'')+(end<count?button('grMarksNext','Дальше',g.id):'')+'</div>':'')+'</details>');
    });
    return notes;
  }
  function pageMarks(id,delta){
    var g=manualGoal(id),card=document.getElementById('goal-card-'+id),panel=card?.querySelector('.goal-marks');
    if(!g||!panel?.open||panel.dataset.key!==G.epoch+':'+T()||G.saving)return;
    panel.dataset.start=Math.max(0,+panel.dataset.start+delta);
    var html=goalStepNotes([g]).get(g);
    if(html)panel.outerHTML=html;else panel.remove();
    var anchor=card.querySelector('.mark-range')||card.querySelector('.goal-marks summary')||card;
    anchor.focus({preventScroll:true});anchor.scrollIntoView?.({block:'nearest'});
  }
  function goalCard(g,hit,decisions,marks){
    var dateReview=targetReview(g);
    var value=+g.current_value||0,target=+g.target_value||1,percent=Math.max(0,Math.min(100,value/target*100));
    return '<article class="growth-card" tabindex="-1" id="goal-card-'+E(g.id)+'"><div class="meta"><span>'+E(areaOf(g))+'</span><span>'+E(STATUS[g.status]||g.status)+'</span></div><h2>'+E(g.title)+'</h2>'+goalSearchLink(g,hit)+intention(g)+'<div class="growth-number">'+E(value)+' <span class="muted">из '+E(target)+' '+E(g.unit)+'</span></div><progress class="growth-meter" max="100" value="'+percent+'" aria-label="Прогресс цели: '+E(g.title)+'">'+Math.floor(percent)+'%</progress>'+resultStatus(g)+
      dateReview+hiddenEntryNote(g)+(marks||'')+measurePanel(g)+periodHistory(g)+periodTaskList(g)+periodHabitEvidence(g)+periodPractice(g)+(g.due_day&&!dateReview?'<div class="growth-note">Ориентир: '+E(targetLabel(g.due_day))+(g.due_day<T()&&g.status==='active'?' · можно пересмотреть срок':'')+'</div>':'')+(g.note?'<p>'+E(g.note).replace(/\n/g,'<br>')+'</p>':'')+goalLinks(g,decisions||X.habitDecisions(X.D.habits))+(periodGoal&&!periodGoal.source?'':historyView(g))+'<div class="growth-actions">'+button('grGoalEdit','Изменить',g.id)+(periodGoal&&!periodGoal.source?'':button('grHistory',historyPanel?.id!==g.id?'История':historyPanel.error?'Повторить загрузку':'Скрыть историю',g.id))+(g.status==='active'?button('grGoalState','Приостановить цель',g.id+':paused')+(readyResult(g)?'':button('grGoalState','Достигнута',g.id+':achieved')):g.status==='paused'||g.status==='achieved'?button('grGoalState','Вернуть в работу',g.id+':active'):'')+(g.status!=='archived'?button('grGoalState','В архив',g.id+':archived'):button('grGoalState','Вернуть в работу',g.id+':active'))+'</div></article>';
  }
  var goalSearch='',goalLimit=6,goalTarget='',withoutStep=false,nearOnly=false,readyOnly=false;
  var compareActions=false,actionLimit=6,actionDuration='all';
  function revealGoal(id){
    compareActions=false;actionLimit=6;actionDuration='all';
    periodGoal=null;goalSearch='';goalLimit=6;goalTarget=id||'';withoutStep=false;nearOnly=false;readyOnly=false;
  }
  function visibleGoals(){
    return G.goals.filter(function(g){return (UI.showArchived||g.status!=='archived')&&(!areaFilter||areaOf(g)===areaFilter);});
  }
  function goalSearchIndex(){
    var shared=new Set((X.D.members||[]).map(function(m){return m.list_id;}));
    var lists=new Map(),tasks=new Map(),byList=new Map(),habits=new Map();
    X.D.lists.forEach(function(l){
      if(l.owner===X.ME&&!l.hidden&&!shared.has(l.id))lists.set(l.id,l.name);
    });
    X.D.tasks.forEach(function(t){
      if(!personalAction(t)||t.list_id&&!lists.has(t.list_id))return;
      tasks.set(t.id,t);
      if(!t.list_id)return;
      if(!byList.has(t.list_id))byList.set(t.list_id,[]);
      byList.get(t.list_id).push(t);
    });
    X.D.habits.forEach(function(h){if(h.owner===X.ME&&!h.finished)habits.set(h.id,h);});
    return {lists:lists,tasks:tasks,byList:byList,habits:habits};
  }
  function goalSearchHit(g,query,index){
    if(!query||g.owner!==X.ME)return null;
    var projects=g.link_list_ids||[],base={title:g.title,details:[g.aspiration,g.note,areaOf(g)].join(' ')};
    var stages=projects.map(function(id){return index.lists.get(id);}).join(' ');
    if(DAYPLAN.match({title:g.title,details:base.details+' '+stages},query))return {kind:'goal'};
    // Each remaining word must belong to one linked action, not several unrelated tasks.
    var rest=query.split(/\s+/).filter(function(word){return !DAYPLAN.match(base,word);}).join(' ');
    var seen=new Set();
    function taskHit(t){
      if(!t||seen.has(t.id))return null;
      seen.add(t.id);
      var stage=projects.includes(t.list_id)?index.lists.get(t.list_id):'';
      var source={title:t.title,details:stage};
      var step=DAYPLAN.match(source,rest)?null:(t.subs||[]).find(function(s){
        return s?.t&&DAYPLAN.match({title:t.title,details:stage,subs:[s]},rest);
      });
      if(step===undefined)return null;
      return {kind:'task',id:t.id,step:step,rev:t.action_revision||'',label:'Задача: '+t.title+(t.done?' · выполнено':'')};
    }
    var hit;
    for(var id of g.link_task_ids||[]){hit=taskHit(index.tasks.get(id));if(hit)return hit;}
    for(var habitId of g.link_habit_ids||[]){
      var h=index.habits.get(habitId);
      if(h&&DAYPLAN.match({title:h.name},rest))return {kind:'habit',id:h.id,label:'Привычка: '+h.name+(h.paused?' · на паузе':'')};
    }
    for(var project of projects){
      for(var t of index.byList.get(project)||[]){hit=taskHit(t);if(hit)return hit;}
    }
    return null;
  }
  function goalSearchLink(g,hit){
    if(!hit?.id)return '';
    var step=hit.step?'<span class="step-hit" data-hit="'+E(hit.step.id||'')+'" data-rev="'+E(hit.rev)+'">'+
      (hit.step.done?'Шаг выполнен: ':'Шаг: ')+E(hit.step.t)+'</span>':'';
    return '<div class="goal-stages"><button type="button" class="btn2" data-a="grSearchOpen" data-v="'+E(g.id)+'" data-id="'+E(hit.id)+'" data-kind="'+hit.kind+'"'+(G.saving?' disabled':'')+'><span>Совпадение</span>'+E(hit.label)+step+'</button></div>';
  }
  function comparedActions(rows,index){
    var groups=new Map();
    rows.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active')return;
      var stage=(g.link_list_ids||[]).find(function(id){return index.byList.get(id)?.some(function(t){return !t.done;});});
      var options=(stage?index.byList.get(stage):(g.link_task_ids||[]).map(function(id){return index.tasks.get(id);})).filter(function(t){return t&&!t.done;});
      var saved=goalChoices.get(g.id);
      var chosen=saved&&saved.day===T()&&saved.stage===stage&&options.find(function(t){return t.id===saved.id;});
      var t=chosen||(options.length&&stageAction({open:options}));
      if(!t)return;
      if(!groups.has(t.id))groups.set(t.id,{task:t,goals:[],stage:stage});
      groups.get(t.id).goals.push(g);
    });
    return Array.from(groups.values());
  }
  function comparedMinutes(t){
    var step=DAYPLAN.firstIncomplete(t);
    return step?DAYPLAN.stepMinutes?.(step):DAYPLAN.minutes(t.estimate_min,1);
  }
  function weekFits(t,slot){
    var n=comparedMinutes(t);
    return !!n&&slot?.ready.has(t.id)&&X.personalPlanTask?.(t)&&(slot.budget==null||n<=slot.budget);
  }
  function comparedChoice(t,slot){
    if(!slot?.ready.has(t.id))return '';
    if(slot.selected===t.id)return 'clear';
    var n=comparedMinutes(t);
    return slot.budget==null||n&&n<=slot.budget?'pick':'';
  }
  function comparedStart(t,goals,slot){
    var g=goals[0];
    if(!t.due_date&&X.personalPlanTask?.(t))return '<button type="button" class="btn2" data-a="moveOpen" data-v="goalAction" data-goal="'+E(g.id)+'" data-id="'+E(t.id)+
      '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-step="'+E(DAYPLAN.firstIncomplete(t)?.id||'')+'"'+
      (goals.length===1?' data-target="'+E(g.due_day||'')+'"':'')+'>Выбрать день</button>';
    var choice=comparedChoice(t,slot);
    if(!choice)return '';
    return '<button type="button" class="btn2" data-a="grActionNext" data-v="'+choice+'" data-goal="'+E(g.id)+'" data-id="'+E(t.id)+
      '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-step="'+E(DAYPLAN.firstIncomplete(t)?.id||'')+'">'+
      (choice==='pick'?'Начать с этого сегодня':'Вернуть автовыбор')+'</button>';
  }
  var actionClock='',actionWindowKey='';
  function windowKey(slot){return slot?JSON.stringify([slot.budget,slot.selected,Array.from(slot.ready)]):'';}
  function refreshGoalWeeks(root,force){
    var clock=T()+X.nowHM(),slot;
    root.querySelectorAll('.goal-week [data-a="grWeekToggle"]').forEach(function(toggle){
      var id=toggle.dataset.v,state=goalWeeks.get(id);
      if(!state?.clock||!force&&state.clock===clock)return;
      if(slot===undefined)slot=X.goalActionWindow?.();
      state.clock=clock;
      if(state.day===T()&&state.window===windowKey(slot))return;
      var g=G.goals.find(function(item){return item.id===id&&item.owner===X.ME;});
      if(!g)return;
      var box=toggle.closest('.goal-week'),active=document.activeElement;
      var restore=box.contains(active)?active.dataset:null;
      box.outerHTML=goalWeek(g,projectStages(g));
      if(!restore)return;
      var fresh=document.getElementById('goal-card-'+id)?.querySelector('.goal-week');
      var target=Array.from(fresh?.querySelectorAll('button')||[]).find(function(b){
        return b.dataset.a===restore.a&&b.dataset.v===restore.v&&b.dataset.id===restore.id;
      });
      (target||fresh?.querySelector('[aria-pressed="true"]')||fresh?.querySelector('button'))?.focus({preventScroll:true});
    });
  }
  function refreshActionWindow(force){
    if(UI.tab==='review'||UI.tab==='checkin')refreshDecisionWindow(force);
    if(UI.tab==='checkin')refreshGentleWindow(force);
    var root=document.getElementById('gr-goal-list');
    if(root&&UI.tab==='goals'&&goalWeeks.size)refreshGoalWeeks(root,force);
    if(!compareActions||!root||UI.tab!=='goals'||periodGoal||!force&&actionClock===T()+X.nowHM())return;
    actionClock=T()+X.nowHM();
    if(windowKey(X.goalActionWindow?.())===actionWindowKey)return;
    var restore=captureComparison();
    updateGoalList();
    restore?.();
  }
  function captureComparison(){
    if(!compareActions||UI.tab!=='goals'||periodGoal||X.UI.view!=='growth')return;
    var root=document.getElementById('gr-goal-list'),bar=root?.querySelector('[data-action-duration]');
    if(!bar)return;
    var left=bar.scrollLeft,epoch=G.epoch,mode=actionDuration;
    var el=document.activeElement,active=root.contains(el)&&el.matches('button,summary')?el:null;
    var key=active?.closest('article')?.dataset.key;
    var expanded=new Set(Array.from(root.querySelectorAll('#gr-actions details[open]'),function(d){return d.closest('article').dataset.key;}));
    return function(){
      if(G.epoch!==epoch||actionDuration!==mode||!compareActions||UI.tab!=='goals'||X.UI.view!=='growth')return;
      var list=document.getElementById('gr-goal-list'),strip=list?.querySelector('[data-action-duration]');
      if(!strip)return;
      strip.scrollLeft=left;
      list.querySelectorAll('#gr-actions details').forEach(function(d){
        if(expanded.has(d.closest('article').dataset.key))d.open=true;
      });
      if(!active||X.UI.sheet)return;
      var row=key&&Array.from(list.querySelectorAll('#gr-actions article')).find(function(a){return a.dataset.key===key;});
      var match=active.matches('summary')?row?.querySelector('summary'):Array.from((row||list).querySelectorAll('button')).find(function(b){
        return b.dataset.a===active.dataset.a&&b.dataset.v===active.dataset.v&&b.dataset.id===active.dataset.id;
      });
      (match||row?.querySelector('[data-a="grOpenHabit"],[data-a="grOpenTask"]')||strip.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
    };
  }
  function comparedHabitProgress(row,hasReview){
    var h=row.habit,week=X.habitEvidence(h),text='';
    if(week.days){
      text=X.fmtDM(week.start)+' — '+X.fmtDM(week.end)+' · дней с отметками: '+week.marked;
      if(week.unknown)text+=' · нет данных за '+week.unknown+' дн.';
      else if(week.days<7)text+=' · дней наблюдения: '+week.days;
      else{
        var before=X.habitEvidence(h,X.addDays(week.start,-7),X.addDays(week.start,-1));
        if(before.days===7&&!before.unknown)text+=' · за предыдущие 7 дней: '+before.marked;
      }
    }
    return (text?'<p class="growth-note">'+E(text)+'</p>':'')+
      (!hasReview&&row.state.plus&&row.goals.length===1?X.resumeHabit(h,row.goals[0]):'');
  }
  function comparedHabits(rows,index){
    var groups=new Map(),day=T();
    rows.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active')return;
      new Set(g.link_habit_ids||[]).forEach(function(id){
        var habit=index.habits.get(id);
        if(!habit)return;
        if(!groups.has(id))groups.set(id,{habit:habit,state:X.habitToday(habit,day),goals:[]});
        groups.get(id).goals.push(g);
      });
    });
    // Keep a completed habit in place, including at the page boundary.
    return Array.from(groups.values()).filter(function(row){return !row.state.status;});
  }
  function actionComparison(rows,index,decisions){
    var actions=comparedActions(rows,index),habits=comparedHabits(rows,index),regular=actionDuration==='habits';
    if(!actions.length&&!habits.length&&!regular)return '<p class="growth-empty" role="status">Нет открытых задач или привычек на сегодня. Проверь поиск и отбор целей.</p>';
    var slot=X.goalActionWindow?.(),now=actionDuration==='now';
    actionClock=T()+X.nowHM();actionWindowKey=windowKey(slot);
    var controls='<div class="chipsrow" data-action-duration role="group" aria-label="Отбор действий">'+
      [['all','Все'],['now','Из плана сейчас'],['habits','Привычки сегодня · '+habits.length],['5','До 5 мин'],['15','До 15 мин'],['30','До 30 мин'],['unknown','Без оценки']].map(function(pair){
        var on=actionDuration===pair[0];
        return '<button type="button" class="fchip'+(on?' on':'')+'" data-a="grActionDuration" data-v="'+pair[0]+'" aria-pressed="'+on+'">'+pair[1]+'</button>';
      }).join('')+'</div>';
    if(now)controls+='<p class="growth-note">'+(slot?.budget===0?'Всё доступное время отведено на отдых.':
      slot?.budget==null?'Из плана на сегодня, без будущих встреч. Лимит времени не задан.':
      'Из плана на сегодня, без будущих встреч. По оценке — до '+slot.budget+' мин.')+'</p>';
    if(regular)actions=habits;
    else if(actionDuration==='all')actions=actions.concat(habits);
    else actions=actions.filter(function(row){
      var n=comparedMinutes(row.task);
      if(now)return slot?.ready.has(row.task.id)&&(slot.budget==null||n&&n<=slot.budget);
      return actionDuration==='unknown'?!n:n&&n<=Number(actionDuration);
    });
    if(!actions.length)return controls+'<p class="growth-empty" role="status">'+(regular?'На сегодня у этих целей нет привычек по расписанию.':now?'Сейчас нет подходящих действий. Остальные доступны в разделе «Все».':'Нет действий с такой оценкой. Выбери другую длительность.')+'</p>';
    var shown=actions.slice(0,actionLimit);
    return controls+'<p class="growth-note" role="status">'+(regular?'Привычки на сегодня без повторов.':'По одной задаче на цель.'+(actionDuration==='all'?' Также показаны привычки на сегодня.':'')+' Общие действия показаны один раз.')+' Показано '+shown.length+' из '+actions.length+'.</p>'+
      '<div class="growth-grid" id="gr-actions">'+shown.map(function(row){
        var t=row.task,step=t&&DAYPLAN.firstIncomplete(t),goals=row.goals;
        function link(g){return button('grActionGoal','К цели: '+E(g.title),g.id,'link');}
        var links=goals.slice(0,2).map(link).join('')+
          (goals.length>2?'<details><summary>Ещё целей: '+(goals.length-2)+'</summary><div class="goal-choice">'+goals.slice(2).map(link).join('')+'</div></details>':'');
        if(row.habit){
          var review=X.goalHabitReview(row.habit,goals),decision=decisions.get(row.habit.id);
          return '<article class="goal-stages" data-key="habit:'+E(row.habit.id)+'"><b>Привычка</b>'+
            goalHabit(goals[0],row.habit.id,decision)+comparedHabitProgress(row,review||decision)+review+'<div class="goal-choice">'+links+'</div></article>';
        }
        return '<article class="goal-stages" data-key="task:'+E(t.id)+'"><button type="button" class="btn2" data-a="grOpenTask" data-v="'+E(t.id)+'"><b>'+E(step?step.t:t.title)+'</b>'+
          (step?'<span>Задача: '+E(t.title)+'</span>':'')+(step&&!DAYPLAN.stepMinutes?.(step)?'<span>Шаг без оценки</span>':'')+'<span>'+E(actionTiming(t))+'</span></button>'+
          '<div class="goal-choice">'+comparedStart(t,goals,slot)+goalDoneButton(t,goals[0],row.stage?{id:row.stage}:null)+links+'</div></article>';
      }).join('')+'</div>'+(shown.length<actions.length?button('grActionsMore','Ещё '+Math.min(6,actions.length-shown.length)):'');
  }
  function goalList(rows){
    var query=goalSearch.trim(),hits=new Map(),decisions=X.habitDecisions(X.D.habits);
    if(query){
      var searchIndex=goalSearchIndex();
      rows=rows.filter(function(g){
        var hit=goalSearchHit(g,query,searchIndex);
        if(hit)hits.set(g.id,hit);
        return !!hit;
      });
    }
    var near=rows.filter(approachingTarget),filter='',ready=rows.filter(readyResult);
    if(!compareActions&&!nearOnly&&!withoutStep&&(ready.length||readyOnly)){
      filter='<div class="growth-actions"><button type="button" class="fchip'+(readyOnly?' on':'')+'" data-a="grReadyResults" aria-pressed="'+readyOnly+'">'+
        (readyOnly?'✓ ':'')+'Показатель достигнут · '+ready.length+'</button></div>';
      if(readyOnly){
        rows=ready;
        if(!rows.length)return filter+'<p class="growth-empty" role="status">'+(query?'По этому запросу нет целей для проверки.':'В этом разделе больше нет целей для проверки.')+'</p>';
      }
    }
    if(!readyOnly&&(compareActions||rows.filter(function(g){return g.status==='active'&&g.owner===X.ME;}).length>1)){
      filter+='<div class="growth-actions"><button type="button" class="fchip" data-a="grCompareActions" aria-pressed="'+compareActions+'">'+(compareActions?'Вернуться к целям':'Сравнить действия')+'</button></div>';
    }
    if(!readyOnly&&(near.length||nearOnly)){
      filter+='<div class="growth-actions"><button type="button" class="fchip'+(nearOnly?' on':'')+'" data-a="grNearTargets" aria-pressed="'+nearOnly+'">'+
        (nearOnly?'✓ ':'')+'Ориентир в ближайшие 7 дней · '+near.length+'</button></div>';
      if(nearOnly){
        rows=near.sort(function(a,b){return a.due_day.localeCompare(b.due_day);});
        if(!rows.length)return filter+'<p class="growth-empty" role="status">В этом отборе нет активных целей с ориентиром на ближайшие 7 дней.</p>';
      }
    }
    if(compareActions)return filter+actionComparison(rows,searchIndex||goalSearchIndex(),decisions);
    var gaps=readyOnly?[]:goalsWithoutStep(rows);
    if(gaps.length||withoutStep){
      filter+='<div class="growth-actions"><button type="button" class="fchip'+(withoutStep?' on':'')+'" data-a="grWithoutStep" aria-pressed="'+withoutStep+'">'+
        (withoutStep?'✓ ':'')+'Без шага · '+gaps.length+'</button></div>';
      if(withoutStep){
        rows=gaps;
        filter+='<p class="growth-note">Активные цели без открытой личной задачи в видимых списках и без действующей привычки. Учитываются и задачи проектов.</p>';
        if(!rows.length)return filter+'<p class="growth-empty" role="status">'+(query?'По этому запросу таких целей нет.':'В этом разделе нет целей без шага.')+'</p>';
      }
    }
    if(!rows.length)return '<div class="growth-empty" role="status">'+(query?'Ничего не найдено. Измени запрос или очисти поиск.':areaFilter?'В этом направлении пока нет целей.':'Начни с одного результата — например, спеть песню без подсказок.')+'</div>';
    var index=goalTarget?rows.findIndex(function(g){return g.id===goalTarget;}):-1;
    if(index>=6)rows.unshift(rows.splice(index,1)[0]);
    var shown=rows.slice(0,goalLimit),notes=goalStepNotes(shown);
    return filter+(query||rows.length>6?'<p class="growth-note" role="status">Показано '+shown.length+' из '+rows.length+'</p>':'')+
      '<div class="growth-grid">'+shown.map(function(g){return goalCard(g,hits.get(g.id),decisions,notes.get(g));}).join('')+'</div>'+
      (shown.length<rows.length?button('grGoalsMore','Ещё '+Math.min(6,rows.length-shown.length)):'');
  }
  function updateGoalList(){
    var list=document.getElementById('gr-goal-list');
    if(list)list.innerHTML=periodGoal?focusedPeriodGoal():goalList(visibleGoals());
  }
  function goalsView(){
    if(periodGoal)return '<div id="gr-goal-list">'+focusedPeriodGoal()+'</div>';
    var controls=areaControls(),goals=visibleGoals();
    var draft=UI.goal,editing=goalHasInput(draft);
    return controls+'<div class="growth-actions goal-toolbar">'+
      (G.goalPending?'':button('grToForm',editing?'К черновику':'+ Новая цель',null,'btn'))+
      button('grArchive',UI.showArchived?'Скрыть архив':'Архив')+'</div>'+
      (G.goalPending?pendingGoalForm(G.goalPending):'')+
      (goals.length>6||goalSearch||goals.some(function(g){return g.link_task_ids?.length||g.link_habit_ids?.length||g.link_list_ids?.length;})?'<label><span class="gl">Найти цель</span><input type="search" class="fld" id="gr-goal-search" placeholder="Цель, проект, задача, шаг или привычка" value="'+E(goalSearch)+'" maxlength="160" autocomplete="off"></label>':'')+
      '<div id="gr-goal-list">'+goalList(goals)+'</div>'+
      (G.goalPending?'':goalForm())+'<div class="growth-actions">'+button('grAsk','Помощник: выбрать следующий шаг')+'</div>';
  }
  function pendingPracticeForm(p){
    var r=p.row,g=G.goals.find(function(goal){return goal.id===r.goal_id;});
    return '<form class="growth-card growth-form" data-gr-form="practice" data-practice-pending="'+E(p.id)+'"><h2 class="growth-wide">Проверить запись практики</h2>'+
      '<div class="growth-wide"><b>'+E(r.skill_name)+'</b><p>'+E(X.fmtDM(r.day))+' · '+r.minutes+' мин'+(g?' · '+E(g.title):'')+'</p>'+
      (r.focus?'<p>'+E(r.focus)+'</p>':'')+(r.result?'<p>'+E(r.result)+'</p>':'')+'</div>'+
      '<p class="growth-note growth-wide">Сначала проверь прошлую отправку. Если записи ещё нет, приложение повторит её с теми же данными. После подтверждения можно исправить запись или добавить новое занятие.</p>'+
      '<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+(G.saving?'Проверяю…':'Проверить и при необходимости повторить')+'</button></div></form>';
  }
  // Timers belong to drafts, never to rows sent to the server.
  var watches=new WeakMap(),running=null,watchTick=null,lastWatch=null;
  function elapsed(w){
    var delta=w===running?Date.now()-w.start:0;
    return delta<0?NaN:w.ms+delta;
  }
  function pauseWatch(w){
    if(w&&running===w){w.ms=elapsed(w);running=null;clearTimeout(watchTick);}
  }
  function watchTime(ms){
    var s=Math.floor(ms/1000);
    return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  }
  function tickWatch(){
    clearTimeout(watchTick);
    if(!running)return;
    watchTick=setTimeout(function(){
      var el=document.querySelector('[data-running-watch]');
      if(!el||!running)return;
      var ms=elapsed(running);
      if(!Number.isFinite(ms)||ms>=241*60000||running.day!==T()){
        pauseWatch(running);refreshWatches();refreshTodayPractice();return;
      }
      el.textContent=watchTime(ms);tickWatch();
    },1000);
  }
  function watchControls(d){
    var w=watches.get(d),today=d.day===T();
    if(!w)return today&&!d.minutes?button('grWatch','Засечь время','start','chip'):'';
    today=today&&w.day===d.day;
    var ms=elapsed(w),n=Math.floor(ms/60000),ok=Number.isFinite(ms)&&n<=240;
    if(!today||d.minutes||!ok)pauseWatch(w);
    var live=w===running;
    var note=!ok?'Проверь время и укажи минуты вручную.':!today?'Секундомер только для сегодняшнего занятия.':d.minutes?
      'Оставлены введённые минуты. Для замены очисти поле.':live?'Пауза — вручную. При перезагрузке отсчёт пропадёт.':
      n?'Учитываются только полные минуты.':'Пока меньше минуты.';
    return '<strong role="timer"'+(live?' data-running-watch':'')+'>'+(ok?watchTime(ms):'—')+'</strong> '+
      (live?'Идёт отсчёт':'На паузе')+'<div class="growth-actions">'+
      (live?button('grWatch','Пауза занятия','pause'):((today&&ok&&!d.minutes?
        button('grWatch','Продолжить занятие','start')+(n?button('grWatch','Вставить '+n+' мин','use','btn'):''):'')+
        button('grWatch','Сбросить','reset')))+'</div><div class="growth-note">'+note+'</div>';
  }
  function refreshWatches(){
    document.querySelectorAll('[data-practice-watch]').forEach(function(box){
      var id=box.closest('[data-entry-goal]')?.dataset.entryGoal,d=id?entries.get(id):UI.practice;
      if(d)box.innerHTML=watchControls(d);
    });
    entries.forEach(function(d,id){
      if(!d.closed)return;
      var btn=document.getElementById('goal-card-'+id)?.querySelector('[data-a="grEntryOpen"]');
      if(btn)btn.textContent=watches.get(d)===running?'Идёт отсчёт · открыть':'Продолжить запись';
    });
    tickWatch();
  }
  function watchAction(action,unused,el){
    var form=el?.closest('[data-entry-goal],[data-gr-form="practice"]'),id=form?.dataset.entryGoal;
    var d=id?entries.get(id):UI.practice,w=watches.get(d);
    if(!form?.isConnected||!d||d.closed||d.id||G.saving||!sameGrowthUser(X.ME)||visiblePracticePending()||id&&!entryGoal(id))return;
    var input=form.querySelector('input[type="number"]');
    if(action==='pause')pauseWatch(w);
    else if(action==='reset'&&w&&w!==running)watches.delete(d);
    else if(!d.minutes&&!input.value&&d.day===T()&&(!w||w.day===d.day)){
      if(action==='start'&&w!==running){
        if(running){pauseWatch(running);X.toast('Предыдущий секундомер на паузе.');}
        if(!w){w={ms:0,day:d.day};watches.set(d,w);}
        w.start=Date.now();running=lastWatch=w;
      }else if(action==='use'&&w&&w!==running){
        var n=Math.floor(w.ms/60000);
        if(!(n>=1&&n<=240))return;
        input.value=d.minutes=String(n);watches.delete(d);input.focus({preventScroll:true});
      }
    }
    refreshWatches();
  }
  function currentPractice(){
    var w=lastWatch;
    if(!w||!sameGrowthUser(X.ME)||!G.ok||w.day!==T())return null;
    if(UI.practice&&watches.get(UI.practice)===w)return {draft:UI.practice};
    if(held.practice&&watches.get(held.practice)===w)return {draft:held.practice,editing:true};
    for(var pair of entries){
      if(watches.get(pair[1])!==w)continue;
      var g=entryGoal(pair[0]);
      if(g&&g.started_on<=T())return {draft:pair[1],goal:g,editing:UI.goal?.id===g.id};
    }
    return null;
  }
  function todayPractice(){
    var p=currentPractice();
    if(!p||p.draft.minutes||p.draft.day!==T())return '';
    var ms=elapsed(lastWatch),ok=Number.isFinite(ms)&&ms<241*60000;
    if(!ok)pauseWatch(lastWatch);
    var live=running===lastWatch;
    if(live)tickWatch();
    var name=p.draft.skill_name.trim()||p.goal?.title||'Практика';
    return '<section class="today-practice" aria-label="Текущее занятие"><div><b>'+E(name)+'</b>'+
      '<div>'+(ok?(live?'Идёт занятие':'На паузе')+' · <strong role="timer"'+(live?' data-running-watch':'')+'>'+watchTime(ms)+'</strong>':'Проверь время занятия')+'</div></div>'+
      '<div class="growth-actions">'+(ok?button('grTodayWatch',live?'Пауза':'Продолжить',live?'pause':'resume'):'')+
      button('grTodayWatch',visiblePracticePending()?'К отправке':p.editing?'К редактору':'К занятию','open')+'</div></section>';
  }
  function refreshTodayPractice(){
    var card=document.querySelector('.today-practice');
    if(card)card.outerHTML=todayPractice();
  }
  function todayWatchAction(action,unused,el){
    var p=currentPractice(),w=lastWatch;
    if(!el?.isConnected||!el.closest('.today-practice')||!p||G.saving||p.draft.minutes||p.draft.day!==T())return;
    if(action==='pause'||action==='resume'){
      if(action==='pause')pauseWatch(w);
      else if(!running&&Number.isFinite(w.ms)&&w.ms<241*60000){w.start=Date.now();running=w;}
      refreshTodayPractice();
      document.querySelector('.today-practice button')?.focus({preventScroll:true});return;
    }
    if(action!=='open')return;
    leaveJournalStep();periodGoal=null;
    var pending=visiblePracticePending(),goal=!pending&&p.goal;
    if(goal&&!p.editing){
      p.draft.closed=false;
      periodGoal={id:goal.id,source:{kind:'practice',restore:function(){A.go('tasks');return true;}}};
    }
    UI.tab=goal?'goals':'skills';A.go('growth');
    if(pending){X.toast('Сначала проверь предыдущую отправку.');return;}
    if(p.editing){
      focusEntry(goal?'goal':'practice');X.toast('Заверши или отмени правку, чтобы вернуться к занятию.');return;
    }
    var box=goal?document.getElementById('goal-card-'+goal.id):document.querySelector('[data-gr-form="practice"]');
    var target=box?.querySelector('[data-practice-watch] button');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  }
  function practiceDuration(d,kind){
    var input=field(kind||'practice','minutes','Сколько минут занимался',d.minutes,{attrs:'type="number" inputmode="numeric" min="1" max="240" step="1" required'});
    if(d.id)return input;
    var amounts=Array.from(new Set([5,15,30,d.sample?.minutes])).filter(function(n){return Number.isInteger(n)&&n>=1&&n<=240;}).sort(function(a,b){return a-b;});
    var controls=watchControls(d);if(running&&watches.get(d)===running)tickWatch();
    return '<div>'+input+'<div class="growth-actions practice-minutes" role="group" aria-label="Указать фактические минуты">'+
      amounts.map(function(n){return button('grPracticeMinutes',n+' мин',n,'chip');}).join('')+'</div><div data-practice-watch>'+controls+'</div></div>';
  }
  function recentPractice(d){
    if(!d||d.sample||d.detached||practiceHasInput(d))return [];
    var goals=new Map(activeGoals().map(function(g){return [g.id,g];}));
    var seen=new Set(),rows=[];
    for(var s of G.sessions){
      if(s.owner!==X.ME||s.day>T()||!s.skill_name?.trim()||d.goal_id&&d.goal_id!==s.goal_id)continue;
      var goal=goals.get(s.goal_id);
      if(s.goal_id&&(!goal||goal.owner!==X.ME||goal.started_on>T()))continue;
      var key=JSON.stringify([s.goal_id||'',s.skill_name.trim().replace(/\s+/g,' ').toLowerCase().replace(/ё/g,'е')]);
      if(seen.has(key))continue;
      seen.add(key);
      rows.push({id:s.id,label:s.skill_name+' · '+X.dayWord(s.day)+(goal?' · '+goal.title:'')});
      if(rows.length===3)break;
    }
    return rows;
  }
  function recentPracticeView(d){
    var rows=recentPractice(d);
    if(!rows.length)return '';
    return '<details class="growth-wide practice-recent"'+(d.recentOpen?' open':'')+'><summary>Из недавних занятий · '+rows.length+'</summary>'+
      rows.map(function(row){return button('grRecentPractice',E(row.label),row.id);}).join('')+'</details>';
  }
  function sampleSource(d){
    var sample=d?.sample;
    if(!sample||d.id||d.skill_name!==sample.base.skill_name||d.goal_id!==sample.base.goal_id)return null;
    return G.sessions.find(function(s){
      return s.id===sample.id&&s.owner===X.ME&&s.day===sample.day&&s.day<=d.day&&s.day<=T()&&
        s.skill_name===sample.base.skill_name&&s.goal_id===sample.goal&&s.result?.trim()&&s.result.length<=1000;
    });
  }
  function sampleExercise(d){
    var sample=d.sample;
    if(sample.applied&&sample.applied===d.focus)return button('grSampleUndo','Вернуть прежнее упражнение',sample.id);
    var s=sampleSource(d);
    if(!s||s.result===d.focus||d.focus&&d.focus!==sample.base.focus)return '';
    return '<details class="practice-recent" data-sample-note'+(sample.noteOpen?' open':'')+'><summary>Заметка за '+E(X.fmtDM(s.day))+'</summary>'+
      '<p data-sample-result>'+E(s.result)+'</p>'+button('grSampleExercise','Взять как упражнение',s.id)+'</details>';
  }
  function sampleNotice(d){
    if(!d.sample)return '';
    return '<div class="growth-note growth-wide">По образцу от '+E(X.fmtDM(d.sample.day))+'. Укажи фактическое время и свой результат.'+
      (d.sample.skippedGoal?' Прежняя цель недоступна или неактивна. Выбери другую или оставь без цели.':'')+'</div>';
  }
  function unfinishedPractice(p){
    var buttons=[];
    entries.forEach(function(d,id){
      var g=entryGoal(id);
      if(!g||!unfinishedEntry(id)||p?.row.goal_id===id)return;
      var status=watches.get(d)===running?'идёт отсчёт':d.minutes?d.minutes+' мин':'черновик';
      buttons.push(button('grEntryResume',E(g.title)+' · '+(realDay(d.day)?E(X.dayWord(d.day)):'без даты')+' · '+E(status),id));
    });
    if(!buttons.length)return '';
    return '<section class="growth-card" id="gr-entry-drafts"><b>Незавершённые занятия · '+buttons.length+'</b>'+
      '<p class="growth-note">Только в этой вкладке. В итогах пока не учтены.'+(p?' Сначала проверь предыдущую отправку.':'')+'</p>'+
      '<div class="growth-actions">'+buttons.join('')+'</div></section>';
  }
  function practiceView(){var d=UI.practice||(UI.practice=emptyPractice()),p=visiblePracticePending(),week=G.sessions.filter(function(s){return s.day>=X.addDays(T(),-6)&&s.day<=T();}),mins=week.reduce(function(n,s){return n+Number(s.minutes);},0);
    var form=p?pendingPracticeForm(p):'<form class="growth-card growth-form" data-gr-form="practice"><h2 class="growth-wide">'+(d.id?'Исправить запись практики':'Записать реальную практику')+'</h2>'+draftNotice('practice')+sampleNotice(d)+recentPracticeView(d)+
      (d.detached?'<div class="growth-wide">'+button('grEntryRestore','Вернуть черновик к цели',d.detached.id,'link')+'</div>':'')+field('practice','skill_name','Навык',d.skill_name,{attrs:'required maxlength="120" placeholder="Вокал, монтаж, язык…"'})+select('practice','goal_id','Связанная цель',d.goal_id,goalOptions(d.goal_id))+field('practice','day','Дата занятия',d.day,{attrs:'type="date" max="'+T()+'" required'})+practiceDuration(d)+area('practice','focus','Что именно отрабатывал',d.focus)+
      (d.sample?'<div class="growth-wide" id="gr-sample-exercise">'+sampleExercise(d)+'</div>':'')+area('practice','result','Что получилось и что пробовать дальше',d.result)+goalTextPanel(d,true)+'<div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving?' disabled':'')+'>'+(d.id?'Сохранить исправление':'Записать занятие')+'</button>'+(d.id?button('grPracticeClear','Отменить редактирование'):d.sample?button('grPracticeDiscardSample','Отменить образец'):'')+'</div><div class="growth-note growth-wide">Записывай фактическое время, не запланированное. Короткое занятие тоже учитывается; отдых не обнуляет накопленную практику.</div></form>';
    var unlinked=Array.from(entries.values()).filter(function(d){return unfinishedEntry(d.goal_id)&&!entryGoal(d.goal_id);}).map(function(d){
      var goal=G.goals.find(function(g){return g.id===d.goal_id&&g.owner===X.ME;});
      return '<div class="growth-card" data-unlinked-entry><b>Цель недоступна для записи · черновик не отправлен</b>'+
        (goal?'<p>'+E(goal.title)+'</p>':'')+'<p>'+E(d.skill_name)+' · '+E(d.day)+(d.minutes?' · '+E(d.minutes)+' мин':'')+'</p>'+
        (d.focus?'<p>'+E(d.focus)+'</p>':'')+(d.result?'<p>'+E(d.result)+'</p>':'')+
        (p?'<p>Сначала проверь предыдущую отправку.</p>':button('grEntryDetach','Продолжить без цели',d.goal_id))+'</div>';
    }).join('');
    return unlinked+unfinishedPractice(p)+'<p class="growth-note" id="gr-practice-range">Вся практика · '+E(X.fmtDM(X.addDays(T(),-6)))+' — '+E(X.fmtDM(T()))+', включая сегодня</p><div class="growth-stats"><div class="growth-stat"><b>'+mins+'</b><span>'+X.plural(mins,'минута','минуты','минут')+' практики</span></div><div class="growth-stat"><b>'+week.length+'</b><span>'+X.plural(week.length,'занятие','занятия','занятий')+' за 7 дней</span></div></div>'+form+'<h2>Занятия за 90 дней</h2>'+
      (G.sessions.length>10||practiceSearch?'<label><span class="gl">Найти занятие</span><input type="search" class="fld" id="gr-practice-search" placeholder="Навык, цель, заметка или 15.12" value="'+E(practiceSearch)+'" maxlength="160" autocomplete="off"></label>':'')+
      '<div id="gr-practice-list">'+practiceList(p)+'</div>';
  }
  var practiceSearch='',practiceLimit=10,practiceMenus=new Set();
  function practiceMatch(term,goals){
    function norm(value){return String(value||'').toLowerCase().replace(/ё/g,'е');}
    var words=norm(term).split(/\s+/),today=T(),yesterday=X.addDays(today,-1);
    return function(s){
      var text=norm([s.skill_name,s.focus,s.result,goals.get(s.goal_id)?.title].join(' '));
      var date=s.day.slice(8)+'.'+s.day.slice(5,7);
      return words.every(function(word){
        if(/^\d{1,2}\.\d{2}(?:\.\d{4})?$/.test(word)){
          var full=word.replace(/^(\d)\./,'0$1.');
          return full===date||full===date+'.'+s.day.slice(0,4);
        }
        if(/^\d{4}-\d{2}-\d{2}$/.test(word))return s.day===word;
        if(word==='сегодня'||word==='вчера')return s.day===(word==='сегодня'?today:yesterday);
        return text.includes(word);
      });
    };
  }
  function canPlanPractice(s,g){
    return !!(s&&g&&s.owner===X.ME&&s.goal_id===g.id&&s.day<=T()&&g.owner===X.ME&&g.status==='active'&&
      (s.focus?.trim()||s.result?.trim())&&window.CYCLE?.stepFromPractice&&window.SITENAV?.captureReturn);
  }
  function practiceActions(s,goal){
    var next=canPlanPractice(s,goal)?button('grLogStep','Наметить шаг',s.id):'';
    return '<div class="practice-actions">'+next+button('grPracticeSample','По образцу',s.id)+
      '<details data-practice-menu="'+E(s.id)+'"'+(practiceMenus.has(s.id)?' open':'')+'>'+
      '<summary aria-label="Ещё: '+E(s.skill_name)+' · '+E(X.fmtDM(s.day))+'">Ещё</summary>'+
      '<div class="growth-actions">'+button('grPracticeEdit','Исправить',s.id)+button('grPracticeDelete','Удалить запись',s.id,'btn2 warn')+'</div></details></div>';
  }
  function practiceList(p){
    var goals=new Map(G.goals.map(function(g){return [g.id,g];}));
    var term=practiceSearch.trim().toLowerCase();
    var rows=term?G.sessions.filter(practiceMatch(term,goals)):G.sessions;
    if(!rows.length)return '<div class="growth-empty" role="status">'+(term?'Ничего не найдено. Измени запрос или очисти поиск.':'За последние 90 дней занятий пока не записано. Это отсутствие данных, а не оценка твоих навыков.')+'</div>';
    var shown=rows.slice(0,practiceLimit);
    var summary='';
    if(term){
      var days=new Set(),minutes=0,notes=0;
      rows.forEach(function(s){days.add(s.day);minutes+=Number(s.minutes);if(s.result?.trim())notes++;});
      summary=' · '+minutes+' мин · '+days.size+' '+X.plural(days.size,'день','дня','дней')+' · с заметкой: '+notes;
    }
    return (term||rows.length>10?'<p class="growth-note" role="status">'+
      (term?'Найдено: '+rows.length+summary+(shown.length<rows.length?' · показано: '+shown.length:''):'Показано '+shown.length+' из '+rows.length)+'</p>':'')+
      '<div class="growth-grid">'+shown.map(function(s){
        var goal=goals.get(s.goal_id);
        return '<article class="growth-card growth-log" data-log-id="'+E(s.id)+'" data-log-goal="'+E(s.goal_id||'')+'"><div class="meta">'+E(X.dayWord(s.day))+' · '+s.minutes+' мин'+(goal?' · '+E(goal.title):'')+'</div><b>'+E(s.skill_name)+'</b>'+(s.focus?'<p>'+E(s.focus)+'</p>':'')+(s.result?'<p class="muted">'+E(s.result)+'</p>':'')+(p?'':practiceActions(s,goal))+'</article>';
      }).join('')+'</div>'+
      (shown.length<rows.length?button('grPracticeMore','Ещё '+Math.min(10,rows.length-shown.length)):'');
  }
  function focusPracticeRow(id,index){
    if(UI.tab!=='skills'||X.UI.view!=='growth'||X.UI.sheet)return;
    var rows=Array.from(document.querySelectorAll('#gr-practice-list [data-log-id]'));
    var row=id?rows.find(function(r){return r.dataset.logId===id;}):rows[index];
    var target=row||document.getElementById('gr-practice-search')||document.getElementById('gr-practice-skill_name');
    if(!target)return;
    if(row)target.tabIndex=-1;
    target.focus({preventScroll:true});target.scrollIntoView?.({block:'nearest'});
  }
  function updatePracticeList(){
    var list=document.getElementById('gr-practice-list');
    if(list)list.innerHTML=practiceList(visiblePracticePending());
  }
  var CHECKIN_LABELS={sleep_hours:'Сон, часов',energy:'Энергия',stress:'Напряжение',win:'Что получилось',obstacle:'Что помешало',next_step:'Следующий шаг'};
  function hasCheckinDrafts(){
    return sameGrowthUser(X.ME)&&Object.keys(UI.checkinDrafts).length>0;
  }
  function warnDraftLoss(event){
    if(!hasCheckinDrafts())return;
    event.preventDefault();event.returnValue=true;
  }
  function syncDraftGuard(){
    if(hasCheckinDrafts())window.addEventListener('beforeunload',warnDraftLoss);
    else window.removeEventListener('beforeunload',warnDraftLoss);
  }
  function rememberCheckin(){
    var d=UI.checkin;if(!d)return;
    if(Object.keys(UI.checkinDirty).length||UI.checkinConflict)UI.checkinDrafts[d.day]={values:Object.assign({},d),dirty:Object.assign({},UI.checkinDirty),conflict:UI.checkinConflict};
    else delete UI.checkinDrafts[d.day];
    syncDraftGuard();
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
    rememberCheckin();refreshCheckinActions();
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
  function savedCheckinToday(){
    if(!G.ok||G.saving||!sameGrowthUser(X.ME)||UI.checkin?.day!==T()||UI.checkinPhase||UI.checkinConflict||Object.keys(UI.checkinDirty).length)return null;
    return G.checkins.find(function(c){return c.day===T()&&c.owner===X.ME;});
  }
  function gentleChoice(c){
    return c&&(+c.energy===1||+c.energy===2||+c.stress>=4);
  }
  function gentleActions(c,hasBudget){
    if(!gentleChoice(c))return '';
    var preview=X.shortPlanPreview?.();if(!preview)return '';
    var facts=preview.failed?'Не удалось прочитать время на этом устройстве.':preview.capacity==null?'Время на день не задано.':
      'На дела: '+preview.capacity+' мин · резерв на отдых: '+preview.rest+' мин.';
    var hint='',choose='',review='',notes=[];
    if(preview.due)notes.push('Срок сегодня: '+preview.due);
    if(preview.late)notes.push('Срок прошёл: '+preview.late);
    if(preview.outside)notes.push('из них вне плана: '+preview.outside);
    if(preview.capacity>0&&preview.excess){
      notes.push('По оценкам не хватает минимум '+preview.excess+' мин');
      if(preview.unknown)notes.push('без оценки: '+preview.unknown);
      review=button('grCheckinLoad','Посмотреть нагрузку',c.day,'link');
    }else if(!preview.failed&&preview.capacity===0&&notes.length){
      review=button('grCheckinLoad','Сверить сроки без переноса',c.day,'link');
    }
    if(notes.length)facts+=' '+notes.join(' · ')+'.';
    if(preview.available){
      var windowText='Сейчас до '+preview.minutes+' мин'+(preview.until?' · свободен до '+E(preview.until):'')+'.';
      hint=windowText+' '+(preview.fit?'Есть шаг по оценке на '+preview.duration+' мин.':
        (preview.deadline?'Сначала дело со сроком. ':'')+(preview.duration==null?'Время шага не оценено.':'Шаг на '+preview.duration+' мин не помещается.'));
      choose=button('grShortPlan',preview.fit?'Посмотреть план на '+preview.minutes+' мин':preview.breakable?'Посмотреть, как разбить шаг':'Сверить план на сегодня',c.day);
    }
    return '<div data-gentle-plan="'+T()+X.nowHM()+'"><p>'+facts+'</p>'+(hint?'<p>'+hint+' Можно выбрать отдых. Даты не изменятся.</p>':'')+
      '<div class="growth-actions">'+choose+(hasBudget?'':button('grCheckinBudget','Время и отдых на сегодня',c.day))+review+'</div></div>';
  }
  function refreshGentleWindow(force){
    var box=document.querySelector('#gr-checkin-actions [data-gentle-plan]');
    if(!box||!force&&box.dataset.gentlePlan===T()+X.nowHM())return;
    var action=box.contains(document.activeElement)&&document.activeElement.dataset.a;
    var html=gentleActions(savedCheckinToday(),!!box.closest('#gr-checkin-actions')?.querySelector('[data-decision-today]'));
    if(!html){box.remove();return;}
    var template=document.createElement('template');template.innerHTML=html;
    var updated=template.content.firstElementChild;
    if(updated.innerHTML===box.innerHTML){box.dataset.gentlePlan=updated.dataset.gentlePlan;return;}
    box.replaceWith(updated);
    if(action){
      var next=document.querySelector('#gr-checkin-actions [data-gentle-plan]');
      (Array.from(next.querySelectorAll('button')).find(b=>b.dataset.a===action)||next.querySelector('button'))?.focus({preventScroll:true});
    }
  }
  function checkinActions(){
    var c=savedCheckinToday();if(!c)return '';
    var context={},step=text(c.next_step).trim()?decisionView(c,true,context):'';
    var gentle=gentleActions(c,context.todayBudget);
    return step||gentle?'<section class="growth-card"><h2>Что дальше сегодня</h2>'+step+gentle+'</section>':'';
  }
  function checkinDraftLinks(){
    var current=UI.tab==='checkin'?UI.checkin?.day:null;
    var days=Object.keys(UI.checkinDrafts).filter(function(day){return day!==current&&day<=T();}).sort().reverse();
    if(!days.length)return '';
    function link(day){return button('grCheckinDraft',day===T()?'Черновик за сегодня':E(targetLabel(day)),day);}
    return '<div id="gr-checkin-drafts" class="growth-note">Черновики состояния · '+days.length+
      '<div class="growth-actions">'+days.slice(0,2).map(link).join('')+'</div>'+
      (days.length>2?'<details><summary>Ещё даты · '+(days.length-2)+'</summary><div class="growth-actions">'+days.slice(2).map(link).join('')+'</div></details>':'')+'</div>';
  }
  function checkinDraftNotice(){
    return UI.checkinDrafts[UI.checkin?.day]?'Не сохранено. Черновик останется в этой вкладке до перезагрузки.':'';
  }
  function refreshCheckinActions(){
    refreshObstacleHistory();
    var notice=document.getElementById('gr-draft-status');
    if(notice&&notice.textContent!==checkinDraftNotice())notice.textContent=checkinDraftNotice();
    var choices=document.querySelector('[data-reflection-choices]');
    if(choices)choices.hidden=!blankTodayStep();
    document.querySelectorAll('[data-recap-step]').forEach(function(n){n.hidden=!!UI.checkin?.next_step;});
    var host=document.getElementById('gr-checkin-actions');
    if(host)host.innerHTML=checkinActions();
  }
  // Context belongs to the open form only, not to the check-in, history or task.
  var obstacleSource=null,obstacleOffers=new Map(),daysWithoutStep=false;
  function obstacleCurrent(ref){
    var row=G.checkins.find(function(c){return c.day===ref.day&&c.owner===X.ME;});
    return ref.today===T()&&sameGrowthUser(ref.owner,ref.epoch)&&G.ok&&row&&
      text(row.obstacle).trim()===ref.note&&!text(row.next_step).trim();
  }
  // Context is scoped to the current form. Never copy a journal note into today's record.
  var obstacleHistory=null;
  function obstacleMatches(d){
    if(!d||d.day!==T()||!G.ok||!sameGrowthUser(X.ME)||UI.checkinConflict||UI.checkinPhase)return [];
    var ref=obstacleSource?.form===d&&obstacleSource;
    var key=observationKey(d.obstacle)||ref&&obstacleCurrent(ref)&&observationKey(ref.note);
    if(!key||!/[\p{L}\p{N}]/u.test(key))return [];
    var from=X.addDays(d.day,-30);
    return G.checkins.filter(c=>c.owner===X.ME&&c.day>=from&&c.day<d.day&&realDay(c.day)&&
      observationKey(c.obstacle)===key&&text(c.next_step).trim()).sort((a,b)=>b.day.localeCompare(a.day));
  }
  function obstacleGroups(rows,grouped){
    var ratings=journalEffects(rows),groups=new Map();
    rows.forEach(function(c){
      var title=text(c.next_step).trim(),key=grouped?observationKey(title):c.day;
      if(!groups.has(key))groups.set(key,{title:title,day:c.day,answers:[],dates:[]});
      var g=groups.get(key),answer=ratings.get(c.day);
      if(answer)g.answers.push({day:c.day,value:answer});
      g.dates.push(c.day);
    });
    return Array.from(groups.values());
  }
  function obstacleHistoryView(d){
    var rows=obstacleMatches(d),s=obstacleHistory;
    if(!rows.length){obstacleHistory=null;return '';}
    var key=observationKey(rows[0].obstacle);
    if(!s||s.form!==d||s.key!==key||s.epoch!==G.epoch)s=obstacleHistory={form:d,key:key,epoch:G.epoch,limit:3,open:false};
    var toggle='<button type="button" class="link" data-a="grObstacleHistory" aria-expanded="'+s.open+'">'+
      (s.open?'Скрыть прежние шаги':'При такой же записи · дней с шагом: '+rows.length)+'</button>';
    if(!s.open)return toggle;
    var groups=obstacleGroups(rows,s.grouped),blank=blankTodayStep();
    var repeated=new Set(rows.map(c=>observationKey(c.next_step))).size<rows.length;
    var merge=repeated?'<button type="button" class="link" data-a="grObstacleHistory" data-v="group" aria-pressed="'+!!s.grouped+'">'+
      (s.grouped?'Показать по датам':'Объединить одинаковые шаги')+'</button>':'';
    s.offers=new Map();
    return toggle+'<p class="meta">За предыдущие 30 дней. Твои оценки шагов на этом устройстве не объясняют причину.</p>'+merge+
      groups.slice(0,s.limit).map(function(g){
        var last=g.answers[0],counts=new Map();
        g.answers.forEach(a=>counts.set(a.value,(counts.get(a.value)||0)+1));
        var facts=Array.from(counts,([value,n])=>effectLabels[value]+': '+n);
        if(g.dates.length>g.answers.length)facts.push('Без оценки: '+(g.dates.length-g.answers.length));
        var draft='';
        if(blank&&last?.value==='yes'&&g.title.length<=160){
          s.offers.set(g.day,JSON.stringify(g));
          draft=button('grObstacleRepeat','В черновик на сегодня',g.day,'link');
        }
        return '<div class="growth-note" data-obstacle-attempt="'+g.day+'" tabindex="-1"><b>'+E(g.title)+'</b>'+
          '<div class="meta">'+E(X.fmtDM(g.day))+(g.dates.length>1?' · записей: '+g.dates.length:'')+' · '+facts.join(' · ')+'</div>'+
          (last&&g.dates.length>1?'<div class="meta">Последняя оценённая запись · '+E(X.fmtDM(last.day))+': '+effectLabels[last.value]+'</div>':'')+
          (last?.value==='no'?'<div>Что попробовать иначе?</div>':last?.value==='part'?'<div>Какую часть стоит оставить?</div>':'')+draft+'</div>';
      }).join('')+(groups.length>s.limit?button('grObstacleHistory','Ещё шаги · '+Math.min(3,groups.length-s.limit),'more','link'):'');
  }
  function refreshObstacleHistory(){
    var box=document.getElementById('gr-obstacle-history');
    if(!box||UI.tab!=='checkin'||X.UI.view!=='growth')return;
    var html=obstacleHistoryView(UI.checkin);
    if(box._last!==html){box.innerHTML=html;box.hidden=!html;box._last=html;}
  }
  function obstaclePrompt(d){
    var ref=obstacleSource;
    if(!ref||ref.form!==d||d.day!==T())return '';
    var current=obstacleCurrent(ref),chars=Array.from(ref.note);
    return '<div class="growth-wide growth-note" data-obstacle-context>'+
      (current?'<b>Потребовало сил · '+E(X.fmtDM(ref.day))+'</b>'+
        (ref.day===T()?'':'<p>'+E(chars.slice(0,140).join(''))+(chars.length>140?'…':'')+'</p>')+
        '<p>Если это повторится, что можно упростить или отложить? Например, вместо целого урока разобрать одно упражнение.</p>':
        '<p role="status">Исходная запись изменилась. Сверь её в итогах.</p>')+
      button('grObstacleBack','К записи в итогах',null,'link next-toggle')+'</div>';
  }
  var reflection=null;
  function reflectionTask(r){
    if(!r||!G.ok||!sameGrowthUser(r.owner,r.epoch)||r.today!==T()||r.form!==UI.checkin||UI.tab!=='checkin')return null;
    var c=G.checkins.find(function(row){return row.day===r.day&&row.owner===r.owner;});
    var t=X.D.tasks.find(function(item){return item.id===r.task;});
    var ref=stepEffectRef(c,t);
    return ref&&ref.at===r.at&&t.title===r.title&&effectValue(ref)===r.answer?t:null;
  }
  function reflectionPrompt(d,field){
    var r=reflection;
    if(!r||r.form!==d||field!==r.field||d.day!==T())return '';
    var t=reflectionTask(r),options='';
    r.choices=[];
    if(t&&r.answer==='part'&&Array.isArray(t.subs)&&blankTodayStep()){
      t.subs.forEach(function(sub,index){
        var label=text(sub?.t).trim();
        if(label&&label.length<=160&&label!==t.title)r.choices.push({index:index,id:sub.id,label:label});
      });
      var items=r.choices.map(function(item,i){return button('grReflectPart',E(item.label),String(i));});
      if(items.length)options='<div data-reflection-choices><p>Можно взять одну подзадачу за основу. Она попадёт только в черновик.</p>'+
        '<div class="growth-actions">'+items.slice(0,3).join('')+'</div>'+
        (items.length>3?'<details><summary>Ещё подзадачи · '+(items.length-3)+'</summary><div class="growth-actions">'+items.slice(3).join('')+'</div></details>':'')+'</div>';
    }
    return '<div class="growth-wide growth-note" data-reflection>'+
      (t?'<b>'+E(X.fmtDM(r.day))+' · '+effectLabels[r.answer]+'</b><p>'+E(t.title)+'</p>'+options:
        '<p role="status">Шаг или оценка изменились. Сверь исходную запись.</p>')+
      button('grReflectBack','Назад к шагу',null,'link next-toggle')+'</div>';
  }
  function checkinPractice(d){
    if(!G.ok||!sameGrowthUser(X.ME)||UI.checkinConflict||UI.checkinPhase||!realDay(d.day)||d.day>T())return [];
    return G.sessions.filter(function(s){return s.owner===X.ME&&s.day===d.day;});
  }
  function practiceLine(s){
    var note=s.result?.trim();
    return s.skill_name+' · '+s.minutes+' мин'+(note?' — '+note:'');
  }
  var recapOpen=new WeakSet(),recapMore=new WeakSet();
  function practiceRecap(d){
    var rows=checkinPractice(d);if(!rows.length)return '';
    function renderRow(s){
      return '<div class="growth-card growth-log"><p class="cycle-practice-result" data-practice-line>'+E(practiceLine(s))+'</p>'+
        '<div class="growth-actions">'+button('grPracticeWin','В итог',s.id)+
        (s.result?.trim()&&s.result.trim().length<=1000?'<span data-recap-step'+(d.next_step?' hidden':'')+'>'+
          button('grPracticeNext','В следующий шаг',s.id)+'</span>':'')+'</div></div>';
    }
    return '<details class="growth-wide" data-practice-recap'+(recapOpen.has(d)?' open':'')+'><summary>Практика за день · '+
      rows.reduce(function(sum,s){return sum+Number(s.minutes);},0)+' мин</summary>'+
      rows.slice(0,3).map(renderRow).join('')+(rows.length>3?'<details data-recap-more'+(recapMore.has(d)?' open':'')+'><summary>Ещё · '+(rows.length-3)+'</summary>'+
      rows.slice(3).map(renderRow).join('')+'</details>':'')+'</details>';
  }
  function applyPracticeNote(field,key,el){
    var d=UI.checkin,user=X.ME,epoch=G.epoch;
    if(!d||G.saving||UI.tab!=='checkin'||X.UI.view!=='growth'||X.UI.sheet||!el?.isConnected||
       !el.closest('[data-practice-recap]')||el.dataset.v!==key)return;
    var s=checkinPractice(d).find(function(item){return item.id===key;});
    if(!s||el.closest('.growth-log')?.querySelector('[data-practice-line]')?.textContent!==practiceLine(s))return X.toast('Запись изменилась. Открой итог заново.');
    var step=field==='next_step',before=d[field]||'',line=step?s.result?.trim():practiceLine(s),day=d.day;
    if(step&&(before||!line||line.length>1000))return;
    if(('\n'+before.trim()+'\n').includes('\n'+line+'\n'))return X.toast('Эта запись уже в итоге.');
    var after=before+(before&&!before.endsWith('\n')?'\n':'')+line;
    if(after.length>1000)return X.toast('В итоге не хватает места. Сократи текст или добавь часть заметки вручную.');
    function apply(value){
      var input=document.getElementById('gr-checkin-'+field);
      if(!input||input.value!==(d[field]||''))return;
      setCheckinField(field,value);input.value=value;input.focus();input.setSelectionRange(value.length,value.length);
      return true;
    }
    if(!apply(after))return;
    X.toast(step?'Шаг в черновике. Задача не создана.':'Добавлено в черновик итога',function(){
      if(sameGrowthUser(user,epoch)&&UI.checkin===d&&d.day===day&&UI.tab==='checkin'&&!G.saving&&
         !UI.checkinPhase&&!UI.checkinConflict&&d[field]===after&&Object.hasOwn(UI.checkinDirty,field))apply(before);
    });
  }
  function checkinView(){
    var d=UI.checkin||(UI.checkin=emptyCheckin()),attempts=obstacleHistoryView(d);
    var notice=UI.checkinPhase==='loading'?'<p class="growth-note growth-wide" role="status">Читаю запись за этот день…</p>':UI.checkinPhase==='error'?'<p class="growth-note growth-wide" role="status">Не удалось прочитать прежнюю запись. '+button('grCheckinLookup','Повторить чтение')+'</p>':'';
    return '<div class="growth-health-hint">Короткая проверка состояния — чтобы подобрать нагрузку, а не поставить себе оценку. Все поля, кроме даты, необязательны.</div><form class="growth-card growth-form" data-gr-form="checkin">'+field('checkin','day','Дата',d.day,{attrs:'type="date" min="2000-01-01" max="'+T()+'" required'})+notice+checkinConflictView()+field('checkin','sleep_hours','Сон за ночь, часов',d.sleep_hours,{attrs:'type="number" min="0" max="24" step="any" placeholder="Если знаешь"'})+select('checkin','energy','Энергия по ощущениям',d.energy,[['','Не отмечать'],[1,'1 — очень мало'],[2,'2 — мало'],[3,'3 — средне'],[4,'4 — достаточно'],[5,'5 — много']])+select('checkin','stress','Напряжение по ощущениям',d.stress,[['','Не отмечать'],[1,'1 — спокойно'],[2,'2 — небольшое'],[3,'3 — среднее'],[4,'4 — сильное'],[5,'5 — очень сильное']])+practiceRecap(d)+reflectionPrompt(d,'win')+area('checkin','win','Что получилось или поддержало тебя',d.win)+reflectionPrompt(d,'obstacle')+area('checkin','obstacle','Что помешало или потребовало сил',d.obstacle)+obstaclePrompt(d)+'<div class="growth-wide" id="gr-obstacle-history"'+(attempts?'':' hidden')+'>'+attempts+'</div>'+reflectionPrompt(d,'next_step')+area('checkin','next_step','Один посильный следующий шаг',d.next_step)+'<div class="growth-wide" role="status" id="gr-draft-status">'+checkinDraftNotice()+'</div><div class="growth-actions growth-wide"><button class="btn" type="submit"'+(G.saving||UI.checkinPhase?' disabled':'')+'>Сохранить проверку дня</button>'+button('grCheckinToday','Сегодня')+'</div></form><div id="gr-checkin-actions">'+checkinActions()+'</div><div class="growth-note">Это личные наблюдения, не диагностика и не медицинские нормы. Приложение не обещает здоровье, спокойствие или внешние изменения по одной записи.</div>';
  }
  function reviewData(from){var start=from||X.addDays(T(),-6),cs=G.checkins.filter(function(c){return c.day>=start&&c.day<=T()&&CS.hasObservation(c);}),ss=G.sessions.filter(function(s){return s.day>=start&&s.day<=T();});function avg(k){var rows=cs.filter(function(c){return c[k]!=null&&String(c[k]).trim()!==''&&Number.isFinite(+c[k]);});return{value:rows.length?Math.round(rows.reduce(function(n,c){return n+ +c[k];},0)/rows.length*10)/10:null,count:rows.length};}return{start:start,checkins:cs,sessions:ss,minutes:ss.reduce(function(n,s){return n+Number(s.minutes);},0),sleep:avg('sleep_hours'),energy:avg('energy'),stress:avg('stress')};}
  function nextStep(r,prior){
    var p=remainingPlan();
    if(p&&p.capacity===0)return 'На сегодня нет времени для новых дел. Можно оставить шаг на другой день.';
    if(p&&p.known>p.capacity)return 'Сегодня план уже переполнен. Можно освободить время или оставить шаг без даты.';
    if((r.energy.value!=null&&r.energy.value<=2)||(r.stress.value!=null&&r.stress.value>=4))
      return 'По отметкам за этот период нагрузка могла быть высокой. Можно уменьшить план или выбрать отдых.';
    if(prior)return '';
    if(!activeGoals().length)return 'Выбери одно важное направление и сформулируй проверяемый результат.';
    if(!r.checkins.length)return 'Заполни короткую проверку дня: так будет проще выбрать посильную нагрузку.';
    if(!r.sessions.length&&activeGoals().some(function(g){return g.domain==='skills';}))return 'Выбери небольшое упражнение для навыка, затем запиши фактическую практику и результат.';
    if(activeGoals().some(function(g){return g.due_day&&g.due_day<T();}))return 'В разделе «Что изменилось» выбери «Ориентир прошёл». Можно уточнить дату цели, пересмотреть следующий шаг или оставить всё как есть.';
    return 'Посмотри, какое действие действительно продвигало цель. Повтори его, не добавляя лишнего.';
  }
  var period='week',journal=null;
  function periodStart(day){
    if(period==='month')return day.slice(0,8)+'01';
    if(period==='day')return day;
    return X.addDays(day,-((new Date(day+'T12:00:00').getDay()+6)%7));
  }
  var compareOpen=false,compareHabit='',comparePractice='';
  function comparisonSkillKey(s){
    return 'skill:'+String(s.skill_name||'').trim().toLowerCase().replace(/ё/g,'е');
  }
  function comparisonPractice(ranges){
    var goals=new Map(ownRows(G.goals,X.ME).map(g=>[g.id,g.title]));
    var skills=new Map(),links=new Map(),sessions=ownRows(G.sessions,X.ME).filter(s=>ranges.some(r=>s.day>=r.from&&s.day<=r.to));
    sessions.forEach(function(s){
      skills.set(comparisonSkillKey(s),String(s.skill_name||'').trim()||'Без названия');
      if(goals.has(s.goal_id))links.set('goal:'+s.goal_id,goals.get(s.goal_id));
    });
    if(!skills.has(comparePractice)&&!links.has(comparePractice))comparePractice='';
    function options(group,label){
      if(!group.size)return '';
      var seen=new Map();
      return '<optgroup label="'+label+'">'+Array.from(group).sort((a,b)=>a[1].localeCompare(b[1],'ru')).map(function(pair){
        var n=(seen.get(pair[1])||0)+1;seen.set(pair[1],n);
        return '<option value="'+E(pair[0])+'"'+(comparePractice===pair[0]?' selected':'')+'>'+E(pair[1])+(n>1?' ('+n+')':'')+'</option>';
      }).join('')+'</optgroup>';
    }
    var control=skills.size>1||links.size>1||(links.size&&sessions.some(s=>!goals.has(s.goal_id)))||comparePractice?
      '<label><span class="gl">Какую практику сравнить</span><select class="fld" id="gr-compare-practice"><option value="">Все занятия</option>'+
      options(skills,'Навык')+options(links,'Цель')+'</select></label>':'';
    return {control:control,rows:sessions.filter(s=>!comparePractice||comparePractice===comparisonSkillKey(s)||comparePractice==='goal:'+s.goal_id)};
  }
  function periodMarks(h,from,to){
    var days=[],amount=0;
    Object.keys(X.D.marks[h.id]||{}).forEach(function(day){
      if(day<from||day>to||!realDay(day))return;
      var n=Number(X.cnt(h,day));
      if(!Number.isSafeInteger(n)||n<=0)return;
      days.push(day);amount+=n;
    });
    return {days:days.sort(),amount:amount};
  }
  function periodDates(from,to,years){
    if(from.slice(0,4)!==to.slice(0,4))return X.fmtDM(from)+' '+from.slice(0,4)+' – '+X.fmtDM(to)+' '+to.slice(0,4);
    var label=from===to?X.fmtDM(from):from.slice(0,7)===to.slice(0,7)?Number(from.slice(-2))+'–'+X.fmtDM(to):X.fmtDM(from)+' – '+X.fmtDM(to);
    return label+(years?' '+to.slice(0,4):'');
  }
  function comparisonRange(start){
    if(period==='day'||start===T())return null;
    var previous=period==='week'?X.addDays(start,-7):X.addDays(start,-1).slice(0,8)+'01';
    var length=Math.min(X.diff(T(),start),X.diff(start,previous));
    var years=X.addDays(start,length-1).slice(0,4)!==previous.slice(0,4);
    function range(from){
      var to=X.addDays(from,length-1);
      return {from:from,to:to,label:periodDates(from,to,years)};
    }
    return [range(previous),range(start)];
  }
  function focusComparisonCell(code){
    var target=Array.from(document.querySelectorAll('[data-a="grCompareFacts"]')).find(el=>el.dataset.v===code)||document.querySelector('.period-compare summary');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  }
  function comparePracticeNote(s,title){
    return [title,s.focus&&'Упражнение: '+s.focus,s.result&&'Результат: '+s.result].filter(Boolean).join(' · ');
  }
  function comparisonNote(r,detail){
    if(!r.note)return '';
    var s=r.session,long=s&&s.id&&r.note.length>140,open=long&&detail.expanded.has(s.id);
    return '<div class="growth-note'+(long&&!open?' compare-brief':'')+'">'+E(r.note)+'</div>'+
      (long?'<button type="button" class="link" data-a="grCompareNote" data-v="'+E(s.id)+'" aria-expanded="'+open+'">'+
        (open?'Свернуть запись':'Вся запись')+'</button>':'');
  }
  function comparisonEvidence(detail,range,habits,selected,source,sessions){
    var key=detail.key,rows=[],goals=new Map(ownRows(G.goals,X.ME).map(g=>[g.id,g.title]));
    var names=new Map(habits.map(h=>[h.id,h.name]));
    function inside(day){return day>=range.from&&day<=range.to;}
    function add(day,title,note,session){rows.push({day:day,title:title,note:note,session:session});}
    if(key==='days'||key==='minutes'){
      sessions.forEach(function(s){
        if(!inside(s.day))return;
        var note=comparePracticeNote(s,goals.get(s.goal_id));
        add(s.day,(s.skill_name||'Практика')+' · '+s.minutes+' мин',note,s);
      });
    }else if(key==='habits'||key==='amount'){
      (selected?[selected]:habits).forEach(function(h){
        periodMarks(h,range.from,range.to).days.forEach(function(day){
          add(day,h.name+' · счётчик: '+Number(X.cnt(h,day)),h.finished?'В архиве':'');
        });
      });
    }else{
      (source?.rows||[]).forEach(function(r){
        if(!inside(r.day)||r.mark!==key||!names.has(r.habit)||selected&&selected.id!==r.habit)return;
        add(r.day,names.get(r.habit),[goals.get(r.goal),key!=='rest'&&r.step].filter(Boolean).join(' · '));
      });
    }
    rows.sort((a,b)=>b.day.localeCompare(a.day));
    var left=rows.length-detail.limit;
    return '<section class="compare-evidence"><b tabindex="-1">'+E(detail.title)+': '+detail.value+' · '+E(range.label)+'</b>'+
      '<div class="day-plan-head"><span class="growth-note">Дней: '+new Set(rows.map(r=>r.day)).size+' · записей: '+rows.length+'</span>'+
      button('grCompareClose','К таблице',null,'link')+'</div>'+
      rows.slice(0,detail.limit).map(function(r){
        var s=r.session,g=s&&G.goals.find(item=>item.id===s.goal_id);
        return '<div tabindex="-1" data-compare-date="'+E(r.day)+'"><b>'+E(X.fmtDM(r.day))+'</b> · '+E(r.title)+
          comparisonNote(r,detail)+
          (canPlanPractice(s,g)?'<button type="button" class="link" data-a="grCompareStep" data-goal="'+E(g.id)+'" data-v="'+E(s.id)+'">Наметить шаг</button>':'')+'</div>';
      }).join('')+(left>0?button('grCompareMore','Ещё '+Math.min(left,6)+' из '+left):'')+'</section>';
  }
  function comparePeriods(ranges,source){
    var panel=document.querySelector('.period-compare');
    if(panel&&panel.dataset.epoch===String(G.epoch))compareOpen=panel.open;
    if(!ranges)return '';
    var habits=ownRows(X.D.habits,X.ME);
    if(!habits.some(function(h){return h.id===compareHabit;}))compareHabit='';
    var selected=habits.length===1?habits[0]:habits.find(function(h){return h.id===compareHabit;});
    var sample=comparisonPractice(ranges);
    function read(range){
      var from=range.from,to=range.to,label=range.label,practice=new Set(),marks=new Set(),minutes=0,amount=0;
      sample.rows.forEach(function(s){
        if(s.day>=from&&s.day<=to){practice.add(s.day);minutes+=Number(s.minutes);}
      });
      var partial=!X.historyKnown('marks',from);
      if(!partial)habits.forEach(function(h){
        if(compareHabit&&h.id!==compareHabit)return;
        var facts=periodMarks(h,from,to);
        facts.days.forEach(function(day){marks.add(day);});
        if(selected)amount=facts.amount;
      });
      var log={small:new Set(),rest:new Set(),full:new Set()};
      (source?.rows||[]).forEach(function(entry){
        if(entry.day>=from&&entry.day<=to&&(!selected||entry.habit===selected.id))log[entry.mark].add(entry.day);
      });
      return {small:log.small.size||'—',rest:log.rest.size||'—',full:log.full.size||'—',label:label,days:practice.size||'—',minutes:practice.size?minutes:'—',habits:partial?'?':marks.size||'—',amount:partial?'?':amount||'—'};
    }
    var a=read(ranges[0]),b=read(ranges[1]);
    var showAmount=selected&&(compareHabit||a.amount!==a.habits||b.amount!==b.habits||X.tgt(selected)>1);
    var scope=JSON.stringify([period,T(),selected?.id||'',comparePractice]),detail=habitReview.detail,evidence='';
    function row(name,key){
      function cell(value,i){
        if(typeof value!=='number')return '<td>'+value+'</td>';
        var code=key+':'+i,active=detail?.scope===scope&&detail.code===code;
        if(active){
          detail.title=name;detail.value=value;
          evidence=comparisonEvidence(detail,ranges[i],habits,selected,source,sample.rows);
        }
        return '<td><button type="button" class="link" data-a="grCompareFacts" data-v="'+code+'" data-scope="'+E(scope)+
          '" aria-expanded="'+active+'" aria-label="'+E(name)+' · '+E(ranges[i].label)+': '+value+'">'+value+'</button></td>';
      }
      return '<tr><th scope="row">'+name+'</th>'+cell(a[key],0)+cell(b[key],1)+'</tr>';
    }
    var local=[['Минимум','small'],['Отдых','rest'],['Обычный шаг','full']].map(function(pair){
      return a[pair[1]]==='—'&&b[pair[1]]==='—'?'':row(pair[0],pair[1]);
    }).join('');
    return '<details class="day-fold period-compare" data-epoch="'+G.epoch+'"'+(compareOpen?' open':'')+'><summary>Сравнить с '+(period==='week'?'прошлой неделей':'прошлым месяцем')+'</summary>'+
      '<p class="growth-note">Одинаковое число дней без сегодняшнего.</p>'+
      '<p>Было: '+E(a.label)+'<br>Сейчас: '+E(b.label)+'</p>'+
      (selected?'<p class="growth-note">Привычка: '+E(selected.name)+'.'+(comparePractice?'':' Практика — по всем занятиям.')+'</p>':'')+sample.control+
      '<table aria-label="Записи за сопоставимые дни"><thead><tr><th scope="col">По записям</th><th scope="col">Было</th><th scope="col">Сейчас</th></tr></thead><tbody>'+
      row('Дни практики','days')+row('Минуты практики','minutes')+row(selected?'Дни с отметками':'Дни с отметками привычек','habits')+(showAmount?row('Сумма отметок','amount'):'')+
      (local?'</tbody><tbody><tr><th colspan="3" scope="rowgroup">Недельные проверки · дни</th></tr>'+local:'')+'</tbody></table>'+evidence+
      (local?'<p class="growth-note">Недельные проверки хранятся на этом устройстве и не прибавляются к счётчику. Один день может быть в нескольких строках.</p>':'')+
      (source?.partial?'<p class="growth-note">Часть проверок недоступна. Сравнение по видимым записям.</p>':'')+
      (habits.length>1?'<label><span class="gl">Какие отметки сравнить</span><select class="fld" id="gr-compare-habit"><option value="">Все привычки</option>'+habits.map(function(h){
        return '<option value="'+E(h.id)+'"'+(compareHabit===h.id?' selected':'')+'>'+E(h.name)+(h.finished?' · архив':h.paused?' · пауза':'')+'</option>';
      }).join('')+'</select></label>':'')+
      (selected?periodHabitAction(selected,true):'')+
      (selected&&habitReview.rows.length?button('grCompareBack','К списку привычек',selected.id,'link'):'')+
      '<p class="growth-note">'+(a.habits==='?'||b.habits==='?'?'? — история отметок неполна. ':'')+'Прочерк — нет записей, а не обязательно пропуск. Несколько отметок за день считаются одним днём.</p></details>';
  }
  function reviewJournal(from,to){
    var user=G.user,epoch=G.epoch,key=from+':'+to;
    if(journal&&journal.key===key)return journal;
    var state=journal={key:key,rows:null};
    // Group by the local recording day, not the UTC date of the database.
    var midnight=function(d){return new Date(d+'T00:00:00').toISOString();};
    (async function(){
      try{
        state.rows=await readPages('goal_measurements',user,epoch,function(q){
          return q.gte('recorded_at',midnight(from)).lt('recorded_at',midnight(X.addDays(to,1)));
        });
      }catch(e){state.error=true;}
      if(journal!==state||!sameGrowthUser(user,epoch)||X.UI.view!=='growth')return;
      if(UI.tab==='review'){
        var panel=document.querySelector('.period-goals'),focused=document.activeElement;
        var id=focused?.dataset.a==='grPeriodGoal'?focused.dataset.v:null;
        var onFilter=periodFilter&&focused?.dataset.a===periodFilter&&panel?.contains(focused);
        if(panel){
          var search=panel.querySelector('#gr-plan-query');
          if(search&&focused===search){
            var temp=document.createElement('div');temp.innerHTML=goalFacts({start:periodStart(T())});
            var next=temp.querySelector('.period-goals');
            if(next?.querySelector('#gr-plan-query')){
              var before=search.selectionStart,end=search.selectionEnd;
              panel.replaceWith(next);search=next.querySelector('#gr-plan-query');
              search.focus({preventScroll:true});search.setSelectionRange(before,end);
            }else panel.outerHTML=temp.innerHTML;
          }else panel.outerHTML=goalFacts({start:periodStart(T())});
        }
        if(id||onFilter)focusPeriodRow(id);
      }else if(UI.tab==='goals'&&periodGoal){
        var box=document.querySelector('.period-history'),g=G.goals.find(function(item){return item.id===periodGoal.id;});
        if(box&&g)box.outerHTML=periodHistory(g);
      }
    })();
    return state;
  }
  var periodGoal=null,periodLimit=6,periodFilter='',periodDay='',planQuery='',planKind='';
  function resetPeriodGoals(){
    planQuery=planKind='';periodGoal=null;periodLimit=6;periodFilter='';periodDay='';stepReviewOpen=false;stepReviewLimit=5;stepHistory.clear();stepScope='';
  }
  function periodName(){return period==='day'?'сегодня':period==='week'?'неделю':'месяц';}
  // This token stays in site-nav memory; no goal identifier is written to browser history.
  function growthNavState(){
    if(UI.tab==='review'&&journalStep)return {tab:'review',day:journalStep.day,today:journalStep.today,period:period,restore:journalStep.restore};
    if(UI.tab==='goals'&&periodGoal?.source)return {tab:'linked',id:periodGoal.id,source:periodGoal.source};
    return UI.tab==='goals'&&periodGoal?{tab:'goals',id:periodGoal.id,period:period}:UI.tab;
  }
  function restoreGrowthNav(s){
    var from=periodGoal?.source?null:periodGoal?.id,origin=journalStep?.day,prior=periodGoal;
    periodGoal=null;
    if(s?.tab==='review'&&['day','week','month'].includes(s.period)&&realDay(s.day)&&s.today===T()){
      if(period!==s.period){resetDays();resetPeriodGoals();period=s.period;}
      UI.tab='review';daysOpen=true;
      if(journalStep?.day!==s.day||journalStep?.restore!==s.restore)leaveJournalStep();
      if(!journalStep&&(s.restore?G.checkins:reviewData(periodStart(T())).checkins).some(function(c){return c.day===s.day&&c.owner===X.ME&&text(c.next_step).trim();})){
        journalStep={day:s.day,today:T(),previous:decisionLink,restore:s.restore};
      }
      return;
    }
    leaveJournalStep();
    if(s==='review'&&origin)queueMicrotask(function(){
      if(X.UI.view==='growth'&&UI.tab==='review'&&!journalStep)focusJournalStep(origin);
    });
    if(s?.tab==='linked'&&typeof s.source?.restore==='function'){
      UI.tab='goals';periodGoal={id:s.id,source:s.source};return;
    }
    if(s?.tab==='goals'&&['day','week','month'].includes(s.period)&&G.goals.some(function(g){return g.id===s.id&&g.owner===X.ME;})){
      if(period!==s.period)resetPeriodGoals();
      var keep=period===s.period&&from===s.id&&prior?.countersOpen;
      period=s.period;UI.tab='goals';periodGoal=keep?prior:{id:s.id,limit:4};return;
    }
    if(['goals','skills','checkin','review'].includes(s))UI.tab=s;
    if(s==='review'&&from)queueMicrotask(function(){
      if(X.UI.view==='growth'&&UI.tab==='review')focusPeriodRow(from);
    });
  }
  function focusPeriodRow(id){
    var target=Array.from(document.querySelectorAll('[data-a="grPeriodGoal"]')).find(function(el){return el.dataset.v===id;});
    var group=target?.closest('details');
    if(group)group.open=true;
    var el=target||(periodFilter&&document.querySelector('[data-a="'+periodFilter+'"]'))||document.querySelector('.period-goals h2');
    if(el){if(el.tagName==='H2')el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView?.({block:'center'});}
  }
  function openSourceGoal(id,source){
    if(G.saving||!G.ok||!sameGrowthUser(X.ME)||!G.goals.some(function(g){return g.id===id&&g.owner===X.ME&&g.status!=='archived';}))return;
    leaveJournalStep();periodGoal={id:id,source:source};UI.tab='goals';
    X.UI.sheet=null;A.go('growth');
    var back=document.querySelector('[data-a="grSourceBack"]');
    back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'start'});
  }
  function focusedPeriodGoal(){
    var g=G.goals.find(function(item){return item.id===periodGoal.id&&item.owner===X.ME;});
    var source=periodGoal.source;
    var back=source?button('grSourceBack',source.kind==='comparison'?'К сравнению периодов':source.kind==='decision'?'К шагу из дневника':(source.kind==='entry'||source.kind==='practiceLog')?'К журналу практики':(source.kind==='practice'||source.kind==='today')?'К плану на сегодня':(source.kind==='habitReturn'||source.kind==='habitRing'||source.kind==='habitResumed')?'К отметке привычки':source.kind==='upcomingSearch'?'К проверке плана':source.kind==='carrySearch'?'К прошлым планам':source.kind==='inboxSearch'?'К найденным входящим':source.kind==='deadlineSearch'?'К найденным срокам':source.kind==='planSearch'?'К найденному в плане':source.kind==='taskSearch'?'К найденным задачам':source.kind==='habitSearch'?(source.id==='cal-day-q'?'К выбранному дню':'К найденным привычкам'):source.kind==='habit'?'К привычке':source.kind==='carry'?'К прошлым планам':source.kind==='inbox'?'К разбору входящих':'К задаче'):button('grPeriodBack','К итогам за '+periodName());
    return '<div class="growth-actions">'+back+'</div>'+
      (g?goalCard(g):'<p role="status">Цель больше недоступна.</p>');
  }
  function periodHistory(g){
    if(!periodGoal||periodGoal.source||periodGoal.id!==g.id||UI.tab!=='goals')return '';
    if(periodDay!==T()){periodDay=T();periodGoal.limit=4;periodFilter=planQuery=planKind='';periodLimit=6;}
    var data=reviewJournal(periodStart(T()),T());
    var rows=(data.rows||[]).filter(function(m){return m.goal_id===g.id;});
    var limit=periodGoal.limit,left=rows.length-limit;
    return '<div class="goal-history period-history"><b>Записи за '+periodName()+'</b>'+
      (data.error?'<p role="status">История недоступна.</p>'+button('grPeriodRetry','Повторить загрузку'):
      !data.rows?'<p role="status">Загружаю замеры…</p>':!rows.length?'<p>Без новых замеров.</p>':
      '<p class="growth-note">По времени записи · '+Math.min(rows.length,limit)+' из '+rows.length+'</p>'+
      '<ol>'+rows.slice(0,limit).map(measurementRow).join('')+'</ol>'+
      (left>0?button('grPeriodHistoryMore','Ещё '+Math.min(left,4)) :''))+'</div>';
  }
  function periodSessions(from,to,id){
    return G.sessions.filter(function(s){
      return s.owner===X.ME&&s.goal_id&&(!id||s.goal_id===id)&&s.day>=from&&s.day<=to;
    });
  }
  function compareGoalPractice(g,start){
    var ranges=comparisonRange(start);if(!ranges)return '';
    var previous=document.querySelector('.goal-practice-compare');
    if(previous?.dataset.goal===g.id)periodGoal.compare=previous.open;
    var recorded=false,early=false;
    var lines=ranges.map(function(range){
      var sessions=periodSessions(range.from,range.to,g.id);
      var days=new Set(),minutes=0;
      sessions.forEach(function(s){
        days.add(s.day);minutes+=Number(s.minutes);
        if(g.metric==='practice_minutes'&&s.day<g.started_on)early=true;
      });
      if(sessions.length)recorded=true;
      return '<p><b>'+E(range.label)+'</b><br>'+(sessions.length?
        'Дней: '+days.size+' · занятий: '+sessions.length+' · '+minutes+' мин':'Нет записей')+'</p>';
    });
    if(!recorded)return '';
    return '<details class="day-fold goal-practice-compare" data-goal="'+E(g.id)+'"'+(periodGoal.compare?' open':'')+'><summary>Сравнить практику по цели</summary><p class="growth-note">Без сегодняшнего дня</p>'+lines.join('')+
      '<p class="growth-note">Равные отрезки по дате занятия. Минуты не измеряют уровень навыка.'+
      (early?' Есть занятия до старта цели: они не входят в её счётчик.':'')+'</p></details>';
  }
  function previousPractice(id,start){
    // Sessions arrive newest first. Only the loaded 90-day history is covered.
    return G.sessions.find(function(s){
      return s.owner===X.ME&&s.goal_id===id&&s.day<start&&s.day>=X.addDays(T(),-89);
    });
  }
  function periodPractice(g){
    if(!periodGoal||periodGoal.source||periodGoal.id!==g.id||UI.tab!=='goals')return '';
    var day=T(),start=periodStart(day),rows=periodSessions(start,day,g.id),comparison=compareGoalPractice(g,start);
    if(!rows.length){
      var last=g.status==='active'&&window.CYCLE?.stepFromPractice&&previousPractice(g.id,start);
      if(!last&&!comparison)return '';
      var resume=last?'<p>Последняя запись за 90 дней · '+E(X.fmtDM(last.day))+' · '+E(last.skill_name)+'</p>'+
        button('grResumePractice','Наметить шаг по прошлому занятию',last.id):'';
      return '<section class="goal-history period-practice"><b>Практика за '+periodName()+'</b><p>Нет записей за этот период.</p>'+resume+comparison+'</section>';
    }
    var limit=periodGoal.sessions||3,left=rows.length-limit;
    return '<section class="goal-history period-practice"><b>Практика за '+periodName()+'</b>'+
      comparison+'<p class="growth-note">По дате занятия · '+Math.min(rows.length,limit)+' из '+rows.length+'</p><ol>'+
      rows.slice(0,limit).map(function(s){
        var early=g.metric==='practice_minutes'&&s.day<g.started_on;
        return '<li tabindex="-1"><div class="growth-note">'+E(X.dayWord(s.day))+' · '+E(s.minutes)+' мин'+(early?' · до старта, вне счётчика':'')+'</div>'+
          '<b>'+E(s.skill_name)+'</b>'+(s.focus?'<p>'+E(s.focus)+'</p>':'')+
          (s.result?'<p class="cycle-practice-result"><b>Моя заметка</b><br>'+E(s.result)+'</p>':'')+
          (g.status==='active'&&window.CYCLE?.stepFromPractice?button('grPracticeStep','Наметить шаг',s.id):'')+'</li>';
      }).join('')+'</ol>'+(left>0?button('grPeriodPracticeMore','Ещё '+Math.min(left,3)):'')+'</section>';
  }
  function togglePeriodFilter(action){
    if(G.saving||UI.tab!=='review'||!sameGrowthUser(X.ME))return;
    planKind=planQuery='';periodFilter=periodFilter===action?'':action;periodLimit=6;X.render();
    (document.querySelector('[data-a="'+action+'"]')||document.querySelector('[data-a="grPeriodGoal"]'))?.focus({preventScroll:true});
  }
  function periodChip(action,label,count){
    var on=periodFilter===action;
    return '<button type="button" class="chip'+(on?' on':'')+'" aria-pressed="'+on+'" data-a="'+action+'">'+(on?'✓ ':'')+label+' · '+count+'</button> ';
  }
  function reviewTaskButtons(mode){
    return Array.from(document.querySelectorAll(mode==='progress'?'[data-step-progress] [data-a="grProgressTask"]':
      '[data-period-open] [data-a="grOpenTodayAction"][data-v="'+mode+'"]'));
  }
  function reviewTaskOrigin(mode,id,el){
    return {mode:mode,id:id,index:reviewTaskButtons(mode).indexOf(el),period:period,day:T(),scope:stepScope,
      filter:periodFilter,query:planQuery,kind:planKind,epoch:G.epoch};
  }
  function targetOrigin(id,el){
    var route=periodGoal?.targetRoute,box=el?.closest('[data-target-route]');
    if(!box||!el.isConnected||!route||UI.tab!=='goals'||route.day!==T()||route.key!==box.dataset.targetRoute)return null;
    var g=G.goals.find(item=>item.id===periodGoal.id);
    if(!g||!G.ok||!approachingTarget(g)||g.due_day!==route.target||!weekItems(g,projectStages(g)).some(r=>r.task.id===id&&(route.key==='after'?r.after:!r.task.due_date)))return null;
    return {mode:'target',route:route,goal:g.id,day:T(),epoch:G.epoch,period:period,id:id,action:el.dataset.a,
      index:Array.from(box.querySelectorAll('.week-item')).indexOf(el.closest('.week-item'))};
  }
  function focusReviewTask(ref){
    if(!ref||ref.epoch!==G.epoch||ref.day!==T()||ref.period!==period||!sameGrowthUser(X.ME)||
       X.UI.view!=='growth'||X.UI.sheet||journalStep)return;
    if(ref.mode==='target'){
      if(UI.tab!=='goals'||periodGoal?.targetRoute!==ref.route||periodGoal.id!==ref.goal)return;
      var box=document.querySelector('[data-target-route]');
      if(!box)return;
      var items=Array.from(box.querySelectorAll('.week-item')),same=items.find(r=>r.querySelector('[data-a="grOpenTask"]')?.dataset.v===ref.id);
      var dest=same?.querySelector('[data-a="'+ref.action+'"]')||(same||items[Math.min(ref.index,items.length-1)])?.querySelector('[data-a="grOpenTask"]')||box.querySelector('[data-a="grTargetBack"]');
      dest?.focus({preventScroll:true});dest?.scrollIntoView?.({block:'nearest'});return;
    }
    if(UI.tab!=='review')return;
    var progress=ref.mode==='progress';
    if(progress?ref.scope!==stepScope||!stepReviewOpen:
      ref.filter!==periodFilter||ref.query!==planQuery||ref.kind!==planKind)return;
    var rows=reviewTaskButtons(ref.mode),target=rows.find(function(b){return (progress?b.dataset.v:b.dataset.id)===ref.id;})||
      rows[Math.min(ref.index,rows.length-1)]||(progress?document.querySelector('[data-a="grStepsToggle"]'):
        document.getElementById('gr-plan-query')||document.querySelector('[data-a="grOpenToday"][aria-pressed="true"]'));
    if(target){target.focus({preventScroll:true});target.scrollIntoView?.({block:'nearest'});}
  }
  function openReviewCard(t,step,ref){
    if(step&&(!step.id||t.subs.filter(function(item){return item.id===step.id;}).length!==1))step=null;
    X.openTaskAtStep(t.id,step,ref);
  }
  function periodOpenToday(goals){
    var index=goalSearchIndex(),rows=new Map(),today=T();
    goals.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active')return;
      function include(t){
        if(!t||t.done||t.status==='done'||t.due_date!==today&&t.deadline_date!==today||!X.personalPlanTask?.(t))return;
        if(!rows.has(t.id))rows.set(t.id,{task:t,goals:[]});
        var row=rows.get(t.id);
        if(!row.goals.includes(g))row.goals.push(g);
      }
      (g.link_task_ids||[]).forEach(function(id){include(index.tasks.get(id));});
      (g.link_list_ids||[]).forEach(function(id){index.byList.get(id)?.forEach(include);});
    });
    function deadline(t){return realDay(t.deadline_date)&&t.deadline_date<=today?t.deadline_date:'9';}
    return Array.from(rows.values()).sort(function(a,b){
      return deadline(a.task).localeCompare(deadline(b.task))||DAYPLAN.priority(b.task)-DAYPLAN.priority(a.task)||
        String(a.task.due_time||'9').localeCompare(String(b.task.due_time||'9'));
    });
  }
  function periodOpenResults(rows){
    var matches=rows.filter(function(row){return periodPlanMatches(row.goals[0],row,true);});
    var due=matches.filter(function(row){return periodPlanKind(row,'deadline',T());});
    var deadlines=planKind==='deadline',found=deadlines?due:matches,active=deadlines||planQuery.trim();
    var items=found.slice(0,periodLimit).map(periodOpenRow);
    return (deadlines||due.length&&due.length<matches.length?
      '<button type="button" class="fchip'+(deadlines?' on':'')+'" data-a="grPlanKind" data-v="deadline" aria-pressed="'+deadlines+'">Срок сегодня или раньше · '+due.length+'</button>':'')+
      (active?button('grPlanClear','Сбросить отбор',null,'link next-toggle'):'')+
      (items.length?(active||found.length>6?'<div class="growth-note" role="status">Показано '+items.length+' из '+found.length+'</div>':'')+
        '<ul>'+items.join('')+'</ul>':'<p role="status">'+(active?'По этому отбору ничего нет.':'На сегодня открытых дел по целям нет.')+'</p>')+
      (found.length>periodLimit?button('grPeriodMore','Ещё '+Math.min(6,found.length-periodLimit)):'');
  }
  function periodOpenRow(row){
    var t=row.task,step=DAYPLAN.firstIncomplete(t),repeat=t.recur&&t.recur!=='none';
    return '<li data-period-open><b>'+E(step?step.t:t.title)+'</b>'+
      (step?'<div>Задача: '+E(t.title)+'</div>':'')+
      '<div class="growth-note">'+(t.due_date!==T()?'Срок вне плана на сегодня · ':'')+E(actionTiming(t,step))+'</div>'+
      '<div>'+periodGoalLink(row.goals[0])+'</div>'+
      (row.goals.length>1?'<details'+(planQuery.trim()?' open':'')+'><summary>Ещё целей: '+(row.goals.length-1)+'</summary>'+row.goals.slice(1).map(periodGoalLink).join(' ')+'</details>':'')+
      '<div class="growth-actions">'+['open','plan'].map(function(mode){
        return '<button type="button" class="btn2" data-a="grOpenTodayAction" data-v="'+mode+'" data-id="'+E(t.id)+
          '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-links="'+E(periodGroupKey(row))+'">'+
          (mode==='open'?'Открыть':repeat?'Расписание':t.due_date?'Перенести':'Запланировать')+'</button>';
      }).join('')+'</div></li>';
  }
  function periodSteps(goals){
    var active=goals.filter(function(g){return g.status==='active'&&!readyResult(g);});
    var byGoal=new Map(goalsWithoutStep(active).map(function(g){return [g.id,null];}));
    comparedActions(active,goalSearchIndex()).forEach(function(row){
      if(!row.task.due_date&&X.personalPlanTask?.(row.task))row.goals.forEach(function(g){byGoal.set(g.id,row);});
    });
    return byGoal;
  }
  function periodGroupKey(row){
    return JSON.stringify(row.goals.map(function(item){return [item.id,item.due_day||''];}));
  }
  function periodGoalLink(g){
    return '<button type="button" class="link" data-a="grPeriodGoal" data-v="'+E(g.id)+'" aria-label="Цель и история: '+E(g.title)+'"><b>'+E(g.title)+'</b></button>';
  }
  function periodStepTitle(g){
    return periodGoalLink(g)+(g.due_day?'<div class="growth-note">Ориентир цели: '+E(targetLabel(g.due_day))+'</div>':'');
  }
  function periodPlanKind(row,kind,end){
    if(kind==='deadline'){
      var day=row?.task.deadline_date;
      return realDay(day)&&day<=end;
    }
    return !kind||kind===(row?'date':'step');
  }
  function periodPlanMatches(g,row,ignoreKind){
    if(!ignoreKind&&!periodPlanKind(row,planKind,X.addDays(T(),6)))return false;
    if(!planQuery.trim())return true;
    var titles=row?row.goals.map(function(item){return item.title;}):[g.title];
    return DAYPLAN.match({title:titles.join(' '),details:row?[row.task.title,DAYPLAN.firstIncomplete(row.task)?.t].join(' '):''},planQuery);
  }
  function periodPlanGroups(goals,steps){
    return goals.filter(function(g){var row=steps.get(g.id);return row===null||row?.goals[0]===g;});
  }
  function periodPlanResults(choices,steps){
    var matches=choices.filter(function(g){return periodPlanMatches(g,steps.get(g.id),true);});
    var needs=matches.filter(function(g){return !steps.get(g.id);}).length;
    var end=X.addDays(T(),6);
    var deadlines=matches.filter(function(g){return periodPlanKind(steps.get(g.id),'deadline',end);});
    var found=matches.filter(function(g){return periodPlanKind(steps.get(g.id),planKind,end);});
    if(planKind==='deadline')found.sort(function(a,b){
      return steps.get(a.id).task.deadline_date.localeCompare(steps.get(b.id).task.deadline_date);
    });
    var items=found.slice(0,periodLimit).map(function(g){
      return '<li>'+periodStepTitle(g)+periodStepRow(g,steps.get(g.id))+'</li>';
    });
    function chip(v,label,n){
      return '<button type="button" class="fchip'+(planKind===v?' on':'')+'" data-a="grPlanKind" data-v="'+v+
        '" aria-pressed="'+(planKind===v)+'">'+label+' · '+n+'</button>';
    }
    var active=planKind||planQuery.trim();
    var kinds=planKind==='step'||planKind==='date'||needs&&needs<matches.length;
    return (kinds||deadlines.length||planKind==='deadline'?'<div class="growth-actions">'+
      (kinds?chip('step','Нужен шаг',needs)+chip('date','Выбрать день',matches.length-needs):'')+
      (deadlines.length||planKind==='deadline'?chip('deadline','Срок дела по '+E(targetLabel(end)),deadlines.length):'')+'</div>':'')+
      (planKind==='deadline'?'<p class="growth-note">Сначала более ранние сроки, включая прошедшие. Ориентир цели не считается сроком дела.</p>':'')+
      (active?button('grPlanClear','Сбросить отбор',null,'link next-toggle'):'')+
      (items.length?(active||found.length>6?'<div class="growth-note" role="status">Показано '+items.length+' из '+found.length+'</div>':'')+
        '<ul>'+items.join('')+'</ul>':'<p role="status">'+(active?'По этому отбору ничего нет.':'Нет целей, которым сейчас нужен шаг или день плана.')+'</p>')+
      (found.length>periodLimit?button('grPeriodMore','Ещё '+Math.min(6,found.length-periodLimit)):'');
  }
  function updatePeriodPlan(){
    var box=document.getElementById('gr-plan-results');
    if(!box||!['grPeriodSteps','grOpenToday'].includes(periodFilter)||UI.tab!=='review'||!sameGrowthUser(X.ME))return;
    if(periodDay!==T()){X.render();return;}
    if(periodFilter==='grOpenToday'){box.innerHTML=periodOpenResults(periodOpenToday(G.goals));return;}
    var goals=G.goals.filter(function(g){return g.owner===X.ME&&g.status==='active';});
    var steps=periodSteps(goals);
    box.innerHTML=periodPlanResults(periodPlanGroups(goals,steps),steps);
  }
  function periodStepRow(g,row){
    if(!row)return '<div class="growth-note">Нет открытой личной задачи в видимых списках или действующей привычки.</div>'+
      '<button type="button" class="link" data-a="grPeriodStep" data-day="'+T()+'" data-v="'+E(g.id)+'" aria-label="Добавить шаг: '+E(g.title)+'">Связать или добавить шаг</button>';
    var t=row.task,sub=DAYPLAN.firstIncomplete(t);
    return '<div class="period-next" data-goals="'+E(periodGroupKey(row))+'"><b>'+E(sub?sub.t:t.title)+'</b>'+
      (sub?'<div>Задача: '+E(t.title)+'</div>':'')+'<div class="growth-note">'+E(actionTiming(t,sub))+'</div>'+
      (row.goals.length>1?'<details'+(planQuery.trim()?' open':'')+'><summary>Ещё целей: '+(row.goals.length-1)+' · план общий</summary>'+
        row.goals.slice(1).map(periodStepTitle).join('')+'</details>':'')+
      comparedStart(t,row.goals)+'</div>';
  }
  // A completion is evidence of activity, not a change to the goal metric.
  // Use current private links and the log of the same completion, not the plan date.
  function periodDoneTasks(goals,from,to){
    var direct=new Map(),projects=new Map(),byGoal=new Map(),logs=new Map();
    function index(map,key,id){
      if(!map.has(key))map.set(key,new Set());
      map.get(key).add(id);
    }
    goals.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active')return;
      (g.link_task_ids||[]).forEach(function(id){index(direct,id,g.id);});
      (g.link_list_ids||[]).forEach(function(id){index(projects,id,g.id);});
    });
    if(!direct.size&&!projects.size)return byGoal;
    var shared=new Set((X.D.members||[]).map(function(m){return m.list_id;}));
    var privateLists=new Set(X.D.lists.filter(function(l){return l.owner===X.ME&&!l.hidden&&!shared.has(l.id);}).map(function(l){return l.id;}));
    X.D.log.forEach(function(l){
      if(l.user_id!==X.ME||!l.task_done_at||!realDay(l.day)||l.day<from||l.day>to)return;
      if(!logs.has(l.task_id))logs.set(l.task_id,new Map());
      logs.get(l.task_id).set(l.task_done_at,l.day);
    });
    X.D.tasks.forEach(function(t){
      if(!t.done||t.done_by!==X.ME||!personalAction(t)||t.list_id&&!privateLists.has(t.list_id))return;
      var day=logs.get(t.id)?.get(t.done_at);if(!day)return;
      var links=new Set(direct.get(t.id));
      if(t.list_id)projects.get(t.list_id)?.forEach(function(id){links.add(id);});
      links.forEach(function(id){
        if(!byGoal.has(id))byGoal.set(id,[]);
        byGoal.get(id).push({day:day,task:t});
      });
    });
    byGoal.forEach(function(items){items.sort(function(a,b){return b.day.localeCompare(a.day)||b.task.done_at.localeCompare(a.task.done_at);});});
    return byGoal;
  }
  function periodTaskList(g){
    if(!periodGoal||periodGoal.source||periodGoal.id!==g.id||UI.tab!=='goals')return '';
    var day=T(),start=periodStart(day),rows=periodDoneTasks([g],start,day).get(g.id);
    if(!rows)return '';
    var size=4,last=Math.floor((rows.length-1)/size)*size,offset=Math.min(periodGoal.taskOffset||0,last);
    var toggle=button('grTaskPage',periodGoal.showTasks?'Свернуть дела':'Показать дела · '+rows.length,periodGoal.showTasks?'close':'first');
    var body='';
    if(periodGoal.showTasks){
      var projects=new Map(X.D.lists.map(function(l){return [l.id,l.name];}));
      var direct=new Set(g.link_task_ids||[]),linked=new Set(g.link_list_ids||[]);
      body='<p class="growth-note">По текущим связям · '+(offset+1)+'–'+Math.min(rows.length,offset+size)+' из '+rows.length+
        (X.historyKnown('log',start)?'':' · история неполная')+'</p><ol start="'+(offset+1)+'">'+
        rows.slice(offset,offset+size).map(function(row){
          var t=row.task,via=direct.has(t.id)?['Напрямую']:[];
          if(t.list_id&&linked.has(t.list_id))via.push('Проект: '+projects.get(t.list_id));
          return '<li tabindex="-1"><b>'+E(t.title)+'</b><div class="growth-note">Выполнено: '+E(X.fmtDM(row.day))+
            (realDay(t.deadline_date)?' · Срок: '+E(X.fmtDM(t.deadline_date)):'')+'<br>'+E(via.join(' · '))+'</div></li>';
        }).join('')+'</ol>'+(offset?button('grTaskPage','К более новым','prev'):'')+
        (offset<last?button('grTaskPage','К более ранним','next'):'');
    }
    return '<section class="goal-history period-tasks"><p><b>Выполненные дела за '+periodName()+'</b></p>'+toggle+body+'</section>';
  }
  function periodDoneNote(g){
    var start=periodGoal.fromActivity,items=periodDoneTasks([g],start,T()).get(g.id);
    if(!items)return '';
    var latest=items[0],chars=Array.from(latest.task.title);
    return '<div class="growth-note" data-measure-tasks>'+(start>periodStart(T())?'После дня замера · ':'')+'Выполнено по текущим связям: '+items.length+
      (!X.historyKnown('log',start)?' · история неполная':'')+'<br>'+E(X.fmtDM(latest.day))+' · '+
      E(chars.slice(0,120).join(''))+(chars.length>120?'…':'')+
      '<br>Что изменилось в результате? Число дел не прибавляется к показателю.</div>';
  }
  // A target edit alone is not a measurement. Compare local calendar days:
  // practice records have no time, so same-day ordering would be a guess.
  function reviewFrom(rows,start){
    var from=start;
    for(var m of rows||[]){
      if(m.previous_value!=null&&m.previous_metric===m.metric&&m.previous_unit===m.unit&&
         +m.previous_value===+m.current_value&&+m.previous_target!==+m.target_value)continue;
      var at=new Date(m.recorded_at);
      if(!Number.isFinite(at.getTime()))return null;
      var day=at.getFullYear()+'-'+String(at.getMonth()+1).padStart(2,'0')+'-'+String(at.getDate()).padStart(2,'0');
      if(day>=from)from=X.addDays(day,1);
    }
    return from;
  }
  // Count local calendar days, not repetitions or achieved results.
  // Membership is current: old links and schedules cannot be reconstructed.
  function periodGoalHabits(goals,from,to){
    var byGoal=new Map(),rows=new Map(),cache=new Map();
    X.D.habits.forEach(function(h){if(h.owner===X.ME)rows.set(h.id,h);});
    goals.forEach(function(g){
      if(g.owner!==X.ME||g.status!=='active'||!Array.isArray(g.link_habit_ids))return;
      var days=new Set(),sources=[],latest='';
      new Set(g.link_habit_ids).forEach(function(id){
        var h=rows.get(id);if(!h)return;
        if(!cache.has(id))cache.set(id,periodMarks(h,from,to));
        var marked=cache.get(id).days;
        if(!marked.length)return;
        var last=marked[marked.length-1];
        marked.forEach(function(d){days.add(d);});
        if(last>latest)latest=last;
        sources.push({habit:h,days:marked.length,last:last});
      });
      if(days.size)byGoal.set(g.id,{days:days.size,latest:latest,sources:sources,partial:!X.historyKnown('marks',from)});
    });
    return byGoal;
  }
  function habitActivityText(a){
    return 'Дней с отметками связанных привычек: '+a.days+(a.partial?' · история неполная':'')+
      ' · последняя отметка '+E(X.fmtDM(a.latest));
  }
  function periodHabitEvidence(g){
    if(!periodGoal||periodGoal.id!==g.id||periodGoal.source||UI.tab!=='goals'||g.owner!==X.ME||g.status!=='active')return '';
    var day=T(),from=periodStart(day),ids=new Set(g.link_habit_ids||[]);
    if(!ids.size)return '';
    var a=periodGoalHabits([g],from,day).get(g.id),rows=a?.sources||[],partial=!X.historyKnown('marks',from);
    var marked=new Set(rows.map(function(r){return r.habit.id;}));
    X.D.habits.forEach(function(h){
      if(ids.has(h.id)&&h.owner===X.ME&&!marked.has(h.id)&&!h.paused&&!h.finished)rows.push({habit:h,days:0,last:''});
    });
    if(!rows.length)return '';
    rows.sort(function(x,y){return y.last.localeCompare(x.last);});
    var week=X.habitLoadWeek(rows.map(function(r){return r.habit;}),day),dates=new Map();
    if(week)week.days.forEach(function(d){
      d.items.forEach(function(h){
        if(!dates.has(h.id))dates.set(h.id,[]);
        dates.get(h.id).push(d.day);
      });
    });
    var limit=periodGoal.habitLimit||4,n=a?.days||0;
    var heading=n?n+' '+X.plural(n,'день','дня','дней')+' с отметками':partial?'нет данных об отметках':'без отметок';
    return '<details class="goal-history" data-goal-counter'+(periodGoal.countersOpen?' open':'')+'><summary>Привычки за '+periodName()+
      ' · '+heading+(partial?' · история неполная':'')+'</summary>'+
      '<p class="growth-note">По текущим связям с целью. Дни с отметками счётчика, без удвоения общих дат. Это не замер результата.</p>'+
      (week&&week.excluded===rows.length?'<p class="growth-note">Нет активных привычек с обычным расписанием.</p>':
        week?'<p class="growth-note">План на 7 дней с '+E(X.fmtDM(day))+' · повторов: '+week.total+
        (week.excluded?' · не учтены привычки на паузе, в архиве и с отдельным расписанием':'')+'. Это план, не остаток.</p>':
        '<p class="growth-note">Расписания ещё не загружены.</p>')+'<ol>'+
      rows.slice(0,limit).map(function(r){
        var h=r.habit,plan=dates.get(h.id)||[],allowed=week&&X.habitPaceAllowed(h);
        var fact=r.days?'Дней с отметками: '+r.days+' · последняя '+E(X.fmtDM(r.last)):
          h.started_on>day?'Старт: '+E(X.fmtDM(h.started_on)):partial?'Нет отметок в доступной истории':'За период нет отметок счётчика';
        var pace=allowed?'<button type="button" class="link next-toggle" data-a="grCounterPace" data-v="'+E(h.id)+'" data-day="'+day+
          '" aria-label="Проверить темп: '+E(h.name)+'">Проверить темп</button>':'';
        return '<li tabindex="-1"><b>'+E(h.name)+'</b><div class="growth-note">'+fact+
          (h.finished?' · в архиве':h.paused?' · на паузе':!week?'':!allowed?' · отдельное расписание':plan.length?
            '<br>В плане: '+plan.length+' × '+X.tgt(h)+' · с '+E(X.fmtDM(plan[0])):'<br>На ближайшие 7 дней повторов нет')+'</div>'+pace+'</li>';
      }).join('')+'</ol>'+(rows.length>limit?button('grCounterMore','Ещё '+Math.min(rows.length-limit,4)):'')+'</details>';
  }
  function focusCounterPace(s){
    if(X.UI.sheet||X.UI.view!=='growth'||UI.tab!=='goals'||periodGoal?.id!==s.counterGoal||periodGoal.source)return;
    var box=document.querySelector('[data-goal-counter]');
    var target=Array.from(box?.querySelectorAll('[data-a="grCounterPace"]')||[]).find(function(b){return b.dataset.v===s.id;});
    if(box)box.open=true;
    target=target||box?.querySelector('summary')||document.querySelector('[data-a="grPeriodBack"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  }
  function goalFacts(r){
    if(periodDay!==T()){periodLimit=6;periodFilter=planQuery=planKind='';periodDay=T();}
    var data=reviewJournal(r.start,T()),groups=new Map();
    (data.rows||[]).forEach(function(m){
      if(!groups.has(m.goal_id))groups.set(m.goal_id,[]);
      groups.get(m.goal_id).push(m);
    });
    var activity=new Map();
    periodSessions(r.start,T()).forEach(function(s){
      if(!activity.has(s.goal_id))activity.set(s.goal_id,{count:0,minutes:0});
      var item=activity.get(s.goal_id);item.count++;item.minutes+=Number(s.minutes);
      if(!item.latest||item.latest<s.day)item.latest=s.day;
    });
    var completions=periodDoneTasks(G.goals,r.start,T()),counters=periodGoalHabits(G.goals,r.start,T());
    function hasRecord(g){return groups.has(g.id)||activity.has(g.id)||completions.has(g.id)||counters.has(g.id);}
    var all=G.goals.filter(function(g){return g.owner===X.ME&&(g.status==='active'||hasRecord(g));});
    var past=all.filter(pastTarget).sort(function(a,b){return a.due_day.localeCompare(b.due_day);});
    var ready=all.filter(readyResult);
    var unmeasured=all.filter(function(g){
      if(!data.rows||g.status!=='active'||g.metric!=='manual'||readyResult(g))return false;
      var from=reviewFrom(groups.get(g.id),r.start);
      return from&&(activity.get(g.id)?.latest>=from||completions.get(g.id)?.[0].day>=from||counters.get(g.id)?.latest>=from);
    });
    var periodPast=periodFilter==='grPastTargets',changedOnly=periodFilter==='grOnlyChanges';
    var checking=periodFilter==='grPeriodReady',missing=periodFilter==='grPeriodMissing';
    var planning=periodFilter==='grPeriodSteps',steps=planning?periodSteps(all):null;
    var openToday=period==='day'?periodOpenToday(all):[],remaining=periodFilter==='grOpenToday';
    var visible=remaining?openToday:planning?periodPlanGroups(all,steps):checking?ready:missing?unmeasured:periodPast?past:changedOnly?(data.rows?all.filter(hasRecord):[]):all;
    var left=visible.length-periodLimit;
    var items=planning||remaining?[]:visible.slice(0,periodLimit).map(function(g){
      var rows=groups.get(g.id)||[],last=rows[0],first=rows[rows.length-1];
      var info=data.rows?'Без новых замеров':'';
      if(last){
        var changed=rows.some(function(m){return m.previous_value!=null&&(m.metric!==m.previous_metric||m.unit!==m.previous_unit);});
        if(changed)info='Менялись единицы или способ учёта. См. историю.';
        else{
          var base=first.previous_value??first.current_value;
          var result=String(base)===String(last.current_value)?E(last.current_value):E(base)+' → '+E(last.current_value);
          info=(last.metric==='practice_minutes'?'Счётчик практики: ':'Результат: ')+result+' '+E(last.unit);
          if(rows.some(function(m){return m.previous_target!=null&&+m.previous_target!==+m.target_value;}))info+=' · ориентир менялся';
        }
      }
      var sessions=activity.get(g.id);
      if(sessions)info+=(info?'<br>':'')+'По дате занятия: '+sessions.minutes+' мин · '+sessions.count+' '+X.plural(sessions.count,'занятие','занятия','занятий');
      var done=completions.get(g.id);
      if(done)info+=(info?'<br>':'')+'Выполнено по текущим связям: '+done.length+' · последнее '+E(X.fmtDM(done[0].day));
      if(counters.has(g.id))info+=(info?'<br>':'')+habitActivityText(counters.get(g.id));
      var pending=unmeasured.includes(g);
      if(pending&&last){
        var from=reviewFrom(rows,r.start);
        info+='<br>'+(from>r.start?'Есть действия после замера от '+E(X.fmtDM(X.addDays(from,-1))):'Менялся только ориентир, без нового замера');
      }
      var quick=pending&&UI.goal?.id!==g.id?
        '<button type="button" class="link" data-a="grPeriodMeasure" data-v="'+E(g.id)+'" aria-label="Записать результат: '+E(g.title)+'">Записать результат</button>':'';
      return '<li>'+periodGoalLink(g)+'<div>'+info+'</div><div class="growth-note">Сейчас: '+E(g.current_value)+' из '+E(g.target_value)+' '+E(g.unit)+(readyResult(g)?' · Показатель достигнут':'')+(pastTarget(g)?' · Ориентир прошёл: '+E(targetLabel(g.due_day)):'')+'</div>'+quick+'</li>';
    });
    return '<section class="growth-card period-goals"><h2>Что изменилось</h2>'+
      (data.error?'<p role="status">История недоступна. Не все замеры можно проверить.</p>'+button('grPeriodRetry','Повторить загрузку'):
        !data.rows?'<p role="status">Загружаю замеры…</p>':'')+
      (openToday.length||remaining?periodChip('grOpenToday','Открыто на сегодня',openToday.length):'')+
      (planning||all.some(function(g){return g.status==='active'&&!readyResult(g);})?
        '<button type="button" class="chip'+(planning?' on':'')+'" aria-pressed="'+planning+'" data-a="grPeriodSteps">'+(planning?'✓ Наметить шаг · '+visible.length:'Наметить шаг')+'</button> ':'')+
      (ready.length||checking?periodChip('grPeriodReady','Показатель достигнут',ready.length):'')+
      (unmeasured.length||missing?periodChip('grPeriodMissing','Действия без замера',data.rows?unmeasured.length:'…'):'')+
      (past.length||periodPast?periodChip('grPastTargets','Ориентир прошёл',past.length):'')+
      (data.rows&&all.length>6||changedOnly?periodChip('grOnlyChanges','Только с записями',data.rows?all.filter(hasRecord).length:'…'):'')+
      (remaining?'<p class="growth-note">План или срок сегодня. Общие для нескольких целей дела показаны один раз.</p>':'')+
      (planning?'<p class="growth-note">Сейчас: цели без шага или со следующим делом без даты. Дату выбираешь ты.</p>':'')+
      (checking?'<p class="growth-note">По текущим значениям, не только за период. Открой цель, чтобы проверить сам результат.</p>':'')+
      (missing&&data.rows?'<p class="growth-note">Здесь цели, по которым замера ещё нет или после дня замера были новые действия. Проверь, изменился ли результат.</p>':'')+
      (planning||remaining?((visible.length>6||planQuery?'<label><span class="gl">Найти цель, дело или шаг</span><input type="search" class="fld" id="gr-plan-query" autocomplete="off" value="'+E(planQuery)+'"></label>':'')+
        '<div id="gr-plan-results">'+(remaining?periodOpenResults(visible):periodPlanResults(visible,steps))+'</div>') :
      (visible.length>6?'<div class="growth-note" role="status">Показано '+items.length+' из '+visible.length+'</div>':'')+
      (items.length?'<ul>'+items.join('')+'</ul>':checking?'<p role="status">Нет активных целей с достигнутым показателем.</p>':missing?(data.rows?'<p role="status">Нет таких целей по доступным данным.</p>':''):periodPast?'<p role="status">Нет активных целей с прошедшей датой.</p>':data.rows?'<p>'+(changedOnly?'За этот период записей нет.':'Нет активных целей или изменений за период.')+'</p>':'')+
      (left>0?button('grPeriodMore','Ещё '+Math.min(left,6)):''))+
      (counters.size?'<div class="growth-note">Привычки — по текущим связям. Отметки счётчика не означают, что цель достигнута.</div>':'')+
      (!X.historyKnown('marks',r.start)&&all.some(function(g){return g.link_habit_ids?.length;})?'<div class="growth-note">Загружены не все отметки привычек.</div>':'')+
      (completions.size?'<div class="growth-note">Дела — по дате выполнения и текущим связям с целями. Одно дело может относиться к нескольким целям.</div>':'')+
      (!X.historyKnown('log',r.start)?'<div class="growth-note">История выполненных дел неполная.</div>':'')+
      '<div class="growth-note">Замеры — по дате записи, практика — по дате занятия. Минуты не измеряют уровень навыка.</div>'+
      button('grTab','К целям и истории','goals')+'</section>';
  }
  function decisionLoad(day,minutes){
    var p=X.planForReview?.(day);
    if(!p)return {full:false,note:''};
    // Count pressure from deadlines separately. Work already planned before
    // the deadline belongs to that earlier day, not to both days.
    var preview=window.DAYPLAN.budgetPreview(p.deadlines,day,T(),null);
    var outside=preview.outside,count=preview.outsideRows.length;
    var full=p.capacity!==null&&p.known>=p.capacity;
    var facts=[],unknown=p.unknown+outside.unknown;
    if(p.capacity!==null){
      facts.push('на дела '+p.capacity+' мин');
      if(p.rest)facts.push('отдых '+p.rest+' мин');
    }else facts.push('время не задано');
    if(p.known)facts.push('в плане по оценкам '+p.known+' мин');
    if(p.unknown)facts.push('без оценки: '+p.unknown);
    if(count)facts.push('сроков вне плана: '+count+(outside.known?' ('+outside.known+' мин по оценкам)':'')+
      (outside.unknown?' · без оценки: '+outside.unknown:''));
    var steps=X.stepProjection?.(p.planned,p,preview.outsideRows,outside,p.capacity);
    if(steps)facts.push(steps.text);
    else if(p.capacity!==null&&(count||p.known||p.unknown)&&(!full||p.known+outside.known>p.capacity)){
      var left=p.capacity-p.known-outside.known;
      var balance=left<0?'не хватает '+(unknown?'минимум ':'')+(-left)+' мин':
        left===0?'свободного времени не осталось':
        unknown?'остаётся до '+left+' мин':'остаток по оценкам: '+left+' мин';
      facts.push(balance);
    }
    var balanceLabel='время не задано';
    if(p.capacity!==null){
      var margin=p.capacity-(steps?steps.total:p.known+outside.known)-(minutes||0);
      if(steps)unknown=steps.unknown;
      balanceLabel=margin<0?'не хватает '+(unknown?'минимум ':'')+(-margin)+' мин':
        margin===0?'нет запаса':(unknown?'до ':'остаток ')+margin+' мин';
    }
    if(steps&&p.capacity!==null)balanceLabel='по шагам · '+balanceLabel;
    return {fits:p.capacity!==null&&!unknown&&margin>=0,steps:!!steps,hasWork:!!(p.planned.length||count),balanceLabel:balanceLabel,full:full,note:facts.join(' · ')+(full?'. По плану нет свободного времени.':'')};
  }
  function decisionSnapshot(day,minutes,load){
    return JSON.stringify([day,minutes,load.note,load.balanceLabel]);
  }
  function decisionCalendar(day,load){
    if(!load.hasWork||!X.decisionCalendar)return '';
    return button('grDecisionCalendar',(load.steps?'Сверить шаги':'Посмотреть план')+' · '+E(X.fmtDM(day)),day,'link');
  }
  function decisionBudget(day){
    return X.reviewBudget?button('grDecisionBudget',day===T()?'Время и отдых на сегодня':day===X.addDays(T(),1)?'Время и отдых на завтра':'Время и отдых на '+E(X.fmtDM(day)),T()+':'+day,'link'):'';
  }
  var decisionDurations=[5,10,15,20,30,45,60,90,120];
  function decisionMinutes(){
    return decisionDurations.includes(decisionLink?.minutes)?decisionLink.minutes:0;
  }
  function nextDecisionDay(minutes,today,tomorrow){
    if(!minutes||today.fits||tomorrow.fits)return '';
    for(var i=2;i<=6;i++){
      var day=X.addDays(T(),i);
      if(decisionLoad(day,minutes).fits)return day;
    }
    return '';
  }
  function decisionDuration(minutes,today,tomorrow){
    var next=nextDecisionDay(minutes,today,tomorrow);
    return '<label class="decision-duration">Время на шаг<select class="fld" id="gr-decision-minutes"><option value="0">Без оценки</option>'+
      decisionDurations.map(function(n){return '<option value="'+n+'"'+(minutes===n?' selected':'')+'>'+n+' мин</option>';}).join('')+'</select></label>'+
      (minutes?'<p class="growth-note" id="gr-after-step" role="status">После шага ('+minutes+' мин):<br>Сегодня: '+E(today.balanceLabel||'нет данных')+'<br>Завтра: '+E(tomorrow.balanceLabel||'нет данных')+'</p>':'')+
      (next?button('grNextDecisionDay','По оценкам хватает времени · проверить '+E(X.fmtDM(next)),T()+':'+next,'link'):'');
  }
  function decisionDays(){
    var today=T(),minutes=decisionMinutes();
    var out='<p class="growth-note">'+(minutes?'После шага · '+minutes+' мин.':'Без нового шага.')+' Учтены отдых и сроки вне плана. «До» — есть дела без оценки.</p>';
    for(var i=2;i<=6;i++){
      var day=X.addDays(today,i),load=decisionLoad(day,minutes);
      out+=button('grPreviewDay',E(X.fmtDM(day)+' · '+(load.balanceLabel||'нет данных')),today+':'+day,'day-goal');
    }
    return out;
  }
  function previewDecisionDate(input,day){
    input.value=day;input.dispatchEvent(new Event('change',{bubbles:true}));
    var choice=document.getElementById('gr-decision-choice');
    if(choice){choice.tabIndex=-1;choice.focus({preventScroll:true});choice.scrollIntoView?.({block:'center'});}
  }
  function decisionDateChoice(source){
    var date=decisionLink?.date;
    if(!date)return '';
    if(!realDay(date)||date<=X.addDays(T(),1))return '<p>Выбери дату, начиная с '+E(X.fmtDM(X.addDays(T(),2)))+'.</p>';
    var minutes=decisionMinutes(),load=decisionLoad(date,minutes);
    decisionLink.pickLoad=decisionSnapshot(date,minutes,load);
    return '<p class="growth-note">'+E(load.note||'На этот день время не задано.')+'</p>'+
      (minutes?'<p class="growth-note">После шага ('+minutes+' мин): '+E(load.balanceLabel||'нет данных')+'.</p>':'')+
      decisionCalendar(date,load)+decisionBudget(date)+(load.full?'':button('grDecision','Добавить на '+E(X.fmtDM(date)+(date.slice(0,4)!==T().slice(0,4)?' '+date.slice(0,4):''))+(minutes?' · '+minutes+' мин':''),source+':pick:'+date));
  }
  function remainingPlan(includeUnset){
    var p=X.planForReview?.();
    if(!p||p.capacity===null&&!includeUnset)return null;
    var known=p.known,unknown=p.unknown;
    p.deadlines.forEach(function(t){var n=window.DAYPLAN.minutes(t.estimate_min,1);if(n===null)unknown++;else known+=n;});
    return {capacity:p.capacity,rest:p.rest,known:known,unknown:unknown,plan:p};
  }
  function newHabitReview(){
    return {query:'',marked:false,decision:'',limit:10,filteredLimit:10,rows:[],open:new Set(),limits:new Map()};
  }
  var habitReview=newHabitReview();
  function habitReviewLimit(){
    return habitReview.query.trim()||habitReview.marked||habitReview.decision?'filteredLimit':'limit';
  }
  function canRepeatHabitStep(h,alreadyRecorded){
    if(alreadyRecorded||!X.habitPaceAllowed?.(h))return false;
    var state=X.habitToday(h,T());
    return !state.status&&state.plus&&!state.count;
  }
  function periodHabitAction(h,comparison,matches){
    if(h.finished||h.paused||!X.goalHabitReview)return '';
    var goals=G.goals.filter(function(g){return g.owner===X.ME&&g.status==='active'&&g.link_habit_ids?.includes(h.id);});
    if(!goals.length)return '';
    if(matches)goals=goals.filter(g=>matches.has(g.id));
    if(!goals.length)return '';
    var active=habitReview.today===h.id&&!!habitReview.compareToday===!!comparison;
    var body=X.goalHabitReview(h,goals,true);
    if(!body&&!active)return '';
    var label=active?'Скрыть выбор на сегодня':comparison?'К шагу на сегодня':'Недельная проверка на сегодня';
    return '<button type="button" class="link" data-a="'+(comparison?'grCompareToday':'grHabitToday')+'" data-v="'+E(h.id)+'" aria-expanded="'+active+
      '" aria-label="'+label+' · '+E(h.name)+'">'+label+'</button>'+
      (active?'<div data-review-today="'+E(h.id)+'">'+(body||'<p role="status">На сегодня нет доступной проверки.</p>')+'</div>':'');
  }
  // A rest decision is explicit; a gap in the counter alone says nothing about rest.
  // Never apply today's target or weekdays to earlier evidence.
  function afterRest(h,history,from,marked){
    if(!history||!Array.from(history.values()).some(m=>m.has('rest')))return [];
    var before=periodMarks(h,X.addDays(from,-7),X.addDays(from,-1)).days;
    var counts=new Set(before.concat(marked)),rest='',events=[];
    Array.from(new Set([...history.keys(),...counts])).sort().forEach(function(day){
      var records=history.get(day),facts=[];
      if(records?.has('small'))facts.push('минимум');
      if(records?.has('full'))facts.push('обычный шаг');
      if(counts.has(day))facts.push('счётчик: '+Number(X.cnt(h,day)));
      if(facts.length){
        if(rest&&day>=from)events.push({rest:rest,day:day,facts:facts.join(' · ')});
        rest='';
      }else if(records?.has('rest'))rest=day;
    });
    return events.reverse();
  }
  function returnNote(row){
    var last=row.returns[0];
    if(!last||habitReview.decision&&habitReview.decision!=='return')return '';
    return '<div class="growth-note" data-after-rest>После отдыха '+E(X.fmtDM(last.rest))+' → '+E(X.fmtDM(last.day))+
      ' · '+E(last.facts)+(row.returns.length>1?' · за период: '+row.returns.length:'')+'</div>';
  }
  function habitTaskMatch(step,t){
    var match=decisionMatches(step,t)[0];
    if(!match?.step)return match;
    var same=t.subs.filter(s=>s&&!s.done&&matchTitle(s.t)===matchTitle(step));
    if(same.length===1)return match;
    return {task:t,duplicates:same.length,ref:JSON.stringify([match.ref,same.map(s=>s.id)])};
  }
  function openMatchedTask(match){
    if(!match.step){A.grOpenTask(match.task.id);return;}
    if(X.wide())A.go('tasks');
    X.openTaskAtStep(match.task.id,match.step);
  }
  function habitTaskLookup(){
    var index,cache=new Map();
    return function(step){
      var key=matchTitle(step);
      if(!key)return [];
      if(!index){
        index=new Map();
        X.D.tasks.forEach(function(t){
          if(t.assignee||!personalAction(t)||t.done)return;
          var keys=new Set([matchTitle(t.title)]);
          if(Array.isArray(t.subs))t.subs.forEach(function(s){if(s&&!s.done&&s.id)keys.add(matchTitle(s.t));});
          keys.forEach(function(k){
            if(!k)return;
            if(!index.has(k))index.set(k,[]);
            index.get(k).push(t);
          });
        });
      }
      if(!cache.has(key))cache.set(key,(index.get(key)||[]).map(t=>habitTaskMatch(step,t)).filter(Boolean));
      return cache.get(key);
    };
  }
  function habitMatchKey(id,goal,day,mark,step){return JSON.stringify([id,goal,day,mark,step]);}
  function habitMatchActions(matches,key,attrs){
    if(!matches.length)return '';
    var selection=habitReview.matches,active=selection?.key===key,many=matches.length>1;
    var limit=active?selection.limit:3;
    var toggle=many?'<button type="button" class="link" data-a="grHabitMatches"'+attrs+' aria-expanded="'+active+'">'+
      (active?'Скрыть совпадения':'Совпадения в делах: '+matches.length)+'</button>':'';
    if(many&&!active)return toggle;
    return toggle+'<div class="growth-actions" data-habit-matches>'+matches.slice(0,limit).map(function(m){
      var t=m.task,project=t.list_id&&X.D.lists.find(l=>l.id===t.list_id);
      var label=(m.duplicates?'Одноимённых шагов: '+m.duplicates+' · «'+t.title+'»':m.step?'Подзадача в «'+t.title+'»':'Дело «'+t.title+'»')+(project?' · '+project.name:'')+' · '+actionTiming(t,m.duplicates?{}:m.step||undefined);
      return '<button type="button" class="link" data-a="grHabitMatchOpen"'+attrs+' data-task="'+E(t.id)+'" data-ref="'+E(m.ref)+'">'+E(label)+'</button>';
    }).join('')+(matches.length>limit?'<button type="button" class="link" data-a="grHabitMatches"'+attrs+
      ' data-more="1">Ещё '+Math.min(3,matches.length-limit)+'</button>':'')+'</div>';
  }
  function currentHabitStep(step,id,el){
    if(G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||!sameGrowthUser(X.ME)||!el?.isConnected||
       el.closest('[data-review-habit]')?.dataset.reviewHabit!==id||el.dataset.today!==T())return false;
    var day=el.dataset.day,goal=el.dataset.goal,mark=el.dataset.mark,h=X.D.habits.find(h=>h.id===id);
    var records=window.MIND?.periodRecords?.(day,T(),id);
    var current=['small','full'].includes(mark)&&day<T()&&day>=periodStart(T())&&records&&!records.partial&&
      canRepeatHabitStep(h,records.rows.some(r=>r.day===T()))&&G.goals.some(function(g){
      return g.id===goal&&g.owner===X.ME&&g.status==='active'&&g.link_habit_ids?.includes(id);
    })&&records.rows.some(function(r){
      return r.day===day&&r.habit===id&&r.goal===goal&&r.mark===mark&&r.step===step;
    });
    if(!current){X.render();X.toast('Запись или план изменились. Проверь их ещё раз.');}
    return current;
  }
  function decisionHistory(row,lookup,matched){
    var returning=habitReview.decision==='return';
    if(matched&&!row.decisions&&!returning)return '';
    if(!row.decisions&&!returning){
      var first=periodHabitAction(row.h);
      return first?'<div data-first-review="'+E(row.h.id)+'">'+first+'</div>':'';
    }
    if(returning&&row.returns.length===1&&!row.decisions?.has(row.returns[0].day)){
      return matched?'':'<div data-review-habit="'+E(row.h.id)+'">'+periodHabitAction(row.h)+'</div>';
    }
    var id=row.h.id,limit=habitReview.limits.get(id)||7;
    var dates=returning?row.returns.map(x=>x.day):Array.from(row.decisions.keys()).filter(function(day){
      return !habitReview.decision||row.decisions.get(day).has(habitReview.decision);
    }).sort().reverse();
    var left=dates.length-limit,offered=new Set(),canRepeat=canRepeatHabitStep(row.h,row.decisions?.has(T())),canDraft=canRepeat&&blankTodayStep();
    return '<details data-review-habit="'+E(id)+'"'+(habitReview.open.has(id)?' open':'')+'><summary>'+(returning?'Подробнее по дням':'Записи по дням')+' · '+dates.length+'</summary>'+(matched?'':periodHabitAction(row.h))+
      dates.slice(0,limit).map(function(day){
        var items=[],count=Number(X.cnt(row.h,day));
        var event=returning&&row.returns.find(x=>x.day===day);
        row.decisions?.get(day)?.forEach(function(entries,mark){
          var name={small:'Минимум',full:'Обычный шаг',rest:'Отдых'}[mark];
          entries.forEach(function(entry){
            var copy='';
            if(canRepeat&&day<T()&&mark!=='rest'&&entry.active&&!offered.has(matchTitle(entry.step))){
              offered.add(matchTitle(entry.step));
              var attrs=' data-id="'+E(id)+'" data-goal="'+E(entry.goal)+'" data-mark="'+mark+
                '" data-day="'+day+'" data-today="'+T()+'" data-v="'+E(entry.step)+'"';
              copy=habitMatchActions(lookup(entry.step),habitMatchKey(id,entry.goal,day,mark,entry.step),attrs);
              if(canDraft)copy+='<button type="button" class="link" data-a="'+(mark==='small'?'grDraftMinimum':'grDraftFull')+'"'+attrs+'>В черновик шага на сегодня</button>';
            }
            items.push('<div>'+name+' · '+E(entry.title)+(mark==='rest'?'':' — '+E(entry.step))+copy+'</div>');
          });
        });
        var counter=Number.isSafeInteger(count)&&count>0?'Счётчик: '+count:X.habitMarkKnown(row.h,day)?'Без отметки счётчика':'Счётчик не загружен';
        return '<div class="growth-note" tabindex="-1" data-review-date="'+day+'">'+
          (event?'Отдых '+E(X.fmtDM(event.rest))+' → ':'')+'<b>'+E(X.fmtDM(day))+'</b> · '+counter+items.join('')+'</div>';
      }).join('')+(left>0?button('grReviewDatesMore','Ещё дней: '+Math.min(left,7),id):'')+'</details>';
  }
  function rememberHabitReview(){
    var panel=document.querySelector('.period-habits');
    if(panel?.dataset.epoch!==String(G.epoch))return;
    periodHabitsOpen=panel.open;
    panel.querySelectorAll('details[data-review-habit]').forEach(function(d){
      if(d.open)habitReview.open.add(d.dataset.reviewHabit);else habitReview.open.delete(d.dataset.reviewHabit);
    });
  }
  function reviewHabitMatch(row,q){
    var h=row.h;
    if(!q||DAYPLAN.match({title:h.name},q))return '';
    if(h.finished||h.paused||!row.links)return null;
    var matches=new Map();
    // Search one goal and its own cue at a time; don't join unrelated experiments.
    for(var link of row.links){
      var g=link.goal;
      if(g.owner!==X.ME||g.status!=='active'||!g.link_habit_ids?.includes(h.id))continue;
      var goal='Цель: '+g.title;
      if(DAYPLAN.match({title:h.name,details:g.title},q)){matches.set(g.id,{text:goal});continue;}
      if(!('step' in link))link.step=X.habitReviewStep?.(h,g);
      var s=link.step;
      if(!s||s.day!==T())continue;
      var parts=[['Когда',s.cue],['Шаг',s.action],['Минимум',s.minimum]].filter(p=>p[1]);
      var text=[h.name,g.title],match=extra=>DAYPLAN.match({title:text.join(' '),details:extra.map(p=>p[1]).join(' ')},q);
      if(!match(parts))continue;
      for(var i=parts.length-1;i>=0;i--){
        var rest=parts.filter((p,j)=>j!==i);
        if(match(rest))parts=rest;
      }
      matches.set(g.id,{text:goal+' · '+parts.map(p=>p[0]+': '+p[1]).join(' · '),
        repeated:(!s.mark||s.mark==='small')&&!!s.minimum&&!parts.some(p=>p[0]==='Шаг')});
    }
    return matches.size?matches:null;
  }
  function matchedHabitReview(h,matches){
    if(!matches)return '';
    var note=matches.values().next().value;
    var repeated=matches.size===1&&note.repeated&&habitReview.today===h.id&&!habitReview.compareToday;
    return '<div data-first-review="'+E(h.id)+'">'+(repeated?'':'<p class="growth-note" data-habit-via>'+E(note.text)+
      (matches.size>1?' · ещё целей: '+(matches.size-1):'')+'</p>')+periodHabitAction(h,false,matches)+'</div>';
  }
  function habitReviewResults(){
    rememberHabitReview();
    var state=habitReview,q=state.query.trim(),lookup=habitTaskLookup(),reasons=new Map();
    var hits=state.rows.filter(function(row){
      if(state.decision==='return'){if(!row.returns.length)return false;}
      else if(state.decision&&(!row.decisions||!Array.from(row.decisions.values()).some(function(marks){return marks.has(state.decision);})))return false;
      if(state.marked&&!row.marked)return false;
      var reason=reviewHabitMatch(row,q);
      if(reason)reasons.set(row,reason);
      return reason!==null;
    });
    if(!hits.length)return '<p role="status" class="growth-note">'+(state.decision==='return'?'За период нет видимых отметок после записанного отдыха.':state.decision?'В этом отборе нет таких записей недельной проверки.':state.marked?'Среди выбранных привычек нет видимых отметок за период.':'По запросу ничего не найдено.')+'</p>';
    var shown=hits.slice(0,state[habitReviewLimit()]),left=hits.length-shown.length;
    return (state.decision==='return'?'<p class="growth-note">Учитываем «Отдых» на этом устройстве, включая 7 дней до периода. Показываем следующую видимую отметку. Счётчик не подтверждает шаг цели.</p>':'')+
      (state.rows.length>10||state.marked||state.decision||q?'<p role="status" class="growth-note">Показано '+shown.length+' из '+hits.length+'</p>':'')+
      '<ul>'+shown.map(function(row){
        var h=row.h,label=E(h.name)+' · '+row.info;
        var compare=period!=='day'&&periodStart(T())!==T()?
          '<button type="button" class="link" data-a="grCompareRow" data-v="'+E(h.id)+'" aria-label="Сравнить периоды: '+E(h.name)+'">Сравнить</button>':'';
        return '<li tabindex="-1">'+(h.finished?label:'<button type="button" class="day-goal" data-a="habOpen" data-id="'+E(h.id)+'">'+label+'</button>')+matchedHabitReview(h,reasons.get(row))+compare+returnNote(row)+decisionHistory(row,lookup,reasons.has(row))+'</li>';
      }).join('')+'</ul>'+(left?button('grHabitMore','Ещё '+Math.min(left,10)):'');
  }
  function habitReviewPanel(rows){
    var state=habitReview;state.rows=rows;
    var indexed=new Map(rows.map(row=>[row.h.id,row]));
    G.goals.forEach(function(goal){
      if(goal.owner!==X.ME||goal.status!=='active')return;
      new Set(goal.link_habit_ids||[]).forEach(function(id){
        var row=indexed.get(id);
        if(row&&!row.h.paused&&!row.h.finished)(row.links||(row.links=[])).push({goal:goal});
      });
    });
    if(!rows.length&&!state.query&&!state.marked&&!state.decision)return '';
    var decisions=state.decision||rows.length>1&&rows.some(function(row){return row.decisions;});
    var n=rows.filter(row=>row.returns.length).length,returns=state.decision==='return'||n>0;
    var controls=rows.length>10||state.query||state.marked||decisions||returns||rows.length>1&&rows.some(r=>r.links);
    return '<details class="period-habits" data-epoch="'+G.epoch+'"'+(periodHabitsOpen?' open':'')+'><summary>По привычкам · '+rows.length+(n?' · с отметкой после отдыха: '+n:'')+'</summary>'+
      (controls?'<label><span class="gl">Найти привычку</span><input type="search" class="fld" autocomplete="off" id="gr-habit-search" placeholder="Привычка, цель или шаг сегодня" value="'+E(state.query)+'"></label>'+
      '<div class="growth-actions"><button type="button" class="fchip'+(state.marked?' on':'')+'" data-a="grHabitMarked" aria-pressed="'+state.marked+'">С отметками</button>'+
      (returns?'<button type="button" class="fchip'+(state.decision==='return'?' on':'')+'" data-a="grHabitDecision" data-v="return" aria-pressed="'+(state.decision==='return')+'">После отдыха</button>':'')+
      (decisions?[['small','Минимум'],['rest','Отдых'],['full','Обычный шаг']].map(function(pair){
        var on=state.decision===pair[0];
        return '<button type="button" class="fchip'+(on?' on':'')+'" data-a="grHabitDecision" data-v="'+pair[0]+'" aria-label="Недельная проверка: '+pair[1]+'" aria-pressed="'+on+'">'+pair[1]+'</button>';
      }).join(''):'')+
      '<button type="button" class="link" data-a="grHabitReset"'+(state.marked||state.decision||state.query?'':' hidden')+'>Сбросить</button></div>':'')+
      '<div id="gr-habit-results">'+habitReviewResults()+'</div><p class="growth-note">Считаются дни с записями. Отсутствие отметки не означает пропуск.</p></details>';
  }
  function refreshHabitReview(){
    var list=document.getElementById('gr-habit-results');
    if(!list||G.user!==X.ME||UI.tab!=='review')return;
    var chip=document.querySelector('[data-a="grHabitMarked"]');
    if(chip){chip.classList.toggle('on',habitReview.marked);chip.setAttribute('aria-pressed',String(habitReview.marked));}
    var clear=document.querySelector('[data-a="grHabitReset"]');
    if(clear)clear.hidden=!habitReview.marked&&!habitReview.decision&&!habitReview.query;
    document.querySelectorAll('[data-a="grHabitDecision"]').forEach(function(b){
      var on=b.dataset.v===habitReview.decision;
      b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
    });
    list.innerHTML=habitReviewResults();
  }
  function periodDecisions(from,to,source){
    var byHabit=new Map(),history=new Map(),since=X.addDays(from,-7),days=new Set();
    var linked=new Map(G.goals.filter(function(g){return g.owner===X.ME;}).map(function(g){return [g.id,g];}));
    (source?.rows||[]).forEach(function(row){
      if(row.day<since||row.day>to)return;
      if(!history.has(row.habit))history.set(row.habit,new Map());
      var dates=history.get(row.habit);
      if(!dates.has(row.day))dates.set(row.day,new Map());
      var marks=dates.get(row.day);
      if(row.day>=from){
        if(!byHabit.has(row.habit))byHabit.set(row.habit,new Map());
        byHabit.get(row.habit).set(row.day,marks);days.add(row.day);
      }
      if(!marks.has(row.mark))marks.set(row.mark,new Map());
      marks.get(row.mark).set(JSON.stringify([row.goal,row.step]),{title:linked.get(row.goal)?.title,goal:row.goal,active:linked.get(row.goal)?.status==='active',step:row.step});
    });
    var note=days.size?'Недельные проверки · дней с записями: '+days.size+'. Отдельно от счётчиков привычек.':'';
    if(source?.partial)note+=(note?' ':'')+'Часть проверок не удалось прочитать.';
    return {byHabit:byHabit,history:history,html:note?'<p class="growth-note" data-local-review>'+note+' Только на этом устройстве.</p>':''};
  }
  function decisionFacts(dates){
    if(!dates)return '';
    var totals={small:0,rest:0,full:0};
    dates.forEach(function(marks){marks.forEach(function(entries,mark){totals[mark]++;});});
    var list=[];
    if(totals.small)list.push('минимум: '+totals.small);
    if(totals.rest)list.push('отдых: '+totals.rest);
    if(totals.full)list.push('обычный шаг: '+totals.full);
    return ' · Проверка по дням — '+list.join(', ');
  }
  var stepReviewOpen=false,stepReviewLimit=5,stepHistory=new Map(),stepScope='';
  function stepProgressRows(start,datedFor){
    var today=T(),rows=[],seen=new Set(),logs=new Map();
    X.D.tasks.concat(X.D.archivedTasks||[]).forEach(function(t){
      if(!t?.id||seen.has(t.id))return;
      seen.add(t.id);
      if(datedFor&&!datedFor(t))return;
      if(!Array.isArray(t.subs)||!t.subs.length||!X.personalStepTask?.(t))return;
      var counts=new Map();
      t.subs.forEach(function(s){if(s?.id)counts.set(s.id,(counts.get(s.id)||0)+1);});
      var steps=t.subs.filter(function(s){return s?.id&&counts.get(s.id)===1&&String(s.t||'').trim();});
      if(!steps.length||steps.length!==t.subs.length)return;
      var done=steps.filter(function(s){return s.done===true;});
      var marked=done.filter(function(s){
        return typeof s.done_day==='string'&&realDay(s.done_day)&&s.done_day>=start&&s.done_day<=today;
      }).sort(function(a,b){return b.done_day.localeCompare(a.done_day);});
      // A scheduled day is not evidence that an older checkbox was ticked that day.
      if(!marked.length&&(datedFor||t.done||period!=='day'||t.due_date!==today||!done.length))return;
      rows.push({task:t,marked:marked,done:done.length,total:steps.length,next:t.done?null:DAYPLAN.firstIncomplete(t),closedDay:null,day:marked[0]?.done_day||''});
      if(!datedFor&&t.done&&t.done_at)logs.set(t.id,rows[rows.length-1]);
    });
    if(logs.size)X.D.log.forEach(function(l){
      var row=logs.get(l.task_id);
      if(!row||l.user_id!==X.ME||l.task_done_at!==row.task.done_at||!realDay(l.day)||l.day>today)return;
      if(row.closedDay&&row.closedDay!==l.day){row.closedDay=null;logs.delete(l.task_id);}
      else row.closedDay=l.day;
    });
    return rows.sort(function(a,b){return b.day.localeCompare(a.day)||Number(!a.next)-Number(!b.next);});
  }
  function markedHistory(r){
    if(!r.marked.length)return '<p class="gh">Нет датированных отметок за сегодня.</p>';
    var id=r.task.id,open=stepHistory.has(id),limit=open?stepHistory.get(id):1;
    var groups=new Map();
    r.marked.slice(0,limit).forEach(function(s){
      if(!groups.has(s.done_day))groups.set(s.done_day,[]);
      groups.get(s.done_day).push(s);
    });
    var h='<p>За период: '+r.marked.length+' · '+E(X.fmtDM(r.day))+' · '+E(r.marked[0].t)+'</p>';
    if(r.marked.length===1)return h;
    var toggle='<button type="button" class="link" data-a="grStepHistory" data-v="'+E(id)+'" aria-expanded="'+open+'">'+
      (open?'Свернуть отметки':'Все отметки · '+r.marked.length)+'</button>';
    if(!open)return h+toggle;
    return toggle+'<div data-marked-steps>'+Array.from(groups,function(pair){
      var day=pair[0],items=pair[1];
      return '<div class="gh"><b>'+E(X.fmtDM(day))+'</b><ul>'+items.map(function(s){
        return '<li>'+E(s.t)+'</li>';
      }).join('')+'</ul>'+button('grCheckinEdit','К итогу за '+E(X.fmtDM(day)),day,'link')+'</div>';
    }).join('')+(limit<r.marked.length?button('grStepHistoryMore','Ещё '+Math.min(5,r.marked.length-limit),id,'link'):'')+'</div>';
  }
  function changeStepHistory(id,el,more){
    if(!stepReviewOpen||G.saving||!el?.isConnected||!el.closest('[data-step-progress]'))return;
    var row=stepProgressRows(periodStart(T())).find(function(r){return r.task.id===id;});
    if(!row||row.marked.length<2){stepHistory.delete(id);X.render();return;}
    var start=stepHistory.get(id);
    if(more&&start)stepHistory.set(id,start+5);
    else if(start)stepHistory.delete(id);
    else stepHistory.set(id,5);
    X.render();
    var box=Array.from(document.querySelectorAll('[data-progress-task]')).find(function(b){return b.dataset.progressTask===id;});
    var target=more&&box?.querySelectorAll('[data-marked-steps] li')[start];
    if(target){target.tabIndex=-1;target.scrollIntoView?.({block:'nearest'});}
    (target||box?.querySelector('[data-a="grStepHistory"]'))?.focus({preventScroll:true});
  }
  function stepProgressPanel(start){
    var rows=stepProgressRows(start);
    if(!rows.length)return '';
    var count=rows.reduce(function(n,r){return n+r.marked.length;},0);
    var closed=rows.filter(function(r){return r.task.done;});
    var label=count?'Шаги за '+periodName()+(closed.length?' в личных задачах':' в открытых задачах')+' · '+count:'В работе · '+rows.length;
    var top='<div data-step-progress><button type="button" class="link" data-a="grStepsToggle" aria-expanded="'+stepReviewOpen+'">'+label+'</button>';
    if(!stepReviewOpen)return top+'</div>';
    var ready=rows.filter(function(r){return !r.task.done&&!r.next;});
    var active=rows.filter(function(r){return !!r.next;});
    var groups={ready:ready,closed:closed,active:active};
    if(!groups[stepScope]?.length||groups[stepScope].length===rows.length)stepScope='';
    function chip(key,title){
      var n=groups[key].length,chosen=stepScope===key;
      return n&&n<rows.length?'<button class="fchip" type="button" data-a="grStepsReady" data-v="'+key+'" aria-pressed="'+chosen+'">'+
        (chosen?'✓ ':'')+title+' · '+n+'</button>':'';
    }
    var filter=chip('ready','Проверить результат')+chip('closed','Завершены')+(closed.length?chip('active','В работе'):'');
    if(stepScope)rows=groups[stepScope];
    var links=new Map();
    activeGoals().forEach(function(g){taskIds(g,!!closed.length).forEach(function(id){if(!links.has(id))links.set(id,g.title);});});
    return top+'<p class="growth-note">Личные задачи без повторов. Считаем отметки по их датам, а не по дате закрытия задачи. Общий прогресс может включать более ранние шаги.</p>'+filter+
      rows.slice(0,stepReviewLimit).map(function(r){
        var t=r.task,goal=links.get(t.id);
        return '<div class="growth-card" data-progress-task="'+E(t.id)+'"><b>'+E(t.title)+'</b>'+
          (goal?'<p class="gh">Цель: '+E(goal)+'</p>':'')+
          '<p>Всего выполнено: '+r.done+' из '+r.total+'</p>'+
          markedHistory(r)+
          (t.done?'<p>Задача завершена'+(r.closedDay?' · '+E(X.fmtDM(r.closedDay)):'')+(t.archived_at?' · в архиве':'')+'</p>':r.next?'<p>Дальше: '+E(r.next.t)+(DAYPLAN.stepMinutes?.(r.next)?' · '+r.next.estimate_min+' мин':'')+'</p>':'<p>Все шаги отмечены. Проверь результат задачи.</p>')+
          button('grProgressTask',t.archived_at?'Посмотреть в архиве':t.done?'Открыть задачу':r.next?'К следующему шагу':'Проверить результат',t.id)+'</div>';
      }).join('')+(rows.length>stepReviewLimit?button('grStepsMore','Ещё '+Math.min(5,rows.length-stepReviewLimit),null,'link'):'')+'</div>';
  }
  function periodFacts(r,source){
    var today=T(),partial=!X.historyKnown('marks',r.start),days=new Set(),habits=[],local=periodDecisions(r.start,today,source);
    X.D.habits.forEach(function(h){
      if(h.owner!==X.ME)return;
      var counts=periodMarks(h,r.start,today),marked=counts.days;
      var decisions=local.byHabit.get(h.id);
      if(!marked.length&&!decisions&&(h.finished||h.paused||h.started_on>today))return;
      marked.forEach(function(d){days.add(d);});
      var info=partial?'История неполная':'Нет отметок за период';
      if(marked.length){
        info=(partial?'Видно: ':'')+marked.length+' '+X.plural(marked.length,'день','дня','дней');
        if(counts.amount>marked.length)info+=' · сумма отметок: '+counts.amount;
        if(r.start!==today)info+=' · последняя отметка: '+E(X.fmtDM(marked[marked.length-1]));
        if(h.finished)info+=' · в архиве';else if(h.paused)info+=' · на паузе';
      }else if(decisions){
        info=partial?'История счётчика неполная':'Без отметок счётчика';
        if(h.finished)info+=' · в архиве';else if(h.paused)info+=' · на паузе';
      }else if(r.start===today&&!X.sched(h,today))info='Сегодня отдых';
      habits.push({h:h,info:info+decisionFacts(decisions),marked:marked.length>0,decisions:decisions,returns:afterRest(h,local.history.get(h.id),r.start,marked)});
    });
    var note=days.size?'Дней с отметками привычек: '+days.size+(partial?' · история неполная':''):
      partial?'История неполная. В загруженных данных отметок нет.':'Нет отметок привычек за период';
    var p=remainingPlan(true),load='Время на сегодня не задано.';
    if(p){
      var known=p.known,unknown=p.unknown;
      if(p.capacity!==null)load='На задачи сегодня: '+p.capacity+' мин · резерв: '+p.rest+' мин.';
      if(known||!unknown)load+=' По оценкам осталось '+known+' мин.';
      if(unknown)load+=' Без оценки: '+unknown+'.';
      if(p.capacity!==null&&known>p.capacity)load+=' Не хватает минимум '+(known-p.capacity)+' мин.';
    }
    return '<section class="growth-card"><h2>Регулярность и нагрузка</h2><p>'+note+'</p>'+
      local.html+habitReviewPanel(habits)+stepProgressPanel(r.start)+
      '<p>'+load+'</p><div class="growth-note">Оценки открытых дел и подошедших сроков — не затраченное время.</div>'+(X.reviewPlanActions?.(p,period)||'')+'</section>';
  }
  var decisionLink=null,completedSteps=new Map();
  function completedKey(user){return 'zd-step-matches-v1:'+user;}
  function recentReceipt(day){return realDay(day)&&day<=T()&&day>=X.addDays(T(),-7);}
  function receiptId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);}
  function storedMatches(user){
    var rows=JSON.parse(localStorage.getItem(completedKey(user))||'[]'),valid=new Map();
    if(Array.isArray(rows)&&rows.length<=8)rows.forEach(function(r){
      if(typeof r?.day==='string'&&recentReceipt(r.day)&&receiptId(r.task)&&receiptId(r.step))
        valid.set(r.day,{task:r.task,step:r.step});
    });
    return valid;
  }
  function restoreCompletedSteps(user){
    try{completedSteps=storedMatches(user);}catch(e){/* Device cache is optional. */}
  }
  function rememberMatch(day,receipt,remove){
    if(!recentReceipt(day)||!receiptId(receipt.task)||!receiptId(receipt.step))return;
    try{
      var matches=storedMatches(G.user),prior=matches.get(day),rows=[];
      if(remove){
        if(prior?.task!==receipt.task||prior.step!==receipt.step)return;
        matches.delete(day);
      }else matches.set(day,receipt);
      matches.forEach(function(r,d){rows.push({day:d,task:r.task,step:r.step});});
      if(rows.length)localStorage.setItem(completedKey(G.user),JSON.stringify(rows));
      else localStorage.removeItem(completedKey(G.user));
    }catch(e){/* Session only. */}
  }
  function completedStep(c){
    var receipt=completedSteps.get(c.day);
    if(!receipt)return null;
    var parent=X.D.tasks.find(function(item){return item.id===receipt.task;});
    if(!personalAction(parent)||!X.personalPlanTask?.(parent)||parent.assignee)return null;
    var steps=Array.isArray(parent.subs)?parent.subs.filter(function(s){return s?.id===receipt.step;}):[];
    if(steps.length===1&&steps[0].done&&matchTitle(steps[0].t)===matchTitle(c.next_step)&&
       (receipt.title===undefined||receipt.title===text(c.next_step).trim()&&receipt.text===steps[0].t))return parent;
    if(!receipt.pending){completedSteps.delete(c.day);rememberMatch(c.day,receipt,true);}
    return null;
  }
  function decisionKey(day){return 'checkin-step:'+day;}
  function matchTitle(s){return text(s).trim().replace(/\s+/g,' ').toLowerCase().replace(/ё/g,'е');}
  function decisionMatches(title,only){
    var key=matchTitle;
    var wanted=key(title),direct=[],steps=[];
    if(!wanted)return [];
    (only?[only]:X.D.tasks).forEach(function(t){
      if(t.assignee||!personalAction(t)||t.done)return;
      var exact=key(t.title)===wanted,subs=Array.isArray(t.subs)?t.subs:[];
      var step=!exact&&subs.find(function(s){return s&&!s.done&&typeof s.id==='string'&&s.id&&key(s.t)===wanted;});
      if(!exact&&!step||!X.personalPlanTask?.(t))return;
      if(step&&subs.filter(function(s){return s?.id===step.id;}).length!==1)return;
      var ref=JSON.stringify([t.id,t.action_revision,t.title,step?.id,step?.t,t.list_id,t.due_date,t.deadline_date,t.due_time,t.recur,t.estimate_min,step?.estimate_min]);
      (exact?direct:steps).push({task:t,step:step,ref:ref});
    });
    return direct.concat(steps);
  }
  function canMarkMatch(t,step){
    return step&&!step.done&&(!t.recur||t.recur==='none'||t.due_date&&t.due_date<=T())&&
      (t.subs||[]).filter(function(s){return !s.done&&matchTitle(s.t)===matchTitle(step.t);}).length===1;
  }
  function linkedDecisionTask(id){
    if(!G.ok||G.saving||!sameGrowthUser(X.ME)||decisionLink?.epoch!==G.epoch||decisionLink.id!==id||
       X.UI.view!=='growth'||!['review','checkin'].includes(UI.tab)||UI.tab==='checkin'&&!savedCheckinToday()||
       journalStep&&journalStep.today!==T())return;
    var c=G.checkins.find(function(row){return row.day===decisionLink.day&&row.owner===X.ME;});
    if(text(c?.next_step).trim()!==decisionLink.title)return;
    var t=X.D.tasks.find(function(row){return row.id===id;});
    if(t&&personalAction(t)&&!t.assignee&&X.personalPlanTask?.(t))return {task:t,linked:true};
  }
  function linkedDecisionStart(t){
    var match=linkedDecisionTask(t.id);
    if(!match||t.due_date!==T())return '';
    var step=DAYPLAN.firstIncomplete(t),html=decisionWindow(match,X.goalActionWindow?.());
    return (step?'<p class="growth-note">Сейчас в задаче: '+E(step.t)+'</p>':'')+
      '<div class="growth-actions" data-linked-start data-decision-window="'+E(t.id)+'"'+(html?'':' hidden')+'>'+html+'</div>';
  }
  function decisionChoice(match,slot){
    if(match.step&&DAYPLAN.firstIncomplete(match.task)!==match.step)return '';
    return comparedChoice(match.task,slot);
  }
  function decisionWindow(match,slot){
    var t=match.task,step=DAYPLAN.firstIncomplete(t),message='',n=comparedMinutes(t);
    if(match.step&&step!==match.step)message='Сначала в задаче: '+text(step?.t);
    else if(t.due_date===T()&&slot){
      if(t.due_time&&t.due_time.slice(0,5)>X.nowHM())message='Начало по плану в '+t.due_time.slice(0,5)+'.';
      else if(slot.budget===0)message='Сейчас нет свободного времени по плану.';
      else if(slot.budget!=null&&!n)message='Сейчас доступно '+slot.budget+' мин. Длительность действия не указана.';
      else if(slot.budget!=null&&n>slot.budget)message='Сейчас доступно '+slot.budget+' мин. По оценке нужно ещё '+(n-slot.budget)+' мин.';
    }
    return (message?'<span class="growth-note">'+E(message)+'</span>':'')+decisionStart(match,slot);
  }
  function refreshDecisionWindow(force){
    var link=decisionLink,boxes=document.querySelectorAll('[data-decision-window]');
    if(!link||!boxes.length||link.epoch!==G.epoch||!sameGrowthUser(X.ME)||!force&&link.clock===T()+X.nowHM())return;
    link.clock=T()+X.nowHM();
    var slot=X.goalActionWindow?.(),rows=new Map(decisionMatches(decisionName()).map(function(m){return [m.task.id,m];}));
    boxes.forEach(function(box){
      var id=box.dataset.decisionWindow,m=box.hasAttribute('data-linked-start')?linkedDecisionTask(id):rows.get(id);
      var html=m&&(m.linked||link.matches?.has(m.ref))?decisionWindow(m,slot):'';
      box.hidden=!html;
      if(box.innerHTML===html)return;
      var focus=box.contains(document.activeElement);
      box.innerHTML=html;
      if(focus)(box.querySelector('button')||box.closest('[data-decision-row]')?.querySelector('[data-a="grMatchOpen"]'))?.focus({preventScroll:true});
    });
  }
  function decisionStart(match,slot){
    var t=match.task,choice=decisionChoice(match,slot);
    if(!choice)return '';
    return '<button type="button" class="btn2" data-a="grMatchNext" data-v="'+choice+'" data-id="'+E(t.id)+
      '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" data-step="'+E(DAYPLAN.firstIncomplete(t)?.id||'')+'">'+
      (choice==='pick'?'Начать с этого сегодня':'Вернуть автовыбор')+'</button>';
  }
  function decisionScopes(matches){
    var today=T(),all=[
      ['today','В плане сегодня',t=>t.due_date===today],
      ['deadline','Срок сегодня или прошёл',t=>t.deadline_date&&t.deadline_date<=today],
      ['earlier','В плане раньше',t=>t.due_date&&t.due_date<today],
      ['free','Без даты плана',t=>!t.due_date]
    ];
    return all.map(([key,label,test])=>({key,label,test,count:matches.filter(m=>test(m.task)).length}))
      .filter(s=>s.count&&s.count<matches.length);
  }
  function decisionMatchRows(matches){
    var slot=X.goalActionWindow?.();
    decisionLink.clock=T()+X.nowHM();
    var query=decisionLink.query||'',limit=decisionLink.limit||2;
    var lists=new Map(X.D.lists.map(function(l){return [l.id,l.name];}));
    var scope=decisionScopes(matches).find(s=>s.key===decisionLink.scope);
    var chosen=scope?matches.filter(m=>scope.test(m.task)):matches;
    var filtered=query.trim()?chosen.filter(function(m){
      return DAYPLAN.match({title:m.task.title,details:lists.get(m.task.list_id)||''},query);
    }):chosen;
    function row(match){
      var t=match.task,step=match.step,list=lists.get(t.list_id),timing=decisionWindow(match,slot);
      return '<div data-decision-row>'+(step?'<div><b>Подзадача в деле: '+E(t.title)+'</b></div>':'')+
        '<div class="growth-note">'+(list?E(list)+' · ':'')+E(actionTiming(t,step||undefined))+'</div><div class="growth-actions">'+
        '<span data-decision-window="'+E(t.id)+'"'+(timing?'':' hidden')+'>'+timing+'</span>'+(!decisionLink.shortName&&canMarkMatch(t,step)?'<button type="button" class="btn2" data-a="grMatchDone" data-v="'+E(t.id)+'" data-step="'+E(step.id)+
          '" data-day="'+T()+'" data-rev="'+E(t.action_revision||'')+'" aria-label="Шаг сделан: '+E(step.t)+' · '+E(t.title)+'">Шаг сделан</button>':'')+
        button('grMatchOpen',step?'К подзадаче':'Открыть дело',t.id)+
        (t.estimate_min==null&&X.canEstimate?.(t)?'<button type="button" class="link" data-a="estimateOpen" data-v="matchedDecision" data-id="'+E(t.id)+'" data-day="'+T()+'">Оценить всю задачу</button>':'')+
        (step?'<button type="button" class="link" data-a="grMatchEdit" data-v="'+E(t.id)+'" data-step="'+E(step.id)+'" data-rev="'+E(t.action_revision||'')+'">'+
          (DAYPLAN.firstIncomplete(t)===step?'Изменить шаг':'Порядок и время шага')+'</button>':'')+button('grMatchPlan',t.recur&&t.recur!=='none'?'Расписание':step?'План всей задачи':t.due_date?'Перенести план':'Выбрать день',t.id)+'</div></div>';
    }
    var shown=filtered.slice(0,limit),left=filtered.length-shown.length;
    return (query.trim()?'<p class="growth-note" role="status">'+(filtered.length?'Найдено: '+filtered.length:'Нет совпадений по запросу.')+'</p>':'')+
      shown.map(row).join('')+(left?button('grMatchMore','Ещё совпадения · '+Math.min(left,5)+' из '+left):'');
  }
  function decisionMatchesView(matches){
    if(!matches.length)return '';
    var query=decisionLink.query||'',scopes=decisionScopes(matches);
    if(matches.length<=2||!scopes.some(s=>s.key===decisionLink.scope))decisionLink.scope='';
    return '<section class="decision-matches"><p><b>Уже есть с таким названием: '+matches.length+'</b></p>'+
      (matches.length>2&&scopes.length?'<label><span class="gl">План и срок</span><select id="gr-match-scope" class="fld"><option value="">Все совпадения</option>'+
        scopes.map(s=>'<option value="'+s.key+'"'+(s.key===decisionLink.scope?' selected':'')+'>'+s.label+' · '+s.count+'</option>').join('')+'</select></label>':'')+
      (matches.length>6||query?'<label><span class="gl">Найти дело или список</span><input id="gr-match-search" type="search" class="fld" style="box-sizing:border-box;width:100%;min-width:0" autocomplete="off" value="'+E(query)+'"></label>':'')+
      '<div id="gr-match-rows">'+decisionMatchRows(matches)+'</div></section>';
  }
  function updateDecisionMatches(more){
    var list=document.getElementById('gr-match-rows');
    if(!list||!sameGrowthUser(X.ME)||decisionLink?.epoch!==G.epoch)return;
    var matches=decisionMatches(decisionName());
    if(matches.length!==decisionLink.matches?.size||matches.some(function(m){return !decisionLink.matches.has(m.ref);})){X.render();return;}
    var start=decisionLink.limit||2;
    decisionLink.limit=more?start+5:2;
    list.innerHTML=decisionMatchRows(matches);
    if(more)list.querySelectorAll('[data-a="grMatchOpen"]')[start]?.focus();
  }
  function currentDecisionMatch(id,el){
    if(G.saving||!G.ok||!sameGrowthUser(X.ME)||decisionLink?.epoch!==G.epoch||!el?.isConnected||!el.closest('.decision-matches')||X.UI.sheet||
      UI.tab==='checkin'&&!savedCheckinToday()||journalStep&&journalStep.today!==T())return;
    var c=G.checkins.find(function(row){return row.day===decisionLink.day&&row.owner===X.ME;});
    if(text(c?.next_step).trim()!==decisionLink.title||X.D.tasks.concat(X.D.archivedTasks).some(function(t){return t.id===decisionLink.id;}))return;
    return decisionMatches(decisionName()).find(function(m){return m.task.id===id&&decisionLink.matches?.has(m.ref);});
  }
  function linkedPlanRef(t){
    return JSON.stringify([t.id,t.action_revision,t.title,t.list_id,t.due_date,t.due_time,t.deadline_date,t.estimate_min,t.recur]);
  }
  function decisionPlanButton(t){
    if(!X.personalPlanTask?.(t))return '';
    if(t.recur&&t.recur!=='none')return button('grDecisionPlan','Расписание',t.id);
    if(!linkedDecisionTask(t.id))return '';
    return '<button type="button" class="btn2" data-a="grDecisionPlan" data-v="'+E(t.id)+'" data-ref="'+E(linkedPlanRef(t))+
      '" data-day="'+E(T())+'"'+(G.saving?' disabled':'')+'>'+(t.due_date?'Сравнить дни':'Выбрать день')+'</button>';
  }
  function decisionEstimate(t){
    if(!X.canEstimate?.(t)||!linkedDecisionTask(t.id))return '';
    if(t.estimate_min!=null){
      var summary=X.decisionBalance?.(t);
      return summary?'<p class="growth-note" data-decision-balance>'+E(summary)+'</p>':'';
    }
    var note=t.due_date>T()?decisionLoad(t.due_date).note:'';
    return (note?'<p class="growth-note" data-decision-preview>'+E(note)+'</p>':'')+
      '<button type="button" class="link" data-a="estimateOpen" data-v="linkedDecision" data-id="'+E(t.id)+'" data-ref="'+E(linkedPlanRef(t))+'" data-day="'+E(T())+'">Оценить всю задачу</button>';
  }
  function decisionPlanCheck(id,el){
    if(el?.dataset.v==='linkedDecision'||el?.dataset.a==='grDecisionPlan'){
      var t=linkedDecisionTask(id)?.task;
      if(!t||!el.isConnected||X.UI.sheet||el.dataset.day!==T()||el.dataset.ref!==linkedPlanRef(t))return null;
      return {linked:true,id:id,day:decisionLink.day,today:T(),epoch:G.epoch,title:decisionLink.title,ref:el.dataset.ref};
    }
    var match=currentDecisionMatch(id,el);
    if(!match||el.dataset.v==='matchedDecision'&&(el.dataset.day!==T()||match.task.estimate_min!=null))return null;
    return {ref:match.ref,id:id,day:decisionLink.day,today:T(),epoch:G.epoch,title:decisionLink.title,step:match.step?.t||''};
  }
  function decisionPlanCurrent(check,t){
    if(!t||t.id!==check.id||G.saving||!G.ok||!sameGrowthUser(X.ME,check.epoch)||X.UI.view!=='growth'||
       T()!==check.today||decisionLink?.day!==check.day||decisionLink.title!==check.title||
       UI.tab==='checkin'&&!savedCheckinToday()||!['checkin','review'].includes(UI.tab))return false;
    var c=G.checkins.find(function(row){return row.day===check.day&&row.owner===X.ME;});
    if(check.linked)return linkedDecisionTask(t.id)?.task===t&&linkedPlanRef(t)===check.ref;
    return text(c?.next_step).trim()===check.title&&!X.D.tasks.concat(X.D.archivedTasks).some(function(row){return row.id===decisionLink.id;})&&
      decisionMatches(decisionName(),t)[0]?.ref===check.ref;
  }
  var effectLabels={yes:'Помогло',part:'Частично',no:'Не помогло',unsure:'Пока неясно'};
  function effectKey(user,day){return 'zd-step-effect-v1:'+user+':'+day;}
  function stepEffectRef(c,t){
    if(!c||!t||!sameGrowthUser(X.ME)||c.owner!==X.ME||!realDay(c.day)||!receiptId(t.id)||t.owner!==X.ME||
       !t.done||t.archived_at||t.assignee||X.hiddenTask(t)||!text(c.next_step).trim()||text(c.next_step).trim()!==t.title||
       typeof t.done_at!=='string'||!Number.isFinite(Date.parse(t.done_at)))return null;
    return {key:effectKey(X.ME,c.day),task:t.id,at:Date.parse(t.done_at)};
  }
  function effectValue(ref){
    if(!ref)return '';
    try{
      var data=JSON.parse(localStorage.getItem(ref.key)||'null');
      return data?.task===ref.task&&data.at===ref.at&&typeof data.answer==='string'&&Object.hasOwn(effectLabels,data.answer)?data.answer:'';
    }catch(e){return '';}
  }
  function effectFollowup(answer){
    if(!answer)return '';
    var prompts={yes:'Что стоит повторить?',part:'Что сработало, а что стоит упростить?',
      no:'Что помешало? Можно изменить подход или отложить шаг.',unsure:'Можно вернуться к оценке позже, когда будет виден результат.'};
    var action=answer==='yes'?'Записать, что получилось сегодня':answer==='no'?'Записать, что помешало сегодня':
      answer==='part'?'Обдумать следующий шаг на сегодня':'';
    return '<div class="growth-note"><span>'+prompts[answer]+'</span>'+
      (action?button('grEffectReflect',action,answer,'link next-toggle'):'')+'</div>';
  }
  function stepEffectView(c,t){
    var ref=stepEffectRef(c,t);
    if(!ref)return '';
    var answer=effectValue(ref);
    return '<div class="review-patterns" data-effect-day="'+c.day+'" data-completion="'+ref.at+'" data-effect-value="'+answer+'">'+
      '<b>Этот шаг помог?</b><span class="meta">Твоя оценка · только на этом устройстве</span>'+
      '<div class="growth-actions">'+Object.keys(effectLabels).map(function(key){
        return '<button type="button" class="fchip'+(answer===key?' on':'')+'" data-a="grEffect" data-v="'+key+'" aria-pressed="'+(answer===key)+'">'+effectLabels[key]+'</button>';
      }).join('')+(answer?button('grEffect','Убрать оценку','clear','link next-toggle'):'')+'</div>'+effectFollowup(answer)+'</div>';
  }
  function refreshEffect(key){
    if(X.UI.view!=='growth'||X.UI.sheet)return;
    if(UI.tab==='checkin'&&!reflection)refreshCheckinActions();
    else if(UI.tab==='review'||UI.tab==='checkin')X.render();
    if(key)document.querySelector('[data-a="grEffect"][data-v="'+key+'"]')?.focus({preventScroll:true});
  }
  function rateStep(answer,el,reflect){
    var box=el?.closest('[data-effect-day]'),link=decisionLink;
    if(!box?.isConnected||!link||!sameGrowthUser(X.ME,link.epoch)||!G.ok||G.saving||X.UI.sheet||
       box.dataset.effectDay!==link.day||!['review','checkin'].includes(UI.tab)||
       answer!=='clear'&&!Object.hasOwn(effectLabels,answer))return;
    var c=G.checkins.find(function(row){return row.day===link.day&&row.owner===X.ME;});
    var t=X.D.tasks.find(function(item){return item.id===link.id;});
    var ref=stepEffectRef(c,t);
    if(!ref||String(ref.at)!==box.dataset.completion||link.title!==t.title||UI.tab==='checkin'&&!savedCheckinToday()){
      refreshEffect();X.toast('Шаг изменился. Проверь запись.');return;
    }
    if(reflect){
      var field={yes:'win',no:'obstacle',part:'next_step'}[answer];
      if(!field||box.dataset.effectValue!==answer||effectValue(ref)!==answer){refreshEffect();return;}
      if(UI.tab!=='checkin'){
        var source=journalStep;
        rememberDays();leaveJournalStep();UI.tab='checkin';checkinFor(T());
        if(source&&source.today===T()&&source.day===c.day)reflection={form:UI.checkin,field:field,answer:answer,
          day:c.day,today:T(),owner:X.ME,epoch:G.epoch,task:t.id,title:t.title,at:ref.at,source:source};
        X.render();
      }
      var input=document.getElementById('gr-checkin-'+field);
      input?.focus({preventScroll:true});input?.scrollIntoView?.({block:'center'});
      return;
    }
    var owner=X.ME,epoch=G.epoch;
    try{
      var before=localStorage.getItem(ref.key);
      if(before!==null){
        var old=JSON.parse(before);
        if(!old||typeof old.at!=='number'||!receiptId(old.task)||typeof old.answer!=='string'||!Object.hasOwn(effectLabels,old.answer))throw Error();
      }
      if(effectValue(ref)!==box.dataset.effectValue){refreshEffect();X.toast('Оценка изменилась. Проверь её ещё раз.');return;}
      var after=answer==='clear'?null:JSON.stringify({task:ref.task,at:ref.at,answer:answer});
      if(before===after)return;
      if(after===null)localStorage.removeItem(ref.key);else localStorage.setItem(ref.key,after);
    }catch(e){X.toast('Не удалось сохранить оценку на устройстве.');return;}
    effectLinks.set(c.day,ref.task);
    refreshEffect(after?answer:box.dataset.effectValue);
    X.toast(after?'Оценка сохранена на устройстве':'Оценка убрана',function(){
      if(!sameGrowthUser(owner,epoch))return;
      try{
        if(localStorage.getItem(ref.key)!==after){X.toast('Оценка уже изменилась.');return;}
        if(before===null)localStorage.removeItem(ref.key);else localStorage.setItem(ref.key,before);
      }catch(e){X.toast('Не удалось вернуть оценку.');return;}
      refreshEffect();
    });
  }
  function journalLinkCurrent(check,t){
    if(!check||!G.ok||!sameGrowthUser(X.ME,check.epoch)||X.UI.view!=='growth'||
       !['review','checkin'].includes(UI.tab)||check.today!==T()||check.day!==decisionLink?.day||
       !t||decisionLink.id!==t.id||check.id!==t.id||check.ref!==linkedPlanRef(t)||decisionLink.title!==t.title||
       !personalAction(t)||t.list_id||t.assignee||!X.personalPlanTask?.(t)||t.recur&&t.recur!=='none')return false;
    var c=G.checkins.find(function(row){return row.day===check.day&&row.owner===X.ME;});
    return text(c?.next_step).trim()===t.title&&!decisionGoals(c,t).length;
  }
  function journalLinkButton(t){
    if(!linkedDecisionTask(t.id)||!A.journalGoalOpen||!G.goals.some(function(g){
      return g.owner===X.ME&&g.status==='active'&&(g.link_task_ids||[]).length<20;
    }))return '';
    var check={id:t.id,ref:linkedPlanRef(t),epoch:G.epoch,today:T(),day:decisionLink.day};
    if(!journalLinkCurrent(check,t))return '';
    return '<button type="button" class="btn2" data-a="journalGoalOpen" data-id="'+E(t.id)+'" data-day="'+check.today+
      '" data-v="'+check.day+'" data-rev="'+E(t.action_revision||'')+'">Связать с целью</button>';
  }
  function journalLinkCheck(id,el){
    var t=linkedDecisionTask(id)?.task;
    if(!t||!el?.isConnected||el.dataset.rev!==(t.action_revision||''))return null;
    var check={id:id,ref:linkedPlanRef(t),epoch:G.epoch,today:el.dataset.day,day:el.dataset.v};
    return journalLinkCurrent(check,t)?check:null;
  }
  function decisionGoals(c,t){
    if(!c||!personalAction(t)||t.assignee||c.owner!==X.ME||text(c.next_step).trim()!==t.title||!X.goalOrigins)return [];
    return X.goalOrigins('task',t);
  }
  function decisionGoalView(c,t){
    var links=decisionGoals(c,t);
    if(!links.length)return '';
    function row(link){
      var g=link.goal,value=g.current_value,unit=g.metric==='practice_minutes'?'мин практики':g.unit;
      var amount=value!=null&&Number.isFinite(+value)&&+g.target_value>0?
        ' · '+E(value)+' из '+E(g.target_value)+' '+E(unit||''):'';
      var status=g.status==='active'?'':' · '+E(STATUS[g.status]||g.status);
      return '<button type="button" class="day-goal" data-a="grDecisionGoal" data-v="'+E(g.id)+'" data-id="'+E(t.id)+'" data-day="'+c.day+'">'+
        'К цели: '+E(g.title)+(link.stage?' · этап '+link.stage:'')+status+amount+'</button>';
    }
    return '<div class="goal-origins" data-decision-goals>'+row(links[0])+
      (links.length>1?'<details><summary>Другие цели · '+(links.length-1)+'</summary>'+links.slice(1).map(row).join('')+'</details>':'')+
      (t.done&&links.some(function(link){return link.goal.metric==='manual';})?
        '<p class="meta">Выполнение дела не меняет ручной показатель. Если результат изменился, запиши замер в цели.</p>':'')+'</div>';
  }
  function openDecisionGoal(id,taskId,el){
    var link=decisionLink;
    if(!el?.isConnected||!el.closest('[data-decision-goals]')||!link||!sameGrowthUser(X.ME,link.epoch)||
       X.UI.sheet||G.saving||!G.ok||!['review','checkin'].includes(UI.tab)||link.id!==taskId||link.day!==el.dataset.day)return;
    var c=G.checkins.find(function(row){return row.day===link.day;});
    var t=X.D.tasks.find(function(item){return item.id===taskId;});
    if(!decisionGoals(c,t).some(function(l){return l.goal.id===id;})||link.title!==t.title||
       UI.tab==='checkin'&&!savedCheckinToday()){refreshEffect();X.toast('Связь изменилась. Проверь шаг.');return;}
    var state=growthNavState(),owner=X.ME,epoch=G.epoch,today=T(),day=link.day;
    openSourceGoal(id,{kind:'decision',id:taskId,restore:function(){
      if(!sameGrowthUser(owner,epoch)||G.saving)return false;
      window.SITENAV?.returning();
      restoreGrowthNav(today===T()?state:'review');
      if(today===T())decisionLink={day:day,id:taskId,epoch:epoch};
      X.render();
      var target=Array.from(document.querySelectorAll('[data-a="grDecisionGoal"]')).find(function(b){
        return b.dataset.id===taskId&&b.dataset.v===id;
      })||document.querySelector('[data-a="grStepBack"],[data-a="grOpenTask"],#gr-checkin-next_step,.review-days summary');
      var fold=target?.closest('details');if(fold)fold.open=true;
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
      return true;
    }});
  }
  function decisionName(){
    return decisionLink.shortName||decisionLink.title;
  }
  function shortDecision(day){
    if(decisionLink.shortName)return '<p><b>Название задачи:</b> '+E(decisionLink.shortName)+'</p>'+
      button('grShortName','Изменить название',day,'link');
    if(decisionLink.nameDraft==null){
      var first=decisionLink.title.split(/\n|[.!?;](?:\s|$)/)[0].trim();
      decisionLink.nameDraft=first.length<=160?first:first.slice(0,160).replace(/\s*\S+$/,'').trim();
    }
    return '<label><span class="gl">Короткое название задачи · до 160 знаков</span>'+
      '<input class="fld" id="gr-short-name" maxlength="160" autocomplete="off" value="'+E(decisionLink.nameDraft)+'"></label>'+
      '<p class="growth-note">Полный текст останется в записи. В задачу попадёт только название.</p>'+
      button('grShortName','Проверить название',day);
  }
  function decisionView(c,inline,context){
    if(!c||!X.intentTaskId)return '';
    var day=c.day,user=G.user,epoch=G.epoch;
    if(!decisionLink||decisionLink.day!==day||decisionLink.epoch!==epoch){
      var pending=decisionLink={day:day,epoch:epoch};
      X.intentTaskId(user,decisionKey(day)).then(function(id){pending.id=id;},function(){pending.error=true;}).then(function(){
        if(pending!==decisionLink||!sameGrowthUser(user,epoch)||X.UI.view!=='growth')return;
        if(UI.tab==='review')X.render();else if(UI.tab==='checkin')refreshCheckinActions();
      });
    }
    if(decisionLink.title!==text(c.next_step).trim()){
      decisionLink.query='';decisionLink.limit=2;decisionLink.separate=false;decisionLink.minutes=0;decisionLink.shortName='';decisionLink.nameDraft=null;decisionLink.scope='';
    }
    decisionLink.title=text(c.next_step).trim();
    var t=decisionLink.id&&X.D.tasks.concat(X.D.archivedTasks).find(function(item){return item.id===decisionLink.id&&item.owner===user;});
    var result=inline?'':'<p><b>Решение от '+E(X.fmtDM(day))+':</b> '+E(c.next_step)+'</p>';
    if(t&&X.hiddenTask(t))return result+'<p>Связанное дело в скрытом списке.</p>';
    if(t)return (inline?'':text(c.next_step).trim()===t.title?'<div class="growth-note">Решение от '+E(X.fmtDM(day))+'</div>':result)+'<p>Связанное дело: «'+E(t.title)+'» · <b>'+(t.done?'выполнено':t.archived_at?'в архиве':E(actionTiming(t)))+'</b></p>'+
      decisionGoalView(c,t)+(t.archived_at?'':t.done?(stepEffectView(c,t)||'<p>Что изменилось после этого дела? Оставь шаг, если он помог, или запиши другой.</p>')+button('grOpenTask','Открыть дело',t.id):
        linkedDecisionStart(t)+decisionEstimate(t)+'<div class="growth-actions">'+button('grOpenTask','Открыть дело',t.id)+
        decisionPlanButton(t)+journalLinkButton(t)+
        (A.dayStep?button('grDecisionStep',window.DAYPLAN?.firstIncomplete?.(t)?'К первой незакрытой подзадаче':'Добавить маленький шаг',t.id):'')+'</div>');
    if(!decisionLink.id)return result+(decisionLink.error?'Не удалось проверить связь.':'Проверяю связь…');
    if(decisionLink.title.length>160){
      result+=shortDecision(day);
      if(!decisionLink.shortName)return result;
    }
    var parent=completedStep(c);
    if(parent)return result+'<p role="status">Шаг выполнен · '+E(parent.title)+'. Сама задача остаётся открытой.</p>'+
      button('grOpenTask','Открыть дело',parent.id);
    var matches=decisionMatches(decisionName());
    if(matches.some(function(m){return !decisionLink.matches?.has(m.ref);}))decisionLink.separate=false;
    decisionLink.matches=new Set(matches.map(function(m){return m.ref;}));
    var p=remainingPlan(),full=p&&p.known>=p.capacity,minutes=decisionMinutes();
    if(context)context.todayBudget=!!minutes&&!matches.length;
    var today=minutes?decisionLoad(T(),minutes):null,tomorrow=decisionLoad(X.addDays(T(),1),minutes);
    decisionLink.todayLoad=today&&decisionSnapshot(T(),minutes,today);
    decisionLink.tomorrowLoad=decisionSnapshot(X.addDays(T(),1),minutes,tomorrow);
    var picker='<details class="day-fold decision-date"'+(decisionLink.pickerOpen?' open':'')+'><summary>Другой день</summary>'+
      '<div class="decision-days">'+(decisionLink.compareDays?decisionDays():button('grCompareDays','Сравнить 5 дней с '+E(X.fmtDM(X.addDays(T(),2))),T(),'link'))+'</div>'+
      '<label><span class="gl">День выполнения</span><input type="date" class="fld" style="box-sizing:border-box;width:100%;min-width:0" id="gr-decision-date" min="'+X.addDays(T(),2)+'" value="'+E(decisionLink.date||'')+'"></label>'+
      '<div id="gr-decision-choice" aria-live="polite">'+decisionDateChoice(day)+'</div></details>';
    return result+decisionMatchesView(matches)+(matches.length?'<details class="day-fold decision-separate"'+(decisionLink.separate?' open':'')+'><summary>Создать отдельную задачу</summary>':'')+(full&&inline?'<p class="growth-note">На сегодня свободного времени по плану не осталось.</p>':'')+
      (tomorrow.note?'<p class="growth-note">Завтра: '+E(tomorrow.note)+'</p>':'')+decisionCalendar(X.addDays(T(),1),tomorrow)+decisionBudget(X.addDays(T(),1))+
      decisionDuration(minutes,today,tomorrow)+(minutes?'<div class="growth-actions"'+(matches.length?'':' data-decision-today')+'>'+decisionCalendar(T(),today)+decisionBudget(T())+'</div>':'')+
      '<div class="growth-actions" role="group" aria-label="Создать задачу из шага">'+
      (full?'':button('grDecision','Добавить этот шаг на сегодня',day+':today'))+
      button('grDecision','Создать задачу без даты',day+':inbox')+
      (tomorrow.full?'':button('grDecision','На завтра',day+':tomorrow'))+'</div>'+picker+(matches.length?'</details>':'');
  }
  var reviewTitle='Обзор целей и восстановления';
  var reviewDetails='Открыть «Цели → Итоги». Проверить факты, нагрузку и выбрать один посильный следующий шаг.';
  function openReviewTask(){
    var target=X.addDays(T(),7);
    return X.D.tasks.filter(function(t){
      if(t.owner!==X.ME||t.done||t.archived_at||t.status==='archived')return false;
      // Keep user moves, including a return to the inbox. Don't match on a common title alone.
      return t.details===reviewDetails||t.title===reviewTitle&&t.due_date===target;
    }).sort(function(a,b){return (a.due_date||'9999').localeCompare(b.due_date||'9999');})[0];
  }
  var daysOpen=false,daysQuery='',daysLimit=6,daysObstacles=false,dayPattern=null;
  function observationKey(value){
    return text(value).trim().replace(/\s+/g,' ').toLocaleLowerCase('ru');
  }
  var patternExtra=0,patternIndex=new Map();
  function repeatedObservations(rows,includeSingle){
    var first=[],others=[];
    function rank(a,b){return b.days.size-a.days.size||b.latest.localeCompare(a.latest);}
    ['obstacle','win'].forEach(function(field){
      var groups=new Map();
      rows.forEach(function(c){
        if(c.owner!==X.ME||!realDay(c.day))return;
        var key=observationKey(c[field]);
        if(!/[\p{L}\p{N}]/u.test(key))return;
        if(!groups.has(key))groups.set(key,{field:field,key:key,days:new Set(),latest:'',label:''});
        var g=groups.get(key);
        g.days.add(c.day);
        if(c.day>g.latest){g.latest=c.day;g.label=text(c[field]).trim();}
      });
      var ordered=Array.from(groups.values()).filter(function(g){return includeSingle||g.days.size>=2;}).sort(rank);
      ordered.forEach(function(g,i){
        g.token=i?field+':'+i:field;
        (i?others:first).push(g);
      });
    });
    return first.concat(others.sort(rank));
  }
  function patternLabel(g){
    var snippet=Array.from(g.label);
    return (g.field==='win'?'Получилось':'Потребовало сил')+': «'+E(snippet.slice(0,84).join(''))+(snippet.length>84?'…':'')+'»';
  }
  function visiblePatterns(patterns){
    if(daysWithoutStep||effectFilter)return [];
    return patterns.filter(g=>(!daysObstacles||g.field==='obstacle')&&(!daysQuery.trim()||DAYPLAN.match({title:g.label},daysQuery)));
  }
  function patternHead(groups){
    return new Set(groups.map(g=>g.field)).size;
  }
  function resizePatterns(el,more){
    if(!el?.isConnected||UI.tab!=='review'||!sameGrowthUser(X.ME)||!G.ok||dayPattern||daysWithoutStep||effectFilter)return;
    var start=patternIndex.size;
    patternExtra=more?patternExtra+3:0;daysOpen=true;X.render();
    var target=more?document.querySelectorAll('.review-days [data-a="grPattern"]')[start]:document.querySelector('[data-a="grPatternsMore"]');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  }
  function patternPanel(patterns){
    patternIndex.clear();
    if(!patterns.length)return '';
    patterns=visiblePatterns(patterns);
    var primary=patternHead(patterns);
    var shown=patterns.slice(0,primary+patternExtra),remaining=patterns.length-shown.length;
    return '<div class="review-patterns"'+(!patterns.length?' hidden':'')+'><b>Повторялось в записях</b>'+shown.map(function(g){
      patternIndex.set(g.token,g);
      return button('grPattern',patternLabel(g)+'<br>Показать дни · '+g.days.size,g.token);
    }).join('')+(remaining?button('grPatternsMore','Ещё повторы · '+Math.min(3,remaining)):'')+
      (patternExtra&&shown.length>primary?button('grPatternsLess','Свернуть повторы',null,'link'):'')+
      '<span class="meta">Одинаковые формулировки в разные дни. Сначала — самые частые записи о трудностях и успехах.</span></div>';
  }
  // One decision at a time: the task identity belongs to the source date, not the text.
  var journalStep=null,yesterdayLink=null,quietStep=null;
  function stepQuietKey(user){return 'zd-step-quiet-v1:'+user;}
  function stepQuietValue(day){return T()+':'+day;}
  function stepQuiet(day){
    var key=stepQuietKey(G.user),value=stepQuietValue(day);
    if(quietStep?.key===key&&quietStep.value===value)return true;
    try{return localStorage.getItem(key)===value;}catch(e){return false;}
  }
  function promptCurrent(day,el){
    return !G.saving&&X.UI.view==='tasks'&&X.UI.tasksMode==='today'&&!X.UI.sheet&&el?.isConnected&&el.dataset.v===day&&
      yesterdayEntry()?.day===day&&!stepQuiet(day)&&yesterdayLink?.id&&yesterdayLink.day===day&&
      sameGrowthUser(yesterdayLink.user,yesterdayLink.epoch)&&!yesterdayLinked();
  }
  function yesterdayEntry(){
    if(!G.ok||!sameGrowthUser(X.ME)||!X.intentTaskId||!window.SITENAV?.captureReturn)return null;
    if(!blankTodayStep())return null;
    var today=T(),start=X.addDays(today,-7);
    var recent=G.checkins.reduce(function(latest,c){
      if(c.owner!==X.ME||c.day<start||c.day>=today||!realDay(c.day)||!text(c.next_step).trim())return latest;
      return !latest||c.day>latest.day?c:latest;
    },null);
    return recent&&!completedStep(recent)?recent:null;
  }
  function yesterdayLinked(){
    return X.D.tasks.concat(X.D.archivedTasks).some(function(t){return t.id===yesterdayLink.id&&t.owner===G.user;});
  }
  function yesterdayPrompt(){
    var c=yesterdayEntry();if(!c||stepQuiet(c.day))return '';
    var day=c.day,user=G.user,epoch=G.epoch;
    if(yesterdayLink?.day!==day||yesterdayLink.epoch!==epoch||yesterdayLink.user!==user){
      var link=yesterdayLink={day:day,user:user,epoch:epoch};
      X.intentTaskId(user,decisionKey(day)).then(function(id){
        if(yesterdayLink!==link||!sameGrowthUser(user,epoch))return;
        link.id=id;
        var slot=window.document?.getElementById('gr-yesterday');
        if(slot&&yesterdayEntry()?.day===day)slot.outerHTML=yesterdayPrompt();
      },function(){if(yesterdayLink===link)yesterdayLink=null;});
    }
    if(!yesterdayLink.id)return '<span id="gr-yesterday" hidden></span>';
    if(yesterdayLinked())return '';
    var label=day===X.addDays(T(),-1)?'Шаг из вчерашней записи':'Шаг из записи за '+E(X.fmtDM(day));
    return '<div class="day-actions">'+button('grYesterday',label,day)+button('grQuietStep','Скрыть на сегодня',day,'link')+'</div>';
  }
  function leaveJournalStep(){
    if(!journalStep)return;
    decisionLink=journalStep.previous;
    journalStep=null;
  }
  function focusJournalStep(day){
    var selector='[data-a="grJournalStep"][data-v="'+day+'"]';
    var target=document.querySelector((dayPattern?.fromList?'.pattern-steps ':'#gr-day-results article ')+selector)||
      document.querySelector('#gr-day-results [data-a="grEffectFilter"][aria-pressed="true"]')||
      document.querySelector(selector)||document.querySelector('.review-days summary');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
  }
  function blankTodayStep(){
    var day=T(),draft=UI.checkin?.day===day?{values:UI.checkin,dirty:UI.checkinDirty,conflict:UI.checkinConflict}:UI.checkinDrafts[day];
    var saved=G.checkins.find(function(c){return c.day===day&&c.owner===X.ME;});
    return !text(saved?.next_step).trim()&&!draft?.conflict&&!Object.hasOwn(draft?.dirty||{},'next_step')&&!text(draft?.values?.next_step).trim();
  }
  function draftTodayStep(value){
    if(!value||!blankTodayStep()){X.render();X.toast('Сегодняшний шаг уже изменился. Черновик сохранён в форме.');return;}
    leaveJournalStep();UI.tab='checkin';checkinFor(T());fillTodayStep(value);
  }
  function fillTodayStep(value){
    document.getElementById('gr-checkin-next_step')?.blur();
    setCheckinField('next_step',value);
    var draft=UI.checkin,epoch=G.epoch,user=X.ME;
    X.render();
    var field=document.getElementById('gr-checkin-next_step');
    field?.focus({preventScroll:true});field?.scrollIntoView?.({block:'center'});
    X.toast('Шаг в черновике на сегодня. Задача не создана.',function(){
      if(!sameGrowthUser(user,epoch)||G.saving||UI.checkin!==draft||draft.day!==T()||draft.next_step!==value||
         !Object.hasOwn(UI.checkinDirty,'next_step')||UI.checkinConflict||UI.checkinPhase)return;
      document.getElementById('gr-checkin-next_step')?.blur();
      setCheckinField('next_step','');X.render();
      document.getElementById('gr-checkin-next_step')?.focus({preventScroll:true});
    });
  }
  function remainingUnrated(rows){
    if(!journalStep?.queue||journalStep.today!==T()||effectFilter!=='unrated')return [];
    var current=unratedSteps(journalSelection(rows));
    return journalStep.queue.filter(function(item){
      var ref=current.get(item.day);
      return ref&&ref.task===item.task&&ref.at===item.at;
    });
  }
  function nextUnratedButton(rows){
    var remaining=remainingUnrated(rows);
    if(!remaining.length)return '';
    return button('grNextUnrated','Следующий шаг без оценки · '+remaining.length,remaining[0].day);
  }
  function journalStepView(rows){
    var c=rows.find(function(row){return row.day===journalStep.day&&row.owner===X.ME;});
    var valid=c&&text(c.next_step).trim()&&journalStep.today===T();
    return '<section class="growth-card" id="gr-journal-step">'+button('grStepBack',journalStep.restore?'К плану на сегодня':'К записям за '+periodName())+
      '<h2>Следующий шаг</h2>'+(valid?decisionView(c)+nextUnratedButton(rows)+
      (c.day<T()&&blankTodayStep()?button('grDraftStep','Взять за основу для шага на сегодня',c.day):''):'<p role="status">Запись изменилась. Вернись к записям за период.</p>')+'</section>';
  }
  function resetDays(keepPatterns){if(!keepPatterns)patternExtra=0;patternIndex.clear();leaveJournalStep();document.getElementById('gr-day-search')?.blur();daysLimit=6;daysQuery='';daysObstacles=false;daysWithoutStep=false;effectFilter='';obstacleSource=null;obstacleOffers.clear();helpfulDrafts.clear();dayPattern=null;}
  function rememberDays(){
    var panel=document.querySelector('.review-days');
    if(panel&&panel.dataset.epoch===String(G.epoch)){
      daysOpen=panel.open;
      var compare=panel.querySelector('.pattern-compare');
      if(dayPattern&&compare)dayPattern.compareOpen=compare.open;
    }
  }
  var effectFilter='',effectLinks=new Map(),helpfulDrafts=new Map();
  function journalEffects(rows){
    var values=new Map(),waiting=[],owner=X.ME,epoch=G.epoch,cache=effectLinks;
    if(!G.ok||!sameGrowthUser(owner)||!X.intentTaskId)return values;
    var tasks,completed;
    rows.forEach(function(c){
      if(c.owner!==owner||!text(c.next_step).trim()||!realDay(c.day))return;
      // Only resolve dates with a possible completed task. Title alone never proves a link.
      if(!completed)completed=new Set(X.D.tasks.filter(function(t){return t.done&&t.owner===owner&&!t.archived_at;}).map(function(t){return t.title;}));
      if(!completed.has(text(c.next_step).trim()))return;
      if(!cache.has(c.day)){
        cache.set(c.day,null);
        waiting.push(X.intentTaskId(owner,decisionKey(c.day)).then(function(id){
          if(cache===effectLinks&&sameGrowthUser(owner,epoch))cache.set(c.day,id);
        },function(){/* Without a verified link, do not attribute an answer. */}));
      }
      var id=cache.get(c.day);
      if(!id)return;
      if(!tasks)tasks=new Map(X.D.tasks.map(function(t){return [t.id,t];}));
      var answer=effectValue(stepEffectRef(c,tasks.get(id)));
      if(answer)values.set(c.day,answer);
    });
    if(waiting.length)Promise.all(waiting).then(function(){
      if(cache!==effectLinks||!sameGrowthUser(owner,epoch)||X.UI.view!=='growth')return;
      if(UI.tab==='review'&&!journalStep)updateDays();
      if(UI.tab==='checkin'&&obstacleHistory?.open)refreshObstacleHistory();
    });
    return values;
  }
  function unratedSteps(rows){
    var found=new Map(),tasks;
    rows.forEach(function(c){
      var id=effectLinks.get(c.day);
      if(!id)return;
      if(!tasks)tasks=new Map(X.D.tasks.map(function(t){return [t.id,t];}));
      var ref=stepEffectRef(c,tasks.get(id));
      if(!ref)return;
      try{
        var raw=localStorage.getItem(ref.key);
        if(raw!==null){
          var saved=JSON.parse(raw);
          if(!saved||!receiptId(saved.task)||typeof saved.at!=='number'||typeof saved.answer!=='string'||
             !Object.hasOwn(effectLabels,saved.answer)||saved.task===ref.task&&saved.at===ref.at)return;
        }
        found.set(c.day,ref);
      }catch(e){} // An unreadable answer is not evidence that the step is unrated.
    });
    return found;
  }
  function effectSummary(values){
    if(!values.size&&(!effectFilter||effectFilter==='unrated'))return '';
    var counts={};
    values.forEach(function(answer){counts[answer]=(counts[answer]||0)+1;});
    var list=['all'].concat(Object.keys(effectLabels)).map(function(key){
      var count=key==='all'?values.size:counts[key]||0,active=effectFilter===key;
      if(!count&&!active)return '';
      return '<button type="button" class="fchip'+(active?' on':'')+'" data-a="grEffectFilter" data-v="'+key+'" aria-pressed="'+active+'">'+
        (key==='all'?'С оценкой':effectLabels[key])+' · '+count+'</button>';
    }).join('');
    return '<div class="growth-card" data-effect-summary><b>Помог ли шаг?</b>'+
      '<p class="meta">Твои оценки на этом устройстве · по датам записей, а не выполнения. Отбор меняет список ниже.</p>'+
      '<div class="growth-actions">'+list+(effectFilter?button('grEffectFilter','Снять отбор','clear','link next-toggle'):'')+'</div></div>';
  }
  function reviewDayCard(c,answer){
    var facts=[],note=text(c.obstacle).trim(),step=text(c.next_step).trim();
    if(!dayPattern&&answer==='yes'&&c.day<T()&&blankTodayStep()&&step&&step.length<=160)
      helpfulDrafts.set(c.day,{today:T(),step:step,epoch:G.epoch});
    if(note&&!text(c.next_step).trim())obstacleOffers.set(c.day,{day:c.day,note:note,today:T(),owner:X.ME,epoch:G.epoch});
    ['sleep_hours','energy','stress'].forEach(function(k){
      var v=CS.value(k,c[k]);
      if(v!==null&&CS.valid(k,v))facts.push(k==='sleep_hours'?'Сон: '+String(v).replace('.',',')+' ч':CHECKIN_LABELS[k]+': '+v+'/5');
    });
    return '<article class="growth-card" tabindex="-1" data-review-date="'+E(c.day)+'" aria-label="Запись: '+E(X.dayWord(c.day))+'"><div class="meta">'+E(X.dayWord(c.day))+'</div>'+
      (facts.length?'<p>'+facts.join(' · ')+'</p>':'')+
      (c.win?'<p><b>Получилось:</b> '+E(c.win)+'</p>':'')+(c.obstacle?'<p><b>Потребовало сил:</b> '+E(c.obstacle)+'</p>':'')+
      (text(c.next_step).trim()?'<p><b>Дальше:</b> '+E(c.next_step)+'</p>':'')+
      (answer?'<p class="meta">Твоя оценка: '+effectLabels[answer]+'</p>':'')+
      '<div class="growth-actions">'+(text(c.next_step).trim()&&X.intentTaskId?button('grJournalStep','К шагу',c.day):'')+
      (helpfulDrafts.has(c.day)?button('grHelpfulDraft','В черновик на сегодня',c.day):'')+
      (obstacleOffers.has(c.day)?button('grObstacleStep',blankTodayStep()?'Наметить шаг на сегодня':'К шагу на сегодня',c.day):'')+
      button('grCheckinEdit','Изменить запись',c.day)+'</div></article>';
  }
  function patternIncludes(c,match){
    return c.owner===X.ME&&match.days.has(c.day)&&observationKey(c[match.field])===match.key&&
      (!match.pair||observationKey(c[match.pair.field])===match.pair.key);
  }
  function relatedNotes(rows,match){
    var field=match.field==='win'?'obstacle':'win';
    var source=rows.filter(function(c){return c.owner===X.ME&&match.days.has(c.day)&&observationKey(c[match.field])===match.key;});
    return repeatedObservations(source,true).filter(function(g){return g.field===field;});
  }
  function patternComparison(match){
    var ranges=comparisonRange(periodStart(T()));
    if(!ranges||match.pair)return '';
    var values=ranges.map(function(range){
      var days=new Set(),hits=new Set();
      G.checkins.forEach(function(c){
        if(c.owner!==X.ME||!realDay(c.day)||c.day<range.from||c.day>range.to)return;
        var key=observationKey(c[match.field]);
        if(!/[\p{L}\p{N}]/u.test(key))return;
        days.add(c.day);
        if(key===match.key)hits.add(c.day);
      });
      return {days:days.size,hits:hits.size,label:range.label};
    });
    if(!values.every(v=>v.days))return '';
    return '<details class="day-fold pattern-compare"'+(match.compareOpen?' open':'')+'><summary>Сравнить упоминания</summary>'+
      values.map(v=>'<p>'+E(v.label)+' · '+v.hits+' из '+v.days+' дн.</p>').join('')+
      '<span class="meta">Учтены дни с записью «'+(match.field==='win'?'Получилось':'Потребовало сил')+'». Сегодня не учитывается. Это частота записей, а не событий.</span></details>';
  }
  function patternPair(rows,match){
    var options=relatedNotes(rows,match);
    var group=match.pair?options.find(function(g){return g.key===match.pair.key;}):options[0];
    match.suggestion=group;
    if(!group&&!match.pair)return '';
    var note=group?patternLabel(group)+' · '+group.days.size+' из '+match.days.size+' дн.':'Записи изменились. Совпадений больше нет.';
    var action=match.pair?'Все дни этого повтора':group.days.size<match.days.size?'Только эти дни и шаги':'';
    return '<div class="pattern-pair"><p>'+note+'</p>'+
      '<span class="meta">Из записей за те же дни. Это не объяснение причины.</span>'+
      (action?button('grPatternPair',action,null,'link next-toggle'):'')+'</div>';
  }
  function journalSelection(rows){
    return rows.filter(function(c){
      if(dayPattern)return patternIncludes(c,dayPattern);
      return daysObstacles?text(c.obstacle).trim()&&DAYPLAN.match({title:c.obstacle},daysQuery):
        DAYPLAN.match({title:c.win,details:[c.obstacle,c.next_step].join(' ')},daysQuery);
    });
  }
  function dayResults(rows,periodEffects){
    var filtered=journalSelection(rows);
    obstacleOffers.clear();helpfulDrafts.clear();
    var pending=daysObstacles?filtered.filter(function(c){return !text(c.next_step).trim();}):[];
    var filter=daysObstacles&&(daysWithoutStep||pending.length&&pending.length<filtered.length)?
      '<button type="button" class="fchip'+(daysWithoutStep?' on':'')+'" data-a="grObstacleMissing" aria-pressed="'+daysWithoutStep+'">Без следующего шага · '+pending.length+'</button>':'';
    if(daysObstacles&&daysWithoutStep)filtered=pending;
    var effects=new Map();
    filtered.forEach(function(c){
      if(periodEffects.has(c.day))effects.set(c.day,periodEffects.get(c.day));
    });
    var unrated=unratedSteps(filtered),checking=effectFilter==='unrated';
    filter+=effectSummary(effects);
    if(unrated.size||checking)filter+='<div data-unrated><button type="button" class="fchip'+(checking?' on':'')+
      '" data-a="grEffectFilter" data-v="unrated" aria-pressed="'+checking+'">Выполнено без оценки · '+unrated.size+'</button>'+
      (checking?'<p class="meta">По датам записей. Оценка на этом устройстве необязательна.</p>'+
        (!effects.size?button('grEffectFilter','Снять отбор','clear','link next-toggle'):''):'')+'</div>';
    if(effectFilter)filtered=filtered.filter(function(c){
      return checking?unrated.has(c.day):effectFilter==='all'?effects.has(c.day):effects.get(c.day)===effectFilter;
    });
    if(dayPattern)filter+=patternSteps(filtered);
    var left=filtered.length-daysLimit;
    return filter+'<p class="meta" role="status">'+(filtered.length?'Показано: '+Math.min(daysLimit,filtered.length)+' из '+filtered.length:'Совпадений нет')+'</p>'+
      '<div class="growth-grid">'+filtered.slice(0,daysLimit).map(function(c){return reviewDayCard(c,effects.get(c.day));}).join('')+'</div>'+
      (left>0?button('grMoreDays','Ещё '+Math.min(left,6)):'')+
      (daysLimit>6&&filtered.length>6?button('grFewerDays','К первым шести записям',null,'link next-toggle'):'')+
      (daysQuery||daysObstacles?button('grResetDays','Сбросить фильтры'):'');
  }
  function resizeDayList(el,more){
    if(!el?.isConnected||!el.closest('#gr-day-results')||!sameGrowthUser(X.ME)||UI.tab!=='review'||X.UI.sheet||journalStep)return;
    var index=more?daysLimit:0;
    daysLimit=index+6;updateDays();
    var first=document.querySelectorAll('#gr-day-results [data-review-date]')[index]||document.querySelector('.review-days summary');
    first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'start'});
  }
  function updateDays(refreshPatterns){
    var list=document.getElementById('gr-day-results');
    if(list&&G.user===X.ME){
      var rows=reviewData(periodStart(T())).checkins,effects=journalEffects(rows);
      if(refreshPatterns&&!dayPattern){
        var host=document.getElementById('gr-pattern-list'),patterns=repeatedObservations(rows);
        if(host)host.innerHTML=patternPanel(patterns);
        var jump=document.querySelector('.period-line [data-a="grReviewJump"]');
        if(jump)jump.textContent=reviewJumpLabel(rows,patterns);
      }
      var badge=document.getElementById('gr-day-effect-count');
      if(badge)badge.textContent=effectCount(effects);
      var active=document.activeElement,article=active?.closest('[data-review-date]');
      var day=list.contains(article)&&article?.dataset.reviewDate;
      list.innerHTML=dayResults(rows,effects);
      if(day){
        var restored=Array.from(list.querySelectorAll('[data-review-date]')).find(row=>row.dataset.reviewDate===day);
        var control=restored&&Array.from(restored.querySelectorAll('[data-a]')).find(b=>b.dataset.a===active.dataset.a);
        (control||restored)?.focus({preventScroll:true});
      }
    }
  }
  // Resolve only the source date, never send journal text to look up a task.
  function patternStepStatus(id,day){
    if(id===null)return 'Связь не проверена';
    if(!id)return 'Проверяю связь…';
    var t=X.D.tasks.concat(X.D.archivedTasks).find(function(item){return item.id===id&&item.owner===X.ME;});
    if(!t)return 'К шагу';
    if(X.hiddenTask(t))return 'Дело в скрытом списке';
    var current=G.checkins.find(function(c){return c.day===day&&c.owner===X.ME;});
    if(text(current?.next_step).trim()!==t.title)return 'Текст дела отличается · сверить';
    var answer=effectValue(stepEffectRef(current,t));
    return t.archived_at?'Дело в архиве':t.done?'Дело выполнено'+(answer?' · Твоя оценка: '+effectLabels[answer]:''):'Дело: '+actionTiming(t);
  }
  function priorHelpful(match){
    if(!match||match.field!=='obstacle'||match.pair||effectFilter||!blankTodayStep())return null;
    var today=T(),start=periodStart(today),from=X.addDays(today,-30),key=match.key;
    var rows=G.checkins.filter(c=>c.owner===X.ME&&realDay(c.day)&&c.day>=from&&c.day<=today&&observationKey(c.obstacle)===key);
    if(new Set(rows.filter(c=>c.day>=start).map(c=>c.day)).size<2)return null;
    var steps=rows.filter(c=>text(c.next_step).trim()).sort((a,b)=>b.day.localeCompare(a.day));
    var answers=journalEffects(steps),seen=new Set();
    for(var c of steps){
      var step=text(c.next_step).trim(),normalized=observationKey(step);
      // Do not suggest an older success over a newer attempt with the same wording.
      if(seen.has(normalized))continue;
      seen.add(normalized);
      if(answers.get(c.day)!=='yes')continue;
      if(c.day>=start)return null;
      if(step.length<=160)return {day:c.day,step:step,today:today,key:key};
    }
    return null;
  }
  function priorHelpfulView(match){
    var ref=match.prior=priorHelpful(match);
    if(!ref)return '';
    return '<div class="growth-note" data-prior-helpful><b>До этого периода · '+E(X.fmtDM(ref.day))+'</b>'+
      '<p>Та же трудность · твоя оценка «Помогло»: '+E(ref.step)+'</p>'+
      button('grPriorHelpful','В черновик на сегодня',ref.day,'link next-toggle')+'</div>';
  }
  function patternSteps(rows){
    var match=dayPattern,owner=X.ME,epoch=G.epoch;
    if(!match||!X.intentTaskId)return '';
    var draftable=blankTodayStep(),today=T();
    match.drafts=new Map();
    var choices=rows.filter(function(c){return patternIncludes(c,match)&&text(c.next_step).trim();})
      .sort(function(a,b){return b.day.localeCompare(a.day);});
    var list=choices.slice(0,match.limit).map(function(c){
      var day=c.day;
      if(!match.links.has(day)){
        match.links.set(day,undefined);
        X.intentTaskId(owner,decisionKey(day)).catch(function(){return null;}).then(function(id){
          if(!sameGrowthUser(owner,epoch)||match!==dayPattern)return;
          match.links.set(day,id);
          var status=document.querySelector('.pattern-steps [data-v="'+day+'"] .meta');
          if(status)status.textContent=patternStepStatus(id,day);
        });
      }
      var step=text(c.next_step).trim(),label=Array.from(step);
      var open=button('grJournalStep',E(X.fmtDM(day))+' · '+E(label.slice(0,100).join(''))+(label.length>100?'…':'')+
        '<br><span class="meta">'+E(patternStepStatus(match.links.get(day),day))+'</span>',day);
      if(!draftable||day>=today||label.length>100||step.length>160)return open;
      match.drafts.set(day,{today:today,step:step});
      return '<div class="pattern-action">'+open+
        '<button type="button" class="link" data-a="grPatternDraft" data-v="'+day+'" aria-label="В черновик на сегодня: шаг от '+E(X.fmtDM(day))+'"'+
        (G.saving?' disabled':'')+'>В черновик</button></div>';
    }).join('');
    return '<div class="review-patterns pattern-steps">'+(list?
      '<b>Шаги из этих записей</b><span class="meta">Выполнение дела само по себе не показывает, помогло ли оно.</span>'+list+
      (choices.length>match.limit?button('grMorePatternSteps','Ещё шаги · '+Math.min(3,choices.length-match.limit)):''):
      (effectFilter?'<span>Нет шагов с выбранной оценкой.</span>':'<span>В этих записях нет следующих шагов.</span>'))+
      priorHelpfulView(match)+button('grPatternToday','Перейти к шагу на сегодня',T())+'</div>';
  }
  window.addEventListener('storage',function(e){
    if(!G.ok||!sameGrowthUser(X.ME)||X.UI.view!=='growth'||X.UI.sheet||G.saving)return;
    var prefix=effectKey(X.ME,'');
    if(!e.key?.startsWith(prefix))return;
    var day=e.key.slice(prefix.length);
    if(!realDay(day))return;
    if(UI.tab==='checkin'&&obstacleHistory?.open)refreshObstacleHistory();
    if(UI.tab==='checkin'&&reflection?.day===day){X.render();return;}
    if(decisionLink?.day===day&&(journalStep||UI.tab==='checkin')){refreshEffect();return;}
    if(UI.tab!=='review'||journalStep||day>T())return;
    if(day<periodStart(T())){
      if(dayPattern?.field==='obstacle'&&day>=X.addDays(T(),-30))updateDays();
      return;
    }
    if(decisionLink?.day===day||dayPattern?.days.has(day))X.render();
    else updateDays();
  });
  function effectCount(effects){return effects.size?' · оценок шагов: '+effects.size:'';}
  function reviewJumpLabel(rows,patterns){
    if(daysQuery||daysObstacles||daysWithoutStep||effectFilter)return 'К отбору';
    return patterns.length?'Повторы · '+patterns.length:'Записи · '+rows.length;
  }
  function reviewDays(rows,patterns){
    var effects=journalEffects(rows);
    if(dayPattern){
      var updated=patterns.find(function(g){return g.field===dayPattern.field&&g.key===dayPattern.key;});
      if(updated)Object.assign(dayPattern,updated);else dayPattern=null;
    }
    var active=dayPattern?'<div class="review-patterns"><b>'+patternLabel(dayPattern)+'</b><span>'+
      (dayPattern.field==='win'?'Что помогло в эти дни и что можно повторить?':'Что можно изменить в следующий раз? Сравни, что получилось в эти дни.')+
      '</span>'+patternPair(rows,dayPattern)+patternComparison(dayPattern)+button('grResetDays',dayPattern.origin?.query||dayPattern.origin?.obstacles?'К отбору записей':'Ко всем записям')+'</div>':'';

    return '<details class="day-fold review-days" data-epoch="'+G.epoch+'"'+(daysOpen?' open':'')+'><summary>Записи по дням · '+rows.length+(patterns.length?' · есть повторы':'')+'<span id="gr-day-effect-count">'+effectCount(effects)+'</span></summary>'+
      (rows.length?(active||((rows.length>1||daysQuery||daysObstacles)?
        '<label><span class="gl">Поиск по записям</span><input class="fld" type="search" autocomplete="off" id="gr-day-search" value="'+E(daysQuery)+'"></label>'+
        '<label><input type="checkbox" id="gr-day-obstacles"'+(daysObstacles?' checked':'')+'> Только «Потребовало сил»</label><div id="gr-pattern-list">'+patternPanel(patterns)+'</div>':''))+
        '<div id="gr-day-results">'+dayResults(rows,effects)+'</div>':'<p>За этот период записей нет.</p>')+'</details>';
  }
  function reviewView(){
    if(journalStep)return journalStepView(journalStep.restore?G.checkins:reviewData(periodStart(T())).checkins);
    var scheduled=openReviewTask();
    var r=reviewData(periodStart(T())),prior=G.checkins.filter(function(c){return c.day<=T()&&text(c.next_step).trim();})
      .sort(function(a,b){return b.day.localeCompare(a.day);})[0];
    var hint=nextStep(r,prior),ranges=comparisonRange(r.start),patterns=repeatedObservations(r.checkins);
    var jump=period!=='day'&&r.checkins.length?button('grReviewJump',reviewJumpLabel(r.checkins,patterns),period,'link'):'';
    var observations=window.MIND?.periodRecords?.(ranges?.[0].from||X.addDays(r.start,-7),T());
    function stat(label,a,suffix){return '<div class="growth-stat"><b>'+(a.value==null?'Нет данных':E(a.value)+(suffix||''))+'</b><span>'+label+'</span><small>'+a.count+' '+X.plural(a.count,'запись','записи','записей')+'</small></div>';}
    return '<div class="period-picker" role="group" aria-label="Период обзора">'+[['day','Сегодня'],['week','Неделя'],['month','Месяц']].map(function(a){
      return '<button data-a="grPeriod" data-v="'+a[0]+'" aria-pressed="'+(a[0]===period)+'">'+a[1]+'</button>';
    }).join('')+'</div><div class="period-line"><div class="date">'+E(periodDates(r.start,T()))+'</div>'+jump+'</div>'+
      '<div class="period-grid">'+goalFacts(r)+periodFacts(r,observations)+'</div>'+balance(r)+
      '<div class="growth-stats"><div class="growth-stat"><b>'+(r.sessions.length?r.minutes+' мин':'Нет записей')+'</b><span>практика</span><small>'+
      (r.sessions.length+' '+X.plural(r.sessions.length,'занятие','занятия','занятий'))+'</small></div>'+
      stat('отмеченный сон в среднем',r.sleep,' ч')+stat('энергия по ощущениям',r.energy,' / 5')+stat('напряжение по ощущениям',r.stress,' / 5')+
      '</div>'+comparePeriods(ranges,observations)+'<section class="growth-card"><h2>Что попробовать дальше</h2>'+
      decisionView(prior)+
      (hint?'<p>'+E(hint)+'</p>':'')+'<div class="growth-actions">'+button('grCheckinEdit','Записать итог и шаг',T(),'btn')+
      (scheduled&&X.hiddenTask(scheduled)?'<span class="growth-note">Обзор уже есть в скрытом списке.</span>':button('grReviewTask',scheduled?'Открыть обзор · '+(scheduled.due_date?E(X.fmtDM(scheduled.due_date)):'без даты'):'Обзор через неделю',scheduled?.id||'new'))+(period==='week'?button('grAsk','Разобрать последние 7 дней с помощником'):'')+'</div></section>'+
      reviewDays(r.checkins,patterns);
  }
  function view(){ensure();if(UI.tab!=='checkin'||reflection?.form!==UI.checkin)reflection=null;if(UI.tab!=='checkin'||obstacleSource?.form!==UI.checkin)obstacleSource=null;rememberDays();rememberHabitReview();var h='<section class="growth-view"><div class="top"><div><div class="date">'+E(X.fmtLong(T()))+'</div><h1 class="dh">Цели</h1></div><div class="tbtns">'+button('grReload','Обновить')+'</div></div>';
    if(!G.ok)return h+'<div class="empty">'+E(G.error||'Загружаю цели и практику…')+'</div></section>';
    h+='<div class="tabs growth-tabs">'+[['goals','Цели'],['skills','Практика'],['checkin','Состояние'],['review','Итоги']].map(function(p){return '<button type="button" data-a="grTab" data-v="'+p[0]+'" class="'+(UI.tab===p[0]?'on':'')+'" aria-pressed="'+(UI.tab===p[0])+'"'+(G.saving?' disabled':'')+'>'+p[1]+'</button>';}).join('')+'</div>';
    return h+checkinDraftLinks()+(UI.tab==='skills'?practiceView():UI.tab==='checkin'?checkinView():UI.tab==='review'?reviewView():goalsView())+'</section>';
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
      var payload=Object.assign({},row,{id:draft.id,owner:user});
      if(table==='growth_goals'&&!payload.aspiration)delete payload.aspiration;
      if(table==='growth_goals'&&payload.life_area==null)delete payload.life_area;
      if(table==='growth_goals'&&!payload.link_list_ids?.length)delete payload.link_list_ids;
      var saved=await q(sb.from(table).insert(payload).select().single());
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
  function validateGoal(d){
    var lists=d.link_list_ids??[];
    if(!Array.isArray(lists)||lists.length>20||new Set(lists).size!==lists.length||lists.some(function(id){return typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);}))throw Error('Выбери до 20 разных списков.');
    var why=String(d.aspiration||'').trim().replace(/\s+/g,' ');
    if(why.length>160||/[\x00-\x1f\x7f]/.test(why))throw Error('Сократи личную причину до 160 знаков');
    var label=cleanArea(d.life_area);
    if((d.customArea&&!label)||label.length>48||/[\x00-\x1f\x7f]/.test(label))throw Error('Впиши направление до 48 знаков');
    var target=num(d.target_value),value=num(d.current_value);if(!d.title.trim())throw new Error('Сформулируй наблюдаемый результат');if(!DOMAINS[d.domain]||['manual','practice_minutes'].indexOf(d.metric)<0)throw new Error('Выбери направление и способ подсчёта');if(!(target>0&&target<=1000000))throw new Error('Цель должна быть больше нуля');if(d.metric==='manual'&&!(value!==null&&value>=0&&value<=10000000))throw new Error('Проверь текущий результат');if(d.due_day&&(!realDay(d.due_day)||d.due_day<d.started_on))throw new Error('Срок не может быть раньше начала цели');if(d.link_task_ids.length>20||d.link_habit_ids.length>20)throw new Error('Свяжи не больше 20 задач и привычек');return{title:d.title.trim().slice(0,160),aspiration:why||null,domain:d.domain,life_area:label||null,metric:d.metric,target_value:target,current_value:d.metric==='practice_minutes'?0:value,unit:d.metric==='practice_minutes'?'мин':d.unit.trim().slice(0,40)||'раз',started_on:d.started_on,due_day:d.due_day||null,note:d.note.slice(0,2000),link_list_ids:lists.slice(),link_task_ids:d.link_task_ids.slice(),link_habit_ids:d.link_habit_ids.slice()};}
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
    var guards=new Set(keys.filter(function(key){return key!=='title'&&key!=='note'&&key!=='aspiration';}));
    if(guards.has('current_value')||guards.has('unit')||guards.has('target_value'))guards.add('metric');
    if(guards.has('metric')){
      // A value, unit and target must still describe the same measurement.
      ['current_value','unit','target_value'].forEach(function(key){guards.add(key);});
    }
    var textKeys=Object.keys(goalTextLabels).filter(function(key){return keys.includes(key);});
    function write(version){
      var query=sb.from('growth_goals').update(changes).eq('id',d.id).eq('owner',user);
      if(textKeys.length)query=version==null?query.is('updated_at',null):query.eq('updated_at',version);
      guards.forEach(function(key){
        var value=base[key];
        query=value==null?query.is(key,null):query.eq(key,Array.isArray(value)?'{'+value.join(',')+'}':value);
      });
      return q(query.select().maybeSingle());
    }
    var saved=await write(base.updated_at);
    if(!saved&&textKeys.length&&sameGrowthUser(user,epoch)&&UI.goal===d){
      var fresh=await q(sb.from('growth_goals').select('id,updated_at,title,aspiration,note').eq('id',d.id).eq('owner',user).maybeSingle());
      if(!sameGrowthUser(user,epoch)||UI.goal!==d)return;
      if(fresh&&fresh.updated_at&&fresh.updated_at!==base.updated_at){
        var values={},conflicts=[];
        Object.keys(goalTextLabels).forEach(function(key){
          var value=values[key]=fresh[key]??'';
          if(!textKeys.includes(key))d[key]=value;
          else if(value!==(base[key]??'')&&value!==(row[key]??''))conflicts.push(key);
        });
        // Rebase only text. Keep the original guards for measurements and links.
        d.base_goal=Object.assign({},base,values,{updated_at:fresh.updated_at});
        if(conflicts.length){
          d.editConflict=true;d.textConflict={keys:conflicts,values:values};
          throw Error('Выбери текст для цели. Черновик сохранён в форме.');
        }
        if(keys.every(function(key){return textKeys.includes(key)&&values[key]===(row[key]??'');}))return fresh;
        // One bounded retry; another concurrent edit must not be overwritten.
        saved=await write(fresh.updated_at);
      }
    }
    if(!saved){
      d.editConflict=true;
      await refreshAfterWrite(user,epoch);
      throw new Error('Цель или её связи уже изменились. Открой цель снова, чтобы не потерять новые данные.');
    }
    return saved;
  }
  function sameGrowthUser(user,epoch){return !!user&&X.ME===user&&G.user===user&&(epoch===undefined||G.epoch===epoch);}
  function practiceHasInput(d){return watches.has(d)||d.id||d.skill_name||d.focus||d.result||d.day!==T()||text(d.minutes)!==''||(d.goal_id&&d.goal_id!==d.goal_prefill);}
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
  async function savePractice(retryId,entry){
    if(G.saving)return;
    var user=X.ME,d=entry||UI.practice||emptyPractice(),epoch=G.epoch,token={},returnTo=null;
    if(d.textConflict){focusGoalConflict();return;}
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
          if(entry&&(!entryGoal(entry.goal_id)||entries.get(entry.goal_id)!==entry||entry.closed))throw Error('Цель изменилась. Проверь её перед записью.');
          if(entry&&entry.day<entryGoal(entry.goal_id).started_on)throw Error('До начала цели занятие можно добавить в журнал, но оно не войдёт в результат.');
          var row=practiceRow(d);
          if(d.id){
            var base=d.base_practice,changes={};
            Object.keys(row).forEach(function(k){if(row[k]!==base[k])changes[k]=row[k];});
            var edited=Object.keys(practiceTextLabels).filter(function(key){return Object.hasOwn(changes,key);});
            if(edited.length){
              var remote=await q(sb.from('skill_sessions').select('id,skill_name,focus,result').eq('id',d.id).eq('owner',user).maybeSingle());
              if(!active()||d!==UI.practice)return;
              if(!remote){d.editConflict=true;await refreshAfterWrite(user,epoch);throw Error('Запись удалена. Текст остался в форме.');}
              var keys=[],values={};
              edited.forEach(function(key){
                var value=values[key]=remote[key]??'';
                if(value===row[key])delete changes[key];
                else if(value!==(base[key]??''))keys.push(key);
              });
              if(keys.length){
                d.editConflict=true;d.textConflict={keys:keys,values:values};
                d.base_practice=Object.assign({},base,values);
                throw Error('Выбери текст занятия. Черновик остался в форме.');
              }
            }
            if(Object.keys(changes).length){
              var update=sb.from('skill_sessions').update(changes).eq('id',d.id).eq('owner',user);
              // Keep free text out of URL filters. Compare structured fields at write time.
              ['minutes','day','goal_id'].forEach(function(k){
                if(Object.hasOwn(changes,k))update=base[k]==null?update.is(k,null):update.eq(k,base[k]);
              });
              if(!await q(update.select('id').maybeSingle())){
                if(!active())return;
                d.editConflict=true;await refreshAfterWrite(user,epoch);
                throw Error('Запись изменилась или удалена. Проверь журнал перед повторной правкой.');
              }
            }
            if(!active())return;
            finishEdit('practice');X.toast('Практика записана');await refreshAfterWrite();returnTo=d.id;return;
          }
          pending={id:crypto.randomUUID(),row:row};
          try{await submissionStorage(user,'add',pending);}
          catch(e){throw new Error('Браузер не смог сохранить черновик. Практика не отправлена.');}
          if(!active())return;
          G.practicePending=pending;
          if(entry){entries.delete(entry.goal_id);entryReceipt={id:pending.id,draft:entry};}
          else UI.practice=emptyPractice();
          X.render();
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
            if(entryReceipt?.id===pending.id){
              var original=entryReceipt.draft;entryReceipt=null;
              entries.set(original.goal_id,original);
              if(missingGoal){
                await refreshAfterWrite(user,epoch);
                throw Error('Цель больше недоступна. Данные занятия остались в разделе практики.');
              }
            }else UI.practice=!retryId||practiceHasInput(d)?d:Object.assign(emptyPractice(),pending.row);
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
        if(entryReceipt?.id===pending.id)entryReceipt=null;
        X.toast(retryId?'Сохранение практики подтверждено':'Практика записана');
        await refreshAfterWrite();
      };
      if(navigator.locks&&navigator.locks.request)await navigator.locks.request(practiceKey(user),work);
      else await work();
    }catch(e){if(active())X.err(e);}
    finally{if(G.saving===token){G.saving=false;X.render();if(returnTo&&active())focusPracticeRow(returnTo);else if(active()&&UI.practice===d&&d.textConflict&&UI.tab==='skills')focusGoalConflict();}}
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
    if(UI.goal?.textConflict){focusGoalConflict();return;}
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
      if(UI.goal===d){revealGoal(p?.id||d.id);if(areaFilter&&areaOf(d)!==areaFilter)areaFilter='';finishEdit('goal');}
      X.toast('Цель сохранена');
      await refreshAfterWrite(user,epoch);
    }catch(e){if(active())X.err(e);}
    finally{if(G.saving===token){G.saving=false;X.render();if(UI.goal===d&&d.textConflict)focusGoalConflict();}}
  }
  function summaryText(){if(!G.ok||G.user!==X.ME)return 'Цели: данные ещё не загружены.';var r=reviewData();return 'Цели (наблюдаемый результат, не оценка человека):\n'+G.goals.filter(function(g){return g.status!=='archived';}).slice(0,12).map(function(g){return g.id+' | '+g.title+' | '+areaOf(g)+' | '+g.current_value+'/'+g.target_value+' '+g.unit+' | '+STATUS[g.status]+(g.due_day?' | до '+g.due_day:'');}).join('\n')+'\nЗа последние 7 дней записано '+r.minutes+' минут практики, '+r.checkins.length+' проверок состояния. '+(r.energy.value!=null?'Средняя энергия по отметкам: '+r.energy.value+'/5. ':'')+(r.stress.value!=null?'Среднее напряжение: '+r.stress.value+'/5. ':'')+'Последние наблюдения: '+r.checkins.slice(0,3).map(function(c){return c.day+': '+c.win+'; помешало: '+c.obstacle+'; следующий шаг: '+c.next_step;}).join('\n');}
  function homeCard(){ensure();return '<section class="growth-card"><div class="growth-actions"><div><b>Цели без перегруза</b><div class="muted">'+(G.ok?activeGoals().length+' '+X.plural(activeGoals().length,'активная цель','активные цели','активных целей')+' · цели, практика и восстановление':'Цели, практика и восстановление в одном месте')+'</div></div>'+button('grOpen','Открыть цели')+'</div></section>';}
  async function exportData(){
    var user=currentUser(),epoch=G.epoch,out={schemaVersion:1,exported_at:new Date().toISOString(),coverage:{}};
    for(var table of ['growth_goals','skill_sessions','daily_checkins']){
      var rows=await readPages(table,user,epoch,null,10001);
      out[table==='growth_goals'?'goals':table]=rows.slice(0,10000);
      out.coverage[table]={rows:Math.min(rows.length,10000),truncated:rows.length>10000};
    }
    return out;
  }
  async function addGoalProposal(d,opts){
    var user=X.ME,epoch=G.epoch;if(!user)throw Error('Сначала войди в свой аккаунт');
    if(G.user!==user){await load();epoch++;}
    if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');
    var draft=Object.assign(emptyGoal(),{title:String(d.title||''),domain:d.domain,metric:d.metric||'manual',target_value:d.target_value,current_value:0,unit:d.unit||'раз',due_day:d.target_date||d.due_day||'',note:String(d.outcome||d.note||''),link_task_ids:Array.isArray(d.link_task_ids)?Array.from(new Set(d.link_task_ids)):[],link_habit_ids:Array.isArray(d.link_habit_ids)?Array.from(new Set(d.link_habit_ids)):[]});
    if(opts&&opts.aspiration)draft.aspiration=opts.aspiration;
    if(opts&&opts.lifeArea)draft.life_area=opts.lifeArea;
    if(opts&&realDay(opts.startedOn)&&opts.startedOn<=T())draft.started_on=opts.startedOn;
    var row=validateGoal(draft),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if(row.link_task_ids.concat(row.link_habit_ids).some(function(id){return typeof id!=='string'||!uuid.test(id);}))throw new Error('Некорректная ссылка на действие');
    for(var link of [['tasks',row.link_task_ids],['habits',row.link_habit_ids]]){if(!link[1].length)continue;var linked=await q(sb.from(link[0]).select('id,owner').eq('owner',user).in('id',link[1]));if(!sameGrowthUser(user,epoch))throw Error('Аккаунт изменился');if(ownRows(linked,user).length!==link[1].length)throw new Error('Связанное действие недоступно. Попроси обновить предложение.');}
    var existing=await readPages('growth_goals',user,epoch);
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
    grHelpfulDraft:function(day,id,el){
      var source=helpfulDrafts.get(day);
      if(!source||dayPattern||G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||journalStep||
         !sameGrowthUser(X.ME,source.epoch)||!el?.isConnected||!el.closest('#gr-day-results article')||el.dataset.v!==day)return;
      var c=reviewData(periodStart(T())).checkins.find(function(r){return r.day===day&&r.owner===X.ME;});
      if(source.today!==T()||!c||text(c.next_step).trim()!==source.step||journalEffects([c]).get(day)!=='yes'){
        X.render();X.toast('День, шаг или оценка изменились. Проверь запись ещё раз.');return;
      }
      rememberDays();draftTodayStep(source.step);
    },
    grPriorHelpful:function(day,id,el){
      var prior=dayPattern?.prior;
      if(!prior||prior.day!==day||G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||journalStep||
         !sameGrowthUser(X.ME)||!el?.isConnected||!el.closest('[data-prior-helpful]'))return;
      var current=priorHelpful(dayPattern);
      if(!current||current.day!==day||current.today!==prior.today||current.key!==prior.key||current.step!==prior.step){
        X.render();X.toast('Записи или оценка изменились. Сверь шаг ещё раз.');return;
      }
      rememberDays();draftTodayStep(current.step);
    },
    grPatternDraft:function(day,id,el){
      var match=dayPattern,source=match?.drafts?.get(day);
      if(!source||G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||journalStep||!sameGrowthUser(X.ME)||
         !el?.isConnected||!el.closest('.pattern-action')||el.dataset.v!==day)return;
      var c=reviewData(periodStart(T())).checkins.find(function(r){return r.day===day&&r.owner===X.ME;});
      var rating=effectFilter&&c?journalEffects([c]).get(day):null;
      if(source.today!==T()||!c||!patternIncludes(c,match)||text(c.next_step).trim()!==source.step||
         effectFilter&&(effectFilter==='unrated'?!unratedSteps([c]).has(day):!rating||effectFilter!=='all'&&rating!==effectFilter)){
        X.render();X.toast('День или запись изменились. Сверь шаг ещё раз.');return;
      }
      rememberDays();draftTodayStep(source.step);
    },
    grDraftStep:function(day,id,el){
      if(G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||!sameGrowthUser(X.ME)||!el?.isConnected||
         !el.closest('#gr-journal-step')||day!==journalStep?.day||journalStep.today!==T()||day>=T()||decisionLink?.day!==day)return;
      var c=G.checkins.find(function(r){return r.day===day&&r.owner===X.ME;});
      var step=text(c?.next_step).trim();
      if(!step||step!==decisionLink.title){X.render();X.toast('Запись изменилась. Сверь шаг ещё раз.');return;}
      draftTodayStep(step);
    },
    grJournalStep:function(day,id,el){
      if(G.saving||!G.ok||UI.tab!=='review'||journalStep||!sameGrowthUser(X.ME)||!realDay(day)||
        !el?.isConnected||!el.closest('#gr-day-results,.pattern-steps')||el.dataset.v!==day)return;
      if(el.closest('.pattern-steps')&&!dayPattern?.days.has(day))return;
      var c=reviewData(periodStart(T())).checkins.find(function(row){return row.day===day&&row.owner===X.ME;});
      if(!text(c?.next_step).trim())return;
      if(dayPattern&&!patternIncludes(c,dayPattern)){X.render();X.toast('Записи изменились. Проверь выбранные дни.');return;}
      if(dayPattern)dayPattern.fromList=!!el.closest('.pattern-steps');
      var queue=null;
      if(effectFilter==='unrated'){
        var open=unratedSteps(journalSelection(reviewData(periodStart(T())).checkins));
        if(!open.has(day)){X.render();X.toast('Список изменился. Проверь оставшиеся шаги.');return;}
        var order=Array.from(open,function(pair){return {day:pair[0],task:pair[1].task,at:pair[1].at};});
        var start=order.findIndex(function(row){return row.day===day;});
        queue=order.slice(start+1).concat(order.slice(0,start));
      }
      journalStep={day:day,today:T(),previous:decisionLink,queue:queue};
      daysOpen=true;X.render();
      var back=document.querySelector('[data-a="grStepBack"]');
      back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'start'});
    },
    grQuietStep:function(day,id,el){
      if(!promptCurrent(day,el))return;
      var user=G.user,epoch=G.epoch,key=stepQuietKey(user),value=stepQuietValue(day),saved=false;
      try{localStorage.setItem(key,value);saved=true;}catch(e){quietStep={key:key,value:value};}
      X.render();
      X.toast(saved?'Шаг скрыт на сегодня. Запись осталась в итогах.':'Шаг скрыт до перезагрузки. Запись сохранена.',function(){
        if(!sameGrowthUser(user,epoch)||stepQuietValue(day)!==value)return;
        if(saved){
          try{if(localStorage.getItem(key)===value)localStorage.removeItem(key);}
          catch(e){X.toast('Не удалось вернуть подсказку. Запись доступна в итогах.');return;}
        }else if(quietStep?.key===key&&quietStep.value===value)quietStep=null;
        X.render();
        document.querySelector('[data-a="grYesterday"]')?.focus({preventScroll:true});
      });
    },
    grYesterday:function(day,id,el){
      if(!promptCurrent(day,el))return;
      leaveJournalStep();periodGoal=null;
      journalStep={day:day,today:T(),previous:decisionLink,restore:window.SITENAV.captureReturn()};
      UI.tab='review';A.go('growth');
      document.querySelector('[data-a="grStepBack"]')?.focus({preventScroll:true});
    },
    grNextUnrated:function(day,id,el){
      if(!journalStep?.queue||G.saving||!G.ok||UI.tab!=='review'||X.UI.view!=='growth'||X.UI.sheet||
         !sameGrowthUser(X.ME)||!el?.isConnected||!el.closest('#gr-journal-step')||el.dataset.v!==day)return;
      var remaining=remainingUnrated(reviewData(periodStart(T())).checkins);
      if(!remaining.length||remaining[0].day!==day){X.render();X.toast('Шаги изменились. Сверь список.');return;}
      journalStep.day=day;journalStep.queue=remaining.slice(1);
      X.render();
      var back=document.querySelector('[data-a="grStepBack"]');
      back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'start'});
    },
    grStepBack:function(){
      if(!journalStep||G.saving||UI.tab!=='review'||!sameGrowthUser(X.ME))return;
      if(journalStep.restore){
        if(journalStep.restore())document.querySelector('[data-a="grYesterday"]')?.focus({preventScroll:true});
        return;
      }
      var day=journalStep.day;leaveJournalStep();daysOpen=true;window.SITENAV?.returning();X.render();
      focusJournalStep(day);
    },
    grDecisionPlan:function(id,unused,el){
      if(G.saving||!G.ok||!sameGrowthUser(X.ME)||decisionLink?.epoch!==G.epoch||decisionLink.id!==id)return;
      if(UI.tab==='checkin'&&!savedCheckinToday())return;
      var t=X.D.tasks.find(function(item){return item.id===id;});
      if(!X.personalPlanTask?.(t)||t.archived_at||t.status==='archived')return;
      if(!el?.isConnected||X.UI.sheet)return;
      if(el.hasAttribute('data-ref'))A.moveOpen('decision',id,el);
      else if(t.recur&&t.recur!=='none')A.moveOpen(null,id);
    },
    grDecisionGoal:openDecisionGoal,
    grEffect:function(v,id,el){rateStep(v,el);},
    grEffectReflect:function(v,id,el){rateStep(v,el,true);},
    grReflectBack:function(v,id,el){
      var r=reflection;
      if(!r||G.saving||X.UI.sheet||!el?.isConnected||!el.closest('[data-reflection]')||
         !sameGrowthUser(r.owner,r.epoch)||r.form!==UI.checkin||UI.tab!=='checkin')return;
      rememberCheckin();reflection=null;UI.tab='review';daysOpen=true;
      if(r.today===T())journalStep=r.source;
      X.render();
      var target=document.querySelector('[data-a="grStepBack"],.review-days summary');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
    },
    grReflectPart:function(v,id,el){
      var r=reflection,choice=r?.choices?.[v];
      if(!choice||G.saving||UI.checkinPhase||X.UI.sheet||!el?.isConnected||el.dataset.v!==v||
         !el.closest('[data-reflection-choices]')||r.answer!=='part')return;
      var t=reflectionTask(r),sub=t?.subs?.[choice.index];
      if(!sub||sub.id!==choice.id||text(sub.t).trim()!==choice.label||!blankTodayStep()){
        X.render();X.toast('Шаг или черновик изменился. Проверь ещё раз.');return;
      }
      fillTodayStep(choice.label);
    },
    grDecisionStep:function(id){
      if(!sameGrowthUser(X.ME)||decisionLink?.epoch!==G.epoch||decisionLink.id!==id||!A.dayStep)return;
      var t=X.D.tasks.find(function(item){return item.id===id&&item.owner===X.ME;});
      if(!t||X.hiddenTask(t)||t.done||t.archived_at||t.status==='archived')return;
      A.go('tasks');
      A.dayStep(null,id);
    },
    grMatchNext:function(v,id,el,event){
      if(event?.detail>1||el?.dataset.day!==T())return;
      if(!el.isConnected||X.UI.sheet)return;
      var match=el.closest('[data-linked-start]')?linkedDecisionTask(id):currentDecisionMatch(id,el);
      if(!match||!v||el.dataset.rev!==(match.task.action_revision||'')||decisionChoice(match,X.goalActionWindow?.())!==v||
         (DAYPLAN.firstIncomplete(match.task)?.id||'')!==el.dataset.step){
        X.render();X.toast('Шаг или доступное время изменились. Проверь выбор.');return;
      }
      return A.chooseNext(v,id,el,event);
    },
    grMatchMore:function(){updateDecisionMatches(true);},
    grMatchDone:async function(id,unused,el,event){
      if(event?.detail>1||el?.dataset.day!==T())return;
      var match=currentDecisionMatch(id,el);
      if(!match||decisionLink.shortName||!canMarkMatch(match.task,match.step)||el.dataset.step!==match.step.id||
         el.dataset.rev!==(match.task.action_revision||'')){X.render();return;}
      var day=decisionLink.day,receipt={task:id,step:match.step.id,text:match.step.t,title:decisionLink.title,pending:true};
      completedSteps.set(day,receipt);
      var saved=false;
      try{saved=await A.subChk(match.step.id,id,el,event);return saved;}
      finally{
        receipt.pending=false;
        if(completedSteps.get(day)===receipt){
          if(saved)rememberMatch(day,receipt,false);else completedSteps.delete(day);
        }
      }
    },
    grMatchOpen:function(id,unused,el){
      var match=currentDecisionMatch(id,el);
      if(!match){X.render();return;}
      openMatchedTask(match);
    },
    grMatchEdit:function(id,unused,el){
      var check=decisionPlanCheck(id,el);
      if(!check?.step){X.render();return;}
      A.subEdit(el.dataset.step,id,el,false,check);
    },
    grMatchPlan:function(id,unused,el){
      A.moveOpen('decision',id,el);
    },
    grCompareDays:function(value,unused,el){
      var box=el?.closest('.decision-days');
      if(!box?.isConnected||value!==T()||!sameGrowthUser(G.user,decisionLink?.epoch)||!G.ok||G.saving)return;
      decisionLink.compareDays=true;decisionLink.pickerOpen=true;
      box.innerHTML=decisionDays();box.querySelector('button')?.focus({preventScroll:true});box.scrollIntoView?.({block:'center'});
    },
    grNextDecisionDay:function(value,unused,el){
      var [today,day]=value.split(':'),minutes=decisionMinutes(),input=document.getElementById('gr-decision-date');
      if(!input||!el?.isConnected||!minutes||G.saving||!sameGrowthUser(G.user,decisionLink?.epoch)||!G.ok||X.UI.sheet||
         UI.tab==='checkin'&&!savedCheckinToday())return;
      if(today!==T()||day!==nextDecisionDay(minutes,decisionLoad(today,minutes),decisionLoad(X.addDays(today,1),minutes))){
        X.render();X.toast('Нагрузка изменилась. Сверь доступные дни.');return;
      }
      input.closest('details').open=true;
      previewDecisionDate(input,day);
    },
    grPreviewDay:function(value,unused,el){
      var [today,day]=value.split(':'),input=document.getElementById('gr-decision-date');
      if(!input||!el?.isConnected||!el.closest('.decision-days')||G.saving||!sameGrowthUser(G.user,decisionLink?.epoch)||!G.ok||
        today!==T()||!realDay(day)||day<X.addDays(today,2)||day>X.addDays(today,6))return;
      previewDecisionDate(input,day);
    },
    grDecisionCalendar:function(day,unused,el){
      if(!el?.isConnected||G.saving||!sameGrowthUser(G.user,decisionLink?.epoch)||!G.ok||!realDay(day)||day<T()||
        day!==X.addDays(T(),1)&&day!==decisionLink?.date&&!(day===T()&&decisionMinutes())||UI.tab==='checkin'&&!savedCheckinToday())return;
      var load=decisionLoad(day);
      if(!load.hasWork){X.render();return;}
      X.decisionCalendar?.(day,load.steps);
    },
    grDecisionBudget:function(value,unused,el){
      var [today,day]=value.split(':');
      if(!el?.isConnected||G.saving||!sameGrowthUser(G.user,decisionLink?.epoch)||!G.ok||today!==T()||
         !realDay(day)||day<today||day!==X.addDays(today,1)&&day!==decisionLink?.date&&!(day===today&&decisionMinutes()))return;
      if(UI.tab==='checkin'&&!savedCheckinToday())return;
      X.reviewBudget?.(day,decisionMinutes());
    },
    grShortName:function(day,id,el){
      var link=decisionLink;
      if(!el?.isConnected||!link||link.day!==day||!sameGrowthUser(X.ME,link.epoch)||G.saving||!G.ok||X.UI.sheet||
         link.title.length<=160||UI.tab==='checkin'&&!savedCheckinToday())return;
      var c=G.checkins.find(row=>row.day===day&&row.owner===X.ME);
      if(text(c?.next_step).trim()!==link.title){X.render();X.toast('Запись изменилась. Сверь шаг ещё раз.');return;}
      var name=text(link.nameDraft).trim();
      if(!link.shortName&&(!name||name.length>160)){
        document.getElementById('gr-short-name')?.focus();X.toast('Укажи название до 160 знаков.');return;
      }
      link.shortName=link.shortName?'':name;
      link.matches=null;link.scope='';link.separate=false;link.limit=2;link.query='';
      X.render();
      var target=document.getElementById('gr-short-name')||document.querySelector('[data-a="grShortName"]');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
    },
    grDecision:async function(value,unused,el){
      if(UI.tab==='checkin'&&!savedCheckinToday())return;
      var [day,mode,picked]=value.split(':');
      if(!['today','inbox','tomorrow','pick'].includes(mode))return;
      if(mode==='pick'&&(!realDay(picked)||picked!==decisionLink?.date||picked<=X.addDays(T(),1)))return;
      var date=mode==='today'?T():mode==='tomorrow'?X.addDays(T(),1):mode==='pick'?picked:null;
      var plan=mode==='today'?remainingPlan():null;
      var minutes=decisionMinutes();
      var future=date&&date!==T()?decisionLoad(date,minutes):null;
      if((plan&&plan.known>=plan.capacity)||future?.full){
        X.render();X.toast('По плану день уже заполнен. Выбери другой день или оставь шаг без даты.');return;
      }
      var user=G.user,epoch=G.epoch;
      if(G.saving||!sameGrowthUser(user,epoch)||!G.ok||decisionLink?.day!==day||decisionLink.epoch!==epoch||day>T())return;
      var c=G.checkins.find(function(row){return row.day===day&&row.owner===user;});
      var source=text(c?.next_step).trim(),title=decisionName();if(!source||!title||title.length>160)return;
      if(source!==decisionLink.title||journalStep&&(journalStep.today!==T()||journalStep.day!==day)){
        X.render();X.toast('Шаг изменился. Проверь запись ещё раз.');return;
      }
      var matches=decisionMatches(title);
      if(matches.length&&(!el?.isConnected||!el.closest('.decision-separate')?.open||
        matches.some(function(m){return !decisionLink.matches?.has(m.ref);}))){
        X.render();X.toast('Есть дело с таким названием. Проверь его перед созданием нового.');return;
      }
      var expected=mode==='pick'?decisionLink.pickLoad:mode==='today'?decisionLink.todayLoad:decisionLink.tomorrowLoad;
      var changed='Нагрузка изменилась. Сверь расчёт и подтверди дату ещё раз.';
      if(el&&!el.isConnected||future&&expected!==decisionSnapshot(date,minutes,future)||
         mode==='today'&&minutes&&expected!==decisionSnapshot(date,minutes,decisionLoad(date,minutes))){
        X.render();X.toast(changed);return;
      }
      var requestedOn=T(),accepted=new Set(matches.map(function(m){return m.ref;}));
      function canInsert(){
        if(!sameGrowthUser(user,epoch))return false;
        var current=G.checkins.find(function(row){return row.day===day&&row.owner===user;});
        var error='';
        if(requestedOn!==T())error='Начался новый день. Проверь дату шага.';
        else if(!G.ok||text(current?.next_step).trim()!==source||completedStep(current))error='Шаг изменился. Проверь запись ещё раз.';
        else if(decisionMatches(title).some(function(m){return !accepted.has(m.ref);}))error='Появилось совпадение. Проверь существующее дело.';
        else if(date){
          var load=date===requestedOn?remainingPlan():decisionLoad(date,minutes);
          if(date===requestedOn?load&&load.known>=load.capacity:load.full)error='День уже заполнен. Выбери другой день или оставь шаг без даты.';
          else if(future&&expected!==decisionSnapshot(date,minutes,load)||
                  mode==='today'&&minutes&&expected!==decisionSnapshot(date,minutes,decisionLoad(date,minutes)))error=changed;
        }
        if(error)X.toast(error);
        return !error;
      }
      G.saving=true;X.render();
      try{
        var draft={title:title,due_date:date,due_time:null,recur:'none'};
        if(minutes)draft.estimate_min=minutes;
        var saved=await X.createTask(draft,{key:decisionKey(day),canInsert:canInsert});
        if(saved&&sameGrowthUser(user,epoch))X.toast(saved.done?'Шаг уже выполнен':saved.archived_at?'Шаг уже в архиве':
          (saved.due_date||null)!==date?'Шаг уже сохранён. Прежний план не изменён.':'Шаг связан с задачей');
      }finally{if(sameGrowthUser(user,epoch)){G.saving=false;X.render();}}
    },
    grPatternsMore:function(v,id,el){resizePatterns(el,true);},
    grPatternsLess:function(v,id,el){resizePatterns(el,false);},
    grReviewJump:function(v,id,el){
      if(!el?.isConnected||!el.closest('.period-line')||v!==period||G.saving||!sameGrowthUser(X.ME)||!G.ok||UI.tab!=='review'||X.UI.sheet)return;
      var panel=document.querySelector('.review-days');
      if(!panel||panel.dataset.epoch!==String(G.epoch))return;
      panel.open=true;daysOpen=true;
      var target=panel.querySelector('.review-patterns:not([hidden]) [data-a="grPattern"],.review-patterns [data-a="grResetDays"]')||panel.querySelector('summary');
      target.focus({preventScroll:true});
      panel.scrollIntoView?.({block:'start'});
    },
    grPattern:function(token,id,el){
      if(G.user!==X.ME||!G.ok||UI.tab!=='review'||!el?.isConnected||daysWithoutStep||effectFilter||dayPattern)return;
      var before=patternIndex.get(token);
      var match=before&&repeatedObservations(reviewData(periodStart(T())).checkins).find(function(g){return g.field===before.field&&g.key===before.key;});
      if(!match){X.render();X.toast('Записи изменились. Проверь повторы.');return;}
      var origin={query:daysQuery,obstacles:daysObstacles,limit:daysLimit};
      resetDays(true);dayPattern=Object.assign(match,{limit:3,links:new Map(),origin:origin});daysOpen=true;X.render();
      document.querySelector('.review-patterns [data-a="grResetDays"]')?.focus({preventScroll:true});
      document.querySelector('.review-days')?.scrollIntoView?.({block:'start'});
    },
    grPatternPair:function(v,id,el){
      var match=dayPattern;
      if(!match||!el?.isConnected||!el.closest('.pattern-pair')||UI.tab!=='review'||G.saving||!G.ok||!sameGrowthUser(X.ME))return;
      if(match.pair)match.pair=null;
      else{
        var group=relatedNotes(reviewData(periodStart(T())).checkins,match).find(function(g){return g.key===match.suggestion?.key;});
        if(!group){X.render();X.toast('Записи изменились. Проверь выбранные дни.');return;}
        match.pair={field:group.field,key:group.key};
      }
      effectFilter='';daysLimit=6;match.limit=3;daysOpen=true;X.render();
      var target=document.querySelector('[data-a="grPatternPair"]')||document.querySelector('.review-days [data-a="grResetDays"]');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
    },
    grMorePatternSteps:function(v,id,el){
      if(!dayPattern||!el?.isConnected||!el.closest('.pattern-steps')||!sameGrowthUser(X.ME))return;
      var start=dayPattern.limit;dayPattern.limit+=3;X.render();
      var first=document.querySelectorAll('.pattern-steps [data-a="grJournalStep"]')[start];
      first?.focus({preventScroll:true});first?.scrollIntoView?.({block:'center'});
    },
    grEffectFilter:function(v,id,el){
      if(!el?.isConnected||!el.closest('[data-effect-summary],[data-unrated]')||UI.tab!=='review'||journalStep||
         !['clear','all','unrated'].includes(v)&&!Object.hasOwn(effectLabels,v))return;
      effectFilter=v==='clear'||effectFilter===v?'':v;
      if(dayPattern)dayPattern.limit=3;
      daysLimit=6;updateDays(true);
      var target=document.querySelector('[data-a="grEffectFilter"][data-v="'+v+'"]')||
        document.querySelector('[data-a="grEffectFilter"]')||document.querySelector('.review-days summary');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
    },
    grObstacleMissing:function(v,id,el){
      if(!el?.isConnected||!daysObstacles||dayPattern||UI.tab!=='review')return;
      daysWithoutStep=!daysWithoutStep;effectFilter='';daysLimit=6;updateDays(true);
      document.querySelector('#gr-day-results [data-a="grObstacleMissing"]')?.focus({preventScroll:true});
    },
    grObstacleStep:function(day,id,el){
      if(!el?.isConnected||!el.closest('#gr-day-results')||UI.tab!=='review'||G.saving)return;
      var ref=obstacleOffers.get(day);
      if(!ref||!obstacleCurrent(ref)){X.render();X.toast('Запись изменилась. Проверь её ещё раз.');return;}
      rememberDays();UI.tab='checkin';checkinFor(T());obstacleSource={...ref,form:UI.checkin};X.render();
      var input=document.getElementById('gr-checkin-next_step');
      input?.focus({preventScroll:true});input?.scrollIntoView?.({block:'center'});
    },
    grObstacleHistory:function(v,id,el){
      var s=obstacleHistory;
      if(!s||s.form!==UI.checkin||G.saving||UI.tab!=='checkin'||X.UI.sheet||!sameGrowthUser(X.ME,s.epoch)||
         !el?.isConnected||!el.closest('#gr-obstacle-history'))return;
      var start=s.limit;
      if(v==='group'&&s.open){s.grouped=!s.grouped;s.limit=3;}
      else if(v==='more'&&s.open)s.limit+=3;else s.open=!s.open;
      refreshObstacleHistory();
      var box=document.getElementById('gr-obstacle-history');
      var target=v==='more'&&box?.querySelectorAll('[data-obstacle-attempt]')[start]||
        v==='group'&&box?.querySelector('[data-v="group"]')||box?.querySelector('button');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
    },
    grObstacleRepeat:function(day,id,el){
      var s=obstacleHistory;
      if(!s?.open||s.form!==UI.checkin||G.saving||UI.tab!=='checkin'||X.UI.sheet||!sameGrowthUser(X.ME,s.epoch)||
         !el?.isConnected||el.closest('#gr-obstacle-history [data-obstacle-attempt]')?.dataset.obstacleAttempt!==day)return;
      var rows=obstacleMatches(s.form),g=obstacleGroups(rows,s.grouped).find(x=>x.day===day);
      if(!g||observationKey(rows[0].obstacle)!==s.key||s.offers.get(day)!==JSON.stringify(g)||!blankTodayStep()){
        refreshObstacleHistory();X.toast('Запись или оценка изменилась. Сверь шаг ещё раз.');return;
      }
      fillTodayStep(g.title);
    },
    grObstacleBack:function(v,id,el){
      if(G.saving||!el?.isConnected||!el.closest('[data-obstacle-context]')||obstacleSource?.form!==UI.checkin)return;
      var day=obstacleSource.day;
      rememberCheckin();obstacleSource=null;UI.tab='review';X.render();
      var target=document.querySelector('#gr-day-results [data-a="grObstacleStep"][data-v="'+day+'"]')||
        document.querySelector('#gr-day-results [data-a="grCheckinEdit"][data-v="'+day+'"]')||document.querySelector('.review-days summary');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
    },
    grPatternToday:function(day,id,el){
      if(!dayPattern||!el?.isConnected||!el.closest('.pattern-steps')||G.saving||!G.ok||!sameGrowthUser(X.ME)||day!==T())return;
      rememberDays();UI.tab='checkin';checkinFor(day);X.render();
      var input=document.getElementById('gr-checkin-next_step');
      input?.focus({preventScroll:true});input?.scrollIntoView?.({block:'center'});
    },
    grMoreDays:function(v,id,el){resizeDayList(el,true);},
    grFewerDays:function(v,id,el){resizeDayList(el,false);},
    grResetDays:function(){
      var selected=dayPattern;
      resetDays(!!selected);
      if(selected){
        daysQuery=selected.origin?.query||'';daysObstacles=!!selected.origin?.obstacles;daysLimit=selected.origin?.limit||6;
        var all=visiblePatterns(repeatedObservations(reviewData(periodStart(T())).checkins));
        var index=all.findIndex(function(g){return g.field===selected.field&&g.key===selected.key;});
        if(index>=0)patternExtra=Math.max(patternExtra,index+1-patternHead(all));
      }
      X.render();
      var row=selected&&Array.from(patternIndex.values()).find(function(g){return g.field===selected.field&&g.key===selected.key;});
      var target=row?document.querySelector('[data-a="grPattern"][data-v="'+row.token+'"]'):document.getElementById('gr-day-search');
      target?.focus({preventScroll:true});if(row)target?.scrollIntoView?.({block:'center'});
    },
    grPlanKind:function(v,id,el){
      if(!el?.isConnected||!el.closest('#gr-plan-results')||!['date','step','deadline'].includes(v)||G.saving||X.UI.sheet)return;
      planKind=planKind===v?'':v;periodLimit=6;updatePeriodPlan();
      (document.querySelector('[data-a="grPlanKind"][data-v="'+v+'"]')||document.querySelector('[data-a="'+periodFilter+'"]'))?.focus({preventScroll:true});
    },
    grPlanClear:function(v,id,el){
      if(!el?.isConnected||!el.closest('#gr-plan-results')||G.saving||X.UI.sheet)return;
      var input=document.getElementById('gr-plan-query');if(input)input.value='';
      planQuery=planKind='';periodLimit=6;updatePeriodPlan();
      (input||document.querySelector('[data-a="'+periodFilter+'"]'))?.focus({preventScroll:true});
    },
    grOpenToday:function(){if(period==='day')togglePeriodFilter('grOpenToday');},
    grOpenTodayAction:function(mode,id,el){
      if(G.saving||UI.tab!=='review'||period!=='day'||periodFilter!=='grOpenToday'||X.UI.sheet||
         !sameGrowthUser(X.ME)||!el?.isConnected||!el.closest('.period-goals [data-period-open]'))return;
      var row=periodOpenToday(G.goals).find(function(item){return item.task.id===id;});
      if(!row||!periodPlanMatches(row.goals[0],row,true)||!periodPlanKind(row,planKind,T())||el.dataset.day!==T()||el.dataset.rev!==(row.task.action_revision||'')||el.dataset.links!==periodGroupKey(row)){
        X.render();X.toast('План или связь с целью изменились. Проверь список.');return;
      }
      var ref=reviewTaskOrigin(mode,id,el);
      if(mode==='plan')A.moveOpen(null,id,el,null,ref);
      else if(mode==='open')openReviewCard(row.task,DAYPLAN.firstIncomplete(row.task),ref);
    },
    grPeriodSteps:function(){togglePeriodFilter('grPeriodSteps');},
    grPeriodStep:function(id,v,el){
      if(G.saving||!G.ok||!sameGrowthUser(X.ME)||UI.tab!=='review'||periodFilter!=='grPeriodSteps'||
         !el?.isConnected||!el.closest('.period-goals')||el.dataset.v!==id||el.dataset.day!==T()||!A.cycleStepOpen)return;
      var g=G.goals.find(function(item){return item.id===id&&item.owner===X.ME;});
      if(!g||periodSteps([g]).get(id)!==null||!periodPlanMatches(g,null)){X.render();return;}
      periodGoal={id:id,limit:4};UI.tab='goals';A.cycleStepOpen(id);
      if(!document.getElementById('cycle-step-title'))X.render();
    },
    grPeriodReady:function(){togglePeriodFilter('grPeriodReady');},
    grPeriodMissing:function(){if(journal?.rows||periodFilter==='grPeriodMissing')togglePeriodFilter('grPeriodMissing');},
    grPeriodMeasure:function(id,v,el){
      var g=manualGoal(id),start=periodStart(T());
      if(!g||readyResult(g)||G.saving||UI.goal?.id===id||UI.tab!=='review'||!el?.isConnected||!el.closest('.period-goals')||
         el.dataset.v!==id||periodDay!==T()||!journal?.rows)return;
      var from=reviewFrom(journal.rows.filter(function(m){return m.goal_id===id;}),start);
      if(!from||from>T()||!periodSessions(from,T(),id).length&&!periodDoneTasks([g],from,T()).has(id)&&!periodGoalHabits([g],from,T()).has(id))return;
      periodGoal={id:id,limit:4,fromActivity:from};UI.tab='goals';
      if(!measureDrafts.has(id))measureDrafts.set(id,{base:Object.assign({},g),text:''});
      X.render();
      var field=document.getElementById('measure-'+id);
      (field&&!field.disabled?field:document.querySelector('[data-a="grPeriodBack"]'))?.focus();
    },
    grPeriodGoal:function(id,v,el){
      if(G.saving||UI.tab!=='review'||!sameGrowthUser(X.ME)||!el?.isConnected||!el.closest('.period-goals'))return;
      if(!G.goals.some(function(g){return g.id===id&&g.owner===X.ME;}))return;
      periodGoal={id:id,limit:4};UI.tab='goals';X.render();
      var back=document.querySelector('[data-a="grPeriodBack"]');
      back?.focus({preventScroll:true});back?.scrollIntoView?.({block:'start'});
    },
    grSourceBack:function(){
      var source=periodGoal?.source;
      if(!source||G.saving||UI.tab!=='goals'||!sameGrowthUser(X.ME))return;
      var id=periodGoal.id;
      if(!source.restore())return;
      if(source.kind==='decision')return;
      if(X.UI.view!=='growth')periodGoal=null;
      if(source.kind==='comparison'){
        var origin=Array.from(document.querySelectorAll('[data-a="grCompareStep"]')).find(el=>el.dataset.v===source.id);
        if(!origin){focusComparisonCell(source.code);return;}
        origin.focus({preventScroll:true});origin.scrollIntoView?.({block:'center'});return;
      }
      if(source.kind==='practiceLog'){
        var buttonBack=Array.from(document.querySelectorAll('#gr-practice-list [data-a="grLogStep"]')).find(function(b){return b.dataset.v===source.id;});
        var anchor=buttonBack||document.getElementById('gr-practice-search')||document.getElementById('gr-practice-skill_name');
        anchor?.focus({preventScroll:true});anchor?.scrollIntoView?.({block:'nearest'});return;
      }
      if(source.kind==='entry'){
        var row=Array.from(document.querySelectorAll('[data-a="grEntryResume"]')).find(function(b){return b.dataset.v===id;});
        var fallback=row||document.querySelector('[data-gr-form="practice"] input');
        fallback?.focus({preventScroll:true});fallback?.scrollIntoView?.({block:'nearest'});return;
      }
      var target=Array.from(document.querySelectorAll('[data-a="sourceGoal"],[data-a="todayGoal"]')).find(function(el){
        return el.dataset.id===source.id&&el.dataset.kind===source.kind&&el.dataset.v===id&&
          (source.kind!=='carry'||!!el.closest('#carry-results')===source.filtered);
      });
      if(!target&&source.kind==='upcomingSearch')target=document.getElementById('upcoming-q')||document.querySelector('[data-day-fold="upcoming"] summary,#day-focus');
      if(!target&&source.kind==='carrySearch')target=document.getElementById('carry-q')||document.querySelector('[data-day-fold="carry"] summary,#day-focus');
      if(!target&&source.kind==='inboxSearch')target=document.getElementById('inbox-q')||document.getElementById('qin');
      if(!target&&source.kind==='deadlineSearch')target=document.getElementById('deadlines-q')||document.getElementById('day-focus');
      if(!target&&source.kind==='planSearch')target=document.getElementById('planned-q')||document.getElementById('day-focus');
      if(!target&&source.kind==='taskSearch')target=document.getElementById('task-q');
      if(!target&&source.kind==='habitSearch')target=document.getElementById(source.id);
      if(source.kind==='habitRing'){
        var panel=target?.closest('[data-ring-goals]');if(panel)panel.open=true;
        if(!target)target=Array.from(document.querySelectorAll('.habits .nm')).find(function(b){return b.dataset.id===source.id;})||document.getElementById('today-habit-q');
      }
      if(!target&&source.kind==='habitResumed')target=document.querySelector('[data-resumed] [data-a="habOpen"],#habit-q');
      if(!target&&source.kind==='habitReturn')target=document.querySelector('[data-return-mark],#today-habit-results [aria-pressed="true"],#habit-results [data-a="habitReturn"],#today-habit-q,#habit-q');
      if(!target&&source.kind==='carry'){
        var root=document.querySelector(source.filtered?'#carry-results':'.day-review:not([data-found])');
        target=root?.querySelector('h2,[data-a="carryClose"],[data-a="carryStart"]')||document.getElementById('carry-q')||
          document.querySelector('[data-day-fold="carry"] summary,#day-focus');
      }
      if(!target&&source.kind==='inbox')target=document.querySelector('#inbox-results .day-review h2,#inbox-results [data-a="carryClose"],#inbox-results [data-a="carryStart"]')||document.getElementById('qin');
      if(target){
        var fold=target.closest('details');if(fold)fold.open=true;
        target.focus({preventScroll:true});target.scrollIntoView?.({block:'nearest'});
      }
    },
    grPeriodBack:function(){
      if(!periodGoal||G.saving)return;
      var id=periodGoal.id;periodGoal=null;UI.tab='review';window.SITENAV?.returning();X.render();
      focusPeriodRow(id);
    },
    grCounterPace:function(id,v,el){
      var box=el?.closest('[data-goal-counter]');
      if(!box?.isConnected||!box.open||!periodGoal||periodGoal.source||UI.tab!=='goals'||G.saving||X.UI.sheet||
         el.dataset.day!==T()||el.dataset.v!==id||!sameGrowthUser(X.ME)||!G.ok)return;
      var g=G.goals.find(function(g){return g.id===periodGoal.id&&g.owner===X.ME&&g.status==='active';});
      var h=X.D.habits.find(function(h){return h.id===id;});
      if(!g?.link_habit_ids?.includes(id)||!X.habitPaceAllowed(h)){X.render();return;}
      periodGoal.countersOpen=true;
      A.habOpen(null,id);
      X.UI.sheet.counterGoal=g.id;
      var edit=document.querySelector('#sheet [data-a="habitPaceEdit"]');
      edit?.focus({preventScroll:true});edit?.scrollIntoView?.({block:'center'});
    },
    grCounterMore:function(id,v,el){
      var box=el?.closest('[data-goal-counter]');
      if(!box?.isConnected||!box.open||!periodGoal||periodGoal.source||UI.tab!=='goals'||G.saving)return;
      var g=G.goals.find(function(g){return g.id===periodGoal.id;});if(!g)return;
      var shown=periodGoal.habitLimit||4;periodGoal.habitLimit=shown+4;periodGoal.countersOpen=true;
      box.outerHTML=periodHabitEvidence(g);
      document.querySelectorAll('[data-goal-counter] li')[shown]?.focus();
    },
    grTaskPage:function(id,v,el){
      if(!periodGoal||periodGoal.source||UI.tab!=='goals'||G.saving||!el?.isConnected)return;
      var box=el.closest('.period-tasks'),g=G.goals.find(function(g){return g.id===periodGoal.id;});
      if(!box||!g)return;
      periodGoal.showTasks=id!=='close';
      periodGoal.taskOffset=id==='next'||id==='prev'?Math.max(0,(periodGoal.taskOffset||0)+(id==='next'?4:-4)):0;
      box.outerHTML=periodTaskList(g);
      document.querySelector(periodGoal.showTasks?'.period-tasks li':'.period-tasks button')?.focus();
    },
    grPeriodPracticeMore:function(){
      if(!periodGoal||G.saving||UI.tab!=='goals')return;
      var start=periodGoal.sessions||3;periodGoal.sessions=start+3;updateGoalList();
      document.querySelectorAll('.period-practice li')[start]?.focus();
    },
    grResumePractice:function(id,v,el){
      if(!periodGoal||periodGoal.source||!sameGrowthUser(X.ME)||G.saving||!G.ok||UI.tab!=='goals'||
        !el?.isConnected||!el.closest('.period-practice')||el.dataset.v!==id)return;
      var day=T(),start=periodStart(day),goalId=periodGoal.id;
      if(!G.goals.some(function(g){return g.id===goalId&&g.owner===X.ME&&g.status==='active';})||
         periodSessions(start,day,goalId).length||previousPractice(goalId,start)?.id!==id){
        X.render();X.toast('Записи изменились. Проверь практику ещё раз.');return;
      }
      window.CYCLE?.stepFromPractice?.(goalId,id);
    },
    grPracticeStep:function(id,v,el){
      if(!periodGoal||!sameGrowthUser(X.ME)||G.saving||UI.tab!=='goals'||!el?.isConnected||!el.closest('.period-practice'))return;
      var day=T(),goalId=periodGoal.id;
      if(!periodSessions(periodStart(day),day,goalId).some(function(s){return s.id===id;}))return;
      window.CYCLE?.stepFromPractice?.(goalId,id);
    },
    grPeriodHistoryMore:function(){
      if(!periodGoal||G.saving)return;
      var start=periodGoal.limit;periodGoal.limit+=4;updateGoalList();
      var row=document.querySelectorAll('.period-history li')[start];
      if(row){row.tabIndex=-1;row.focus();}
    },
    grPeriodRetry:function(){if(journal?.error){journal=null;X.render();}},
    grTargetTasks:function(key,id,el){
      if(!['after','free'].includes(key)||G.saving||!G.ok||UI.tab!=='goals'||X.UI.sheet||!el?.isConnected||periodGoal?.source||periodGoal?.id!==id)return;
      var g=G.goals.find(item=>item.id===id);
      if(!g||!approachingTarget(g)||el.dataset.target!==g.due_day){updateGoalList();X.toast('Ориентир изменился. Сверь дату цели.');return;}
      periodGoal.targetRoute={day:T(),key:key,target:g.due_day,limit:6};
      updateGoalList();
      var title=document.querySelector('[data-target-route] [role="status"]');
      title?.focus({preventScroll:true});title?.closest('section')?.scrollIntoView?.({block:'start'});
    },
    grTargetBack:function(id,unused,el){
      if(!el?.isConnected||G.saving||X.UI.sheet||periodGoal?.id!==id||!periodGoal.targetRoute)return;
      var key=periodGoal.targetRoute.key;
      delete periodGoal.targetRoute;updateGoalList();
      var target=document.querySelector('[data-a="grTargetTasks"][data-v="'+key+'"]')||document.querySelector('[data-a="grTargetToggle"],#gr-target-day')||document.querySelector('[data-a="grPeriodBack"]');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
    },
    grTargetMore:function(id,unused,el){
      if(!el?.isConnected||G.saving||X.UI.sheet||periodGoal?.id!==id||!periodGoal.targetRoute)return;
      var n=periodGoal.targetRoute.limit;periodGoal.targetRoute.limit+=6;updateGoalList();
      document.querySelectorAll('[data-target-route] [data-a="grOpenTask"]')[n]?.focus();
    },
    grTargetToggle:function(id,unused,el){
      if(G.saving||UI.tab!=='goals'||!el?.isConnected||periodGoal?.source||periodGoal?.id!==id)return;
      var g=G.goals.find(function(item){return item.id===id;});
      if(!g||!approachingTarget(g))return;
      if(el.closest('.goal-target-review'))delete periodGoal.target;
      else periodGoal.target={old:g.due_day,version:g.updated_at,day:g.due_day};
      X.render();
      document.querySelector('#gr-target-day,[data-a="grTargetToggle"]')?.focus({preventScroll:true});
    },
    grTargetDate:function(mode,unused,el){
      var d=periodGoal?.target;
      if(!d||UI.tab!=='goals'||!el?.isConnected||!el.closest('.goal-target-review')||!['save','clear'].includes(mode))return;
      var g=G.goals.find(function(item){return item.id===periodGoal.id;});
      if(!g||d.old!==g.due_day||d.version!==g.updated_at){X.render();return;}
      return changeTargetDate(g,mode==='clear'?null:d.day,false);
    },
    grPastTargets:function(){
      if(UI.tab!=='review')return;
      togglePeriodFilter('grPastTargets');
    },
    grOnlyChanges:function(){
      if(!journal?.rows&&periodFilter!=='grOnlyChanges')return;
      togglePeriodFilter('grOnlyChanges');
    },
    grCompareStep:function(id,unused,el){
      var detail=habitReview.detail,box=el?.closest('[data-compare-date]');
      if(!detail||!box||!el.isConnected||UI.tab!=='review'||X.UI.sheet||G.saving||!G.ok||!sameGrowthUser(X.ME))return;
      var s=G.sessions.find(item=>item.id===id),g=G.goals.find(item=>item.id===el.dataset.goal);
      var range=comparisonRange(periodStart(T()))?.[Number(detail.code.split(':')[1])];
      if(!range||!canPlanPractice(s,g)||s.day!==box.dataset.compareDate||s.day<range.from||s.day>range.to||
         comparePracticeNote(s,g.title)!==box.querySelector('.growth-note')?.textContent){
        X.render();X.toast('Занятие или цель изменились. Проверь записи.');return;
      }
      if(UI.goal?.id===g.id){X.toast('Сначала закончи правку цели.');return;}
      periodGoal={id:g.id,source:{kind:'comparison',id:id,code:detail.code,restore:window.SITENAV.captureReturn()}};
      UI.tab='goals';window.CYCLE.stepFromPractice(g.id,id);
    },
    grCompareFacts:function(code,unused,el){
      if(UI.tab!=='review'||X.UI.sheet||!el?.isConnected||!el.closest('.period-compare')||!sameGrowthUser(X.ME))return;
      var habits=ownRows(X.D.habits,X.ME),scope=JSON.stringify([period,T(),habits.length===1?habits[0].id:compareHabit,comparePractice]);
      if(scope!==el.dataset.scope){X.render();return;}
      if(habitReview.detail?.code===code&&habitReview.detail.scope===scope){habitReview.detail=null;X.render();focusComparisonCell(code);return;}
      habitReview.detail={scope:scope,code:code,key:code.split(':')[0],limit:6,expanded:new Set()};
      X.render();
      var head=document.querySelector('.compare-evidence b');
      head?.focus({preventScroll:true});head?.closest('.compare-evidence')?.scrollIntoView?.({block:'start'});
    },
    grCompareNote:function(id,unused,el){
      var detail=habitReview.detail,box=el?.closest('[data-compare-date]'),note=box?.querySelector('.growth-note');
      if(!el?.isConnected||!detail||!note||!el.closest('.compare-evidence'))return;
      var open=!detail.expanded.has(id);
      if(open)detail.expanded.add(id);else detail.expanded.delete(id);
      note.classList.toggle('compare-brief',!open);
      el.setAttribute('aria-expanded',String(open));el.textContent=open?'Свернуть запись':'Вся запись';
      box.scrollIntoView?.({block:'start'});
    },
    grCompareMore:function(v,id,el){
      if(!el?.isConnected||!habitReview.detail||!el.closest('.compare-evidence'))return;
      var n=habitReview.detail.limit;habitReview.detail.limit+=6;X.render();
      var target=document.querySelectorAll('[data-compare-date]')[n];
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'start'});
    },
    grCompareClose:function(v,id,el){
      if(!el?.isConnected||!habitReview.detail||!el.closest('.compare-evidence'))return;
      var code=habitReview.detail.code;habitReview.detail=null;X.render();focusComparisonCell(code);
    },
    grCompareRow:function(id,unused,el){
      var panel=document.querySelector('.period-compare');
      if(!panel||!el?.isConnected||!el.closest('#gr-habit-results')||!sameGrowthUser(X.ME)||UI.tab!=='review'||
        !X.D.habits.some(function(h){return h.id===id&&h.owner===X.ME;}))return;
      habitReview.detail=null;compareHabit=id;panel.open=true;X.render();
      var heading=document.querySelector('.period-compare summary');
      heading?.focus({preventScroll:true});heading?.scrollIntoView?.({block:'start'});
    },
    grCompareBack:function(id,unused,el){
      var panel=document.querySelector('.period-habits');
      if(!panel||!el?.isConnected||!el.closest('.period-compare')||!sameGrowthUser(X.ME))return;
      panel.open=true;
      var target=Array.from(panel.querySelectorAll('[data-a="grCompareRow"]')).find(function(b){return b.dataset.v===id;})||panel.querySelector('summary');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
    },
    grDraftMinimum:function(step,id,el){
      if(currentHabitStep(step,id,el))draftTodayStep(step);
    },
    grDraftFull:function(step,id,el){
      if(currentHabitStep(step,id,el))draftTodayStep(step);
    },
    grHabitMatches:function(step,id,el){
      if(!currentHabitStep(step,id,el))return;
      var d=el.dataset,key=habitMatchKey(id,d.goal,d.day,d.mark,step),state=habitReview.matches;
      var more=d.more==='1',start=more&&state?.key===key?state.limit:0;
      habitReview.matches=!more&&state?.key===key?null:{key:key,limit:start+3};
      refreshHabitReview();
      var toggle=Array.from(document.querySelectorAll('#gr-habit-results [data-a="grHabitMatches"]:not([data-more])')).find(function(b){
        var v=b.dataset;return habitMatchKey(v.id,v.goal,v.day,v.mark,v.v)===key;
      });
      var target=start&&toggle?.nextElementSibling?.querySelectorAll('[data-a="grHabitMatchOpen"]')[start]||toggle;
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
    },
    grHabitMatchOpen:function(step,id,el){
      if(!currentHabitStep(step,id,el))return;
      var task=X.D.tasks.find(t=>t.id===el.dataset.task);
      var match=task&&habitTaskMatch(step,task);
      if(!match||match.ref!==el.dataset.ref){X.render();X.toast('Дело изменилось. Сверь совпадения ещё раз.');return;}
      openMatchedTask(match);
    },
    grCompareToday:function(id,unused,el){
      if(!sameGrowthUser(X.ME)||UI.tab!=='review'||G.saving||X.UI.sheet||!el?.isConnected||!el.closest('.period-compare'))return;
      var habits=ownRows(X.D.habits,X.ME);
      if(id!==(habits.length===1?habits[0].id:compareHabit))return;
      habitReview.today=habitReview.compareToday&&habitReview.today===id?null:id;
      habitReview.compareToday=!!habitReview.today;
      X.render();
      var toggle=document.querySelector('.period-compare [data-a="grCompareToday"]');
      toggle?.focus({preventScroll:true});
      (toggle?.nextElementSibling?.matches('[data-review-today]')?toggle.nextElementSibling:toggle)?.scrollIntoView?.({block:habitReview.today?'center':'nearest'});
    },
    grHabitToday:function(id,unused,el){
      if(!sameGrowthUser(X.ME)||UI.tab!=='review'||G.saving||X.UI.sheet||!el?.isConnected||
         !el.closest('#gr-habit-results')||(el.closest('[data-review-habit]')?.dataset.reviewHabit||el.closest('[data-first-review]')?.dataset.firstReview)!==id)return;
      var compared=habitReview.compareToday;
      habitReview.today=!compared&&habitReview.today===id?null:id;
      habitReview.compareToday=false;
      if(habitReview.today&&el.closest('[data-first-review]'))habitReview.open.add(id);
      if(compared)X.render();else refreshHabitReview();
      var toggle=Array.from(document.querySelectorAll('#gr-habit-results [data-a="grHabitToday"]')).find(function(b){return b.dataset.v===id;});
      toggle?.focus({preventScroll:true});
      if(habitReview.today)toggle?.nextElementSibling?.scrollIntoView?.({block:'center'});
    },
    grReviewDatesMore:function(id,unused,el){
      if(!sameGrowthUser(X.ME)||UI.tab!=='review'||!el?.isConnected||el.closest('[data-review-habit]')?.dataset.reviewHabit!==id)return;
      var start=habitReview.limits.get(id)||7;
      habitReview.limits.set(id,start+7);refreshHabitReview();
      var box=Array.from(document.querySelectorAll('#gr-habit-results [data-review-habit]')).find(function(d){return d.dataset.reviewHabit===id;});
      box?.querySelectorAll('[data-review-date]')[start]?.focus();
    },
    grHabitMore:function(){
      var key=habitReviewLimit(),start=habitReview[key];habitReview[key]+=10;refreshHabitReview();
      document.querySelectorAll('#gr-habit-results li')[start]?.focus({preventScroll:true});
    },
    grHabitDecision:function(v){
      if(UI.tab!=='review'||!['small','rest','full','return'].includes(v))return;
      habitReview.decision=habitReview.decision===v?'':v;
      habitReview.marked=false;habitReview.filteredLimit=10;refreshHabitReview();
    },
    grHabitMarked:function(){
      habitReview.decision='';
      habitReview.marked=!habitReview.marked;habitReview.filteredLimit=10;
      refreshHabitReview();
    },
    grHabitReset:function(){
      var input=document.getElementById('gr-habit-search');if(!input)return;
      input.value=habitReview.query='';habitReview.filteredLimit=10;
      habitReview.marked=false;habitReview.decision='';refreshHabitReview();
      input.focus({preventScroll:true});
    },
    grPeriodMore:function(){
      if(UI.tab!=='review')return;
      var start=periodLimit;periodLimit+=6;X.render();
      if(periodFilter==='grOpenToday'){
        var next=document.querySelectorAll('[data-period-open] [data-v="open"]')[start];
        next?.focus({preventScroll:true});next?.closest('li')?.scrollIntoView?.({block:'nearest'});return;
      }
      document.querySelectorAll('.period-goals li > [data-a="grPeriodGoal"]')[start]?.focus({preventScroll:true});
    },
    grStepHistory:function(id,key,el){changeStepHistory(id,el,false);},
    grStepHistoryMore:function(id,key,el){changeStepHistory(id,el,true);},
    grStepsReady:function(v,key,el){
      if(!stepReviewOpen||!el?.isConnected||!el.closest('[data-step-progress]'))return;
      if(!['active','ready','closed'].includes(v))return;
      stepScope=stepScope===v?'':v;X.render();
      document.querySelector('[data-a="grStepsReady"][data-v="'+v+'"]')?.focus({preventScroll:true});
    },
    grStepsToggle:function(){
      stepReviewOpen=!stepReviewOpen;X.render();
      document.querySelector('[data-a="grStepsToggle"]')?.focus({preventScroll:true});
    },
    grStepsMore:function(){
      if(!stepReviewOpen)return;
      var start=stepReviewLimit;stepReviewLimit+=5;X.render();
      var el=document.querySelectorAll('[data-a="grProgressTask"]')[start];
      el?.focus({preventScroll:true});el?.scrollIntoView?.({block:'nearest'});
    },
    grProgressTask:function(id,key,el){
      if(!stepReviewOpen||!el?.isConnected||!el.closest('[data-step-progress]'))return;
      var row=stepProgressRows(periodStart(T())).find(function(r){return r.task.id===id;});
      if(!row){X.render();return;}
      if(row.task.archived_at)return A.archiveInspect(id);
      if(!X.UI.sheet&&UI.tab==='review'&&sameGrowthUser(X.ME))
        openReviewCard(row.task,row.task.done?null:DAYPLAN.firstIncomplete(row.task),reviewTaskOrigin('progress',id,el));
    },
    grPeriod:function(v){if(['day','week','month'].includes(v)){if(period!==v){habitReview.detail=null;resetDays();resetPeriodGoals();}period=v;X.render();}},
    grOpen:function(){A.go('growth');},grTab:function(v){if(['goals','skills','checkin','review'].indexOf(v)>=0){leaveJournalStep();periodGoal=null;UI.tab=v;if(v==='checkin'&&!UI.checkin)checkinFor(T());X.render();}},
    grReload:function(){G.error='';load().then(X.render);},grArchive:function(){compareActions=false;UI.showArchived=!UI.showArchived;withoutStep=false;nearOnly=false;readyOnly=false;X.render();},grAsk:ask,
    grActionPicker:function(id){
      var ctx=choiceContext(id);if(!ctx||ctx.options.length<=8)return;
      if(actionPickers.has(id))actionPickers.delete(id);
      else{
        var selected=selectedAction(ctx.goal,ctx.stage,ctx.options);
        actionPickers.set(id,{day:T(),stage:ctx.stage?.id,selected:selected.id,query:'',limit:6});
      }
      updateGoalList();
      var card=document.getElementById('goal-card-'+id);
      card?.querySelector(actionPickers.has(id)?'[data-action-search]':'[data-a="grActionPicker"]')?.focus();
    },
    grActionMore:function(id){updateActionRows(id,true);},
    grActionHit:function(value,id,el){
      if(!currentPickerResult(id,value,el))return;
      if(X.wide())A.go('tasks');
      A.open('',value,el);
    },
    grChooseAction:function(value,id,el){
      if(value==='auto'||currentPickerResult(id,value,el))chooseAction(id,value);
    },
    grHabitPlus:function(goalId,id,el,event){
      if(!el?.isConnected||event?.detail>1||X.UI.sheet||el.dataset.day!==T()||G.saving||
         !sameGrowthUser(X.ME)||UI.tab!=='goals')return;
      var card=el.closest('article');
      if(el.closest('#gr-actions')){
        if(!compareActions||card?.dataset.key!=='habit:'+id||el.dataset.v!==goalId||el.dataset.id!==id)return;
      }else if(card?.id!=='goal-card-'+goalId)return;
      var g=G.goals.find(function(row){return row.id===goalId&&row.owner===X.ME&&row.status==='active';});
      if(!g||!(g.link_habit_ids||[]).includes(id))return;
      var habit=X.D.habits.find(function(h){return h.id===id&&h.owner===X.ME;});
      if(!habit)return;
      var state=X.habitToday(habit,T());
      if(!state.plus||state.status||String(state.count)!==el.dataset.count)return;
      if(X.habitDecisions([habit]).has(id)){X.render();return;}
      return A.habPlus(null,id);
    },
    grActionNext:function(v,id,el,event){
      if(!el?.isConnected||X.UI.sheet||event?.detail>1||el.dataset.day!==T())return;
      var week=el.closest('.goal-week'),ctx=choiceContext(el.dataset.goal),task;
      if(week){
        var state=goalWeeks.get(el.dataset.goal);
        if(!ctx||!['today','now'].includes(state?.key)||state.day!==T()||week.querySelector('[data-a="grWeekToggle"]')?.dataset.v!==ctx.goal.id)return;
        task=weekItems(ctx.goal,projectStages(ctx.goal)).find(function(r){return r.task.id===id&&r.task.due_date===T();})?.task;
        if(task&&v==='pick'&&!weekFits(task,X.goalActionWindow?.()))task=null;
      }else{
        if(!compareActions||!el.closest('#gr-actions'))return;
        task=ctx&&comparedActions([ctx.goal],goalSearchIndex())[0]?.task;
      }
      if(!task||task.id!==id||!X.personalPlanTask?.(task)||(task.action_revision||'')!==el.dataset.rev||
         (DAYPLAN.firstIncomplete(task)?.id||'')!==el.dataset.step||comparedChoice(task,X.goalActionWindow?.())!==v){
        updateGoalList();X.toast('Действие или доступное время изменились. Проверь выбор.');return;
      }
      return A.chooseNext(v,id,el,event);
    },
    grActionDone:function(goalId,id,el,event){
      if(!el?.isConnected||event?.detail>1||X.UI.sheet||el.dataset.day!==T())return;
      var ctx=choiceContext(goalId);if(!ctx)return;
      var task;
      if(compareActions&&el.closest('#gr-actions')){
        var row=comparedActions([ctx.goal],goalSearchIndex())[0];
        if(!row||el.dataset.stage!==(row.stage||''))return;
        task=row.task;
      }else{
        if(document.getElementById('goal-card-'+goalId)?.querySelector('[data-a="grActionDone"]')!==el||
           el.dataset.stage!==(ctx.stage?.id||''))return;
        task=selectedAction(ctx.goal,ctx.stage,ctx.options);
      }
      if(!task||task.id!==id||el.dataset.rev!==(task.action_revision||''))return;
      var mark=goalCompletion(task);
      if(!mark||el.dataset.step!==mark.key||el.getAttribute('aria-label')!==mark.label+': '+mark.name)return;
      return mark.key?A.daySubDone(mark.key,id,el,event):X.completeTask(id);
    },
    grPlanAction:function(goalId,id,el){
      if(!el?.isConnected||el.dataset.goal!==goalId||!el.dataset.selection||G.saving||!sameGrowthUser(X.ME))return;
      A.moveOpen('goalSelected',id,el);
    },
    grProjectGoal:function(id){
      if(!sameGrowthUser(X.ME)||!G.goals.some(function(g){return g.id===id&&g.owner===X.ME;}))return;
      areaFilter='';revealGoal(id);UI.tab='goals';A.go('growth');
      var card=document.getElementById('goal-card-'+id);
      if(card){card.scrollIntoView?.({block:'center'});card.focus({preventScroll:true});}
    },
    grProject:function(id){
      if(!X.D.lists.some(function(l){return l.id===id&&l.owner===X.ME;}))return;
      X.UI.taskQuery='';A.filter(id);
    },
    grNewProject:function(){
      if(!UI.goal||G.saving||G.goalPending)return;
      var draft=UI.goal,epoch=G.epoch;
      A.listNew(function(id){
        if(UI.goal===draft&&epoch===G.epoch&&X.UI.view==='growth'){
          if(X.D.lists.some(function(l){return l.id===id&&l.hidden;})){X.toast('Скрытый список создан, но не связан.');return;}
          attachProject(id);
        }
      });
    },
    grDetach:function(id){
      if(G.saving||!UI.goal)return;
      UI.goal.link_list_ids=UI.goal.link_list_ids.filter(function(k){return k!==id;});refreshProjects();
    },
    grEarlier:function(id){
      if(G.saving||!UI.goal)return;
      var rows=UI.goal.link_list_ids.slice(),i=rows.indexOf(id);
      if(i<1)return;
      rows.splice(i,1);rows.splice(i-1,0,id);UI.goal.link_list_ids=rows;refreshProjects();
    },
    grToForm:function(){
      var input=document.getElementById('gr-goal-title');
      if(input){input.scrollIntoView?.({block:'center'});input.focus({preventScroll:true});}
    },
    grArea:function(name){
      actionLimit=6;areaFilter=name||'';
      if(UI.goal&&!goalHasInput(UI.goal)){
        if(name)changeArea(UI.goal,name);else changeArea(UI.goal,DOMAINS.skills);
      }
      X.render();
    },
    grEntryDetach:function(id,v,el){
      var d=entries.get(id),previous=UI.practice,epoch=G.epoch,user=X.ME;
      if(G.saving||!G.ok||!sameGrowthUser(user)||UI.tab!=='skills'||!el?.isConnected||!el.closest('[data-unlinked-entry]')||
        !d||!unfinishedEntry(id)||entryGoal(id)||visiblePracticePending())return;
      if(previous&&(practiceHasInput(previous)||previous.goal_id||previous.sample)||held.practice){
        X.toast('Сначала закончи текущую запись в журнале. Черновик цели сохранён.');focusEntry('practice');return;
      }
      entries.delete(id);d.goal_id='';d.closed=false;d.detached={id:id,previous:previous};UI.practice=d;X.render();focusEntry('practice');
      X.toast('Черновик перенесён в журнал без цели. Занятие ещё не записано.',function(){
        if(sameGrowthUser(user,epoch)&&UI.practice===d)A.grEntryRestore(id);
      });
    },
    grEntryRestore:function(id){
      var d=UI.practice;
      if(!d?.detached||d.detached.id!==id||!sameGrowthUser(X.ME)||G.saving||entries.has(id)||visiblePracticePending()){
        X.toast('Черновик изменился. Проверь журнал.');return;
      }
      if(d.goal_id){X.toast('Сначала убери выбранную цель в форме занятия.');return;}
      if(document.activeElement?.closest('[data-gr-form="practice"]'))document.activeElement.blur();
      UI.practice=d.detached.previous||emptyPractice();delete d.detached;
      d.goal_id=id;d.closed=true;entries.set(id,d);reconcilePractice();X.render();
      X.toast('Черновик возвращён. Занятие ещё не записано.');
    },
    grEntryResume:function(id,v,el){
      var g=entryGoal(id),d=entries.get(id);
      if(G.saving||UI.tab!=='skills'||!g||!d||!unfinishedEntry(id)||!el?.isConnected||!el.closest('#gr-entry-drafts')||!window.SITENAV?.captureReturn)return;
      if(visiblePracticePending()){X.toast('Сначала проверь предыдущую отправку.');return;}
      if(g.started_on>T()||UI.goal?.id===id){X.toast('Сначала проверь дату старта или закончи правку цели.');return;}
      var restore=window.SITENAV.captureReturn();
      d.closed=false;periodGoal={id:id,source:{kind:'entry',id:id,restore:restore}};UI.tab='goals';X.render();
      var field=document.getElementById('gr-entry-'+id+(d.skill_name?'-minutes':'-skill_name'));
      field?.focus({preventScroll:true});field?.scrollIntoView?.({block:'center'});
    },
    grEntryOpen:function(id){
      var g=entryGoal(id);
      if(G.saving||UI.tab!=='goals'||!g||g.started_on>T()||UI.goal?.id===id)return;
      if(visiblePracticePending()){UI.tab='skills';X.render();X.toast('Сначала проверь предыдущую отправку.');return;}
      var d=entries.get(id);
      if(!d){
        var last=G.sessions.find(function(s){return s.owner===X.ME&&s.goal_id===id&&s.day>=g.started_on&&s.day<=T()&&s.skill_name;});
        d=Object.assign(emptyPractice(),{goal_id:id,skill_name:last?.skill_name||'',initialSkill:last?.skill_name||''});entries.set(id,d);
      }
      d.closed=false;updateGoalList();
      var el=document.getElementById('gr-entry-'+id+(d.skill_name?'-minutes':'-skill_name'));
      el?.scrollIntoView?.({block:'nearest'});el?.focus({preventScroll:true});
    },
    grEntryExercise:function(sourceId,v,el){
      var form=el?.closest('[data-entry-goal]'),id=form?.dataset.entryGoal,d=entries.get(id),g=entryGoal(id);
      if(!el?.isConnected||!form||!d||d.closed||G.saving||UI.tab!=='goals'||!g||visiblePracticePending())return;
      var source=exerciseSource(g,d),field=form.querySelector('[data-entry-exercise] textarea');
      if(!source||source.id!==sourceId||source.focus!==form.querySelector('[data-exercise-text]')?.textContent||!field||field.value){
        X.toast('Данные изменились. Проверь упражнение.');return;
      }
      field.value=source.focus;entryInput(field);field.focus({preventScroll:true});field.scrollIntoView?.({block:'nearest'});
    },
    grEntryClose:function(id){
      var d=entries.get(id);if(!d||G.saving)return;
      if(!unfinishedEntry(id))entries.delete(id);else d.closed=true;
      updateGoalList();
      document.getElementById('goal-card-'+id)?.querySelector('[data-a="grEntryOpen"]')?.focus({preventScroll:true});
    },
    grMeasure:function(id){
      var g=manualGoal(id);if(!g||G.saving||UI.goal?.id===id)return;
      if(!measureDrafts.has(id))measureDrafts.set(id,{base:Object.assign({},g),text:''});
      updateGoalList();document.getElementById('measure-'+id)?.focus();
    },
    grMeasureMode:function(id){
      var d=measureDrafts.get(id);
      if(!d||G.saving||!sameMeasure(d.base,manualGoal(id)))return;
      var previous=d.text;d.text=d.other||'';d.other=previous;d.add=!d.add;
      updateGoalList();document.getElementById('measure-'+id)?.focus();
    },
    grMeasureClose:function(id){
      if(G.saving)return;
      measureDrafts.delete(id);updateGoalList();
      document.getElementById('goal-card-'+id)?.querySelector('[data-a="grMeasure"]')?.focus({preventScroll:true});
    },
    grMeasureSave:function(id){
      var draft=measureDrafts.get(id);if(!draft||G.saving)return;
      var value=measureTotal(draft);
      if(value===null||value===+draft.base.current_value){document.getElementById('measure-'+id)?.focus();return;}
      return writeMeasure(draft.base,value,false);
    },
    grHistory:showHistory,
    grGoalEdit:function(id){
      var goal=G.goals.find(function(g){return g.id===id;});if(!goal||G.saving)return;
      if(G.goalPending){X.toast('Сначала проверь предыдущую отправку цели.');return;}
      var tasks=goal.link_task_ids||[],habits=goal.link_habit_ids||[];
      if(!startEdit('goal',goal))return;
      var base=Object.assign(emptyGoal(),goal,{link_task_ids:tasks.slice(),link_habit_ids:habits.slice()});
      UI.goal=Object.assign({},base,{link_task_ids:tasks.slice(),link_habit_ids:habits.slice(),base_goal:base,due_day:base.due_day||''});
      periodGoal=null;UI.tab='goals';X.render();
      setTimeout(function(){if(UI.goal?.base_goal!==base||UI.goal.textConflict||G.saving)return;var e=document.getElementById('gr-goal-title');if(e){e.scrollIntoView?.({block:'center'});e.focus();}},0);
    },
    grTextChoice:chooseGoalText,
    grGoalClear:function(){if(G.saving||G.goalPending)return;finishEdit('goal');X.render();},
    grGoalState:function(v){
      var p=String(v).split(':'),goal=G.goals.find(function(g){return g.id===p[0]&&g.owner===X.ME;});
      if(goal&&p.length===2)return changeGoalState(goal,p[1],false);
    },
    grShortPlan:function(day,id,el){
      if(UI.tab==='checkin'&&X.UI.view==='growth'&&!X.UI.sheet&&el?.isConnected&&el.closest('#gr-checkin-actions')&&
         day===T()&&gentleChoice(savedCheckinToday())&&X.shortPlanAvailable?.())A.shortPlan();
      else refreshCheckinActions();
    },
    grCheckinLoad:function(day,id,el){
      if(UI.tab!=='checkin'||X.UI.view!=='growth'||X.UI.sheet||!el?.isConnected||!el.closest('#gr-checkin-actions')||
         day!==T()||!gentleChoice(savedCheckinToday()))return;
      var p=X.shortPlanPreview?.();
      if(!p||p.failed||!(p.capacity>0&&p.excess||p.capacity===0&&(p.due||p.late))){refreshCheckinActions();return;}
      A.checkinLoad();
    },
    grCheckinBudget:function(day,id,el){
      if(UI.tab!=='checkin'||X.UI.view!=='growth'||X.UI.sheet||!el?.isConnected||!el.closest('#gr-checkin-actions')||
         day!==T()||!gentleChoice(savedCheckinToday()))return;
      A.dayLimits();
      if(X.UI.sheet?.type==='day-limits')X.UI.sheet.checkinBudget=true;
    },
    grPracticeWin:function(v,id,el){applyPracticeNote('win',v,el);},
    grPracticeNext:function(v,id,el){applyPracticeNote('next_step',v,el);},
    grCheckinDraft:function(day,id,el){
      if(G.saving||!G.ok||!sameGrowthUser(X.ME)||X.UI.view!=='growth'||X.UI.sheet||
        !el?.isConnected||!el.closest('#gr-checkin-drafts')||el.dataset.v!==day||
        !realDay(day)||day>T()||!UI.checkinDrafts[day])return;
      leaveJournalStep();UI.tab='checkin';checkinFor(day);X.render();
      var key=CS.fields.find(function(k){return Object.hasOwn(UI.checkinDirty,k);});
      document.getElementById('gr-checkin-'+(key||'day'))?.focus();
    },
    grCheckinToday:function(){if(G.saving)return;checkinFor(T());X.render();},
    grCheckinEdit:function(day){if(G.saving||!realDay(day))return;leaveJournalStep();UI.tab='checkin';checkinFor(day);X.render();},
    grCheckinLookup:function(){if(!G.saving&&UI.checkin&&UI.checkinPhase==='error')return loadHistoricalCheckin(UI.checkin);},
    grCheckinUseSaved:useSavedCheckin,grCheckinKeepMine:function(){return saveCheckin(true);},
    grLinksMore:function(key){
      if(!UI.goal||G.saving||!['link_task_ids','link_habit_ids'].includes(key))return;
      var list=document.getElementById('gr-options-'+key);
      if(!list)return;
      var before=new Set(Array.from(list.querySelectorAll('input'),function(input){return input.value;}));
      pickerState(UI.goal,key).limit+=8;updateLinks(key);
      var next=Array.from(list.querySelectorAll('input')).find(function(input){return !before.has(input.value);});
      next?.focus({preventScroll:true});
    },
    grWeekStep:function(v,id,el,event){
      if(G.saving||X.UI.sheet||event?.detail>1||!el?.isConnected||el.dataset.v!==v||!v||
         el.closest('.goal-week')?.querySelector('[data-a="grWeekToggle"]')?.dataset.v!==el.dataset.goal)return;
      var check={id:id,goal:el.dataset.goal,weekStep:v,day:el.dataset.day,rev:el.dataset.rev};
      var t=X.findTask(id),split=el.dataset.mode==='split';
      if(!weekPlanCurrent(check,t))return;
      var step=DAYPLAN.firstIncomplete(t);
      if(weekStepMode(t,step,X.goalActionWindow?.())!==(split?'split':'time'))return;
      A.subEdit(v,id,el,split,null,check);
      if(!split&&X.UI.sheet?.type==='sub-edit')document.getElementById('sub-minutes')?.focus();
    },
    grWeekToggle:function(id){
      if(!choiceContext(id))return;
      if(goalWeeks.has(id))goalWeeks.delete(id);else goalWeeks.set(id,{day:T(),limit:6,key:'all'});
      updateGoalList();document.getElementById('goal-card-'+id)?.querySelector('[data-a="grWeekToggle"]')?.focus({preventScroll:true});
    },
    grWeekBudget:function(day,id,el){
      if(!el?.isConnected||!el.closest('[data-week-days]')||el.dataset.id!==id||el.dataset.v!==day||
         !realDay(day)||G.saving||X.UI.sheet||!weekBudgetIds(id,day))return;
      X.weekBudget(day,id);
    },
    grWeekDays:function(id,v,el){
      var state=goalWeeks.get(id);
      if(!state||state.day!==T()||!el?.isConnected||UI.tab!=='goals'||X.UI.sheet)return;
      state.compare=!state.compare;state.date=null;
      updateGoalList();document.getElementById('goal-card-'+id)?.querySelector('[data-a="grWeekDays"]')?.focus({preventScroll:true});
    },
    grWeekDate:function(day,id,el){
      var state=goalWeeks.get(id);
      if(!state?.compare||state.day!==T()||!el?.isConnected||UI.tab!=='goals'||X.UI.sheet||
         !realDay(day)||day<T()||day>X.addDays(T(),6))return;
      state.date=state.date===day?null:day;state.dateLimit=6;
      updateGoalList();
      var card=document.getElementById('goal-card-'+id);
      (card?.querySelector('[data-a="grWeekDate"][data-v="'+day+'"]')||card?.querySelector('[data-a="grWeekDays"]'))?.focus({preventScroll:true});
    },
    grWeekFilter:function(key,id){
      var state=goalWeeks.get(id);if(!state||!['risk','free','plan','unknown','all','until','after','today','now','shared'].includes(key))return;
      state.date=null;state.key=key;state.limit=6;updateGoalList();
      document.getElementById('goal-card-'+id)?.querySelector('[data-a="grWeekFilter"][data-v="'+key+'"]')?.focus({preventScroll:true});
    },
    grWeekMore:function(id){
      var state=goalWeeks.get(id);if(!state)return;
      var prop=state.date?'dateLimit':'limit',n=state[prop];state[prop]+=6;updateGoalList();
      document.getElementById('goal-card-'+id)?.querySelectorAll('.week-item [data-a="grOpenTask"]')[n]?.focus({preventScroll:true});
    },
    grPastLinks:function(id){
      if(pastLinks.has(id))pastLinks.delete(id);else pastLinks.set(id,6);
      updateGoalList();document.getElementById('goal-card-'+id)?.querySelector('[data-a="grPastLinks"]')?.focus({preventScroll:true});
    },
    grPastMore:function(id){
      var before=pastLinks.get(id);if(!before)return;
      pastLinks.set(id,before+6);updateGoalList();
      document.getElementById('goal-card-'+id)?.querySelectorAll('.linked-history .chip')[before]?.focus();
    },
    grSearchOpen:function(goal,id,el){
      if(!el?.isConnected||!el.closest('#gr-goal-list')||X.UI.sheet||G.saving||!G.ok||!sameGrowthUser(X.ME))return;
      var g=visibleGoals().find(function(item){return item.id===goal;});
      var hit=g&&goalSearchHit(g,goalSearch.trim(),goalSearchIndex());
      if(!hit||hit.id!==id||hit.kind!==el.dataset.kind){
        updateGoalList();X.toast('Связь изменилась. Проверь результаты.');return;
      }
      if(hit.kind==='habit')A.grOpenHabit(id);
      else{
        if(!X.wide||X.wide())A.go('tasks');
        A.open(null,id,el);
      }
    },
    grActionDuration:function(v,id,el){
      if(!compareActions||!el?.isConnected||!['all','now','habits','5','15','30','unknown'].includes(v)||v===actionDuration)return;
      var left=el.parentNode.scrollLeft;
      actionDuration=v;actionLimit=6;updateGoalList();
      var active=document.querySelector('[data-a="grActionDuration"][aria-pressed="true"]');
      if(active){active.parentNode.scrollLeft=left;active.focus({preventScroll:true});}
    },
    grCompareActions:function(){
      compareActions=!compareActions;withoutStep=false;actionLimit=6;actionDuration='all';updateGoalList();
      (document.querySelector('[data-a="grCompareActions"]')||document.getElementById('gr-goal-search'))?.focus({preventScroll:true});
    },
    grActionsMore:function(){
      if(!compareActions)return;
      var first=actionLimit;actionLimit+=6;updateGoalList();
      document.querySelectorAll('#gr-actions [data-a="grOpenTask"],#gr-actions [data-a="grOpenHabit"]')[first]?.focus();
    },
    grActionGoal:function(id){
      if(!compareActions||!visibleGoals().some(function(g){return g.id===id;}))return;
      compareActions=false;goalTarget=id;updateGoalList();
      var card=document.getElementById('goal-card-'+id);card?.focus({preventScroll:true});card?.scrollIntoView?.({block:'nearest'});
    },
    grNearTargets:function(){
      actionLimit=6;
      nearOnly=!nearOnly;goalLimit=6;goalTarget='';withoutStep=false;updateGoalList();
      document.querySelector('[data-a="grNearTargets"]')?.focus({preventScroll:true});
    },
    grReadyResults:function(){
      readyOnly=!readyOnly;goalLimit=6;goalTarget='';updateGoalList();
      (document.querySelector('[data-a="grReadyResults"]')||document.getElementById('gr-goal-search')||document.querySelector('#gr-goal-list article'))?.focus({preventScroll:true});
    },
    grWithoutStep:function(){
      withoutStep=!withoutStep;goalLimit=6;goalTarget='';updateGoalList();
      (document.querySelector('[data-a="grWithoutStep"]')||document.getElementById('gr-goal-search')||document.querySelector('#gr-goal-list article'))?.focus({preventScroll:true});
    },
    grMarksBack:function(id){pageMarks(id,-5);},
    grMarksNext:function(id){pageMarks(id,5);},
    grGoalsMore:function(){goalLimit+=6;updateGoalList();},
    grLogStep:function(id,v,el){
      if(G.saving||!G.ok||!sameGrowthUser(X.ME)||UI.tab!=='skills'||visiblePracticePending()||
         !el?.isConnected||!el.closest('#gr-practice-list')||el.dataset.v!==id)return;
      var s=G.sessions.find(function(r){return r.id===id;});
      var g=G.goals.find(function(r){return r.id===el.closest('[data-log-goal]')?.dataset.logGoal;});
      if(!canPlanPractice(s,g)){X.render();X.toast('Занятие или цель изменились. Проверь журнал.');return;}
      if(UI.goal?.id===g.id){X.toast('Сначала закончи правку цели.');return;}
      periodGoal={id:g.id,source:{kind:'practiceLog',id:id,restore:window.SITENAV.captureReturn()}};
      UI.tab='goals';window.CYCLE.stepFromPractice(g.id,id);
    },
    grSampleExercise:function(id,v,el){
      var d=UI.practice,s=sampleSource(d);
      if(G.saving||UI.tab!=='skills'||!sameGrowthUser(X.ME)||visiblePracticePending()||!el?.isConnected||!el.closest('#gr-sample-exercise'))return;
      if(!s||s.id!==id||d.focus&&d.focus!==d.sample.base.focus||el.parentElement.querySelector('[data-sample-result]')?.textContent!==s.result){
        X.render();X.toast('Заметка или упражнение изменились. Проверь текст.');return;
      }
      document.getElementById('gr-practice-focus')?.blur();
      d.sample.before=d.focus;d.focus=d.sample.applied=s.result;
      X.render();document.getElementById('gr-practice-focus')?.focus();
    },
    grSampleUndo:function(id,v,el){
      var d=UI.practice;
      if(G.saving||UI.tab!=='skills'||!sameGrowthUser(X.ME)||visiblePracticePending()||!el?.isConnected||!el.closest('#gr-sample-exercise')||
         !d.sample||d.sample.id!==id||!d.sample.applied||d.focus!==d.sample.applied)return;
      d.focus=d.sample.before;delete d.sample.applied;d.sample.noteOpen=false;
      document.getElementById('gr-practice-focus')?.blur();X.render();document.getElementById('gr-practice-focus')?.focus();
    },
    grRecentPractice:function(id,v,el){
      if(G.saving||UI.tab!=='skills'||!sameGrowthUser(X.ME)||!el?.isConnected||!el.closest('.practice-recent'))return;
      var choice=recentPractice(UI.practice).find(function(row){return row.id===id;});
      if(!choice||choice.label!==el.textContent){X.render();X.toast('Проверь занятие и начатую запись.');return;}
      A.grPracticeSample(id,null,el);
    },
    grPracticeSample:function(id,v,el){
      if(G.saving||!sameGrowthUser(X.ME)||UI.tab!=='skills'||visiblePracticePending())return;
      var source=G.sessions.find(function(s){return s.id===id&&s.owner===X.ME&&s.day<=T();});
      if(!source)return;
      var d=UI.practice,goal=G.goals.find(function(g){return g.id===source.goal_id&&g.owner===X.ME&&g.status==='active';});
      if(d&&(practiceHasInput(d)||d.goal_id&&d.goal_id!==goal?.id)){
        X.toast('Сначала сохрани текущую запись или закончи её редактирование.');focusEntry('practice');return;
      }
      var recent=!!el?.closest('.practice-recent');
      if(recent&&d)d.recentOpen=true;
      var sample={skill_name:source.skill_name,focus:source.focus||'',goal_id:goal?.id||'',day:T()};
      UI.practice=Object.assign(emptyPractice(),sample,{sample:{id:source.id,recent:recent,goal:source.goal_id,day:source.day,minutes:Number(source.minutes),base:sample,
        skippedGoal:!!source.goal_id&&!goal,previous:d}});
      X.render();
      var el=document.getElementById('gr-practice-minutes');
      el?.scrollIntoView?.({block:'center'});el?.focus({preventScroll:true});
    },
    grWatch:watchAction,grTodayWatch:todayWatchAction,
    grPracticeMinutes:function(value,unused,el){
      var form=el?.closest('[data-entry-goal]');
      if(form){
        var id=form.dataset.entryGoal,draft=entries.get(id);
        if(!form.isConnected||!draft||draft.closed||!entryGoal(id)||G.saving||!['5','15','30'].includes(value))return;
        form.querySelector('input[type="number"]').value=draft.minutes=value;refreshWatches();return;
      }
      var d=UI.practice,el=document.getElementById('gr-practice-minutes'),n=Number(value);
      if(!el||!d||d.id||!Number.isInteger(n)||n<1||n>240||G.saving||visiblePracticePending()||!sameGrowthUser(X.ME))return;
      el.value=d.minutes=String(n);refreshWatches();
    },
    grPracticeDiscardSample:function(){
      var d=UI.practice;
      if(!d?.sample||G.saving||visiblePracticePending()||!sameGrowthUser(X.ME))return;
      if((watches.has(d)||d.minutes||d.result||changedFields(d,d.sample.base,Object.keys(d.sample.base)))&&!confirm('Отменить новый ввод по образцу? Прошлое занятие останется в журнале.'))return;
      pauseWatch(watches.get(d));
      if(document.activeElement?.closest('[data-gr-form="practice"]'))document.activeElement.blur();
      UI.practice=d.sample.previous||emptyPractice();X.render();
      var action=d.sample.recent?'grRecentPractice':'grPracticeSample';
      var target=Array.from(document.querySelectorAll('[data-a="'+action+'"]')).find(function(b){return b.dataset.v===d.sample.id;});
      if(!target){if(d.sample.recent)focusEntry('practice');else focusPracticeRow(d.sample.id);return;}
      target.focus({preventScroll:true});target.scrollIntoView?.({block:'nearest'});
    },
    grPracticeMore:function(){
      var start=practiceLimit;practiceLimit+=10;updatePracticeList();focusPracticeRow(null,start);
    },
    grPracticeEdit:function(id){if(G.saving||visiblePracticePending())return;var s=G.sessions.find(function(s){return s.id===id;});if(!s||!startEdit('practice',s))return;UI.practice=Object.assign(emptyPractice(),s,{goal_id:s.goal_id||'',base_practice:Object.assign({},s)});UI.tab='skills';X.render();focusEntry('practice');},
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
    grPracticeClear:function(){
      if(G.saving)return;
      var id=UI.practice?.base_practice?.id;
      finishEdit('practice');X.render();if(id)focusPracticeRow(id);
    },
    grPracticeDelete:async function(id,v,el){
      var user=X.ME,epoch=G.epoch;
      if(G.saving||!sameGrowthUser(user,epoch)||!G.ok||visiblePracticePending()||UI.tab!=='skills'||
        !el?.isConnected||el.closest('[data-log-id]')?.dataset.logId!==id)return;
      var s=G.sessions.find(function(item){return item.id===id&&item.owner===user;});
      if(!s)return;
      if(UI.practice?.id===id){X.toast('Сначала закончи правку этого занятия.');focusEntry('practice');return;}
      var before={...s},index=Array.from(document.querySelectorAll('#gr-practice-list [data-log-id]')).indexOf(el.closest('[data-log-id]'));
      if(!confirm('Удалить занятие «'+before.skill_name+'» за '+X.fmtDM(before.day)+' · '+before.minutes+' мин?'+
        (before.goal_id?' Связанный счётчик минут будет пересчитан.':'')))return;
      var token={},removed=false;
      G.saving=token;X.render();
      try{
        var fresh=await q(sb.from('skill_sessions').select('*').eq('id',id).eq('owner',user).maybeSingle());
        if(!sameGrowthUser(user,epoch))return;
        var unchanged=fresh&&['skill_name','day','minutes','goal_id','focus','result','created_at'].every(function(key){
          return (fresh[key]??null)===(before[key]??null);
        });
        if(unchanged){
          // Do not put personal notes in URL filters. Recheck structured fields in the write.
          var request=sb.from('skill_sessions').delete().eq('id',id).eq('owner',user).eq('day',before.day).eq('minutes',before.minutes);
          request=before.goal_id?request.eq('goal_id',before.goal_id):request.is('goal_id',null);
          if(before.created_at)request=request.eq('created_at',before.created_at);
          removed=!!await q(request.select('id').maybeSingle());
        }
        if(!sameGrowthUser(user,epoch))return;
        if(removed)practiceMenus.delete(id);
        await refreshAfterWrite(user,epoch);
        if(sameGrowthUser(user,epoch))X.toast(removed?'Запись практики удалена':'Занятие изменилось или уже удалено. Проверь журнал.');
      }catch(e){if(sameGrowthUser(user,epoch))X.err(e);}
      finally{
        if(G.saving===token){
          G.saving=false;X.render();
          if(sameGrowthUser(user,epoch))focusPracticeRow(removed?null:id,Math.min(index,document.querySelectorAll('#gr-practice-list [data-log-id]').length-1));
        }
      }
    },
    grOpenTask:function(id,unused,el){
      if(el?.closest('[data-target-route]')){
        if(X.UI.sheet||G.saving)return;
        var ref=targetOrigin(id,el);
        if(!ref){updateGoalList();return;}
        openReviewCard(X.findTask(id),null,ref);return;
      }
      if(!X.D.tasks.some(function(t){return t.id===id&&t.owner===X.ME&&!X.hiddenTask(t);}))return;if(!X.wide||X.wide())A.go('tasks');A.open(null,id);},grOpenHabit:function(id){if(!X.D.habits.some(function(h){return h.id===id&&h.owner===X.ME;}))return;A.habOpen(null,id);},
    grReviewTask:async function(value){
      if(G.saving||!sameGrowthUser(X.ME)||!G.ok)return;
      var existing=openReviewTask(),day=X.addDays(T(),7);
      if(existing){if(value===existing.id)A.grOpenTask(existing.id);else X.render();return;}
      if(value&&value!=='new'){X.render();return;}
      G.saving=true;X.render();
      try{
        var saved=await X.createTask({title:reviewTitle,due_date:day,due_time:null,details:reviewDetails,recur:'none'},{key:'weekly-review:'+day});
        if(saved)X.toast(saved.archived_at?'Обзор на эту дату в архиве. Его можно вернуть.':saved.done?'Обзор на эту дату уже выполнен.':saved.due_date?'Обзор запланирован на '+X.fmtDM(saved.due_date):'Обзор сохранён без даты.');
      }finally{G.saving=false;X.render();}
    }
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Enter'&&e.target.matches?.('[data-gr-search]')&&!e.isComposing)e.preventDefault();
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Enter'&&!e.isComposing&&!e.repeat&&e.target.dataset?.measure){
      e.preventDefault();A.grMeasureSave(e.target.dataset.measure);
    }
  });
  document.addEventListener('input',function(e){
    if(entryInput(e.target))return;
    if(e.target.dataset?.measure){
      var draft=measureDrafts.get(e.target.dataset.measure);if(!draft||G.saving)return;
      draft.text=e.target.value;e.target.closest('.goal-measure').querySelector('[role="status"]').textContent=measureHint(draft);return;
    }
    if(e.target.dataset?.actionSearch){updateActionRows(e.target.dataset.actionSearch,false,e.target.value);return;}
    var search=e.target.getAttribute?.('data-gr-search');
    if(search&&UI.goal){
      var state=pickerState(UI.goal,search);state.query=e.target.value;state.limit=8;updateLinks(search);return;
    }
    if(e.target.id==='gr-short-name'&&decisionLink){decisionLink.nameDraft=e.target.value;return;}
    if(e.target.id==='gr-match-search'&&decisionLink){decisionLink.query=e.target.value;updateDecisionMatches(false);return;}
    if(e.target.id==='gr-habit-search'){habitReview.query=e.target.value;habitReview.filteredLimit=10;refreshHabitReview();return;}
    if(e.target.id==='gr-plan-query'){planQuery=e.target.value;periodLimit=6;updatePeriodPlan();return;}
    if(e.target.id==='gr-day-search'){daysQuery=e.target.value;patternExtra=0;daysLimit=6;updateDays(true);return;}
    if(e.target.id==='gr-target-day'&&periodGoal?.target&&e.target.isConnected&&!G.saving){
      var day=periodGoal.target.day=e.target.value;
      var targetBox=e.target.closest('.goal-target-review'),targetGoal=G.goals.find(function(item){return item.id===periodGoal.id;});
      targetBox.querySelector('[data-v="save"]').disabled=!realDay(day)||day<T()||day<e.target.min||day===periodGoal.target.old;
      targetBox.querySelector('[data-target-preview]').innerHTML=targetPreview(targetGoal,day);return;
    }
    if(e.target.id==='gr-goal-search'){actionLimit=6;goalTarget='';goalLimit=6;goalSearch=e.target.value;updateGoalList();return;}
    if(e.target.id==='gr-practice-search'){practiceSearch=e.target.value;practiceLimit=10;updatePracticeList();return;}
    var key=e.target.getAttribute&&e.target.getAttribute('data-gr-field');if(!key)return;var p=key.split(':');
    if(p[0]==='checkin'){setCheckinField(p[1],e.target.value);return;}
    var d=UI[p[0]];if(d)d[p[1]]=e.target.value;
    if((p[0]==='goal'||p[0]==='practice')&&d?.textConflict?.keys[0]===p[1]){
      var mine=document.querySelector('#gr-goal-conflict [data-draft-text]');
      if(mine)mine.textContent=e.target.value||'Пусто';
    }
    if(p[0]==='practice'&&d?.sample&&['focus','day','goal_id','skill_name'].includes(p[1])){
      var sampleBox=document.getElementById('gr-sample-exercise');
      if(sampleBox)sampleBox.innerHTML=sampleExercise(d);
    }
    if(key==='practice:minutes'||key==='practice:day')refreshWatches();
  });
  document.addEventListener('toggle',function(e){
    if(e.target.matches?.('[data-practice-recap],[data-recap-more]')&&e.target.isConnected&&UI.checkin){
      var openSet=e.target.hasAttribute('data-recap-more')?recapMore:recapOpen;
      if(e.target.open)openSet.add(UI.checkin);else openSet.delete(UI.checkin);
    }
    if(e.target.matches?.('[data-sample-note]')&&e.target.isConnected&&UI.practice?.sample)UI.practice.sample.noteOpen=e.target.open;
    else if(e.target.matches?.('.practice-recent')&&e.target.isConnected&&UI.practice)UI.practice.recentOpen=e.target.open;
    if(e.target.matches?.('[data-practice-menu]')&&e.target.isConnected){
      var sessionId=e.target.dataset.practiceMenu;
      if(e.target.open)practiceMenus.add(sessionId);else practiceMenus.delete(sessionId);
    }
    if(e.target.matches?.('.decision-separate')&&e.target.isConnected&&decisionLink?.epoch===G.epoch)decisionLink.separate=e.target.open;
    if(e.target.matches?.('.decision-date')&&e.target.isConnected&&decisionLink?.epoch===G.epoch)decisionLink.pickerOpen=e.target.open;
    if(e.target.matches?.('.review-days')&&e.target.isConnected)rememberDays();
    if(e.target.matches?.('[data-entry-exercise]')&&e.target.isConnected){
      var d=entries.get(e.target.closest('[data-entry-goal]')?.dataset.entryGoal);
      if(d)d.exerciseOpen=e.target.open;
    }
    if(e.target.matches?.('.goal-practice-compare')&&e.target.isConnected&&periodGoal)periodGoal.compare=e.target.open;
    if(e.target.matches?.('.period-compare')&&e.target.isConnected)compareOpen=e.target.open;
    if(periodGoal&&e.target.matches?.('[data-goal-counter]')&&e.target.isConnected)periodGoal.countersOpen=e.target.open;
    if(e.target.matches?.('.period-habits')&&e.target.isConnected)periodHabitsOpen=e.target.open;
    if(e.target.matches?.('.area-balance')&&e.target.isConnected)balanceOpen=e.target.open;
    if(e.target.matches?.('.area-pins')&&e.target.isConnected)areasOpen=e.target.open;
  },true);
  document.addEventListener('change',function(e){
    if(entryInput(e.target))return;
    if(e.target.id==='gr-match-scope'&&decisionLink&&e.target.isConnected){
      decisionLink.scope=e.target.value;updateDecisionMatches(false);return;
    }
    if(e.target.id==='gr-decision-minutes'){
      var box=e.target.closest('.decision-duration'),minutes=Number(e.target.value);
      if(!box?.isConnected||!decisionLink||G.saving||!sameGrowthUser(G.user,decisionLink.epoch)||!G.ok||
        minutes!==0&&!decisionDurations.includes(minutes))return;
      decisionLink.pickerOpen=!!document.querySelector('.decision-date')?.open;
      decisionLink.separate=!!box.closest('.decision-separate')?.open;
      decisionLink.minutes=minutes;
      if(UI.tab==='checkin')refreshCheckinActions();else X.render();
      document.getElementById('gr-decision-minutes')?.focus({preventScroll:true});
      return;
    }
    if(e.target.id==='gr-decision-date'){
      var choice=document.getElementById('gr-decision-choice');
      if(!choice||!e.target.isConnected||decisionLink?.epoch!==G.epoch||G.user!==X.ME)return;
      decisionLink.date=e.target.value;decisionLink.pickerOpen=true;
      choice.innerHTML=decisionDateChoice(decisionLink.day);
      return;
    }
    if(e.target.id==='gr-day-obstacles'){daysObstacles=e.target.checked;daysWithoutStep=false;effectFilter='';patternExtra=0;daysLimit=6;updateDays(true);return;}
    if(e.target.hasAttribute?.('data-goal-choice')){chooseAction(e.target.dataset.goalChoice,e.target.value);return;}
    if(e.target.id==='gr-compare-practice'){
      habitReview.detail=null;comparePractice=e.target.value;X.render();document.getElementById('gr-compare-practice')?.focus({preventScroll:true});return;
    }
    if(e.target.id==='gr-compare-habit'){
      habitReview.detail=null;compareHabit=e.target.value;X.render();document.getElementById('gr-compare-habit')?.focus({preventScroll:true});return;
    }
    if(e.target.id==='gr-project'){attachProject(e.target.value);return;}
    if(e.target.id==='gr-goal-area'&&UI.goal&&!G.saving){
      changeArea(UI.goal,e.target.value);UI.goal.areaEdited=true;X.render();
      document.getElementById(UI.goal.customArea?'gr-goal-life_area':'gr-goal-area')?.focus({preventScroll:true});return;
    }
    if(e.target.hasAttribute?.('data-pin-area')&&sameGrowthUser(X.ME)){
      var name=e.target.getAttribute('data-pin-area'),next=readPins().filter(function(k){return k!==name;});
      if(e.target.checked)next.push(name);
      if(next.length>24){e.target.checked=false;X.toast('Можно закрепить до 24 направлений.');return;}
      try{localStorage.setItem(pinKey(),JSON.stringify(next));pins=next;}
      catch(err){e.target.checked=!e.target.checked;X.toast('Не удалось сохранить выбор на устройстве.');return;}
      areasOpen=true;X.render();
      Array.from(document.querySelectorAll('[data-pin-area]')).find(function(el){return el.dataset.pinArea===name;})?.focus({preventScroll:true});
      return;
    }
    var key=e.target.getAttribute&&e.target.getAttribute('data-gr-field');if(key){
    var p=key.split(':');if(key==='checkin:day'){if(!G.saving&&realDay(e.target.value)){checkinFor(e.target.value);X.render();}}
    else if(p[0]==='checkin')setCheckinField(p[1],e.target.value);
    else {var d=UI[p[0]];if(d&&d[p[1]]!==e.target.value){d[p[1]]=e.target.value;if(key==='practice:minutes'||key==='practice:day')refreshWatches();}if(key==='goal:metric')X.render();}}
    var link=e.target.getAttribute?.('data-gr-link');
    if(link&&UI.goal){
      var ids=UI.goal[link]||[],id=e.target.value;
      if(e.target.checked&&ids.length>=20&&!ids.includes(id)){
        e.target.checked=false;X.toast('Уже выбрано 20. Сними одну отметку, чтобы заменить связь.');return;
      }
      UI.goal[link]=e.target.checked?Array.from(new Set(ids.concat(id))):ids.filter(function(k){return k!==id;});
      var count=document.getElementById('gr-selected-'+link);
      if(count)count.textContent='Выбрано: '+UI.goal[link].length;
    }
  });
  document.addEventListener('submit',function(e){
    var form=e.target,id=form.dataset?.entryGoal;if(!id)return;
    e.preventDefault();
    var d=entries.get(id);
    if(!form.isConnected||UI.tab!=='goals'||G.saving||!d||d.closed||!entryGoal(id)||UI.goal?.id===id)return;
    savePractice(null,d);
  });
  document.addEventListener('submit',function(e){var kind=e.target.getAttribute&&e.target.getAttribute('data-gr-form');if(!kind)return;e.preventDefault();save(kind,e.target.getAttribute('data-practice-pending')||e.target.getAttribute('data-goal-pending'));});
  window.addEventListener('storage',function(e){if(X.ME&&X.UI.view==='growth'&&UI.tab==='skills'&&e.key===practiceKey(X.ME))X.render();});
  window.addEventListener('focus',function(){
    if(!X.ME||X.UI.view!=='growth'||G.saving)return;
    var user=X.ME,epoch=G.epoch;
    if(UI.tab==='skills')readPracticePending(user,epoch).then(X.render).catch(function(){});
    if(UI.tab==='goals'){
      var previous=G.practicePending?.id;
      readPracticePending(user,epoch).then(function(p){if(sameGrowthUser(user,epoch)&&previous!==p?.id)X.render();}).catch(function(){});
      var old=G.goalPending?.id;
      readGoalPending(user,epoch).then(function(p){if(sameGrowthUser(user,epoch)&&old!==p?.id)X.render();}).catch(function(){});
    }
  });
  window.GROWTH={targetOrigin:targetOrigin,focusReviewTask:focusReviewTask,weekCompanions:weekCompanions,weekBudgetIds:weekBudgetIds,focusCounterPace:focusCounterPace,hasCheckinDrafts:hasCheckinDrafts,decisionPlanCheck:decisionPlanCheck,decisionPlanCurrent:decisionPlanCurrent,habitReviewContext:habitReviewContext,captureComparison:captureComparison,refreshActionWindow:refreshActionWindow,yesterdayPrompt:yesterdayPrompt,weekPlanCurrent:weekPlanCurrent,linkInbox:linkInbox,journalLinkCheck:journalLinkCheck,journalLinkCurrent:journalLinkCurrent,todayPractice:todayPractice,refreshCheckinActions:refreshCheckinActions,leaveSource:function(){if(journalStep?.restore)leaveJournalStep();if(periodGoal?.source)periodGoal=null;},openSourceGoal:openSourceGoal,intention:intention,reuseWhy:reuseWhy,taskIds:taskIds,projectStages:projectStages,pinnedAreas:function(){return G.user===X.ME?pins.slice():[];},load:load,view:view,refresh:refreshAfterWrite,clearSession:function(){resetUser(null);},tab:function(){return UI.tab;},navState:growthNavState,restoreNav:restoreGrowthNav,summaryText:summaryText,homeCard:homeCard,exportData:exportData,addGoalProposal:addGoalProposal,
    data:function(){return G.user===X.ME?{goals:G.goals.slice(),sessions:G.sessions.slice(),checkins:G.checkins.slice(),ok:G.ok,error:G.error}:{goals:[],sessions:[],checkins:[],ok:false,error:''};},
    helpers:{realDay:realDay,validateGoal:validateGoal,reviewData:reviewData,nextStep:nextStep}};
  if(X.ME&&X.D.profiles.length)load().then(X.render);
})();
