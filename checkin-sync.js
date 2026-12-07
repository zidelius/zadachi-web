/* Partial, conditional updates for daily observations; personal text stays in request bodies. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CHECKINSYNC=factory();
})(globalThis,function(){
  'use strict';
  var fields=Object.freeze(['sleep_hours','energy','stress','win','obstacle','next_step']);
  var columns='id,owner,day,updated_at,'+fields.join(',');
  function value(key,input){
    if(fields.indexOf(key)<3)return input==null||input===''?null:Number(input);
    return String(input==null?'':input).trim().slice(0,1000);
  }
  function valid(key,v){
    if(fields.indexOf(key)>=3)return typeof v==='string';
    return v===null||(key==='sleep_hours'?Number.isFinite(v)&&v>=0&&v<=24:Number.isInteger(v)&&v>=1&&v<=5);
  }
  function hasObservation(row){
    return fields.some(function(k){var v=value(k,row[k]);return typeof v==='number'?Number.isFinite(v):!!v?.trim();});
  }
  function assertSession(isCurrent){
    if(!isCurrent()){var e=new Error('The active check-in session changed.');e.code='checkin_session';throw e;}
  }
  async function reply(request,isCurrent){
    var r=await request;
    assertSession(isCurrent);
    if(r.error)throw r.error;
    return r.data;
  }
  function checked(row,owner,day){
    if(row&&(row.owner!==owner||row.day!==day||!row.id))throw new Error('Unconfirmed check-in identity.');
    return row;
  }
  function byDay(sb,owner,day){return sb.from('daily_checkins').select(columns).eq('owner',owner).eq('day',day).maybeSingle();}
  async function read(sb,owner,day,isCurrent){
    assertSession(isCurrent);
    return checked(await reply(byDay(sb,owner,day),isCurrent),owner,day);
  }
  function latestValue(row,key){return value(key,row?row[key]:null);}
  function nextRevision(old){
    var n=Date.parse(old);
    return new Date(Math.max(Date.now(),Number.isFinite(n)?n+1:0)).toISOString();
  }
  async function save(sb,owner,day,desired,base,isCurrent){
    var keys=fields.filter(function(k){return Object.hasOwn(desired,k);});
    if(!keys.length)return {status:'empty'};
    for(var attempt=0;attempt<3;attempt++){
      var row=await read(sb,owner,day,isCurrent);
      var changed=keys.filter(function(k){return latestValue(row,k)!==desired[k];});
      if(!changed.length)return {status:'confirmed',row:row};
      var conflicts=changed.filter(function(k){return latestValue(row,k)!==base[k];});
      if(conflicts.length)return {status:'conflict',row:row,fields:conflicts};
      var patch={updated_at:nextRevision(row&&row.updated_at)};
      changed.forEach(function(k){patch[k]=desired[k];});
      assertSession(isCurrent);
      try{
        var saved;
        if(row){
          var query=sb.from('daily_checkins').update(patch).eq('id',row.id).eq('owner',owner).eq('day',day);
          query=row.updated_at==null?query.is('updated_at',null):query.eq('updated_at',row.updated_at);
          saved=await reply(query.select(columns).maybeSingle(),isCurrent);
          if(!saved)continue; // Another write won after our read; re-evaluate the exact fields.
        }else{
          saved=await reply(sb.from('daily_checkins').insert(Object.assign(patch,{owner:owner,day:day})).select(columns).single(),isCurrent);
        }
        saved=checked(saved,owner,day);
        if(saved&&keys.every(function(k){return latestValue(saved,k)===desired[k];}))return {status:'saved',row:saved};
      }catch(error){
        assertSession(isCurrent);
        if(!row&&error?.code==='23505')continue; // Two clients created this day; merge only non-conflicting fields.
        try{
          var confirmed=await read(sb,owner,day,isCurrent);
          if(confirmed&&keys.every(function(k){return latestValue(confirmed,k)===desired[k];}))return {status:'confirmed',row:confirmed};
        }catch(e){assertSession(isCurrent);}
        // A transport failure can come after commit. Never blindly write twice.
      }
      return {status:'unconfirmed'};
    }
    return {status:'unconfirmed'};
  }
  return Object.freeze({fields:fields,value:value,valid:valid,hasObservation:hasObservation,read:read,save:save});
});
