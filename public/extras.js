/* TODO extras: reminder planner, widget snapshot, AI tool layer. Classic script; uses globals from app.js. */
function tod(ms){return new Date(ms).toTimeString().slice(0,5)}
function atTime(d,hhmm){var p=hhmm.split(":"),x=dt(d);x.setHours(+p[0],+p[1],0,0);return x.getTime()}
function goalPausedOn(g,d){if(typeof isPausedOn=="function")return isPausedOn(g,d);if(g.paused&&(!g.pauseFrom||d>=g.pauseFrom)&&(!g.pauseUntil||d<=g.pauseUntil))return true;return Array.isArray(g.pauses)&&g.pauses.some(function(p){return d>=p.f&&d<=p.u})}
function prioPrefix(t){return t&&t.prio==2?"★ High priority · ":""}
function planReminders(H,nowMs){H=H||14;var out=[],t0=nowMs||Date.now(),s=S.set,rem=s.rem||"09:00",i,DEF="19:00";
 function quiet(h){if(!s.qh)return false;var n=mins(h),a=mins(s.qs),b=mins(s.qe);return a<=b?(n>=a&&n<b):(n>=a||n<b)}
 function add(key,title,body,ms,soft){if(ms<=t0+3000)return;if(soft&&quiet(tod(ms)))return;out.push({key:key,title:title,body:body,at:ms})}
 var today=ds(new Date(t0));
 function dayOff(n){return plus(n,today)}
 var okT=typeof activeCompTask=="function"?activeCompTask:function(){return true};
 for(i=0;i<H;i++){var day=dayOff(i);
  S.tasks.forEach(function(t){if(!okT(t))return;var pp=prioPrefix(t);if(t.remAt>t0&&!t.done&&i==0)add("tr:"+t.id,pp+t.t,(t.prio==2?"High priority reminder":t.prio==1?"Medium priority reminder":"Reminder"),t.remAt,false);if(!t.time)return;var due=t.rep?(matches(t,day)&&!(day==today&&t.hist.indexOf(day)>=0)):(t.date==day&&!t.done);if(due&&!(t.remAt>t0))add("t:"+t.id+":"+day,pp+t.t,(t.rem?"Reminder":"Starting now")+(t.prio==2?" · High priority":t.prio==1?" · Med priority":"")+(t.dur?" · "+t.dur+" min":""),atTime(day,t.time),false)});
  S.goals.forEach(function(g){if(!isHab(g)||goalPausedOn(g,day))return;var ex=!!g.time,when=g.time||DEF,sd=g.sched,dueDay=sd.t=="weekly"?(g.hist.indexOf(day)>=0?false:wkCount(g,day)<sd.n||i>0):schedAny(g,day);if(!dueDay)return;if(day==today&&g.hist.indexOf(day)>=0)return;add("h:"+g.id+":"+day,g.t,"Habit reminder · streak "+streak(g),atTime(day,when),!ex)});
  if(i<7){var tk=S.tasks.filter(function(t){return okT(t)&&(t.rep?matches(t,day):t.date==day)}).filter(function(t){return!(day==today&&isDone(t,day))}).length,hb=S.goals.filter(function(g){return isHab(g)&&!goalPausedOn(g,day)&&schedAny(g,day)&&!(day==today&&g.hist.indexOf(day)>=0)}).length,dl=0,end=plus(7,day);
   S.comps.forEach(function(c){if(c.status=="Won"||c.status=="Lost")return;c.ms.forEach(function(m){if(!m.done&&m.date>=day&&m.date<=end)dl++})});
   if(tk+hb+dl>0)add("dg:"+day,"Your day · "+fday(day),tk+" task"+(tk==1?"":"s")+" · "+hb+" habit"+(hb==1?"":"s")+" · "+dl+" deadline"+(dl==1?"":"s")+" this week",atTime(day,rem),true)}}
 S.comps.forEach(function(c){if(c.status=="Won"||c.status=="Lost")return;c.ms.forEach(function(m){if(m.done)return;[3,1,0].forEach(function(off){var day=plus(-off,m.date);if(day<today)return;add("m:"+m.id+":"+off,c.name,m.type+(off==0?" is due today":off==1?" is due tomorrow":" is due in 3 days"),atTime(day,rem),true)})})});
 S.goals.forEach(function(g){if(isHab(g)||progOf(g)>=100||!g.due||goalPausedOn(g,today))return;var n=days(g.due),d,end=plus(H-1,today),gWhen=g.time||rem,gSoft=!g.time;
  if(n<0){for(i=0;i<3;i++){var od=dayOff(i);if(!goalPausedOn(g,od))add("g:"+g.id+":od"+i,g.t,"Overdue · pick one small step today",atTime(od,gWhen),gSoft)}return}
  d=g.next>today?g.next:today;var c=cad(g),guard=0;while(d<=g.due&&d<=end&&guard++<40){if(!goalPausedOn(g,d))add("g:"+g.id+":"+d,g.t,"Time for a step · due "+fdate(g.due)+" ("+progOf(g)+"% done)",atTime(d,gWhen),gSoft);d=plus(c,d)}});
 out.sort(function(a,b){return a.at-b.at});var seen={};return out.filter(function(x){if(seen[x.key])return false;seen[x.key]=1;return true}).slice(0,120)}
