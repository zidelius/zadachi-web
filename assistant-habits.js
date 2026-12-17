/* Сквозные предложения помощника: обычные привычки, отметки и поддержка.
   Ничего не записывается до явного нажатия пользователя. */
(function () {
  'use strict';
  var X=window.__app;if(!X||!window.HEALTH||!window.WELL)return;
  var q=X.q,sb=X.sb,esc=X.esc,A=X.A,types={habit:1,habit_update:1,habit_mark:1,support:1,growth_goal:1};
  var adding=new WeakSet(),applying=new WeakSet(),drafts={support:'',habits:''};
  function norm(s){return String(s||'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');}
  function days(ds){return !ds||!ds.length?'каждый день':ds.map(function(d){return X.WD[d];}).join(', ');}
  function validDays(ds){return Array.isArray(ds)&&ds.every(function(d){return Number.isInteger(d)&&d>=0&&d<=6;});}
  function validTimes(ts){return Array.isArray(ts)&&ts.length<=4&&ts.every(function(t){return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);});}
  function title(e){return e.d.title||e.d.name||e.d.habit_name||e.d.title||'Привычка';}
  function asEntries(a,versions){var out=[];[['new_goals','growth_goal'],['new_habits','habit'],['habit_updates','habit_update'],['habit_marks','habit_mark'],['support_plans','support']].forEach(function(p){(a[p[0]]||[]).forEach(function(d){var entry={t:p[1],d:d};
      if(entry.t==='habit_update')entry._habitRevision=(versions?versions.get(d.habit_id)?.revision:currentHabit(d.habit_id)?.updated_at)||null;
      if(entry.t==='habit_mark'){
        var h=X.D.habits.find(function(item){return item.id===d.habit_id&&item.owner===X.ME;});
        var base=versions?.get(d.habit_id);
        entry._markBefore=versions?(base&&d.day<=base.today&&d.day>=base.start&&
          (Object.hasOwn(base.marks,d.day)||!base.cutoff||d.day>base.cutoff)?base.marks[d.day]||0:null):
          h&&X.habitMarkKnown(h,d.day)?X.cnt(h,d.day):null;
      }
      out.push(entry);});});return out;}
  function currentHabit(id){
    return X.D.habits.find(function(h){return h.id===id&&h.owner===X.ME;});
  }
  function sameHabit(e,h){
    return !!(!e._habitStale&&h&&!h.finished&&e._habitRevision&&e._habitRevision===h.updated_at);
  }
  function updatePreview(e){
    var d=e.d,h=currentHabit(d.habit_id),meta=[];
    if(!sameHabit(e,h))return {title:d.habit_name||'Привычка',meta:['Данные изменились или устарели. Запроси новый вариант.'],note:''};
    var prev=X.reminderTimes([h.remind].concat(h.remind_at||[]));
    var times=validTimes(d.times)?X.reminderTimes(d.times):prev;
    var after=Object.assign({},h);
    function diff(label,a,b){if(a!==b)meta.push(label+': '+a+' → '+b);}
    if(d.name!==undefined)diff('Название',h.name,String(d.name).trim().slice(0,120));
    if(d.target!==undefined){after.target=d.target;diff('В день',X.tgt(h),d.target);}
    if(validDays(d.days)){after.days=Array.from(new Set(d.days)).sort();diff('Дни',days(h.days),days(after.days));}
    if(d.times!==undefined){
      diff('Сигналы',prev.join(', ')||'нет',times.join(', ')||'нет');
      if(h.remind_every)meta.push(times.length?'Повтор от '+times[0]+' каждые '+h.remind_every+' мин':'Повторы отключатся');
    }
    if(typeof d.paused==='boolean'){
      after.paused=d.paused;
      if(!!h.paused!==d.paused)meta.push(d.paused?'Приостановить привычку':'Возобновить привычку');
    }
    if(!meta.length)meta.push('Настройки уже совпадают');
    if(times.length&&!after.paused){
      var quiet=times.filter(X.quietMinute);
      if(quiet.length)meta.push('Тихие часы: '+quiet.join(', '));
      var forecast=X.habitForecast(after,times);
      if(forecast)meta.push(forecast);
    }else if(after.paused)meta.push('На паузе напоминаний нет');
    return {title:h.name,meta:meta,note:d.reason||''};
  }
  function entryInfo(e,history){
    var d=e.d,meta=[];if(e.t==='growth_goal')return{title:d.title,meta:[d.domain==='skills'?'Навык':'Цель',d.target_value+' '+d.unit,d.target_date?'до '+X.fmtDM(d.target_date):'без срока'],note:d.outcome||''};
    if(!history&&e.t==='habit_update'&&!e._done)return updatePreview(e);
    if(history&&e.t==='habit_mark')return {title:title(e),meta:[d.day,'итог за день: '+d.count]};
    if(e.t==='habit_mark'){
      var h=X.D.habits.find(function(item){return item.id===d.habit_id&&item.owner===X.ME;});
      var before=e._markBefore,known=Number.isInteger(before)&&h&&X.habitMarkKnown(h,d.day);
      meta=[X.dayWord(d.day).toLowerCase(),known?
        (before===d.count?'уже записано: '+before:(d.count?'итог за день: ':'снять отметку: ')+before+' → '+d.count):
        'предложено: '+d.count];
      if(!e._done&&(!known||X.cnt(h,d.day)!==before))meta.push('сначала проверь отметку в привычке');
      return {title:h?.name||title(e),meta:meta,note:d.reason||''};
    }
    else{
      if(d.target!=null)meta.push(d.target+' '+X.plural(d.target,'раз','раза','раз')+' в день');
      if(d.days)meta.push(days(d.days));
      if(d.times)meta.push(d.times.length?d.times.join(', '):'без напоминаний');
      if(d.paused!==undefined)meta.push(d.paused?'поставить на паузу':'возобновить');
      if(e.t==='support')meta.push((d.messages||[]).length+' фраз поддержки');
    }
    return {title:title(e),meta:meta,note:[d.reason,e.t==='support'?(d.messages||[]).map(function(s){return '«'+s+'»';}).join(' · '):''].filter(Boolean).join('\n')};
  }
  function entryText(e){var inf=entryInfo(e);return{title:inf.title,body:inf.meta.concat([inf.note]).filter(Boolean).join('\n')};}
  async function records(){
    var r=await Promise.all([q(sb.from('habits').select('*').eq('owner',X.ME).limit(500)),q(sb.from('h_plans').select('*').eq('owner',X.ME).limit(300))]);
    return{habits:r[0],plans:r[1]};
  }
  function ordinary(r,id){var h=r.habits.find(function(h){return h.id===id&&h.owner===X.ME&&!h.finished;});if(!h||r.plans.some(function(p){return p.habit_id===id;}))throw new Error('Привычка недоступна или относится к расписанию. Попроси новый вариант плана.');return h;}
  function cacheHabit(h){if(!h||h.owner!==X.ME||Date.parse(currentHabit(h.id)?.updated_at)>Date.parse(h.updated_at))return;X.rememberHabit(h);var i=X.D.habits.findIndex(function(x){return x.id===h.id;});if(i<0)X.D.habits.push(h);else X.D.habits[i]=h;}
  async function once(table,row,e,slot){
    var owner=X.ME;if(!owner||row.owner&&row.owner!==owner||e._idsOwner&&e._idsOwner!==owner)throw new Error('Аккаунт изменился. Повтори действие в исходном аккаунте.');
    function sameOwner(){if(X.ME!==owner)throw new Error('Аккаунт изменился. Повтори действие в исходном аккаунте.');}
    e._idsOwner=owner;e._ids=e._ids||{};if(!e._ids[slot]){e._ids[slot]=crypto.randomUUID();X.asSave();}
    var id=e._ids[slot],read=async function(){sameOwner();var found=await q(sb.from(table).select('*').eq('id',id).eq('owner',owner).maybeSingle());sameOwner();return found;};
    var existing=await read();if(existing)return existing;
    sameOwner();try{var saved=await q(sb.from(table).insert(Object.assign({},row,{id:id,owner:owner})).select().single());sameOwner();return saved;}
    catch(error){sameOwner();var saved=await read();if(saved)return saved;throw error;}
  }
  async function addFrom(e){
    if(X.aiPaused())return false;
    if(adding.has(e))throw new Error('Эта запись уже сохраняется');adding.add(e);
    try{
      var d=e.d,user=X.ME,r=await records(),hf,h;if(!user||X.ME!==user)throw new Error('Аккаунт изменился');
      if(e.t==='growth_goal'){if(!window.GROWTH)throw new Error('Раздел развития ещё не загружен');var goalResult=await GROWTH.addGoalProposal(d);e._existing=goalResult.existing;return;}
      if(e.t==='habit'){
        if(!String(d.name||'').trim()||!validDays(d.days)||!validTimes(d.times)||!(d.target>=1&&d.target<=20))throw new Error('Проверь название и расписание привычки');
        h=r.habits.find(function(x){return !x.finished&&!r.plans.some(function(p){return p.habit_id===x.id;})&&norm(x.name)===norm(d.name);});
        if(h){cacheHabit(h);e._existing=true;e._habitId=h.id;return;}
        hf={name:d.name.trim().slice(0,120),icon:'leaf',color:X.COLORS[2],target:d.target,days:d.days,remind:d.times[0]||null,remind_at:d.times.slice(1),remind_every:0,started_on:X.T(),paused:false,finished:false};
        h=await once('habits',hf,e,'habit');cacheHabit(h);e._habitId=h.id;
      }else if(e.t==='habit_update'){
        h=ordinary(r,d.habit_id);hf={};
        if(d.name!==undefined){if(!String(d.name).trim())throw new Error('Пустое название');if(r.habits.some(function(x){return x.id!==h.id&&!x.finished&&norm(x.name)===norm(d.name);}))throw new Error('Привычка с таким названием уже есть');hf.name=String(d.name).trim().slice(0,120);}
        if(d.target!==undefined){if(!Number.isInteger(d.target)||d.target<1||d.target>20)throw new Error('Некорректная цель');hf.target=d.target;}
        if(d.days!==undefined){if(!validDays(d.days))throw new Error('Некорректные дни');hf.days=Array.from(new Set(d.days)).sort();}
        if(d.times!==undefined){if(!validTimes(d.times))throw new Error('Некорректное время');var sorted=X.reminderTimes(d.times);hf.remind=sorted[0]||null;hf.remind_at=sorted.slice(1);if(!d.times.length)hf.remind_every=0;}
        if(typeof d.paused==='boolean')hf.paused=d.paused;
        if(!Object.keys(hf).length)throw new Error('Нет изменений для применения');
        var stale='Привычка изменилась. Проверь расписание и запроси новый вариант.';
        if(!sameHabit(e,h)||!sameHabit(e,currentHabit(h.id))){e._habitStale=true;throw new Error(stale);}
        if(Object.keys(hf).every(function(k){return JSON.stringify(h[k])===JSON.stringify(hf[k]);})){
          e._existing=true;e._habitId=h.id;return;
        }
        var saved=await q(sb.from('habits').update(hf).eq('id',h.id).eq('owner',user)
          .eq('finished',false).eq('updated_at',e._habitRevision).select().maybeSingle());
        if(X.ME!==user)throw new Error('Аккаунт изменился');
        if(!saved||saved.owner!==user||saved.id!==h.id){e._habitStale=true;throw new Error(stale);}
        cacheHabit(saved);e._habitId=h.id;
      }else if(e.t==='habit_mark'){
        h=ordinary(r,d.habit_id);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(d.day)||isNaN(Date.parse(d.day))||new Date(d.day).toISOString().slice(0,10)!==d.day||d.day>X.T()||!Number.isInteger(d.count)||d.count<0||d.count>X.tgt(h))throw new Error('Проверь дату и число выполнений');
        var before=e._markBefore,stale='Проверь отметку в привычке: данные изменились или не были загружены.';
        if(!Number.isInteger(before)||!X.habitMarkKnown(h,d.day)||X.cnt(h,d.day)!==before)throw new Error(stale);
        if(before===d.count){
          var existing=await q(sb.from('habit_marks').select('count').eq('habit_id',h.id).eq('day',d.day).maybeSingle());
          if(X.ME!==user||(existing?.count??0)!==before||X.cnt(h,d.day)!==before)throw new Error(stale);
          e._existing=true;
        }else if(await X.setMark(h,d.day,d.count,before)===null)throw new Error('Не удалось подтвердить отметку. Проверь её в привычке.');
      }else if(e.t==='support'){
        if(!String(d.title||'').trim()||!validDays(d.days)||!validTimes(d.times)||!d.times.length||!Array.isArray(d.messages)||!d.messages.length)throw new Error('Для поддержки нужны время, дни и фразы');
        var duplicate=r.plans.find(function(p){return p.kind==='nudge'&&norm(p.title)===norm(d.title)&&(!e._ids||p.id!==e._ids.plan);});if(duplicate){e._existing=true;var existingHabit=r.habits.find(function(x){return x.id===duplicate.habit_id;});if(existingHabit)cacheHabit(existingHabit);await WELL.load();return;}
        // До создания связанного плана новая служебная привычка на паузе: при сбое нет лишних уведомлений.
        hf={name:d.title,icon:'star',color:X.COLORS[4],target:d.times.length,days:d.days,remind:d.times[0],remind_at:d.times.slice(1),remind_every:0,started_on:X.T(),paused:true,finished:false};
        h=await once('habits',hf,e,'habit');
        await once('h_plans',{kind:'nudge',title:d.title,units:1,item_id:null,habit_id:h.id,start_day:X.T(),end_day:null,msgs:d.messages.slice(0,7).map(function(s){return String(s).slice(0,140);}),topic:['food','fit','tasks','sleep','other'].indexOf(d.topic)>=0?d.topic:'other'},e,'plan');
        if(h.paused)h=await q(sb.from('habits').update({paused:false}).eq('id',h.id).eq('owner',X.ME).select().single());
        cacheHabit(h);await WELL.load();
      }
    }finally{adding.delete(e);}
  }
  function hasProposals(a){return['new_goals','new_habits','habit_updates','habit_marks','support_plans','activity_logs','cooking_plans','cooking_confirm'].some(function(k){return Array.isArray(a[k])&&a[k].length;});}
  function check(mi,kind,i,item){if(item._done||item._added)return'';return '<label class="pb-pick"><input type="checkbox" id="pb-select-'+mi+'-'+kind+'-'+i+'" data-pb-select="'+mi+':'+kind+':'+i+'" aria-label="Включить в план: '+esc(item.title||item.d&&title(item)||'задачу')+'"'+(item._excluded?'':' checked')+(applying.has(X.AS.msgs[mi])?' disabled':'')+'></label>';}
  function planIntro(m){return '<div class="pb-title"><b>'+esc(m.plan_title)+'</b><span>Предложения, не готовые записи. Выбери нужные пункты и примени план.</span></div>';}
  var expandedPlans=new WeakSet();
  function candidates(m){
    var rows=[];
    function append(items,kind,done){
      (items||[]).forEach(function(item,i){
        if(!item[done])rows.push({kind:kind,index:i,item:item,key:kind+':'+i});
      });
    }
    append(m.tasks,'task','_added');append(m.entries,'entry','_done');return rows;
  }
  function selection(rows){
    var tasks=0,entries=0;
    rows.forEach(function(r){if(!r.item._excluded){if(r.kind==='task')tasks++;else entries++;}});
    return {n:tasks+entries,summary:'Выбрано '+(tasks+entries)+' из '+rows.length,groups:'Задачи: '+tasks+' · Другие записи: '+entries};
  }
  function reviewRow(r,mi,busy){
    var t=r.item,task=r.kind==='task',label;
    if(task){
      var date=/^\d{4}-\d{2}-\d{2}$/.test(t.due_date)?X.dayWord(t.due_date):t.due_date?'проверь дату':'без плана';
      label={title:t.title,detail:'Задача · '+date+(t.due_date&&t.due_time?' · '+t.due_time:'')+
        (t.due_date&&t.recur&&t.recur!=='none'?' · задача повторяется':'')+(t.due_time?' · '+X.asSignalText(t):'')};
    }else label=HEALTH.planLabel(t);
    return '<label><input type="checkbox" data-pb-review="'+mi+':'+r.key+'"'+(t._excluded?'':' checked')+(busy?' disabled':'')+'>'+
      '<span>'+esc(label.title)+'<small>'+esc(label.detail)+'</small></span></label>';
  }
  function review(m,mi,rows,s,busy){
    if(rows.length<3)return '';
    function pick(name,text){return '<button type="button" class="btn2" data-a="pbPick" data-v="'+mi+':'+name+'"'+(busy?' disabled':'')+'>'+text+'</button>';}
    var mixed=rows.some(function(r){return r.kind==='task';})&&rows.some(function(r){return r.kind==='entry';});
    return '<details class="pb-review" data-plan-review="'+mi+'"'+(expandedPlans.has(m)?' open':'')+'>'+
      '<summary>Проверить выбор<span>'+s.summary+'</span></summary>'+
      '<div class="pb-tools">'+pick('none','Снять все')+pick('all','Выбрать все')+(mixed?pick('tasks','Только задачи'):'')+'</div>'+
      '<div class="pb-rows">'+rows.map(function(r){return reviewRow(r,mi,busy);}).join('')+'</div></details>';
  }
  function planFooter(m,mi){
    var rows=candidates(m),s=selection(rows),busy=applying.has(m);
    if(!rows.length)return '<div class="pb-apply"><span class="muted">Нет пунктов для применения.</span></div>';
    return '<div class="pb-apply">'+review(m,mi,rows,s,busy)+
      (rows.length<3?'':'<span class="muted pb-count" role="status">'+s.groups+'</span>')+
      '<button class="btn" data-a="pbApply" data-v="'+mi+'"'+(!s.n||busy?' disabled':'')+'>'+(busy?'Сохраняю…':'Применить выбранное ('+s.n+')')+'</button>'+
      '<span class="muted">Готовые пункты повторно не добавляются. Можно применять по одному.</span></div>';
  }
  function syncSelection(m,mi,box){
    var rows=candidates(m),s=selection(rows);
    rows.forEach(function(r){
      var key=mi+':'+r.key;
      box.querySelectorAll('[data-pb-select="'+key+'"],[data-pb-review="'+key+'"]').forEach(function(el){el.checked=!r.item._excluded;});
    });
    var button=box.querySelector('[data-a="pbApply"]'),label=box.querySelector('.pb-review summary span'),count=box.querySelector('.pb-count');
    if(button){button.disabled=!s.n;button.textContent='Применить выбранное ('+s.n+')';}
    if(label)label.textContent=s.summary;
    if(count)count.textContent=s.groups;
    X.asSave();
  }
  function selectInPlan(el,key,group){
    if(X.recovery||!el?.isConnected)return;
    var mi=Number(key.split(':')[0]),box=el.closest('[data-mi]'),m=X.AS.msgs[mi];
    if(!m?.plan_title||applying.has(m)||box?.dataset.mi!==String(mi))return;
    var rows=candidates(m),action=key.slice(key.indexOf(':')+1);
    if(group){
      if(!['none','all','tasks'].includes(action))return;
      rows.forEach(function(r){r.item._excluded=action==='none'||action==='tasks'&&r.kind!=='task';});
    }else{
      var r=rows.find(function(row){return row.key===action;});if(!r)return;
      r.item._excluded=!el.checked;
    }
    syncSelection(m,mi,box);
  }
  async function apply(mi){
    if(X.aiPaused())return;
    var m=X.AS.msgs[mi],user=X.ME;
    if(!user||!m?.plan_title||applying.has(m))return;
    var batch=candidates(m).filter(function(r){return !r.item._excluded;});
    if(!batch.length)return;
    applying.add(m);X.render();var saved=0,failed=0;
    try{
      for(var r of batch){
        if(X.ME!==user||X.AS.msgs[mi]!==m)return;
        var task=r.kind==='task',items=task?m.tasks:m.entries;
        if(items?.[r.index]!==r.item||r.item._excluded||r.item[task?'_added':'_done'])continue;
        var ok=task?await X.asAddTask(mi,r.index):await HEALTH.addAssistantEntry(mi,r.index,'');
        if(ok)saved++;else failed++;
      }
    }finally{
      applying.delete(m);
      if(X.ME===user&&X.AS.msgs[mi]===m){X.asSave();X.render();X.toast('Применено: '+saved+(failed?'. Не удалось: '+failed+'. Проверь пункты и повтори.':''));}
    }
  }
  function panel(kind){return '<form class="pb-request" data-pb-ask="'+kind+'"><b>'+(kind==='support'?'Комплексный план с помощником':'Помощник по привычкам')+'</b><div class="muted">'+(kind==='support'?'Опиши, что не получается. Помощник свяжет задачи, привычки, питание и поддержку в один небольшой план.':'Опиши привычку или оставь поле пустым для подсказки, как начать с малого.')+'</div><textarea class="fld" id="pb-request-'+kind+'" rows="2" aria-label="Запрос к помощнику" placeholder="'+(kind==='support'?'Например: часто срываюсь с питания. Нужен посильный план, а не только мотивация.':'Например: помоги закрепить привычку готовить обед с вечера.')+'">'+esc(drafts[kind])+'</textarea><button type="button" class="btn" data-a="pbAsk" data-v="'+kind+'">'+X.I('spark')+'Подготовить запрос</button></form>';}
  function ask(form,kind){var text=(form.querySelector('textarea').value||'').trim();if(!text&&kind!=='habits'){X.toast('Опиши, с чем помочь');return;}if(window.CYCLE)CYCLE.begin(kind==='support'?'support':'habits',null,text);}
  A.pbAsk=function(v,id,el){ask(el.closest('form'),v);};A.pbApply=function(v){return apply(+v);};
  document.addEventListener('submit',function(e){if(e.target.matches('[data-pb-ask]')){e.preventDefault();ask(e.target,e.target.getAttribute('data-pb-ask'));}});
  document.addEventListener('input',function(e){var f=e.target.closest('[data-pb-ask]');if(f&&e.target.tagName==='TEXTAREA')drafts[f.getAttribute('data-pb-ask')]=e.target.value;});
  A.pbPick=function(v,id,el){selectInPlan(el,v,true);};
  document.addEventListener('change',function(e){
    var key=e.target.dataset?.pbSelect||e.target.dataset?.pbReview;
    if(key)selectInPlan(e.target,key,false);
  });
  document.addEventListener('toggle',function(e){
    var el=e.target,mi=el.dataset?.planReview;if(mi==null||!el.isConnected)return;
    var m=X.AS.msgs[mi];if(!m)return;
    var first=el.open&&!expandedPlans.has(m);
    if(el.open)expandedPlans.add(m);else expandedPlans.delete(m);
    // Expanding at the bottom of chat must reveal the controls, not follow the new bottom.
    var chat=el.closest('#chat');
    if(first&&chat){
      X.AS.follow=false;
      chat.scrollTop+=el.getBoundingClientRect().top-chat.getBoundingClientRect().top-6;
    }
  },true);
  window.PLANBOT={clearSession:function(){drafts={support:'',habits:''};},saveRow:once,owns:function(t){return!!types[t];},asEntries:asEntries,entryInfo:entryInfo,entryText:entryText,addFrom:addFrom,hasProposals:hasProposals,
    check:check,planIntro:planIntro,planFooter:planFooter,busy:function(m){return applying.has(m);},habitsPanel:function(){return X.recovery?'':panel('habits');},supportPanel:function(){return X.recovery?'':panel('support');}};
})();
