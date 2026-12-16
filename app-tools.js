/* Справка продукта и переносимый экспорт собственных записей. Без токенов и ключей. */
(function(){
  'use strict';var X=window.__app;if(!X)return;var exporting=false;
  var PAGE=250,MAX_ROWS=10000,IDS_PER_REQUEST=40;
  function settings(){return '<div class="rulebox"><b>Мои данные</b><p class="gh">JSON с личными задачами, в том числе из архива, привычками и отметками, целями, практикой и заметками. У файла будет описание охвата. Часть дополнительных разделов выгружается только в пределах загруженных записей.</p><p class="gh">Без общих заметок, переписки, настроек входа, вложений и служебных ссылок на них. Это не полный бэкап; импорта нет. В файле могут быть чувствительные записи — храни его безопасно.</p><button type="button" class="btn2" data-a="exportOwnData"'+(exporting?' disabled':'')+'>'+(exporting?'Готовлю…':'Скачать мои записи (JSON)')+'</button><button type="button" class="link" data-a="appGuide">Как пользоваться приложением</button></div>';}
  function guide(){
    var rows=[
      ['Выбери направление','Начни с цели, которую выбрал сам. Запланируй одну проверку на семь дней: узнаваемый сигнал, обычный шаг и при желании облегченную версию.',[['cycle','Мой цикл'],['goals','Мои цели','appGrowthTab']]],
      ['Сделай следующий шаг видимым','Разовую подготовку записывай задачей, повторяемое действие — привычкой. План отвечает на вопрос «когда делать», срок — «когда должно быть готово».', [['tasks','Сегодня'],['inbox','Входящие'],['calendar','Календарь'],['habits','Привычки']]],
      ['Собери факты, а не оценки','Дневник показывает отметки задач и привычек. Практика — это фактически потраченные минуты. В заметках отделяй то, что наблюдал, от своего объяснения.',[['diary','Дневник'],['skills','Практика','appGrowthTab'],['notes','Заметки']]],
      ['Учти условия дня','Отдых и изменение распорядка — не провал. В этих разделах можно уточнить, что уже известно и какой следующий шаг посилен. Не меняй назначения или дозировки на основе подсказки.',[['food','Питание и кухня'],['fit','Тренировки'],['well','Здоровье'],['support','Поддержка']]],
      ['Проверь и измени одно условие','Через неделю сравни ожидание с записями. Нет отметки — не знаем результат. Неактуальные задачи и привычки можно убрать в архив и вернуть без потери истории.',[['cycle','Мой цикл'],['review','Обзор целей','appGrowthTab'],['checkin','Моё состояние','appGrowthTab'],['archive','Архив']]],
      ['Используй ИИ как собеседника','Из раздела кнопка «ИИ» откроет редактируемый вопрос. Попроси предложить другое объяснение и одну проверку. Сначала прочитай предложение; записи меняются только после подтверждения.',[['assistant','Помощник'],['','Настройки','settings'],['','Списки','lists']]]
    ];
    var links=function(items){return '<div class="cycle-actions">'+items.map(function(item){return '<button class="btn2" type="button" data-a="'+(item[2]||'go')+'"'+(item[0]?' data-v="'+item[0]+'"':'')+'>'+item[1]+'</button>';}).join('')+'</div>';};
    return '<div class="top"><div><div class="date">Система целей</div><h1 class="dh">Как пользоваться</h1></div></div><p class="muted">Задачник помогает проверить, что работает в твоей жизни. Это не тест силы воли и не обещание изменить личность.</p><div class="cycle-grid">'+rows.map(function(r){return '<section class="cycle-stage"><h2>'+r[0]+'</h2><p>'+r[1]+'</p>'+links(r[2])+'</section>';}).join('')+'</div><div class="rulebox"><b>Кухня и аптечка: план не равен расходу</b><p>Готовка и списание запасов — только после факта. Неизвестное количество не считается нулём. Помощник не ставит диагноз, не назначает лечение и не предлагает компенсировать еду.</p></div><div class="rulebox"><b>Приватность</b><p>Личные отметки внутри проверки остаются в этом браузере. Итог можно отдельно сохранить в заметках. При обращении к помощнику приложения сообщение и доступный контекст отправляются выбранному ИИ-провайдеру. Не отправляй пароли, коды входа и ключи.</p></div>';
  }
  var FIELDS={
    tasks:'id owner title details list_id status prio due_date due_time deadline_date estimate_min recur recur_n recur_days rule remind_at remind_every remind_times subs done done_at archived_at sort created_at updated_at',
    lists:'id owner name color hidden sort created_at updated_at',
    habits:'id owner name icon color target days remind remind_at remind_every paused finished started_on sort created_at updated_at',
    task_log:'id user_id task_id list_id title day created_at task_done_at',
    notes:'id owner title body daily archived_at created_at updated_at',
    growth_goals:'id owner title aspiration domain life_area metric target_value current_value unit started_on due_day status note link_list_ids link_task_ids link_habit_ids created_at updated_at',
    goal_measurements:'id owner goal_id recorded_at metric unit current_value target_value previous_metric previous_unit previous_value previous_target',
    skill_sessions:'id owner goal_id skill_name day minutes focus result created_at',
    daily_checkins:'id owner day sleep_hours energy stress win obstacle next_step created_at updated_at',
    meals:'id owner title day at kind grams kcal protein fat carbs micros note planned task_id stock_item_id stock_qty stock_unit created_at',
    workouts:'id owner title day at kind minutes kcal note metrics exercises planned task_id created_at',
    body_log:'id owner day weight fat muscle waist note created_at',
    pantry:'id owner kind name qty unit expires stage created_at',
    cabinet:'id owner kind name form dosage active purpose qty unit expires nutrients instructions note created_at',
    intakes:'id owner item_id name day at units note stock_applied created_at',
    plans:'id owner kind item_id title units habit_id start_day end_day msgs topic created_at',
    labs:'id owner day title lab items note created_at',
    activity:'id owner day steps source note created_at updated_at',
    cooking_plans:'id owner title ingredients output_name output_qty output_unit output_kind output_expires note status output_pantry_id cooked_at revision created_at',
    cooking_results:'id owner plan_id ingredients output_pantry_id output created_at'
  };
  // Projection excludes unknown top-level fields. The recursive guard protects
  // structured user data against embedded metadata, private files and tokens.
  function safeValue(v,level){
    if(level>12)return null;
    if(typeof v==='string'&&/^(?:blob:|data:[^,]*;base64,|https?:\/\/\S+\/storage\/v1\/object\/sign\/)/i.test(v.trim()))return null;
    if(Array.isArray(v))return v.map(function(item){return safeValue(item,level+1);});
    if(!v||typeof v!=='object')return v;
    var obj=Object.create(null);
    Object.keys(v).forEach(function(k){
      var name=k.toLowerCase().replace(/[-_]/g,'');
      if(/^(?:__proto__|proto|constructor|prototype)$/i.test(k)||/(?:secret|token|password|credential|apikey|signedurl|authorization|servicekey|storagepath|fileid|filepath|photopath)/.test(name)||/^(?:ai|headers|attachment|attachments|files?|photos?|images?|audio|media|blob|raw)$/.test(name))return;
      obj[k]=safeValue(v[k],level+1);
    });return obj;
  }
  function project(table,row){
    var out={},keys=FIELDS[table].split(' ');
    keys.forEach(function(k){if(Object.hasOwn(row,k))out[k]=safeValue(row[k],0);});
    return out;
  }
  function own(rows,user,field){return (Array.isArray(rows)?rows:[]).filter(function(r){return r&&r[field||'owner']===user;});}
  function listIds(rows){return new Set(rows.map(function(r){return r.id;}));}
  function redactLink(row,field,ids){if(row[field]&&!ids.has(row[field]))row[field]=null;}
  function mustUser(user){if(!user||X.ME!==user)throw Error('Аккаунт изменился во время экспорта');}
  async function readPage(query,user,label){
    mustUser(user);
    var rows;
    try{rows=await X.q(query);}catch(e){mustUser(user);throw Error('Не удалось выгрузить раздел «'+label+'». Файл не создан. Попробуй ещё раз.');}
    mustUser(user);
    if(!Array.isArray(rows))throw Error('Не удалось проверить раздел «'+label+'». Файл не создан.');
    return rows;
  }
  async function ownerRows(table,user,label,field){
    var out=[],cursor=null;field=field||'owner';
    while(true){
      var limit=Math.min(PAGE,MAX_ROWS+1-out.length);
      var query=X.sb.from(table).select('*').eq(field,user).order('id',{ascending:true}).limit(limit);
      if(cursor!=null)query=query.gt('id',cursor);
      var rows=await readPage(query,user,label),next=rows.length&&rows[rows.length-1].id;
      if(rows.length&&(next==null||next===cursor))throw Error('Неполная выборка раздела «'+label+'». Файл не создан.');
      out=out.concat(own(rows,user,field));
      if(out.length>MAX_ROWS)return{rows:out.slice(0,MAX_ROWS),truncated:true};
      if(!rows.length)return{rows:out,truncated:false};
      cursor=next;
    }
  }
  async function relatedRows(table,field,ids,keys,selection,user,label){
    var out=[];
    for(var i=0;i<ids.length;i+=IDS_PER_REQUEST){
      var batch=ids.slice(i,i+IDS_PER_REQUEST),allowed=new Set(batch),offset=0;
      while(true){
        var limit=Math.min(PAGE,MAX_ROWS+1-out.length);
        var query=X.sb.from(table).select(selection).in(field,batch);
        keys.forEach(function(key){query=query.order(key,{ascending:true});});
        var rows=await readPage(query.range(offset,offset+limit-1),user,label);
        out=out.concat(rows.filter(function(r){return r&&allowed.has(r[field]);}));
        if(out.length>MAX_ROWS)return{rows:out.slice(0,MAX_ROWS),truncated:true};
        if(!rows.length)break;
        offset+=rows.length;
      }
    }
    return{rows:out,truncated:false};
  }
  function countOf(packet,rows,note){return{source:'server',count:rows.length,truncated:packet.truncated,note:note||undefined};}
  async function data(){
    var user=X.ME;mustUser(user);
    var D=X.D,H=window.HEALTH&&HEALTH.r&&HEALTH.r.H||{};
    var p=await Promise.all([
      ownerRows('tasks',user,'Задачи'),ownerRows('lists',user,'Списки'),ownerRows('habits',user,'Привычки'),
      ownerRows('task_log',user,'Дневник задач','user_id'),ownerRows('notes',user,'Заметки'),
      ownerRows('growth_goals',user,'Цели'),ownerRows('skill_sessions',user,'Практика'),ownerRows('daily_checkins',user,'Моё состояние')
    ]);
    mustUser(user);
    var allTasks=p[0].rows.map(function(r){return project('tasks',r);});
    var tasks=allTasks.filter(function(r){return !r.archived_at;}),archived=allTasks.filter(function(r){return !!r.archived_at;});
    var lists=p[1].rows.map(function(r){return project('lists',r);}),lIds=listIds(lists);
    allTasks.forEach(function(r){redactLink(r,'list_id',lIds);});
    var tIds=listIds(allTasks),habits=p[2].rows.map(function(r){return project('habits',r);}),hIds=listIds(habits);
    var logs=p[3].rows.filter(function(r){return tIds.has(r.task_id);}).map(function(r){var x=project('task_log',r);redactLink(x,'list_id',lIds);return x;});
    var rel=await Promise.all([
      relatedRows('habit_marks','habit_id',Array.from(hIds),['habit_id','day'],'habit_id,day,count',user,'Отметки привычек'),
      relatedRows('note_members','note_id',p[4].rows.map(function(n){return n.id;}),['note_id','user_id'],'note_id',user,'Доступ к заметкам')
    ]);
    mustUser(user);
    // Missing membership rows from a capped privacy check must not leak notes.
    if(rel[1].truncated)throw Error('Не удалось проверить доступ ко всем заметкам. Файл не создан.');
    var shared=new Set(rel[1].rows.map(function(r){return r.note_id;})),notes=p[4].rows.filter(function(r){return !shared.has(r.id);}).map(function(r){return project('notes',r);});
    var marks={};rel[0].rows.forEach(function(r){if(!marks[r.habit_id])marks[r.habit_id]={};marks[r.habit_id][r.day]=r.count;});
    var goals=p[5].rows.map(function(r){
      var x=project('growth_goals',r);
      x.link_list_ids=(Array.isArray(x.link_list_ids)?x.link_list_ids:[]).filter(function(id){return lIds.has(id);});
      x.link_task_ids=(Array.isArray(x.link_task_ids)?x.link_task_ids:[]).filter(function(id){return tIds.has(id);});
      x.link_habit_ids=(Array.isArray(x.link_habit_ids)?x.link_habit_ids:[]).filter(function(id){return hIds.has(id);});
      return x;
    }),gIds=listIds(goals);
    var sessions=p[6].rows.map(function(r){var x=project('skill_sessions',r);redactLink(x,'goal_id',gIds);return x;});
    var checkins=p[7].rows.map(function(r){return project('daily_checkins',r);});
    var profile=D.profiles.find(function(r){return r.id===user;})||{};
    var out={format:'zadachi-personal-records',version:2,exported_at:new Date().toISOString(),scope:'personal_records_without_media',
      coverage:{whole_account_backup:false,point_in_time:false,import_supported:false,binary_files:false,file_links:false,
        maximum_rows_per_server_dataset:MAX_ROWS,notes:'Постраничное чтение, не моментальный снимок. Дополнительные разделы могут быть неполными.',
        datasets:{tasks:countOf(p[0],allTasks),lists:countOf(p[1],lists),habits:countOf(p[2],habits),
          task_log:countOf(p[3],logs,'Только свои отметки тех личных задач, которые есть в выгрузке.'),
          habit_marks:countOf(rel[0],rel[0].rows,'Только привычки, включённые в выгрузку.'),
          notes:countOf(p[4],notes,'Только личные заметки без совместного доступа.'),
          growth_goals:countOf(p[5],goals),skill_sessions:countOf(p[6],sessions),daily_checkins:countOf(p[7],checkins)}},
      profile:{id:user,name:profile.name||''},tasks:tasks,archived_tasks:archived,lists:lists,habits:habits,habit_marks:marks,task_log:logs,notes:notes,
      growth:{goals:goals,skill_sessions:sessions,daily_checkins:checkins}};
    var c=out.coverage.datasets;
    function loaded(table,rows,ready){
      var found=ready?own(rows,user).map(function(r){return project(table,r);}):null;
      c[table]={source:ready?'loaded_only':'unavailable',complete:false,count:found?found.length:null};return found;
    }
    // Older servers have no measurement table. Never report an unavailable journal as empty.
    try{
      var history=await ownerRows('goal_measurements',user,'Замеры целей');
      var records=history.rows.map(function(r){var x=project('goal_measurements',r);redactLink(x,'goal_id',gIds);return x;});
      out.growth.goal_measurements=records;
      c.goal_measurements=countOf(history,records);
    }catch(e){
      mustUser(user);out.growth.goal_measurements=null;
      c.goal_measurements={source:'unavailable',complete:false,count:null};
    }
    out.meals=loaded('meals',H.meals,H.ok===true);out.workouts=loaded('workouts',H.workouts,H.ok===true);
    out.body_log=loaded('body_log',H.body,H.ok===true);out.pantry=loaded('pantry',H.pantry,H.ok===true);
    (out.meals||[]).concat(out.workouts||[]).forEach(function(r){redactLink(r,'task_id',tIds);});
    var well=window.WELL&&WELL.exportData?WELL.exportData():null;
    out.wellbeing=well?{cabinet:loaded('cabinet',well.cabinet,true),intakes:loaded('intakes',well.intakes,true),plans:loaded('plans',well.plans,true),labs:loaded('labs',well.labs,true)}:null;
    if(!well)c.wellbeing={source:'unavailable',complete:false};
    var act=window.ACTIVITY&&ACTIVITY.data?ACTIVITY.data():null;
    out.activity=loaded('activity',act&&act.logs,!!(act&&act.ok));
    out.inventory=null;
    if(window.INVENTORY&&INVENTORY.exportData){
      try{
        var inv=await INVENTORY.exportData();mustUser(user);
        out.inventory={};
        ['cooking_plans','cooking_results'].forEach(function(table){
          out.inventory[table]=own(inv[table],user).map(function(r){return project(table,r);});
          c[table]={source:'server',count:out.inventory[table].length,truncated:!!(inv.coverage&&inv.coverage[table]&&inv.coverage[table].truncated)};
        });
      }catch(e){mustUser(user);c.inventory={source:'unavailable',complete:false};}
    }else c.inventory={source:'unavailable',complete:false};
    out.browser_experiments=window.MIND&&MIND.exportData?safeValue(MIND.exportData().filter(function(row){return row&&gIds.has(row.goal_id);}),0):[];
    c.browser_experiments={source:'this_browser_only',complete:false,count:out.browser_experiments.length};
    mustUser(user);return out;
  }
  async function exportOwn(){
    if(exporting||!X.ME)return;var user=X.ME;exporting=true;X.renderSheet();
    try{
      var record=await data();mustUser(user);
      var json=JSON.stringify(record,null,2),name=X.T()+'_zadachi-records_v2.json',blob=new Blob([json],{type:'application/json'});
      if(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){
        var bytes=new Uint8Array(await blob.arrayBuffer()),s='';for(var i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));mustUser(user);
        await Capacitor.nativePromise('WidgetBridge','saveFile',{data:btoa(s),name:name,mime:'application/json'});X.toast('JSON сохранён в Загрузки/Задачи');
      }else{var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);X.toast('JSON подготовлен. Проверь загрузки браузера.');}
    }catch(e){X.err(e);}finally{exporting=false;X.renderSheet();}
  }
  X.A.appGrowthTab=function(v){X.closeSheet();X.A.go('growth');if(X.A.grTab)X.A.grTab(v);};X.A.exportOwnData=exportOwn;X.A.appGuide=function(){X.closeSheet();X.A.go('guide');};
  window.APPTOOLS={guide:guide,settings:settings,exportData:data};
})();
