/* Нативные уведомления для Android-обёртки (Capacitor). В браузере и PWA модуль ничего не делает. */
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  /* страница грузится с сайта, поэтому готовых оболочек плагинов нет: говорим с Android напрямую через мост Capacitor */
  function plug(name) {
    return new Proxy({}, { get: function (_, m) {
      if (m === 'then') return undefined;
      if (m === 'addListener') return function (ev, cb) { return Promise.resolve(C.addListener(name, ev, cb)); };
      return function (o) { return C.nativePromise(name, m, o || {}); };
    } });
  }
  if (!C.nativePromise) return;
  var LN = plug('LocalNotifications');
  var X = window.__app;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toMin(s) { var m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function at(day, min) { var p = day.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], Math.floor(min / 60), min % 60, 0); }
  function quiet(min) { var f = toMin(X.SET.quiet.from), t = toMin(X.SET.quiet.to); if (f === null || t === null || f === t) return false; return f < t ? (min >= f && min < t) : (min >= f || min < t); }
  var NAG_CAP = 6, DAYS = 3, MAX = 180;

  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) % 2000000000 + 1; }
  // Compatibility path only. Current APKs intercept native.js with native-sync.js.
  function habitStamp(h) {
    return JSON.stringify([h.remind, h.remind_at, h.remind_every, h.days, h.started_on, X.tgt(h)]);
  }
  function reminderTarget(ex) {
    if (!X.ME || ex.action_owner !== X.ME || ex.day !== X.T() || !ex.id) return null;
    if (ex.kind === 'task') {
      var task = X.findTask(ex.id);
      return task && !task.done && !task.archived_at && task.status !== 'archived' &&
        (task.action_revision || null) === ex.action_revision ? task : null;
    }
    if (ex.kind !== 'habit' || !Number.isInteger(ex.action_count) || ex.action_count < 0) return null;
    var well = window.WELL;
    var h = X.D.habits.concat(well?.habits?.() || []).find(function (x) { return x.id === ex.id; });
    if (!h || h.owner !== X.ME || h.paused || h.finished || h.started_on > ex.day || !X.sched(h, ex.day) ||
        habitStamp(h) !== ex.stamp || X.cnt(h, ex.day) !== ex.action_count || ex.action_count >= X.tgt(h)) return null;
    var plan = well?.plans?.().find(function (p) { return p.habit_id === h.id; });
    return plan && (plan.start_day > ex.day || plan.end_day && plan.end_day < ex.day) ? null : h;
  }
  function build() {
    var out = [], now = new Date(), today = X.T(), days = [];
    for (var i = 0; i < DAYS; i++) days.push(X.addDays(today, i));
    function push(key, when, title, body, type, extra) { if(type!=='MED'&&quiet(when.getHours()*60+when.getMinutes()))return; if (when.getTime() > now.getTime() + 5000) out.push({ id: hash(key), title: title, body: body, schedule: { at: when, allowWhileIdle: true }, actionTypeId: type, extra: Object.assign({},extra,{day:dayKey(when),action_owner:X.ME}), channelId: (extra && extra.ch) || 'tasks', smallIcon: 'ic_stat', group: type }); }
    X.D.tasks.forEach(function (t) {
      if (t.done || t.status === 'done' || t.status === 'archived') return;
      var title = t.title, ex = { kind: 'task', id: t.id, ch: 'tasks', action_revision: t.action_revision || null };
      if (!t.due_date) { days.forEach(function (d) { (t.remind_at || []).forEach(function (a) { var m = toMin(a); if (m !== null) push('t' + t.id + d + a, at(d, m), title, 'Напоминание', 'TASK', ex); }); }); return; }
      var base = toMin(t.due_time), e = +t.remind_every || 0, n = +t.remind_times || 0;
      days.forEach(function (d) {
        if (t.due_date === d) {
          if (base !== null) {
            push('t' + t.id + d + 'main', at(d, base), title, 'Время: ' + t.due_time, 'TASK', ex);
            if (e) for (var i = 1; i <= (n || NAG_CAP) && i <= NAG_CAP; i++) { var m = base + e * i; if (m < 1440 && !quiet(m)) push('t' + t.id + d + 'r' + i, at(d, m), title, 'Напоминаю ещё раз', 'TASK', ex); }
          }
          (t.remind_at || []).forEach(function (a) { var m = toMin(a); if (m !== null) push('t' + t.id + d + 'a' + a, at(d, m), title, 'Напоминание', 'TASK', ex); });
        }
      });
      if (t.due_date < today && e && !n) { var b = base === null ? 540 : base; for (var k = 1; k <= NAG_CAP; k++) { var mm = b + e * k; var nn = new Date(); var nm = nn.getHours() * 60 + nn.getMinutes(); var m2 = Math.ceil((nm + 1 - b) / e) * e + b + (k - 1) * e; if (m2 < 1440 && !quiet(m2)) push('t' + t.id + 'o' + k + today, at(today, m2), title, 'Просрочено', 'TASK', ex); } }
    });
    var habits = X.D.habits.slice(), plans = (window.WELL && WELL.plans && WELL.plans()) || [], pk = {};
    var pm = {},pr = {}; plans.forEach(function (p) { if (p.habit_id) { pk[p.habit_id] = p.kind; pm[p.habit_id] = (p.msgs || []).filter(Boolean);pr[p.habit_id]=p; } });
    if (window.WELL && WELL.habits) WELL.habits().forEach(function (h) { habits.push(h); });
    habits.forEach(function (h) {
      if (h.paused || h.finished) return;
      var times = [h.remind].concat(h.remind_at || []).filter(function (x) { return toMin(x) !== null; });
      if (!times.length) return;
      var kind = pk[h.id], msgs = pm[h.id] || [], head = kind === 'med' ? 'Пора принять' : kind === 'meal' ? 'Время поесть' : kind === 'workout' ? 'Время тренировки' : 'Привычка';
      var baseExtra = { kind: 'habit', id: h.id, stamp: habitStamp(h), ch: { med: 'meds', meal: 'meals', workout: 'workouts', nudge: 'support' }[kind] || 'habits' };
      days.forEach(function (d) {
        if(h.started_on&&d<h.started_on)return;var plan=pr[h.id];if(plan&&((plan.start_day&&d<plan.start_day)||(plan.end_day&&d>plan.end_day)))return;
        if (!X.sched(h, d)) return;
        if (X.cnt(h, d) >= X.tgt(h)) return;
        var ex = Object.assign({},baseExtra,{action_count:X.cnt(h,d)});
        var e = +h.remind_every || 0;
        times.forEach(function (a) {
          var m = toMin(a); if (kind === 'nudge') { var dn = Math.floor(at(d, 0).getTime() / 86400000), txt = msgs.length ? msgs[(dn + times.indexOf(a)) % msgs.length] : 'Ты на правильном пути. Сделай следующий маленький шаг.'; push('h' + h.id + d + a, at(d, m), h.name, txt, 'NUDGE', ex); return; } push('h' + h.id + d + a, at(d, m), h.name, head, kind === 'med' ? 'MED' : kind === 'nudge' ? 'NUDGE' : 'HABIT', ex);
          if (e && d === today) for (var i = 1; i <= NAG_CAP; i++) { var m3 = m + e * i; if (m3 < 1440 && !quiet(m3)) push('h' + h.id + d + a + 'r' + i, at(d, m3), h.name, head + ' · напоминаю ещё раз', kind === 'med' ? 'MED' : 'HABIT', ex); }
        });
      });
    });
    out.sort(function (a, b) { return a.schedule.at - b.schedule.at; });
    var seen = new Set();
    return out.filter(function (n) {
      var key = n.extra.kind + ':' + n.extra.id + ':' + (+n.schedule.at);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).slice(0, MAX);
  }

  /* виджет рабочего стола: дела на сегодня и просроченные + привычки на сегодня */
  var WB = plug('WidgetBridge'), wSig = '';
  function widgetData() {
    var today = X.T(), tasks = [], habits = [], cal = [];
    var WDN = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], MN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], WS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    function live(t) { return !(t.done || t.status === 'done' || t.status === 'archived'); }
    function tk(t, over) { var dn = !live(t); return { id: t.id, t: t.title, m: over && !dn ? 'просрочено' : (t.due_time || ''), o: !!over && !dn, d: dn, rec: !!(t.recur && t.recur !== 'none'), lid: t.list_id || null, k: (dn ? '2' : over ? '0' : '1') + (t.due_time || '99') }; }
    function doneToday(t) { if (!t.done || !t.done_at) return false; var d = new Date(t.done_at); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) === today; }
    X.D.tasks.forEach(function (t) { if (live(t)) { if (!t.due_date || t.due_date > today) return; tasks.push(tk(t, t.due_date < today)); } else if (doneToday(t)) tasks.push(tk(t, false)); });
    tasks.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    var hs = X.D.habits.slice(); if (window.WELL && WELL.habits) WELL.habits().forEach(function (h) { hs.push(h); });
    hs.forEach(function (h) { if (h.paused || h.finished || h.started_on > today || !X.sched(h, today)) return; habits.push({ id: h.id, t: h.name, m: h.remind || '', c: X.cnt(h, today), n: X.tgt(h) }); });
    for (var i = 0; i < 14; i++) {
      var day = X.addDays(today, i), its = [];
      X.D.tasks.forEach(function (t) { if (live(t) && t.due_date === day) its.push(tk(t, false)); });
      if (!its.length) continue;
      its.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
      var dd = new Date(day + 'T00:00:00');
      cal.push({ d: i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : WS[dd.getDay()] + ', ' + dd.getDate() + ' ' + MN[dd.getMonth()], items: its.slice(0, 20) });
    }
    var d = new Date();
    return { date: WDN[d.getDay()] + ', ' + d.getDate() + ' ' + MN[d.getMonth()], tasks: tasks.slice(0, 40), habits: habits.slice(0, 40), cal: cal };
  }  async function widgetSync() {
    if (!WB || !X.ME || !X.D.profiles.length) return;
    try { var j = JSON.stringify(widgetData()); if (j === wSig) return; await WB.update({ json: j }); wSig = j; } catch (e) { /* виджет не установлен или плагин недоступен */ }
  }

  function alarmSlot(ex,when){
    return JSON.stringify([ex.action_owner,ex.kind,ex.id,Math.floor(+when/60000)]);
  }
  function quietFor(ex,when){
    if(ex.kind==='habit'&&window.WELL?.plans?.().some(p=>p.habit_id===ex.id&&p.kind==='med'))return false;
    return quiet(when.getHours()*60+when.getMinutes());
  }
  function validSnooze(ex){
    if(!Number.isFinite(ex?.snoozeAt)||ex.snoozeAt<Date.now()-300000||!reminderTarget(ex))return false;
    var at=new Date(ex.snoozeAt);
    // Do not cancel an in-flight broadcast just as the minute turns.
    return dayKey(at)===ex.day&&!quietFor(ex,at)&&(ex.snoozeAt>Date.now()||!quietFor(ex,new Date()));
  }
  var lastSig = '', busy = false, snoozes=[];

  async function sync(force) {
    widgetSync();
    if (busy || !X.ME || !X.D.profiles.length) return;
    busy = true;
    try {
      var list = build(), sig = JSON.stringify(list.map(function (n) { return [n.id, +n.schedule.at, n.title,n.body,n.channelId,n.actionTypeId,n.extra]; }));
      await focusSync(list);
      if (ST.perm !== 'granted' || ST.permissionBusy || !force && sig === lastSig && snoozes.every(validSnooze)) return;
      var pend = await LN.getPending();
      // Pending extras survive a WebView restart. Keep valid +10 alarms registered
      // with Android; a regular alarm in the same minute takes precedence.
      var occupied=new Set(list.map(n=>alarmSlot(n.extra,n.schedule.at))),cancel=[],keep=[];
      for(var n of pend?.notifications||[]){
        var ex=n.extra,slot=ex&&alarmSlot(ex,ex.snoozeAt);
        if(validSnooze(ex)&&!occupied.has(slot)){
          keep.push(ex);occupied.add(slot);
        }else cancel.push({id:n.id});
      }
      if(cancel.length)await LN.cancel({notifications:cancel});
      snoozes=keep;
      if (list.length && !await scheduleAllowed(list, false)) return;
      lastSig = sig; ST.notif = 'ок, запланировано: ' + (list.length+keep.length);
    } catch (e) { ST.notif = 'ошибка: ' + (e && e.message || e); console.warn('native notifications', e); } finally { busy = false; }
  }

  /* состояние нативной части: показывается в Настройках, чтобы было видно, что работает */
  var ST = window.NATIVE = { widget: '…', notif: '…', back: '…', perm: '…', exact: '…', notificationControls: true, permissionBusy: false, refresh: function () { wSig = ''; return widgetSync(); } };
  function tmo(p, ms, name) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error(name + ': нет ответа')); }, ms); })]); }
  var accessRead = 0;
  async function checkAccess() {
    var seq = ++accessRead;
    var states = await Promise.all([
      Promise.resolve().then(function () { return tmo(LN.checkPermissions(), 5000, 'уведомления'); }).catch(function () { return null; }),
      Promise.resolve().then(function () { return tmo(LN.checkExactNotificationSetting(), 5000, 'точное время'); }).catch(function () { return null; })
    ]);
    if (seq !== accessRead) return null;
    var display = states[0]?.display || 'unknown', exact = states[1]?.exact_alarm || 'unknown';
    if (display !== ST.perm || exact !== ST.exact) {
      ST.perm = display; ST.exact = exact; lastSig = '';
      if (display !== 'granted') ST.notif = display === 'unknown' ? 'Не удалось проверить разрешение' : 'Не разрешены';
      focusRender();
    }
    return { display: display, exact: exact };
  }
  async function scheduleAllowed(list, fromSettings) {
    // Capacitor 8.3 can prompt from schedule() itself. Check POST permission
    // and explicitly opt out of exact alarms unless the OS already allows them.
    if (ST.permissionBusy && !fromSettings) return null;
    var access = await checkAccess();
    if (!access || access.display !== 'granted' || ST.permissionBusy && !fromSettings) return null;
    await LN.schedule({ notifications: list.map(function (n) {
      return Object.assign({}, n, { isExactNotification: access.exact === 'granted' });
    }) });
    return access;
  }
  function permissionAction(work) {
    return async function () {
      if (ST.permissionBusy) return;
      ST.permissionBusy = true; focusRender();
      try { await work(); }
      catch (e) { X.toast('Не удалось настроить уведомления Android. Попробуй ещё раз из настроек.'); }
      finally {
        await checkAccess();
        ST.permissionBusy = false; focusRender();
        sync(false);
      }
    };
  }
  async function askForNotifications() {
    var current = await checkAccess();
    if (current?.display !== 'granted') {
      await tmo(LN.requestPermissions(), 60000, 'разрешение уведомлений');
      current = await checkAccess();
    }
    return current?.display === 'granted';
  }
  /* Локальный добровольный режим: никакого автозапуска, грантов разрешений или отметок «выполнено». */
  var focusSig='',F={state:{supported:null,enabled:false,running:false,overlayGranted:false,notificationsGranted:false,pending:0,shownToday:0,maxPerDay:12,cooldownMinutes:10,timeoutSeconds:45,needsResume:false,lastError:''}};
  function focusRender(){if(X.UI.sheet&&X.UI.sheet.type==='settings')X.renderSheet();}
  F.status=async function(){try{F.state=await tmo(WB.getFocusStatus(),5000,'режим фокуса');}catch(e){F.state={supported:false,enabled:false,running:false,lastError:'Для этого режима установи APK версии 1.1.0 или новее.'};}focusRender();return F.state;};
  F.requestPermission=async function(){await WB.requestFocusPermission();return F.status();};
  F.requestNotifications=async function(){await WB.requestFocusNotifications();return F.status();};
  F.setEnabled=async function(enabled){F.state=await (enabled?WB.setFocusEnabled({enabled:true}):tmo(WB.setFocusEnabled({enabled:false}),8000,'режим фокуса'));focusSig='';if(enabled&&F.state.enabled)await sync(true);setTimeout(F.status,700);focusRender();return F.state;};
  F.test=async function(){await WB.testFocus();return F.status();};
  F.settingsHtml=function(){
    var s=F.state,esc=X.esc;
    if(s.supported===false)return '<div class="fields" style="padding:14px"><b>Настойчивые напоминания со свайпом</b><div class="gh">'+esc(s.lastError)+' Обновление доступно кнопкой «Скачать APK». Обычные уведомления продолжают работать.</div></div>';
    var state=s.running?'Режим работает':s.needsResume?'Android остановил режим — можно возобновить':s.enabled?'Режим включается…':'Выключен';
    return '<div class="fields" style="padding:14px;display:flex;flex-direction:column;gap:10px"><b>Настойчивые напоминания со свайпом</b><div class="gh">Добровольная пауза поверх приложений. Свайп означает «увидел», а не «выполнил». Есть «Убрать сейчас», отсрочка и отключение; системные и экстренные функции не блокируются.</div><div class="meta"><span>'+esc(state)+'</span><span>Показано сегодня: '+(s.shownToday||0)+' из 12</span><span>В очереди: '+(s.pending||0)+'</span></div><div class="gh">Не чаще раза в 10 минут, максимум 12 в день. Тихие часы соблюдаются. Экран сам исчезает через 45 секунд. Не показывается на экране блокировки и во время звонка. После перезапуска телефона или остановки Android режим надо включить заново. Huawei может ограничивать фоновую работу.</div>'+(s.lastError?'<div class="err">'+esc(s.lastError)+'</div>':'')+'<div class="chips">'+(!s.overlayGranted?'<button class="chip" data-a="nativeFocusPermission">Разрешить поверх приложений</button>':'')+(!s.notificationsGranted?'<button class="chip" data-a="nativeFocusNotifications">Настройки уведомлений Android</button>':'')+(s.running?'<button class="chip" data-a="nativeFocusDisable">Отключить режим</button>':'<button class="chip" data-a="nativeFocusEnable"'+(!s.overlayGranted||!s.notificationsGranted?' disabled':'')+'>'+(s.needsResume?'Возобновить':'Включить режим')+'</button>')+'<button class="chip" data-a="nativeFocusTest"'+(!s.enabled||!s.overlayGranted?' disabled':'')+'>Проверить экран</button><button class="chip" data-a="nativeFocusStatus">Проверить состояние</button></div><div class="gh">Расписание берётся из задач, привычек, питания, тренировок и Поддержки на ближайшие 3 дня. Лекарства не перекрывают экран. Чтобы обновить расписание, открывай приложение; обычные уведомления остаются резервом. Режим не является неотключаемой блокировкой телефона.</div></div>';
  };
  ST.focus=F;
  async function focusSync(list){
    if(F.state.supported===false)return;
    var entries=list.filter(function(n){return n.channelId!=='meds';}).map(function(n){return{key:n.id+':'+(+n.schedule.at),at:+n.schedule.at,title:n.title,body:n.body,kind:n.extra&&n.extra.kind,id:n.extra&&n.extra.id,channel:n.channelId};});
    var payload={entries:entries,quietFrom:toMin(X.SET.quiet.from),quietTo:toMin(X.SET.quiet.to)},sig=JSON.stringify(payload);if(sig===focusSig)return;
    try{F.state=await tmo(WB.syncFocusSchedule(payload),5000,'расписание фокуса');focusSig=sig;}catch(e){/* Старый APK продолжает пользоваться обычными уведомлениями. */}
  }
  function focusAction(fn){return async function(){try{await fn();}catch(e){X.toast(e&&e.message||'Не удалось изменить режим');}focusRender();};}
  X.A.nativeFocusStatus=focusAction(F.status);X.A.nativeFocusPermission=focusAction(F.requestPermission);X.A.nativeFocusNotifications=focusAction(F.requestNotifications);
  X.A.nativeFocusEnable=focusAction(function(){return F.setEnabled(true);});X.A.nativeFocusDisable=focusAction(function(){return F.setEnabled(false);});X.A.nativeFocusTest=focusAction(F.test);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)F.status();});
  F.status();
  async function widgetSync2() {
    if (!WB) { ST.widget = 'плагин виджета не найден'; return; }
    if (!X.ME || !X.D.profiles.length) return;
    try {
      var dd = widgetData(), ses = await X.sb.auth.getSession(), s = ses && ses.data && ses.data.session;
      if (s && s.access_token) dd.auth = { url: X.SUPA_URL, key: X.SUPA_KEY, token: s.access_token, uid: X.ME };
      var j = JSON.stringify(dd); if (j === wSig) return; await tmo(WB.update({ json: j }), 8000, 'виджет'); wSig = j; ST.widget = 'ок: дел ' + dd.tasks.length + ', привычек ' + dd.habits.length + (dd.auth ? ', отметки из виджета включены' : '');
    }
    catch (e) { ST.widget = 'ошибка: ' + (e && e.message || e); }
  }
  widgetSync = widgetSync2;

  /* жест «назад» (с края экрана) и системная кнопка: окно -> панель -> предыдущий экран -> свернуть */
  var hist = [], skipHist = false, go0 = X.A.go;
  X.A.go = function (v) { var prev = X.UI.view, r = go0.apply(this, arguments); if (!skipHist && X.UI.view !== prev) { hist.push(prev); if (hist.length > 30) hist.shift(); } return r; };
  X.A.nativeRefresh = async function () { await ST.refresh(); X.toast('Виджет: ' + ST.widget); if (X.UI.sheet) X.renderSheet(); };
  X.A.nativeAllowNotifications = permissionAction(async function () {
    X.toast(await askForNotifications() ? 'Уведомления разрешены.' : 'Уведомления не включены. Это не мешает пользоваться задачником.');
  });
  X.A.nativeExactAlarm = permissionAction(async function () {
    var access = await checkAccess();
    if (access?.display === 'granted' && access.exact === 'denied') await tmo(LN.changeExactNotificationSetting(), 60000, 'точное время');
  });
  X.A.nativeTest = permissionAction(async function () {
    if (!await askForNotifications()) { X.toast('Уведомления не включены. Проверь разрешение в настройках Android.'); return; }
    var access = await scheduleAllowed([{ id: hash('test' + Date.now()), title: 'Проверка', body: 'Уведомления работают', schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true }, channelId: 'tasks', smallIcon: 'ic_stat' }], true);
    if (access) X.toast(access.exact === 'granted' ? 'Пробное уведомление запланировано на ближайшие секунды.' : 'Пробное уведомление запланировано. Android может доставить его позже.');
  });
  function setupBack() {
    var APP = plug('App');
    function minimize() { if (APP.minimizeApp) APP.minimizeApp(); else if (APP.exitApp) APP.exitApp(); }
    APP.addListener('backButton', function () {
      var nav = window.SITENAV && window.SITENAV.back ? window.SITENAV.back() : null;
      if (nav === true) return;
      if (nav === false) { minimize(); return; }
      if (X.UI.sheet) { X.closeSheet(); return; }
      if (X.UI.sel) { X.UI.sel = null; X.render(); return; }
      if (hist.length) { var v = hist.pop(); skipHist = true; try { go0.call(X.A, v); } finally { skipHist = false; } return; }
      if (X.UI.view !== 'tasks') { skipHist = true; try { go0.call(X.A, 'tasks'); } finally { skipHist = false; } return; }
      minimize();
    });
    ST.back = 'ок';
  }
  try { setupBack(); } catch (e) { ST.back = 'ошибка: ' + (e && e.message || e); }

  /* действия, нажатые в виджете и не записанные им в базу (нет сети, повторяющаяся задача), и «открыть задачу» */
  var pulling = false, deferredWidget = null;
  function widgetBusy(){
    var field=document.activeElement;
    return document.hidden || X.UI.sheet || field?.isContentEditable ||
      field?.matches('textarea,select,input:not([type=button]):not([type=submit])');
  }
  async function pullPending() {
    if (pulling || !WB || !X.ME || !X.D.profiles.length || widgetBusy()) return;
    pulling = true;
    try {
      // takePending drains the Android queue. If typing began during the bridge
      // call, keep its result for the same owner instead of replacing the form.
      var owner=X.ME, saved=deferredWidget;
      deferredWidget=null;
      var r=saved?.owner===owner?saved:await tmo(WB.takePending(),5000,'виджет');
      var ops=r?.ops||[];
      if (!ops.length || X.ME!==owner) return;
      for (var i = 0; i < ops.length; i++) {
        if(widgetBusy()){deferredWidget={owner:owner,ops:ops.slice(i)};break;}
        var op = ops[i], t = X.findTask && X.findTask(op.id);
        if (op.type === 'done' || op.type === 'undo') {
          if (t && !X.UI.sheet) X.A.open(null, op.id);
          X.toast('Проверь задачу: старая команда виджета не учитывает изменения.');
        }
        else if (op.type === 'mark') {
          // Legacy queued marks have neither a day nor an expected count.
          if (!X.UI.sheet && X.D.habits.some(function (h) { return h.id === op.id && h.owner === X.ME; })) X.A.habOpen(null, op.id);
          X.toast('Проверь отметку в привычке: у старого действия нет даты.');
        }
        else if (op.type === 'open') {
          if (op.kind === 'task' && t) X.A.open(null, op.id);
          else if (op.kind === 'habit' && X.D.habits.some(function(h){return h.id===op.id&&h.owner===owner;})) X.A.habOpen(null, op.id);
          else if (op.kind === 'add') X.A.add();
        }
      }
      sync(true); widgetSync();
    } catch (e) { /* пропустим */ } finally { pulling = false; }
  }
  setInterval(function () { if (!document.hidden) pullPending(); }, 3000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pullPending(); });
  window.addEventListener('focus', pullPending);
  setTimeout(pullPending, 2500);

  async function init() {
    LN.addListener('localNotificationActionPerformed', async function (ev) {
      var ex = ev.notification && ev.notification.extra || {}, act = ev.actionId;
      for (var w = 0; w < 60 && !(X.ME && X.D.profiles.length); w++) await new Promise(function (r) { setTimeout(r, 500); });
      try {
        if (act !== 'done' && act !== 'snooze') return;
        var target = reminderTarget(ex);
        if (!target) { X.toast('Напоминание уже неактуально. Проверь запись в приложении.'); return; }
        if (act === 'snooze') {
          var later = new Date(Date.now() + 10 * 60000);
          if (dayKey(later) !== ex.day || quietFor(ex,later)) {
            X.toast('Через 10 минут начнётся новый день или будут тихие часы. Напоминание не отложено.');return;
          }
          var key=alarmSlot(ex,later);
          if(build().some(n=>alarmSlot(n.extra,n.schedule.at)===key)){
            X.toast('На это время уже есть напоминание. Второе не добавлено.');return;
          }
          var extra=Object.assign({},ex,{snoozeAt:+later});
          var ok=await scheduleAllowed([{ id: hash('snz'+key), title: ev.notification.title, body: 'Отложенное напоминание', schedule: { at: later, allowWhileIdle: true }, actionTypeId: ev.notification.actionTypeId, extra: extra, channelId: ex.ch || 'tasks', smallIcon: 'ic_stat' }], false);
          if(ok){snoozes.push(extra);lastSig='';}
          else X.toast('Не удалось подтвердить перенос напоминания.');
        } else if (act === 'done') {
          if (ex.kind === 'task') await X.completeTask(ex.id);
          else await X.setMark(target, ex.day, ex.action_count + 1, ex.action_count);
          sync(true);
        }
      } catch (e) { console.warn(e); }
    });
    /* каждый шаг со своим таймаутом: один зависший вызов не должен останавливать остальное */
    var CHS = [['tasks', 'Задачи', 'Напоминания о задачах и повторы'], ['habits', 'Привычки', 'Напоминания о привычках'], ['meds', 'Лекарства и БАДы', 'Время приёма'], ['meals', 'Питание', 'Приёмы пищи по плану'], ['workouts', 'Тренировки', 'Время тренировки'], ['support', 'Поддержка', 'Мотивационные напоминания']];
    try { try { await tmo(LN.deleteChannel({ id: 'zadachi' }), 5000, 'канал'); } catch (e) {}
      for (var ci = 0; ci < CHS.length; ci++) { try { await tmo(LN.createChannel({ id: CHS[ci][0], name: CHS[ci][1], description: CHS[ci][2], importance: CHS[ci][0] === 'support' ? 4 : 5, visibility: 1, vibration: true, lights: true }), 5000, 'канал'); } catch (e) {} } } catch (e) {}
    try { await tmo(LN.registerActionTypes({ types: [
        { id: 'TASK', actions: [{ id: 'done', title: 'Выполнено' }, { id: 'snooze', title: '+10 мин' }] },
        { id: 'HABIT', actions: [{ id: 'done', title: 'Отметить' }, { id: 'snooze', title: '+10 мин' }] },
        { id: 'NUDGE', actions: [{ id: 'done', title: 'Справился(ась)' }, { id: 'snooze', title: '+10 мин' }] },
        { id: 'MED', actions: [{ id: 'done', title: 'Принял(а)' }, { id: 'snooze', title: '+10 мин' }] }] }), 5000, 'кнопки'); } catch (e) { ST.notif = 'ошибка кнопок: ' + e.message; }
    await checkAccess();
    sync(true);
    setInterval(function () { sync(false); }, 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !ST.permissionBusy) checkAccess().then(function () { return sync(false); });
    });
  }
  /* виджет обновляем независимо от уведомлений */
  setInterval(function () { widgetSync(); }, 5000);
  setTimeout(function () { widgetSync(); }, 1500);
  init();
})();
