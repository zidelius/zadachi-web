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
  // A step can fit now without the entire task fitting. Workload and appointments
  // always use the task estimate, never the sum of steps.
  function stepMinutes(step){
    return typeof step?.estimate_min==='number'?minutes(step.estimate_min,1):null;
  }
  function stepFacts(rows){
    if(!Array.isArray(rows))return null;
    var sum=0,unknown=0;
    for(var step of rows){
      if(step?.done)continue;
      var n=stepMinutes(step);
      if(n)sum+=n;else unknown++;
    }
    return sum?{known:sum,unknown:unknown,total:!unknown&&sum<=MAX_DAY?sum:null}:null;
  }
  // Reject a fit contradicted by the remaining work, without changing the saved estimate.
  function understated(t){
    if(t.done||t.recur&&t.recur!=='none')return false;
    var n=minutes(t.estimate_min,1);
    return n!==null&&stepFacts(t.subs)?.known>n;
  }
  function actionMinutes(t){
    return stepMinutes(firstIncomplete(t))??minutes(t.estimate_min,1);
  }
  // A missing duration establishes a start only, never an assumed meeting length.
  function toMinutes(s){return Number(s.slice(0,2))*60+Number(s.slice(3,5));}
  function firstOverlap(planned,now,groups){
    var slots=[];
    planned.forEach(function(task){
      if(!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(task.due_time||''))return;
      var start=toMinutes(task.due_time),length=minutes(task.estimate_min,1);
      if(length?start+length<=now:start<now)return;
      slots.push({task:task,start:start,end:length?start+length:null});
    });
    slots.sort(function(a,b){return a.start-b.start;});
    // Keep the furthest end in the current group: a long task can span several short ones.
    var prior=null,hit=null,group=null;
    for(var i=0;i<slots.length;i++){
      var slot=slots[i];
      if(prior&&(prior.start===slot.start||prior.end>slot.start)){
        var end=prior.end&&slot.end?Math.min(prior.end,slot.end):null;
        var until=end===null?slot.start+1:end;
        if(!hit)hit={first:prior.task,second:slot.task,sameStart:prior.start===slot.start,
          minutes:end===null?null:end-slot.start,until:until};
        if(!groups)return hit;
        hit.until=Math.min(hit.until,until);
        if(!group){group=[prior.task];groups.push(group);}
        group.push(slot.task);
        if((slot.end||slot.start)>(prior.end||prior.start))prior=slot;
      }else{prior=slot;group=null;}
    }
    return hit;
  }
  function workload(planned,limits){
    var available=minutes(limits&&limits.available,0);
    var rest=minutes(limits&&limits.rest,0)||0;
    var capacity=available===null?null:Math.max(0,available-rest);
    var known=0,unknown=0;
    planned.forEach(function(t){var n=minutes(t.estimate_min,1);if(n===null)unknown++;else known+=n;});
    return {known:known,unknown:unknown,available:available,rest:rest,capacity:capacity};
  }
  // A prior plan is not completion. Do not book it twice; surface the assumption.
  function plannedEarlier(t,day,today){
    return !!today&&day>today&&t.deadline_date===day&&t.due_date>=today&&t.due_date<day;
  }
  function budgetPreview(tasks,day,today,limits){
    var planned=[],outside=[],earlier=0;
    tasks.forEach(function(t){
      if(t.done||t.archived_at)return;
      if(t.due_date===day)planned.push(t);
      else if(plannedEarlier(t,day,today))earlier++;
      else if(t.deadline_date&&(day===today?t.deadline_date<=today:t.deadline_date===day))outside.push(t);
    });
    return {plan:workload(planned,limits),outside:workload(outside,null),outsideRows:outside,earlier:earlier};
  }
  function build(tasks,day,limits,focusIds,nowMinutes,stageIds,clock,chosenId){
    var focus=new Set(focusIds||[]),stage=new Set(stageIds||[]);
    var rank=function(a,b){return compare(a,b,day,focus,stage);};
    var open=tasks.filter(function(t){return !t.done;});
    var planned=open.filter(function(t){return t.due_date===day;}).sort(rank);
    var deadlines=open.filter(function(t){return t.deadline_date&&t.deadline_date<=day&&t.due_date!==day;})
      .sort(function(a,b){return byDeadline(a,b,rank);});
    var carry=open.filter(function(t){return t.due_date&&t.due_date<day&&deadlines.indexOf(t)<0;}).sort(rank);
    var load=workload(planned,limits),known=load.known,unknown=load.unknown;
    var available=load.available,rest=load.rest,capacity=load.capacity;
    var overload=capacity!==null&&known>capacity;
    var due=planned.filter(function(t){return score(t,day);}).concat(deadlines)
      .sort(function(a,b){return byDeadline(a,b,rank);});
    // A clock time is a plan, not a deadline. Keep the whole plan visible.
    var future=function(t){return !!clock&&t.due_date===day&&/^(?:[01]\d|2[0-3]):[0-5]\d/.test(t.due_time||'')&&t.due_time.slice(0,5)>clock;};
    var later=planned.filter(future).sort(function(a,b){return a.due_time.localeCompare(b.due_time)||rank(a,b);});
    var deadline=due.find(function(t){return !future(t);});
    var laterDeadline=due.find(future);
    var ready=planned.filter(function(t){return !future(t);});
    var remaining=function(t){return toMinutes(t.due_time)+(minutes(t.estimate_min,1)||1)-toMinutes(clock);};
    var appointed=clock&&ready.find(function(t){return t.due_time&&remaining(t)>0;});
    var chosen=chosenId&&ready.find(function(t){return t.id===chosenId;});
    var next=chosen||deadline||appointed||ready[0]||later[0]||null;
    var alsoDue=chosen&&due.find(function(t){return t!==chosen&&!future(t);});
    var alsoNow=chosen&&appointed!==chosen&&appointed!==alsoDue?appointed:null;
    var nextReason=chosen?'chosen':deadline?'deadline':next?'planned':'empty';
    var windowMin=minutes(nowMinutes,1);
    var budget=windowMin===null?capacity:capacity===null?windowMin:Math.min(capacity,windowMin);
    var gap=later.length?toMinutes(later[0].due_time)-toMinutes(clock):null;
    var timeBound=gap!==null&&next&&!future(next)&&(budget===null||gap<budget);
    if(timeBound)budget=gap;
    var constrained=windowMin!==null||gap!==null;
    var preferred=next;
    if(capacity===0){next=null;nextReason='rest';}
    else if(next&&!future(next)&&budget!==null&&(actionMinutes(next)>budget||constrained&&actionMinutes(next)===null)){
      // Do not suggest a smaller optional task in place of a hard deadline.
      // If nothing has a known fit, an unestimated step is possible, not a promise.
      var smaller=chosen||deadline||appointed?null:(ready.find(function(t){var n=actionMinutes(t);return n!==null&&n<=budget;})
        ||ready.find(function(t){return actionMinutes(t)===null;}));
      if(smaller) {
        next=smaller;
        if(constrained&&actionMinutes(next)===null)nextReason='review';
      }
      else nextReason='review';
    }
    if(next&&future(next))nextReason='later';
    // Refresh only when the chosen task stops fitting or the displayed budget changes.
    var refreshIn=gap;
    if(gap!==null&&next&&!future(next)){
      var estimate=actionMinutes(next);
      if(nextReason==='review'||windowMin!==null||stepMinutes(firstIncomplete(next))!==null)refreshIn=Math.max(1,gap-budget+1);
      else if(estimate!==null)refreshIn=Math.min(gap,Math.max(1,gap-estimate+1));
    }
    if(appointed&&(!deadline||chosen))refreshIn=Math.min(refreshIn??MAX_DAY,remaining(appointed));
    var overlapGroups=[],overlap=clock?firstOverlap(planned,toMinutes(clock),overlapGroups):null;
    if(overlap)refreshIn=Math.min(refreshIn??MAX_DAY,overlap.until-toMinutes(clock));
    var at=refreshIn===null?null:toMinutes(clock)+refreshIn;
    var refreshAt=at===null||at>=MAX_DAY?null:String(Math.floor(at/60)).padStart(2,'0')+':'+String(at%60).padStart(2,'0');
    return {alsoDue:next&&alsoDue||null,alsoNow:next&&alsoNow||null,overlap:overlap,overlapGroups:overlapGroups,pickedToFit:!!next&&next!==preferred&&actionMinutes(next)!==null,laterDeadline:laterDeadline,refreshAt:refreshAt,timeBound:!!timeBound,upcoming:later[0]||null,future:!!next&&future(next),planned:planned,deadlines:deadlines,carry:carry,next:next,nextReason:nextReason,hasDeadline:due.length>0,
      done:tasks.filter(function(t){return t.done&&t.due_date===day;}).sort(rank),
      budget:budget,known:known,unknown:unknown,available:available,rest:rest,capacity:capacity,overload:overload};
  }
  // A move changes the plan only. Do not copy today's budget onto later days.
  // A budget is evidence for a suggestion, not a promise of free time.
  function deadlineFit(task,others,day,limits,clock,report,today){
    function reject(code){if(typeof report==='function')report(code);return null;}
    if(!limits||!minutes(task.estimate_min,1))return null;
    var start=clock?toMinutes(clock):0,earlier=0,items=others.filter(function(t){return !t.done&&!t.archived_at&&t.id!==task.id;});
    if(items.some(function(t){
      if(plannedEarlier(t,day,today)){earlier++;return false;}
      return t.due_date!==day&&(t.deadline_date===day||(clock||day===today)&&t.deadline_date&&t.deadline_date<day);
    }))return null;
    var plan=items.filter(function(t){return t.due_date===day;}).concat(task);
    var load=workload(plan,limits);
    if(plan.some(understated))return reject('steps');
    if(load.capacity===null||load.unknown||load.known>load.capacity)return null;
    if(load.known+load.rest>MAX_DAY-start)return reject('end');
    var fixed=plan.filter(function(t){return t.due_time;});
    if(fixed.some(function(t){
      return !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(t.due_time)||
        toMinutes(t.due_time)<start||toMinutes(t.due_time)+Number(t.estimate_min)>MAX_DAY;
    }))return reject('clock');
    if(firstOverlap(fixed,0))return reject('overlap');
    // Each untimed task needs its own space. A shared largest gap is not
    // sufficient. Best fit is conservative: never suggest a day without a packing.
    var cursor=start,gaps=[];
    fixed.sort(function(a,b){return toMinutes(a.due_time)-toMinutes(b.due_time);}).forEach(function(t){
      var at=toMinutes(t.due_time);if(at>cursor)gaps.push(at-cursor);cursor=at+Number(t.estimate_min);
    });
    if(cursor<MAX_DAY)gaps.push(MAX_DAY-cursor);
    var flexible=plan.filter(function(t){return !t.due_time;}).map(function(t){return Number(t.estimate_min);});
    flexible.sort(function(a,b){return b-a;});
    for(var i=0;i<flexible.length;i++){
      var best=-1;
      for(var j=0;j<gaps.length;j++){
        if(gaps[j]>=flexible[i]&&(best<0||gaps[j]<gaps[best]))best=j;
      }
      if(best<0)return reject('gaps');
      gaps[best]-=flexible[i];
    }
    var fit={day:day,known:load.known,capacity:load.capacity,rest:load.rest};
    if(earlier)fit.earlier=earlier;
    return fit;
  }
  // Only a later start on the same day. A start without an end bounds the search.
  function laterSlot(task,others,clock,until,quiet){
    var length=minutes(task.estimate_min,1),day=task.due_date;
    if(!length||!task.due_time||!clock||understated(task))return null;
    var start=Math.max(toMinutes(task.due_time)+1,toMinutes(clock)+1);
    var end=until?toMinutes(until):MAX_DAY,occupied=[];
    others.forEach(function(t){
      if(t.id===task.id||t.done||t.due_date!==day||!t.due_time)return;
      var at=toMinutes(t.due_time),n=minutes(t.estimate_min,1);
      if(!Number.isInteger(at)||at<0||at>=MAX_DAY){end=0;return;}
      if(understated(t)){end=Math.min(end,at);return;}
      if(n===null){if(at>=toMinutes(clock))end=Math.min(end,at);return;}
      occupied.push([at,at+n]);
    });
    if(quiet&&quiet.from&&quiet.to&&quiet.from!==quiet.to){
      var a=toMinutes(quiet.from),b=toMinutes(quiet.to);
      if(a<b)occupied.push([a,b]);else occupied.push([0,b],[a,MAX_DAY]);
    }
    occupied.sort(function(a,b){return a[0]-b[0];});
    for(var range of occupied){
      if(start+length<=range[0])break;
      start=Math.max(start,range[1]);
    }
    return start+length<=end?start:null;
  }
  function moveImpact(task,others,day,limits){
    var siblings=others.filter(function(t){return !t.done&&t.id!==task.id&&t.due_date===day;});
    var moved=Object.assign({},task,{due_date:day});
    var p=workload(task.done?siblings:siblings.concat(moved),limits);
    var conflict=null;
    if(task.due_time){
      // An unrelated pair earlier that day must not mask this task's own collision.
      for(var i=0;i<siblings.length;i++){
        var other=siblings[i];
        if(!other.due_time)continue;
        var pair=firstOverlap([moved,other],0);
        if(pair&&(!conflict||pair.sameStart)){conflict=pair;if(pair.sameStart)break;}
      }
    }
    return {known:p.known,unknown:p.unknown,capacity:p.capacity,conflict:conflict};
  }
  function match(t,query){
    function norm(x){return String(x||'').toLocaleLowerCase('ru').replace(/ё/g,'е');}
    var text=norm([t.title,t.details].concat((t.subs||[]).map(function(s){return s.t;})).join(' '));
    return norm(query).trim().split(/\s+/).every(function(word){return text.includes(word);});
  }
  return {manualChoice:true,stepFacts:stepFacts,stepMinutes:stepMinutes,actionMinutes:actionMinutes,minutes:minutes,priority:priority,firstIncomplete:firstIncomplete,build:build,budgetPreview:budgetPreview,moveImpact:moveImpact,laterSlot:laterSlot,deadlineFit:deadlineFit,match:match};
});
