/* Дата плана совместима с прежним календарём; дедлайн только информирует. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.DAYPLAN=factory();
})(globalThis,function(){
  'use strict';
  var MAX_DAY=1440;
  function minutes(value, min){
    if(value==null||String(value).trim()==='')return null;
    var n=Number(value);
    return Number.isInteger(n)&&n>=min&&n<=MAX_DAY?n:null;
  }
  function priority(t){
    var n=Number(t.prio);
    return Number.isInteger(n)&&n>=1&&n<=3?n:0;
  }
  function score(t,day){return t.deadline_date&&t.deadline_date<=day?1:0;}
  function byDeadline(a,b,rank){return a.deadline_date.localeCompare(b.deadline_date)||rank(a,b);}
  function compare(a,b,day,focus,stage){
    return score(b,day)-score(a,day)||priority(b)-priority(a)
      ||String(a.due_time||'99').localeCompare(String(b.due_time||'99'))
      ||String(a.deadline_date||'9').localeCompare(String(b.deadline_date||'9'))
      ||Number(focus.has(b.id))-Number(focus.has(a.id))
      ||Number(stage.has(b.id))-Number(stage.has(a.id))
      ||String(a.created_at||'').localeCompare(String(b.created_at||''))
      ||String(a.id).localeCompare(String(b.id));
  }
  function firstIncomplete(t){
    return (t.subs||[]).find(function(s){return !s.done&&String(s.t||'').trim();})||null;
  }
  function build(tasks,day,limits,focusIds,nowMinutes,stageIds){
    var focus=new Set(focusIds||[]),stage=new Set(stageIds||[]);
    var rank=function(a,b){return compare(a,b,day,focus,stage);};
    var open=tasks.filter(function(t){return !t.done;});
    var planned=open.filter(function(t){return t.due_date===day;}).sort(rank);
    var deadlines=open.filter(function(t){return t.deadline_date&&t.deadline_date<=day&&t.due_date!==day;})
      .sort(function(a,b){return byDeadline(a,b,rank);});
    var carry=open.filter(function(t){return t.due_date&&t.due_date<day&&deadlines.indexOf(t)<0;}).sort(rank);
    var available=minutes(limits&&limits.available,0);
    var rest=minutes(limits&&limits.rest,0)||0;
    var capacity=available===null?null:Math.max(0,available-rest);
    var known=0,unknown=0;
    planned.forEach(function(t){var n=minutes(t.estimate_min,1);if(n===null)unknown++;else known+=n;});
    var overload=capacity!==null&&known>capacity;
    var deadline=planned.filter(function(t){return score(t,day);}).concat(deadlines)
      .sort(function(a,b){return byDeadline(a,b,rank);})[0]||null;
    var next=deadline||planned[0]||null;
    var nextReason=deadline?'deadline':next?'planned':'empty';
    var windowMin=minutes(nowMinutes,1);
    var budget=windowMin===null?capacity:capacity===null?windowMin:Math.min(capacity,windowMin);
    if(capacity===0){next=null;nextReason='rest';}
    else if(next&&budget!==null&&(minutes(next.estimate_min,1)>budget||windowMin!==null&&minutes(next.estimate_min,1)===null)){
      // Do not suggest a smaller optional task in place of a hard deadline.
      // If nothing has a known fit, an unestimated step is possible, not a promise.
      var smaller=deadline?null:(planned.find(function(t){var n=minutes(t.estimate_min,1);return n!==null&&n<=budget;})
        ||planned.find(function(t){return minutes(t.estimate_min,1)===null;}));
      if(smaller) {
        next=smaller;
        if(windowMin!==null&&minutes(next.estimate_min,1)===null)nextReason='review';
      }
      else nextReason='review';
    }
    return {planned:planned,deadlines:deadlines,carry:carry,next:next,nextReason:nextReason,hasDeadline:!!deadline,
      done:tasks.filter(function(t){return t.done&&t.due_date===day;}).sort(rank),
      budget:budget,known:known,unknown:unknown,available:available,rest:rest,capacity:capacity,overload:overload};
  }
  function match(t,query){
    function norm(x){return String(x||'').toLocaleLowerCase('ru').replace(/ё/g,'е');}
    var text=norm([t.title,t.details].concat((t.subs||[]).map(function(s){return s.t;})).join(' '));
    return norm(query).trim().split(/\s+/).every(function(word){return text.includes(word);});
  }
  return {minutes:minutes,priority:priority,firstIncomplete:firstIncomplete,build:build,match:match};
});