function widgetSnapshot(){var okT=typeof activeCompTask=="function"?activeCompTask:function(){return true},out={v:1,gen:Date.now(),days:{},next:null},i;for(i=0;i<3;i++){var d=plus(i),allT=sortT(S.tasks.filter(function(t){return okT(t)&&(t.rep?matches(t,d):(t.date==d||(i==0&&t.date<d&&!t.done)))})),allH=S.goals.filter(function(g){return isHab(g)&&!goalPausedOn(g,d)&&(schedDue(g,d)||g.hist.indexOf(d)>=0)}),unT=[],dnT=[],unH=[],dnH=[];
 allT.forEach(function(t){var o={k:"t",id:t.id,x:t.t,tm:t.time||"",dn:isDone(t,d)?1:0,p:t.prio||0};if(o.dn)dnT.push(o);else unT.push(o)});
 allH.forEach(function(g){var o={k:"h",id:g.id,x:g.t,tm:g.time||"",dn:g.hist.indexOf(d)>=0?1:0,p:0};if(o.dn)dnH.push(o);else unH.push(o)});
 var items=unT.slice(0,12).concat(unH.slice(0,6),dnT,dnH).slice(0,18);
 items.forEach(function(x,idx){x.o=idx});
 out.days[d]={items:items}}
 if(typeof upcoming=="function"){var nx=upcoming(60)[0];if(nx&&nx.c&&nx.m)out.next={name:nx.c.name,type:nx.m.type,date:nx.m.date}}
 return JSON.stringify(out)}
function applyWidgetToggle(p){var d=p.date,k;
 if(p.k=="t"){var t=getT(p.id);if(!t)return false;if(isDone(t,d)==!!p.done)return false;
  if(t.rep){k=t.hist.indexOf(d);if(p.done&&k<0)t.hist.push(d);else if(!p.done&&k>=0)t.hist.splice(k,1)}
  else if(t.mid){var c=getC(t.cid),m=c&&c.ms.filter(function(x){return x.id==t.mid})[0];if(m)setMs(c,m,!!p.done);else t.done=!!p.done}
  else t.done=!!p.done;
  S.stats[d]=Math.max(0,(S.stats[d]||0)+(p.done?1:-1));return true}
 if(p.k=="h"){var g=getG(p.id);if(!g)return false;k=g.hist.indexOf(d);if(p.done&&k<0){g.hist.push(d);return true}if(!p.done&&k>=0){g.hist.splice(k,1);return true}}
 return false}
