/* Личный эксперимент на семь дней. Не изменяет привычки, цели или напоминания. */
(function(){
  'use strict';
  var X=window.__app,A=X.A,E=X.esc,selected=null;
  var labels={full:'Обычный шаг',small:'Облегчённый шаг',rest:'Осознанно не делал'};
  var weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  var validDay=function(s){return typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;};
  function one(s,n){return typeof s==='string'?s.trim().replace(/\s+/g,' ').slice(0,n):'';}
  function own(id){return X.ME&&window.GROWTH&&GROWTH.data().goals.find(function(g){return g.owner===X.ME&&g.status==='active'&&g.id===id;});}
  function key(id){return 'zd-experiment-v1:'+X.ME+':'+id;}
  function asDays(list){return Array.from(new Set(Array.isArray(list)?list.filter(function(d){return Number.isInteger(d)&&d>=0&&d<7;}):[])).sort();}
  function weekday(d){return (X.fromKey(d).getDay()+6)%7;}
  function scheduled(p,d){return !p.days.length||p.days.includes(weekday(d));}
  function end(p){return X.addDays(p.start,6);}
  function last(p){return p.stop||end(p);}
  function finished(p,today){return !!p.stop||end(p)<today;}
  function inRange(p,d){return validDay(d)&&d>=p.start&&d<=end(p);}
  function opportunity(p){return p.days.length||7;}
  function forecasts(p){return p.expected!==null&&p.expected!==undefined;}
  function normal(p){
    if(!p||!validDay(p.start)||!p.id||typeof p.id!=='string'||!one(p.action,130)||!one(p.cue,100))return null;
    var n={id:p.id,start:p.start,cue:one(p.cue,100),action:one(p.action,130),minimum:one(p.minimum,130),reason:one(p.reason,180),days:asDays(p.days),habit:one(p.habit,80),log:{}};
    n.expected=Number.isInteger(p.expected)&&p.expected>=1&&p.expected<=opportunity(n)?p.expected:null;
    if(inRange(n,p.stop))n.stop=p.stop;
    for(var i=0;i<7;i++){
      var d=X.addDays(n.start,i),k=p.log&&p.log[d];if(d<=last(n)&&Object.hasOwn(labels,k)&&(k!=='small'||n.minimum)&&scheduled(n,d))n.log[d]=k;
    }
    return n;
  }
  function all(id,includeInactive){
    if(!own(id)&&!(includeInactive&&X.ME&&window.GROWTH&&GROWTH.data().goals.some(function(g){return g.owner===X.ME&&g.id===id;})))return [];
    try{
      var data=JSON.parse(localStorage.getItem(key(id))||'[]');
      return Array.isArray(data)?data.map(normal).filter(Boolean):[];
    }catch(e){return [];}
  }
  function history(id){
    var raw,rows;
    try{
      raw=localStorage.getItem(key(id));
      rows=raw===null?[]:JSON.parse(raw);
      if(!Array.isArray(rows)||rows.length&&!normal(rows[0]))throw Error();
    }catch(e){throw Error('Не удалось прочитать историю проверок. Чтобы не потерять записи, запуск приостановлен.');}
    return {raw:raw,rows:rows};
  }
  function create(id,value,week){
    if(!own(id))throw Error('Цель больше недоступна. Выбери её снова.');
    var previous=history(id),today=X.T(),start=week===undefined?today:week;
    if(!validDay(start)||start>today||X.addDays(start,6)<today)throw Error('Исходная неделя недоступна. Начни новую проверку.');
    var p=normal(Object.assign({},value,{id:X.uid(),start:start,log:{}}));
    if(!p)throw Error('Укажи узнаваемый сигнал и конкретное действие.');
    if(p.habit&&!habits(own(id)).some(function(h){return h.id===p.habit;}))throw Error('Связанная привычка больше недоступна. Выбери другой вариант.');
    if(value.expected!==null&&value.expected!==undefined&&!forecasts(p))throw Error('Ожидание должно быть от 1 до '+opportunity(p)+' дней либо пустым.');
    if(week!==undefined&&previous.rows.length){
      var saved=normal(previous.rows[0]);
      // A retry can follow a successful write and a failed draft cleanup.
      if(saved&&!saved.stop&&saved.start===start&&saved.habit===p.habit&&saved.cue===p.cue&&saved.action===p.action&&
        saved.minimum===p.minimum&&saved.expected===p.expected&&saved.days.join(',')===p.days.join(','))return saved;
      throw Error('У цели уже есть другая проверка. Её записи оставлены без изменений.');
    }
    if(previous.rows.some(function(row){var prior=normal(row);return prior&&!finished(prior,today);}))throw Error('Текущая неделя ещё не завершилась.');
    var k=key(id),latest;
    try{latest=localStorage.getItem(k);}catch(e){throw Error('Не удалось проверить историю. Изменения не сохранены.');}
    if(latest!==previous.raw||today!==X.T())throw Error('День или история изменились. Проверь данные и повтори запуск.');
    try{localStorage.setItem(k,JSON.stringify([p].concat(previous.rows)));}catch(e){throw Error(week!==undefined?'Проверка не записана: хранилище устройства недоступно.':'Хранилище браузера недоступно. Изменения не сохранены.');}
    return p;
  }
  // Drafts stay in this tab, separate from the saved weekly observations.
  var drafts=new Map();
  function draftKey(id){return 'zd-week-draft-v1:'+X.ME+':'+id;}
  function draft(id){
    var k=draftKey(id);
    if(drafts.has(k))return drafts.get(k);
    var d=null;
    try{
      var v=JSON.parse(sessionStorage.getItem(k)||'null');
      if(v&&['cue','action','minimum','reason','habit'].every(function(field){return typeof v[field]==='string';})&&
        Array.isArray(v.days)&&(v.expected===null||Number.isFinite(v.expected))){
        d={value:{cue:v.cue,action:v.action,minimum:v.minimum,reason:v.reason,habit:v.habit,expected:v.expected,days:asDays(v.days)},dirty:true};
      }
    }catch(e){}
    drafts.set(k,d);return d;
  }
  function rememberDraft(id,d){
    var k=draftKey(id);
    drafts.set(k,d);
    try{
      if(d&&d.dirty)sessionStorage.setItem(k,JSON.stringify(d.value));else sessionStorage.removeItem(k);
      if(d)d.volatile=false;
    }catch(e){if(d)d.volatile=true;}
  }
  function hideDraft(id){
    var d=draft(id);
    if(!d)return;
    d.open=false;d.issue='';
    if(!d.dirty)drafts.set(draftKey(id),null);
  }
  function draftStatus(d){
    return d.volatile?'Черновик доступен только до обновления страницы.':'Черновик останется в этой вкладке при смене цели.';
  }
  function continueLabel(d,label){return d?.dirty?'Продолжить черновик':label;}
  function habits(g){return (g&&g.link_habit_ids||[]).map(function(id){return X.D.habits.find(function(h){return h.id===id&&h.owner===X.ME&&!h.paused&&!h.finished;});}).filter(Boolean);}
  function draftFor(g,p){
    var hs=habits(g),h=hs[0];
    return p?{cue:p.cue,action:p.action,minimum:p.minimum,expected:p.expected,reason:p.reason,days:p.days.slice(),habit:hs.some(function(h){return h.id===p.habit;})?p.habit:''}:
      {cue:'',action:h?h.name:'',minimum:'',expected:null,reason:'',days:h?asDays(h.days):[],habit:h?h.id:''};
  }
  function field(id,label,max,value,placeholder,required){
    return '<label for="mind-'+id+'"><span>'+E(label)+'</span>'+FORMUI.line('class="fld" id="mind-'+id+'" name="'+id+'" maxlength="'+max+'" placeholder="'+E(placeholder)+'"'+(required?' required':''),value)+'</label>';
  }
  function button(label,a,v,cls){
    return '<button type="button" class="'+(cls||'btn2')+'" data-a="'+a+'"'+(v?' data-v="'+E(v)+'"':'')+'>'+E(label)+'</button>';
  }
  function card(body){
    return '<section class="cycle-starter mind-lab" id="mind-lab" aria-labelledby="mind-title"><div class="cycle-starter-head"><div><div class="cycle-index">ОДНО ИЗМЕНЕНИЕ НА 7 ДНЕЙ</div><h2 id="mind-title" tabindex="-1">Проверка в реальной жизни</h2></div></div>'+body+'</section>';
  }
  function dayButton(p,d,now,date){
    var mark=p.log[d],ok=scheduled(p,d),status=mark?labels[mark]:d>last(p)?'Пауза':!ok?'Не по плану':d>now?'Впереди':'Нет записи';
    var active=!finished(p,now)&&d<=now&&ok;
    var content='<time datetime="'+E(d)+'">'+E(d===now?'Сегодня':X.fmtDM(d))+'</time><span>'+E(status)+'</span>';
    return '<li class="cycle-day '+(mark==='full'?'done':mark==='small'?'part':!ok||d>last(p)?'off':'blank')+'"'+(d===now?' aria-current="date"':'')+'>'+
      (active?'<button type="button" data-a="mindDay" data-v="'+E(d)+'" aria-pressed="'+(date===d)+'">'+content+'</button>':content)+'</li>';
  }
  function markGuard(g,p,d,now){
    return JSON.stringify([X.ME,g,p.id,p.start,p.cue,p.action,p.minimum,p.habit,p.days,now,d,p.log[d]||'']);
  }
  function markPanel(g,p,date,now){
    if(!date)return '<p class="muted">Выбери прошедший день по расписанию, чтобы добавить запись.</p>';
    var mark=p.log[date],label=date===now?'Сегодня, '+X.fmtDM(date):X.fmtDM(date);
    function choice(type,text){
      return '<button type="button" class="'+(type==='clear'?'link':mark===type?'btn':'btn2')+'" data-a="mindMark" data-v="'+E(g.id+'|'+date+'|'+type)+'"'+
        (type==='clear'?'':' aria-pressed="'+(mark===type)+'"')+'>'+E(text)+'</button>';
    }
    return '<p id="mind-current" role="status" tabindex="-1"><b>'+E(label)+'</b> · '+E(labels[mark]||'Нет записи')+'</p>'+
      '<div class="cycle-actions" role="group" aria-labelledby="mind-current" data-mark-guard="'+E(markGuard(g.id,p,date,now))+'">'+
      choice('full','Сделал обычный шаг')+(p.minimum?choice('small','Сделал минимум'):'')+choice('rest','Отдых / не делал')+
      (mark?choice('clear','Убрать отметку'):'')+'</div>';
  }
  function view(g){
    if(!g||!own(g.id))return '';
    var now=X.T(),p=null,problem='',dft=draft(g.id),hs=habits(g);
    try{p=normal(history(g.id).rows[0]);}catch(e){problem=e.message;}
    var closed=p&&finished(p,now),ed=dft?.open&&(!p||closed)?dft.value:null;
    var notice=problem?'<p class="err" role="alert">'+E(problem)+'</p>'+button('Проверить ещё раз','mindRetry',g.id):'';
    if(problem&&!ed)return card(notice);
    var unavailable=ed?.habit&&!hs.some(function(h){return h.id===ed.habit;});
    if(ed){
      return card('<p class="muted">Выбирай событие или время, которое реально заметишь, и одно действие. Эта проверка не меняет расписание привычки и не создаёт напоминаний.</p>'+
        '<form id="mind-form" data-goal="'+E(g.id)+'"><div class="cycle-start-fields">'+
        field('cue','Если / когда…',100,ed.cue,'После завтрака',true)+field('action','…то я сделаю',130,ed.action,'Две минуты распевки',true)+
        field('minimum','На трудный день (необязательно)',130,ed.minimum,'Мягко распеться на одной ноте',false)+
        '<label for="mind-expected"><span>Ожидаю дней с любым шагом</span><input type="number" id="mind-expected" class="fld" name="expected" inputmode="numeric" min="1" max="7" placeholder="Необязательно" value="'+(ed.expected??'')+'"></label></div>'+
        '<details class="cycle-advanced"'+(unavailable||(dft.expanded??(ed.reason||ed.days.length))?' open':'')+'><summary>Дни, привычка и предположение</summary><div class="mind-days" aria-label="Дни проверки">'+weekdays.map(function(label,i){return '<label><input type="checkbox" name="day" value="'+i+'"'+(ed.days.includes(i)?' checked':'')+'> '+label+'</label>';}).join('')+'</div><p class="muted">Если ничего не выбрать, проверка идёт ежедневно.</p>'+
        (hs.length||unavailable?'<label for="mind-habit"><span>Связанная привычка</span><select class="fld" id="mind-habit" name="habit"><option value="">Без привязки</option>'+(unavailable?'<option value="'+E(ed.habit)+'" selected>Привычка недоступна — выбери другую</option>':'')+hs.map(function(h){return '<option value="'+E(h.id)+'"'+(h.id===ed.habit?' selected':'')+'>'+E(h.name)+'</option>';}).join('')+'</select></label>':'')+
        field('reason','Что должно упростить шаг? (необязательно)',180,ed.reason,'Например: подготовленный с вечера микрофон',false)+'</details>'+
        (notice||(dft.issue?'<p class="err" role="alert">'+E(dft.issue)+'</p>':''))+
        '<p class="muted" data-draft-status>'+draftStatus(dft)+'</p>'+
        '<div class="cycle-actions"><button class="btn" type="submit"'+(problem||unavailable?' disabled':'')+'>Запустить проверку</button>'+button('Свернуть','mindClose',g.id)+button('Сбросить','mindReset',g.id,'link')+'</div></form>');
    }
    if(!p)return card('<p>Запиши правило «если — то» и облегчённый вариант. Через неделю сравни ожидание с записями, а не с идеальным расписанием.</p><div class="cycle-actions">'+button(continueLabel(dft,'Составить проверку'),'mindEdit',g.id,'btn2')+'</div>');
    var date=selected&&selected.user===X.ME&&selected.goal===g.id&&selected.id===p.id&&selected.today===now&&inRange(p,selected.day)&&selected.day<=now&&scheduled(p,selected.day)?selected.day:!closed&&scheduled(p,now)?now:'';
    var days=[],available=false;
    for(var i=0;i<7;i++){
      var d=X.addDays(p.start,i);
      days.push(dayButton(p,d,now,closed?'':date));
      if(d<=now&&scheduled(p,d))available=true;
    }
    var s=counts(p,p.start,end(p),now);
    return card('<p class="mind-rule"><b>Когда:</b> '+E(p.cue)+' <b>Действие:</b> '+E(p.action)+'</p>'+
      (p.minimum?'<p><b>На трудный день:</b> '+E(p.minimum)+'</p>':'')+(p.reason?'<p><b>Проверяю предположение:</b> '+E(p.reason)+'</p>':'')+
      (hs.some(function(h){return h.id===p.habit;})?'<div class="cycle-actions">'+button('Открыть связанную привычку','grOpenHabit',p.habit)+'</div>':'')+
      '<p class="muted">'+E(X.fmtDM(p.start))+' — '+E(X.fmtDM(end(p)))+' · '+(p.stop?'Пауза с '+E(X.fmtDM(p.stop))+'.':closed?'Неделя завершена.':opportunity(p)+' '+X.plural(opportunity(p),'день','дня','дней')+' в плане.')+(forecasts(p)?' Ожидание: '+p.expected+' '+X.plural(p.expected,'день','дня','дней')+' с любым шагом.':'')+'</p>'+
      '<div class="cycle-week mind-week" data-experiment="'+E(p.id)+'" data-goal="'+E(g.id)+'" data-today="'+E(now)+'"><ol aria-label="Дни проверки">'+days.join('')+'</ol></div>'+
      (!closed&&available?markPanel(g,p,date,now):'')+
      '<p class="muted">За завершённые дни: обычный шаг — '+s.full+', минимум — '+s.small+', без действия — '+s.rest+', без записи — '+s.empty+'. Отсутствие записи не означает пропуск.</p>'+
      (closed?'<div class="cycle-actions">'+button('Подвести итог проверки','mindReview',g.id)+button(continueLabel(dft,'Проверить новый вариант'),'mindEdit',g.id)+'</div>':
        '<details class="cycle-advanced"><summary>Сигнал или распорядок изменились?</summary><p>Можно остановить эту проверку и с новым сигналом начать другую. Записи останутся, привычка не изменится.</p>'+button('Поставить проверку на паузу','mindPause',g.id)+'</details>')+
      (!closed&&dft?.dirty?'<p class="muted">Черновик следующей проверки сохранён в этой вкладке.</p>':'')+
      '<p class="muted">План и эти отметки хранятся в этом браузере, отдельно от привычек. Итог можно сохранить в личные заметки.</p>');
  }
  function counts(p,from,to,today){
    var c={full:0,small:0,rest:0,empty:0};
    for(var i=0;i<7;i++){
      var d=X.addDays(p.start,i);if(d<from||d>to||d>last(p)||d>=today||!scheduled(p,d))continue;c[p.log[d]||'empty']++;
    }
    return c;
  }
  // Local observations are not habit counter entries. Keep their source and actual date.
  function periodRecords(from,to,habitId){
    var data=window.GROWTH?.data(),today=X.T(),out={rows:[],partial:false};
    if(!X.ME||!data?.ok||!validDay(from)||!validDay(to)||from>to)return out;
    var mine=new Set(X.D.habits.filter(function(h){return h.owner===X.ME&&(!habitId||h.id===habitId);}).map(function(h){return h.id;}));
    data.goals.forEach(function(g){
      if(g.owner!==X.ME||!g.link_habit_ids?.some(function(id){return mine.has(id);}))return;
      try{
        var rows=JSON.parse(localStorage.getItem(key(g.id))||'[]');
        if(!Array.isArray(rows)){out.partial=true;return;}
        rows.forEach(function(raw){
          var p=normal(raw);
          if(!p){out.partial=true;return;}
          if(!mine.has(p.habit)||!g.link_habit_ids.includes(p.habit)||p.start>to||last(p)<from)return;
          Object.keys(p.log).forEach(function(day){
            if(typeof p.log[day]==='string'&&day>=from&&day<=to&&day<=today)out.rows.push({goal:g.id,habit:p.habit,day:day,mark:p.log[day],step:p.log[day]==='small'?p.minimum:p.action});
          });
        });
      }catch(e){out.partial=true;}
    });
    return out;
  }
  function facts(id,from,to){
    var t=X.T();
    return all(id).filter(function(p){return p.start<=to&&last(p)>=from;}).slice(0,3).map(function(p){
      var c=counts(p,from,to,t),total=c.full+c.small+c.rest+c.empty;
      if(!total)return '';
      var complete=!p.stop&&p.start>=from&&end(p)<=to&&end(p)<t,comp='';
      if(complete&&forecasts(p)){
        var n=c.full+c.small;
        comp=' Ожидание: '+p.expected+' дней; '+(n>=p.expected?'подтверждено отметками.':n+c.empty>=p.expected?'недостаточно записей для сравнения.':'по имеющимся записям не достигнуто.');
      }
      return 'Проверка '+X.fmtDM(p.start)+' — '+X.fmtDM(last(p))+': '+c.full+' обычных, '+c.small+' облегчённых, '+c.rest+' осознанно без действия, '+c.empty+' без записи ('+total+' завершённых дней в плане).'+(p.stop?' Проверка остановлена.':'')+comp;
    }).filter(Boolean);
  }
  function focus(){var el=document.getElementById('mind-title');if(el)el.focus();}
  A.mindJump=function(){A.go('cycle');focus();};
  A.mindEdit=function(id){
    var g=own(id),p=all(id)[0];if(!g||p&&!finished(p,X.T()))return;
    var d=draft(id)||{value:draftFor(g,p)};
    d.open=true;d.issue='';drafts.set(draftKey(id),d);X.render();focus();
  };
  A.mindClose=function(id){
    id=id||document.getElementById('mind-form')?.dataset.goal;
    if(!own(id))return;
    hideDraft(id);X.render();focus();
  };
  A.mindReset=function(id){
    var d=draft(id),g=own(id),user=X.ME;
    if(!g||!d?.open)return;
    var reset={value:draftFor(g,all(id)[0]),open:true};
    rememberDraft(id,reset);X.render();focus();
    if(d.dirty)X.toast('Черновик сброшен.',function(){
      if(X.ME!==user||!own(id))return;
      if(draft(id)!==reset||reset.dirty){X.toast('Уже есть новые изменения. Оставил их.');return;}
      rememberDraft(id,d);X.render();
    });
  };
  A.mindRetry=function(){X.render();focus();};
  function focusRecord(){
    var el=document.getElementById('mind-current');
    if(el){el.focus({preventScroll:true});el.scrollIntoView?.({block:'nearest'});}
  }
  function staleRecord(){
    X.render();X.toast('День или запись изменились. Проверь актуальные данные.');
  }
  A.mindDay=function(d,id,el){
    var week=el?.closest('[data-experiment]'),goal=week?.dataset.goal,now=X.T(),p=goal&&all(goal)[0];
    if(!p||week.dataset.experiment!==p.id||week.dataset.today!==now||finished(p,now)||!inRange(p,d)||d>now||!scheduled(p,d))return staleRecord();
    selected={user:X.ME,goal:goal,id:p.id,day:d,today:now};X.render();focusRecord();
  };
  // Only modify the displayed observation. Keep unknown fields and other days intact.
  function writeObservation(id,d,today,check){
    if(!own(id)||X.T()!==today)return null;
    var k=key(id),raw=localStorage.getItem(k),rows=JSON.parse(raw||'null');
    if(!Array.isArray(rows)||!rows[0])return null;
    var row=rows[0],p=normal(row);
    if(!p||finished(p,today)||!inRange(p,d)||d>today||!scheduled(p,d))return null;
    if(row.log==null)row.log={};
    if(typeof row.log!=='object'||Array.isArray(row.log)||Object.hasOwn(row.log,d)&&row.log[d]!==p.log[d])return null;
    var next=check(p);
    if(next===null||!(next===''||Object.hasOwn(labels,next))||next==='small'&&!p.minimum)return null;
    var before=p.log[d]||'';
    if(before===next)return {unchanged:true};
    if(next)row.log[d]=next;else delete row.log[d];
    if(localStorage.getItem(k)!==raw||X.T()!==today)return null;
    localStorage.setItem(k,JSON.stringify(rows));
    return {before:before,guard:markGuard(id,normal(row),d,today)};
  }
  A.mindMark=function(v,unused,el){
    var guard=el?.closest('[data-mark-guard]')?.dataset.markGuard;
    if(!guard||!el.isConnected)return;
    var a=String(v).split('|'),id=a[0],d=a[1],type=a[2],now=X.T(),user=X.ME;
    try{
      var result=writeObservation(id,d,now,function(p){
        return guard===markGuard(id,p,d,now)?(type==='clear'?'':type):null;
      });
      if(!result)return staleRecord();
      if(result.unchanged)return;
      X.render();focusRecord();
      X.toast(X.fmtDM(d)+' · '+(labels[type]||'Запись убрана'),function(){
        if(user!==X.ME)return;
        try{
          var restored=writeObservation(id,d,now,function(p){
            return result.guard===markGuard(id,p,d,now)?result.before:null;
          });
          if(!restored)return staleRecord();
          X.render();X.toast(X.fmtDM(d)+' · изменение отменено.');
        }catch(e){X.toast('Не удалось отменить изменение. Проверь запись.');}
      });
    }catch(e){X.toast('Не удалось сохранить отметку на этом устройстве.');}
  };
  A.mindPause=function(id){
    var week=document.querySelector('#mind-lab [data-experiment]'),now=X.T(),user=X.ME;
    if(!own(id)||!week||week.dataset.goal!==id||week.dataset.today!==now)return staleRecord();
    try{
      var k=key(id),raw=localStorage.getItem(k),rows=JSON.parse(raw||'null');
      var p=Array.isArray(rows)&&normal(rows[0]);
      if(!p||week.dataset.experiment!==p.id||!inRange(p,now)||finished(p,now))return staleRecord();
      if(!window.confirm('Поставить проверку на паузу? Отметки останутся.'))return;
      if(X.T()!==now||localStorage.getItem(k)!==raw)return staleRecord();
      rows[0].stop=now;
      var after=JSON.stringify(rows);
      localStorage.setItem(k,after);X.render();focus();
      X.toast('Проверка на паузе. Привычка не изменилась.',function(){
        if(user!==X.ME)return;
        try{
          if(!own(id)||now!==X.T()||localStorage.getItem(k)!==after)return staleRecord();
          localStorage.setItem(k,raw);X.render();X.toast('Пауза отменена.');
        }catch(e){X.toast('Не удалось отменить паузу. Проверь запись.');}
      });
    }catch(e){X.toast('Не удалось поставить проверку на паузу.');}
  };
  A.mindReview=function(id){var p=all(id)[0],now=X.T();if(p&&finished(p,now))A.cycleReviewOpen(id,last(p)<now?last(p):X.addDays(now,-1));};
  function formValues(f){
    var val=new FormData(f),expected=val.get('expected');
    return {cue:val.get('cue'),action:val.get('action'),minimum:val.get('minimum'),reason:val.get('reason'),habit:val.get('habit')||'',expected:expected===''?null:Number(expected),days:val.getAll('day').map(Number)};
  }
  function saveInput(e){
    var f=e.target.form;
    if(!f||f.id!=='mind-form'||!f.isConnected||!own(f.dataset.goal))return;
    var id=f.dataset.goal,d=draft(id);
    if(!d?.open)return;
    d.value=formValues(f);d.dirty=true;
    d.expanded=f.querySelector('details').open;
    rememberDraft(id,d);
    if(e.target.id==='mind-habit'&&!f.querySelector('[data-a="mindRetry"]')){
      f.querySelector('[type="submit"]').disabled=!!d.value.habit&&!habits(own(id)).some(function(h){return h.id===d.value.habit;});
    }
    f.querySelector('[data-draft-status]').textContent=draftStatus(d);
  }
  document.addEventListener('input',saveInput);
  document.addEventListener('change',saveInput);
  document.addEventListener('submit',function(e){
    var f=e.target;if(f.id!=='mind-form')return;e.preventDefault();
    var k=f.dataset.goal,d=draft(k);
    if(!f.isConnected||!d?.open||!own(k))return;
    var data=formValues(f);
    try{
      create(k,data);rememberDraft(k,null);selected=null;
      X.toast('Проверка началась. Записывай только то, что произошло.');
    }catch(e){
      d.value=data;d.dirty=true;d.issue=e.message;rememberDraft(k,d);
    }
    X.render();focus();
  });
  // A small step belongs to the experiment, never to the habit counter.
  function minimumState(g,h,record){
    if(!g||!h||h.owner!==X.ME||h.paused||h.finished||!own(g.id)?.link_habit_ids?.includes(h.id))return null;
    var p=record?normal(record):all(g.id)[0],day=X.T();
    if(!p||p.habit!==h.id||p.stop||!inRange(p,day)||!scheduled(p,day))return null;
    return {goal:g.id,habit:h.id,experiment:p.id,day:day,cue:p.cue,action:p.action,minimum:p.minimum,mark:p.log[day]||''};
  }
  function habitSetup(g,h){
    var current=g&&own(g.id),today=X.T();
    if(!current||!h||!habits(current).some(function(row){return row.id===h.id;})||draft(g.id)?.dirty)return null;
    var previous=history(g.id),p=normal(previous.rows[0]),active=p&&!finished(p,today);
    if(active&&(p.habit!==h.id||p.minimum||!inRange(p,today)))return null;
    if(!active&&(!h.name?.trim()||h.name.trim().length>130))return null;
    var days=active?p.days:asDays(h.days);
    var reuse=!active&&p&&p.habit===h.id;
    return {user:X.ME,goal:g.id,habit:h.id,name:h.name,title:current.title,day:today,raw:previous.raw,
      active:!!active,action:active?p.action:h.name,days:days,start:active?p.start:today,
      schedule:days.length?days.map(function(i){return weekdays[i];}).join(', '):'Каждый день',
      cue:active||reuse?p.cue:'',minimum:reuse?p.minimum:''};
  }
  function saveHabitSetup(g,h,base,cue,minimum){
    var fresh=habitSetup(g,h);
    if(!fresh||JSON.stringify(base)!==JSON.stringify(fresh))throw Error('Данные изменились. Открой настройку заново.');
    minimum=minimum.trim();cue=base.active?base.cue:cue.trim();
    if(!cue||!minimum||cue.length>100||minimum.length>130)throw Error('Укажи сигнал и небольшой запасной шаг.');
    var k=key(base.goal),before=base.raw,after;
    if(base.active){
      var rows=JSON.parse(before);
      if(Object.values(rows[0].log||{}).includes('small'))throw Error('Есть отметки без описания минимума. Проверь историю.');
      rows[0].minimum=one(minimum,130);after=JSON.stringify(rows);
      if(localStorage.getItem(k)!==before||X.T()!==base.day)throw Error('Запись изменилась. Проверь неделю заново.');
      localStorage.setItem(k,after);
    }else{
      var made=create(base.goal,{habit:h.id,action:base.action,cue:cue,minimum:minimum,days:base.days});
      after=JSON.stringify([made].concat(JSON.parse(before||'[]')));
    }
    return function(){
      if(X.ME!==base.user||!own(base.goal)||localStorage.getItem(k)!==after)return false;
      if(before===null)localStorage.removeItem(k);else localStorage.setItem(k,before);
      return true;
    };
  }
  function priorObservation(g,h,day){
    if(!g||h?.owner!==X.ME||!validDay(day)||day>=X.T()||!own(g.id)?.link_habit_ids?.includes(h.id))return '';
    // A fresh check-in week can start just after a planned rest in the previous one.
    var marks=new Set();
    all(g.id).forEach(function(p){
      if(p.habit===h.id&&p.log[day])marks.add(p.log[day]);
    });
    return marks.size>1?'mixed':marks.values().next().value||'';
  }
  function changeRest(g,h,expected){
    if(!g||!h)return false;
    var result=writeObservation(g.id,X.T(),X.T(),function(p){
      var state=minimumState(g,h,p);
      if(!state||JSON.stringify(state)!==expected||state.mark&&state.mark!=='rest')return null;
      return state.mark?'':'rest';
    });
    return !!result&&!result.unchanged;
  }
  function changeMinimum(g,h,expected){
    if(!g||!h)return false;
    var result=writeObservation(g.id,X.T(),X.T(),function(p){
      var state=minimumState(g,h,p);
      if(!state||!state.minimum||JSON.stringify(state)!==expected||state.mark&&state.mark!=='small')return null;
      return state.mark?'':'small';
    });
    return !!result&&!result.unchanged;
  }
  window.MIND={clearSession:function(){drafts.clear();selected=null;},habitSetup:habitSetup,saveHabitSetup:saveHabitSetup,minimumState:minimumState,changeMinimum:changeMinimum,changeRest:changeRest,priorObservation:priorObservation,view:view,facts:facts,periodRecords:periodRecords,exportData:function(){
    var user=X.ME;if(!user||!window.GROWTH)return [];
    return GROWTH.data().goals.filter(function(g){return g.owner===user;}).map(function(g){return {goal_id:g.id,experiments:all(g.id,true)};}).filter(function(g){return g.experiments.length;});
  },startWeek:function(id,record,week){
    if(!validDay(week)||!record.habit)throw Error('Проверь дату начала и связь с привычкой.');
    return create(id,record,week);
  },seed:function(g,record){
    if(!g||!record.cue||!own(g.id)||all(g.id).length)return false;
    try{create(g.id,record);return true;}catch(e){return false;}
  },home:function(g){
    var p=g&&all(g.id)[0],today=X.T();
    if(!p||!inRange(p,today)||p.stop)return null;
    return {planned:scheduled(p,today),action:p.action,habit:p.habit,recorded:labels[p.log[today]]||''};
  }};
})();
