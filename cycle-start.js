/* Настройка недельного эксперимента на одном экране, без вызова ИИ. */
(function(){
  'use strict';
  var X=window.__app,A=X.A,E=X.esc,owner=null,draft=null,savedRaw=null,open=false,saving=false,error='';
  var presets={
    effectiveness:['Фокус','Уделить главному делу хотя бы четыре коротких подхода за неделю','5 минут поработать над главным делом','после открытия списка задач'],
    skills:['Навык','За неделю записать один пробный припев','2 минуты распевки','после завтрака'],
    body:['Движение','Проверить, получается ли выйти на прогулку после обеда хотя бы три раза','Короткая прогулка в удобном темпе','после обеда'],
    calm:['Восстановление','Найти спокойное окончание рабочего дня','Одна минута без экрана перед отдыхом','после закрытия рабочих вкладок'],
    work:['Работа','Подготовить черновик важного документа','Написать один абзац','после первого кофе','effectiveness'],
    creative:['Творчество БУДУЛАЯ','Записать демо припева и выбрать лучший дубль','Записать один пробный дубль','после распевки','skills'],
    food:['Питание','Подобрать два удобных варианта обеда','Выбрать обед на завтра','после ужина','health'],
    sleep:['Сон','Найти удобный ритуал перед сном','Отложить телефон на пару минут','после вечерних дел','calm'],
    study:['Обучение','Объяснить новую тему своими словами','Вспомнить один пример без конспекта','после занятия','skills'],
    personal:['Личные дела','Освободить рабочую поверхность','Убрать на место одну вещь','после завтрака','effectiveness'],
    people:['Отношения','Найти время для разговора с близким человеком','Спросить, как прошёл день','после работы','calm'],
    care:['Уход','Проверить, получается ли повторить один шаг вечернего ухода хотя бы четыре раза','Выполнить один привычный шаг ухода','после чистки зубов']
  };
  var rhythms={daily:['Каждый день',[]],weekdays:['По будням',[0,1,2,3,4]],three:['Пн, ср и пт',[0,2,4]]};
  function blank(){return{domain:'effectiveness',aspiration:'',goal:'',habit:'',cue:'',minimum:'',expected:'',rhythm:'daily',remind:'',pending:null};}
  function key(){return'zd-cycle-start-v1-'+owner;}
  function sync(){
    if(owner===X.ME&&draft)return;
    owner=X.ME;draft=blank();savedRaw=null;open=false;saving=false;error='';
    if(!owner)return;
    try{
      var raw=localStorage.getItem(key()),d=JSON.parse(raw||'null');
      if(d&&presets[d.domain]&&['goal','habit','cue'].every(function(k){return typeof d[k]==='string';})){
        savedRaw=raw;draft=Object.assign(blank(),d);open=!!draft.pending;
      }
    }catch(e){}
  }
  function sameDraft(){
    try{return localStorage.getItem(key())===savedRaw;}catch(e){return false;}
  }
  function persist(){
    if(!owner||!sameDraft())return false;
    try{var next=JSON.stringify(draft);localStorage.setItem(key(),next);savedRaw=next;return true;}catch(e){return false;}
  }
  function focus(id){var el=document.getElementById(id);if(el)el.focus();}
  function oneLine(s){return String(s||'').trim().replace(/\s+/g,' ');}
  function normal(s){return oneLine(s).toLowerCase().replace(/ё/g,'е');}
  function label(id,text,max,value,ph,required,disabled){
    return '<label for="'+id+'"><span>'+text+'</span>'+FORMUI.line('id="'+id+'" class="fld" name="'+id+'" maxlength="'+max+'" placeholder="'+E(ph)+'"'+(required?' required':'')+disabled,value)+'</label>';
  }
  function localPanel(){
    var p=draft.pending,valid=/^20\d\d-\d\d-\d\d$/.test(p.started),until=valid?X.addDays(p.started,6):'';
    var active=valid&&p.started<=X.T()&&X.T()<=until;
    return '<form class="cycle-starter" id="cycle-start" aria-labelledby="cycle-start-title">'+
      '<div class="cycle-starter-head"><h2 id="cycle-start-title" tabindex="-1">Цель и привычка сохранены</h2>'+
      '<button type="button" class="btn2" data-a="cycleStartClose">Свернуть</button></div>'+
      '<p><b>'+E(draft.goal)+'</b></p><p>'+E(draft.cue)+' → '+E(draft.habit)+'</p>'+
      (draft.minimum?'<p>На трудный день: '+E(draft.minimum)+'</p>':'')+
      '<p class="muted">'+(active?'Недельная проверка на этом устройстве: '+E(X.fmtDM(p.started))+' — '+E(X.fmtDM(until))+'. Повтор не создаст новую цель или привычку.':'Исходная неделя недоступна. Начать новую проверку можно в карточке цикла.')+'</p>'+
      (error?'<p role="alert" class="err">'+E(error)+'</p>':'')+
      '<div class="cycle-actions">'+(active?'<button class="btn" type="submit">Повторить только проверку</button>':'')+
      '<button type="button" class="btn2" data-a="cycleStartCancel">Оставить как есть</button></div></form>';
  }
  function finishLocal(P,G){
    var g=G.data().goals.find(function(row){return row.id===P.goalId&&row.owner===owner&&row.status==='active';});
    if(!g||!(g.link_habit_ids||[]).includes(P.habitId))throw Error('Не удалось подтвердить связь с целью. Обнови данные и проверь её в «Целях».');
    var habit=X.D.habits.find(function(h){return h.id===P.habitId&&h.owner===owner&&!h.paused&&!h.finished;});
    var days=rhythms[draft.rhythm]?.[1];
    var expectedName=P.format===2?oneLine(draft.habit):oneLine(draft.habit)+' · '+oneLine(draft.cue);
    if(!habit||normal(habit.name)!==normal(expectedName)||!days||(habit.days||[]).slice().sort().join(',')!==days.join(',')||X.tgt(habit)!==1)
      throw Error('Привычка или расписание изменились. Проверь их перед запуском.');
    if(!window.MIND?.startWeek)throw Error('Обнови страницу, чтобы записать проверку.');
    MIND.startWeek(g.id,{cue:oneLine(draft.cue),action:oneLine(draft.habit),minimum:oneLine(draft.minimum),
      expected:draft.expected===''?null:Number(draft.expected),days:days.slice(),habit:P.habitId},P.started);
    window.CYCLE.selectGoal(g.id);
  }
  function finishStart(review,ready){
    draft=blank();open=false;
    if(!persist()){X.toast('Данные сохранены, но черновик не закрылся на устройстве. После обновления проверь его.');return;}
    X.toast(ready?'Цикл начат. Обзор — '+X.fmtDM(review)+'.':'Цикл сохранён. Обнови список целей, чтобы увидеть его.');
  }
  function launch(g){return '<button class="'+(g?'btn2':'btn')+'" id="cycle-start-open" type="button" data-a="cycleStartOpen">'+(draft?.pending?'Продолжить сохранение':g?'Создать новый цикл':'Настроить неделю без ИИ')+'</button>';}
  function timing(){
    var days=rhythms[draft.rhythm]?.[1],at=draft.remind;
    if(!days||!at||!X.habitForecast||draft.pending)return '';
    var quiet=X.quietMinute(at),end=X.SET.quiet?.to;
    if(quiet){
      var suggestion=/^([01]\d|2[0-3]):[0-5]\d$/.test(end)&&!X.quietMinute(end);
      return '<b>Тихие часы: в '+E(at)+' уведомления не будет.</b>'+
        (suggestion?'<div class="cycle-actions"><button type="button" class="btn2" data-a="cycleAfterQuiet" data-v="'+E(end)+'" data-old="'+E(at)+'">Выбрать '+E(end)+' · конец тихих часов</button></div>':'');
    }
    return E(X.habitForecast({days:days,target:1},[at]));
  }
  function refreshTiming(){
    var el=document.getElementById('cycle-timing');
    if(!el||!draft||owner!==X.ME)return;
    var html=timing();
    if(el._timing!==html){el.innerHTML=html;el._timing=html;}
    el.hidden=!html;
  }
  function changeTime(form,value){
    var field=form.querySelector('#cycle-start-remind');
    field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));
    field.focus({preventScroll:true});
  }
  A.cycleAfterQuiet=function(end,id,el){
    var form=el?.form,old=el?.dataset.old,user=X.ME,current=draft;
    if(!form?.isConnected||!current||owner!==user||saving||current.pending)return;
    if(current.remind!==old||!X.quietMinute(old)||end!==X.SET.quiet?.to||X.quietMinute(end)){
      refreshTiming();X.toast('Время изменилось. Проверь расписание.');return;
    }
    changeTime(form,end);
    X.toast('В черновике выбрано '+end+'.',function(){
      if(user!==X.ME||current!==draft||saving||draft.pending||current.remind!==end||!sameDraft())return;
      var active=document.getElementById('cycle-start');
      if(active?.querySelector('#cycle-start-remind'))changeTime(active,old);
      else{current.remind=old;persist();}
    });
  };
  function starter(g){
    sync();
    if(!open)return g?'<div class="cycle-start-closed">'+launch(g)+'</div>':'';
    if(draft.pending?.localOnly)return localPanel();
    var pinned=window.GROWTH?.pinnedAreas?.()||[];
    var keys=Object.keys(presets).sort(function(a,b){return Number(pinned.includes(presets[b][0]))-Number(pinned.includes(presets[a][0]));});
    var forecast=timing();
    var lock=saving||draft.pending,dis=lock?' disabled':'',note=draft.pending?(draft.pending.habitId?'Привычка сохранена. Повтор завершит связь с целью без дубля.':'Сохранение уже началось. Повтор использует тот же черновик.'):'Будут созданы цель на неделю и связанная привычка. Время напоминания можно оставить пустым.';
    return '<form class="cycle-starter" id="cycle-start" aria-labelledby="cycle-start-title"><div class="cycle-starter-head"><div><div class="cycle-index">БЫСТРЫЙ СТАРТ</div><h2 id="cycle-start-title" tabindex="-1">Одна цель на неделю</h2></div><button type="button" class="btn2" data-a="cycleStartClose"'+(saving?' disabled':'')+'>Свернуть</button></div>'+
      '<div class="cycle-presets" aria-label="Примеры">'+keys.map(function(k){return '<button type="button" data-a="cyclePreset" data-v="'+k+'" class="chip"'+dis+'>'+E(presets[k][0])+'</button>';}).join('')+'</div>'+
      '<div class="cycle-start-fields">'+'<div>'+label('cycle-start-aspiration','Ради чего · необязательно',160,draft.aspiration,'Например: выступить со своей программой',false,dis)+(window.GROWTH?.reuseWhy?.('cycle-start-aspiration',lock)||'')+'</div>'+label('cycle-start-goal','Что хочешь проверить за неделю?',160,draft.goal,'Например: начать день без спешки',true,dis)+label('cycle-start-habit','Какой шаг сможешь повторять?',84,draft.habit,'Например: одно главное дело в списке',true,dis)+label('cycle-start-cue','После чего? Необязательно',32,draft.cue,'Например: после завтрака',false,dis)+
      '<label for="cycle-start-domain"><span>Направление</span><select id="cycle-start-domain" name="cycle-start-domain" class="fld"'+dis+'>'+keys.map(function(k){return '<option value="'+k+'"'+(k===draft.domain?' selected':'')+'>'+E(presets[k][0])+'</option>';}).join('')+'</select></label></div>'+
      '<details class="cycle-advanced"'+(draft.remind||draft.rhythm!=='daily'?' open':'')+'><summary>Дни, напоминание и запасной шаг · '+E((rhythms[draft.rhythm]||rhythms.daily)[0])+(draft.remind?' · '+E(draft.remind):'')+'</summary><div class="cycle-start-fields">'+
      '<label for="cycle-start-rhythm"><span>Дни</span><select id="cycle-start-rhythm" name="cycle-start-rhythm" class="fld"'+dis+'>'+Object.keys(rhythms).map(function(k){return '<option value="'+k+'"'+(k===draft.rhythm?' selected':'')+'>'+E(rhythms[k][0])+'</option>';}).join('')+'</select></label>'+
      '<label for="cycle-start-remind"><span>Напоминание (необязательно)</span><input id="cycle-start-remind" name="cycle-start-remind" aria-describedby="cycle-timing" class="fld" type="time" value="'+E(draft.remind)+'"'+dis+'></label>'+
      label('cycle-start-minimum','На трудный день (необязательно)',130,draft.minimum,'Например: одна пробная нота',false,dis)+
      '<label for="cycle-start-expected"><span>Сколько дней ожидаешь сделать любой шаг?</span><input id="cycle-start-expected" name="cycle-start-expected" class="fld" type="number" min="1" max="7" placeholder="Необязательно" value="'+E(draft.expected)+'"'+dis+'></label></div>'+
      '<p class="muted">Сигнал помогает вспомнить: это не уведомление. Если указать сигнал, в «Моём цикле» появится проверка на семь дней. Факты по ней хранятся в этом браузере.</p></details>'+
      '<div id="cycle-timing" class="muted" role="status"'+(forecast?'':' hidden')+'>'+forecast+'</div>'+
      '<p class="muted">'+E(note)+'</p>'+(error?'<p class="err" role="alert">'+E(error)+'</p>':'')+
      '<div class="cycle-actions"><button class="btn" type="submit"'+(saving?' disabled':'')+'>'+E(saving?'Сохраняю…':draft.pending?'Завершить сохранение':'Запустить неделю')+'</button>'+(draft.pending&&!saving?'<button type="button" class="btn2" data-a="cycleStartCancel">Отказаться от черновика</button>':'')+'</div></form>';
  }
  function localOwner(user){if(!user||X.ME!==user)throw new Error('Аккаунт изменился. Открой свой профиль и повтори.');}
  async function save(){
    sync();if(saving||!X.ME)return;
    var user=X.ME,D=draft,P=D.pending,G=window.GROWTH,goal=oneLine(D.goal),habit=oneLine(D.habit),cue=oneLine(D.cue);
    if(!sameDraft()){error='Черновик изменился или недоступен. Обнови страницу перед повтором.';X.render();return;}
    if(!G||!G.data().ok){error='Цели сейчас недоступны. Обнови данные и попробуй снова.';X.render();return;}
    if(P&&cue&&P.habitId&&G.data().goals.some(function(g){return g.id===P.goalId&&g.owner===user&&g.link_habit_ids?.includes(P.habitId);}))P.localOnly=true;
    if(P?.localOnly){
      error='';
      try{finishLocal(P,G);finishStart(X.addDays(P.started,7),true);}
      catch(e){error=e.message||'Не удалось записать проверку на устройстве.';}
      X.render();focus(error?'cycle-start-title':'cycle-next-title');return;
    }
    var domain=presets[D.domain]?.[4]||D.domain,lifeArea=presets[D.domain]?.[4]||['body','care','calm'].includes(D.domain)?presets[D.domain][0]:null;
    var rhythm=rhythms[D.rhythm],remind=D.remind,min=oneLine(D.minimum),expected=D.expected===''?null:Number(D.expected);
    if(!rhythm||typeof remind!=='string'||(remind&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(remind))){error='Проверь дни и время напоминания.';X.render();return;}
    if(oneLine(D.aspiration).length>160){error='Сократи личную причину до 160 знаков.';X.render();return;}
    if(!goal||!habit||goal.length>160||habit.length>84||cue.length>32||!presets[D.domain]){error='Заполни цель и короткую привычку. Сигнал — до 32 знаков.';X.render();return;}
    if(((min||expected!==null)&&!cue)||min.length>130||expected!==null&&(!Number.isInteger(expected)||expected<1||expected>(rhythm[1].length||7))){error='Для запасного шага и ожидания добавь сигнал. Число дней должно помещаться в расписание.';X.render();return;}
    saving=true;error='';X.render();
    try{
      if(!P){
        // В существующую цель мастер не дописывает ничего без явного выбора.
        var match=G.data().goals.find(function(g){return g.status!=='archived'&&g.domain===domain&&normal(g.title)===normal(goal);});
        if(match)throw new Error('Такая цель уже есть. Открой её в разделе «Цели» или уточни формулировку.');
        P=D.pending={goalId:crypto.randomUUID(),habitId:null,entryId:crypto.randomUUID(),started:X.T(),format:2};
        if(!persist()){D.pending=null;throw Error('Не удалось сохранить черновик на устройстве. Цель и привычка не создавались.');}
      }
      if(!P.habitId){
        var item={t:'habit',d:{name:cue&&P.format!==2?habit+' · '+cue:habit,days:rhythm[1].slice(),times:remind?[remind]:[],target:1},_idsOwner:user,_ids:{habit:P.entryId}};
        localOwner(user);
        await PLANBOT.addFrom(item);
        localOwner(user);
        var existing=X.D.habits.find(function(h){return h.owner===user&&h.id===item._habitId;});
        if(!existing)throw new Error('Не удалось проверить сохранённую привычку.');
        if(existing.paused||existing.finished){
          D.pending=null;persist();
          throw new Error('Одноимённая привычка на паузе или завершена. Возобнови её вручную либо уточни формулировку.');
        }
        var actualDays=(existing.days||[]).slice().sort().join(','),actualTimes=[existing.remind].concat(existing.remind_at||[]).filter(Boolean).map(function(t){return t.slice(0,5);});
        if(X.tgt(existing)!==1||actualDays!==rhythm[1].join(',')||actualTimes.join(',')!==remind||+existing.remind_every>0){
          D.pending=null;persist();
          throw new Error('Такая привычка есть, но её расписание отличается. Свяжи её в «Целях» или задай другое название.');
        }
        P.habitId=existing.id;persist();
      }
      var review=X.addDays(P.started,7);
      var description='Проверка через неделю: '+X.fmtDM(review)+'.'+(cue?'\nСигнал: '+cue+'.\nДействие: '+habit+'.':'')+
        (min?'\nНа трудный день: '+min+'.':'')+(expected!==null?'\nОжидание: '+expected+' дней с любым шагом.':'');
      var result=await G.addGoalProposal({_growth_id:P.goalId,title:goal,domain:domain,metric:'manual',target_value:1,unit:'итог',
        target_date:review,note:description,link_habit_ids:[P.habitId],link_task_ids:[]},{startedOn:P.started,lifeArea:lifeArea,aspiration:oneLine(D.aspiration)});
      localOwner(user);
      if(!result.row||result.row.id!==P.goalId||result.row.status!=='active'||!(result.row.link_habit_ids||[]).includes(P.habitId)){
        throw new Error('Такая цель была создана отдельно. Привычка сохранена: свяжи её в карточке цели.');
      }
      if(cue){
        P.localOnly=true;persist();
        finishLocal(P,G);
      }else window.CYCLE.selectGoal(result.row.id);
      finishStart(review,G.data().ok);
    }catch(e){if(X.ME===user)error=e.message||'Не удалось сохранить план.';}
    finally{if(X.ME===user){saving=false;X.render();if(X.UI.view==='cycle')focus(error?'cycle-start-title':'cycle-next-title');}}
  }
  A.cycleStartOpen=function(){sync();open=true;X.render();focus('cycle-start-title');};
  A.cycleStartClose=function(){sync();if(saving)return;open=false;X.render();focus('cycle-start-open');};
  A.cycleStartCancel=function(){
    sync();if(saving||!draft.pending)return;
    if(draft.pending.localOnly){
      if(!confirm('Закрыть черновик? Цель, привычка и существующие отметки останутся.'))return;
      var current=draft;draft=blank();
      if(!persist()){draft=current;error='Не удалось закрыть черновик на устройстве.';}
      else{open=false;error='';X.toast('Цель и привычка сохранены.');}
      X.render();focus(open?'cycle-start-title':'cycle-next-title');return;
    }
    if(!confirm('Отказаться от черновика? Уже сохранённые записи останутся.'))return;
    draft.pending=null;error='';persist();X.render();focus('cycle-start-title');
  };
  A.cyclePreset=function(v){
    sync();if(!Object.prototype.hasOwnProperty.call(presets,v)||saving||draft.pending)return;
    var p=presets[v];draft=Object.assign(blank(),{domain:v,aspiration:draft.aspiration,goal:p[1],habit:p[2],cue:p[3],rhythm:draft.rhythm,remind:draft.remind});persist();error='';X.render();focus('cycle-start-goal');
  };
  function input(e){
    if(!e.target.form||e.target.form.id!=='cycle-start')return;
    sync();var k=e.target.name.slice('cycle-start-'.length);
    if(saving||draft.pending||!['aspiration','goal','habit','cue','minimum','expected','domain','rhythm','remind'].includes(k))return;
    draft[k]=e.target.value;persist();
    if(k==='rhythm'||k==='remind'){refreshTiming();var summary=e.target.form.querySelector('.cycle-advanced summary');if(summary)summary.textContent='Дни, напоминание и запасной шаг · '+(rhythms[draft.rhythm]||rhythms.daily)[0]+(draft.remind?' · '+draft.remind:'');}
  }
  document.addEventListener('input',input);
  document.addEventListener('change',input);
  document.addEventListener('submit',function(e){if(e.target.id==='cycle-start'){e.preventDefault();save();}});
  window.CYCLESTART={refreshTiming:refreshTiming,view:starter,launch:launch,isOpen:function(){sync();return open;}};
})();