/* ---------- AI tool layer ---------- */
var AI_TOOLS=[
 {name:"add_task",description:"Add a task or short-term reminder to the user's day or a future day. For 'in X minutes/hours' use in_minutes; for recurring tasks set repeat.",parameters:{type:"object",properties:{title:{type:"string"},date:{type:"string",description:"YYYY-MM-DD, default today"},time:{type:"string",description:"HH:MM 24-hour"},in_minutes:{type:"integer",description:"Optional delay in minutes from now for short-term reminders (e.g. 5, 15, 60)"},is_reminder:{type:"boolean",description:"True when creating a timed reminder alert"},duration_min:{type:"integer"},repeat:{type:"string",enum:["","daily","weekdays","weekly"]},priority:{type:"string",enum:["normal","medium","high"]},link:{type:"string"}},required:["title"]}},
 {name:"add_goal",description:"Add a long-term goal, short-term goal (both need a deadline) or a daily habit.",parameters:{type:"object",properties:{title:{type:"string"},kind:{type:"string",enum:["long","short","daily"]},deadline:{type:"string",description:"YYYY-MM-DD, required for long and short goals"},schedule:{type:"string",enum:["daily","weekdays","w2","w3","w4","w5"],description:"For habits only"},reminder_time:{type:"string",description:"HH:MM, habits only"},effort_hours:{type:"number"},milestones:{type:"array",items:{type:"string"}}},required:["title","kind"]}},
 {name:"add_competition",description:"Track a competition, hackathon, contest or event with its key dates.",parameters:{type:"object",properties:{name:{type:"string"},kind:{type:"string",enum:["competition","event"]},organizer:{type:"string"},time:{type:"string",description:"HH:MM 24-hour"},location:{type:"string"},link:{type:"string"},status:{type:"string",enum:["Interested","Registered","In progress","Submitted"]},fee:{type:"string"},prize:{type:"string"},effort_hours:{type:"number"},milestones:{type:"array",items:{type:"object",properties:{type:{type:"string",enum:["Registration","Round","Submission","Result","Other","Event"]},date:{type:"string",description:"YYYY-MM-DD"}},required:["type","date"]}}},required:["name","milestones"]}},
 {name:"add_note",description:"Save a note.",parameters:{type:"object",properties:{title:{type:"string"},body:{type:"string"},tags:{type:"array",items:{type:"string"}}},required:["title"]}},
 {name:"complete_task",description:"Mark a task or habit as done for today, matching by words in its title.",parameters:{type:"object",properties:{query:{type:"string"}},required:["query"]}},
 {name:"schedule_task",description:"Change the date, time, duration, or priority of an existing task, matching by words in its title.",parameters:{type:"object",properties:{query:{type:"string"},date:{type:"string"},time:{type:"string"},duration_min:{type:"integer"},priority:{type:"string",enum:["normal","medium","high"]}},required:["query"]}}];
