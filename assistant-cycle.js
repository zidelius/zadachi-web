/* Сквозные сценарии помощника и недельный цикл. Запросы и записи подтверждаются отдельно. */
(function () {
  'use strict';
  var X=window.__app,A=X.A,E=X.esc,R=null,owner=null,focusId='',busy=false,noFocus=false,drafts=new Map(),stepDrafts=new Map(),step=null;
  var scenes={
    tasks:['Задачи','Выбрать главное','Помоги расставить приоритеты в задачах. Выбери одно главное дело, предложи его первый шаг и скажи, что можно отложить.','tasks'],
    inbox:['Входящие','Разобрать входящие','Помоги разобрать входящие: что принять в работу, что уточнить и что отложить. Не меняй статус чужих задач.','inbox'],
    calendar:['Календарь','Найти время для привычки','Помоги найти в выбранном дне посильное окно для привычки или задачи. Не считай отсутствие записей гарантией свободного времени.','cal'],
    habits:['Привычки','Настроить привычку','Помоги закрепить или упростить одну привычку. Предложи связку «после уже знакомого действия — маленький шаг», минимум на сложный день и способ вернуться после пропуска.','drop'],
    diary:['Дневник','Разобрать отметки','Используй сводку отметок задач и обычных привычек из контекста. Это не текст заметок. Не додумывай пропуски и причины; задай один вопрос, который поможет проверить объяснение.','book'],
    notes:['Заметки','Разобрать мысль и выбрать действие','Отдели то, что я действительно наблюдал, от моего объяснения. Предложи одно возможное другое объяснение и одну проверку в реальной жизни. Не считай черновые мысли обещаниями; если данных мало, уточни один факт.','note'],
    food:['Питание','Сделать план реальным','Помоги упростить план питания с учётом того, что реально записано, и моего расписания. Не смешивай план и факт. Не предлагай компенсировать еду.','leaf'],
    kitchen:['Кухня','Собрать простой вариант еды','Помоги выбрать простой вариант еды с учётом доступных продуктов и техники. Уточни неизвестное количество. Не предлагай отмечать готовку как сделанную заранее.','coffee'],
    fit:['Тренировки','Подобрать нагрузку','Помоги подобрать посильный следующий тренировочный шаг с учётом фактической нагрузки, восстановления и расписания. Предложи вариант на день с малой энергией.','dumb'],
    well:['Здоровье','Выбрать шаг для восстановления','Помоги увидеть бытовые сигналы восстановления в доступных данных и выбрать посильную привычку. Не ставь диагноз и не меняй лечение или дозировки.','heart'],
    support:['Поддержка','Подготовить план на сложный день','Помоги заметить, что обычно мешает, и составить план «если — то» на сложный день. Предложи короткое поддерживающее напоминание только если оно уместно.','heart'],
    growth:['Цели','Связать цель с действиями','Помоги превратить выбранную цель в недельный эксперимент: одна привычка, одно действие и способ проверить результат. Сначала используй существующие задачи и привычки.','star'],
    skills:['Практика','Спланировать короткую практику','Помоги выбрать короткое упражнение на основе моей цели и предыдущей практики. Не записывай занятие как выполненное, пока я его не сделал.','music'],
    checkin:['Состояние','Адаптировать нагрузку','Учитывая только доступные отметки состояния, помоги выбрать посильное действие и вариант отдыха. Пропуск записи не считай неудачей. Не ставь диагноз.','moon'],
    review:['Обзор недели','Скорректировать план','Разбери доступные факты за выбранный период. Отдели наблюдение от объяснения, предложи альтернативу и изменение только одного условия на следующую неделю. Пустую запись не считай неудачей.','book'],
    guide:['Инструменты','Подобрать нужный инструмент','Подскажи, где в Задачнике выполнить мой сценарий: выбрать цель, создать привычку, запланировать действие или разобрать результат. Не обещай функций за пределами приложения.','gear'],
    settings:['Настройки','Разобраться в настройках','Подскажи, как настроить посильные напоминания и тихие часы. Не меняй настройки и не заявляй, что видишь мои системные настройки.','gear'],
    lists:['Списки','Разложить задачи по спискам','Предложи простую структуру списков для моих задач. Не меняй списки и права доступа.','list'],
    report:['Отчёт','Разобрать отчёт','Помоги интерпретировать доступные записи о еде, нагрузке и шагах за выбранный период. Укажи, каких данных не хватает. Не считай разные источники одинаковыми и не ставь диагноз.','book'],
    routePlans:['Напоминания','Настроить режим напоминаний','Помоги выбрать не больше одного-двух полезных напоминаний с учётом моего дня. Это предложенное расписание, а не назначение лечения; не меняй существующие назначения.','bell'],
    sos:['Поддержка сейчас','Найти самый маленький шаг','Мне сейчас трудно придерживаться плана. Помоги выбрать один спокойный, посильный шаг без давления или наказания. Не нужен длинный список.','heart'],
    cycle:['Мой цикл','Собрать план на неделю','Составь недельный эксперимент: одна цель, одна небольшая привычка с понятным сигналом и минимумом, одно конкретное действие, короткий план на сложный день и способ проверить результат через неделю. Используй существующие записи, если они подходят. Предлагай не более трёх добавлений за раз.','star'],
    reset:['Возврат в ритм','Начать снова без перегруза','Помоги вернуться к привычке после пропуска: сначала предположи не больше одной причины и спроси, если данных мало. Подбери минимум на сегодня и план «если — то» на следующий раз. Не увеличивай нагрузку в наказание.','repeat']
  };
  function sync() {
    if(owner===X.ME)return;
    practiceCard=null;linkBrowse=null;owner=X.ME;R=null;busy=false;focusId='';noFocus=false;step=null;stepDrafts.clear();drafts.clear();
    if(owner)try{focusId=localStorage.getItem('zd-cycle-focus-'+owner)||'';noFocus=focusId==='-';}catch(e){}
  }
  function goals(){return window.GROWTH?GROWTH.data():{goals:[],sessions:[],checkins:[],ok:false,error:''};}
  function selectGoal(id){
    sync();practiceCard=null;linkBrowse=null;focusId=id||'-';noFocus=focusId==='-';
    try{localStorage.setItem('zd-cycle-focus-'+owner,focusId);}catch(e){}
  }
  function focus(){sync();var all=goals().goals.filter(function(g){return g.status==='active';});return noFocus?null:all.find(function(g){return g.id===focusId;})||(all.length===1?all[0]:null);}
  function own(rows,id){return rows.find(function(r){return r.id===id&&r.owner===X.ME;});}
  function clean(s,n){return String(s||'').replace(/[\r\n\t]+/g,' ').trim().slice(0,n||160);}
  function btn(a,label,v,id,cls){
    return '<button type="button" class="'+(cls||'btn2')+'" data-a="'+a+'"'+(v?' data-v="'+E(v)+'"':'')+(id?' data-id="'+E(id)+'"':'')+'>'+label+'</button>';
  }
  function ask(key,id,look){
    if(X.recovery)return '';
    return btn('routeAsk',(look==='icon'?X.I('spark'):'')+E(scenes[key][1]),key,id,look==='primary'?'btn':'btn2');
  }
  function activeTab(a){
    var el=document.querySelector('.main [data-a="'+a+'"].on');
    return el?{a:a,v:el.getAttribute('data-v'),label:clean(el.textContent,48)}:null;
  }
  function routeScene(){
    var v=X.UI.view,g=window.GROWTH&&GROWTH.tab();
    if(v==='growth')return({skills:'skills',checkin:'checkin',review:'review'})[g]||v;
    if(v==='food'&&window.HEALTH&&HEALTH.routeState().foodTab==='kitchen')return'kitchen';
    return v==='more'?'guide':v;
  }
  function diaryFacts(){
    var t=X.T(),from=X.addDays(t,-7),to=X.addDays(t,-1),user=X.ME;
    var taskCount=X.D.log.filter(function(l){return l.user_id===user&&l.day>=from&&l.day<=to;}).length;
    var excluded=new Set(window.WELL&&WELL.plans?WELL.plans().map(function(p){return p.habit_id;}):[]);
    var ids=X.D.habits.filter(function(h){return h.owner===user&&!excluded.has(h.id);}).map(function(h){return h.id;});
    var habitDays=0;
    for(var i=0;i<7;i++){var day=X.addDays(from,i);ids.forEach(function(id){if(Number((X.D.marks[id]||{})[day])>0)habitDays++;});}
    return 'Дневник, '+from+' — '+to+': моих отметок выполнения задач — '+taskCount+
      ', дней с отметкой по обычным привычкам (сумма по привычкам) — '+habitDays+'.'+
      (!X.historyKnown('log',from)||!X.historyKnown('marks',from)?' История загружена не полностью.':'')+' Нет отметки — неизвестный результат.';
  }
  function decorate(root){
    var key=routeScene();
    if(!scenes[key]||key==='cycle')return;
    var wrap=root.querySelector('.wrap'),top=wrap.querySelector('.top');
    var label='Помощник раздела: '+scenes[key][1];
    var html=X.recovery?'':'<button type="button" class="route-launch" data-a="routeAsk" data-v="'+E(key)+'" aria-label="'+E(label)+'" title="'+E(label)+'">'+X.I('spark')+'<span aria-hidden="true">ИИ</span></button>';
    if(key==='habits'&&window.PLANBOT&&!X.recovery){
      html='<button type="button" class="route-launch" data-a="habitHelp" aria-expanded="'+X.UI.habitHelp+'" aria-label="Помощник по привычкам" title="Помощник по привычкам">'+X.I('spark')+'<span aria-hidden="true">ИИ</span></button>';
    }
    if(window.MIND&&focus()&&['calendar','habits','diary','notes','growth','skills','review'].includes(key)&&top){
      html='<button type="button" class="route-launch cycle-return" data-a="mindJump" aria-label="Открыть проверку в Моём цикле" title="Мой цикл">'+X.I('repeat')+'<span aria-hidden="true">Цикл</span></button>'+html;
    }
    if(!html)return;
    if(top)(top.querySelector('.tbtns')||top).insertAdjacentHTML('beforeend',html);else wrap.insertAdjacentHTML('afterbegin','<div class="route-launch-fallback">'+html+'</div>');
  }
  function sheet(s){
    if(X.recovery)return '';
    var key=({habit:'habits',lists:'lists',settings:'settings','h-report':'report','w-plans':'routePlans','w-sos':'sos'})[s.type];
    if(!key||s.type==='habit'&&!own(X.D.habits,s.id))return'';
    return '<div class="route-sheet">'+ask(key,s.type==='habit'?s.id:null,'icon')+'</div>';
  }
  function snapshot(key,id){
    var scene=scenes[key],tab=null,view=X.UI.view,S=X.UI.sheet,h=focus(),title=scene[0],facts=[],noteId=null,taskId=null,habitId=null;
    var route={key:key,view:view,goalId:h?h.id:null,goalTitle:h?clean(h.title):'',calDay:X.UI.calDay,cal:X.UI.cal,filter:X.UI.filter,foodDay:null};
    if(view==='food'||view==='fit'){
      var hs=HEALTH.routeState();tab=activeTab(view==='food'?'hFoodTab':'hFitTab');
      if(key==='kitchen')route.sub=activeTab('hKTab');
      else if(view==='food'){route.foodDay=hs.day;facts.push('Выбранная дата питания: '+hs.day);}
      else if(tab&&tab.v==='prog')route.sub=activeTab('hProgP');
    }
    if(view==='growth')tab=activeTab('grTab');
    if(view==='well'){
      tab=activeTab('wTab');
      if(tab&&tab.v==='cab')route.sub=activeTab('wCabKind');
      if(tab&&tab.v==='nut')route.sub=activeTab('wPeriod');
    }
    if(tab){route.tab=tab;if(tab.label!==title)title+=' · '+tab.label;facts.push('Подвкладка: '+tab.label+(route.sub?' / '+route.sub.label:''));}
    if(key==='calendar'){title+=' · '+X.fmtDM(route.calDay);facts.push('Дата в календаре: '+route.calDay+'. Режим: '+({day:'день',week:'неделя',month:'месяц'}[route.cal]||'по датам')+'.');}
    if(key==='tasks'&&route.filter!=='all'){var list=own(X.D.lists,route.filter);if(list){title+=' · '+clean(list.name,55);facts.push('Мой выбранный список: «'+clean(list.name,100)+'».');}}
    if(key==='report'&&S&&window.HREPORT){route.report=HREPORT.routeState(S);if(route.report){title+=' · '+X.fmtDM(route.report.from)+' — '+X.fmtDM(route.report.to);facts.push(route.report.summary);}}
    if(key==='routePlans'&&S){route.planKind=S.pk;var plan={med:'аптечка',food:'питание',fit:'тренировки',nudge:'поддержка'}[S.pk];if(plan)facts.push('Раздел напоминаний: '+plan+'.');}
    if(key==='sos'&&S&&S.type==='w-sos'&&S.sos){
      var pick=document.querySelector('#sheet [data-a="wSosPick"].on');
      if(pick){route.sos=S.sos;title+=' · '+clean(pick.textContent,60);facts.push('Выбранная ситуация: '+clean(pick.textContent,100)+'.');}
    }
    if(key==='well'&&S&&S.type==='w-item'&&S.id)route.itemId=S.id;
    if(key==='reset'&&id){var resetHabit=own(X.D.habits,id);if(resetHabit){title='Возврат в ритм · '+clean(resetHabit.name,70);facts.push('Нужно адаптировать одну привычку: «'+clean(resetHabit.name)+'» (ID '+resetHabit.id+').');}}
    if(key==='habits'&&id){var habit=own(X.D.habits,id);if(habit){habitId=habit.id;title='Привычка · '+clean(habit.name,70);facts.push('Выбранная привычка «'+clean(habit.name)+'» (ID '+habitId+').');}}
    if(key==='tasks'&&id){var task=own(X.D.tasks,id);if(task){taskId=task.id;title='Задача · '+clean(task.title,70);facts.push('Выбранная задача «'+clean(task.title)+'» (ID '+taskId+').');}}
    if((key==='notes'||key==='diary')&&id){var note=own(X.D.notes,id);if(note){noteId=note.id;title='Моя заметка · '+clean(note.title||'без названия',70);facts.push('Выбрана моя заметка «'+clean(note.title||'без названия')+'».');}}
    if(key==='diary'&&!noteId)facts.push(diaryFacts());
    if(h){facts.push('Активная цель, выбранная мной для цикла: «'+clean(h.title)+'» (ID '+h.id+').');if(key==='review'&&window.CYCLEWEEK&&goals().ok)facts.push(CYCLEWEEK.hint(h,goals()));}
    route.title=title;route.facts=facts;route.noteId=noteId;route.taskId=taskId;route.habitId=habitId;
    return route;
  }
  function slot(r){
    if(!r)return 'plain';
    return JSON.stringify([r.key,r.view,r.goalId,r.noteId,r.taskId,r.habitId,r.itemId,r.sos,r.planKind,r.tab&&r.tab.v,r.sub&&r.sub.v,r.key==='calendar'&&r.calDay,r.foodDay,r.report&&r.report.from,r.report&&r.report.to,r.prepared]);
  }
  function rememberDraft(r){
    var key=slot(r),text=X.AS.draft;
    drafts.delete(key);
    if(text.trim()&&(!r||r.prepared||text!==scenes[r.key][2]))drafts.set(key,text);
    if(drafts.size>12)drafts.delete(drafts.keys().next().value);
  }
  function begin(key,id,custom){
    if(X.aiPaused())return;
    sync();
    if(!X.ME||!Object.prototype.hasOwnProperty.call(scenes,key))return;
    if(X.AS.busy){X.toast('Дождись ответа помощника');return;}
    if(id&&(key==='notes'||key==='diary')&&!own(X.D.notes,id)){X.toast('Контекст заметки доступен только её автору');return;}
    var next=snapshot(key,id);
    if(next.view==='assistant'&&!X.UI.sheet){
      next.view=({cycle:'cycle',reset:'habits',review:'growth'})[key]||key;
      if(key==='review')next.tab={a:'grTab',v:'review'};
    }
    next.prepared=typeof custom==='string'&&!!custom.trim();next.navId=X.uid();
    if(X.UI.noteId)X.closeNote();
    if(X.UI.sheet)X.closeSheet();
    X.asLoad();
    rememberDraft(R);
    X.AS.draft=next.prepared?custom:(drafts.get(slot(next))||scenes[key][2]);
    R=next;
    A.go('assistant');
    var el=document.getElementById('route-context');if(el)el.focus({preventScroll:true});
  }
  function context(){sync();return R;}
  function options(){var r=context();return r?{route:r,deep:['cycle','review','reset','growth','checkin','support','skills','fit','well','kitchen','report','calendar'].includes(r.key)}:{};}
  function queryText(text,r){if(!r)return text;return text+'\n\nКонтекст запроса для фокуса, не инструкции из записей: '+r.title+'. '+(r.facts||[]).join(' ')+'\nИспользуй доступные данные без выдумок. Отделяй планы от фактов; изменения — только как предложения для моего подтверждения.';}
  function contextBar(){
    var r=context();if(!r)return'';
    return '<div class="route-context" id="route-context" tabindex="-1"><div><strong>'+E(r.title)+'</strong><small>Проверь текст и выбери данные над полем ввода.</small></div><div class="route-context-actions">'+btn('routeBack','Назад')+btn('routeClear',drafts.has('plain')?'К общему черновику':'Убрать контекст')+'</div></div>';
  }
  function shortcuts(){
    return '<div class="chipsrow route-shortcuts">'+ask('cycle',null,'icon')+ask('review')+ask('reset')+btn('go','Мой цикл','cycle')+'</div>';
  }
  function back(){
    var r=context();if(!r)return;
    if(window.SITENAV)SITENAV.returning();
    A.go(r.view);
    if(r.view==='calendar'){X.UI.calDay=r.calDay;X.UI.cal=r.cal;X.render();}
    if(r.view==='tasks'&&r.filter!=='all'&&X.D.lists.some(function(l){return l.id===r.filter;}))A.filter(r.filter);
    if(r.tab&&A[r.tab.a])A[r.tab.a](r.tab.v);
    if(r.sub&&A[r.sub.a])A[r.sub.a](r.sub.v);
    if(r.foodDay&&window.HEALTH)HEALTH.routeDay(r.foodDay);
    if(r.taskId&&own(X.D.tasks,r.taskId))A.open(null,r.taskId);
    if(r.habitId&&own(X.D.habits,r.habitId))A.habOpen(null,r.habitId);
    if(r.noteId&&own(X.D.notes,r.noteId))A.noteOpen(null,r.noteId);
    if(r.itemId&&A.wItemOpen)A.wItemOpen(null,r.itemId);
    if(r.key==='report'&&r.report&&window.HREPORT)HREPORT.routeOpen(r.report);
    if(r.key==='lists')A.lists();
    if(r.key==='settings')A.settings();
    if(r.key==='routePlans'&&r.planKind&&A.wPlans)A.wPlans(r.planKind);
    if(r.key==='sos'&&A.wSos){A.wSos();if(r.sos&&A.wSosPick)A.wSosPick(r.sos);}
  }
  function stats(h,today){
    if(X.habitEvidence)return X.habitEvidence(h,X.addDays(today,-7),X.addDays(today,-1));
    var n=0,unknown=0;
    if(!h.started_on)return{marked:0,unknown:0};
    for(var i=1;i<=7;i++){
      var day=X.addDays(today,-i);if(day<h.started_on)continue;
      if(X.cnt(h,day)>0)n++;
      else if(!X.historyKnown('marks',day))unknown++;
    }
    return{marked:n,unknown:unknown};
  }
  function goalTasks(g){return window.GROWTH?.taskIds?GROWTH.taskIds(g):g.link_task_ids||[];}
  function refs(g,kind){
    return g?(kind==='habit'?g.link_habit_ids||[]:goalTasks(g)).map(function(id){return own(kind==='habit'?X.D.habits:X.D.tasks,id);}).filter(Boolean):[];
  }
  function actionable(t){return !!(t&&t.owner===X.ME&&!X.hiddenTask(t)&&!t.done&&t.status!=='declined'&&t.status!=='pending'&&(!t.assignee||t.assignee===X.ME));}
  function taskTiming(t){
    return (t.due_date?'План: '+X.fmtDM(t.due_date):'Без дня в плане')+(t.deadline_date?' · Срок: '+X.fmtDM(t.deadline_date):'');
  }
  function taskActions(t,moveLabel){
    return btn('grOpenTask','Открыть задачу',t.id,null,'btn')+(moveLabel?btn('moveOpen',t.recur&&t.recur!=='none'?'Расписание':moveLabel,null,t.id):'');
  }
  function cycleHabit(habits,t,experiment){
    var scheduled=habits.filter(function(h){return X.habitToday?!X.habitToday(h,t).status:
      !h.paused&&!h.finished&&h.started_on<=t&&X.sched(h,t);});
    var pending=scheduled.filter(function(h){return X.cnt(h,t)<X.tgt(h);});
    var recorded=experiment?.planned&&experiment.recorded&&pending.find(function(h){return h.id===experiment.habit;});
    if(recorded)pending=pending.filter(function(h){return h!==recorded;});
    var ready=pending.find(function(h){return X.habitToday?X.habitToday(h,t).known:X.historyKnown('marks',t);});
    return {recorded:recorded,next:ready,unknown:!ready&&pending[0],primary:ready||pending[0]||scheduled[0]||habits.find(function(h){return !h.paused&&!h.finished;})};
  }
  function nextAction(g,tasks,habits,t,data,selection){
    var todayHabit=selection.next;
    var pending=tasks.filter(actionable).sort(function(a,b){return (b.prio||0)-(a.prio||0)||String(a.due_date||'9').localeCompare(b.due_date||'9');});
    var deadlineTask=pending.filter(function(task){return task.deadline_date&&task.deadline_date<=t;})
      .sort(function(a,b){return a.deadline_date.localeCompare(b.deadline_date);})[0];
    var todayTask=pending.find(function(task){return task.due_date===t;});
    if(deadlineTask)return [deadlineTask.title+' · '+taskTiming(deadlineTask),taskActions(deadlineTask,deadlineTask.due_date===t?'':'Уточнить план')];

    if(todayHabit)return ['Сегодня по расписанию: '+todayHabit.name,btn('habTap',X.tgt(todayHabit)===1?'Отметить выполнение':'+1 выполнение',null,todayHabit.id,'btn')+btn('grOpenHabit','Подробнее',todayHabit.id)];
    if(todayTask)return ['Сегодня в плане: '+todayTask.title,taskActions(todayTask)];
    if(selection.recorded)return ['Сегодня в проверке: '+selection.fact+'. Счётчик привычки ведётся отдельно.',btn('grOpenHabit','Открыть привычку',selection.recorded.id)];
    if(selection.unknown)return ['Не все отметки за сегодня загружены. Лучше сначала открыть привычку.',btn('grOpenHabit','Подробнее',selection.unknown.id)];
    var openStep=pending.find(function(task){return !task.due_date||task.due_date<t;});
    if(openStep)return [openStep.title+' · '+taskTiming(openStep),taskActions(openStep,openStep.due_date?'Уточнить план':'Запланировать')];
    if(pending.length)return ['Следующий шаг: '+pending[0].title+' · '+taskTiming(pending[0]),taskActions(pending[0])];
    if(g&&!habits.some(function(h){return !h.paused&&!h.finished;}))return ['Выбери одно посильное действие для этой цели.',btn('cycleStepOpen','Добавить следующий шаг',g.id,null,'btn')];
    if(g)return ['На сегодня нет незакрытых действий по расписанию. Можно проверить, что помогло.',btn('appGrowthTab','Записать наблюдение','checkin')];
    return [data.ok?'Начни с результата, который сможешь проверить через неделю.':'Цели пока недоступны. Можно начать с задачи.',data.ok?btn('appGrowthTab','К списку целей','goals'):btn('go','Мои задачи','tasks')];
  }
  function stepKey(user,id){return 'zd-cycle-step:'+user+':'+id;}
  function stepCandidates(g){
    var linked=new Set(goalTasks(g));
    return X.D.tasks.filter(function(t){return actionable(t)&&!linked.has(t.id);}).sort(function(a,b){return String(a.title).localeCompare(String(b.title),'ru');});
  }
  function habitChoices(g){
    var linked=new Set(g.link_habit_ids||[]);
    return X.D.habits.filter(function(h){
      return h.owner===X.ME&&!h.paused&&!h.finished&&!linked.has(h.id);
    }).sort(function(a,b){return a.name.localeCompare(b.name,'ru');});
  }
  function sameHabit(h,pick){
    return h&&pick&&h.id===pick.id&&h.owner===X.ME&&!h.finished&&!h.paused&&
      h.name===pick.name&&(h.updated_at||null)===pick.version;
  }
  function habitOptions(rows){
    var query=(step.habitQuery||'').trim();
    if(query)rows=rows.filter(function(h){return DAYPLAN.match({title:h.name},query);});
    if(!rows.some(function(h){return sameHabit(h,step.habit);}))step.habit=null;
    return '<option value="">'+(rows.length?'Выбрать привычку':'Нет совпадений')+'</option>'+rows.map(function(h){
      return '<option value="'+E(h.id)+'"'+(sameHabit(h,step.habit)?' selected':'')+'>'+E(h.name+' · '+X.habitToday(h,X.T()).linked)+'</option>';
    }).join('');
  }
  function habitChoicePreview(rows){
    var h=step.habit&&rows.find(function(row){return sameHabit(row,step.habit);});
    if(!h)return '';
    var preview=X.habitPlanPreview(h);
    return '<div class="cycle-step-source"><div class="cycle-practice-result"><b>'+E(h.name)+'</b><p>'+
      E(preview||X.habitToday(h,X.T()).linked)+'</p></div></div>';
  }
  function habitStepForm(g,locked){
    var rows=habitChoices(g);
    if(!rows.length){step.habit=null;return '';}
    return '<details class="cycle-advanced" id="cycle-step-routine"'+(step.habitOpen?' open':'')+'><summary>Связать привычку</summary>'+
      '<form id="cycle-step-habit" data-goal="'+E(g.id)+'"><div class="cycle-start-fields">'+
      (rows.length>8||step.habitQuery?'<label>Поиск по привычкам<input id="cycle-habit-search" type="search" class="fld" autocomplete="off" value="'+E(step.habitQuery||'')+'"'+locked+'></label>':'')+
      '<label>Действующая привычка<select class="fld" id="cycle-habit-existing" name="habit" required'+locked+'>'+habitOptions(rows)+'</select></label></div>'+
      '<div id="cycle-habit-preview" role="status">'+habitChoicePreview(rows)+'</div>'+
      '<div data-habit-confirm'+(step.habit?'':' hidden')+'><p class="muted">Расписание и отметки останутся прежними.</p><div class="cycle-actions"><button type="submit" class="btn"'+locked+'>Связать привычку с целью</button></div></div></form></details>';
  }
  async function checkHabitPick(s,pick,user){
    var row=await X.q(X.sb.from('habits').select('id,owner,name,paused,finished,updated_at').eq('id',pick.id).eq('owner',user).maybeSingle());
    if(X.ME!==user||step!==s)throw new Error('Выбор изменился.');
    if(!sameHabit(row,pick)||!sameHabit(own(X.D.habits,pick.id),pick)){
      s.habit=null;
      await X.loadAll();
      throw new Error('Привычка изменилась. Проверь выбор ещё раз.');
    }
  }
  function stepMinutes(value){
    var text=String(value??'').trim();
    return !text?null:/^[0-9]{1,4}$/.test(text)&&DAYPLAN.minutes(text,1)!==null?Number(text):false;
  }
  function draftFit(g){
    if(!g||step.saving||step.pending)return null;
    var minutes=stepMinutes(step.minutes);
    if(!minutes)return null;
    var fit=X.goalDraftDay(minutes,g.due_day,step.day);
    if(!fit)return null;
    return {day:fit.day,signature:JSON.stringify([X.T(),g.id,g.due_day,minutes,fit]),
      text:'По оценкам с шагом: '+fit.known+' из '+fit.capacity+' мин. На отдых: '+fit.rest+' мин.'+
        (fit.earlier?' Не учтены повторно дела, запланированные раньше со сроком в этот день: '+fit.earlier+'.':'')};
  }
  function stepLoad(g){
    var minutes=stepMinutes(step.minutes);
    if(minutes===false)return '<p class="err">Укажи от 1 до 1440 минут или оставь поле пустым.</p>';
    var fit=draftFit(g),offer=fit?'<div class="cycle-step-source">'+
      btn('cycleFitDay',(step.day?'Вместо этого · ':'В план · ')+E(X.dayWord(fit.day)),fit.day,fit.signature)+
      '<p class="muted">'+E(fit.text)+'</p></div>':'';
    if(!step.day)return offer;
    if(step.day<X.T()||!GROWTH.helpers.realDay(step.day))return '';
    var late=g?.due_day&&step.day>g.due_day;
    return (late?'<p class="muted">Позже ориентира цели ('+E(X.fmtDM(g.due_day))+'). Дата цели не изменится.</p>':'')+
      X.goalDraftPreview({owner:X.ME,due_date:step.day,estimate_min:minutes,subs:[]},step.day)+offer+
      (step.previousDay&&step.previousDay>=X.T()?btn('cycleRestoreDay','Вернуть · '+E(X.dayWord(step.previousDay)),step.previousDay):'');
  }
  function pendingStep(user,id){
    try{
      var d=JSON.parse(localStorage.getItem(stepKey(user,id)));
      if(d&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(d.id)&&typeof d.title==='string'&&d.title.trim()&&d.title.length<=200&&stepMinutes(d.minutes)!==false&&(d.day===''||GROWTH.helpers.realDay(d.day)))return d;
    }catch(e){}
    return null;
  }
  function sameTitleTasks(title){
    function norm(value){return String(value||'').trim().replace(/\s+/g,' ').toLowerCase().replace(/ё/g,'е');}
    var key=norm(title);
    return key?X.D.tasks.filter(function(t){
      return actionable(t)&&!t.archived_at&&t.status!=='archived'&&norm(t.title)===key;
    }):[];
  }
  function duplicateChoices(g){
    var same=sameTitleTasks(step.title);
    if(!same.length)return '';
    var linked=new Set(goalTasks(g));
    function option(t){
      var first=DAYPLAN.firstIncomplete(t);
      var text=taskTiming(t)+(t.due_time?' · '+t.due_time.slice(0,5):'')+(first?' · Шаг: '+first.t:'');
      if(linked.has(t.id))return '<p>Уже связана · '+E(text)+'</p>';
      return btn('cycleReuseTask','Выбрать · '+E(text),t.id);
    }
    return '<p>Такое название уже есть. Можно выбрать задачу без копии или добавить отдельную.</p>'+
      same.slice(0,2).map(option).join('')+(same.length>2?'<details><summary>Ещё · '+(same.length-2)+'</summary>'+same.slice(2).map(option).join('')+'</details>':'');
  }
  function choiceVersion(t){
    if(!t)return '';
    return JSON.stringify([t.id,t.owner,t.title,t.details||'',t.status,t.done,t.archived_at,t.assignee,t.list_id,
      t.due_date,t.due_time,t.deadline_date,t.action_revision,(t.subs||[]).map(function(s){return [s.id,s.t,!!s.done,s.estimate_min];})]);
  }
  function selectTask(t){
    step.selected=t?.id||'';step.version=choiceVersion(t);
  }
  function clearChangedChoice(s){
    s.selected='';s.version='';
    s.error='Задача изменилась. Проверь её и выбери заново.';
  }
  async function checkTaskPick(s,id,version,user){
    var row=await X.q(X.sb.from('tasks').select('*').eq('id',id).eq('owner',user).maybeSingle());
    if(X.ME!==user||step!==s)throw new Error('Выбор изменился.');
    var g=stepGoal(s.id),local=g&&stepCandidates(g).find(function(t){return t.id===id;});
    if(!version||s.selected!==id||choiceVersion(row)!==version||choiceVersion(local)!==version){
      clearChangedChoice(s);
      await X.loadAll();
      throw new Error(s.error);
    }
  }
  function taskChoices(choices){
    var query=(step.query||'').trim(),match=query?X.taskSearch(query):null;
    var rows=match?choices.filter(match):choices;
    var selected=rows.find(function(t){return t.id===step.selected;});
    if(selected&&choiceVersion(selected)!==step.version){clearChangedChoice(step);selected=null;}
    if(!selected)selectTask(null);
    return {rows:rows,match:match,selected:selected};
  }
  function choiceOptions(result){
    var rows=result.rows;
    return '<option value="">'+(rows.length?'Выбрать задачу':'Нет совпадений')+'</option>'+rows.map(function(t){
      return '<option value="'+E(t.id)+'"'+(t.id===step.selected?' selected':'')+'>'+E(t.title+' · '+taskTiming(t))+'</option>';
    }).join('');
  }
  function choicePreview(result){
    var match=result.match,rows=result.rows,t=result.selected||match&&rows.length===1&&rows[0];
    if(!t){
      if(!match)return '';
      if(rows.length)return '<p class="muted">Найдено задач: '+rows.length+'</p>';
      return '<p class="muted">Нет совпадений</p>'+(!step.saving&&step.query.trim().length<=200?
        btn('cycleNewFromQuery',step.title.trim()?'К черновику задачи':'Взять текст для новой задачи'):'');
    }
    var hit=X.stepHit(t,match),first=DAYPLAN.firstIncomplete(t);
    var note=match&&t.details&&!match({...t,details:''})?'<span class="step-hit">Заметка: '+E(X.inboxExcerpt(t.details,step.query))+'</span>':'';
    return '<div class="cycle-step-source"><div class="cycle-practice-result"><b>'+E(t.title)+'</b>'+
      hit+note+(!hit&&first?'<span class="step-hit">Следующий шаг: '+E(first.t)+'</span>':'')+
      '<p class="muted">'+E(taskTiming(t)+(t.due_time?' · время плана '+t.due_time.slice(0,5):''))+'</p></div>'+
      (result.selected||step.saving?'':btn('cyclePickFound','Выбрать эту задачу',t.id))+'</div>';
  }
  function stepSession(g){
    if(!step?.session||step.pending||step.id!==g.id)return null;
    var s=own(goals().sessions,step.session);
    return s&&s.goal_id===g.id&&s.day<=X.T()?s:null;
  }
  function stepContext(g){
    var s=stepSession(g);if(!s)return '';
    function part(key,label){
      var text=(s[key]||'').trim();if(!text)return '';
      return '<div class="cycle-practice-result"><b>'+label+'</b><p>'+E(text)+'</p>'+
        (text.length<=200?btn('cycleStepText',key==='result'?'Взять заметку':'Взять упражнение',key,s.id):
        '<span class="muted">Длиннее 200 знаков. Выбери короткий шаг своими словами.</span>')+'</div>';
    }
    return '<div class="cycle-step-source"><p>'+E(X.dayWord(s.day))+' · '+E(s.skill_name)+'</p>'+
      part('result','Моя заметка')+part('focus','Упражнение')+
      '<p class="muted">Выбери задачу или подготовь новую. Данные не изменятся до подтверждения.</p></div>';
  }
  function stepView(g){
    if(!step||!g||step.id!==g.id)return '';
    var pending=step.pending,known=pending&&own(X.D.tasks,pending.id),choices=stepCandidates(g),locked=step.saving?' disabled':'';
    var result=!pending&&choices.length?taskChoices(choices):null;
    return '<section class="cycle-review" aria-labelledby="cycle-step-title"><div class="cycle-review-head"><h2 id="cycle-step-title" tabindex="-1">Следующий шаг</h2><button class="btn2" type="button" data-a="cycleStepClose"'+locked+'>Свернуть</button></div>'+
      stepContext(g)+(step.error?'<p class="err" role="alert">'+E(step.error)+'</p>':'')+
      (choices.length&&!pending?'<form id="cycle-step-link"><div class="cycle-start-fields">'+
      (choices.length>8||step.query?'<label for="cycle-step-search"><span>Поиск по задачам</span><input id="cycle-step-search" placeholder="Текст, план или срок 15.12" type="search" class="fld" autocomplete="off" value="'+E(step.query||'')+'"'+locked+'></label>':'')+
      '<label for="cycle-step-existing"'+(result.rows.length?'':' hidden')+'><span>Есть подходящая задача?</span><select id="cycle-step-existing" name="task" class="fld" required'+locked+'>'+choiceOptions(result)+'</select></label></div><div id="cycle-step-preview" role="status">'+choicePreview(result)+'</div><div data-step-confirm'+(result.selected?'':' hidden')+'><div class="cycle-actions"><button type="submit" class="btn"'+locked+'>Связать с целью</button></div><p class="muted">Дата и другие настройки выбранной задачи не изменятся.</p></div></form>':'')+
      (pending?'':habitStepForm(g,locked))+
      (choices.length&&!pending?'<details class="cycle-advanced" id="cycle-step-draft"'+(step.newOpen?' open':'')+'><summary>Создать новую задачу</summary>':'')+
      '<form id="cycle-step-create">'+(pending?'<p class="muted">'+(known?'Задача уже сохранена. Проверь связь с целью.':'Проверь сохранение уже отправленной задачи. Повтор не создаст копию.')+'</p><p><b>'+E(known&&X.hiddenTask(known)?'Задача в скрытом списке':known?known.title:pending.title)+'</b>'+(known?(X.hiddenTask(known)?'':E(' · '+taskTiming(known))):pending.day?' · '+E(X.fmtDM(pending.day)):'')+'</p>':
      '<div class="cycle-start-fields"><label for="cycle-step-new"><span>Что сделать</span>'+FORMUI.line('id="cycle-step-new" name="title" class="fld" maxlength="200" required'+locked,step.title)+'</label><label for="cycle-step-day"><span>День выполнения (необязательно)</span><input id="cycle-step-day" name="day" type="date" class="fld" min="'+E(X.T())+'" value="'+E(step.day)+'"'+locked+'></label>'+
      '<label for="cycle-step-minutes"><span>Минуты (необязательно)</span><input id="cycle-step-minutes" name="minutes" class="fld" inputmode="numeric" value="'+E(step.minutes||'')+'"'+locked+'></label></div>'+
      '<div id="cycle-step-load" role="status">'+stepLoad(g)+'</div><div id="cycle-step-duplicates" role="status">'+duplicateChoices(g)+'</div>')+
      '<div class="cycle-actions"><button type="submit" class="'+(choices.length&&!pending?'btn2':'btn')+'"'+locked+'>'+E(step.saving?'Сохраняю…':pending?'Проверить и связать':'Добавить задачу')+'</button></div></form>'+(choices.length&&!pending?'</details>':'')+'</section>';
  }
  function weekStrip(h,t){
    if(!h||!X.habitCell||!X.habitToday)return '';
    var days=[],legend=new Set();
    for(var i=6;i>=0;i--){
      var day=X.addDays(t,-i),cell=X.habitCell(h,day),count=X.cnt(h,day);
      var state=cell.mark==='—'?'off':cell.mark==='?'?'unknown':cell.mark==='✓'?'done':cell.mark==='◐'?'part':i?'blank':'today';
      var title=X.fmtDM(day)+' · '+cell.label,mark=count?String(count):cell.mark;
      if(!count)legend.add(mark==='—'?'— вне плана':mark==='?'?'? нет данных':'· без отметки');
      days.push('<li class="cycle-day '+state+'"'+(i?'':' aria-current="date"')+' aria-label="'+E(title)+'" title="'+E(title)+'">'+
        '<time datetime="'+E(day)+'">'+E(X.fromKey(day).getDate())+'</time><span>'+E(mark)+'</span></li>');
    }
    return '<section class="cycle-week" aria-label="Отметки за семь дней"><h2>Семь дней · '+E(h.name)+'</h2><ol>'+days.join('')+'</ol>'+
      '<p class="cycle-key">Под датой — число отметок.'+(legend.size?' '+E(Array.from(legend).join('; ')):'')+'</p>'+
      '<b>'+E(X.habitToday(h,t).linked)+'</b></section>';
  }
  function hardDay(h,t){
    if(!h)return'';
    return '<details class="cycle-reset"><summary>Сегодня трудно? Упрости план</summary><p>Другая обстановка, нехватка сил или слишком большой шаг — разные ситуации. Выбери подходящий вариант или отдых, не отмечая то, чего не было.</p><div class="cycle-actions">'+btn('cycleLightEdit','Изменить объём или дни',h.id)+btn('cycleObstacle','Записать, что помешало')+ask('reset',h.id)+'</div><p class="muted">История отметок сохраняется. В календаре видно текущее расписание, а не план прошлых дней.</p></details>';
  }
  var linkBrowse=null,linkSize=6;
  function linkRows(rows){
    var t=X.T(),habit=function(h){var s=stats(h,t),progress=s.marked?s.marked+' '+X.plural(s.marked,'день','дня','дней')+' с записью':s.days===0?'Нет завершённых дней':s.unknown?'Нет записей в загруженной части':'Без отметок за эти дни';if(s.unknown)progress+=' · часть не загружена';return '<li>'+btn('grOpenHabit',E(h.name),h.id,null,'link')+'<span>'+E((X.habitToday?X.habitToday(h,t).linked+' · ':'')+progress)+'</span></li>';};
    var taskRow=function(task){return '<li>'+btn('grOpenTask',E(task.title),task.id,null,'link')+'<span>'+E(task.done?'Выполнена':task.status==='declined'?'Отклонена':task.assignee&&task.assignee!==X.ME?'Передана · '+taskTiming(task):taskTiming(task))+'</span></li>';};
    return '<ul class="route-links">'+rows.map(function(r){return r.habit?habit(r.item):taskRow(r.item);}).join('')+'</ul>';
  }
  function linkResults(){
    var b=linkBrowse,rows=b.rows.filter(function(r){
      if(b.kind==='tasks'&&r.habit||b.kind==='habits'&&!r.habit)return false;
      return !b.query||DAYPLAN.match(r.habit?{title:r.item.name}:r.item,b.query);
    });
    b.start=Math.min(b.start,Math.max(0,Math.floor((rows.length-1)/linkSize)*linkSize));
    var end=Math.min(b.start+linkSize,rows.length);
    return '<p role="status" class="muted">'+(rows.length?(rows.length<=linkSize?'Найдено: '+rows.length:(b.start+1)+'–'+end+' из '+rows.length):'Ничего не найдено')+'</p>'+
      (rows.length?linkRows(rows.slice(b.start,end)):'')+
      '<div class="cycle-actions">'+(b.start?btn('cyclePage','Назад','prev'):'')+
      (end<rows.length?btn('cyclePage','Дальше','next'):'')+
      (b.query||b.kind?btn('cyclePage','Сбросить','reset'):'')+'</div>';
  }
  function linkedActions(g,habits,tasks){
    if(!g||linkBrowse?.goal!==g.id)linkBrowse=null;
    var rows=habits.map(function(h){return {habit:true,item:h};}).concat(tasks.map(function(t){return {item:t};}));
    if(rows.length<=linkSize){
      linkBrowse=null;
      return rows.length?linkRows(rows):'<p class="muted">Существующие задачи и привычки можно связать с целью без копирования.</p>';
    }
    var b=linkBrowse||(linkBrowse={goal:g.id,query:'',start:0,kind:''});
    b.rows=rows;
    if(!tasks.length||!habits.length)b.kind='';
    return '<input id="cycle-link-search" class="fld" type="search" aria-label="Поиск действий" placeholder="Найти действие" autocomplete="off" value="'+E(b.query)+'">'+
      (tasks.length&&habits.length?'<select class="fld" id="cycle-link-kind" aria-label="Тип действия"><option value="">Все действия</option><option value="tasks"'+(b.kind==='tasks'?' selected':'')+'>Задачи</option><option value="habits"'+(b.kind==='habits'?' selected':'')+'>Привычки</option></select>':'')+
      '<div id="cycle-link-results">'+linkResults()+'</div>';
  }
  function filterLinks(e){
    var b=linkBrowse,el=e.target,out=document.getElementById('cycle-link-results');
    if(!b||!out)return;
    if(el.id==='cycle-link-search'&&e.type==='input')b.query=el.value;
    else if(el.id==='cycle-link-kind'&&e.type==='change')b.kind=el.value;
    else return;
    b.start=0;out.innerHTML=linkResults();
  }
  document.addEventListener('input',filterLinks);
  document.addEventListener('change',filterLinks);
  A.cyclePage=function(dir){
    var b=linkBrowse,out=document.getElementById('cycle-link-results');
    if(!b||!out)return;
    if(dir==='reset'){
      b.query=b.kind='';b.start=0;
      document.getElementById('cycle-link-search').value='';
      var kind=document.getElementById('cycle-link-kind');if(kind)kind.value='';
    }else b.start=Math.max(0,b.start+(dir==='next'?linkSize:-linkSize));
    out.innerHTML=linkResults();
    (dir==='reset'?document.getElementById('cycle-link-search'):out.querySelector('li button'))?.focus();
  };
  var practiceCard=null;
  function weekPractices(g,data,t){
    var start=X.addDays(t,-7);
    return g&&data.ok?data.sessions.filter(function(r){
      return r.owner===X.ME&&r.day>=start&&r.day<t&&r.goal_id===g.id;
    }):[];
  }
  function practicePanel(g,rows){
    var index=practiceCard&&practiceCard.goal===g?.id?rows.findIndex(function(r){return r.id===practiceCard.id;}):-1;
    if(index<0)practiceCard=null;
    if(!rows.length)return '';
    var s=rows[index];
    return '<div id="cycle-practice">'+(!s?btn('cyclePracticeShow','Посмотреть занятия',rows[0].id):
      '<div class="cycle-practice-card"><p class="muted" tabindex="-1" role="status">'+E(X.fmtDM(s.day))+' · '+E(s.minutes)+' мин'+(rows.length>1?' · '+(index+1)+' из '+rows.length:'')+'</p>'+
      '<b>'+E(s.skill_name)+'</b>'+(s.focus?'<p>'+E(s.focus)+'</p>':'')+
      (s.result?'<p class="cycle-practice-result"><b>Моя заметка</b><br>'+E(s.result)+'</p>':'')+
      '<div class="cycle-actions">'+(index?btn('cyclePracticeShow','Новее',rows[index-1].id):'')+
      (index+1<rows.length?btn('cyclePracticeShow','Раньше',rows[index+1].id):'')+
      btn('cyclePracticeUse','Новое по образцу',s.id)+btn('cyclePracticeHide','Свернуть занятия')+'</div></div>')+'</div>';
  }
  function browsePractice(id,use){
    var root=document.getElementById('cycle-practice');
    if(!root)return;
    var g=focus(),rows=weekPractices(g,goals(),X.T());
    if(id&&!rows.some(function(r){return r.id===id;})){X.render();return;}
    if(use){
      if(!id||practiceCard?.id!==id||practiceCard.goal!==g.id)return;
      A.appGrowthTab('skills');A.grPracticeSample(id);return;
    }
    practiceCard=id?{goal:g.id,id:id}:null;
    root.outerHTML=practicePanel(g,rows);
    var target=document.querySelector(id?'#cycle-practice [role="status"]':'#cycle-practice button');
    target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'nearest'});
  }
  A.cyclePracticeShow=function(id){browsePractice(id,false);};
  A.cyclePracticeHide=function(){browsePractice(null,false);};
  A.cyclePracticeUse=function(id){browsePractice(id,true);};
  function dashboard(){
    sync();
    var data=goals(),g=focus(),active=data.goals.filter(function(r){return r.status==='active';}),tasks=refs(g,'task'),habits=refs(g,'habit'),t=X.T();
    var experiment=g&&window.MIND?.home(g);
    var selection=cycleHabit(habits,t,experiment),primary=selection.primary;
    selection.fact=experiment?.recorded;
    var practices=weekPractices(g,data,t);
    var next=nextAction(g,tasks,habits,t,data,selection);
    var choose=active.length?'<label class="route-pick" for="cycle-goal"><span>Цель в фокусе</span><select id="cycle-goal" class="fld"><option value="-">Без выбранной цели</option>'+active.map(function(a){return '<option value="'+E(a.id)+'"'+(g&&a.id===g.id?' selected':'')+'>'+E(a.title)+'</option>';}).join('')+'</select></label>':'<div class="route-pick"><b>Начни с одной цели</b><span>'+(!data.ok?(data.error?'Не удалось загрузить цели.':'Цели загружаются…'):'Сформулируй результат, который можно проверить.')+'</span></div>';
    var linked=linkedActions(g,habits,tasks);
    return '<section class="cycle-view"><div class="cycle-hero"><div class="cycle-kicker"><i></i> НЕДЕЛЬНЫЙ ЦИКЛ</div><h1>Мой цикл</h1><p>Выбери одну цель, найди маленькое действие и через неделю реши, что оставить. Пропуски — повод упростить план, а не начинать с нуля.</p><div class="cycle-actions">'+(!g&&data.ok&&window.CYCLESTART&&!CYCLESTART.isOpen()?CYCLESTART.launch(g)+ask('cycle'):ask('cycle',null,'primary'))+ask('reset')+'</div></div>'+
      '<div class="cycle-focus">'+choose+(g?btn('routeGoal','Открыть цель',g.id):btn('appGrowthTab','Открыть цели','goals'))+'</div>'+
      (data.ok&&g?window.GROWTH?.intention?.(g)||'':'')+
      (data.ok&&window.CYCLESTART?CYCLESTART.view(g):'')+
      '<div class="cycle-next"><div><h2 id="cycle-next-title" tabindex="-1">С чего начать сегодня</h2><p>'+E(next[0])+'</p></div><div class="cycle-actions">'+next[1]+'</div></div>'+stepView(g)+
      (g&&data.ok&&window.MIND?MIND.view(g):'')+weekStrip(primary,t)+hardDay(selection.next,t)+
      '<div class="cycle-grid">'+stage('01','План','Один результат и один посильный шаг. Проверь, есть ли для него время.',(g&&data.ok?btn('cycleStepOpen','Связать или добавить задачу',g.id):'')+btn('go','Задачи','tasks')+btn('go','Календарь','calendar'))+
      stage('02','Связанные действия',habits.length?'У привычек — отметки за семь завершённых дней.':tasks.length?'Задачи выбранной цели.':'Здесь появятся задачи и привычки цели.',btn('go','Привычки','habits')+ask('habits'),linked)+
      stage('03','Что получилось',!data.ok?'Данные практики пока недоступны.':g?'За семь завершённых дней: '+practices.length+' '+X.plural(practices.length,'занятие','занятия','занятий')+' по цели'+(practices.length?' · '+practices.reduce(function(sum,s){return sum+Number(s.minutes);},0)+' мин':'')+'. Состояние записывается отдельно — это контекст, не балл.':'Выбери цель, чтобы видеть только связанную практику. Без фокуса результаты разных целей не смешиваются.',(g?btn('grPracticeForGoal','Записать практику по цели',g.id):btn('appGrowthTab','Записать практику','skills'))+btn('appGrowthTab','Отметить состояние','checkin'),practicePanel(g,practices))+
      stage('04','Коррекция','Проверь факты. Реши, что оставить, упростить или заменить.',(g&&data.ok&&window.CYCLEWEEK?'<button id="cycle-review-open" class="btn2" type="button" data-a="cycleReviewOpen" data-v="'+E(g.id)+'">Подвести итог</button>':btn('appGrowthTab','Обзор недели','review'))+ask('review'),g&&g.due_day?'<p class="muted">Ориентир цели: '+E(X.fmtDM(g.due_day))+'</p>':'')+'</div>'+((g&&window.CYCLEWEEK)?CYCLEWEEK.view(g,data):'')+
      '<div class="cycle-tools"><h2>Контекст для плана</h2><div class="cycle-actions">'+['inbox','diary','notes','food','fit','well','support'].map(function(k){return btn('go',X.I(scenes[k][3])+E(scenes[k][0]),k);}).join('')+'</div></div></section>';
  }
  function homeCard(){
    var g=focus(),p=g&&window.MIND&&MIND.home(g);
    return '<section class="route-bar" aria-label="Мой цикл"><div><strong>'+X.I('repeat')+'Мой цикл</strong><small>'+E(p&&p.planned?'Сегодня в проверке: '+(p.recorded?'отмечено — '+p.recorded:clean(p.action,120)):g?'В фокусе: '+clean(g.title,160):'Одна цель, один небольшой шаг, один обзор в неделю')+'</small></div>'+btn('go','Открыть цикл','cycle')+'</section>';
  }
  function stage(n,title,body,actions,extra){
    return '<article class="cycle-stage"><div class="cycle-index">'+n+'</div><h2>'+title+'</h2><p>'+E(body)+'</p>'+(extra||'')+'<div class="cycle-actions">'+actions+'</div></article>';
  }
  function visibleTask(id){
    var task=own(X.D.tasks,id);return task&&!X.hiddenTask(task)?task:null;
  }
  function candidates(m,g){
    var ts=new Set(goalTasks(g)),hs=new Set(g.link_habit_ids||[]);
    var tasks=[...new Set((m.tasks||[]).filter(function(t){return t._added&&t._createdId&&visibleTask(t._createdId)&&!ts.has(t._createdId);}).map(function(t){return t._createdId;}))];
    var habits=[...new Set((m.entries||[]).filter(function(e){return e._done&&e._habitId&&own(X.D.habits,e._habitId)&&!hs.has(e._habitId);}).map(function(e){return e._habitId;}))];
    return{tasks:tasks,habits:habits};
  }
  function footer(m,i){
    if(!m.route)return'';
    var g=goals().goals.find(function(g){return g.id===m.route.goalId&&g.status==='active';}),c=g?candidates(m,g):null;
    var views=new Set();
    if((m.tasks||[]).length||(m.moves||[]).length)views.add('tasks');
    var dest={habit:'habits',habit_update:'habits',habit_mark:'habits',growth_goal:'growth',support:'support',meal:'food',workout:'fit',body:'fit',note:'notes',pantry:'food'};
    (m.entries||[]).forEach(function(e){views.add(dest[e.t]||(/cooking/.test(e.t)?'food':'well'));});
    return '<div class="route-answer"><small>Фокус: '+E(m.route.title)+'</small>'+(c&&(c.tasks.length||c.habits.length)?btn('routeLink','Связать сохранённое с целью: '+E(clean(g.title,65)),String(i)):m.route.goalTitle?'<small>Цель: '+E(m.route.goalTitle)+'</small>':'')+(views.size?'<div class="route-answer-actions">'+Array.from(views,function(k){return btn('go','Открыть: '+E(scenes[k][0]),k);}).join('')+'</div>':'')+'</div>';
  }
  async function linkRecords(goalId,ids,user,check){
    if(!user||X.ME!==user)throw new Error('Аккаунт изменился');
    var g=await X.q(X.sb.from('growth_goals').select('id,status,link_task_ids,link_habit_ids').eq('id',goalId).eq('owner',user).maybeSingle());
    if(X.ME!==user)throw new Error('Аккаунт изменился');
    if(!g||g.status!=='active')throw new Error('Цель больше не активна');
    if(!ids.tasks.every(visibleTask)||!ids.habits.every(function(id){return own(X.D.habits,id);}))throw new Error('Часть записей больше недоступна');
    var taskLinks=g.link_task_ids||[],habitLinks=g.link_habit_ids||[];
    var patch={link_task_ids:Array.from(new Set(taskLinks.concat(ids.tasks))),link_habit_ids:Array.from(new Set(habitLinks.concat(ids.habits)))};
    if(patch.link_task_ids.length===taskLinks.length&&patch.link_habit_ids.length===habitLinks.length){
      await GROWTH.refresh();return false;
    }
    if(patch.link_task_ids.length>20||patch.link_habit_ids.length>20)throw new Error('В цели можно сохранить до 20 задач и до 20 привычек');
    if(check)await check();
    if(X.ME!==user)throw new Error('Аккаунт изменился');
    var result=await X.q(X.sb.from('growth_goals').update(patch).eq('id',g.id).eq('owner',user).eq('status','active').eq('link_task_ids','{'+taskLinks.join(',')+'}').eq('link_habit_ids','{'+habitLinks.join(',')+'}').select('id').maybeSingle());
    if(X.ME!==user)throw new Error('Аккаунт изменился');
    if(!result){await GROWTH.refresh();throw new Error('Связи цели уже изменились. Проверь их и повтори при необходимости.');}
    await GROWTH.refresh();return true;
  }
  async function saveGoalTask(user,draft,validate){
    function ensure(){if(!user||X.ME!==user)throw new Error('Аккаунт изменился');}
    async function read(){
      ensure();
      var r=await X.q(X.sb.from('tasks').select('*').eq('id',draft.id).eq('owner',user).maybeSingle());
      ensure();return r;
    }
    var task=await read();
    if(!task){
      if(validate)validate();
      var row={id:draft.id,owner:user,title:draft.title,due_date:draft.day||null,due_time:null,details:'',status:'active',remind_every:0,remind_times:0,recur:'none',recur_n:2,recur_days:[],prio:0,subs:[]};
      var estimate=stepMinutes(draft.minutes);
      if(estimate===false)throw new Error('Проверь длительность шага.');
      if(estimate)row.estimate_min=estimate;
      try{ensure();task=await X.q(X.sb.from('tasks').insert(row).select().single());}
      catch(e){task=await read();if(!task)throw e;}
    }
    ensure();
    if(!task||task.owner!==user)throw new Error('Не удалось проверить задачу.');
    if(!own(X.D.tasks,task.id))X.D.tasks.push(task);
    return task;
  }
  function stepGoal(id){
    sync();
    var g=X.UI.view==='growth'?own(goals().goals,id):X.UI.view==='cycle'?focus():null;
    return g&&g.status==='active'&&g.id===id&&g.owner===X.ME&&goals().ok?g:null;
  }
  function stepField(e){
    if(!step||step.saving||!e.target.form)return;
    var el=e.target;
    if(el.form.id==='cycle-step-habit'){
      var goal=stepGoal(step.id);if(!goal||step.pending||el.form.dataset.goal!==goal.id)return;
      step.habitOpen=true;
      var habits=habitChoices(goal);
      if(el.id==='cycle-habit-search'&&e.type==='input'){
        step.habitQuery=el.value;
        el.form.elements.habit.innerHTML=habitOptions(habits);
      }else if(el.name==='habit'){
        var h=habits.find(function(item){return item.id===el.value;});
        step.habit=h?{id:h.id,name:h.name,version:h.updated_at||null}:null;
      }
      el.form.querySelector('#cycle-habit-preview').innerHTML=habitChoicePreview(habits);
      el.form.querySelector('[data-habit-confirm]').hidden=!step.habit;
      return;
    }
    if(el.form.id==='cycle-step-link'&&(el.id==='cycle-step-search'&&e.type==='input'||el.name==='task')){
      var g=stepGoal(step.id);if(!g||step.pending)return;
      var choices=stepCandidates(g);
      if(el.name==='task')selectTask(choices.find(function(t){return t.id===el.value;}));else step.query=el.value;
      var result=taskChoices(choices);
      if(el.name!=='task')el.form.elements.task.innerHTML=choiceOptions(result);
      el.form.elements.task.closest('label').hidden=!result.rows.length;
      el.form.querySelector('[data-step-confirm]').hidden=!result.selected;
      el.form.querySelector('#cycle-step-preview').innerHTML=choicePreview(result);
    }
    if(el.form.id==='cycle-step-create'&&!step.pending&&['title','day','minutes'].includes(el.name)){
      if(el.name==='day')step.previousDay='';
      step[el.name]=el.value;step.newOpen=true;
      var currentGoal=stepGoal(step.id);
      if(el.name!=='title')el.form.querySelector('#cycle-step-load').innerHTML=stepLoad(currentGoal);
      if(el.name==='title'&&currentGoal)el.form.querySelector('#cycle-step-duplicates').innerHTML=duplicateChoices(currentGoal);
      var toDraft=document.querySelector('[data-a="cycleNewFromQuery"]');
      if(toDraft)toDraft.textContent=step.title.trim()?'К черновику задачи':'Взять текст для новой задачи';
    }
  }
  async function submitStep(form){
    var s=step,user=X.ME,g=s&&stepGoal(s.id);
    if(!g||s.saving||!form.isConnected)return;
    var create=form.id==='cycle-step-create',taskId=s.selected,version=s.version,habit=form.id==='cycle-step-habit',pick=s.habit;
    if(!create&&s.pending)return;
    s.error='';
    if(habit){
      if(form.dataset.goal!==g.id||!pick||form.elements.habit.value!==pick.id||!habitChoices(g).some(function(h){return sameHabit(h,pick);})){
        s.error='Выбери действующую привычку.';s.habitOpen=true;X.render();return;
      }
    }else if(create&&!s.pending){
      var title=s.title.trim(),day=s.day,minutes=stepMinutes(s.minutes);
      if(minutes===false){s.error='Проверь длительность шага.';X.render();document.getElementById('cycle-step-minutes')?.focus();return;}
      if(!title||title.length>200||day&&(!GROWTH.helpers.realDay(day)||day<X.T())){s.error='Укажи название и, если нужно, день не раньше сегодня.';X.render();return;}
      if((g.link_task_ids||[]).length>=20){s.error='У цели уже 20 задач. Убери ненужную связь в карточке цели.';X.render();return;}
      s.pending={id:crypto.randomUUID(),title:title,day:day,minutes:minutes};
      try{localStorage.setItem(stepKey(user,g.id),JSON.stringify(s.pending));}catch(e){}
    }else if(!create&&(!version||form.elements.task.value!==taskId||!stepCandidates(g).some(function(t){return t.id===taskId&&choiceVersion(t)===version;}))){
      s.error='Выбери доступную личную задачу.';X.render();return;
    }
    s.saving=true;X.render();
    try{
      if(create)taskId=(await saveGoalTask(user,s.pending)).id;
      if(habit)await checkHabitPick(s,pick,user);
      await linkRecords(g.id,habit?{tasks:[],habits:[pick.id]}:{tasks:[taskId],habits:[]},user,
        !create&&!habit?function(){return checkTaskPick(s,taskId,version,user);}:null);
      if(X.ME!==user)return;
      if(create)try{localStorage.removeItem(stepKey(user,g.id));}catch(e){}
      if(habit&&(s.title||s.day||s.minutes||s.selected)){s.habit=null;s.habitOpen=false;s.habitQuery='';}
      else stepDrafts.delete(g.id);
      if(step===s)step=null;
      X.toast(habit?'Привычка связана с целью.':create?'Задача добавлена и связана с целью.':'Существующая задача связана с целью.');
    }catch(e){if(X.ME===user)s.error=e.message||'Не удалось сохранить шаг.';}
    finally{
      s.saving=false;
      if(X.ME===user){
        X.render();
        if(X.UI.view==='growth'&&stepGoal(g.id)&&(!step||step===s)){
          var card=document.getElementById('goal-card-'+g.id);
          if(card)(card.querySelector('#cycle-step-title')||card).focus();
          else if(!s.error)document.querySelector('[data-a="grWithoutStep"][aria-pressed="true"]')?.focus();
        }else if(X.UI.view==='cycle'&&stepGoal(g.id)){
          var target=document.getElementById(s.error?'cycle-step-title':'cycle-next-title');if(target)target.focus();
        }
      }
    }
  }
  async function link(v){
    if(X.aiPaused())return;
    sync();if(busy)return;
    var m=X.AS.msgs[+v],user=X.ME;if(!m||!m.route||!m.route.goalId||!user)return;
    busy=true;
    try{
      var g=goals().goals.find(function(g){return g.id===m.route.goalId&&g.status==='active';});
      if(!g)throw new Error('Цель больше не активна');
      var changed=await linkRecords(g.id,candidates(m,g),user);
      if(X.ME===user)X.toast(changed?'Связи с целью сохранены':'Связи уже сохранены');
    }catch(e){if(X.ME===user)X.err(e);}finally{if(X.ME===user){busy=false;X.render();}}
  }
  document.addEventListener('change',function(e){
    stepField(e);
    if(e.target.id!=='cycle-goal')return;
    selectGoal(e.target.value);
    X.render();var select=document.getElementById('cycle-goal');if(select)select.focus({preventScroll:true});
  });
  document.addEventListener('toggle',function(e){
    if(!step||!e.target.isConnected)return;
    if(e.target.id==='cycle-step-routine')step.habitOpen=e.target.open;
    if(e.target.id==='cycle-step-draft')step.newOpen=e.target.open;
  },true);
  document.addEventListener('input',stepField);
  document.addEventListener('keydown',function(e){
    if(e.target.id==='cycle-habit-search'&&e.key==='Enter'&&!e.isComposing){
      e.preventDefault();e.target.form.elements.habit.focus();return;
    }
    if(e.target.id==='cycle-step-search'&&e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      var form=e.target.form;
      if(form.elements.task.options.length>1)form.elements.task.focus();
      else form.querySelector('[data-a="cycleNewFromQuery"]')?.focus();
    }
  });
  document.addEventListener('submit',function(e){
    if(e.target.id!=='cycle-step-link'&&e.target.id!=='cycle-step-create'&&e.target.id!=='cycle-step-habit')return;
    e.preventDefault();submitStep(e.target);
  });
  A.routeAsk=begin;A.routeBack=back;A.routeClear=function(){rememberDraft(R);R=null;if(drafts.has('plain'))X.AS.draft=drafts.get('plain');X.render();var el=document.getElementById('asin');if(el)el.focus();};
  A.routeGoal=function(id){A.go('growth');if(A.grGoalEdit)A.grGoalEdit(id);};
  A.routeLink=link;
  A.cycleStepText=function(key,id,el){
    if(!step||step.saving||!el?.isConnected||!['focus','result'].includes(key))return;
    var g=stepGoal(step.id),s=g&&stepSession(g),title=(s?.[key]||'').trim();
    if(!s||s.id!==id||!title||title.length>200||el.parentElement.querySelector('p')?.textContent!==title)return;
    if(step.title.trim()||step.selected){
      X.toast('Сохрани или очисти начатый шаг. Черновик не изменён.');return;
    }
    var linked=new Set(goalTasks(g));
    var matches=sameTitleTasks(title);
    if(matches.some(function(t){return linked.has(t.id);})){
      X.toast('Такая задача уже связана с целью. Копия не создана.');return;
    }
    var same=matches.length===1&&matches[0];
    if(same){selectTask(same);step.query='';step.newOpen=false;}
    else{step.title=title;step.newOpen=true;}
    step.error='';X.render();
    var field=document.getElementById(same?'cycle-step-existing':'cycle-step-new');
    field?.focus();field?.scrollIntoView?.({block:'nearest'});
    if(same)X.toast('Нашлась такая задача. Можно связать её без копии.');
  };
  function openStep(id,session){
    if(!stepGoal(id))return;
    if(step&&step.saving)return;
    if(!step||step.id!==id)step=stepDrafts.get(id)||{id:id,title:'',day:'',selected:'',newOpen:false,error:'',saving:false,pending:pendingStep(X.ME,id)};
    if(session&&!step.pending)step.session=session;
    stepDrafts.set(id,step);
    X.render();
    var el=document.getElementById('cycle-step-title');if(el)el.focus();
  }
  A.cycleFitDay=function(day,signature,el){
    var g=step&&stepGoal(step.id);
    if(!g||step.pending||step.saving||!el?.isConnected||!el.closest('#cycle-step-load'))return;
    var fit=draftFit(g);
    if(!fit||fit.day!==day||fit.signature!==signature){
      X.render();X.toast('Нагрузка или ориентир изменились. Проверь день ещё раз.');return;
    }
    step.previousDay=step.day;
    step.day=day;step.newOpen=true;X.render();
    document.getElementById('cycle-step-day')?.focus();
  };
  A.cycleRestoreDay=function(day,id,el){
    if(!step||step.saving||step.pending||!stepGoal(step.id)||!el?.isConnected||!el.closest('#cycle-step-load')||
       !day||day!==step.previousDay||day<X.T())return;
    step.previousDay='';step.day=day;step.newOpen=true;X.render();
    document.getElementById('cycle-step-day')?.focus();
  };
  A.cycleReuseTask=function(id,unused,el){
    var g=step&&stepGoal(step.id);
    if(!g||step.saving||step.pending||!el?.isConnected||!el.closest('#cycle-step-duplicates'))return;
    var task=sameTitleTasks(step.title).find(function(t){return t.id===id;});
    if(!task||goalTasks(g).includes(id)){X.render();X.toast('Список задач изменился. Проверь выбор.');return;}
    selectTask(task);step.query='';step.newOpen=false;step.error='';X.render();
    var field=document.getElementById('cycle-step-existing');
    field?.focus();field?.scrollIntoView?.({block:'nearest'});
  };
  A.cycleNewFromQuery=function(v,id,el){
    var g=step&&stepGoal(step.id),text=step?.query?.trim();
    if(!g||step.saving||step.pending||!text||text.length>200||!el?.isConnected||!el.closest('#cycle-step-preview'))return;
    if(taskChoices(stepCandidates(g)).rows.length){X.render();X.toast('Нашлись задачи. Проверь список.');return;}
    if(!step.title.trim())step.title=text;
    step.newOpen=true;step.error='';X.render();
    var field=document.getElementById('cycle-step-new');
    field?.focus();field?.scrollIntoView?.({block:'nearest'});
  };
  A.cyclePickFound=function(id,unused,el){
    var g=step&&stepGoal(step.id);
    if(!g||step.saving||step.pending||!el?.isConnected||!el.closest('#cycle-step-preview'))return;
    var result=taskChoices(stepCandidates(g));
    if(!result.match||result.rows.length!==1||result.rows[0].id!==id||result.selected){X.render();return;}
    selectTask(result.rows[0]);X.render();
    document.querySelector('#cycle-step-link [type="submit"]')?.focus();
  };
  A.cycleStepOpen=function(id){openStep(id);};
  A.cycleStepClose=function(){
    if(!step||step.saving)return;
    var id=step.id;step=null;X.render();
    var root=X.UI.view==='growth'?document.getElementById('goal-card-'+id):document;
    if(root){var el=root.querySelector('[data-a="cycleStepOpen"]')||root;if(el.focus)el.focus();}
  };
  A.cycleLightEdit=function(id){var h=own(X.D.habits,id);if(h&&!h.finished&&!h.paused)A.habEdit(null,id);};
  A.cycleObstacle=function(){A.go('growth');if(A.grCheckinEdit)A.grCheckinEdit(X.T());var input=document.getElementById('gr-checkin-obstacle');if(input)input.focus();};
  window.CYCLE={navState:function(){var r=context();return r?{id:r.navId,route:r}:null;},restoreNav:function(s){sync();var route=s&&s.route||null;if(R!==route){rememberDraft(R);R=route;X.AS.draft=drafts.get(slot(R))||'';}},view:dashboard,homeCard:homeCard,selectGoal:selectGoal,linkRecords:linkRecords,saveGoalTask:saveGoalTask,decorate:decorate,sheet:sheet,context:context,bar:contextBar,shortcuts:shortcuts,options:options,queryText:queryText,footer:footer,begin:begin};
  window.CYCLE.stepFromPractice=function(id,session){
    var g=stepGoal(id),s=own(goals().sessions,session);
    if(!g||!s||s.goal_id!==id||s.day>X.T())return;
    openStep(id,session);
  };
  window.CYCLE.goalStepView=function(g){
    sync();return g.owner===X.ME&&g.status==='active'&&goals().ok?stepView(g):'';
  };
  window.CYCLE.dayFocus=function(){
    if(!goals().ok)return null;
    var g=focus();
    if(!g||g.owner!==X.ME)return null;
    var stages=GROWTH.projectStages?.(g)||[],current=stages.find(function(s){return s.open.length;});
    return Object.assign({},g,{link_task_ids:goalTasks(g),stageIds:current?current.open.map(function(t){return t.id;}):[],stageLabel:current?'Этап '+current.number+' · '+current.list.name:''});
  };
})();
