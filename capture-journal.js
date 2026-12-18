/* Browser-local receipts for task captures with an unconfirmed response. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.TASKCAPTURE = factory(root);
})(typeof window === 'object' ? window : globalThis, function (platform) {
  'use strict';

  var DB = 'zadachi-task-capture-v1', STORE = 'entries', INDEX = 'byOwner';
  var LOCAL_PREFIX = 'zadachi-task-capture-v1:';
  var LEGACY_PREFIX = 'zadachi-quick-pending:';
  var UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  var connection;

  function uuid(value) {
    if (typeof value !== 'string' || !UUID.test(value)) throw new TypeError('Expected a capture UUID.');
    return value.toLowerCase();
  }

  function entrySnapshot(entry) {
    var row = entry && entry.record;
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        typeof row.title !== 'string' || !row.title.trim() ||
        (entry.source !== 'quick' && entry.source !== 'editor') ||
        typeof entry.text !== 'string' || !Number.isSafeInteger(entry.createdAt) || entry.createdAt < 0) {
      throw new TypeError('Invalid task capture receipt.');
    }
    uuid(row.id);
    // Freeze the captured payload before an asynchronous database open. Callers pass a JSON task row.
    var record = typeof platform.structuredClone === 'function'
      ? platform.structuredClone(row) : JSON.parse(JSON.stringify(row));
    var saved = { source: entry.source, text: entry.text, record: record, createdAt: entry.createdAt };
    if(entry.batchId)saved.batchId=uuid(entry.batchId);
    if(entry.personalList===true&&record.list_id)saved.personalList=true;
    return saved;
  }

  function database(api) {
    if (connection && connection.api === api) return connection.promise;
    var state = { api: api };
    connection = state;
    state.promise = new Promise(function (resolve, reject) {
      var req = api.open(DB, 1), blocked = false;
      req.onupgradeneeded = function () {
        var db = req.result;
        if (blocked) { req.transaction.abort(); return; }
        db.createObjectStore(STORE, { keyPath: ['owner', 'id'] }).createIndex(INDEX, 'owner');
      };
      req.onblocked = function () { blocked = true; reject(new Error('Task capture database is blocked.')); };
      req.onerror = function () { reject(req.error || new Error('Task capture database could not open.')); };
      req.onsuccess = function () {
        var db = req.result;
        if (blocked) { db.close(); return; }
        db.onversionchange = function () { if (connection === state) connection = null; db.close(); };
        db.onclose = function () { if (connection === state) connection = null; };
        resolve(db);
      };
    }).catch(function (error) {
      if (connection === state) connection = null;
      throw error;
    });
    return state.promise;
  }

  function transaction(api, mode, run) {
    return database(api).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = mode === 'readwrite'
          ? db.transaction(STORE, mode, { durability: 'strict' }) : db.transaction(STORE, mode);
        var value, failure;
        tx.oncomplete = function () { resolve(value); };
        tx.onabort = function () { reject(failure || tx.error || new Error('Task capture transaction was aborted.')); };
        function abort(error) {
          failure = error;
          try { tx.abort(); } catch (_) { reject(error); }
        }
        function observe(req, receive) {
          req.onsuccess = function () { try { receive(req.result); } catch (error) { abort(error); } };
        }
        try { run(tx.objectStore(STORE), observe, function (result) { value = result; }); }
        catch (error) { abort(error); }
      });
    });
  }

  function apiOrNull() {
    // An existing but unavailable IDB must fail closed instead of creating a second journal.
    var api = platform.indexedDB;
    return api == null ? null : api;
  }

  function localKey(owner, id) { return LOCAL_PREFIX + owner + ':' + id; }

  function localSerial(key, work) {
    var locks = platform.navigator && platform.navigator.locks;
    return locks && typeof locks.request === 'function' ? locks.request(key, work) : work();
  }

  function putLocal(storage, key, entry) {
    var old = storage.getItem(key);
    if (old !== null) return JSON.parse(old);
    storage.setItem(key, JSON.stringify(entry));
    return entry;
  }

  async function putEntry(api, owner, entry) {
    var id = uuid(entry.record.id);
    if (api !== null) return transaction(api, 'readwrite', function (store, observe, result) {
      observe(store.get([owner, id]), function (previous) {
        if (previous) { result(previous.entry); return; }
        observe(store.add({ owner: owner, id: id, entry: entry }), function () { result(entry); });
      });
    });
    var key = localKey(owner, id);
    return localSerial(key, function () {
      return putLocal(platform.localStorage, key, entry);
    });
  }

  async function copyLegacy(api, owner, entry) {
    var id = uuid(entry.record.id), marker = 'legacy:' + id;
    if (api !== null) return transaction(api, 'readwrite', function (store, observe) {
      observe(store.get([owner, marker]), function (copied) {
        if (copied) return;
        observe(store.get([owner, id]), function (previous) {
          if (!previous) store.add({ owner: owner, id: id, entry: entry });
          // Keep the marker after receipt acknowledgement in case old storage could not be cleared.
          store.add({ owner: owner, id: marker });
        });
      });
    });
    var key = localKey(owner, id), markKey = localKey(owner, marker);
    return localSerial(key, function () {
      var storage = platform.localStorage;
      if (storage.getItem(markKey) !== null) return;
      putLocal(storage, key, entry);
      storage.setItem(markKey, '1');
    });
  }

  async function importLegacy(api, owner) {
    var key = LEGACY_PREFIX + owner, storage, raw, receipt;
    try {
      storage = platform.localStorage;
      raw = storage.getItem(key);
      if (raw === null) return;
      var legacy = JSON.parse(raw);
      receipt = entrySnapshot({ source: 'quick', text: legacy.text, record: legacy.record, createdAt: Date.now() });
    } catch (_) { return; }
    await copyLegacy(api, owner, receipt);
    // Finish copying before attempting to remove. A crash or competing list() can safely replay this UUID.
    try { if (storage.getItem(key) === raw) storage.removeItem(key); } catch (_) {}
  }

  async function list(owner) {
    owner = uuid(owner);
    var api = apiOrNull(), entries;
    await importLegacy(api, owner);
    if (api !== null) {
      entries = await transaction(api, 'readonly', function (store, observe, result) {
        observe(store.index(INDEX).getAll(owner), function (rows) {
          result(rows.map(function (row) { return row.entry; }).filter(Boolean));
        });
      });
    } else {
      var storage = platform.localStorage, prefix = LOCAL_PREFIX + owner + ':', keys = [];
      for (var i = 0; i < storage.length; i++) {
        var key = storage.key(i);
        if (key && key.indexOf(prefix) === 0 && UUID.test(key.slice(prefix.length))) keys.push(key);
      }
      entries = keys.map(function (key) { return JSON.parse(storage.getItem(key)); }).filter(Boolean);
    }
    return entries.sort(function (a, b) { return a.createdAt - b.createdAt || a.record.id.localeCompare(b.record.id); });
  }

  async function put(owner, entry) {
    return putEntry(apiOrNull(), uuid(owner), entrySnapshot(entry));
  }

  async function remove(owner, id) {
    owner = uuid(owner);
    id = uuid(id);
    var api = apiOrNull();
    if (api !== null) return transaction(api, 'readwrite', function (store) { store.delete([owner, id]); });
    var key = localKey(owner, id);
    await localSerial(key, function () { platform.localStorage.removeItem(key); });
  }

  function planKey(owner,id) { return 'zadachi-'+id+':'+owner; }
  function legacyPlan(owner,id) {
    try { return JSON.parse(platform.localStorage.getItem(planKey(owner,id)) || 'null'); }
    catch (e) { if(id==='calendar-plans')throw e;return null; }
  }
  async function readPlan(owner,id) {
    owner=uuid(owner);
    var api=apiOrNull();
    if(api===null)return legacyPlan(owner,id);
    var row=await transaction(api,'readonly',function(store,observe,result){observe(store.get([owner,id]),result);});
    return row?row.plan:legacyPlan(owner,id);
  }
  function getPlan(owner){return readPlan(owner,'day-plan');}
  function calendarBook(value){
    if(value===null)return {};
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Unreadable calendar plans');
    return value;
  }
  async function getCalendarPlans(owner){return calendarBook(await readPlan(owner,'calendar-plans'));}
  function samePlan(a,b) {
    return a===b||!!a&&!!b&&a.day===b.day&&a.available===b.available&&a.rest===b.rest;
  }
  async function writePlan(owner,plan,expected,guarded,day) {
    owner=uuid(owner);
    var id=day?'calendar-plans':'day-plan',api=apiOrNull(),key=planKey(owner,id);
    function mirror(value) {
      if(value===null)platform.localStorage.removeItem(key);
      else platform.localStorage.setItem(key,JSON.stringify(value));
    }
    function verdict(current) {
      if(!day)return guarded&&!samePlan(current,expected)?{applied:false,plan:current}:{applied:true,plan:plan};
      // Compare only the edited date. Preserve other tabs' changes to other days.
      var book=calendarBook(current),previous=book[day]||null;
      if(!samePlan(previous,expected))return {applied:false,plan:book};
      var next={...book};
      // Keep that date on the same guarded record after a clear, even after midnight.
      next[day]=plan;
      return {applied:true,plan:next};
    }
    return localSerial(key,async function(){
      if(api===null){
        var local=verdict(legacyPlan(owner,id));
        if(local.applied)mirror(local.plan);
        return local;
      }
      var outcome=await transaction(api,'readwrite',function(store,observe,result){
        observe(store.get([owner,id]),function(row){
          var next=verdict(row?row.plan:legacyPlan(owner,id));
          if(next.applied)store.put({owner:owner,id:id,plan:next.plan});
          result(next);
        });
      });
      // Keep reading old local data possible after a rollback. A committed null
      // is authoritative even if removing its legacy mirror fails.
      if(outcome.applied)try{mirror(outcome.plan);}catch(e){}
      return outcome;
    });
  }
  async function setPlan(owner,plan) { await writePlan(owner,plan,null,false); }
  function updatePlan(owner,plan,expected) { return writePlan(owner,plan,expected,true); }

  function updateCalendarPlan(owner,day,plan,expected){
    if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||
      plan!==null&&(!plan||plan.day!==day||!Number.isInteger(plan.available)||!Number.isInteger(plan.rest)||
      plan.rest<0||plan.rest>plan.available||plan.available>1440))throw new TypeError('Invalid day budget');
    return writePlan(owner,plan,expected,true,day);
  }

  function draftKey(owner,kind){return (kind==='quick'?'zadachi-quick-text-v1:':'zadachi-draft-')+owner;}
  function safeTaskDraft(value){return value&&value.type==='task-edit'&&!value.id?value:null;}
  function legacyDrafts(owner){
    var drafts={quick:'',draft:null};
    try{drafts.quick=platform.localStorage.getItem(draftKey(owner,'quick'))||'';}catch(e){}
    try{drafts.draft=safeTaskDraft(JSON.parse(platform.localStorage.getItem(draftKey(owner,'task'))||'null'));}catch(e){}
    return drafts;
  }
  async function getDrafts(owner){
    owner=uuid(owner);
    var api=apiOrNull(),drafts=legacyDrafts(owner);
    if(api===null)return drafts;
    return transaction(api,'readonly',function(store,observe,result){
      result(drafts);
      observe(store.get([owner,'draft-quick']),function(row){if(row)drafts.quick=typeof row.value==='string'?row.value:'';});
      observe(store.get([owner,'draft-task']),function(row){if(row)drafts.draft=safeTaskDraft(row.value);});
    });
  }
  // Consume the exact draft once. No request goes out until all receipts are durable.
  async function queueQuick(owner,source,entries,remainder){
    if(remainder===undefined)remainder='';
    if(typeof remainder!=='string')throw new Error('Invalid remaining draft');
    owner=uuid(owner);
    var rows=entries.map(entrySnapshot),api=apiOrNull(),key=draftKey(owner,'quick');
    if(!source.trim()||!rows.length||new Set(rows.map(function(r){return r.record.id;})).size!==rows.length||
      rows.some(function(r){return r.source!=='quick'||r.record.owner!==owner;}))throw new Error('Invalid quick list');
    return localSerial(key,async function(){
      var storage;
      if(api!==null){
        var saved=await transaction(api,'readwrite',function(store,observe,result){
          observe(store.get([owner,'draft-quick']),function(row){
            if((row?row.value:legacyDrafts(owner).quick)!==source){result(false);return;}
            rows.forEach(function(r){store.add({owner:owner,id:r.record.id,entry:r});});
            store.put({owner:owner,id:'draft-quick',value:remainder});result(true);
          });
        });
        if(saved)try{storage=platform.localStorage;if(storage.getItem(key)===source){if(remainder)storage.setItem(key,remainder);else storage.removeItem(key);}}catch(ignore){}
        return saved;
      }
      storage=platform.localStorage;
      if(storage.getItem(key)!==source)return false;
      var added=[];
      try{
        rows.forEach(function(r){
          var k=localKey(owner,r.record.id);
          if(storage.getItem(k)!==null)throw new Error('Existing receipt');
          storage.setItem(k,JSON.stringify(r));added.push(k);
        });
        if(storage.getItem(key)!==source)throw new Error('Draft changed');
        if(remainder)storage.setItem(key,remainder);else storage.removeItem(key);
        return true;
      }catch(error){
        added.forEach(function(k){storage.removeItem(k);});throw error;
      }
    });
  }
  function matchesDraft(kind,previous,guard){
    if(!guard)return true;
    if(kind==='quick')return guard.exact?previous===guard.source:String(previous||'').trim()===guard.source;
    return !!previous&&(guard.newId?previous._newId===guard.newId:previous._draftToken===guard.token);
  }
  async function setDraft(owner,kind,value,guard){
    owner=uuid(owner);
    if(kind!=='quick'&&kind!=='task')throw new Error('Unknown task draft slot.');
    var data=kind==='quick'?String(value||''):safeTaskDraft(value)&&JSON.parse(JSON.stringify(value));
    var api=apiOrNull();
    // Keep an explicit empty record so an older localStorage value cannot reappear.
    // Conditional cleanup must not erase a replacement draft from another tab.
    var slot='draft-'+kind,legacy=function(){var d=legacyDrafts(owner);return kind==='quick'?d.quick:d.draft;};
    if(api!==null){
      var written=await transaction(api,'readwrite',function(store,observe,result){
        function put(){store.put({owner:owner,id:slot,value:data});result(true);}
        if(!guard){put();return;}
        observe(store.get([owner,slot]),function(row){
          if(matchesDraft(kind,row?row.value:legacy(),guard))put();else result(false);
        });
      });
      if(!written)return false;
    }else if(guard&&!matchesDraft(kind,legacy(),guard))return false;
    try{
      if(data)platform.localStorage.setItem(draftKey(owner,kind),kind==='quick'?data:JSON.stringify(data));
      else platform.localStorage.removeItem(draftKey(owner,kind));
    }catch(error){if(api===null)throw error;}
    return true;
  }
  function replaceQuick(owner,source,value){
    return setDraft(owner,'quick',value,{source:source,exact:true});
  }

  return Object.freeze({replaceQuick:replaceQuick,queueSelected:queueQuick,queueQuick:queueQuick,list:list,put:put,remove:remove,getPlan:getPlan,setPlan:setPlan,updatePlan:updatePlan,getCalendarPlans:getCalendarPlans,updateCalendarPlan:updateCalendarPlan,getDrafts:getDrafts,setDraft:setDraft});
});