var RE_D=/^\d{4}-\d{2}-\d{2}$/,RE_T=/^([01]?\d|2[0-3]):[0-5]\d$/;
function okDate(s){return typeof s=="string"&&RE_D.test(s)&&dt(s).getTime()==dt(s).getTime()&&ds(dt(s))==s}
function okTime(s){return typeof s=="string"&&RE_T.test(s)?hm(mins(s)):""}
function words(s){return String(s||"").toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(function(w){return w.length>1})}
function findByText(q,list,key){var qw=words(q),best=null,bs=0;list.forEach(function(x){var tw=words(key(x)),sc=0;qw.forEach(function(w){if(tw.indexOf(w)>=0)sc+=2;else if(tw.some(function(t){return t.indexOf(w)==0||w.indexOf(t)==0}))sc+=1});if(sc>bs){bs=sc;best=x}});return bs>0?best:null}
function parseAiPrio(v){var s=String(v==null?"":v).trim().toLowerCase();return(s=="high"||s=="2"||s=="p1"||s=="urgent")?2:(s=="medium"||s=="med"||s=="1"||s=="p2")?1:0}
function aiNorm(c){var a=c.args||{},n=c.name;
 if(n=="add_task"){var t=String(a.title||"").trim();if(!t)return{err:"Missing title"};var inM=Math.max(0,Math.min(1440,parseInt(a.in_minutes)||0)),rDate=okDate(a.date)?a.date:td(),rTime=okTime(a.time),rAt=0,isR=!!(a.is_reminder||inM>0);if(inM>0){var tg=new Date(Date.now()+inM*60000);rDate=ds(tg);rTime=("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2);rAt=tg.getTime()}else if(isR&&rTime){var dt2=dt(rDate),tp2=rTime.split(":");dt2.setHours(+tp2[0],+tp2[1],0,0);rAt=dt2.getTime()}return{t:t,date:rDate,time:rTime,dur:Math.max(0,Math.min(1440,parseInt(a.duration_min)||0)),rep:["daily","weekdays","weekly"].indexOf(a.repeat)>=0?a.repeat:"",prio:parseAiPrio(a.priority),link:String(a.link||""),rem:isR?1:0,remAt:rAt,inMin:inM}}
 if(n=="add_goal"){var gt=String(a.title||"").trim(),k=["long","short","daily"].indexOf(a.kind)>=0?a.kind:"";if(!gt||!k)return{err:"Missing title or kind"};
  if(k=="daily")return{t:gt,kind:k,sch:["daily","weekdays","w2","w3","w4","w5"].indexOf(a.schedule)>=0?a.schedule:"daily",time:okTime(a.reminder_time),eff:0,ms:[]};
  if(!okDate(a.deadline)||days(a.deadline)<0)return{err:"A future deadline is needed"};return{t:gt,kind:k,due:a.deadline,eff:Math.max(0,parseFloat(a.effort_hours)||0),ms:(Array.isArray(a.milestones)?a.milestones:[]).map(String).filter(Boolean).slice(0,12)}}
 if(n=="add_competition"){var nm=String(a.name||"").trim();if(!nm)return{err:"Missing name"};var ms=(Array.isArray(a.milestones)?a.milestones:[]).filter(function(m){return m&&okDate(m.date)}).map(function(m){var ty=MT.filter(function(x){return x.toLowerCase()==String(m.type||"").toLowerCase()})[0]||"Other";return{type:ty,date:m.date}}).slice(0,10);if(!ms.length)return{err:"I need at least one valid date"};
  return{name:nm,kind:a.kind=="event"?"event":"competition",org:String(a.organizer||""),time:okTime(a.time),loc:String(a.location||""),link:String(a.link||""),status:ST.indexOf(a.status)>=0?a.status:"Interested",fee:String(a.fee||""),prize:String(a.prize||""),eff:Math.max(0,parseFloat(a.effort_hours)||0),ms:ms}}
 if(n=="add_note"){var nt=String(a.title||"").trim();if(!nt)return{err:"Missing title"};return{title:nt,body:String(a.body||""),tags:(Array.isArray(a.tags)?a.tags:[]).map(String).slice(0,6)}}
 if(n=="complete_task"){var d=td(),cand=todayTasks().filter(function(t){return!isDone(t,d)}),hb=S.goals.filter(function(g){return isHab(g)&&g.hist.indexOf(d)<0});var ft=findByText(a.query,cand,function(t){return t.t}),fh=findByText(a.query,hb,function(g){return g.t});if(!ft&&!fh)return{err:"No open task or habit matches “"+a.query+"”"};
  if(ft&&fh){return findByText(a.query,[ft,fh],function(x){return x.t})===ft?{task:ft}:{habit:fh}}return ft?{task:ft}:{habit:fh}}
 if(n=="schedule_task"){var okT=typeof activeCompTask=="function"?activeCompTask:function(){return true};var tk=findByText(a.query,S.tasks.filter(function(t){return okT(t)&&(t.rep||!t.done)}),function(t){return t.t});if(!tk)return{err:"No task matches “"+a.query+"”"};return{task:tk,date:okDate(a.date)?a.date:"",time:a.time===""?"":okTime(a.time),hasTime:a.time!==undefined,dur:a.duration_min==null?null:Math.max(0,parseInt(a.duration_min)||0),hasPrio:a.priority!==undefined,prio:parseAiPrio(a.priority)}}
 return{err:"Unknown action "+n}}
function aiDescribe(c){var x=aiNorm(c),n=c.name;if(x.err)return{ok:false,text:"Can’t do this one: "+x.err};
 if(n=="add_task")return{ok:true,text:(x.rem?"Set reminder “":"Add task “")+x.t+"” · "+(x.inMin?"in "+x.inMin+" min ("+x.time+")":(x.rep?"repeats "+x.rep+" from ":"")+fday(x.date)+(x.time?" · "+x.time:"")+(x.dur?" · "+x.dur+"m":""))+(x.prio==2?" · ★ High":x.prio==1?" · ◆ Med":"")};
 if(n=="add_goal")return{ok:true,text:x.kind=="daily"?"Add habit “"+x.t+"” · "+x.sch+(x.time?" at "+x.time:""):"Add "+x.kind+"-term goal “"+x.t+"” · due "+fdate(x.due)+(x.ms.length?" · "+x.ms.length+" milestones":"")};
 if(n=="add_competition")return{ok:true,text:"Track “"+x.name+"” · "+x.ms.map(function(m){return m.type+" "+fdate(m.date)}).join(", ")};
 if(n=="add_note")return{ok:true,text:"Save note “"+x.title+"”"};
 if(n=="complete_task")return{ok:true,text:"Mark done: “"+(x.task?x.task.t:x.habit.t)+"”"};
 if(n=="schedule_task")return{ok:true,text:"Change “"+x.task.t+"” → "+[x.date?fday(x.date):"",x.hasTime?(x.time||"no time"):"",x.dur!=null?x.dur+"m":"",x.hasPrio?(x.prio==2?"★ High":x.prio==1?"◆ Med":"Normal"):""].filter(Boolean).join(" · ")};
 return{ok:false,text:"Unknown action"}}
function aiExec(c){var x=aiNorm(c),n=c.name;if(x.err)return"Skipped: "+x.err;
 if(n=="add_task"){newTask({t:x.t,date:x.date,time:x.time,dur:x.dur,rep:x.rep,prio:x.prio||0,link:x.link,rem:x.rem||0,remAt:x.remAt||0});return(x.rem?"Set reminder “":"Added task “")+x.t+"”"}
 if(n=="add_goal"){var g;if(x.kind=="daily"){g=newGoal({t:x.t,kind:"daily",time:x.time});applySched(g,x.sch)}else{g=newGoal({t:x.t,kind:x.kind,due:x.due,eff:x.eff});x.ms.forEach(function(m){g.ms.push({id:uid(),t:m,done:false})});g.next=nextDate(g)}return"Added "+(x.kind=="daily"?"habit":"goal")+" “"+x.t+"”"}
 if(n=="add_competition"){var cc=newComp({name:x.name,kind:x.kind,org:x.org,time:x.time,loc:x.loc,link:x.link,status:x.status,fee:x.fee,prize:x.prize,eff:x.eff});x.ms.forEach(function(m){addMs(cc,m.type,m.date)});return"Added “"+x.name+"” with "+x.ms.length+" date"+(x.ms.length==1?"":"s")}
 if(n=="add_note"){var nn=mkNote(x.body);nn.title=x.title;nn.tags=x.tags;return"Saved note “"+x.title+"”"}
 if(n=="complete_task"){if(x.task){tickTask(x.task.id);return"Marked done: “"+x.task.t+"”"}var d=td();if(x.habit.hist.indexOf(d)<0)x.habit.hist.push(d);return"Marked done: “"+x.habit.t+"”"}
 if(n=="schedule_task"){var t=x.task;if(x.date&&!t.rep){if(typeof moveTaskDate=="function")moveTaskDate(t,x.date);else t.date=x.date}if(x.hasTime)t.time=x.time;if(x.dur!=null)t.dur=x.dur;if(x.hasPrio)t.prio=x.prio;if(t.mid&&x.date&&typeof moveTaskDate!="function"){var c2=getC(t.cid),m2=c2&&c2.ms.filter(function(q){return q.id==t.mid})[0];if(m2)moveMs(c2,m2,x.date)}if(t.rem&&t.date&&t.time&&typeof atTime=="function"){t.remAt=atTime(t.date,t.time);t.nf=0}return"Updated “"+t.t+"”"}
 return"Skipped"}
function aiContext(){var d=td(),n=new Date(),L=[];
 L.push("Today is "+n.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})+" ("+d+"), local time "+nowHM()+".");
 var tk=sortT(todayTasks());L.push("Today's tasks: "+(tk.map(function(t){return (t.prio==2?"[HIGH] ":t.prio==1?"[MED] ":"")+(t.time?t.time+" ":"")+t.t+(t.dur?" ("+t.dur+"m)":"")+(isDone(t,d)?" [done]":"")}).join("; ")||"none"));
 var up=[],i;for(i=1;i<=7;i++){var day=plus(i);S.tasks.forEach(function(t){if(!t.rep&&t.date==day&&!t.done)up.push(day+" "+(t.time||"")+" "+t.t)})}if(up.length)L.push("Upcoming tasks: "+up.slice(0,12).join("; "));
 L.push("Competitions: "+(S.comps.map(function(c){var m=nextMs(c);return c.name+" ["+c.status+"]"+(m?" next: "+m.type+" "+m.date:"")}).slice(0,10).join("; ")||"none"));
 L.push("Goals: "+(S.goals.filter(function(g){return!isHab(g)}).map(function(g){return g.t+" ("+progOf(g)+"%, due "+g.due+")"}).slice(0,8).join("; ")||"none"));
 L.push("Habits: "+(S.goals.filter(isHab).map(function(g){return g.t+" (streak "+streak(g)+(g.hist.indexOf(d)>=0?", done today":"")+")"}).slice(0,8).join("; ")||"none"));return L.join("\n")}
