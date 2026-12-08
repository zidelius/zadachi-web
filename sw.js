/* Service worker «Задачи»: показывает напоминания и обрабатывает кнопки в уведомлениях */
var PUSH_URL = 'https://avegfmaiutxryomjzoch.supabase.co/functions/v1/push';
var API_KEY = 'sb_publishable_LQAG5aiqmzc2BOfcgW1YEA_bIeMB9Ut';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function notificationData(data) {
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

async function endpointKey(endpoint) {
  var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return btoa(String.fromCharCode.apply(null, new Uint8Array(digest)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function browserPushPaused() {
  // Shared with the page; the key is local and scoped to this registration.
  // If the local state can't be read, don't display or act on a private push.
  try {
    var key = new URL('__zadachi_push_paused__', self.registration.scope).href;
    return !!await caches.match(key, { cacheName: 'zadachi-push-session-v1' });
  } catch (e) { return true; }
}

/* Старый Edge не присылает метку. Даже для него нужна действующая подписка. */
async function activeEndpoint(data, expected) {
  try {
    var manager = self.registration.pushManager;
    var sub = manager && await manager.getSubscription();
    var endpoint = sub && sub.endpoint;
    if (typeof endpoint !== 'string' || !endpoint || (expected && expected !== endpoint)) return null;
    if (!Object.prototype.hasOwnProperty.call(data, 'endpoint_key'))
      return await browserPushPaused() ? null : endpoint;
    if (typeof data.endpoint_key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.endpoint_key)
        || data.endpoint_key !== await endpointKey(endpoint)) return null;
    // Подписка могла смениться за время вычисления хэша.
    var current = await manager.getSubscription();
    return current && current.endpoint === endpoint && !await browserPushPaused() ? endpoint : null;
  } catch (e) { return null; }
}

function expired(d) {
  return typeof d.expires_at === 'number' && Date.now() >= d.expires_at;
}

async function showNewPush(d, tag) {
  var data = notificationData(d.data);
  var endpoint = await activeEndpoint(data);
  if (!endpoint || expired(d)) return;
  if (tag && data.endpoint_key && typeof data.token === 'string' && data.token &&
      typeof self.registration.getNotifications === 'function') {
    try {
      var shown = await self.registration.getNotifications({ tag: tag });
      if (shown.some(function (n) {
        var old = notificationData(n.data);
        return n.tag === tag && old.token === data.token && old.endpoint_key === data.endpoint_key;
      })) return;
    } catch (e) { /* Don't lose a fresh reminder if the platform can't list notifications. */ }
    if (!await activeEndpoint(data, endpoint) || expired(d)) return;
  }
  return self.registration.showNotification(d.title || 'Задачи', {
    body: d.body || '',
    tag: tag,
    renotify: !!tag,
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: data,
    actions: d.actions || [],
    requireInteraction: !!d.sticky
  });
}

var showing = new Map();
async function showPush(d) {
  var tag = typeof d.tag === 'string' && d.tag ? d.tag : undefined;
  if (!tag) return showNewPush(d, tag);
  // Serialize one notification tag: concurrent deliveries must not both see an empty list.
  // Other reminders remain independent; visible notifications survive a worker restart.
  var previous = showing.get(tag) || Promise.resolve();
  var current = previous.catch(function () {}).then(function () { return showNewPush(d, tag); });
  showing.set(tag, current);
  try { await current; }
  finally { if (showing.get(tag) === current) showing.delete(tag); }
}

self.addEventListener('push', function (e) {
  var d;
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Задачи', body: e.data ? e.data.text() : '' }; }
  d = notificationData(d);
  if (!expired(d)) e.waitUntil(showPush(d));
});

/* Не затрагивать соседние сайты на общем origin GitHub Pages. */
function appWindows() {
  var scope = new URL(self.registration.scope);
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    return cs.filter(function (c) {
      try { var u = new URL(c.url); return u.origin === scope.origin && u.pathname.indexOf(scope.pathname) === 0; }
      catch (e) { return false; }
    });
  });
}

/* Сообщить открытым окнам приложения, что данные изменились */
function tellClients(msg) {
  return appWindows().then(function (cs) {
    cs.forEach(function (c) { c.postMessage(msg); });
  });
}

/* Открыть задачу или привычку, если она ещё доступна. */
function openApp(d, endpoint) {
  var taskId = typeof d.task_id === 'string' ? d.task_id : null;
  var habitId = !taskId && typeof d.habit_id === 'string' ? d.habit_id : null;
  var url = new URL('./', self.registration.scope);
  if (taskId) url.searchParams.set('task', taskId);
  if (habitId) url.searchParams.set('habit', habitId);
  return appWindows().then(async function (cs) {
    if (!await activeEndpoint(d, endpoint)) return;
    for (var i = 0; i < cs.length; i++) {
      if ('focus' in cs[i]) { cs[i].postMessage({ open: taskId, openHabit: habitId, refresh: true }); return cs[i].focus(); }
    }
    return self.clients.openWindow(url.href);
  });
}

/* Короткое уведомление с результатом нажатия кнопки */
async function notifyResult(ok, text, d, endpoint) {
  var key;
  try { key = d.endpoint_key || await endpointKey(endpoint); } catch (e) { return; }
  var data = { task_id: d.task_id || null, habit_id: d.habit_id || null, result: true, endpoint_key: key };
  if (!await activeEndpoint(data, endpoint)) return;
  return self.registration.showNotification(ok ? 'Готово ✓' : 'Не получилось', {
    body: text,
    tag: d.tag || ('result-' + (d.task_id || d.habit_id || '')),
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    silent: ok,
    data: data
  });
}

async function handleClick(n, d, action) {
  var endpoint = await activeEndpoint(d);
  if (!endpoint) return;
  // Нажатие на само уведомление — открыть приложение.
  if (!action || !d.token) return openApp(d, endpoint);

  var hint = d.task_id ? ' Нажмите, чтобы открыть задачу.' : d.habit_id ? ' Нажмите, чтобы открыть привычку.' : ' Нажмите, чтобы открыть приложение.';
  try {
    var r = await fetch(PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: API_KEY },
      body: JSON.stringify({ action: 'act', token: d.token, act: action })
    });
    var j = await r.json().catch(function () { return null; });
    if (!await activeEndpoint(d, endpoint)) return;
    var ok = r.ok && j && j.ok === true && !j.error;
    var reason = r.status < 500 && j && typeof j.error === 'string' && j.error && j.error.length <= 160
      ? j.error.replace(/[.!?]+$/, '') : 'Не удалось подтвердить действие';
    var label = (n.actions || []).filter(function (a) { return a.action === action; }).map(function (a) { return a.title; })[0] || '';
    await tellClients({ refresh: true });
    return notifyResult(!!ok, ok ? (label ? label + ': ' : '') + (n.title || 'напоминание') : reason + '.' + hint, d, endpoint);
  } catch (e) {
    return notifyResult(false, 'Нет ответа от сервера. Проверьте, сохранилось ли действие.' + hint, d, endpoint);
  }
}

self.addEventListener('notificationclick', function (e) {
  var n = e.notification;
  n.close();
  e.waitUntil(handleClick(n, notificationData(n.data), e.action));
});
