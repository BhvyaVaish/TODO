var SC={"Interested":"#8A5E3C","Registered":"#4E6B4D","In progress":"#A87408","Submitted":"#2E7D77","Result awaited":"#D4461F","Won":"#3E7D3A","Lost":"#8F6A66"};
var TINTS=["#F3D9A4","#C9DDB8","#E3CDB4","#F4F1DC","#B9D1A8","#E8C7B8"],ROT=[-1.6,1.1,-.6,1.8,-1.2,.7],GR=["#789575","#A9C48F","#5E7F52","#8A9A4B","#C9DDB8","#4E6B4D"];
var G1='fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
function lf(n,f){return `<path d="M0 0Q${n/2} ${-n*.3} ${n} 0Q${n/2} ${n*.3} 0 0Z" fill="${f}"/><path d="M0 0L${n*.8} 0"/>`}
function branch(w,c){var L=[[168,1,34],[140,-1,32],[112,1,28],[86,-1,26],[60,1,22],[38,-1,18]],n=c==null?6:c;return `<svg viewBox="0 0 120 200" width="${w}" ${G1}><path d="M60 198C58 150 66 100 60 8"/>${L.slice(0,Math.min(6,n)).map(function(l,k){return `<g transform="translate(60 ${l[0]}) rotate(${l[1]>0?-38:-142})">${lf(l[2],GR[k])}</g>`}).join("")}${n>6?`<g transform="translate(60 10)">${[0,1,2,3,4].map(function(k){return `<circle cx="${Math.cos(k*1.2566)*6}" cy="${Math.sin(k*1.2566)*6}" r="4.5" fill="#E0502F"/>`}).join("")}<circle r="3.2" fill="#E9B93B"/></g>`:""}</svg>`}
function fern(w){var s="";for(var i=0;i<9;i++){var y=190-i*19,n=34-i*2.8;s+=`<g transform="translate(${60+Math.sin(i/2)*3} ${y}) rotate(-145)">${lf(n,GR[i%6])}</g><g transform="translate(${60+Math.sin(i/2)*3} ${y}) rotate(-35)">${lf(n,GR[(i+2)%6])}</g>`}return `<svg viewBox="0 0 120 200" width="${w}" ${G1}><path d="M60 198C57 140 66 80 60 12"/>${s}</svg>`}
function monstera(w){return `<svg viewBox="0 0 100 130" width="${w}" ${G1}><path d="M50 100Q47 118 52 128"/><path d="M50 98C20 88 4 58 18 32C34 8 70 4 85 30C99 56 80 88 50 98Z" fill="#7FA36B"/><path d="M50 98V26"/><path d="M50 70L28 60M50 56L30 42M50 70L72 60M50 56L70 42" stroke-width="1.1"/><path d="M19 58L44 63M81 58L56 63M25 38L45 46M75 38L55 46" stroke="var(--pp)" stroke-width="5"/></svg>`}
function cactus(w){return `<svg viewBox="0 0 100 130" width="${w}" ${G1}><rect x="38" y="20" width="24" height="86" rx="12" fill="#8FB07A"/><path d="M38 70H28a8 8 0 0 1-8-8V46a7 7 0 0 1 14 0v14h4" fill="#7FA36B"/><path d="M62 58h10a8 8 0 0 0 8-8V36a7 7 0 0 0-14 0v10h-4" fill="#7FA36B"/><path d="M50 30v60M44 40v40M56 40v40" stroke-width=".9" opacity=".5"/><circle cx="50" cy="14" r="4" fill="#E0502F"/></svg>`}
var PL={"Pipeline":cactus,"Scraps &amp; ideas":monstera,"Ask anything":fern,"Home screen":monstera};
function sky(){var h=new Date().getHours(),r="",k;for(k=0;k<8;k++){var a=k*Math.PI/4;r+=`<path d="M${45+Math.cos(a)*30} ${45+Math.sin(a)*30}L${45+Math.cos(a)*38} ${45+Math.sin(a)*38}"/>`}
 if(h<6||h>=20)return `<svg viewBox="0 0 90 90" stroke="var(--ink)" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M54 24a26 26 0 1 0 12 44a21 21 0 0 1-12-44z" fill="#E9B93B" transform="translate(4 4)" stroke="none"/><path d="M50 20a26 26 0 1 0 12 44a21 21 0 0 1-12-44z" fill="#F5F2DD"/></svg>`;
 var c=h>=17?"#E0502F":"#E9B93B";return `<svg viewBox="0 0 90 90" stroke="var(--ink)" stroke-width="1.6" fill="none" stroke-linecap="round"><circle cx="49" cy="49" r="21" fill="${c}" stroke="none"/><circle cx="45" cy="45" r="21"/>${r}</svg>`}
function pot(){return `<div class="pot">${branch(64,5)}<svg viewBox="0 0 80 42" width="60"><path d="M10 12h60l-8 28H18z" fill="#A06E48" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/><rect x="5" y="4" width="70" height="10" rx="4" fill="#7A5236" stroke="var(--ink)" stroke-width="1.6"/><path d="M16 26h48" stroke="#D9BC9A" stroke-width="3"/></svg></div>`}
function hd(e,t,s){var f=PL[e];return `<div class="hh"><div class="lb">${e}</div><h1>${t}</h1>${s?`<div class="mu">${s}</div>`:""}${f?`<div class="hp">${f(66)}</div>`:""}</div>`}
var LF='<svg viewBox="0 0 24 24" width="18" height="18" fill="#8FB07A" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20C4 9 11 4 21 3c0 10-5 17-17 17zM4 20L13 11"/></svg>';
function sec(t,r){return `<div class="sc"><h2>${t}</h2>${LF}<u></u><span class="lb">${r||""}</span></div>`}
var S,tab="today",flt="All",cflt="All",gf="All",prioFlt="all",thFlt="all",thQ="",cur=null,noteDraftId="",tm,vw="list",cv="tickets",cal={m:0,sel:""},dc=null,nf="",ntag="",nv=0,nviewMode="grid",nSec="active",nMenu="",nClrPop="",nDoneOpen={},nUndo=[],nRedo=[],nUndoLast="",nUndoT=null,nLpT=null,nLpBusy={},nPressT=null,nPressMoved=false,nPressSup=false,nPressStart=[0,0],nPressId="",navStack=[],navWebDepth=0,tday="",tcalM=0,tcalOpen=false,wkScrollLeft=-1,pkMode=(function(){try{return localStorage.getItem("sk_pk_mode")=="scroll"?"scroll":"swipe"}catch(e){return "swipe"}})(),calAnn={},vltOpen=false,gopen={},lastTog=null,prevW="0%",UNDO=null,tt,PLAN=[],unl=false,REC=null,pk="",F={len:25,left:1500,end:0,run:false,tid:"",topic:"",iv:null};
var ST=["Interested","Registered","In progress","Submitted","Result awaited","Won","Lost"],MT=["Registration","Idea Submission","Round","Submission","Event","Result","Other"];
function selDay(){return tday||td()}
var IC={goals:"M12 21V10M12 14C12 9.5 8.5 7 4 7c0 4.5 3 7 8 7zM12 11c0-4 3-6.5 8-6.5 0 4-3 6.5-8 6.5z",today:"M5 12.5l4.5 4.5L19 7.5",comps:"M8 4h8v5a4 4 0 01-8 0V4zM8 6H5v1a3 3 0 003 3M16 6h3v1a3 3 0 01-3 3M12 13v4M8.5 20h7",notes:"M6 3h9l4 4v14H6zM9 12h7M9 16h7",ai:"M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",you:"M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7",search:"M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5",timer:"M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2.5 2M9 2h6"};
function ic(k){return '<svg class="i" viewBox="0 0 24 24"><path d="'+IC[k]+'"/></svg>'}
var CK='<svg viewBox="0 0 28 28"><path class="o" d="M14 3.2c6.3-.4 11 4.6 10.8 10.9S19.9 25 13.8 24.8 3 19.7 3.2 13.8 8 3.6 14 3.2z"/><path class="k" d="M8 14.5l4 4 8.5-10"/></svg>';
function $(i){return document.getElementById(i)}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function ds(d){var m=d.getMonth()+1,x=d.getDate();return d.getFullYear()+"-"+(m<10?"0":"")+m+"-"+(x<10?"0":"")+x}
function td(){return ds(new Date())}
function dt(s){return new Date(s+"T00:00:00")}
function plus(n,b){var d=b?dt(b):new Date();d.setDate(d.getDate()+n);return ds(d)}
function days(s){return Math.round((dt(s)-dt(td()))/864e5)}
function dow(s){return dt(s).getDay()}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function safeUrl(u){u=String(u||"").trim();if(!u)return "";if(/^[a-z][a-z0-9+.-]*:/i.test(u)&&!/^https?:/i.test(u))return "";return /^https?:/i.test(u)?u:"https://"+u}
function fdate(s){return dt(s).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}
function fday(s){return dt(s).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}
function nowHM(){return new Date().toTimeString().slice(0,5)}
function mins(h){var p=h.split(":");return +p[0]*60+ +p[1]}
function hm(m){m=Math.max(0,Math.min(1439,m));return("0"+Math.floor(m/60)).slice(-2)+":"+("0"+m%60).slice(-2)}
function weekStart(s){var d=dt(s||td()),k=(d.getDay()+6)%7;d.setDate(d.getDate()-k);return ds(d)}
function greet(){var h=new Date().getHours();return h<12?"Good morning":h<17?"Good afternoon":"Good evening"}
function hap(p){try{if(S&&S.set&&S.set.hap&&navigator.vibrate)navigator.vibrate(p||12)}catch(e){}}
function persistLocal(){try{localStorage.setItem("todo3",JSON.stringify(S))}catch(e){}}
function save(){persistLocal();if(window.SKH&&SKH.saved)SKH.saved()}
function toast(m,u){var e=$("ts");if(!e)return;e.innerHTML=esc(m)+(u?' <button data-a="undo">Undo</button>':"");e.className="o";clearTimeout(tt);tt=setTimeout(function(){e.className=""},u?5000:3200)}
function snap(){UNDO=JSON.stringify(S)}
function getC(id){return S.comps.filter(function(c){return c.id==id})[0]}
function getG(id){return S.goals.filter(function(g){return g.id==id})[0]}
function getT(id){return S.tasks.filter(function(t){return t.id==id})[0]}
function getN(id){return S.notes.filter(function(n){return n.id==id})[0]}
function inferCreatedAt(t){if(!t)return 0;if(t.createdAt>0)return t.createdAt;if(typeof t.id==="string"&&/^[a-z0-9]{8,}/i.test(t.id)&&t.id.indexOf("ms_")!=0){var ms=parseInt(t.id.slice(0,8),36);if(ms>=Date.UTC(2024,0,1)&&ms<=Date.now()+864e5)return ms}return 0}
function addTaskLog(t,act,detail,atMs){if(!t)return;var now=atMs||Date.now();if(!Array.isArray(t.log))t.log=[];t.log.push({a:act,at:now,n:String(detail||"").slice(0,80)});if(t.log.length>20)t.log=t.log.slice(-20);t.updatedAt=now}
function pruneDoneLog(t){if(!t||!t.doneLog)return;var ks=Object.keys(t.doneLog).sort();if(ks.length>60)ks.slice(0,ks.length-60).forEach(function(k){delete t.doneLog[k]})}
function fmtStamp(ms){if(!ms||ms<=0)return "—";var d=new Date(ms),dS=ds(d),tS=d.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});if(dS==td())return "Today, "+tS;if(dS==plus(-1))return "Yesterday, "+tS;return d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:d.getFullYear()==new Date().getFullYear()?undefined:"numeric"})+", "+tS}
function fmtSpan(ms){if(!ms||ms<0)return "";var m=Math.round(ms/60000);if(m<1)return "<1m";if(m<60)return m+"m";var h=Math.floor(m/60),rm=m%60;if(h<24)return rm?h+"h "+rm+"m":h+"h";var dy=Math.floor(h/24),rh=h%24;return rh?dy+"d "+rh+"h":dy+"d"}
function recordDeletedTask(t){if(!t||t.demo)return;ens();var now=Date.now(),log=S.set.tlog.filter(function(x){return x&&x.id!=t.id});log.push({id:t.id,t:t.t||"Untitled task",date:t.date||td(),time:t.time||"",dur:t.dur||0,prio:t.prio||0,rep:t.rep||"",link:t.link||"",notes:t.notes||"",done:!!t.done,createdAt:inferCreatedAt(t),completedAt:t.completedAt||0,deletedAt:now});if(log.length>120)log=log.slice(-120);S.set.tlog=log}
function mkMsTask(c,m){var tid="ms_"+m.id,now=Date.now();if(!S.tasks.some(function(t){return t.id==tid||t.mid==m.id}))S.tasks.push({id:tid,t:c.name+": "+m.type,time:"",dur:0,link:c.link||"",notes:"",date:m.date,rep:"",hist:[],sub:[],ord:S.tasks.length,done:!!m.done,mid:m.id,cid:c.id,createdAt:now,completedAt:m.done?now:0,updatedAt:now,doneLog:{},log:[{a:"created",at:now,n:c.name+" · "+m.type}]})}
function syncC(c){var u=c.ms.filter(function(m){return!m.done}).sort(function(a,b){return a.date>b.date?1:-1})[0];if(u)c.date=u.date;else if(c.ms.length)c.date=c.ms.map(function(m){return m.date}).sort().pop();else c.date=""}
function addMs(c,type,date){var m={id:uid(),type:type,date:date,done:false};c.ms.push(m);mkMsTask(c,m);syncC(c);return m}
function msTask(m){return S.tasks.filter(function(t){return t.mid==m.id})[0]}
function setMs(c,m,done){var prev=!!m.done;m.done=done;var t=msTask(m);if(t){t.done=done;if(prev!==!!done){t.completedAt=done?Date.now():0;addTaskLog(t,done?"done":"undone",c.name+" · "+m.type)}}syncC(c)}
function delMs(c,mid){c.ms=c.ms.filter(function(m){return m.id!=mid});S.tasks=S.tasks.filter(function(t){return t.mid!=mid});syncC(c)}
function moveMs(c,m,date){m.date=date;var t=msTask(m);if(t){var oldD=t.date;t.date=date;if(oldD&&oldD!=date)addTaskLog(t,"moved",fdate(oldD)+" → "+fdate(date))}syncC(c)}
function renameTasks(c){c.ms.forEach(function(m){var t=msTask(m);if(t)t.t=c.name+": "+m.type})}
function newComp(o){var c=Object.assign({id:uid(),name:"",org:"",kind:"competition",date:"",time:"",loc:"",desc:"",status:"Interested",link:"",fee:"",prize:"",eff:0,team:[],ms:[],chk:[],subs:[],refl:""},o||{});S.comps.push(c);return c}
function newGoal(o){var g=Object.assign({id:uid(),t:"",kind:"long",start:td(),due:"",prog:0,last:null,next:td(),cad:0,ms:[],sn:[],frz:[],pauses:[],paused:0,pauseWhy:"",pauseFrom:"",pauseUntil:"",eff:0,hist:[],time:"",sched:{t:"daily",d:[0,1,2,3,4,5,6],n:3}},o||{});S.goals.push(g);return g}
function newTask(o){var now=Date.now(),src=o||{},d=src.date||td(),t=Object.assign({id:uid(),t:"",time:"",dur:0,link:"",notes:"",date:d,rep:"",hist:[],sub:[],ord:S.tasks.length,done:false,prio:0,rem:0,remAt:0,alarm:0,nf:0,createdAt:now,completedAt:src.done?now:0,updatedAt:now,doneLog:{},log:[{a:"created",at:now,n:d!=td()?"For "+fdate(d):""}]},src);if(!t.createdAt)t.createdAt=now;if(!Array.isArray(t.log)||!t.log.length)t.log=[{a:"created",at:t.createdAt,n:d!=td()?"For "+fdate(d):""}];S.tasks.push(t);return t}
function seed(){S={tasks:[],comps:[],goals:[],notes:[],chat:[{r:"a",x:"Hi, I’m TODO. Try “gym every weekday 6am”, “plan my day”, or “what’s due this week?”"}]};
 newTask({t:"Review hackathon problem statements",time:"10:00",dur:45,done:true});newTask({t:"Team sync",time:"17:00",dur:30,link:"meet.google.com/xyz"});
 newTask({t:"Draft pitch deck outline",dur:60,sub:[{id:uid(),t:"Problem and solution",done:true},{id:uid(),t:"Demo flow",done:false}]});newTask({t:"Read the API docs",dur:30});newTask({t:"Water and stretch break",rep:"daily",time:"16:00",dur:5});
 var c=newComp({name:"Smart India Hackathon",org:"Govt. of India",status:"Registered",fee:"0",prize:"100000",eff:12,team:["You","Asha","Ravi"],chk:[{id:uid(),t:"Problem statement chosen",done:true},{id:uid(),t:"Prototype demo video",done:false},{id:uid(),t:"Final slide deck",done:false}]});
 setMs(c,addMs(c,"Registration",plus(-2)),true);addMs(c,"Round",plus(3));addMs(c,"Submission",plus(6));
 c=newComp({name:"DevSprint 24",org:"Campus Club",status:"In progress",fee:"500",eff:8});addMs(c,"Submission",plus(9));addMs(c,"Result",plus(16));
 c=newComp({name:"Design Jam",org:"Creatives Hub",status:"Interested",fee:"300",eff:6});addMs(c,"Registration",plus(11));addMs(c,"Submission",plus(21));
 var g=newGoal({t:"Finish the ML course",kind:"long",start:plus(-10),due:plus(30),last:plus(-3),next:td(),eff:20});["Module 3 videos","Module 3 quiz","Capstone project"].forEach(function(x,i){g.ms.push({id:uid(),t:x,done:i==0})});
 newGoal({t:"Draft hackathon abstract",kind:"short",start:plus(-2),due:plus(5),prog:40,last:plus(-1),next:plus(1)});
 newGoal({t:"Read two books this quarter",kind:"long",start:plus(-20),due:plus(70),prog:15,last:plus(-5),next:td()});
 newGoal({t:"Solve one LeetCode problem",kind:"daily",start:plus(-30),hist:[plus(-1),plus(-2),plus(-3)],sched:{t:"daily",d:[0,1,2,3,4,5,6],n:3}});
 newGoal({t:"Gym session",kind:"daily",start:plus(-30),hist:[plus(-2)],sched:{t:"days",d:[1,3,5],n:3}});
 S.notes=[{id:uid(),title:"Welcome to TODO",body:"Everything here auto-saves.\n\n[ ] Try a checklist line\n[x] Open this note\n[ ] Link a note to a competition",upd:Date.now(),pin:true,tags:["start"],link:"",ver:[]}];["tasks","comps","goals","notes"].forEach(function(k){S[k].forEach(function(x){x.demo=1})})}
function archivePause(g,endD){var f=g.pauseFrom||endD,u=endD||plus(-1);if(f&&u&&f<=u&&!(g.pauses||[]).some(function(p){return p.f==f&&p.u==u})){g.pauses=g.pauses||[];g.pauses.push({f:f,u:u,w:g.pauseWhy||""})}g.paused=0;g.pauseWhy="";g.pauseFrom="";g.pauseUntil=""}
function isPausedOn(g,d){d=d||td();if(g.paused&&(!g.pauseFrom||d>=g.pauseFrom)&&(!g.pauseUntil||d<=g.pauseUntil))return true;return (g.pauses||[]).some(function(p){return d>=p.f&&d<=p.u})}
function ens(){S.tasks=S.tasks||[];S.comps=S.comps||[];S.goals=S.goals||[];S.notes=S.notes||[];S.chat=S.chat||[];S.stats=S.stats||{};S.focus=S.focus||{};
 S.set=Object.assign({theme:"auto",fs:1,hap:1,rem:"09:00",qh:1,qs:"22:00",qe:"07:00",pin:"",seen:0,vault:{},gcalDismissed:{},teammates:[],tlog:[],ai:{key:"",model:"gemini-flash-latest"}},S.set||{});
 S.set.ai=Object.assign({key:"",model:"gemini-flash-latest"},(S.set.ai&&typeof S.set.ai==="object"&&!Array.isArray(S.set.ai))?S.set.ai:{});
 S.set.ai.key=String(S.set.ai.key||"").trim();
 S.set.ai.model=String(S.set.ai.model||"gemini-flash-latest").trim()||"gemini-flash-latest";
 S.set.vault=Object.assign({gh:"",demo:"",stack:"",bio:"",team:"",pitch:""},S.set.vault||{});
 if(!S.set.gcalDismissed||typeof S.set.gcalDismissed!=="object"||Array.isArray(S.set.gcalDismissed))S.set.gcalDismissed={};
 if(!Array.isArray(S.set.teammates))S.set.teammates=[];else S.set.teammates=S.set.teammates.filter(function(m){return m&&m.email}).map(function(m){return{name:String(m.name||"").trim(),email:String(m.email||"").trim().toLowerCase()}});
 if(!Array.isArray(S.set.tlog))S.set.tlog=[];else S.set.tlog=S.set.tlog.filter(function(x){return x&&x.id&&x.t}).slice(-120);
 S.tasks.forEach(function(t,i){t.date=t.date||td();t.hist=t.hist||[];t.sub=t.sub||[];t.rep=t.rep||"";t.dur=t.dur||0;t.notes=t.notes||"";t.ord=t.ord==null?i:t.ord;t.link=t.link||"";t.time=t.time||"";t.done=!!t.done;t.prio=Math.max(0,Math.min(2,parseInt(t.prio)||0));t.rem=t.rem?1:0;t.remAt=t.remAt||0;t.alarm=t.alarm?1:0;t.nf=t.nf?1:0;t.createdAt=t.createdAt>0?t.createdAt:inferCreatedAt(t);t.completedAt=t.completedAt>0?t.completedAt:0;t.updatedAt=t.updatedAt>0?t.updatedAt:0;t.doneLog=(t.doneLog&&typeof t.doneLog==="object"&&!Array.isArray(t.doneLog))?t.doneLog:{};t.log=Array.isArray(t.log)?t.log.slice(-20):[];if(!t.t&&t.text)t.t=t.text});
 S.comps.forEach(function(c){c.ms=c.ms||[];c.chk=c.chk||[];c.team=c.team||[];c.subs=c.subs||[];c.kind=c.kind||"competition";c.time=c.time||"";c.loc=c.loc||"";c.desc=c.desc||"";c.fee=c.fee||"";c.prize=c.prize||"";c.eff=c.eff||0;c.refl=c.refl||"";c.org=c.org||"";c.link=c.link||"";
  if(!c.ms.length&&c.date)c.ms.push({id:uid(),type:c.kind=="event"?"Event":"Submission",date:c.date,done:["Submitted","Result awaited","Won","Lost"].indexOf(c.status)>=0});
  c.ms.forEach(function(m){var tid="ms_"+m.id;if(!S.tasks.some(function(t){return t.id==tid||t.mid==m.id})&&!(window.SKH&&SKH.isDeleted&&SKH.isDeleted("tasks",tid))&&!m.done&&m.date>=td())mkMsTask(c,m)});syncC(c)});
 S.goals.forEach(function(g){g.ms=g.ms||[];g.sn=g.sn||[];g.frz=g.frz||[];g.pauses=Array.isArray(g.pauses)?g.pauses:[];g.paused=g.paused?1:0;g.pauseWhy=g.pauseWhy||"";g.pauseFrom=g.pauseFrom||"";g.pauseUntil=g.pauseUntil||"";if(g.paused&&g.pauseUntil&&td()>g.pauseUntil)archivePause(g,g.pauseUntil);g.eff=g.eff||0;g.cad=g.cad||0;g.hist=g.hist||[];g.time=g.time||"";g.due=g.due||"";g.start=g.start||td();g.next=g.next||td();g.prog=g.prog||0;if(!g.sched)g.sched={t:"daily",d:[0,1,2,3,4,5,6],n:3}});
 S.notes.forEach(function(n){n.title=n.title||"";n.body=n.body||"";n.pin=!!n.pin;n.arch=!!n.arch;n.color=n.color||"";n.tags=n.tags||[];n.link=n.link||"";n.linkPrev=(n.linkPrev&&typeof n.linkPrev=="object"&&n.linkPrev.url)?n.linkPrev:null;n.linkPrevOff=typeof n.linkPrevOff=="string"?n.linkPrevOff:"";n.atts=Array.isArray(n.atts)?n.atts.filter(function(a){return a&&a.id&&a.name}):[];n.rem=n.rem?1:0;n.remDate=n.remDate||"";n.remTime=n.remTime||"";n.remAt=n.remAt||0;n.alarm=n.alarm?1:0;n.nf=n.nf?1:0;n.ver=n.ver||[];n.upd=n.upd||0;ensureNoteRich(n)})}
function load(){var r=null;try{r=localStorage.getItem("todo3")||localStorage.getItem("sk3")||localStorage.getItem("sk2")}catch(e){}
 try{S=r?JSON.parse(r):null}catch(e){S=null}
 if(!S||typeof S!=="object"||Array.isArray(S))seed();ens();pruneEmptyNotes();save()}
function applySet(){var r=document.documentElement,t=S.set.theme;if(t=="auto")r.removeAttribute("data-theme");else r.setAttribute("data-theme",t);var a=$("app");if(a)a.style.zoom=S.set.fs==1?"":S.set.fs;if(window.SKH&&SKH.syncTheme)SKH.syncTheme(t)}
function copyText(txt,ta){try{navigator.clipboard.writeText(txt).then(function(){toast("Copied")},function(){fbCopy(ta)})}catch(e){fbCopy(ta)}}
function fbCopy(ta){try{ta.select();document.execCommand("copy");toast("Copied")}catch(e){toast("Select the text and copy it manually")}}
function burst(x,y){var c=["#789575","#A9C48F","#E9B93B","#E0502F","#4E6B4D"];hap([15,40,15]);for(var i=0;i<14;i++){var e=document.createElement("i"),a=Math.random()*6.28,d=60+Math.random()*90;e.className="bl";e.style.cssText="left:"+x+"px;top:"+y+"px;--dx:"+Math.cos(a)*d+"px;--dy:"+(Math.sin(a)*d-50)+"px;--r:"+Math.round(Math.random()*360)+"deg;background:"+c[i%5];document.body.appendChild(e);(function(el){setTimeout(function(){el.remove()},1100)})(e)}}
function navPushWeb(){try{if(window.history&&history.pushState)history.pushState({sk:1,d:++navWebDepth},"")}catch(e){}}
function navPush(){navStack.push({tab:tab,cv:cv,nSec:nSec});if(navStack.length>30)navStack.shift();navPushWeb()}
function sheet(h){var was=sheetOpen();$("sh").innerHTML='<div><div class="hdl"></div>'+h+'</div>';$("sh").className="o";if(!was)navPushWeb()}
function fill(h){var s=$("sh");if(s.classList.contains("o")&&!s.classList.contains("x")&&s.firstChild)s.firstChild.innerHTML='<div class="hdl"></div>'+h;else sheet(h)}
function close(){var s=$("sh");if(!s.classList.contains("o"))return;s.classList.add("x");setTimeout(function(){if(!s.classList.contains("x"))return;s.className="";s.innerHTML="";render()},220)}
function sheetOpen(){var s=$("sh");return s.classList.contains("o")&&!s.classList.contains("x")}
/* ---------- natural language ---------- */
var DN=["sun","mon","tue","wed","thu","fri","sat"],MO=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function nextDow(i,inc){var d=td(),k;for(k=inc?0:1;k<8;k++){if(dow(plus(k,d))==i)return plus(k,d)}return d}
function mkDate(y,m,d){if(m<0||m>11||d<1||d>31)return "";var s=y+"-"+(m+1<10?"0":"")+(m+1)+"-"+(d<10?"0":"")+d;return dt(s).getMonth()==m?s:""}
function yfix(m,d,y){var Y=y?(+y<100?2000+ +y:+y):new Date().getFullYear(),s=mkDate(Y,m,d);if(s&&!y&&s<plus(-20))s=mkDate(Y+1,m,d);return s}
function findDates(str){var out=[],m,re;
 re=/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/g;while((m=re.exec(str)))out.push({s:yfix(+m[2]-1,+m[3],m[1]),x:m[0],i:m.index});
 re=/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d\d|\d\d)\b/g;while((m=re.exec(str)))out.push({s:yfix(+m[2]-1,+m[1],m[3]),x:m[0],i:m.index});
 re=/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?/gi;while((m=re.exec(str)))out.push({s:yfix(MO.indexOf(m[2].toLowerCase()),+m[1],m[3]),x:m[0],i:m.index});
 re=/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?/gi;while((m=re.exec(str)))out.push({s:yfix(MO.indexOf(m[1].toLowerCase()),+m[2],m[3]),x:m[0],i:m.index});
 return out.filter(function(o){return o.s}).sort(function(a,b){return a.i-b.i})}
function smartHour(h,mm){var nowM=mins(nowHM()),h12=h%12,c1=h12*60+mm,c2=c1+720;if(c1>nowM)return{time:hm(c1),tmr:false};if(c2>nowM)return{time:hm(c2),tmr:false};return{time:hm(c1||0),tmr:true}}
function prioLabel(p){return p==2?"High":p==1?"Medium":"Normal"}
function prioOptsHtml(sel){return [[0,"Normal"],[1,"Medium"],[2,"High"]].map(function(o){return '<option value="'+o[0]+'"'+(+sel==o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")}
function nlParse(src){var s=" "+src+" ",o={t:"",time:"",date:"",rep:"",dur:0,prio:0,link:"",rem:/\b(remind(?:\s+me)?|remember\s+to|alert\s+me|notify\s+me|alarm|ring(?:ing)?|wake\s+me|yaad\s+dila)\b/i.test(src)?1:0,alarm:/\b(alarm|ring(?:ing)?|wake\s+me)\b/i.test(src)?1:0,silent:/\b(silent|quiet|no\s+ring|no\s+alarm)\b/i.test(src)?1:0,remAt:0,inMin:0,rolled:false},m,k,explicitDate=false,partHint=/\b(subah|morning)\b/i.test(src)?"am":(/\b(shaam|evening|raat|night|dopahar|afternoon)\b/i.test(src)?"pm":"");
 m=s.match(/(?:^|\s)(!high|!urgent|\bp1\b|\(high\)|\(urgent\))(?=\s|$)/i);if(m){o.prio=2;s=s.replace(m[1]," ")}
 else{m=s.match(/(?:^|\s)(!med(?:ium)?|\bp2\b|\(med(?:ium)?\))(?=\s|$)/i);if(m){o.prio=1;s=s.replace(m[1]," ")}}
 m=s.match(/https?:\/\/\S+|\b(?:[a-z0-9-]+\.)+(?:com|in|org|io|app|dev|net|ai)\b\S*/i);if(m){o.link=m[0];s=s.replace(m[0]," ")}
 m=s.match(/\bfor\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i);if(m){o.dur=Math.round(parseFloat(m[1])*(/^h/i.test(m[2])?60:1));s=s.replace(m[0]," ")}
 m=s.match(/\bin\s+(?:(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|min|m)\b|(an|one)\s+hour\b|half\s+(?:an\s+)?hour\b|(?:a\s+few|few)\s+min(?:ute)?s?\b)/i);
 if(m){var mn=m[1]?Math.max(1,Math.round(parseFloat(m[1])*(/^h/i.test(m[2])?60:1))):(m[3]?60:(/half/i.test(m[0])?30:5));var tg=new Date(Date.now()+mn*60000);o.inMin=mn;o.rem=1;o.remAt=tg.getTime();o.date=ds(tg);o.time=("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2);explicitDate=true;s=s.replace(m[0]," ")}
 if(!o.time){
  m=s.match(/\b(?:at\s+)?(noon|midnight)\b/i);
  if(m){o.time=/noon/i.test(m[1])?"12:00":"00:00";s=s.replace(m[0]," ")}
  else{m=s.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)\b/i);
  if(m&&+m[1]>=1&&+m[1]<=12){o.time=hm((+m[1]%12+(/p/i.test(m[3])?12:0))*60+(+m[2]||0));s=s.replace(m[0]," ")}
  else{m=s.match(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/);if(m){o.time=hm(+m[1]*60+ +m[2]);s=s.replace(m[0]," ")}
  else{m=s.match(/\b(\d{1,2})\s+baje\b/i);if(m&&+m[1]>=1&&+m[1]<=12){var bh=+m[1];if(partHint=="am")o.time=hm((bh%12)*60);else if(partHint=="pm")o.time=hm((bh%12+12)*60);else{var pkB=smartHour(bh,0);o.time=pkB.time;if(pkB.tmr){o.date=plus(1);o.rolled=true}}s=s.replace(m[0]," ")}
  else{m=s.match(/\bat\s+(\d{1,2})\b/i);if(m&&+m[1]>=0&&+m[1]<=23){var h=+m[1];if(h==0||h>12){o.time=hm(h*60)}else if(partHint=="am"){o.time=hm((h%12)*60)}else if(partHint=="pm"){o.time=hm((h%12+12)*60)}else{var pkH=smartHour(h,0);o.time=pkH.time;if(pkH.tmr){o.date=plus(1);o.rolled=true}}s=s.replace(m[0]," ")}}}}}}
 m=s.match(/\bevery\s+(day|weekdays?|week|sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/i);
 if(m){k=m[1].toLowerCase();if(k=="day")o.rep="daily";else if(k.indexOf("weekday")==0)o.rep="weekdays";else if(k=="week")o.rep="weekly";else{o.rep="weekly";o.date=nextDow(DN.indexOf(k.slice(0,3)),true)}explicitDate=true;s=s.replace(m[0]," ")}
 else{m=s.match(/\b(daily|weekdays)\b/i);if(m){o.rep=/daily/i.test(m[1])?"daily":"weekdays";explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\b(day\s+after\s+tomorrow|parso)\b/i);if(m){o.date=plus(2);explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\b(tomorrow|tmrw|tmr|kal)\b/i);if(m){o.date=plus(1);explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\b(today|tonight|aaj)\b/i);if(m){o.date=td();explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\bin\s+(\d+)\s+days?\b/i);if(m){o.date=plus(+m[1]);explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\bnext\s+week\b/i);if(m){o.date=plus(7);explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){m=s.match(/\b(?:next\s+|this\s+|on\s+|by\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/i);if(m){o.date=nextDow(DN.indexOf(m[1].toLowerCase().slice(0,3)),false);explicitDate=true;s=s.replace(m[0]," ")}}
 if(!o.date){var fd=findDates(s);if(fd.length){o.date=fd[0].s;explicitDate=true;s=s.replace(fd[0].x," ")}}
 s=s.replace(/\b(set\s+(?:an?\s+)?(?:ringing\s+)?(?:silent\s+)?alarm(?:\s+for|\s+to)?|remind\s+me\s+to|remind\s+me|remember\s+to|alert\s+me\s+to|notify\s+me\s+to|wake\s+me\s+up(?:\s+to|\s+for)?|yaad\s+dila\s*do|silent\s+reminder|silently|add\s+task|add|task:|todo:|subah|shaam|raat|dopahar)\b/ig," ").replace(/\b(by|on|at|for|every|next|due|from|in)\s*$/i," ").replace(/^\s*(by|on|at|for|to)\b/i," ");
 s=s.replace(/\s+/g," ").trim();o.t=s?s.charAt(0).toUpperCase()+s.slice(1):(o.rem?"Reminder":src.trim());if(!o.date)o.date=td();
 // Smart rollover: if a requested clock time already passed today (and no future date/repeat was given), schedule for tomorrow
 if(!o.inMin&&!o.rep&&o.time&&o.date==td()&&mins(o.time)<=mins(nowHM())&&(!explicitDate||o.rem)){o.date=plus(1);o.rolled=true}
 if(o.rem&&o.time&&!o.remAt){var dtm=dt(o.date),tp=o.time.split(":");dtm.setHours(+tp[0],+tp[1],0,0);o.remAt=dtm.getTime()}
 if(o.silent)o.alarm=0;else if(o.rem&&!o.alarm)o.alarm=1;
 return o}
function nlChips(p){return '<span class="chip">'+esc(p.t)+'</span> <span class="chip g">'+fday(p.date)+'</span>'+(p.prio==2?' <span class="chip p2">★ High</span>':(p.prio==1?' <span class="chip p1">◆ Med</span>':''))+(p.time?' <span class="chip">'+p.time+'</span>':'')+(p.inMin?' <span class="chip">⏰ in '+p.inMin+'m</span>':(p.rem?' <span class="chip">⏰ reminder</span>':''))+(p.dur?' <span class="chip">'+p.dur+'m</span>':'')+(p.rep?' <span class="chip">↻ '+p.rep+'</span>':'')+(p.link?' <span class="chip">link</span>':'')}
/* ---------- tasks ---------- */
function matches(t,d){if(!t.rep)return t.date==d;if(d<t.date)return false;if(t.rep=="daily")return true;var w=dow(d);if(t.rep=="weekdays")return w>0&&w<6;return w==dow(t.date)}
function isDone(t,d){return t.rep?t.hist.indexOf(d)>=0:t.done}
function activeCompTask(t){if(!t||!t.mid)return true;var c=getC(t.cid);return !!(c&&c.status!="Won"&&c.status!="Lost")}
function moveTaskDate(t,nx){if(!t||!nx)return;var oldD=t.date;t.date=nx;if(oldD&&oldD!=nx)addTaskLog(t,"moved",fdate(oldD)+" → "+fdate(nx));if(t.rem&&t.time){t.remAt=remMsFor({date:nx,time:t.time});t.nf=0}if(t.mid){var c=getC(t.cid),m=c&&c.ms.filter(function(x){return x.id==t.mid})[0];if(m)moveMs(c,m,nx)}}
function unlinkNotes(pfx){var ch=0;S.notes.forEach(function(n){if(n.link===pfx){n.link="";n.upd=Date.now();ch=1}});return ch}
function cleanupTaskRefs(id){unlinkNotes("t:"+id);if(F.tid==id){F.tid="";if(!F.run)F.topic=""}if(PLAN&&PLAN.length)PLAN=PLAN.filter(function(x){return x.id!=id})}
function removeComp(i){var old=getC(i);if(!old)return null;unlinkNotes("c:"+i);S.tasks.forEach(function(t){if(t.cid==i)cleanupTaskRefs(t.id)});S.comps=S.comps.filter(function(c){return c.id!=i});S.tasks=S.tasks.filter(function(t){return t.cid!=i});return old}
function linkedNotesHtml(pfx){var ln=S.notes.filter(function(n){return n.link==pfx});return '<div class="fld" style="margin-top:8px"><label>Linked notes'+(ln.length?' ('+ln.length+')':'')+'</label>'+(ln.length?'<div class="chips" style="padding:2px 0 6px">'+ln.map(function(n){return '<button type="button" class="chip g" data-a="nopen" data-i="'+n.id+'">'+esc(n.title||"Untitled")+'</button>'}).join("")+'</div>':"")+'<button type="button" class="chip" data-a="nnew" data-i="'+pfx+'" style="margin:2px 0 0">+ New linked note</button></div>'}
function todayTasks(){var d=td();return S.tasks.filter(function(t){return activeCompTask(t)&&(t.rep?matches(t,d):(t.date==d||(t.date<d&&!t.done)))})}
function tasksOn(d){var tdy=td();return S.tasks.filter(function(t){return activeCompTask(t)&&(t.rep?matches(t,d):(t.date==d||(d==tdy&&t.date<tdy&&!t.done)))})}
function schedOneOffOn(d){var tdy=td();return S.tasks.filter(function(t){return!t.rep&&!t.mid&&(t.date==d||(d==tdy&&t.date<tdy&&!t.done))})}
function schedDueOn(g,d){if(!isHab(g))return false;if(g.hist.indexOf(d)>=0)return true;if(isPausedOn(g,d)||d<g.start)return false;var s=g.sched;if(s.t=="daily")return true;if(s.t=="days")return s.d.indexOf(dow(d))>=0;return d<=td()?wkCount(g,d)<s.n:true}
function goalStepOn(g,d){if(isHab(g)||progOf(g)>=100||isPausedOn(g,d))return "";if(g.last==d)return "done";if(g.due&&g.due==d)return "due";var tdy=td();if(d==tdy&&g.next<=tdy)return "nudge";if(d>tdy&&g.due&&d<=g.due){var x=g.next>tdy?g.next:tdy,c=cad(g),k=0;while(x<=g.due&&x<=d&&k++<60){if(x==d)return "step";x=plus(c,x)}}return ""}
function tlEventsOn(d){var r=[];compItemsOn(d).forEach(function(u){if(!u.c.time)return;var st=mins(u.c.time);r.push({id:u.c.id,title:u.c.name+" · "+u.m.type,st:st,en:Math.min(1440,st+60),time:u.c.time,done:!!u.m.done})});return r}
function tlConflicts(L,d){var T=L.filter(function(t){return t.time&&!isDone(t,d)}).map(function(t){var st=mins(t.time);return{id:t.id,title:t.t,st:st,en:st+(t.dur||30),time:t.time}}),E=tlEventsOn(d).filter(function(e){return!e.done}),map={},msgs=[],i,j;
 function mark(id,kind,lbl){if(!map[id]||kind=="overlap")map[id]={kind:kind,label:lbl}}
 for(i=0;i<T.length;i++){
  for(j=i+1;j<T.length;j++){if(T[i].st<T[j].en&&T[j].st<T[i].en){mark(T[i].id,"overlap","overlap");mark(T[j].id,"overlap","overlap");msgs.push(T[i].title+" overlaps "+T[j].title)}}
  E.forEach(function(e){if(T[i].st<e.en&&e.st<T[i].en){mark(T[i].id,"overlap","overlap");msgs.push(T[i].title+" overlaps "+e.title)}else if((T[i].en<=e.st&&e.st-T[i].en<15)||(e.en<=T[i].st&&T[i].st-e.en<15)){mark(T[i].id,"tight","tight buffer");msgs.push("Tight buffer around "+e.title+" ("+e.time+")")}})
 }
 return{map:map,msgs:msgs}}
function compItemsOn(d){var r=[];S.comps.forEach(function(c){c.ms.forEach(function(m){if(m.date==d&&((c.status!="Won"&&c.status!="Lost")||m.done))r.push({c:c,m:m})})});return r}
function isEvening(){return new Date().getHours()>=18}
function dayHoverSummary(d){var ev=compItemsOn(d),tk=tasksOn(d),hb=S.goals.filter(function(g){return schedDueOn(g,d)}),gl=S.goals.filter(function(g){return!!goalStepOn(g,d)}),p=[];
 if(ev.length)p.push(ev.length+" date"+(ev.length==1?"":"s")+" ("+ev[0].c.name+")");
 if(tk.length)p.push(tk.length+" task"+(tk.length==1?"":"s"));
 if(hb.length+gl.length)p.push((hb.length+gl.length)+" goal"+((hb.length+gl.length)==1?"":"s"));
 return (d==td()?"Today":fday(d))+" · "+(p.length?p.join(" · "):"Free day — click to schedule")}
function sortT(a){return a.slice().sort(function(x,y){var dp=(y.prio||0)-(x.prio||0);if(dp)return dp;var tx=x.time,ty=y.time;if(tx&&ty)return tx<ty?-1:tx>ty?1:x.ord-y.ord;if(tx)return -1;if(ty)return 1;return x.ord-y.ord})}
function tickTask(id,forDate,atMs){var t=getT(id);if(!t)return false;var d=forDate||td(),at=atMs||Date.now(),nd;
 if(t.rep){var k=t.hist.indexOf(d);t.doneLog=t.doneLog||{};if(k<0){t.hist.push(d);t.doneLog[d]=at;pruneDoneLog(t);addTaskLog(t,"done",fdate(d),at);nd=true}else{t.hist.splice(k,1);delete t.doneLog[d];addTaskLog(t,"undone",fdate(d),at);nd=false}}
 else if(t.mid){var c=getC(t.cid),m=c&&c.ms.filter(function(x){return x.id==t.mid})[0];nd=!t.done;if(m)setMs(c,m,nd);else{t.done=nd;t.completedAt=nd?at:0;addTaskLog(t,nd?"done":"undone","",at)}}
 else{t.done=!t.done;nd=t.done;t.completedAt=nd?at:0;addTaskLog(t,nd?"done":"undone","",at)}
 S.stats[d]=Math.max(0,(S.stats[d]||0)+(nd?1:-1));return nd}
function subRowsHtml(list,togA,delA,pfx,ed){return (list||[]).map(function(s){var arg=(pfx?pfx+"|":"")+s.id;return '<div class="sbr"><button type="button" class="mc'+(s.done?" on":"")+'" data-a="'+togA+'" data-i="'+arg+'">'+CK+'</button><span class="f1 '+(s.done?"dn":"")+'">'+esc(s.t)+'</span>'+(ed?'<button type="button" class="ib" data-a="'+delA+'" data-i="'+arg+'">✕</button>':"")+'</div>'}).join("")}
function subsHtml(t,ed){return subRowsHtml(t.sub,"stog","sdel",t.id,ed)}
function repOptsHtml(sel){return [["","Never"],["daily","Every day"],["weekdays","Weekdays"],["weekly","Every week"]].map(function(o){return '<option value="'+o[0]+'"'+(sel==o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")}
function remMsFor(t){if(t.remAt>0)return t.remAt;if(!t.date||!t.time)return 0;var x=dt(t.date),p=t.time.split(":");x.setHours(+p[0],+p[1],0,0);return x.getTime()}
function remBadge(t){var ms=remMsFor(t)-Date.now();if(ms<=0)return "due now";var m=Math.ceil(ms/60000);return m<60?"in "+m+"m":"in "+Math.round(m/60)+"h"}
function trow(t,refD,confMap){var d=refD||td(),dn=isDone(t,d),od=!t.rep&&t.date<td()&&!dn,sd=t.sub.filter(function(s){return s.done}).length,ch=[],cf=confMap&&confMap[t.id],pr=t.prio||0;
 if(pr==2&&!dn)ch.push('<span class="chip p2">★ High</span>');else if(pr==1&&!dn)ch.push('<span class="chip p1">◆ Med</span>');
 if(t.gcalExtId)ch.push('<span class="chip">Google Cal</span>');
 if(t.rem&&!dn)ch.push('<span class="chip '+(t.alarm?"w":"g")+'" data-rem="'+t.id+'">'+(t.alarm?"🔔 ":"")+remBadge(t)+'</span>');
 else if(t.alarm&&t.time&&!dn)ch.push('<span class="chip w">Alarm</span>');
 if(cf&&!dn)ch.push('<span class="chip w">⚠️ '+cf.label+'</span>');
 if(t.dur)ch.push('<span class="chip">'+t.dur+'m</span>');if(t.rep)ch.push('<span class="chip">↻ '+t.rep+'</span>');if(od)ch.push('<span class="chip w">from '+fday(t.date)+'</span>');if(t.sub.length)ch.push('<span class="chip g">'+sd+"/"+t.sub.length+'</span>');
 var su=safeUrl(t.link);if(su)ch.push('<a class="chip" data-a="nop" href="'+esc(su)+'" target="_blank" rel="noopener">link ↗</a>');
 if(t.rem&&!dn&&remMsFor(t)<=Date.now())ch.push('<button type="button" class="chip" data-a="rmsnz" data-i="'+t.id+'">+5m</button>');
 if(!dn&&!t.rep&&d==td()&&isEvening())ch.push('<button type="button" class="chip" data-a="mvtmr" data-i="'+t.id+'">→ tomorrow</button>');
 var un=!t.time&&!t.rep,prIco=pr==2?"★":(pr==1?"◆":"☆"),prCls=pr==2?" p2":(pr==1?" p1":"");
 return '<div class="t'+(t.id==lastTog?" pop":"")+(!dn&&pr?prCls:"")+'" data-tid="'+t.id+'"'+(un?" data-un":"")+'><div class="tm">'+(t.time||"—")+'</div><button class="cb'+(dn?" on":"")+'" data-a="tog" data-i="'+t.id+'" aria-label="Toggle task">'+CK+'</button><div class="f1" data-a="te" data-i="'+t.id+'"><span class="'+(dn?"dn":"")+'">'+esc(t.t)+'</span>'+(ch.length?"<br>"+ch.join(" "):"")+(t.sub.length?'<div class="subs">'+subsHtml(t)+'</div>':"")+'</div>'+(un?'<span class="dg" data-drag="1" title="Drag to reorder">⋮⋮</span>':"")+'<button type="button" class="prb'+prCls+'" data-a="tpri" data-i="'+t.id+'" aria-label="Priority: '+prioLabel(pr)+' (tap to change)" title="Priority: '+prioLabel(pr)+'">'+prIco+'</button><button class="ib" data-a="dt" data-i="'+t.id+'" aria-label="Delete">✕</button></div>'}
function tlHtml(L,refD,conf){var d=refD||td(),T=L.filter(function(t){return t.time}),U=L.filter(function(t){return!t.time}),E=tlEventsOn(d),cm=(conf&&conf.map)||tlConflicts(L,d).map;
 if(!T.length&&!E.length)return '<div class="empty" style="padding:14px">Give a task a time and it appears here as a block.</div>'+U.map(function(t){return trow(t,d,cm)}).join("");
 var items=T.map(function(t){var st=mins(t.time);return{k:"t",id:t.id,title:t.t,time:t.time,st:st,en:st+(t.dur||30),dn:isDone(t,d),ov:!!cm[t.id],p:t.prio||0}}).concat(E.map(function(e){return{k:"ev",id:e.id,title:e.title,time:e.time,st:e.st,en:e.en,dn:e.done,ov:false,p:0}})).sort(function(x,y){return x.st-y.st||x.en-y.en});
 var H=46,a=Math.min.apply(null,items.map(function(x){return x.st})),b=Math.max.apply(null,items.map(function(x){return x.en})),s=Math.min(6,Math.floor(a/60)),e=Math.max(22,Math.ceil(b/60)),rows="",cols=[],blocks="";
 for(var h=s;h<e;h++)rows+='<div class="tlh" style="top:'+(h-s)*H+'px"><span>'+("0"+h).slice(-2)+':00</span></div>';
 var pl=items.map(function(x){var c=0;while(cols[c]!==undefined&&cols[c]>x.st)c++;cols[c]=x.en;return Object.assign({c:c},x)}),nc=Math.max(1,cols.length);
 pl.forEach(function(p){var pCls=p.p==2?" p2":(p.p==1?" p1":"");blocks+='<div class="tlb'+(p.dn?" dn2":"")+(p.k=="ev"?" ev":"")+(p.ov?" ov":"")+(p.dn?"":pCls)+'" data-a="'+(p.k=="ev"?"co":"te")+'" data-i="'+p.id+'" style="top:'+(p.st-s*60)*H/60+'px;height:'+(Math.max(p.en-p.st,30)*H/60-3)+'px;left:calc(46px + (100% - 50px)*'+p.c/nc+');width:calc((100% - 50px)/'+nc+' - 3px)"><b>'+(p.p==2&&!p.dn?"★ ":"")+esc(p.title)+'</b><small>'+p.time+"–"+hm(p.en)+(p.ov?" · ⚠️":"")+'</small></div>'});
 var nm=d==td()?mins(nowHM()):-1,nl=nm>=s*60&&nm<e*60?'<div class="tln" style="top:'+(nm-s*60)*H/60+'px"></div>':"";
 return '<div class="tl" style="height:'+(e-s)*H+'px">'+rows+blocks+nl+'</div>'+(U.length?'<div class="lb" style="margin:14px 0 2px">Unscheduled</div>'+U.map(function(t){return trow(t,d,cm)}).join(""):"")}
function upcoming(n){var r=[];S.comps.forEach(function(c){if(c.status=="Won"||c.status=="Lost")return;c.ms.forEach(function(m){if(!m.done&&days(m.date)>=0&&days(m.date)<=n)r.push({c:c,m:m})})});return r.sort(function(a,b){return a.m.date>b.m.date?1:-1})}
function monthOff(off){var b=new Date();b.setDate(1);b.setMonth(b.getMonth()+off);return{y:b.getFullYear(),m:b.getMonth(),d:b}}
function offFromYM(y,m){var n=new Date();return (y-n.getFullYear())*12+(m-n.getMonth())}
function monthYearSelectsHtml(y,m,mId,yId){var cy=new Date().getFullYear(),y0=Math.min(y,cy)-2,y1=Math.max(y,cy)+6,ms="",ys="",i;
 for(i=0;i<12;i++)ms+='<option value="'+i+'"'+(i==m?" selected":"")+'>'+new Date(2026,i,1).toLocaleDateString("en-IN",{month:"long"})+'</option>';
 for(i=y0;i<=y1;i++)ys+='<option value="'+i+'"'+(i==y?" selected":"")+'>'+i+'</option>';
 return '<div class="cal-jmp"><select id="'+mId+'" aria-label="Month">'+ms+'</select><select id="'+yId+'" aria-label="Year">'+ys+'</select></div>'}
function monthCellsHtml(y,m,kind,ev,cm,sel,tdy){var f=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate(),i,h="";
 for(i=0;i<f;i++)h+='<div></div>';
 for(i=1;i<=n;i++){var s=y+"-"+("0"+(m+1)).slice(-2)+"-"+("0"+i).slice(-2),dots=ev[s]||[];
  if(kind=="tcal")h+='<button type="button" class="cld'+(s<tdy?" dim":"")+(s==tdy?" td":"")+(s==sel?" sel":"")+((cm[s]||[]).length>1&&days(s)>=0?" cx":"")+'" data-a="sday" data-i="'+s+'" data-hd="'+s+'" title="'+esc(dayHoverSummary(s))+'"><b>'+i+'</b><span>'+dots.slice(0,3).map(function(col){return '<i style="background:'+col+'"></i>'}).join("")+'</span></button>';
  else if(kind=="vcal")h+='<button type="button" class="cld'+(s==tdy?" td":"")+(s==sel?" sel":"")+((cm[s]||[]).length>1&&days(s)>=0?" cx":"")+'" data-a="cday" data-i="'+s+'"><b>'+i+'</b><span>'+dots.slice(0,3).map(function(x){return '<i style="background:'+x.c+(x.done?";opacity:.35":"")+'"></i>'}).join("")+'</span></button>';
  else h+='<button type="button" class="cld'+(s<tdy?" dim":"")+(s==tdy?" td":"")+(s==sel?" sel":"")+'" data-pka="dapply" data-v="'+s+'"><b>'+i+'</b><span>'+dots.slice(0,3).map(function(col){return '<i style="background:'+col+'"></i>'}).join("")+'</span></button>'}
 return h}
function calCarouselHtml(kind,y,m,ev,cm,sel,tdy,ariaLbl){var slides=[-1,0,1].map(function(off){var x=new Date(y,m+off,1),sy=x.getFullYear(),sm=x.getMonth(),mt=x.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
 return '<div class="cal-sl" role="group" aria-roledescription="slide" aria-label="'+esc(mt)+'"><div class="cgh">'+["M","T","W","T","F","S","S"].map(function(d){return '<span>'+d+'</span>'}).join("")+'</div><div class="cg">'+monthCellsHtml(sy,sm,kind,ev,cm,sel,tdy)+'</div></div>'}).join("");
 var stTxt=calAnn[kind]||"";
 return '<section aria-roledescription="carousel" aria-label="'+esc(ariaLbl)+'"><div class="cal-car" data-calcar="'+kind+'" tabindex="0" role="group" aria-label="Swipe left or right to change month">'+slides+'</div><p class="sr-only" role="status" aria-live="polite" data-calst="'+kind+'">'+esc(stTxt)+'</p></section>'}
function stepCalKind(kind,dir){
 if(kind=="tcal"){tcalM+=dir;tcalOpen=true;var b=monthOff(tcalM);calAnn.tcal=b.d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});render()}
 else if(kind=="vcal"){cal.m+=dir;cal.sel="";var b2=monthOff(cal.m);calAnn.vcal=b2.d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});render()}
 else if(kind=="pk"&&PK){PK.m+=dir;if(PK.m<0){PK.m=11;PK.y--}if(PK.m>11){PK.m=0;PK.y++}calAnn.pk=new Date(PK.y,PK.m,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"});drawPicker()}}
function scrollCalBy(kind,dir){var el=document.querySelector('[data-calcar="'+kind+'"]');if(!el||!el.clientWidth){stepCalKind(kind,dir);return}
 delete el.dataset.calLock;
 var rm=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 el.dataset.calBusy="1";
 if(el.scrollTo)el.scrollTo({left:(dir>0?2:0)*el.clientWidth,behavior:rm?"auto":"smooth"});else el.scrollLeft=(dir>0?2:0)*el.clientWidth;
 if(rm)setTimeout(function(){stepCalKind(kind,dir)},0)}
function initCalCarousels(root){if(!root||!root.querySelectorAll)return;
 var hasEnd="onscrollend" in window;
 [].forEach.call(root.querySelectorAll("[data-calcar]"),function(el){
  var kind=el.dataset.calcar,w=el.clientWidth;
  if(w>0){var prev=el.style.scrollBehavior;el.style.scrollBehavior="auto";el.dataset.calLock="1";el.scrollLeft=w;el.style.scrollBehavior=prev||"";setTimeout(function(){delete el.dataset.calLock},40)}
  if(el.dataset.calBound)return;
  el.dataset.calBound="1";
  var deb=null,settle=function(){if(el.dataset.calLock)return;var cw=el.clientWidth;if(!cw)return;var sl=el.scrollLeft;
   if(sl<cw*0.35){delete el.dataset.calBusy;stepCalKind(kind,-1)}
   else if(sl>cw*1.65){delete el.dataset.calBusy;stepCalKind(kind,1)}
   else{delete el.dataset.calBusy}};
  if(hasEnd)el.addEventListener("scrollend",settle);
  else el.addEventListener("scroll",function(){clearTimeout(deb);deb=setTimeout(settle,150)},{passive:true})});
 var wk=root.querySelector&&root.querySelector(".wk");
 if(wk){var initLeft=function(){var prev=wk.style.scrollBehavior;wk.style.scrollBehavior="auto";if(wkScrollLeft>=0)wk.scrollLeft=wkScrollLeft;else{var tdEl=wk.querySelector(".dy.on");if(tdEl)wk.scrollLeft=Math.max(0,tdEl.offsetLeft-wk.offsetLeft);wkScrollLeft=wk.scrollLeft}wk.style.scrollBehavior=prev||""};
  initLeft();
  if(!wk.dataset.wkBound){wk.dataset.wkBound="1";wk.addEventListener("scroll",function(){wkScrollLeft=wk.scrollLeft},{passive:true})}}}
function week(dSel){var h="",cm={},tm2={},tdy=td(),startOff=-7,endOff=62,sDiff=days(dSel);
 if(sDiff<startOff+2)startOff=sDiff-7;if(sDiff>endOff-2)endOff=sDiff+14;
 S.comps.forEach(function(c){if(c.status!="Won"&&c.status!="Lost")c.ms.forEach(function(m){if(!m.done)cm[m.date]=SC[c.status]})});
 S.tasks.forEach(function(t){if(!t.rep&&!t.done&&t.date)tm2[t.date]=1});
 for(var i=startOff;i<=endOff;i++){var d=new Date();d.setDate(d.getDate()+i);var s=ds(d),isTd=s==tdy,isSel=s==dSel,dot=cm[s]?(isSel?"#E9B93B":cm[s]):(tm2[s]?(isSel?"var(--ac)":"var(--sg)"):"transparent");
  h+='<button type="button" class="dy'+(isTd?" on":"")+(isSel&&!isTd?" sel":"")+'" data-a="sday" data-i="'+s+'" data-hd="'+s+'" title="'+esc(dayHoverSummary(s))+'"><small>'+d.toLocaleDateString("en-IN",{weekday:"short"}).toUpperCase()+'</small><b>'+d.getDate()+'</b><i style="background:'+dot+'"></i></button>'}
 return '<section class="wk-wrap" aria-roledescription="carousel" aria-label="Scrollable date strip"><button type="button" class="wk-arr" data-a="wkprev" aria-label="Previous week">‹</button><div class="wk" tabindex="0" role="group" aria-label="Dates — scroll or swipe sideways">'+h+'</div><button type="button" class="wk-arr" data-a="wknext" aria-label="Next week">›</button></section>'}
function vTodayCal(dSel){var mo=monthOff(tcalM),y=mo.y,m=mo.m,ev={},cm=clashMap(1),tdy=td();
 function put(d,c){(ev[d]=ev[d]||[]).push(c)}
 S.comps.forEach(function(c){if(c.status!="Won"&&c.status!="Lost")c.ms.forEach(function(x){if(!x.done)put(x.date,SC[c.status])})});
 S.goals.forEach(function(g){if(!isHab(g)&&g.due&&progOf(g)<100)put(g.due,"#4E6B4D")});
 S.tasks.forEach(function(t){if(!t.rep&&!t.mid&&!t.done&&t.date)put(t.date,"#1F2A22")});
 var mTitle=mo.d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
 return '<details id="tcal" class="tcal"'+(tcalOpen?" open":"")+'><summary>All future dates · '+mTitle+'</summary><div style="padding-top:8px"><div class="cal-nav"><button type="button" class="ib" data-a="tcprev" aria-label="Previous month">‹</button>'+monthYearSelectsHtml(y,m,"tcm","tcy")+'<button type="button" class="ib" data-a="tcnext" aria-label="Next month">›</button></div>'+calCarouselHtml("tcal",y,m,ev,cm,dSel,tdy,"Today calendar — swipe sideways or jump by month and year")+'<div class="row sp" style="margin-top:10px;flex-wrap:wrap;gap:8px"><span class="mu">Swipe months sideways, use arrows, or pick month/year.'+(tcalM!==0?' <button type="button" class="chip" data-a="tctd" style="margin:0 0 0 4px">Today</button>':"")+'</span><button type="button" class="btn s" style="padding:7px 12px" data-a="ntd" data-i="'+dSel+'">+ New task for '+fday(dSel)+'</button></div></div></details>'}
function startBy(eff,due){if(!eff||!due)return null;var need=Math.ceil(eff/2)+1,sb=plus(-need,due);return{d:sb,now:sb<=td()}}
function sbTxt(o){return o.now?"Start today":"Start by "+fday(o.d)}
function startNow(){var r=[];S.comps.forEach(function(c){if(["Interested","Registered","In progress"].indexOf(c.status)<0)return;var s=startBy(c.eff,c.date);if(s&&s.now&&days(c.date)>=0)r.push(c.name+" · due "+fdate(c.date))});S.goals.forEach(function(g){if(isHab(g)||progOf(g)>=100)return;var s=startBy(g.eff,g.due);if(s&&s.now&&days(g.due)>=0)r.push(g.t+" · due "+fdate(g.due))});return r}
function vToday(){var tdy=td(),d=selDay(),isFuture=d>tdy,canTick=!isFuture,ev=isEvening(),
 allD=sortT(tasksOn(d)),
 hasPrio=allD.some(function(t){return t.prio>0}),
 highN=allD.filter(function(t){return t.prio==2&&!isDone(t,d)}).length,
 visD=prioFlt=="high"?allD.filter(function(t){return t.prio==2}):(prioFlt=="med"?allD.filter(function(t){return t.prio>=1}):allD),
 cmpOn=compItemsOn(d),
 hb=S.goals.filter(function(g){return schedDueOn(g,d)}),
 glOn=S.goals.filter(function(g){return!!goalStepOn(g,d)}),
 tot=allD.length+hb.length,dn=allD.filter(function(t){return isDone(t,d)}).length+hb.filter(function(g){return g.hist.indexOf(d)>=0}).length,
 p=tot?dn/tot:0,nx=allD.filter(function(t){return!isDone(t,d)})[0],n=dt(d),up=upcoming(7),upRest=d==tdy?up.filter(function(u){return u.m.date>tdy}):[],
 sn=startNow(),rv=revList().length,dg=dueG().length+dueM().length,gTotal=hb.length+glOn.length,conf=tlConflicts(allD,d),gaps=planDay(d);
 return '<div><div class="mh"><div class="dt"><b>'+("0"+n.getDate()).slice(-2)+'</b><span>'+n.toLocaleDateString("en-IN",{month:"short"}).toUpperCase()+'<br>'+n.toLocaleDateString("en-IN",{weekday:"long"}).toUpperCase()+'</span></div><div class="sk">'+sky()+'</div><div class="br">'+branch(62,2+Math.round(p*4)+(p==1&&tot?1:0))+'</div></div>'+
 '<div class="gr">'+(d==tdy?greet()+'. <i>'+(p==1&&tot?"The page is complete.":"Here’s the page for today.")+'</i>':'Planning <i>'+fday(d)+'</i>')+'</div>'+
 '<div class="row sp" style="margin-bottom:8px"><span class="lb">'+dn+' of '+tot+' done'+(highN?' · '+highN+' high':'')+'</span><span class="lb">'+up.length+' date'+(up.length==1?"":"s")+' this week</span></div><div class="pr"><i style="width:'+p*100+'%"></i></div>'+
 (nx?'<div class="nt"><span class="lb" style="color:inherit;opacity:.75">'+(d==tdy?"Next up":"First up")+(nx.prio==2?" · ★ High priority":nx.prio==1?" · ◆ Med priority":"")+'</span><br><b>'+esc(nx.t)+'</b>'+(nx.time?" · "+nx.time:"")+'</div>':"")+'</div>'+
 week(d)+
 '<div class="wkpv"><span id="wkpvt">'+esc(dayHoverSummary(d))+'</span>'+(d!=tdy?'<button type="button" class="chip" data-a="sday" data-i="" style="margin:0">Today</button>':"")+'</div>'+
 vTodayCal(d)+
 (d==tdy&&dg?'<div class="nt gn" data-a="pop" style="cursor:pointer;margin-top:18px"><span class="lb" style="color:inherit;opacity:.75">Nudge</span><br><b>'+dg+' item'+(dg>1?"s":"")+' could use a little attention</b> →</div>':"")+
 (d==tdy&&sn.length?'<div class="nt" style="background:var(--leaf);margin-top:18px"><span class="lb" style="color:inherit;opacity:.75">Time to start</span><br><b>'+esc(sn.slice(0,2).join(" · "))+'</b>'+(sn.length>2?" +"+(sn.length-2)+" more":"")+'</div>':"")+
 (d==tdy&&ev&&rv?'<div class="nt" style="background:var(--mari);margin-top:18px;cursor:pointer" data-a="rev"><span class="lb" style="color:inherit;opacity:.75">Evening review</span><br><b>'+rv+' task'+(rv>1?"s":"")+' left. Move them to tomorrow?</b> →</div>':"")+
 sec("Dates",cmpOn.length+(upRest.length?" · "+upRest.length+" this week":""))+
 '<div class="pg">'+
 (cmpOn.length?cmpOn.map(function(u){var c=u.c,cl=clashMap(1)[u.m.date],lk=safeUrl(c.link);return '<div class="t"><div class="tm">'+(c.time||fdate(u.m.date))+'</div>'+(canTick?'<button class="cb'+(u.m.done?" on":"")+'" data-a="cmt" data-i="'+c.id+"|"+u.m.id+'" aria-label="Toggle milestone">'+CK+'</button>':'<span class="chip">'+(c.kind=="event"?"event":"date")+'</span>')+'<div class="f1" data-a="co" data-i="'+c.id+'" style="cursor:pointer"><span class="'+(u.m.done?"dn":"")+'"><b>'+esc(c.name)+'</b> · '+esc(u.m.type)+'</span><br><span class="stamp" style="--c:'+SC[c.status]+';margin:3px 0 0">'+c.status+'</span>'+(c.org?' <span class="chip">'+esc(c.org)+'</span>':"")+(c.loc?' <span class="chip">'+esc(c.loc)+'</span>':"")+(c.eff?' <span class="chip">'+c.eff+'h</span>':"")+(cl&&cl.length>1?' <span class="chip w">clash</span>':"")+(lk?' <a class="chip" data-a="nop" href="'+esc(lk)+'" target="_blank" rel="noopener">link ↗</a>':"")+'</div></div>'}).join(""):(!upRest.length?'<div class="mu" style="padding:6px 0">No competitions or events scheduled for '+(d==tdy?"today":fday(d))+'.</div>':""))+
 (upRest.length?'<div class="ag-sub">Upcoming this week</div>'+upRest.slice(0,4).map(function(u){var cl=clashMap()[u.m.date];return '<div class="t"><div class="tm" style="width:48px">'+fdate(u.m.date).toUpperCase()+'</div><div class="f1" data-a="co" data-i="'+u.c.id+'" style="cursor:pointer"><b>'+esc(u.c.name)+'</b><br><span class="stamp" style="--c:'+SC[u.c.status]+';margin:4px 0 0">'+u.m.type+'</span>'+(cl&&cl.length>1?' <span class="chip w">clash</span>':"")+'</div>'+cd(u.m)+'</div>'}).join(""):"")+
 '</div>'+
 sec(d==tdy?"Today’s tasks":fdate(d)+"’s tasks",allD.length+" scheduled")+'<div class="row" style="flex-wrap:wrap;gap:8px;margin-bottom:6px"><div class="seg" style="margin:0"><button class="'+(vw=="list"?"on":"")+'" data-a="vw" data-i="list">List</button><button class="'+(vw=="tl"?"on":"")+'" data-a="vw" data-i="tl">Timeline</button></div><button type="button" class="btn s" style="padding:7px 12px" data-a="ntd" data-i="'+d+'">+ New task</button><button type="button" class="btn s" style="padding:7px 12px" data-a="rm">+ Remind me</button><button type="button" class="btn s" style="padding:7px 12px" data-a="schimp">Scan schedule</button><button type="button" class="btn s" style="padding:7px 12px" data-a="thist">History</button>'+(gaps.length?'<button type="button" class="btn s" style="padding:7px 12px" data-a="fillday" data-i="'+d+'">Fill gaps ('+gaps.length+')</button>':"")+(d==tdy&&ev&&rv?'<button type="button" class="chip" data-a="rall" style="margin:0">Move to tomorrow</button>':"")+'</div>'+
 (hasPrio||prioFlt!="all"?'<div class="chips" style="padding:2px 0 6px">'+[["all","All ("+allD.length+")"],["high","★ High"],["med","◆ Med+"]].map(function(x){return '<button type="button" class="fl'+(prioFlt==x[0]?" on":"")+'" data-a="pflt" data-i="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div>':"")+
 '<div class="pg">'+(conf.msgs.length?'<div class="tlw">⚠️ '+esc(conf.msgs.slice(0,2).join(" · "))+'</div>':"")+(allD.length?(visD.length?(vw=="tl"?tlHtml(visD,d,conf):visD.map(function(t){return trow(t,d,conf.map)}).join("")):'<div class="empty" style="padding:18px 10px">No '+(prioFlt=="high"?"high":"medium+")+' priority tasks for this day.<br><button type="button" class="chip" data-a="pflt" data-i="all" style="margin-top:8px">Show all tasks</button></div>'):'<div class="empty">'+pot()+'No tasks for '+(d==tdy?"today":fday(d))+'.<br>Tap <b>+ New task</b> or <b>Scan schedule</b> to plan this day.</div>')+'</div>'+
 sec("Goals",gTotal+(d==tdy?" today":" on "+fdate(d)))+
 '<div class="pg">'+
 (hb.length?'<div class="ag-sub">Daily &amp; recurring</div>'+hb.map(function(g){var x=g.hist.indexOf(d)>=0;return '<div class="t'+(g.id==lastTog?" pop":"")+'"><div class="tm">'+(g.time||"daily")+'</div>'+(canTick?'<button class="cb'+(x?" on":"")+'" data-a="gtick" data-i="'+g.id+'" aria-label="Toggle habit">'+CK+'</button>':'<span class="chip">habit</span>')+'<div class="f1" data-a="gopen1" data-i="'+g.id+'" style="cursor:pointer"><span class="'+(x?"dn":"")+'">'+esc(g.t)+'</span><br><span class="chip g">streak '+streak(g)+'</span> <span class="chip">'+schedText(g)+'</span></div></div>'}).join(""):"")+
 (glOn.length?'<div class="ag-sub">Long &amp; short term</div>'+glOn.map(function(g){var rs=goalStepOn(g,d),pr=progOf(g),gdn=rs=="done",tag=gdn?"done today":rs=="due"?"due on this day":rs=="nudge"?"check-in due":"scheduled check-in";return '<div class="t"><div class="tm">'+(g.time||S.set.rem)+'</div>'+(d==tdy?'<button class="cb'+(gdn?" on":"")+'" data-a="'+(gdn?"gopen1":"gdid")+'" data-i="'+g.id+'" aria-label="Log progress today">'+CK+'</button>':'<span class="chip">goal</span>')+'<div class="f1" data-a="gopen1" data-i="'+g.id+'" style="cursor:pointer"><span class="'+(gdn?"dn":"")+'"><b>'+esc(g.t)+'</b></span><br><span class="chip '+(rs=="due"?"w":"g")+'">'+tag+'</span> <span class="chip">'+durSpanLabel(g)+' · '+pr+'%</span></div></div>'}).join(""):"")+
 (!gTotal?'<div class="mu" style="padding:6px 0">No goals or habits due for '+(d==tdy?"today":fday(d))+'.</div>':"")+
 '</div><button class="fab" data-a="ntd" data-i="'+d+'" aria-label="New task">+</button>'}
function cd(m){var n=days(m.date);return n<0?'<span class="chip">passed</span>':n==0?'<span class="chip w">due today</span>':n<=3?'<span class="chip w">'+n+'d left</span>':'<span class="chip g">'+n+'d left</span>'}
function revList(){return todayTasks().filter(function(t){return!t.rep&&!t.done})}
function revHtml(){var l=revList(),hb=S.goals.filter(function(g){return isHab(g)&&!isPausedOn(g,td())&&schedDue(g,td())&&g.hist.indexOf(td())<0});
 return '<div class="lb">End of day</div><h2 style="margin:4px 0 4px">Evening <em>review</em></h2><div class="mu" style="margin-bottom:8px">'+(l.length?l.length+" task"+(l.length>1?"s":"")+" left. Move them to tomorrow?":"Everything is done. Rest well.")+'</div>'+
 l.map(function(t){return '<div class="gn2"><b>'+esc(t.t)+'</b>'+(t.time?' <span class="chip">'+t.time+'</span>':"")+'<div class="row" style="margin-top:8px"><button class="btn" style="padding:7px 12px" data-a="rmv" data-i="'+t.id+'">Tomorrow</button><button class="btn s" style="padding:7px 12px" data-a="rdn" data-i="'+t.id+'">Done</button></div></div>'}).join("")+
 (hb.length?'<div class="lb" style="margin:14px 0 4px">Habits not done yet</div>'+hb.map(function(g){return '<div class="mu">• '+esc(g.t)+'</div>'}).join(""):"")+
 '<div class="row" style="margin-top:16px"><button class="btn s f1" data-a="close">Close</button>'+(l.length>1?'<button class="btn f1" data-a="rall">All to tomorrow</button>':"")+'</div>'}
function taskLogLabel(a){return a=="created"?"Created":a=="done"?"Completed":a=="undone"?"Marked not done":a=="moved"?"Rescheduled":a=="prio"?"Priority changed":a=="restored"?"Restored":"Updated"}
function taskMetaHtml(t){var ca=inferCreatedAt(t),cd2=t.completedAt||0,log=Array.isArray(t.log)?t.log.slice().reverse():[];
 var sum=['<span>Created: '+fmtStamp(ca)+'</span>','<span>Due: '+fdate(t.date)+(t.time?' '+t.time:'')+'</span>'];
 if(t.rep&&t.hist.length)sum.push('<span>Done '+t.hist.length+'×</span>');
 else if(t.done)sum.push('<span>Completed: '+(cd2?fmtStamp(cd2):'Yes')+'</span>');
 else if(t.updatedAt&&t.updatedAt!==ca)sum.push('<span>Updated: '+fmtStamp(t.updatedAt)+'</span>');
 return '<details class="tcal" style="margin-top:10px"><summary>Task activity &amp; timestamps</summary><div class="th-meta" style="margin-top:6px">'+sum.join("")+'</div>'+(log.length?'<div class="th-log">'+log.map(function(e){return '<div><b>'+taskLogLabel(e.a)+'</b>'+(e.n?' · '+esc(e.n):'')+' — '+fmtStamp(e.at)+'</div>'}).join("")+'</div>':'<div class="mu" style="padding-top:4px;font-size:12px">Future changes will be logged here.</div>')+'</details>'}
function taskHistoryEntries(){var entries=[],tdy=td();
 S.tasks.forEach(function(t){var ca=inferCreatedAt(t),doneDates=t.rep?(t.hist||[]).slice().sort().reverse():[];
  var sortAt=t.completedAt||(doneDates.length?((t.doneLog&&t.doneLog[doneDates[0]])||dt(doneDates[0]).getTime()):0)||t.updatedAt||ca||dt(t.date).getTime();
  entries.push({kind:"live",id:t.id,t:t.t,date:t.date,time:t.time||"",dur:t.dur||0,prio:t.prio||0,rep:t.rep||"",done:t.rep?doneDates.length>0:!!t.done,isDoneNow:t.rep?isDone(t,tdy):!!t.done,createdAt:ca,completedAt:t.completedAt||0,doneDates:doneDates,doneLog:t.doneLog||{},notes:t.notes||"",sortAt:sortAt})});
 (S.set.tlog||[]).forEach(function(d){entries.push({kind:"deleted",id:d.id,t:d.t,date:d.date,time:d.time||"",dur:d.dur||0,prio:d.prio||0,rep:d.rep||"",done:!!d.done,isDoneNow:!!d.done,createdAt:d.createdAt||0,completedAt:d.completedAt||0,deletedAt:d.deletedAt||0,doneDates:[],doneLog:{},notes:d.notes||"",sortAt:d.deletedAt||d.completedAt||d.createdAt||0})});
 return entries.sort(function(a,b){return(b.sortAt||0)-(a.sortAt||0)})}
function taskHistoryListHtml(){var all=taskHistoryEntries(),q=thQ.trim().toLowerCase(),tdy=td();
 var list=all.filter(function(e){
  if(thFlt=="done"&&!(e.kind=="live"&&e.done))return false;
  if(thFlt=="open"&&!(e.kind=="live"&&!e.isDoneNow))return false;
  if(thFlt=="del"&&e.kind!="deleted")return false;
  if(q&&(e.t+" "+(e.notes||"")).toLowerCase().indexOf(q)<0)return false;
  return true});
 if(!list.length)return '<div class="empty" style="padding:22px 10px">No matching task history yet.</div>';
 var out="",lastDay="";
 list.slice(0,120).forEach(function(e){var grpD=e.sortAt?ds(new Date(e.sortAt)):e.date,lbl=grpD==tdy?"Today":grpD==plus(-1)?"Yesterday":fday(grpD);
  if(lbl!=lastDay){out+='<div class="ag-sub">'+lbl+'</div>';lastDay=lbl}
  var stBadge=e.kind=="deleted"?'<span class="chip">Deleted</span>':(e.rep?'<span class="chip g">↻ '+e.rep+'</span>':(e.done?'<span class="chip g">Completed</span>':(e.date<tdy?'<span class="chip w">Overdue</span>':'<span class="chip">Open</span>')));
  var prBadge=e.prio==2?' <span class="chip p2">★ High</span>':(e.prio==1?' <span class="chip p1">◆ Med</span>':'');
  var meta=['<span>Scheduled: '+fdate(e.date)+(e.time?' '+e.time:'')+'</span>'];
  if(e.createdAt)meta.push('<span>Created: '+fmtStamp(e.createdAt)+'</span>');
  if(!e.rep&&e.completedAt){meta.push('<span>Done: '+fmtStamp(e.completedAt)+'</span>');if(e.createdAt&&e.completedAt>=e.createdAt)meta.push('<span>Took '+fmtSpan(e.completedAt-e.createdAt)+'</span>')}
  else if(e.rep&&e.doneDates.length){meta.push('<span>Done '+e.doneDates.length+'× ('+e.doneDates.slice(0,3).map(function(dd){var dl=e.doneLog&&e.doneLog[dd];return dl?fmtStamp(dl):fdate(dd)}).join(", ")+(e.doneDates.length>3?"…":"")+')</span>')}
  if(e.kind=="deleted"&&e.deletedAt)meta.push('<span>Deleted: '+fmtStamp(e.deletedAt)+'</span>');
  var actHtml=e.kind=="deleted"?'<button type="button" class="chip g" data-a="threst" data-i="'+esc(e.id)+'" style="margin:0">Restore</button>':'<button type="button" class="chip" data-a="thopen" data-i="'+esc(e.id)+'" style="margin:0">Open</button>';
  out+='<div class="th-card'+(e.kind=="deleted"?" del":"")+'"><div class="row sp" style="gap:8px;align-items:flex-start"><div class="f1" style="min-width:0"><b class="'+(e.kind=="live"&&e.done&&!e.rep?"dn":"")+'">'+esc(e.t)+'</b><div style="margin-top:3px">'+stBadge+prBadge+'</div></div>'+actHtml+'</div><div class="th-meta">'+meta.join("")+'</div></div>'});
 if(thFlt=="del"&&(S.set.tlog||[]).length)out+='<div style="margin-top:10px;text-align:right"><button type="button" class="ib" data-a="thclr">Clear deleted history</button></div>';
 return out}
function taskHistoryHtml(){var all=taskHistoryEntries(),live=all.filter(function(e){return e.kind=="live"}),dnN=live.filter(function(e){return e.done}).length,opN=live.filter(function(e){return!e.isDoneNow}).length,dlN=all.filter(function(e){return e.kind=="deleted"}).length;
 return '<div class="lb">Activity log</div><h2 style="margin:4px 0 4px">Task <em>history</em></h2><div class="mu" style="margin-bottom:6px">Track when past tasks were created, rescheduled, completed, or deleted.</div>'+
 '<div class="th-sum"><div class="stt"><b>'+live.length+'</b><small>active</small></div><div class="stt"><b>'+dnN+'</b><small>done</small></div><div class="stt"><b>'+opN+'</b><small>open</small></div><div class="stt"><b>'+dlN+'</b><small>deleted</small></div></div>'+
 '<input id="thq" placeholder="Search past tasks…" value="'+esc(thQ)+'" style="margin-bottom:6px">'+
 '<div class="chips" style="padding:2px 0 6px">'+[["all","All ("+all.length+")"],["done","Completed ("+dnN+")"],["open","Open ("+opN+")"],["del","Deleted ("+dlN+")"]].map(function(x){return '<button type="button" class="fl'+(thFlt==x[0]?" on":"")+'" data-a="thflt" data-i="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div>'+
 '<div id="thlist">'+taskHistoryListHtml()+'</div>'+
 '<div class="row" style="margin-top:12px"><button type="button" class="btn f1" data-a="close">Close</button></div>'}
function teHtml(t){return '<h2>Edit task</h2><div class="fld"><label>Title</label><input data-tf="t" value="'+esc(t.t)+'"></div><div class="grid2"><div class="fld"><label>Date</label><input type="date" data-tf="date" value="'+t.date+'"></div><div class="fld"><label>Time (optional)</label><input type="time" data-tf="time" value="'+t.time+'"></div></div><div class="grid2"><div class="fld"><label>Duration (min)</label><input type="number" min="0" step="5" data-tf="dur" value="'+(t.dur||"")+'"></div><div class="fld"><label>Priority</label><select data-tf="prio">'+prioOptsHtml(t.prio||0)+'</select></div></div><div class="fld"><label>Repeat</label><select data-tf="rep">'+repOptsHtml(t.rep)+'</select></div><label class="sw" style="margin:6px 0 8px"><input type="checkbox" data-tf="alarm"'+(t.alarm?" checked":"")+'> Alarmed notification (rings like phone alarm)</label><div class="mu" style="margin:-6px 0 8px;font-size:12px">Off = silent notification at task time · On = loud ringing alarm.</div><div class="fld"><label>Link</label><input data-tf="link" value="'+esc(t.link)+'" placeholder="https://"></div><div class="fld"><label>Notes</label><textarea data-tf="notes" rows="2">'+esc(t.notes)+'</textarea></div><div class="fld"><label>Subtasks</label><div id="sbl">'+subsHtml(t,1)+'</div><div class="row" style="margin-top:6px"><input id="sbi" data-ent placeholder="Add a subtask"><button class="btn s" data-a="sadd" data-i="'+t.id+'">Add</button></div></div>'+linkedNotesHtml("t:"+t.id)+taskMetaHtml(t)+'<div class="row" style="flex-wrap:wrap;margin-top:10px"><button class="btn s" data-a="mvtmr" data-i="'+t.id+'">→ Tomorrow</button><button class="btn s f1" data-a="ffocus" data-i="'+t.id+'">Focus on this</button><button class="btn f1" data-a="close">Done</button></div>'}
/* ---------- goals & habits ---------- */
function isHab(g){return g.kind=="daily"}
function wkCount(g,d){var a=weekStart(d),b=plus(6,a);return g.hist.filter(function(x){return x>=a&&x<=b}).length}
function schedDue(g,d){if(isPausedOn(g,d))return g.hist.indexOf(d)>=0;var s=g.sched;if(s.t=="daily")return true;if(s.t=="days")return s.d.indexOf(dow(d))>=0;return g.hist.indexOf(d)>=0||wkCount(g,d)<s.n}
function schedAny(g,d){var s=g.sched;return s.t=="daily"||(s.t=="days"&&s.d.indexOf(dow(d))>=0)}
function schedText(g){var s=g.sched,N=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];if(s.t=="daily")return "Every day";if(s.t=="weekly")return s.n+"× a week";if(s.d.length==5&&[1,2,3,4,5].every(function(x){return s.d.indexOf(x)>=0}))return "Weekdays";return s.d.slice().sort(function(a,b){return a-b}).map(function(x){return N[x]}).join(" ")||"No days"}
function schKey(g){var s=g.sched;if(s.t=="daily")return "daily";if(s.t=="weekly")return "w"+s.n;return(s.d.length==5&&[1,2,3,4,5].every(function(x){return s.d.indexOf(x)>=0}))?"weekdays":"custom"}
function applySched(g,k){if(k=="daily")g.sched={t:"daily",d:[0,1,2,3,4,5,6],n:3};else if(k=="weekdays")g.sched={t:"days",d:[1,2,3,4,5],n:3};else if(k=="custom")g.sched={t:"days",d:(g.sched.t=="days"&&g.sched.d.length)?g.sched.d:[1,3,5],n:3};else g.sched={t:"weekly",d:[],n:+k.slice(1)||3}}
function streak(g){var h=g.hist,f=g.frz,s=g.sched,n=0,i,d;
 if(s.t=="weekly"){var w=weekStart(),wkAnyP=function(ws){var k;for(k=0;k<7;k++)if(isPausedOn(g,plus(k,ws)))return true;return false};if(wkCount(g,w)>=s.n)n++;w=plus(-7,w);for(i=0;i<500&&s.n>0;i++){if(wkCount(g,w)>=s.n)n++;else if(!wkAnyP(w))break;w=plus(-7,w)}return n}
 d=td();if(h.indexOf(d)<0)d=plus(-1,d);
 for(i=0;i<730;i++){if(h.indexOf(d)>=0)n++;else if(f.indexOf(d)<0&&!isPausedOn(g,d)&&schedAny(g,d))break;d=plus(-1,d)}return n}
function progOf(g){return g.ms.length?Math.round(g.ms.filter(function(m){return m.done}).length/g.ms.length*100):g.prog}
function cadN(n){return n<=7?1:n<=14?2:n<=31?3:n<=90?5:6}
function cad(g){if(g.cad>0)return g.cad;if(!g.due)return 6;return cadN(Math.max(1,days(g.due)-days(g.start)))}
function durSpanLabel(g){if(isHab(g))return "Recurring";if(!g.due)return "Flexible";var span=Math.max(1,days(g.due)-days(g.start));if(span<=8)return "Within 1 week";if(span<=33)return "Within 1 month";if(span<=95)return "Within 3 months";if(span<=190)return "Within 6 months";return Math.round(span/30)+" months"}
function nextDate(g){if(isHab(g)||!g.due)return td();var d=days(g.due),c=cad(g);return d<=0?plus(1):(c>=d?g.due:plus(c))}
function hpend(g){return isHab(g)&&!isPausedOn(g,td())&&g.hist.indexOf(td())<0&&schedDue(g,td())&&g.snz!=td()&&(!g.time||nowHM()>=g.time)}
function dueG(){return S.goals.filter(function(g){if(isPausedOn(g,td()))return false;return isHab(g)?hpend(g):(progOf(g)<100&&g.next<=td())}).sort(function(a,b){return(a.due||"")>(b.due||"")?1:-1})}
function dueM(){var r=[];S.comps.forEach(function(c){if(c.status=="Won"||c.status=="Lost")return;c.ms.forEach(function(m){if(!m.done&&days(m.date)<=2&&m.snz!=td())r.push({c:c,m:m})})});return r.sort(function(a,b){return a.m.date>b.m.date?1:-1})}
function nagged(g){return g.sn.filter(function(x){return days(x)>=-7}).length>=3}
function sugg(g){if(!nagged(g))return "";return '<div class="sg">You’ve snoozed this a few times. '+(isHab(g)?'Try a fixed time you’ll actually be free.</div><button class="chip" data-a="gmove" data-i="'+g.id+'">Move reminder to 8 PM</button>':'Try breaking it into smaller milestones.</div><button class="chip" data-a="gbreak" data-i="'+g.id+'">Add milestones</button>')}
function heat(g,sm){var st=weekStart(plus(-77)),h="",i,d,t=td(),c;for(i=0;i<84;i++){d=plus(i,st);c="n";if(d<=t){if(g.hist.indexOf(d)>=0)c="f";else if(isPausedOn(g,d))c="p";else if(g.frz.indexOf(d)>=0)c="z";else if(d>=g.start&&schedAny(g,d)&&d<t)c="m"}h+='<i class="'+c+'" title="'+fdate(d)+'"></i>'}return '<div class="hm'+(sm?" sm":"")+'">'+h+'</div>'}
function canFreeze(g){var y=plus(-1),s=g.sched;if(!isHab(g)||isPausedOn(g,y)||s.t=="weekly"||!g.hist.length)return false;if(g.hist.indexOf(y)>=0||g.frz.indexOf(y)>=0)return false;if(s.t=="days"&&s.d.indexOf(dow(y))<0)return false;return!g.frz.some(function(x){return days(x)>=-7})}
function msRows(g){return g.ms.map(function(m){return '<div class="sbr"><button class="mc'+(m.done?" on":"")+'" data-a="gmt" data-i="'+g.id+"|"+m.id+'">'+CK+'</button><span class="f1 '+(m.done?"dn":"")+'">'+esc(m.t)+'</span><button class="ib" data-a="gmd" data-i="'+g.id+"|"+m.id+'">✕</button></div>'}).join("")}
function pauseBannerHtml(g){return '<div class="sg" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span>Paused'+(g.pauseWhy?' · '+esc(g.pauseWhy):'')+(g.pauseUntil?' until '+fdate(g.pauseUntil):'')+' · streak protected</span><button type="button" class="btn s" style="padding:5px 12px" data-a="gresume" data-i="'+g.id+'">Resume</button></div>'}
function hcard(g){var d=td(),dn=g.hist.indexOf(d)>=0,pzd=isPausedOn(g,d),w="",i,s=g.sched,N=["S","M","T","W","T","F","S"],dc2="";
 for(i=6;i>=0;i--){var x=plus(-i),pz=isPausedOn(g,x);w+='<div class="dd'+(g.hist.indexOf(x)>=0?" f":"")+(pz?" p":"")+(g.frz.indexOf(x)>=0?" z":"")+(i?"":" t0")+'"><small>'+N[dow(x)]+'</small><i></i></div>'}
 var k=schKey(g);if(k=="custom")dc2='<div class="chips">'+[1,2,3,4,5,6,0].map(function(x){return '<button class="fl'+(s.d.indexOf(x)>=0?" on":"")+'" data-a="gday" data-i="'+g.id+"|"+x+'">'+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][x]+'</button>'}).join("")+'</div>';
 return '<div class="gc" style="--c:'+(pzd?"#A87408":'#2E7D77')+(pzd?";opacity:.86":"")+'"><div class="row sp"><div class="f1"><span class="stamp">'+(pzd?"Paused":"Habit")+'</span> <button type="button" class="chip" data-a="gren" data-i="'+g.id+'" style="margin:0">edit name</button><h3>'+esc(g.t)+'</h3><div class="mu">'+schedText(g)+(s.t=="weekly"?" · "+wkCount(g,d)+"/"+s.n+" this week":"")+(g.time?" · "+g.time:"")+' · streak '+streak(g)+'</div></div><button class="cb big'+(dn?" on":"")+'" data-a="gtick" data-i="'+g.id+'" aria-label="Done today">'+CK+'</button></div><div class="dwk">'+w+'</div>'+(pzd?pauseBannerHtml(g):'<div class="row" style="gap:6px;margin-top:4px"><button type="button" class="chip" data-a="gpause" data-i="'+g.id+'" style="margin:0">Pause (exam / travel)</button></div>')+sugg(g)+
 '<details data-gid="'+g.id+'"'+(gopen[g.id]?" open":"")+'><summary>History &amp; schedule</summary><div class="fld" style="margin-top:8px"><label>Habit name</label><input data-gfld="t" data-gid="'+g.id+'" value="'+esc(g.t)+'"></div>'+heat(g)+'<div class="lb" style="margin:6px 0">Last 12 weeks · green done · yellow frozen · sand paused · red missed</div><div class="grid2"><div class="fld"><label>Schedule</label><select data-gfld="sch" data-gid="'+g.id+'">'+[["daily","Every day"],["weekdays","Weekdays"],["custom","Custom days"],["w2","2× a week"],["w3","3× a week"],["w4","4× a week"],["w5","5× a week"]].map(function(o){return '<option value="'+o[0]+'"'+(k==o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")+'</select></div><div class="fld"><label>Remind at</label><input type="time" data-gfld="time" data-gid="'+g.id+'" value="'+g.time+'"></div></div>'+dc2+linkedNotesHtml("g:"+g.id)+
 '<div class="row" style="margin-top:8px">'+(canFreeze(g)?'<button class="chip" data-a="gfrz" data-i="'+g.id+'">use streak freeze for yesterday</button>':'<span class="lb">Freeze: 1 per week after a miss</span>')+'<span class="f1"></span><button class="ib" data-a="gdel" data-i="'+g.id+'">remove</button></div></details></div>'}
function gcard(g){if(isHab(g))return hcard(g);var p=progOf(g),n=g.due?days(g.due):null,c=cad(g),done=p>=100,sb=startBy(g.eff,g.due),nt=g.time||S.set.rem,pzd=isPausedOn(g,td());
 return '<div class="gc" data-g="'+g.id+'" style="--c:'+(pzd?"#A87408":done?"#3E7D3A":g.kind=="long"?"#4E6B4D":"#A87408")+(pzd?";opacity:.86":"")+'"><div class="row sp" style="align-items:flex-start"><div class="f1"><span class="stamp">'+(pzd?"Paused":done?"Done":g.kind=="long"?"Long term":"Short term")+'</span> <span class="chip">'+durSpanLabel(g)+'</span> <button type="button" class="chip" data-a="gren" data-i="'+g.id+'" style="margin:0">edit name</button><h3>'+esc(g.t)+'</h3><div class="mu">'+(n==null?"no deadline":n<0?"overdue by "+(-n)+" days":"due "+fdate(g.due)+" · "+n+" days left")+(sb&&!done?" · "+sbTxt(sb):"")+'</div></div><div class="gp">'+branch(46,done?7:1+Math.round(p/20))+'</div></div><div class="row sp" style="margin:12px 0 6px"><span class="lb">Progress'+(g.ms.length?" · "+g.ms.filter(function(m){return m.done}).length+"/"+g.ms.length+" milestones":"")+'</span><span class="lb gv">'+p+'%</span></div><div class="pr"><i style="width:'+p+'%"></i></div>'+(g.ms.length?"":'<input class="rg" type="range" min="0" max="100" step="5" value="'+g.prog+'" data-gp="'+g.id+'">')+(pzd?pauseBannerHtml(g):"")+sugg(g)+
 '<div class="row sp" style="margin-top:8px;flex-wrap:wrap;gap:6px"><span class="lb">'+(done?"Completed":pzd?"Notifications paused":"Notify every "+c+"d at "+nt+" · next "+(g.next<=td()?"today":fdate(g.next)))+'</span>'+(done||pzd?"":'<div class="row" style="gap:6px"><button type="button" class="chip" data-a="gpause" data-i="'+g.id+'" style="margin:0">Pause</button><button type="button" class="chip" data-a="gdid" data-i="'+g.id+'" style="margin:0">did it today</button></div>')+'</div>'+
 '<details data-gid="'+g.id+'"'+(gopen[g.id]?" open":"")+'><summary>Milestones &amp; notification schedule</summary><div class="fld" style="margin-top:8px"><label>Goal name</label><input data-gfld="t" data-gid="'+g.id+'" value="'+esc(g.t)+'"></div>'+msRows(g)+'<div class="row" style="margin:6px 0 10px"><input data-ent placeholder="Add a milestone"><button class="btn s" data-a="gma" data-i="'+g.id+'">Add</button></div><div class="grid2"><div class="fld"><label>Deadline</label><input type="date" data-gfld="due" data-gid="'+g.id+'" value="'+g.due+'"></div><div class="fld"><label>Effort (hours)</label><input type="number" min="0" step="1" data-gfld="eff" data-gid="'+g.id+'" value="'+(g.eff||"")+'"></div></div><div class="grid2"><div class="fld"><label>Notify cadence</label><select data-gfld="cad" data-gid="'+g.id+'">'+[[0,"Auto by duration"],[1,"Every day"],[2,"Every 2 days"],[3,"Every 3 days"],[5,"Every 5 days"],[7,"Weekly"]].map(function(o){return '<option value="'+o[0]+'"'+(g.cad==o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")+'</select></div><div class="fld"><label>Notify at</label><input type="time" data-gfld="time" data-gid="'+g.id+'" value="'+g.time+'"></div></div>'+linkedNotesHtml("g:"+g.id)+'<div class="row" style="margin-top:8px"><span class="f1"></span><button class="ib" data-a="gdel" data-i="'+g.id+'">remove</button></div></details></div>'}
function notifBar(){if(!("Notification" in window))return "";var p=Notification.permission;return p=="default"?'<div class="nt gn"><b>Get nudges as notifications</b><br><span style="font-size:13px;opacity:.8">Allow alerts so reminders reach you too.</span><br><button class="chip" data-a="gnotif" style="margin-top:6px">enable notifications</button></div>':p=="granted"?'<div class="lb" style="margin-top:14px">Notifications on · manage Web Push in You → Reminders</div>':""}
function vGoals(){var l=S.goals.filter(function(g){return gf=="All"||(gf=="Short"&&g.kind=="short")||(gf=="Long"&&g.kind=="long")||(gf=="Daily"&&g.kind=="daily")}).sort(function(a,b){return(a.due||"")>(b.due||"")?1:-1});
 return hd("Grow slowly","Your <em>goals</em>",S.goals.length+" planted · "+dueG().length+" due a nudge")+notifBar()+'<div class="row" style="margin:16px 0 4px"><button class="chip" data-a="wr" style="margin:0">weekly review</button></div><div class="chips" style="margin-top:8px">'+["All","Daily","Short","Long"].map(function(s){return '<button class="fl'+(gf==s?" on":"")+'" data-a="gf" data-i="'+s+'">'+(s=="All"||s=="Daily"?(s=="Daily"?"Habits":s):s+" term")+'</button>'}).join("")+'</div>'+(l.map(gcard).join("")||'<div class="empty">'+pot()+'No goals here yet.<br>Plant one with +.</div>')+'<button class="fab" data-a="ng" aria-label="New goal">+</button>'}
function popG(g){var hab=isHab(g),n=hab?0:days(g.due),p=progOf(g);return '<div class="gn2"><div class="row sp"><div class="f1"><b>'+esc(g.t)+'</b><div class="mu">'+(hab?"Habit · streak "+streak(g):(n<0?"overdue":n==0?"due today":n+" days left")+" · "+p+"% done")+'</div></div><div class="gp">'+branch(34,1+(hab?Math.min(5,streak(g)):Math.round(p/20)))+'</div></div>'+sugg(g)+'<div class="row" style="margin-top:10px"><button class="btn" data-a="gpd" data-i="'+g.id+'" style="padding:8px 14px">Did it</button><button class="btn s" data-a="gsn" data-i="'+g.id+'" style="padding:8px 14px">Snooze</button></div></div>'}
function popM(x){var n=days(x.m.date);return '<div class="gn2"><b>'+esc(x.c.name)+'</b><div class="mu">'+x.m.type+' · '+(n<0?"overdue":n==0?"due today":n==1?"tomorrow":n+" days left")+'</div><div class="row" style="margin-top:10px"><button class="btn" data-a="mdone" data-i="'+x.c.id+"|"+x.m.id+'" style="padding:8px 14px">Mark done</button><button class="btn s" data-a="msn" data-i="'+x.c.id+"|"+x.m.id+'" style="padding:8px 14px">Snooze</button></div></div>'}
function popHtml(){return '<div class="lb">A gentle nudge</div><h2 style="margin:4px 0 2px">Time to tend your <em>garden</em></h2><div class="mu" style="margin-bottom:6px">A little progress today keeps everything growing.</div>'+dueG().map(popG).join("")+dueM().map(popM).join("")+'<div class="row" style="margin-top:16px"><button class="btn s f1" data-a="close">Later</button><button class="btn f1" data-a="gopen">Open goals</button></div>'}
function popup(){if(!dueG().length&&!dueM().length){if(sheetOpen())close();return}fill(popHtml())}
function wrHtml(){var ws=weekStart(),we=plus(6,ws),t=td(),i,tk=0,fo=0,d;for(i=0;i<7;i++){d=plus(i,ws);tk+=S.stats[d]||0;fo+=S.focus[d]||0}
 var hb=S.goals.filter(isHab).map(function(g){var done=g.hist.filter(function(x){return x>=ws&&x<=we}).length,sch=0,k;if(g.sched.t=="weekly")sch=g.sched.n;else for(k=0;k<7;k++){d=plus(k,ws);if(d<=t&&d>=g.start&&!isPausedOn(g,d)&&schedAny(g,d))sch++}return{g:g,done:done,sch:sch}});
 var weak=hb.filter(function(x){return x.sch>=2&&x.done/x.sch<.6})[0],ms=0,nx=upcoming(7).length;S.comps.forEach(function(c){c.ms.forEach(function(m){if(m.done&&m.date>=ws&&m.date<=we)ms++})});
 return '<div class="lb">This week · '+fdate(ws)+' – '+fdate(we)+'</div><h2 style="margin:4px 0 10px">Weekly <em>review</em></h2><div class="grid3"><div class="stt"><b>'+tk+'</b><small>tasks done</small></div><div class="stt"><b>'+fo+'</b><small>focus min</small></div><div class="stt"><b>'+nx+'</b><small>dates ahead</small></div></div>'+
 (hb.length?'<div class="lb" style="margin:16px 0 6px">Habits</div>'+hb.map(function(x){var p=x.sch?Math.min(100,x.done/x.sch*100):0;return '<div style="margin:8px 0"><div class="row sp"><span>'+esc(x.g.t)+'</span><span class="lb">'+x.done+'/'+x.sch+'</span></div><div class="pr" style="height:8px;margin-top:4px"><i style="width:'+p+'%"></i></div></div>'}).join(""):"")+
 '<div class="lb" style="margin:16px 0 6px">Goals</div>'+(S.goals.filter(function(g){return!isHab(g)}).map(function(g){return '<div class="row sp" style="margin:6px 0"><span>'+esc(g.t)+'</span><span class="lb">'+progOf(g)+'%</span></div>'}).join("")||'<div class="mu">No goals yet.</div>')+
 '<div class="sg" style="margin-top:16px">'+(weak?'“'+esc(weak.g.t)+'” was done '+weak.done+' of '+weak.sch+' times. Pick a fixed time for it and set a reminder.':tk+ms>0?"A steady week. "+ms+" milestone"+(ms==1?"":"s")+" completed. Keep the rhythm.":"A quiet week. Pick one small thing to start tomorrow.")+'</div><div class="row" style="margin-top:14px"><button class="btn f1" data-a="close">Close</button></div>'}
/* ---------- competitions ---------- */
function clashMap(incGoals){var m={};S.comps.forEach(function(c){if(c.status=="Won"||c.status=="Lost")return;c.ms.forEach(function(x){if(!x.done&&x.type!="Registration"&&x.type!="Result")(m[x.date]=m[x.date]||[]).push(c.name+" – "+x.type+(c.time?" ("+c.time+")":""))})});if(incGoals)S.goals.forEach(function(g){if(!isHab(g)&&g.due&&progOf(g)<100)(m[g.due]=m[g.due]||[]).push("Goal: "+g.t)});return m}
function clashes(){if(window.SKH&&SKH.trackedClashes){var r=SKH.trackedClashes();return (r.hardDays||[]).concat(r.softDays||[])}var m=clashMap(),out=[];Object.keys(m).sort().forEach(function(d){if(m[d].length>1&&days(d)>=0)out.push({d:d,l:m[d]})});return out}
function nextMs(c){return c.ms.filter(function(m){return!m.done}).sort(function(a,b){return a.date>b.date?1:-1})[0]}
function ticket(c){var i=ST.indexOf(c.status),n=c.date?days(c.date):0,pl="",nm=nextMs(c),sb=startBy(c.eff,c.date),cx=((clashMap()[c.date])||[]).length>1,j,lk=safeUrl(c.link),sh=!!c.sharedId;
 for(j=0;j<5;j++)pl+=(j?"<u></u>":"")+'<i class="'+(j<=i?"f":"")+'"></i>';
 return '<div class="tk" style="--c:'+SC[c.status]+'"><div class="mn"><div data-a="co" data-i="'+c.id+'" style="cursor:pointer"><span class="stamp">'+c.status+'</span>'+(c.kind=="event"?' <span class="chip">event</span>':"")+'<h3>'+esc(c.name)+'</h3><div class="mu">'+esc(c.org||"Organizer not set")+' · '+(nm?nm.type+" "+fdate(nm.date)+(c.time?" · "+c.time:""):"no open dates")+(c.loc?" · "+esc(c.loc):"")+'</div></div><div class="pl">'+pl+'</div>'+((sb&&!["Submitted","Result awaited","Won","Lost"].includes(c.status))||cx||sh||c.eff?'<div>'+(sh?'<span class="chip g">team · '+((c.members&&c.members.length)||1)+'</span> ':"")+(c.eff?'<span class="chip">'+c.eff+'h</span> ':"")+(sb&&!["Submitted","Result awaited","Won","Lost"].includes(c.status)?'<span class="chip '+(sb.now?"w":"g")+'">'+sbTxt(sb)+'</span> ':"")+(cx?'<span class="chip w">clash</span>':"")+'</div>':"")+'<div class="row sp" style="margin-top:8px;flex-wrap:wrap;gap:8px"><select data-st="'+c.id+'">'+ST.map(function(s){return '<option'+(s==c.status?" selected":"")+'>'+s+'</option>'}).join("")+'</select><div>'+(lk?'<a class="chip" href="'+esc(lk)+'" target="_blank" rel="noopener">page ↗</a> ':"")+'<button class="ib" data-a="dc" data-i="'+c.id+'">remove</button></div></div></div><div class="sb">'+(!c.date?'<small>NO DATE</small>':n<0?'<small>PASSED</small>':'<b>'+n+'</b><small>'+(n==1?"DAY":"DAYS")+'</small>')+'</div></div>'}
function vCal(){var mo=monthOff(cal.m),y=mo.y,m=mo.m,ev={},cm=clashMap(),tdy=td();
 function put(d,o){(ev[d]=ev[d]||[]).push(o)}
 S.comps.forEach(function(c){c.ms.forEach(function(x){put(x.date,{c:SC[c.status],t:c.name+" – "+x.type+(c.time?" · "+c.time:""),meta:[c.org,c.eff?c.eff+"h":"",c.loc].filter(Boolean).join(" · "),done:x.done,cid:c.id})})});
 var sel=cal.sel&&ev[cal.sel]?ev[cal.sel]:[],mPfx=y+"-"+("0"+(m+1)).slice(-2)+"-",mKeys=Object.keys(ev).filter(function(k){return k.indexOf(mPfx)==0}).sort();
 return '<div class="cal-nav" style="margin-top:14px"><button type="button" class="ib" data-a="cprev" aria-label="Previous month">‹</button>'+monthYearSelectsHtml(y,m,"cm","cy")+'<button type="button" class="ib" data-a="cnext" aria-label="Next month">›</button></div>'+calCarouselHtml("vcal",y,m,ev,cm,cal.sel,tdy,"Dates calendar — swipe sideways or jump by month and year")+(cal.m!==0?'<div style="margin-top:6px"><button type="button" class="chip" data-a="ctd" style="margin:0">Jump to today</button></div>':"")+(cal.sel?'<div class="lb" style="margin:14px 0 4px">'+fday(cal.sel)+'</div>'+(sel.length?sel.map(function(x){return '<div class="t"><i class="dot" style="background:'+x.c+'"></i><div class="f1" data-a="co" data-i="'+x.cid+'" style="cursor:pointer"><span class="'+(x.done?"dn":"")+'">'+esc(x.t)+'</span>'+(x.meta?'<div class="mu">'+esc(x.meta)+'</div>':"")+'</div></div>'}).join(""):'<div class="mu">No competitions or events on this day.</div>'):'<div class="mu" style="margin-top:10px">Swipe sideways or use month/year selectors. Tap a day to filter. Red ring = clash.</div>'+(mKeys.length?'<div class="lb" style="margin:14px 0 4px">In '+mo.d.toLocaleDateString("en-IN",{month:"long"})+'</div>'+mKeys.map(function(k){return ev[k].map(function(x){return '<div class="t"><div class="tm">'+fdate(k)+'</div><i class="dot" style="background:'+x.c+'"></i><div class="f1" data-a="co" data-i="'+x.cid+'" style="cursor:pointer"><span class="'+(x.done?"dn":"")+'">'+esc(x.t)+'</span>'+(x.meta?'<div class="mu">'+esc(x.meta)+'</div>':"")+'</div></div>'}).join("")}).join(""):""))}
function vComps(){var cl=window.SKH&&SKH.trackedClashes?SKH.trackedClashes():{hardDays:clashes(),softDays:[],compatibleDays:[]},h=hd("Schedule","Competitions &amp; <em>events</em>",S.comps.length+" tracked");
 if(window.SKH&&SKH.invitesHtml)h+=SKH.invitesHtml();
 if(cl.hardDays&&cl.hardDays.length)h+='<div class="nt" style="background:var(--rose);margin:16px 0 4px"><span class="lb" style="color:inherit;opacity:.75">Hard clash</span><br><b>'+cl.hardDays.length+' day'+(cl.hardDays.length>1?"s":"")+' with overlapping live events</b><br><span style="font-size:13px">'+cl.hardDays.slice(0,2).map(function(c){return fday(c.d)+": "+esc(c.l.join(" + "))}).join("<br>")+'</span>'+(window.SKH&&SKH.hasCompare?'<div style="margin-top:8px"><button type="button" class="btn s" style="padding:6px 12px;font-size:12px" data-a="dscmpday" data-i="'+cl.hardDays[0].d+'">Compare events</button></div>':"")+'</div>';
 else if(cl.softDays&&cl.softDays.length)h+='<div class="nt" style="background:var(--mari);margin:16px 0 4px"><span class="lb" style="color:inherit;opacity:.75">Busy day</span><br><b>'+cl.softDays.length+' day'+(cl.softDays.length>1?"s":"")+' with multiple deadlines</b><br><span style="font-size:13px">'+cl.softDays.slice(0,2).map(function(c){return fday(c.d)+": "+esc(c.l.join(" + "))}).join("<br>")+'</span>'+(window.SKH&&SKH.hasCompare?'<div style="margin-top:8px"><button type="button" class="btn s" style="padding:6px 12px;font-size:12px" data-a="dscmpday" data-i="'+cl.softDays[0].d+'">Compare &amp; plan</button></div>':"")+'</div>';
 h+='<div class="row" style="margin:16px 0 4px;gap:8px;flex-wrap:wrap"><div class="seg" style="margin:0"><button class="'+(cv=="tickets"?"on":"")+'" data-a="cvv" data-i="tickets">Tickets</button><button class="'+(cv=="cal"?"on":"")+'" data-a="cvv" data-i="cal">Calendar</button><button class="'+(cv=="disc"?"on":"")+'" data-a="cvv" data-i="disc">Discover</button></div><button class="chip" data-a="imp" style="margin:0">+ import link / poster</button><button class="chip" data-a="cjoin" style="margin:0">+ join team</button></div>';
 if(cv=="disc")return h+((window.SKH&&SKH.discoverHtml)?SKH.discoverHtml():'<div class="empty">Discover isn’t ready yet.</div>');
 if(cv=="cal")return h+vCal()+'<button class="fab" data-a="nc" aria-label="Add competition or event">+</button>';
 var l=S.comps.filter(function(c){return(cflt=="All"||(c.kind||"competition")==cflt)&&(flt=="All"||c.status==flt)}).sort(function(x,y){return(x.date||"9")>(y.date||"9")?1:-1});
 return h+'<div class="chips" style="margin-top:8px;padding-bottom:2px">'+[["All","All types"],["competition","Competitions"],["event","Events"]].map(function(x){return '<button class="fl'+(cflt==x[0]?" on":"")+'" data-a="cflt" data-i="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div><div class="chips" style="margin-top:2px">'+["All"].concat(ST).map(function(s){return '<button class="fl'+(flt==s?" on":"")+'" data-a="flt" data-i="'+s+'">'+s+'</button>'}).join("")+'</div>'+(l.map(ticket).join("")||'<div class="empty">'+pot()+'No competitions or events here yet.</div>')+'<button class="fab" data-a="nc" aria-label="Add competition or event">+</button>'}
function compHtml(c){var sb=startBy(c.eff,c.date),fin=["Won","Lost","Result awaited"].indexOf(c.status)>=0,ln=S.notes.filter(function(n){return n.link=="c:"+c.id}),ms=c.ms.slice().sort(function(a,b){return a.date>b.date?1:-1});
 return '<div class="ed sc"><div class="row sp"><button class="ib" data-a="cclose">← Back</button><span class="mu">Auto-saved</span><button class="ib" data-a="cics" data-i="'+c.id+'">Calendar file</button></div><input class="ti" data-cf="name" value="'+esc(c.name)+'" placeholder="Competition or event name">'+
 '<div class="grid2"><div class="fld"><label>Type</label><select data-cf="kind"><option value="competition"'+(c.kind!="event"?" selected":"")+'>Competition</option><option value="event"'+(c.kind=="event"?" selected":"")+'>Event / Session</option></select></div><div class="fld"><label>Status</label><select data-cf="status">'+ST.map(function(s){return '<option'+(s==c.status?" selected":"")+'>'+s+'</option>'}).join("")+'</select></div></div>'+
 '<div class="grid2"><div class="fld"><label>Organizer</label><input data-cf="org" value="'+esc(c.org)+'"></div><div class="fld"><label>Time (optional)</label><input type="time" data-cf="time" value="'+esc(c.time)+'"></div></div>'+
 '<div class="grid2"><div class="fld"><label>Venue / Platform</label><input data-cf="loc" value="'+esc(c.loc)+'" placeholder="Online or location"></div><div class="fld"><label>Link</label><input data-cf="link" value="'+esc(c.link)+'" placeholder="https://"></div></div>'+((c.teamSize||c.eligibility||c.category||c.mode)?'<div class="chips" style="padding:2px 0 4px">'+(c.category?'<span class="chip">'+esc(c.category)+'</span> ':"")+(c.mode?'<span class="chip">'+esc(c.mode)+'</span> ':"")+(c.teamSize?'<span class="chip g">Team: '+esc(c.teamSize)+'</span> ':"")+(c.eligibility?'<span class="chip">'+esc(c.eligibility)+'</span>':"")+'</div>':"")+
 '<div class="grid2"><div class="fld"><label>Fee</label><input data-cf="fee" value="'+esc(c.fee)+'" placeholder="0"></div><div class="fld"><label>Prize</label><input data-cf="prize" value="'+esc(c.prize)+'" placeholder="0"></div></div>'+
 '<div class="fld"><label>Details &amp; agenda</label><textarea data-cf="desc" rows="2" placeholder="Tracks, rules, speakers, notes…">'+esc(c.desc)+'</textarea></div>'+
 '<div class="fld"><label>Team members (comma separated)</label><input data-cf="team" value="'+esc(c.team.join(", "))+'"></div>'+
 (window.SKH&&SKH.shareHtml?SKH.shareHtml(c):"")+
 sec("Dates &amp; milestones",c.ms.filter(function(m){return m.done}).length+"/"+c.ms.length)+'<div class="mu" style="margin-bottom:6px">Each date appears on Today &amp; Calendar and sends reminders.</div>'+ms.map(function(m){return '<div class="sbr" style="flex-wrap:wrap"><button class="mc'+(m.done?" on":"")+'" data-a="cmt" data-i="'+c.id+"|"+m.id+'">'+CK+'</button><span class="f1 '+(m.done?"dn":"")+'">'+esc(m.type)+'</span><input type="date" data-mf="'+m.id+'" value="'+esc(m.date)+'" style="width:auto;min-width:130px;padding:6px 8px;font-size:13px"><button class="ib" data-a="cmd" data-i="'+c.id+"|"+m.id+'">✕</button></div>'}).join("")+
 '<div class="row" style="margin-top:8px;flex-wrap:wrap"><select id="mty" style="width:auto;flex:1 1 110px">'+MT.map(function(x){return '<option>'+x+'</option>'}).join("")+'</select><input id="mdt" type="date" value="'+plus(7)+'" style="width:auto;flex:1 1 130px"><button class="btn s" data-a="cma" data-i="'+c.id+'">Add</button></div>'+
 sec("Hours &amp; plan",sb?sbTxt(sb):"")+'<div class="fld"><label>Hours / effort estimate</label><input type="number" min="0" data-cf="eff" value="'+(c.eff||"")+'"></div>'+(sb?'<div class="mu">'+(sb.now?"With about 2 hours a day, you should start today.":"With about 2 hours a day, start by "+fday(sb.d)+".")+'</div>':"")+
 sec("Checklist",c.chk.filter(function(x){return x.done}).length+"/"+c.chk.length)+c.chk.map(function(x){return '<div class="sbr"><button class="mc'+(x.done?" on":"")+'" data-a="ckt" data-i="'+c.id+"|"+x.id+'">'+CK+'</button><span class="f1 '+(x.done?"dn":"")+'">'+esc(x.t)+'</span><button class="ib" data-a="ckd" data-i="'+c.id+"|"+x.id+'">✕</button></div>'}).join("")+'<div class="row" style="margin-top:6px"><input data-ent placeholder="e.g. ID proof, demo video, GitHub link"><button class="btn s" data-a="cka" data-i="'+c.id+'">Add</button></div>'+
 sec("Submissions",c.subs.length+"")+c.subs.map(function(s){var slk=safeUrl(s.link);return '<div class="gn2"><div class="row sp"><b>'+esc(s.ver)+' · '+esc(s.status)+'</b><button class="ib" data-a="sbd" data-i="'+c.id+"|"+s.id+'">✕</button></div><div class="mu">'+fdate(s.at)+(s.score?" · score "+esc(s.score):"")+'</div>'+(slk?'<a class="chip" data-a="nop" href="'+esc(slk)+'" target="_blank" rel="noopener">link ↗</a>':(s.link?'<div class="mu">'+esc(s.link)+'</div>':""))+(s.fb?'<div style="margin-top:4px;font-size:14px">'+esc(s.fb)+'</div>':"")+'</div>'}).join("")+
 '<div class="grid2" style="margin-top:8px"><input id="sv1" placeholder="Version (v'+(c.subs.length+1)+')"><select id="sv2">'+["Draft","Submitted","Accepted","Rejected"].map(function(x){return '<option>'+x+'</option>'}).join("")+'</select></div>'+vaultCompHtml()+'<input id="sv3" placeholder="Submission link or proof" style="margin-top:8px"><div class="grid2" style="margin-top:8px"><input id="sv4" placeholder="Feedback"><input id="sv5" placeholder="Score"></div><button class="btn s" data-a="sbm" data-i="'+c.id+'" style="margin-top:8px;width:100%">Log submission</button>'+
 sec("Notes",ln.length+"")+ln.map(function(n){return '<div class="t"><div class="f1" data-a="nopen" data-i="'+n.id+'" style="cursor:pointer"><b>'+esc(n.title||"Untitled")+'</b></div></div>'}).join("")+'<button class="btn s" data-a="nnew" data-i="c:'+c.id+'" style="margin-top:6px">+ New linked note</button>'+
 (fin?sec("Lessons learned","")+'<div class="mu" style="margin-bottom:6px">What went well? What would you change? What did you learn?</div><textarea data-cf="refl" rows="5" placeholder="Write your reflection…">'+esc(c.refl)+'</textarea>':"")+
 '<div class="row" style="margin:22px 0 40px"><button class="btn s f1" data-a="cdel" data-i="'+c.id+'">Delete competition</button></div></div>'}
function drawComp(){var c=getC(dc);if(!c){$("cd").innerHTML="";return}var el=$("cd").firstChild,sc=el?el.scrollTop:0;$("cd").innerHTML=compHtml(c);if($("cd").firstChild)$("cd").firstChild.scrollTop=sc}
function openComp(id){var was=!!dc;dc=id;$("cd").innerHTML="";drawComp();if(!was)navPushWeb()}
function cdClose(){var e=$("cd").firstChild;dc=null;if(e){e.classList.add("out");setTimeout(function(){$("cd").innerHTML="";render()},220)}else render()}
/* ---------- notes ---------- */
var TPL={"Blank":"","Brainstorm":"# The idea\n\n## Why it matters\n\n## First steps\n[ ] \n\n## Risks\n","Post-mortem":"# What happened\n\n## What went well\n\n## What to improve\n\n## Next time\n[ ] ","Meeting notes":"# Who and when\n\n## Agenda\n\n## Decisions\n\n## Action items\n[ ] ","Checklist":"[ ] \n[ ] \n[ ] "};
var NOTE_URL_RE=/(?:https?:\/\/[^\s<>"')]+|(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:com|in|org|io|app|dev|net|ai|edu|gov|co|me|be|gg|ly|xyz|tech|info)(?:\/[^\s<>"')]*)?)/gi;
function decodeHtmlEnt(s){return String(s||"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")}
function normNoteUrl(raw){var u=String(raw||"").replace(/[.,;:!?]+$/,"").trim();if(!u)return "";if(/^[a-z][a-z0-9+.-]*:/i.test(u)&&!/^https?:\/\//i.test(u))return "";if(!/^https?:\/\//i.test(u))u="https://"+u;return safeUrl(u)}
function extractFirstNoteUrl(text){var s=String(text||""),m;NOTE_URL_RE.lastIndex=0;while((m=NOTE_URL_RE.exec(s))){var u=normNoteUrl(m[0]);if(u)return u}return ""}
function domainOfUrl(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return String(u||"").replace(/^https?:\/\/(www\.)?/i,"").split("/")[0]}}
function fallbackLinkPrev(u){var dom=domainOfUrl(u),p="";try{var ux=new URL(u);p=ux.pathname.replace(/^\/+|\/+$/g,"").split("/").filter(Boolean).pop()||""}catch(e){}return{url:u,domain:dom,title:p?decodeURIComponent(p).replace(/[-_]+/g," "):dom,image:"",at:0}}
function fmtInline(raw){var tokens=[],s=String(raw||"").replace(NOTE_URL_RE,function(match){var clean=match.replace(/[.,;:!?]+$/,""),tail=match.slice(clean.length),href=normNoteUrl(clean);if(!href)return match;var id="\u0000L"+tokens.length+"\u0000";tokens.push('<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" data-nlink="1">'+esc(clean)+'</a>');return id+tail});
 s=esc(s);
 s=s.replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/gi,"<u>$1</u>");
 s=s.replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>");
 s=s.replace(/\*([^*\n]+)\*/g,"<strong>$1</strong>");
 s=s.replace(/(^|[^a-zA-Z0-9])_([^_\n]+)_(?=$|[^a-zA-Z0-9])/g,"$1<em>$2</em>");
 s=s.replace(/~([^~\n]+)~/g,"<s>$1</s>");
 s=s.replace(/\u0000L(\d+)\u0000/g,function(_,idx){return tokens[+idx]||""});
 return s}
function htmlToPlainText(html){var s=String(html||"");if(!s)return "";
 s=s.replace(/<br\s*\/?>/gi,"\n").replace(/<\/(h[1-6]|p|div|blockquote|li)>/gi,"\n").replace(/<[^>]*>/g,"");
 s=decodeHtmlEnt(s).replace(/\r\n?/g,"\n").replace(/\n{3,}/g,"\n\n");
 return s.replace(/\s+$/,"")}
function sanitizeNoteHtml(raw){var s=String(raw||"");if(!s)return "";
 s=s.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|iframe|object|embed|svg|math)\b[\s\S]*?<\/\1>/gi,"").replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*\/?>/gi,"");
 var allow={h1:1,h2:1,p:1,div:1,blockquote:1,br:1,ul:1,ol:1,li:1,b:1,strong:1,i:1,em:1,u:1,s:1,a:1};
 var tagMap={strike:"s",del:"s",h3:"h2",h4:"h2",h5:"h2",h6:"h2"};
 var out="",last=0,badA=0,m,re=/<(\/?)([a-z][a-z0-9]*)([^>]*)>/gi;
 while((m=re.exec(s))){
  if(m.index>last)out+=s.slice(last,m.index).replace(/[<>]/g,function(c){return c=="<"?"&lt;":"&gt;"});
  last=re.lastIndex;
  var closeTag=!!m[1],nm=tagMap[m[2].toLowerCase()]||m[2].toLowerCase(),attrs=m[3]||"";
  if(!allow[nm])continue;
  if(nm=="br"){if(!closeTag)out+="<br>";continue}
  if(nm=="a"){
   if(closeTag){if(badA>0)badA--;else out+="</a>";continue}
   var hm=attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
   var href=hm?normNoteUrl(decodeHtmlEnt(hm[1]!=null?hm[1]:(hm[2]!=null?hm[2]:hm[3]))):"";
   if(!href){badA++;continue}
   out+='<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer" data-nlink="1">';
   continue;
  }
  out+=closeTag?"</"+nm+">":"<"+nm+">";
 }
 if(last<s.length)out+=s.slice(last).replace(/[<>]/g,function(c){return c=="<"?"&lt;":"&gt;"});
 return htmlToPlainText(out).trim()?out:""}
function noteLineMeta(l){var sp=(String(l||"").match(/^( +)/)||["",""])[1].length,ind=Math.min(4,Math.floor(sp/2)),rest=String(l||"").slice(sp);
 var cm=rest.match(/^\[( |x)\] ?(.*)$/i);if(cm)return{kind:"chk",ind:ind,done:cm[1].toLowerCase()=="x",text:cm[2]};
 if(/^# /.test(rest))return{kind:"h1",ind:ind,text:rest.slice(2)};
 if(/^##+ /.test(rest))return{kind:"h2",ind:ind,text:rest.replace(/^##+ /,"")};
 return{kind:"ln",ind:ind,text:rest}}
function legacyBodyToParts(body){var html="",chk=[];
 String(body||"").replace(/\r\n?/g,"\n").split("\n").forEach(function(l){
  var m=noteLineMeta(l);
  if(m.kind=="chk"){chk.push({id:uid(),t:m.text,done:m.done});return}
  var tx=fmtInline(m.text),tag=m.kind=="h1"?"h1":(m.kind=="h2"?"h2":"div");
  var inner=tx||"<br>",seg="<"+tag+">"+inner+"</"+tag+">";
  for(var i=0;i<m.ind;i++)seg="<blockquote>"+seg+"</blockquote>";
  html+=seg;
 });
 return{html:sanitizeNoteHtml(html),chk:chk}}
function plainNoteBody(n){if(!n)return "";var parts=[],pt=htmlToPlainText(n.html||"");if(pt.trim())parts.push(pt);
 if(Array.isArray(n.chk)&&n.chk.length)parts.push(n.chk.map(function(c){return (c.done?"[x] ":"[ ] ")+(c.t||"")}).join("\n"));
 return parts.join("\n").trim()}
function ensureNoteRich(n){if(!n)return n;
 var needMig=(typeof n.html!=="string")||(!n.html&&!Array.isArray(n.chk)&&!!String(n.body||"").trim());
 if(needMig){var p=legacyBodyToParts(n.body||"");n.html=p.html;n.chk=Array.isArray(n.chk)?n.chk:p.chk}
 else{n.html=sanitizeNoteHtml(n.html);n.chk=Array.isArray(n.chk)?n.chk:[]}
 n.chk=n.chk.filter(function(c){return c&&typeof c=="object"}).map(function(c){return{id:c.id||uid(),t:String(c.t||""),done:!!c.done}});
 n.body=plainNoteBody(n);
 return n}
function noteFirstUrl(n){if(!n)return "";var tx=htmlToPlainText(n.html||"");if(Array.isArray(n.chk))tx+="\n"+n.chk.map(function(c){return c.t||""}).join("\n");return extractFirstNoteUrl(tx||n.body||"")}
function noteToShareText(n){if(!n)return "";ensureNoteRich(n);var out=[];
 if(n.title&&n.title.trim())out.push(n.title.trim());
 var pt=htmlToPlainText(n.html||"").trim();if(pt)out.push(pt);
 if(n.chk&&n.chk.length){var cl=n.chk.map(function(c){return (c.done?"✓ ":"☐ ")+(c.t||"").trim()}).filter(function(s){return s.length>2||s=="✓ "||s=="☐ "}).join("\n");if(cl)out.push(cl)}
 return out.join("\n\n")}
function linkPrevCardHtml(n){var url=noteFirstUrl(n);if(!url)return "";if(n.linkPrevOff&&n.linkPrevOff===url)return "";
 var p=(n.linkPrev&&n.linkPrev.url==url)?n.linkPrev:fallbackLinkPrev(url),dom=p.domain||domainOfUrl(url),letter=(dom||"?").charAt(0).toUpperCase();
 var imgUrl=(p.image&&/^https?:\/\//i.test(p.image))?p.image:("https://www.google.com/s2/favicons?sz=64&domain="+encodeURIComponent(dom));
 var thumb='<span class="nc-lp-im" data-lpt="'+esc(letter)+'"><img src="'+esc(imgUrl)+'" alt="" style="width:100%;height:100%;object-fit:cover;display:block" onerror="this.parentNode.textContent=this.parentNode.dataset.lpt"></span>';
 return '<div class="nc-lp-wrap"><a class="nc-lp" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" data-nlink="1">'+thumb+'<span class="nc-lp-tx"><b>'+esc(p.title||dom)+'</b><small>'+esc(dom)+'</small></span><span class="nc-lp-ex">↗</span></a><button type="button" class="nc-lp-x" data-a="nlpx" data-i="'+n.id+'" title="Remove link preview" aria-label="Remove link preview">✕</button></div>'}
function ensureNoteLinkPreview(n){if(!n)return;var url=noteFirstUrl(n);
 if(!url){if(n.linkPrev||n.linkPrevOff){n.linkPrev=null;n.linkPrevOff="";save();if(cur&&cur.id==n.id&&$("n_lp"))$("n_lp").innerHTML="";else if(tab=="notes"&&$("nl")){$("nl").innerHTML=noteList();if(window.SKH&&SKH.hydrateAtts)SKH.hydrateAtts($("nl"))}}return}
 if(n.linkPrevOff&&n.linkPrevOff!==url){n.linkPrevOff=""}
 if(n.linkPrev&&n.linkPrev.url!==url){n.linkPrev=null}
 if(n.linkPrevOff===url)return;
 if(!(window.SKH&&SKH.fetchLinkPreview))return;
 if(n.linkPrev&&n.linkPrev.url==url&&n.linkPrev.at>0)return;
 if(nLpBusy[url])return;nLpBusy[url]=1;
 SKH.fetchLinkPreview(url).then(function(meta){delete nLpBusy[url];if(!meta)return;var target=getN(n.id);if(!target)return;if(noteFirstUrl(target)!==url||target.linkPrevOff===url)return;
  var prev=target.linkPrev,changed=!prev||prev.url!==meta.url||prev.title!==meta.title||prev.image!==meta.image||!prev.at;
  target.linkPrev=meta;
  if(changed){save();if(cur&&cur.id==target.id&&$("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(target);else if(tab=="notes"&&$("nl")){$("nl").innerHTML=noteList();if(window.SKH&&SKH.hydrateAtts)SKH.hydrateAtts($("nl"))}}
 },function(){delete nLpBusy[url]})}
function hydrateNotePreviews(list){(list||[]).forEach(function(n){ensureNoteLinkPreview(n)})}
function autoLinkEditorUrls(){var ed=$("nbd");if(!ed||typeof document.createTreeWalker!=="function")return false;
 var changed=false,sel=window.getSelection?window.getSelection():null,caretNode=sel&&sel.rangeCount?sel.anchorNode:null,caretOff=sel&&sel.rangeCount?sel.anchorOffset:-1;
 [].slice.call(ed.querySelectorAll("a")).forEach(function(a){
  var txt=a.textContent||"",m;NOTE_URL_RE.lastIndex=0;m=NOTE_URL_RE.exec(txt);
  var first=m?normNoteUrl(m[0]):"";
  if(!first){var frag=document.createDocumentFragment();while(a.firstChild)frag.appendChild(a.firstChild);a.parentNode.replaceChild(frag,a);changed=true}
  else if(a.getAttribute("href")!==first){a.setAttribute("href",first);a.setAttribute("data-nlink","1");a.setAttribute("target","_blank");a.setAttribute("rel","noopener noreferrer");changed=true}
 });
 var nodes=[],w=document.createTreeWalker(ed,4,null,false),nd;
 while((nd=w.nextNode())){if(nd.parentNode&&nd.parentNode.closest&&nd.parentNode.closest("a"))continue;nodes.push(nd)}
 nodes.forEach(function(tn){var v=tn.nodeValue||"";NOTE_URL_RE.lastIndex=0;if(!NOTE_URL_RE.test(v))return;NOTE_URL_RE.lastIndex=0;
  var frag=document.createDocumentFragment(),last=0,m,did=false;
  while((m=NOTE_URL_RE.exec(v))){var raw=m[0],clean=raw.replace(/[.,;:!?]+$/,""),tail=raw.slice(clean.length),href=normNoteUrl(clean);
   if(!href)continue;
   if(tn===caretNode&&caretOff>=m.index&&caretOff<=m.index+clean.length)continue;
   if(m.index>last)frag.appendChild(document.createTextNode(v.slice(last,m.index)));
   var a=document.createElement("a");a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.setAttribute("data-nlink","1");a.textContent=clean;frag.appendChild(a);
   if(tail)frag.appendChild(document.createTextNode(tail));
   last=m.index+raw.length;did=true}
  if(!did)return;
  if(last<v.length)frag.appendChild(document.createTextNode(v.slice(last)));
  tn.parentNode.replaceChild(frag,tn);changed=true});
 return changed}
function linkName(l){if(!l)return "";var k=l.slice(0,2),id=l.slice(2),o;if(k=="c:"){o=getC(id);return o?o.name:""}if(k=="g:"){o=getG(id);return o?o.t:""}if(k=="t:"){o=getT(id);return o?o.t:""}return ""}
function allTags(){var m={};S.notes.filter(function(n){return(nSec=="archive")===!!n.arch}).forEach(function(n){n.tags.forEach(function(t){m[t]=1})});return Object.keys(m).sort()}
function noteCardBody(n){if(!n)return '<div class="nc-bd" style="opacity:.55">Empty note</div>';ensureNoteRich(n);
 var h=sanitizeNoteHtml(n.html||""),chk=Array.isArray(n.chk)?n.chk:[];
 if(!h&&!chk.length)return '<div class="nc-bd" style="opacity:.55">Empty note</div>';
 var bd=h?'<div class="nc-bd">'+h+'</div>':"";
 if(!chk.length)return bd;
 var open=[],done=[];
 chk.forEach(function(c){var row='<div class="nc-cl'+(c.done?" dn":"")+'"><button type="button" class="nc-ck" data-a="ncchk" data-i="'+n.id+"|"+c.id+'" aria-label="Toggle item">'+(c.done?"✓":"")+'</button><span>'+fmtInline(c.t||"Item")+'</span></div>';if(c.done)done.push(row);else open.push(row)});
 var comp=done.length?'<div class="nc-comp"><button type="button" class="nc-comp-lb" data-a="ncctog" data-i="'+n.id+'">'+(nDoneOpen[n.id]?"▾":"▸")+' Completed ('+done.length+')</button>'+(nDoneOpen[n.id]?done.slice(0,6).join(""):"")+'</div>':"";
 return '<div class="nc-cls">'+bd+open.slice(0,6).join("")+comp+'</div>'}
function noteChkEditorHtml(n){var chk=Array.isArray(n&&n.chk)?n.chk:[];if(!chk.length)return "";
 var open=[],done=[];
 chk.forEach(function(c){var row='<div class="n-chk-row'+(c.done?" dn":"")+'"><button type="button" class="nc-ck" data-a="nck" data-i="'+esc(c.id)+'" aria-label="Toggle item">'+(c.done?"✓":"")+'</button><input type="text" data-chki="'+esc(c.id)+'" value="'+esc(c.t)+'" placeholder="List item…"><button type="button" class="n-chk-x" data-a="nchkdel" data-i="'+esc(c.id)+'" aria-label="Remove item">✕</button></div>';if(c.done)done.push(row);else open.push(row)});
 var comp=done.length?'<div class="nvw-comp"><button type="button" class="nvw-comp-lb" data-a="nvctog" data-i="'+n.id+'">'+(nDoneOpen[n.id]===false?"▸":"▾")+' Completed ('+done.length+')</button>'+(nDoneOpen[n.id]===false?"":done.join(""))+'</div>':"";
 return '<div class="n-chk">'+open.join("")+comp+'</div>'}
function attFmtBytes(n){n=Number(n)||0;if(n<1024)return n+" B";if(n<1048576)return Math.round(n/1024)+" KB";return (n/1048576).toFixed(1).replace(/\.0$/,"")+" MB"}
function attBadge(a){var m=String((a&&a.name)||"").match(/\.([a-z0-9]{1,6})$/i);if(m)return m[1].toUpperCase();var mt=String((a&&a.mime)||"").toLowerCase();return mt.indexOf("pdf")>=0?"PDF":mt.indexOf("word")>=0?"DOC":mt.indexOf("sheet")>=0?"XLS":"FILE"}
function attDurTxt(ms){var s=Math.max(0,Math.round((Number(ms)||0)/1000));return Math.floor(s/60)+":"+(s%60<10?"0":"")+(s%60)}
function noteAttsHtml(n){var list=Array.isArray(n&&n.atts)?n.atts:[];if(!list.length)return "";
 return '<div class="n-atts">'+list.map(function(a){
  if(a.kind=="img"||a.kind=="doodle"){var tag=a.kind=="doodle"?"DOODLE":(a.sync?"":"LOCAL");return '<div class="n-att-im"><img data-att-img="'+esc(a.id)+'" alt="'+esc(a.name)+'" data-a="nattopen" data-i="'+esc(a.id)+'" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'+(tag?'<span class="n-att-tag">'+tag+'</span>':"")+'<button type="button" class="n-att-x" data-a="nattdel" data-i="'+esc(a.id)+'" aria-label="Remove attachment">✕</button></div>'}
  if(a.kind=="audio"){var ds=a.dur?attDurTxt(a.dur)+" · ":"";return '<div class="n-att-aud"><div class="n-att-aud-hd" data-a="nattopen" data-i="'+esc(a.id)+'"><span class="n-doc-b">'+esc(attBadge(a))+'</span><div class="f1" style="min-width:0"><b>'+esc(a.name)+'</b><small>'+ds+attFmtBytes(a.size)+(a.sync?"":" · this device")+'</small></div></div><audio controls preload="metadata" data-att-audio="'+esc(a.id)+'"></audio><button type="button" class="n-att-x" data-a="nattdel" data-i="'+esc(a.id)+'" aria-label="Remove audio">✕</button></div>'}
  return '<div class="n-att-doc" data-a="nattopen" data-i="'+esc(a.id)+'"><span class="n-doc-b">'+esc(attBadge(a))+'</span><div class="n-doc-m"><b>'+esc(a.name)+'</b><small>'+attFmtBytes(a.size)+(a.sync?"":" · this device")+'</small></div><button type="button" class="n-att-x" data-a="nattdel" data-i="'+esc(a.id)+'" aria-label="Remove attachment">✕</button></div>'
 }).join("")+'</div>'}
function nActIc(k,on){
 if(k=="pin")return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"'+(on?' fill="currentColor" fill-opacity=".28"':"")+'/></svg>';
 if(k=="col")return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none"/><circle cx="17.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="6.5" cy="12.5" r="1" fill="currentColor" stroke="none"/><path d="M12 2a10 10 0 1 0 0 20 1.6 1.6 0 0 0 1.2-2.7 1.6 1.6 0 0 1 1.2-2.6h2.2A5.4 5.4 0 0 0 22 11.3C22 6.1 17.5 2 12 2z"/></svg>';
 if(k=="share")return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 13.4l7.4 4.2M15.7 6.4l-7.4 4.2"/></svg>';
 if(k=="arch")return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="19" height="4.5" rx="1.2"/><path d="M4.5 8v10.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8"/><path d="'+(on?"M12 17v-5.5M9.5 14l2.5-2.5 2.5 2.5":"M12 11.5v5.5M9.5 14.5l2.5 2.5 2.5-2.5")+'"/></svg>';
 if(k=="del")return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5h17"/><path d="M8.5 6.5V4.8a1.6 1.6 0 0 1 1.6-1.6h3.8a1.6 1.6 0 0 1 1.6 1.6v1.7"/><path d="M6.5 6.5l.8 12.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8l.8-12.2"/><path d="M10.2 11v5.5M13.8 11v5.5"/></svg>';
 return ""}
function noteCard(n,k){var ln=linkName(n.link),bg=n.color||TINTS[k%6],rot=nviewMode=="list"?0:ROT[k%6],atts=Array.isArray(n.atts)?n.atts:[],img=atts.filter(function(a){return a.kind=="img"||a.kind=="doodle"})[0],docN=atts.filter(function(a){return a.kind=="doc"}).length,audN=atts.filter(function(a){return a.kind=="audio"}).length,imgN=atts.filter(function(a){return a.kind=="img"||a.kind=="doodle"}).length;
 var attSummary=[];if(imgN>1)attSummary.push(imgN+" pics");else if(imgN==1&&!img)attSummary.push("1 pic");if(audN)attSummary.push(audN+" audio"+(audN>1?"s":""));if(docN)attSummary.push(docN+" doc"+(docN>1?"s":""));
 var cover=img?'<img class="nc-img" data-att-img="'+esc(img.id)+'" alt="'+esc(img.name)+'" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">':"";
 var hasText=!!(plainNoteBody(n).trim());
 var bdHtml=!hasText&&atts.length?"":noteCardBody(n);
 var lp=linkPrevCardHtml(n);
 var acts='<div class="nc-acts" role="toolbar" aria-label="Note actions"><button type="button" class="nc-ab pin'+(n.pin?" on":"")+'" data-a="ncpin" data-i="'+n.id+'" title="'+(n.pin?"Unpin":"Pin")+'" aria-label="'+(n.pin?"Unpin":"Pin")+'">'+nActIc("pin",n.pin)+'</button><button type="button" class="nc-ab col" data-a="nccol" data-i="'+n.id+'" title="Color" aria-label="Change color">'+nActIc("col")+'</button><button type="button" class="nc-ab" data-a="ncshare" data-i="'+n.id+'" title="Share" aria-label="Share">'+nActIc("share")+'</button><button type="button" class="nc-ab arch" data-a="ncarch" data-i="'+n.id+'" title="'+(n.arch?"Unarchive":"Archive")+'" aria-label="'+(n.arch?"Unarchive":"Archive")+'">'+nActIc("arch",n.arch)+'</button><button type="button" class="nc-ab del" data-a="ncdel" data-i="'+n.id+'" title="Delete" aria-label="Delete">'+nActIc("del")+'</button></div>';
 var sw=nClrPop===n.id?'<div class="nc-sw"><button type="button" class="swt'+(!n.color?" on":"")+'" data-a="nccset" data-i="'+n.id+'|" style="background:var(--cr)" aria-label="Auto color"></button>'+TINTS.map(function(c){return '<button type="button" class="swt'+(n.color==c?" on":"")+'" data-a="nccset" data-i="'+n.id+'|'+c+'" style="background:'+c+'" aria-label="Note color '+c+'"></button>'}).join("")+'</div>':"";
 var foot=(n.tags.length||ln||attSummary.length||(n.rem&&n.remDate&&n.remTime&&!n.nf))?'<div style="margin-top:8px">'+n.tags.map(function(t){return '<span class="chip">#'+esc(t)+'</span> '}).join("")+(n.rem&&n.remDate&&n.remTime&&!n.nf?'<span class="chip '+(n.alarm?"w":"g")+'">'+(n.alarm?"Alarm ":"")+fdate(n.remDate)+' '+n.remTime+'</span> ':"")+(attSummary.length?'<span class="chip">'+esc(attSummary.join(" · "))+'</span> ':"")+(ln?'<span class="chip g">'+esc(ln)+'</span>':"")+'</div>':"";
 return '<div class="nc nc-touch'+(nClrPop===n.id?" acts-on":"")+'" style="--t:'+bg+';--r:'+rot+'deg" data-a="on" data-i="'+n.id+'" data-nid="'+n.id+'">'+acts+sw+'<div class="nc-hd"><h3>'+esc(n.title||"Untitled")+'</h3>'+(n.pin?'<span class="nc-pin">pinned</span>':"")+'</div>'+cover+bdHtml+lp+foot+'</div>'}
function noteList(){var isArch=nSec=="archive",q=nf.toLowerCase(),l=S.notes.filter(function(n){if(!!n.arch!==isArch)return false;var an=(n.atts||[]).map(function(a){return a.name||""}).join(" ");return(!ntag||n.tags.indexOf(ntag)>=0)&&(!q||(n.title+" "+n.body+" "+n.tags.join(" ")+" "+an+" "+linkName(n.link)).toLowerCase().indexOf(q)>=0)}).sort(function(a,b){return(b.pin?1:0)-(a.pin?1:0)||b.upd-a.upd});
 if(!l.length)return '<div class="empty">'+pot()+(nf||ntag?"No notes match.":(isArch?"No archived notes yet. Long-press or hover any note to archive it.":"No notes yet."))+'</div>';
 setTimeout(function(){hydrateNotePreviews(l.slice(0,24))},20);
 var pins=isArch?[]:l.filter(function(n){return n.pin}),rest=isArch?l:l.filter(function(n){return!n.pin}),cls="ng"+(nviewMode=="list"?" nl-list":"");
 if(pins.length&&rest.length)return '<div class="lb" style="margin-top:16px">Pinned</div><div class="'+cls+'">'+pins.map(function(n,k){return noteCard(n,k)}).join("")+'</div><div class="lb" style="margin-top:18px">Others</div><div class="'+cls+'">'+rest.map(function(n,k){return noteCard(n,k+pins.length)}).join("")+'</div>';
 return '<div class="'+cls+'">'+l.map(function(n,k){return noteCard(n,k)}).join("")+'</div>'}
function noteActionsSheet(id){var n=getN(id);if(!n)return;sheet('<h2>'+esc(n.title||"Untitled")+'</h2><div class="lb" style="margin:6px 0">Card color</div><div class="swts" style="margin:0 0 14px"><button type="button" class="swt'+(!n.color?" on":"")+'" data-a="nccset" data-i="'+n.id+'|" style="background:var(--cr);width:26px;height:26px" aria-label="Auto color"></button>'+TINTS.map(function(c){return '<button type="button" class="swt'+(n.color==c?" on":"")+'" data-a="nccset" data-i="'+n.id+'|'+c+'" style="background:'+c+';width:26px;height:26px" aria-label="Note color '+c+'"></button>'}).join("")+'</div><div class="grid2" style="gap:8px;margin-bottom:8px"><button type="button" class="btn s nc-sh-b" data-a="ncpin" data-i="'+n.id+'">'+nActIc("pin",n.pin)+'<span>'+(n.pin?"Unpin":"Pin")+'</span></button><button type="button" class="btn s nc-sh-b" data-a="ncarch" data-i="'+n.id+'">'+nActIc("arch",n.arch)+'<span>'+(n.arch?"Unarchive":"Archive")+'</span></button><button type="button" class="btn s nc-sh-b" data-a="ncshare" data-i="'+n.id+'">'+nActIc("share")+'<span>Share</span></button><button type="button" class="btn s nc-sh-b" data-a="ncdel" data-i="'+n.id+'" style="color:var(--vm)">'+nActIc("del")+'<span>Delete</span></button></div><button type="button" class="btn f1" data-a="ncopen" data-i="'+n.id+'" style="width:100%">Open note</button>')}
var VAULT_FLDS=[["gh","GitHub / Repo","https://github.com/you/repo"],["demo","Live Demo URL","https://your-app.vercel.app"],["pitch","One-liner Pitch","Short 1-sentence project pitch"],["stack","Tech Stack","React, Node, SQLite..."],["team","Team & Emails","Names and teammate emails"],["bio","Short Bio","About you or your team"]];
function vaultData(){ens();return S.set.vault}
function vaultFilled(){var v=vaultData();return VAULT_FLDS.filter(function(f){return!!(v[f[0]]||"").trim()})}
function vaultNotesHtml(){var v=vaultData(),fl=vaultFilled();
 return '<details id="vlt" class="tcal"'+(vltOpen?" open":"")+' style="margin-top:10px"><summary>Submission vault · '+fl.length+'/6 snippets ready</summary><div style="padding-top:8px">'+(fl.length?fl.map(function(f){return '<div class="vlt-row"><div class="f1" style="min-width:0"><div class="lb">'+f[1]+'</div><div class="vlt-val">'+esc(v[f[0]])+'</div></div><button type="button" class="chip g" data-a="vcopy" data-i="'+f[0]+'">Copy</button></div>'}).join("")+'<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">'+(fl.length>1?'<button type="button" class="btn s" data-a="vcopyall">Copy all snippets</button>':"")+'<button type="button" class="btn s" data-a="vedit">Edit snippets</button></div>':'<div class="mu" style="margin-bottom:8px">Save your GitHub, live demo, pitch, stack &amp; team once for 1-tap copy on submission day.</div><button type="button" class="btn s" data-a="vedit">Set up submission vault</button>')+'</div></details>'}
function vaultCompHtml(){var v=vaultData(),fl=vaultFilled();if(!fl.length)return '<div class="vbar"><span class="lb">Submission vault</span><button type="button" class="chip" data-a="vedit">Save reusable links &amp; pitch</button></div>';
 return '<div class="vbar"><span class="lb">Vault</span>'+fl.map(function(f){return '<button type="button" class="chip g" data-a="vcopy" data-i="'+f[0]+'">Copy '+f[1].split(" ")[0]+'</button>'}).join("")+((v.demo||"").trim()?'<button type="button" class="chip" data-a="vfill" data-i="demo">Use demo link</button>':((v.gh||"").trim()?'<button type="button" class="chip" data-a="vfill" data-i="gh">Use GitHub link</button>':""))+'<button type="button" class="chip" data-a="vedit">Edit</button></div>'}
function vNotes(){var actN=S.notes.filter(function(n){return!n.arch}).length,arcN=S.notes.filter(function(n){return!!n.arch}).length;
 return hd("Scraps &amp; ideas","Margin <em>notes</em>",(nSec=="archive"?arcN+" archived":actN+" saved"))+'<div class="row" style="margin-top:16px;gap:8px"><input id="nq" class="f1" placeholder="Search '+(nSec=="archive"?"archived notes":"notes, tags, links")+'" value="'+esc(nf)+'"><button type="button" class="btn s" style="padding:10px 12px" data-a="nlv" aria-label="Toggle notes layout">'+(nviewMode=="list"?"Grid":"List")+'</button></div><div class="seg" style="margin:10px 0 4px"><button type="button" class="'+(nSec=="active"?"on":"")+'" data-a="nsec" data-i="active">Notes ('+actN+')</button><button type="button" class="'+(nSec=="archive"?"on":"")+'" data-a="nsec" data-i="archive">Archive ('+arcN+')</button></div>'+vaultNotesHtml()+(allTags().length?'<div class="chips" style="margin-top:6px">'+[''].concat(allTags()).map(function(t){return '<button class="fl'+(ntag==t?" on":"")+'" data-a="ntag" data-i="'+esc(t)+'">'+(t?"#"+esc(t):"All")+'</button>'}).join("")+'</div>':"")+'<div id="nl" style="margin-top:10px">'+noteList()+'</div><button class="fab" data-a="nn" aria-label="New note">+</button>'}
function linkOpts(sel){var o='<option value="">No link</option>',seenT={};S.comps.forEach(function(c){o+='<option value="c:'+c.id+'"'+(sel=="c:"+c.id?" selected":"")+'>Date · '+esc(c.name)+'</option>'});S.goals.forEach(function(g){o+='<option value="g:'+g.id+'"'+(sel=="g:"+g.id?" selected":"")+'>'+(isHab(g)?"Habit":"Goal")+' · '+esc(g.t)+'</option>'});S.tasks.filter(function(t){return!t.mid}).slice().reverse().forEach(function(t){seenT[t.id]=1;o+='<option value="t:'+t.id+'"'+(sel=="t:"+t.id?" selected":"")+'>Task · '+esc(t.t)+'</option>'});if(sel&&sel.slice(0,2)=="t:"&&!seenT[sel.slice(2)]){var xt=getT(sel.slice(2));if(xt)o+='<option value="t:'+xt.id+'" selected>Task · '+esc(xt.t)+'</option>'}return o}
function noteSnapOf(n){var t=$("nti")?$("nti").value:(n?n.title:""),h=$("nbd")?sanitizeNoteHtml($("nbd").innerHTML):(n?sanitizeNoteHtml(n.html||""):""),c=JSON.parse(JSON.stringify((n&&n.chk)||[])),b=plainNoteBody({html:h,chk:c}),k=t+"\u0000"+h+"\u0000"+JSON.stringify(c);return{t:t,h:h,b:b,c:c,k:k}}
function noteUndoSyncBtns(){if($("n_undo"))$("n_undo").disabled=nUndo.length<=1;if($("n_redo"))$("n_redo").disabled=nRedo.length===0}
function pushNoteUndo(force){if(!cur)return;var sn=noteSnapOf(cur);
 if(nUndo.length&&nUndo[nUndo.length-1].k===sn.k){noteUndoSyncBtns();return}
 if(!force&&sn.k===nUndoLast)return;nUndoLast=sn.k;nUndo.push(sn);if(nUndo.length>50)nUndo.shift();nRedo=[];noteUndoSyncBtns()}
function applyNoteSnap(sn){if(!cur||!sn)return;cur.title=sn.t;cur.html=sn.h;cur.chk=JSON.parse(JSON.stringify(sn.c||[]));cur.body=plainNoteBody(cur);nUndoLast=sn.k;
 if($("nti"))$("nti").value=sn.t;if($("nbd"))$("nbd").innerHTML=sn.h;if($("nchk"))$("nchk").innerHTML=noteChkEditorHtml(cur);if($("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(cur);
 ensureNoteLinkPreview(cur);noteUndoSyncBtns();noteSave()}
function blockOfSel(ed){try{if(!ed||!window.getSelection)return "aa";var sel=window.getSelection();if(!sel||!sel.rangeCount)return "aa";var nd=sel.anchorNode;if(!nd)return "aa";if(nd.nodeType===3)nd=nd.parentNode;while(nd&&nd!==ed){var tg=(nd.tagName||"").toLowerCase();if(tg=="h1")return "h1";if(tg=="h2")return "h2";nd=nd.parentNode}return "aa"}catch(e){return "aa"}}
function updateFmtState(){var bar=$("n_bbar");if(!bar||nMenu!=="fmt")return;var ed=$("nbd"),blk=blockOfSel(ed);
 var q=function(c){try{return document.queryCommandState&&document.queryCommandState(c)}catch(e){return false}};
 var st={h1:blk=="h1",h2:blk=="h2",aa:blk=="aa",b:!!q("bold"),i:!!q("italic"),u:!!q("underline"),s:!!q("strikeThrough")};
 [].forEach.call(bar.querySelectorAll("[data-fmt]"),function(btn){btn.classList.toggle("on",!!st[btn.dataset.fmt])})}
function applyNoteFmt(kind){var ed=$("nbd");if(!ed)return;pushNoteUndo(true);
 if(document.activeElement!==ed){try{ed.focus();var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);var sl=window.getSelection();sl.removeAllRanges();sl.addRange(r)}catch(e){}}
 try{document.execCommand("styleWithCSS",false,false)}catch(e){}
 try{
  if(kind=="h1"){var c1=blockOfSel(ed);document.execCommand("formatBlock",false,c1=="h1"?"<div>":"<h1>")}
  else if(kind=="h2"){var c2=blockOfSel(ed);document.execCommand("formatBlock",false,c2=="h2"?"<div>":"<h2>")}
  else if(kind=="aa"){document.execCommand("formatBlock",false,"<div>")}
  else if(kind=="b")document.execCommand("bold",false,null);
  else if(kind=="i")document.execCommand("italic",false,null);
  else if(kind=="u")document.execCommand("underline",false,null);
  else if(kind=="s")document.execCommand("strikeThrough",false,null);
  else if(kind=="ind")document.execCommand("indent",false,null);
  else if(kind=="out")document.execCommand("outdent",false,null);
 }catch(e){}
 ed.focus();cur.html=sanitizeNoteHtml(ed.innerHTML);cur.body=plainNoteBody(cur);
 pushNoteUndo(true);noteSave();updateFmtState();if($("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(cur);ensureNoteLinkPreview(cur)}
function shareNoteObj(n){if(!n)return;var txt=noteToShareText(n);if(!txt){toast("Nothing to share");return}
 if(navigator.share){navigator.share({title:n.title||"TODO Note",text:txt}).catch(function(){});return}
 copyText(txt);toast("Note copied")}
function openNote(id){if(sheetOpen())close();var was=!!cur;cur=getN(id);if(!cur)return;ensureNoteRich(cur);nv=0;nMenu="";nClrPop="";var sn=noteSnapOf(cur);nUndo=[sn];nRedo=[];nUndoLast=sn.k;if(!cur.ver.length&&(cur.title||cur.body))cur.ver.push({at:Date.now(),t:cur.title,b:cur.body,h:cur.html,c:JSON.parse(JSON.stringify(cur.chk||[]))});drawNote();ensureNoteLinkPreview(cur);if(!was)navPushWeb()}
function syncEdViewport(){var e=$("ed")&&$("ed").firstChild;if(!e)return;var vv=window.visualViewport;
 if(!vv){e.style.top="";e.style.height="";e.style.bottom="";return}
 var kb=Math.abs(window.innerHeight-vv.height)>40||vv.offsetTop>0;
 if(kb){e.style.top=Math.round(vv.offsetTop)+"px";e.style.height=Math.round(vv.height)+"px";e.style.bottom="auto"}
 else{e.style.top="";e.style.height="";e.style.bottom=""}}
function noteBottomBarHtml(){var pop="";
 if(nMenu=="add"){
  pop='<div class="n-pop-add" role="menu" aria-label="Add to note">'+
   '<button type="button" class="n-pop-it" data-a="nattimg" onmousedown="event.preventDefault()"><span class="n-pop-ic">🖼</span><span>Add image</span></button>'+
   '<button type="button" class="n-pop-it" data-a="nattdoc" onmousedown="event.preventDefault()"><span class="n-pop-ic">📎</span><span>Add document / file</span></button>'+
   '<button type="button" class="n-pop-it" data-a="nattaud" onmousedown="event.preventDefault()"><span class="n-pop-ic">🎵</span><span>Attach audio file</span></button>'+
   '<button type="button" class="n-pop-it" data-a="nrec" onmousedown="event.preventDefault()"><span class="n-pop-ic">🎙</span><span id="nrec_btn">Record voice</span></button>'+
   '<button type="button" class="n-pop-it" data-a="ndoodle" onmousedown="event.preventDefault()"><span class="n-pop-ic">✏️</span><span>Drawing / Doodle</span></button>'+
   '<button type="button" class="n-pop-it" data-a="ncl" onmousedown="event.preventDefault()"><span class="n-pop-ic">☑</span><span>Tick boxes</span></button>'+
   '<button type="button" class="n-pop-it" data-a="nmic" onmousedown="event.preventDefault()"><span class="n-pop-ic">💬</span><span id="nmic">Voice dictation</span></button>'+
  '</div>';
 }else if(nMenu=="fmt"){
  pop='<div class="n-pop-fmt" role="toolbar" aria-label="Text formatting">'+
   '<button type="button" class="n-fmt-b" data-fmt="h1" data-a="nfmt" data-i="h1" title="Large heading" onmousedown="event.preventDefault()"><b>H1</b></button>'+
   '<button type="button" class="n-fmt-b" data-fmt="h2" data-a="nfmt" data-i="h2" title="Subheading" onmousedown="event.preventDefault()"><b>H2</b></button>'+
   '<button type="button" class="n-fmt-b" data-fmt="aa" data-a="nfmt" data-i="aa" title="Normal text" onmousedown="event.preventDefault()">Aa</button>'+
   '<span class="n-fmt-sep"></span>'+
   '<button type="button" class="n-fmt-b" data-fmt="b" data-a="nfmt" data-i="b" title="Bold" onmousedown="event.preventDefault()"><b>B</b></button>'+
   '<button type="button" class="n-fmt-b" data-fmt="i" data-a="nfmt" data-i="i" title="Italic" onmousedown="event.preventDefault()"><i>I</i></button>'+
   '<button type="button" class="n-fmt-b" data-fmt="u" data-a="nfmt" data-i="u" title="Underline" onmousedown="event.preventDefault()"><u>U</u></button>'+
   '<button type="button" class="n-fmt-b" data-fmt="s" data-a="nfmt" data-i="s" title="Strikethrough" onmousedown="event.preventDefault()"><s>S</s></button>'+
   '<span class="n-fmt-sep"></span>'+
   '<button type="button" class="n-fmt-b" data-a="nfmt" data-i="ind" title="Indent" onmousedown="event.preventDefault()">⇥</button>'+
   '<button type="button" class="n-fmt-b" data-a="nfmt" data-i="out" title="Outdent" onmousedown="event.preventDefault()">⇤</button>'+
   '<span class="n-fmt-sep"></span>'+
   '<button type="button" class="n-fmt-b" data-a="nmenu" data-i="" title="Close formatting" aria-label="Close formatting" onmousedown="event.preventDefault()">✕</button>'+
  '</div>';
 }
 return pop+'<div class="n-bbar"><div class="n-bbar-g">'+
  '<button type="button" class="n-bb'+(nMenu=="add"?" on":"")+'" data-a="nmenu" data-i="add" title="Add to note" aria-label="Add to note" aria-expanded="'+(nMenu=="add"?"true":"false")+'" onmousedown="event.preventDefault()">+</button>'+
  '<button type="button" class="n-bb n-bb-a'+(nMenu=="fmt"?" on":"")+'" data-a="nmenu" data-i="fmt" title="Text formatting" aria-label="Text formatting" aria-expanded="'+(nMenu=="fmt"?"true":"false")+'" onmousedown="event.preventDefault()">A</button>'+
 '</div><div class="n-bbar-g">'+
  '<button type="button" class="n-bb" id="n_undo" data-a="nundo" title="Undo" aria-label="Undo" onmousedown="event.preventDefault()"'+(nUndo.length<=1?" disabled":"")+'>↶</button>'+
  '<button type="button" class="n-bb" id="n_redo" data-a="nredo" title="Redo" aria-label="Redo" onmousedown="event.preventDefault()"'+(nRedo.length===0?" disabled":"")+'>↷</button>'+
 '</div></div>'}
function refreshNoteBottomBar(){var b=$("n_bbar");if(!b)return;b.innerHTML=noteBottomBarHtml();if(nMenu=="fmt")updateFmtState();if(REC&&$("nmic"))$("nmic").classList.add("on")}
function noteRemSummary(n){if(!n||!n.rem||!n.remDate||!n.remTime)return "Add reminder (silent / alarm)";return (n.alarm?"Alarm · ":"Silent · ")+fdate(n.remDate)+" "+n.remTime}
function noteRemHtml(n){var open=!!(n.rem&&n.remDate&&n.remTime);return '<details id="nrem" class="tcal" style="margin:2px 0 4px"'+(open?" open":"")+'><summary id="nremsum">'+esc(noteRemSummary(n))+'</summary><div style="padding-top:6px"><div class="grid2"><div class="fld" style="margin:0"><label for="nrd">Date</label><input id="nrd" type="date" value="'+esc(n.remDate||"")+'"></div><div class="fld" style="margin:0"><label for="nrt">Time</label><input id="nrt" type="time" value="'+esc(n.remTime||"")+'"></div></div><div class="row sp" style="margin-top:6px;flex-wrap:wrap;gap:6px"><label class="sw" style="margin:0"><input id="nral" type="checkbox"'+(n.alarm?" checked":"")+'> Ring like alarm</label>'+(open?'<button type="button" class="ib" data-a="nrclr" style="min-height:28px;padding:4px 8px">Clear</button>':"")+'</div></div></details>'}
function drawNote(){var n=cur;ensureNoteRich(n);var hdSt=n.color?' style="--ntbg:'+n.color+';--ntink:#1F2A22;color:#1F2A22"':"";
 $("ed").innerHTML='<div class="ed"><div class="row sp ed-top" style="flex-wrap:wrap;gap:4px"><button class="ib" data-a="nclose">← Back</button><span class="mu" id="sv">Saved ✓</span><div style="display:flex;gap:2px;flex-wrap:wrap"><button class="ib" data-a="npin">'+(n.pin?"Unpin":"Pin")+'</button><button class="ib" data-a="narch">'+(n.arch?"Unarchive":"Archive")+'</button><button class="ib" data-a="nshare">Share</button><button class="ib" data-a="nhist">History</button><button class="ib" data-a="ndel">Delete</button></div></div>'+
  '<div class="ed-sc"><div class="ed-hd"'+hdSt+'><input class="ti" id="nti" value="'+esc(n.title)+'" placeholder="Heading…"><div class="swts"><span class="lb" style="color:inherit;opacity:.7;margin-right:2px">Card</span><button type="button" class="swt'+(!n.color?" on":"")+'" data-a="nclr" data-i="" style="background:var(--cr)" aria-label="Auto color"></button>'+TINTS.map(function(c){return '<button type="button" class="swt'+(n.color==c?" on":"")+'" data-a="nclr" data-i="'+c+'" style="background:'+c+'" aria-label="Note color '+c+'"></button>'}).join("")+'</div></div>'+
  '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:2px"><input id="ntg" placeholder="tags, comma, separated" value="'+esc(n.tags.join(", "))+'" style="font-size:13px;padding:8px 10px;flex:1 1 130px"><select id="nlk" style="font-size:13px;padding:8px 10px;flex:1 1 130px">'+linkOpts(n.link)+'</select></div>'+
  noteRemHtml(n)+
  '<input id="n_file_img" type="file" accept="image/*" multiple hidden><input id="n_file_aud" type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm,.aac,.flac,.opus" multiple hidden><input id="n_file_doc" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.tsv,.ppt,.pptx,.txt,.md,.json,.zip,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.*,text/*,image/*,audio/*" hidden>'+
  '<div id="nrec_bar"></div><div id="natts">'+noteAttsHtml(n)+'</div>'+
  '<div id="nbd" class="n-rte" contenteditable="true" role="textbox" aria-multiline="true" data-ph="Note…">'+sanitizeNoteHtml(n.html||"")+'</div>'+
  '<div id="nchk">'+noteChkEditorHtml(n)+'</div>'+
  '<div id="n_lp">'+linkPrevCardHtml(n)+'</div></div>'+
  '<div class="n-bbar-wrap" id="n_bbar">'+noteBottomBarHtml()+'</div></div>';
 syncEdViewport();if(nMenu=="fmt")updateFmtState();
 if(window.SKH&&SKH.hydrateAtts)SKH.hydrateAtts($("ed"))}
function isNoteEmpty(n){if(!n)return true;if(String(n.title||"").trim())return false;if(Array.isArray(n.tags)&&n.tags.some(function(t){return String(t||"").trim()}))return false;if(Array.isArray(n.atts)&&n.atts.length>0)return false;if(Array.isArray(n.chk)&&n.chk.some(function(c){return c&&String(c.t||"").trim()}))return false;var pt=(typeof n.html=="string")?htmlToPlainText(n.html):String(n.body||"").replace(/^\[( |x)\]\s*/gmi,"");return !pt.trim()}
function pruneEmptyNotes(skipId){if(!S||!Array.isArray(S.notes))return 0;var before=S.notes.length;S.notes=S.notes.filter(function(n){return n.id===skipId||!isNoteEmpty(n)});return before-S.notes.length}
function readNoteInputs(n){if(!n)return;var a=$("nti"),b=$("nbd"),g=$("ntg"),l=$("nlk"),rd=$("nrd"),rt=$("nrt"),ra=$("nral");if(a)n.title=a.value;if(b){n.html=sanitizeNoteHtml(b.innerHTML)}if(g)n.tags=g.value.split(",").map(function(s){return s.trim().replace(/^#/,"")}).filter(Boolean);if(l)n.link=l.value;if(rd||rt||ra){var nd=rd?rd.value:n.remDate,nt=rt?rt.value:n.remTime,na=ra?(ra.checked?1:0):n.alarm,chg=nd!=n.remDate||nt!=n.remTime||na!=n.alarm;n.remDate=nd||"";n.remTime=nt||"";n.alarm=na?1:0;if(n.remDate&&n.remTime){n.rem=1;n.remAt=remMsFor({date:n.remDate,time:n.remTime});if(chg)n.nf=0}else{n.rem=0;n.remAt=0;n.nf=0}if($("nremsum"))$("nremsum").textContent=noteRemSummary(n)}n.body=plainNoteBody(n)}
function noteSave(){if(!cur)return;readNoteInputs(cur);var empty=isNoteEmpty(cur),sv=$("sv");
 if(empty&&noteDraftId===cur.id){if(sv)sv.textContent="Empty · auto-deletes on close";return}
 if(!empty&&noteDraftId===cur.id)noteDraftId="";
 var last=cur.ver[cur.ver.length-1],ch=!last||last.t!=cur.title||last.b!=cur.body;if(!empty&&ch&&(!last||Date.now()-last.at>120000)){cur.ver.push({at:Date.now(),t:cur.title,b:cur.body,h:cur.html,c:JSON.parse(JSON.stringify(cur.chk||[]))});if(cur.ver.length>15)cur.ver.shift()}
 cur.upd=Date.now();save();if(sv)sv.textContent=empty?"Empty · auto-deletes on close":"Saved ✓"}
function noteSched(){var sv=$("sv");if(sv)sv.textContent="Saving…";clearTimeout(tm);tm=setTimeout(noteSave,500)}
function edClose(fn){var e=$("ed").firstChild;if(e){e.classList.add("out");setTimeout(function(){$("ed").innerHTML="";if(fn)fn();if(dc)drawComp()},220)}else{if(fn)fn()}}
function nmic(){var SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast("Voice input isn’t supported in this browser.");return}if(REC){REC.stop();return}
 try{REC=new SR();REC.lang="en-IN";REC.continuous=true;REC.interimResults=false;REC.onresult=function(ev){var tx="",i;for(i=ev.resultIndex;i<ev.results.length;i++)if(ev.results[i].isFinal)tx+=ev.results[i][0].transcript;var ed=$("nbd");if(ed&&tx){if(document.activeElement===ed){try{document.execCommand("insertText",false,(ed.textContent&&!/\s$/.test(ed.textContent)?" ":"")+tx)}catch(e){ed.appendChild(document.createTextNode(" "+tx))}}else{ed.appendChild(document.createTextNode((ed.textContent&&!/\s$/.test(ed.textContent)?" ":"")+tx))}cur.html=sanitizeNoteHtml(ed.innerHTML);cur.body=plainNoteBody(cur);noteSched()}};REC.onend=function(){REC=null;var b=$("nmic");if(b)b.classList.remove("on")};REC.onerror=function(){REC=null;var b=$("nmic");if(b)b.classList.remove("on");toast("Couldn’t hear that. Check microphone permission.")};REC.start();var bm=$("nmic");if(bm)bm.classList.add("on")}catch(e){REC=null;toast("Voice input isn’t available here.")}}
/* ---------- plan, import, assistant ---------- */
function planDay(forDate){var d=forDate||td(),L=tasksOn(d).filter(function(t){return!isDone(t,d)}),busy=L.filter(function(t){return t.time}).map(function(t){return[mins(t.time),mins(t.time)+(t.dur||30)]}).concat(tlEventsOn(d).filter(function(e){return!e.done}).map(function(e){return[Math.max(0,e.st-15),Math.min(1440,e.en+15)]})),un=L.filter(function(t){return!t.time&&!(t.mid&&getC(t.cid)&&getC(t.cid).time)}).sort(function(a,b){return(b.prio||0)-(a.prio||0)||a.ord-b.ord}),p=d==td()?Math.max(540,Math.ceil((mins(nowHM())+5)/15)*15):540,out=[];
 un.forEach(function(t){var du=t.dur||30,s=p,ok=false,hit;while(s+du<=1410){hit=busy.filter(function(b){return s<b[1]&&s+du>b[0]})[0];if(!hit){ok=true;break}s=Math.ceil(hit[1]/5)*5}if(ok){out.push({id:t.id,time:hm(s),dur:du});busy.push([s,s+du]);p=s+du}});return out}
function importText(text){var url=(text.match(/https?:\/\/\S+/)||[""])[0],lines=text.split(/\n+/).map(function(s){return s.trim()}).filter(Boolean),title="",i,ev=[],seen={};
 for(i=0;i<lines.length;i++){var l=lines[i].replace(/https?:\/\/\S+/g,"").replace(/[*#_>]+/g," ").trim();if(l.length>3){title=l.slice(0,70);break}}
 if(!title&&url)title=url.replace(/https?:\/\/(www\.)?/,"").split("/")[0].split(".")[0];title=title||"New competition";
 lines.forEach(function(l){findDates(l).forEach(function(f){var ty=/regist|enrol|apply/i.test(l)?"Registration":/submi|deadline|due|last date/i.test(l)?"Submission":/result|announc|winner/i.test(l)?"Result":/final|round|shortlist|interview|demo|present/i.test(l)?"Round":"Other",k=f.s+ty;if(!seen[k]&&f.s>=td()){seen[k]=1;ev.push({d:f.s,ty:ty})}})});
 var c=newComp({name:title,org:url?url.replace(/https?:\/\/(www\.)?/,"").split("/")[0]:"",link:url,status:"Interested"});
 ev.slice(0,8).forEach(function(e){addMs(c,e.ty,e.d)});if(!ev.length)addMs(c,"Submission",plus(14));save();return{c:c,found:ev.length}}
function chatPush(r,x,act){S.chat.push({r:r,x:x,act:act})}
function compFromMeta(meta,fallbackUrl){var kd=meta&&meta.kind=="event"?"event":"competition";var c=newComp({name:(meta&&meta.name)||"New competition",kind:kd,org:(meta&&meta.organizer)||"",time:(meta&&meta.time)||"",loc:(meta&&(meta.location||meta.loc))||"",desc:(meta&&(meta.description||meta.desc))||"",link:(meta&&meta.link)||fallbackUrl||"",fee:(meta&&meta.fee)||"",prize:(meta&&meta.prize)||"",status:"Interested"});var ds2=(meta&&Array.isArray(meta.dates)?meta.dates:[]).filter(function(x){return x&&x.date&&x.date>=td()});ds2.slice(0,8).forEach(function(x){var ty=/idea|abstract|proposal|\bppt\b|deck|pitch|synopsis/i.test(x.label)?"Idea Submission":/regist|enrol|apply/i.test(x.label)?"Registration":/submi|deadline|due|last date/i.test(x.label)?"Submission":/result|announc|winner/i.test(x.label)?"Result":/final|round|shortlist|interview|demo|present/i.test(x.label)?"Round":(/event|session|workshop|talk|webinar/i.test(x.label)||kd=="event")?"Event":"Other";addMs(c,ty,x.date)});if(!ds2.length)addMs(c,kd=="event"?"Event":"Submission",plus(14));save();return{c:c,found:ds2.length}}
function reply(q){var l=q.toLowerCase().trim(),d=td(),p,L;
 if(/^(hi+|hello+|hey+|yo|hola|namaste|sup|good\s+(morning|afternoon|evening|night))\b/.test(l)){var od=todayTasks().filter(function(t){return!isDone(t,d)}).length;chatPush("a","Hey! You have "+od+" open task"+(od==1?"":"s")+" today. Tell me what to schedule, remind you about, or check — or add a Gemini key in You → AI for full natural chat.");return}
 if(/\b(thank|thanks|thx|ty)\b/.test(l)){chatPush("a","Anytime! Let me know whenever you need to plan or set a reminder.");return}
 if(/\b(find|search|discover|show)\b.*\b(hackathon|internship|quiz|competition|contest|meetup|conclave|workshop|event)/.test(l)){var dc2=/hackathon/.test(l)?"hackathon":/intern/.test(l)?"internship":/quiz/.test(l)?"quiz":/meetup|conclave|workshop|event/.test(l)?"event":/competition|contest/.test(l)?"competition":"all";tab="comps";cv="disc";if(window.SKH&&SKH.openDiscoverWith)SKH.openDiscoverWith({category:dc2,fee:/\bfree\b/.test(l)?"free":"all",mode:/\bonline\b/.test(l)?"online":/\boffline\b/.test(l)?"offline":"all"});chatPush("a","Opening Discover for "+(dc2=="all"?"technical opportunities":dc2+"s")+".");return}
 if(/\bstart\s+(?:a\s+)?focus|pomodoro/.test(l)){var fm=(l.match(/(\d+)\s*(?:m|min)/)||[])[1];F.len=fm?Math.max(5,Math.min(120,+fm)):F.len;F.left=F.len*60;F.end=Date.now()+F.left*1000;F.run=true;clearInterval(F.iv);F.iv=setInterval(fUpd,250);fUpd();chatPush("a","Started a "+F.len+"-minute focus session. You’ve got this!");return}
 if(/\bplan\b|\bfill\s+gaps\b|\bschedule\s+my\s+day\b/.test(l)){PLAN=planDay();L=PLAN.map(function(x){return x.time+"  "+getT(x.id).t+" ("+x.dur+"m)"});chatPush("a",L.length?"Here’s a plan around your fixed times:\n"+L.join("\n"):"Nothing to schedule. Your untimed tasks are done, or there’s no room left today.",L.length?"plan":"")}
 else if(/digest|summary|brief|overview|what.*today|my day/.test(l)){chatPush("a",digest()||"Your page is clear today.")}
 else if(/\bstart\b|begin|when should/.test(l)){var s=[];S.comps.forEach(function(c){var b=startBy(c.eff,c.date);if(b&&["Submitted","Result awaited","Won","Lost"].indexOf(c.status)<0)s.push(c.name+": "+sbTxt(b))});S.goals.forEach(function(g){if(isHab(g))return;var b=startBy(g.eff,g.due);if(b&&progOf(g)<100)s.push(g.t+": "+sbTxt(b))});chatPush("a",s.length?"Based on about 2 hours a day:\n"+s.join("\n"):"Add an effort estimate (hours) to a competition or goal and I’ll suggest when to start.")}
 else if(/habit|streak/.test(l)){var h=S.goals.filter(isHab);chatPush("a",h.length?h.map(function(g){return g.t+": streak "+streak(g)+(isPausedOn(g,d)?" · paused":g.hist.indexOf(d)>=0?" · done today":hpend(g)?" · due today":"")}).join("\n"):"No habits yet. Add one from Goals.")}
 else if(/review/.test(l)){chatPush("a","Opening your weekly review.");setTimeout(function(){fill(wrHtml())},300)}
 else if(/due|week|deadline|upcoming|coming|clash/.test(l)&&!/http/.test(l)){var u=upcoming(7);chatPush("a",u.length?"Next 7 days:\n"+u.map(function(x){return "• "+x.c.name+" · "+x.m.type+" ("+fdate(x.m.date)+")"}).join("\n"):"Nothing due in the next 7 days.")}
 else if(/https?:\/\//.test(l)||(findDates(q).length&&/regist|hackathon|competition|contest|last date|submission/.test(l))){
  var u2=(q.match(/https?:\/\/[^\s)]+/)||[""])[0];
  if(u2&&window.SKH&&SKH.extractUrl&&!findDates(q).length){
   return SKH.extractUrl(u2).then(function(meta){var r=compFromMeta(meta,u2);chatPush("a","Fetched and saved “"+r.c.name+"” with "+r.found+" date"+(r.found==1?"":"s")+" found"+(r.found?"":" (added a placeholder, please check)")+". Open Dates to review and edit.")},function(){var r=importText(q);chatPush("a","Saved “"+r.c.name+"” with "+r.found+" date"+(r.found==1?"":"s")+" found"+(r.found?"":" (added a placeholder, please check)")+". Open Dates to review and edit.")});
  }
  var r=importText(q);chatPush("a","Saved “"+r.c.name+"” with "+r.found+" date"+(r.found==1?"":"s")+" found"+(r.found?"":" (added a placeholder, please check)")+". Open Dates to review and edit.")}
 else{p=nlParse(q);if(p.rem||p.inMin||/^(remind|add|todo|task|alarm|wake|remember|set )/.test(l)||p.time||p.rep||p.dur||p.prio||p.date!=d||/\b(today|tonight|tomorrow|kal|aaj|parso)\b/.test(l)){var t=newTask({t:p.t,time:p.time,dur:p.dur,prio:p.prio||0,link:p.link,date:p.date,rep:p.rep,rem:p.rem||0,remAt:p.remAt||0,alarm:p.rem?(p.silent?0:1):(p.alarm?1:0)});chatPush("a",(p.rem?(t.alarm?"🔔 Alarm reminder set for “":"Silent reminder set for “"):"Added “")+t.t+"”"+(t.prio==2?" (high priority)":t.prio==1?" (medium priority)":"")+(t.rep?" · repeats "+t.rep:t.date!=d?" on "+fday(t.date):"")+(t.time?" at "+t.time:"")+(p.inMin?" (in "+p.inMin+" min)":"")+(p.rolled?" — "+p.time+" already passed today, so I scheduled it for tomorrow.":""))}else chatPush("a","I can set reminders & alarms (“remind me at 3 am”, “in 10 min”), add tasks, plan your day, find hackathons/internships, check streaks, start focus mode, or import links. Add a Gemini key in You → AI for full smart conversation.")}}
function vChat(){var aiOn=!!(window.SKH&&SKH.aiReady&&SKH.aiReady()),lbl=(window.SKH&&SKH.aiStatusLabel&&SKH.aiStatusLabel())||"Smart local mode";return hd("Ask anything","Your <em>TODO</em> assistant",(aiOn?lbl+" · I ask before changing anything.":"Smart local mode. Add a Gemini key in You → AI for natural AI chat."))+(!aiOn?'<div style="margin:8px 0 0"><button type="button" class="chip g" data-a="tab" data-i="you">Add Gemini API key → You → AI</button></div>':"")+'<div class="chat">'+S.chat.map(function(m,mi){return '<div class="m '+m.r+'">'+esc(m.x)+'</div>'+(m.calls&&window.SKH&&SKH.cards?SKH.cards(m,mi):"")+(m.act=="plan"&&PLAN.length?'<button class="chip" data-a="plan" style="align-self:flex-start;margin:-6px 0 0">Apply to Today</button>':"")}).join("")+'</div><div class="chips">'+["Plan my day","What’s due this week?","Find free online hackathons","Start 25m focus","Check my streaks"].map(function(s){return '<button class="fl" data-a="sg" data-i="'+s+'">'+s+'</button>'}).join("")+'</div><div class="cbar"><input id="cq" data-ent placeholder="Ask or tell me something…"><button class="btn" data-a="send">Send</button></div>'}
/* ---------- focus, export, search, lock, tour ---------- */
function fLabel(){if(F.topic&&F.topic.trim())return F.topic.trim();var tk=F.tid?getT(F.tid):null;return tk?tk.t:""}
function fRem(){return F.run?Math.max(0,Math.ceil((F.end-Date.now())/1000)):F.left}
function fUpd(){var r=fRem(),T=F.len*60,mm=("0"+Math.floor(r/60)).slice(-2)+":"+("0"+r%60).slice(-2),act=F.run||(r>0&&r<T),lbl=fLabel();
 if($("ftt")){$("ftt").textContent=mm;$("ftr").style.strokeDashoffset=339.3*(1-r/T);$("ftb").textContent=F.run?"Pause":(r<T&&r>0?"Resume":"Start")}
 if($("ftm"))$("ftm").textContent="Focused today: "+(S.focus[td()]||0)+" min";
 var pill=$("ftpill"),topT=$("fttop");
 if(pill){pill.className="ib"+(act?(F.run?" fpill on":" fpill"):"");if(topT){topT.style.display=act?"":"none";topT.textContent=mm+(lbl?" · "+lbl:"")}}
 if(typeof document!=="undefined")document.title=F.run?(mm+(lbl?" · "+lbl:" · Focus")+" — TODO"):"TODO";
 if(F.run&&r<=0){F.run=false;clearInterval(F.iv);F.left=F.len*60;S.focus[td()]=(S.focus[td()]||0)+F.len;save();hap([200,100,200]);var msg="Focus session complete"+(lbl?" ("+lbl+")":"")+". Take a short break.";toast(msg);nTry("Focus complete",msg);fUpd();if(tab=="you")render()}}
function focusHtml(){var o='<option value="">Pick an existing task…</option>',lbl=fLabel(),seenF={};todayTasks().filter(function(t){return!isDone(t,td())}).forEach(function(t){seenF[t.id]=1;o+='<option value="'+t.id+'"'+(F.tid==t.id?" selected":"")+'>'+esc(t.t)+'</option>'});if(F.tid&&!seenF[F.tid]){var fcur=getT(F.tid);if(fcur)o+='<option value="'+fcur.id+'" selected>'+esc(fcur.t)+'</option>'}
 return '<div class="lb">Deep work</div><h2 style="margin:4px 0 8px">Focus <em>timer</em></h2><div class="foc"><div class="foc-l"><div class="fring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="var(--ln)" stroke-width="8"/><circle id="ftr" cx="60" cy="60" r="54" fill="none" stroke="var(--vm)" stroke-width="8" stroke-linecap="round" stroke-dasharray="339.3" transform="rotate(-90 60 60)"/></svg><b id="ftt">25:00</b></div><div class="chips" style="justify-content:center">'+[15,25,45].map(function(m){return '<button class="fl'+(F.len==m?" on":"")+'" data-a="flen" data-i="'+m+'">'+m+' min</button>'}).join("")+'</div></div><div class="foc-r"><div class="fld" style="margin-bottom:6px"><label>Working on (optional)</label><div class="foc-in"><input id="ftp" value="'+esc(lbl)+'" placeholder="Type topic (e.g. DSA, slides…)"><select id="ftk">'+o+'</select></div></div><div class="row"><button class="btn s f1" data-a="frst">Reset</button><button class="btn f1" id="ftb" data-a="fgo">Start</button></div><div class="mu" id="ftm" style="margin-top:8px;text-align:center">Focused today: '+(S.focus[td()]||0)+' min</div></div></div>'}
function icsTm(d,t,dur){var x=dt(d),p=t.split(":"),s,e,f=function(z){return z.getFullYear()+("0"+(z.getMonth()+1)).slice(-2)+("0"+z.getDate()).slice(-2)+"T"+("0"+z.getHours()).slice(-2)+("0"+z.getMinutes()).slice(-2)+"00"};x.setHours(+p[0],+p[1],0,0);s=f(x);e=f(new Date(x.getTime()+Math.max(15,dur||30)*60000));return[s,e]}
function ics(ev){var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//TODO//EN","X-WR-CALNAME:TODO Schedule","REFRESH-INTERVAL;VALUE=DURATION:PT5M"],st=td().replace(/-/g,"")+"T000000Z";ev.forEach(function(e){var tp=e.time&&/^\d{2}:\d{2}$/.test(e.time)?icsTm(e.date,e.time,e.dur):null;L.push("BEGIN:VEVENT","UID:"+e.id+"@todo","DTSTAMP:"+st,tp?"DTSTART:"+tp[0]:"DTSTART;VALUE=DATE:"+e.date.replace(/-/g,""),tp?"DTEND:"+tp[1]:"DTEND;VALUE=DATE:"+plus(1,e.date).replace(/-/g,""),"SUMMARY:"+e.t.replace(/[,;\\]/g,function(m){return "\\"+m}));if(e.prio==2)L.push("PRIORITY:1");else if(e.prio==1)L.push("PRIORITY:5");L.push("BEGIN:VALARM",tp?"TRIGGER:-PT15M":"TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:TODO reminder","END:VALARM","END:VEVENT")});L.push("END:VCALENDAR");return L.join("\r\n")}
function icsFor(cs,gs,ts){var ev=[];(cs||[]).forEach(function(c){c.ms.forEach(function(m){if(!m.done)ev.push({id:m.id,date:m.date,time:c.time||"",dur:60,t:c.name+" – "+m.type})})});(gs||[]).forEach(function(g){if(!isHab(g)&&g.due)ev.push({id:g.id,date:g.due,time:g.time||"",dur:30,t:"Goal due: "+g.t})});(ts||[]).forEach(function(t){if(!t.rep&&!t.mid&&!t.done&&t.date&&!t.gcalExtId)ev.push({id:"t-"+t.id,date:t.date,time:t.time||"",dur:t.dur||30,t:t.t,prio:t.prio||0})});return ics(ev)}
function xSheet(title,note,txt,fname){sheet('<h2>'+title+'</h2><div class="mu" style="margin-bottom:8px">'+note+'</div><textarea id="xt" rows="9" readonly style="font:12px var(--mono)">'+esc(txt)+'</textarea><div class="row" style="margin-top:12px"><button class="btn s" data-a="close">Close</button>'+(fname?'<button class="btn s f1" data-a="xdown" data-i="'+esc(fname)+'">Download</button>':"")+'<button class="btn f1" data-a="xcopy">Copy</button></div>')}
function searchHtml(q){q=q.toLowerCase().trim();if(!q)return '<div class="mu">Search tasks, competitions, goals and notes.</div>';var r=[];
 S.tasks.forEach(function(t){if((t.t+" "+t.notes).toLowerCase().indexOf(q)>=0)r.push(["Task",esc(t.t),"t:"+t.id])});
 S.comps.forEach(function(c){if((c.name+" "+c.org+" "+c.team.join(" ")+" "+(c.refl||"")).toLowerCase().indexOf(q)>=0)r.push(["Competition",esc(c.name),"c:"+c.id])});
 S.goals.forEach(function(g){if(g.t.toLowerCase().indexOf(q)>=0)r.push([isHab(g)?"Habit":"Goal",esc(g.t),"g:"+g.id])});
 S.notes.forEach(function(n){if((n.title+" "+n.body+" "+n.tags.join(" ")+" "+linkName(n.link)).toLowerCase().indexOf(q)>=0)r.push(["Note",esc(n.title||"Untitled"),"n:"+n.id])});
 return r.length?r.slice(0,30).map(function(x){return '<div class="t"><span class="chip">'+x[0]+'</span><div class="f1" data-a="sr" data-i="'+x[2]+'" style="cursor:pointer">'+x[1]+'</div></div>'}).join(""):'<div class="mu">No matches.</div>'}
var OB=[["Welcome to TODO","Your personal assistant for competitions, goals, habits and notes. Everything saves on this device."],["Plan your day","Add tasks in plain words: “gym every weekday 6am” or “report by Friday 5pm for 2h”. Switch to Timeline to see time blocks."],["Grow your goals","Goals nudge you automatically, every day for short ones and every few days for long ones. Habits keep streaks."],["Never miss a date","Competitions have milestones, clash warnings and start-by hints. Paste text from a poster or page to import dates."]],obi=0;
function obHtml(){var o=OB[obi];return '<div class="lb">'+(obi+1)+' of '+OB.length+'</div><h2 style="margin:6px 0 6px">'+o[0]+'</h2><div style="margin-bottom:18px">'+o[1]+'</div><div class="row"><button class="btn s f1" data-a="obs">Skip</button><button class="btn f1" data-a="obn">'+(obi==OB.length-1?"Let’s go":"Next")+'</button></div>'}
function lockHtml(){var hasBio=!!(window.SKH&&SKH.bioEnrolled&&SKH.bioEnrolled()),bioLbl=(window.SKH&&SKH.bioLabel&&SKH.bioLabel())||"Fingerprint / Face",hint=window.SKH&&SKH.native?(hasBio?'<button type="button" class="btn s" data-a="bioauth" style="margin-top:16px">Unlock with '+esc(bioLbl)+'</button>':'<div class="mu" style="margin-top:14px">Enter your 4-digit PIN to unlock.</div>'):'<div class="mu" style="margin-top:14px">Biometric unlock is available in the Android app.</div>';
 return '<div class="lkb"><div class="brand" style="font-size:34px">TODO</div><div class="mu" style="margin:6px 0 18px">Enter your PIN</div><div class="pdots">'+[0,1,2,3].map(function(i){return '<i class="'+(i<pk.length?"f":"")+'"></i>'}).join("")+'</div><div class="pad">'+[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(function(k){return k===""?'<span></span>':'<button data-a="'+(k=="⌫"?"pdel":"pk")+'" data-i="'+k+'">'+k+'</button>'}).join("")+'</div>'+hint+'</div>'}
function unlockOk(){pk="";unl=true;$("lk").className="";$("lk").innerHTML="";afterOpen()}
function tryBioUnlock(){if(!S.set.bio||!(window.SKH&&SKH.bioAuth))return;SKH.bioAuth().then(function(r){if(r&&r.ok&&!unl)unlockOk()})}
function lock(){$("lk").className="o";$("lk").innerHTML=lockHtml();if(S.set.bio&&window.SKH&&SKH.bioEnrolled&&SKH.bioEnrolled())setTimeout(tryBioUnlock,250)}
function nTry(t,b,o){try{if(!("Notification" in window)||Notification.permission!="granted")return;var opt={body:b,icon:"./icons/icon-192.png",badge:"./icons/icon-192.png",tag:(o&&o.tag)||("sk-"+((o&&o.taskId)||"gen")),data:(o&&o.data)||{},silent:!!(o&&o.silent),requireInteraction:!!(o&&o.requireInteraction)};if(o&&o.actions)opt.actions=o.actions;if("serviceWorker" in navigator&&navigator.serviceWorker.controller){navigator.serviceWorker.ready.then(function(reg){if(reg&&reg.showNotification)reg.showNotification(t,opt);else new Notification(t,{body:b,tag:opt.tag,silent:opt.silent,requireInteraction:opt.requireInteraction})},function(){try{new Notification(t,{body:b,tag:opt.tag,silent:opt.silent,requireInteraction:opt.requireInteraction})}catch(e){}})}else new Notification(t,{body:b,tag:opt.tag,silent:opt.silent,requireInteraction:opt.requireInteraction})}catch(e){}}
function inQuiet(){var s=S.set;if(!s.qh)return false;var n=mins(nowHM()),a=mins(s.qs),b=mins(s.qe);return a<=b?(n>=a&&n<b):(n>=a||n<b)}
function playChime(){try{var Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;var ctx=new Ctx(),o=ctx.createOscillator(),g=ctx.createGain();o.type="sine";o.frequency.setValueAtTime(660,ctx.currentTime);o.frequency.setValueAtTime(880,ctx.currentTime+.12);g.gain.setValueAtTime(.08,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.35);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.36)}catch(e){}}
var almIv=null,almCnt=0;
function stopAlarmRing(){if(almIv){clearInterval(almIv);almIv=null}almCnt=0}
function startAlarmRing(){stopAlarmRing();var beep=function(){if(++almCnt>24){stopAlarmRing();return}hap([220,100,220]);playChime()};beep();almIv=setInterval(beep,1250)}
function digest(){var d=td(),L=todayTasks().filter(function(t){return!isDone(t,d)}).length,h=S.goals.filter(function(g){return isHab(g)&&!isPausedOn(g,d)&&schedDue(g,d)&&g.hist.indexOf(d)<0}).length,u=upcoming(7).length;return(L+h+u)?L+" tasks · "+h+" habits · "+u+" deadlines this week":""}
function toastRem(t){var e=$("ts");if(!e)return;var lbl=(t.alarm?"🔔 ":"")+esc(t.t);e.innerHTML=lbl+(t.alarm?' <button data-a="almstop">Stop</button>':"")+' <button data-a="rmdone" data-i="'+t.id+'">Done</button><button data-a="rmsnz" data-i="'+t.id+'">+5m</button>';e.className="o";clearTimeout(tt);tt=setTimeout(function(){e.className=""},t.alarm?30000:8500)}
function toastNoteRem(n){var e=$("ts");if(!e)return;e.innerHTML=(n.alarm?"🔔 ":"")+esc(n.title||"Note reminder")+(n.alarm?' <button data-a="almstop">Stop</button>':"")+' <button data-a="nopen" data-i="'+n.id+'">Open</button><button data-a="nrsnz" data-i="'+n.id+'">+5m</button>';e.className="o";clearTimeout(tt);tt=setTimeout(function(){e.className=""},n.alarm?30000:8500)}
function notify(){if(!S||(window.SKH&&SKH.native))return;var t=td(),now=Date.now();
 S.tasks.forEach(function(tk){if(tk.rep||tk.done||tk.nf)return;if(!tk.rem&&!(tk.date==t&&tk.time))return;var trg=remMsFor(tk);if(!trg)return;var due=tk.rem?(now>=trg):(now>=trg&&now-trg<=300000);if(due){tk.nf=1;save();var isAl=!!tk.alarm;if(isAl)startAlarmRing();toastRem(tk);nTry((isAl?"Alarm · ":(tk.prio==2?"★ High priority · ":""))+"TODO",tk.t+(tk.time?" ("+tk.time+")":""),{tag:"sk-rem-"+tk.id,taskId:tk.id,silent:!isAl,requireInteraction:isAl,data:{url:"./?tab=today",taskId:tk.id},actions:[{action:"done",title:"Done"},{action:"snooze",title:"+5m Snooze"}]});if(tab=="today")render()}});
 (S.notes||[]).forEach(function(n){if(!n.rem||n.nf||!n.remDate||!n.remTime)return;var trg=n.remAt>0?n.remAt:remMsFor({date:n.remDate,time:n.remTime});if(!trg||now<trg)return;n.nf=1;save();var isAl=!!n.alarm;if(isAl)startAlarmRing();toastNoteRem(n);nTry((isAl?"Note alarm · ":"Note · ")+"TODO",n.title||(n.body||"").slice(0,80)||"Scheduled note",{tag:"sk-note-"+n.id,silent:!isAl,requireInteraction:isAl,data:{url:"./?tab=notes&nid="+encodeURIComponent(n.id),noteId:n.id}});if(tab=="notes")render()});
 [].forEach.call(document.querySelectorAll("[data-rem]"),function(el){var tk=getT(el.dataset.rem);if(tk)el.textContent=(tk.alarm?"🔔 ":"")+remBadge(tk)});
 if(inQuiet())return;
 if(S.dg!=t&&nowHM()>=S.set.rem){var d=digest();if(d){S.dg=t;save();nTry("Today · TODO",d,{tag:"sk-digest-"+t,silent:true,data:{url:"./?tab=today"}})}}
 if(S.nd!=t){var g=dueG(),m=dueM();if(g.length||m.length){S.nd=t;save();nTry("TODO · nudge",g.slice(0,2).map(function(x){return x.t}).concat(m.slice(0,2).map(function(x){return x.c.name+" "+x.m.type})).join(", "),{tag:"sk-nudge-"+t,silent:true,data:{url:"./?tab=goals"}})}}}
function afterOpen(){if(!S.set.seen){obi=0;sheet(obHtml());return}if(window.SKH&&SKH.onUnlocked)SKH.onUnlocked();setTimeout(function(){if(dueG().length||dueM().length)popup();notify()},500)}
/* ---------- you: insights & settings ---------- */
function num(v){var n=parseFloat(String(v).replace(/[^0-9.]/g,""));return isNaN(n)?0:n}
function wid(){var d=td(),L=sortT(todayTasks()).slice(0,4),hb=S.goals.filter(function(g){return isHab(g)&&!isPausedOn(g,d)&&(schedDue(g,d)||g.hist.indexOf(d)>=0)}).slice(0,3),nx=upcoming(60)[0];
 return '<div class="ph"><div class="art">'+branch(110)+'</div><div class="wid"><div class="row sp"><h3>Today</h3><span class="lb">'+L.filter(function(t){return isDone(t,d)}).length+'/'+L.length+'</span></div>'+L.map(function(t){return '<div class="t"><div class="tm">'+(t.time||"—")+'</div><button class="cb'+(isDone(t,d)?" on":"")+'" data-a="tog" data-i="'+t.id+'">'+CK+'</button><span class="f1 '+(isDone(t,d)?"dn":"")+'">'+esc(t.t)+'</span></div>'}).join("")+hb.map(function(g){var x=g.hist.indexOf(d)>=0;return '<div class="t"><div class="tm">habit</div><button class="cb'+(x?" on":"")+'" data-a="gtick" data-i="'+g.id+'">'+CK+'</button><span class="f1 '+(x?"dn":"")+'">'+esc(g.t)+'</span></div>'}).join("")+(L.length+hb.length?"":'<div class="mu" style="padding:8px 0">Nothing planned</div>')+'</div>'+(nx?'<div class="wid" style="width:58%;margin:0"><div class="lb">Next date</div><div style="font:400 56px/1 var(--serif)">'+days(nx.m.date)+'<small style="font:500 12px var(--mono)"> DAYS</small></div><div style="font-size:13px">'+esc(nx.c.name)+' · '+nx.m.type+'</div></div>':"")+'</div>'}
function vYou(){var s=S.set,won=S.comps.filter(function(c){return c.status=="Won"}).length,lost=S.comps.filter(function(c){return c.status=="Lost"}).length,sub=S.comps.filter(function(c){return["Submitted","Result awaited","Won","Lost"].indexOf(c.status)>=0}).length,fees=0,pr=0,i,mx=1,bars="",hb=S.goals.filter(isHab);
 S.comps.forEach(function(c){if(c.status!="Interested")fees+=num(c.fee);if(c.status=="Won")pr+=num(c.prize)});
 var d7=[];for(i=6;i>=0;i--){var d=plus(-i),v=S.stats[d]||0;d7.push([d,v]);if(v>mx)mx=v}
 d7.forEach(function(x,k){var h=x[1]/mx*50;bars+='<rect x="'+(k*40+8)+'" y="'+(66-h)+'" width="26" height="'+Math.max(h,2)+'" rx="5" fill="'+(k==6?"#E0502F":"#789575")+'"/><text x="'+(k*40+21)+'" y="82" text-anchor="middle" font-size="9" fill="var(--mu)" font-family="DM Mono,monospace">'+["S","M","T","W","T","F","S"][dow(x[0])]+'</text><text x="'+(k*40+21)+'" y="'+Math.max(11,62-h)+'" text-anchor="middle" font-size="10" fill="var(--ink)" font-family="DM Mono,monospace">'+(x[1]||"")+'</text>'});
 var fo=0;for(i=0;i<7;i++)fo+=S.focus[plus(-i)]||0;
 var sel=function(k,o){return '<select data-sf="'+k+'">'+o.map(function(x){return '<option value="'+x[0]+'"'+(String(s[k])==String(x[0])||(k=="fs"&&Math.abs(s.fs-x[0])<.001)?" selected":"")+'>'+x[1]+'</option>'}).join("")+'</select>'};
 return hd("Your garden","Insights &amp; <em>settings</em>",(window.SKH&&SKH.sub?SKH.sub():"All data stays on this device"))+(window.SKH&&SKH.panels?SKH.panels():"")+
 '<div class="grid3" style="margin-top:16px"><div class="stt"><b>'+S.comps.length+'</b><small>tracked</small></div><div class="stt"><b>'+sub+'</b><small>submitted</small></div><div class="stt"><b>'+(won+lost?Math.round(won/(won+lost)*100)+"%":"–")+'</b><small>win rate</small></div></div>'+
 '<div class="grid3" style="margin-top:10px"><div class="stt"><b>'+fees.toLocaleString("en-IN")+'</b><small>fees spent</small></div><div class="stt"><b>'+pr.toLocaleString("en-IN")+'</b><small>prizes won</small></div><div class="stt"><b>'+(pr-fees).toLocaleString("en-IN")+'</b><small>net</small></div></div>'+
 sec("Tasks done","7 days")+'<svg viewBox="0 0 280 90" style="width:100%">'+bars+'</svg><div class="lb">Focus time this week: '+fo+' min</div>'+
 (hb.length?sec("Habit heatmaps","12 weeks")+hb.map(function(g){return '<div style="margin:10px 0"><div class="row sp"><b>'+esc(g.t)+'</b><span class="lb">streak '+streak(g)+'</span></div>'+heat(g,1)+'</div>'}).join(""):"")+
 '<div class="row" style="margin:14px 0;gap:8px"><button class="btn s f1" data-a="wr">Weekly review</button><button class="btn s f1" data-a="thist">Task history</button></div>'+
 sec("Settings","")+'<div class="fld"><label>Theme</label>'+sel("theme",[["auto","Match phone"],["light","Light"],["dark","Dark"]])+'</div><div class="fld"><label>Text size</label>'+sel("fs",[[.92,"Small"],[1,"Normal"],[1.12,"Large"],[1.25,"Extra large"]])+'</div>'+
 '<label class="sw"><input type="checkbox" data-sf="hap"'+(s.hap?" checked":"")+'> Haptic feedback on taps</label><div class="grid2"><div class="fld"><label>Daily digest at</label><input type="time" data-sf="rem" value="'+s.rem+'"></div><div class="fld"><label>Notifications</label>'+(("Notification" in window)&&Notification.permission=="default"?'<button class="btn s" data-a="gnotif" style="width:100%">Enable</button>':'<div class="mu" style="padding-top:10px">'+(("Notification" in window)?Notification.permission:"unsupported")+'</div>')+'</div></div>'+
 '<label class="sw"><input type="checkbox" data-sf="qh"'+(s.qh?" checked":"")+'> Quiet hours (no notifications)</label><div class="grid2"><div class="fld"><label>From</label><input type="time" data-sf="qs" value="'+s.qs+'"></div><div class="fld"><label>Until</label><input type="time" data-sf="qe" value="'+s.qe+'"></div></div>'+
 '<div class="fld"><label>App lock</label>'+(s.pin?'<div class="row"><span class="mu f1">PIN lock is on</span><button class="btn s" data-a="pinoff">Remove</button></div>'+(window.SKH&&SKH.native?(SKH.bioEnrolled&&SKH.bioEnrolled()?'<label class="sw" style="margin-top:8px"><input type="checkbox" data-a="biotog"'+(s.bio?" checked":"")+'> Unlock with '+esc((SKH.bioLabel&&SKH.bioLabel())||"fingerprint / face")+'</label>':'<div class="mu" style="margin-top:6px">Set up a fingerprint, face, or screen lock in Android Settings to enable biometric unlock.</div>'):""):'<button class="btn s" data-a="pinset" style="width:100%">Set a 4-digit PIN</button>')+((window.SKH&&SKH.native)?"":'<div class="mu" style="margin-top:4px">Biometric unlock is available in the Android app.</div>')+'</div>'+
 sec("Backup &amp; calendar","")+'<div class="row" style="flex-wrap:wrap"><button class="chip" data-a="xbk">backup (copy)</button><button class="chip" data-a="xrs">restore</button><button class="chip" data-a="xics">calendar file (.ics)</button></div>'+
 '<div class="row" style="flex-wrap:wrap;margin-top:6px"><button class="chip" data-a="tour">replay tour</button><button class="chip" data-a="wipe">erase everything</button></div>'+sec("Home-screen widgets","preview")+wid()}
/* ---------- app shell & actions ---------- */
var TABS=[["today","Today"],["comps","Dates"],["goals","Goals"],["notes","Notes"],["ai","Ask"],["you","You"]],tcur=null,newSubs=[],A={};
PL["Grow slowly"]=branch;PL["Your garden"]=monstera;
function topBar(){var r=fRem(),T=F.len*60,act=F.run||(r>0&&r<T),mm=("0"+Math.floor(r/60)).slice(-2)+":"+("0"+r%60).slice(-2),lbl=fLabel();
 return '<div class="top"><span class="brand">TODO'+(window.SKH&&SKH.dot?SKH.dot():"")+'</span><div class="row" style="gap:4px"><button id="ftpill" class="ib'+(act?(F.run?" fpill on":" fpill"):"")+'" data-a="focus" aria-label="Focus timer">'+ic("timer")+'<span id="fttop"'+(act?'':' style="display:none"')+'>'+mm+(lbl?" · "+esc(lbl):"")+'</span></button><button class="ib" data-a="srch" aria-label="Search">'+ic("search")+'</button></div></div>'}
function render(an){var f={today:vToday,comps:vComps,goals:vGoals,notes:vNotes,ai:vChat,you:vYou},a=$("app"),y=window.scrollY;
 try{a.innerHTML=topBar()+f[tab]()}catch(err){a.innerHTML=topBar()+'<div class="empty">Something went wrong drawing this page.<br>'+esc(err.message)+'</div>';if(window.console)console.error(err)}
 a.className=an?"an":"";
 if(an||!$("nav").innerHTML)$("nav").innerHTML=TABS.map(function(t){return '<button class="'+(tab==t[0]?"on":"")+'" data-a="tab" data-i="'+t[0]+'">'+ic(t[0])+t[1]+'</button>'}).join("");
 var bar=a.querySelector(".pr i");if(bar){var w=bar.style.width;bar.style.width=prevW;bar.getBoundingClientRect();bar.style.width=w;prevW=w}
 if(an)[].forEach.call(a.querySelectorAll(".pg>.t,.tk,.nc,.dy,.chat .m,.gc"),function(e,i){e.style.animation="up .5s "+Math.min(i*55,600)+"ms both"});
 lastTog=null;if(tab=="notes"&&window.SKH&&SKH.hydrateAtts)SKH.hydrateAtts(a);initCalCarousels(a);if(tab=="ai")window.scrollTo(0,document.body.scrollHeight);else if(!an)window.scrollTo(0,y)}
function allDone(){var d=td(),L=todayTasks(),h=S.goals.filter(function(g){return isHab(g)&&!isPausedOn(g,d)&&(schedDue(g,d)||g.hist.indexOf(d)>=0)});return L.length+h.length>0&&L.every(function(t){return isDone(t,d)})&&h.every(function(g){return g.hist.indexOf(d)>=0})}
function sendChat(q){if(!q)return;var useAI=!!(window.SKH&&SKH.aiReady&&SKH.aiReady());chatPush("u",q);save();render();var ch=document.querySelector(".chat");if(ch)ch.insertAdjacentHTML("beforeend",'<div class="m a ty"><i></i><i></i><i></i></div>');window.scrollTo(0,document.body.scrollHeight);
 var job=useAI?Promise.resolve().then(function(){return SKH.ai(q)}):new Promise(function(r){setTimeout(r,350)}).then(function(){return reply(q)});
 job.catch(function(e){var msg=(e&&e.message)||String(e);if(useAI){chatPush("a","(Gemini unavailable: "+msg+" — falling back locally)");S.chat[S.chat.length-1].err=1;return reply(q)}chatPush("a","Sorry, that didn’t work: "+msg);S.chat[S.chat.length-1].err=1}).then(function(){save();render()})}
function pair(i){var p=String(i).split("|");return[p[0],p[1]]}
A.nop=function(){};A.close=function(){close()};
A.tab=function(i){if(i!==tab)navPush();tab=i;if(i=="notes"&&pruneEmptyNotes((cur&&cur.id)||noteDraftId))save();render(1);window.scrollTo(0,0)};
A.undo=function(){if(!UNDO)return;S=JSON.parse(UNDO);UNDO=null;noteDraftId="";if(window.SKH&&SKH.onUndo)SKH.onUndo();ens();save();$("ts").className="";if(cur){cur=getN(cur.id)||null;if(!cur)$("ed").innerHTML=""}if(dc&&!getC(dc)){dc=null;$("cd").innerHTML=""}applySet();render();if(dc)drawComp()};
/* tasks */
A.sday=function(i){tday=i&&i!=td()?i:"";render()};
A.wkprev=function(){var wk=document.querySelector(".wk");if(!wk)return;wk.scrollBy({left:-Math.max(180,wk.clientWidth*0.9),behavior:(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)?"auto":"smooth"})};
A.wknext=function(){var wk=document.querySelector(".wk");if(!wk)return;wk.scrollBy({left:Math.max(180,wk.clientWidth*0.9),behavior:(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)?"auto":"smooth"})};
A.tcprev=function(){scrollCalBy("tcal",-1)};
A.tcnext=function(){scrollCalBy("tcal",1)};
A.tctd=function(){tcalM=0;tcalOpen=true;calAnn.tcal=monthOff(0).d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});render()};
A.tog=function(i,b){var r=b.getBoundingClientRect();snap();var nd=tickTask(i,selDay());lastTog=i;save();render();if(nd){hap();toast("Marked done",1);if(selDay()==td()&&allDone())burst(r.left+15,r.top+15)}else toast("Marked not done",1)};
A.dt=function(i,b){var tk=getT(i);if(!tk)return;var rw=b&&b.closest(".t");snap();recordDeletedTask(tk);if(tk.gcalExtId){ens();S.set.gcalDismissed[tk.gcalExtId]=tk.gcalUpd||Date.now()}if(tk.mid&&tk.cid){var c=getC(tk.cid);if(c)delMs(c,tk.mid)}cleanupTaskRefs(i);S.tasks=S.tasks.filter(function(t){return t.id!=i});save();if(rw){rw.classList.add("out");setTimeout(function(){render()},220)}else render();toast("Task deleted",1)};
A.thist=function(){thFlt="all";thQ="";fill(taskHistoryHtml())};
A.thflt=function(i){thFlt=i||"all";fill(taskHistoryHtml())};
A.thopen=function(i){if(getT(i)){tcur=i;fill(teHtml(getT(i)))}};
A.threst=function(i){ens();var d=S.set.tlog.filter(function(x){return x&&x.id==i})[0];if(!d)return;snap();S.set.tlog=S.set.tlog.filter(function(x){return x.id!=i});var nt=newTask({id:uid(),t:d.t,date:d.date||td(),time:d.time||"",dur:d.dur||0,prio:d.prio||0,rep:d.rep||"",link:d.link||"",notes:d.notes||"",createdAt:d.createdAt||Date.now(),log:[{a:"created",at:d.createdAt||Date.now(),n:""},{a:"restored",at:Date.now(),n:"From history"}]});save();fill(taskHistoryHtml());render();toast("Restored “"+nt.t+"”",1)};
A.thclr=function(){ens();if(!S.set.tlog.length)return;snap();S.set.tlog=[];save();fill(taskHistoryHtml());toast("Deleted history cleared",1)};
A.pflt=function(i){prioFlt=i||"all";render()};
A.tpri=function(i){var t=getT(i);if(!t)return;snap();t.prio=t.prio==0?2:(t.prio==2?1:0);addTaskLog(t,"prio","→ "+prioLabel(t.prio));save();render();hap(8);toast(t.prio==2?"Marked High priority":(t.prio==1?"Marked Medium priority":"Set to Normal priority"),1)};
A.vw=function(i){vw=i;render()};
function drawNewSubs(){var el=$("nsbl");if(el)el.innerHTML=subRowsHtml(newSubs,"nstog","nsdel","",1)}
function readNewTaskFields(v){var p=nlParse(v),dtEl=$("tdt"),tmEl=$("ttm"),duEl=$("tdur"),repEl=$("trep"),lkEl=$("tlk"),prEl=$("tpri"),hasD=/\b(today|tonight|tomorrow|tmrw|tmr|in\s+\d+\s+days?|next\s+week|sun|mon|tue|wed|thu|fri|sat)/i.test(v)||findDates(v).length>0;
 var useDate=(dtEl&&dtEl.dataset.manual=="1"&&dtEl.value)?dtEl.value:(hasD?p.date:((dtEl&&dtEl.value)||p.date));
 var useTime=(tmEl&&tmEl.dataset.manual=="1")?tmEl.value:((tmEl&&tmEl.value)||p.time||"");
 var useDur=(duEl&&duEl.dataset.manual=="1")?Math.max(0,parseInt(duEl.value)||0):((duEl&&duEl.value!=="")?Math.max(0,parseInt(duEl.value)||0):(p.dur||0));
 var useRep=(repEl&&repEl.dataset.manual=="1")?repEl.value:((repEl&&repEl.value)||p.rep||"");
 var usePrio=(prEl&&prEl.dataset.manual=="1")?Math.max(0,Math.min(2,parseInt(prEl.value)||0)):(p.prio||(prEl?Math.max(0,Math.min(2,parseInt(prEl.value)||0)):0));
 var useLink=(lkEl&&lkEl.dataset.manual=="1")?lkEl.value.trim():((lkEl&&lkEl.value.trim())||p.link||"");
 var useRem=p.rem||0,useRemAt=p.remAt||0,useInMin=p.inMin||0;
 if(useRem&&(useDate!=p.date||useTime!=p.time)){useRemAt=useTime?remMsFor({date:useDate,time:useTime}):0;useInMin=0}
 return{t:p.t,date:useDate,time:useTime,dur:useDur,rep:useRep,prio:usePrio,link:useLink,rem:useRem,remAt:useRemAt,inMin:useInMin}}
function ntPrev(){var tq=$("tq"),pv=$("pv");if(!tq||!pv)return;var v=tq.value,f=readNewTaskFields(v);
 pv.innerHTML=v.trim()?nlChips(f):"Timings, priorities, repeats, durations and links are optional."}
A.ntd=function(i){A.nt(i)};
A.nt=function(prefDate){var d=prefDate||selDay();tcur=null;newSubs=[];sheet('<h2>New task</h2><div class="mu" style="margin-bottom:8px">For '+(d==td()?"today ("+fday(d)+")":fday(d))+'</div><div class="fld"><label>What do you want to do?</label><div class="row"><input id="tq" data-ent placeholder="Review slides at 5pm for 45m !high" autofocus><button type="button" class="btn" data-a="st">Add</button></div></div><div id="pv" class="mu" style="min-height:22px">Timings, priorities, repeats, durations and links are optional.</div><div class="grid2"><div class="fld"><label>Date</label><input id="tdt" type="date" value="'+d+'"></div><div class="fld"><label>Time (optional)</label><input id="ttm" type="time"></div></div><div class="grid2"><div class="fld"><label>Duration (min)</label><input id="tdur" type="number" min="0" step="5" placeholder="30"></div><div class="fld"><label>Priority</label><select id="tpri">'+prioOptsHtml(0)+'</select></div></div><div class="fld"><label>Repeat</label><select id="trep">'+repOptsHtml("")+'</select></div><label class="sw" style="margin:4px 0 8px"><input id="tal" type="checkbox"> Alarmed notification (rings like phone alarm)</label><div class="mu" style="margin:-6px 0 8px;font-size:12px">Off = silent notification at task time · On = loud ringing alarm.</div><div class="fld"><label>Link (optional)</label><input id="tlk" placeholder="https://"></div><div class="fld"><label>Notes (optional)</label><textarea id="tnt" rows="2" placeholder="Details, notes or context…"></textarea></div><div class="fld"><label>Subtasks (optional)</label><div id="nsbl"></div><div class="row" style="margin-top:6px"><input id="nsbi" data-ent placeholder="Add a subtask"><button type="button" class="btn s" data-a="nsadd">Add</button></div></div><div class="row" style="margin-top:10px"><button type="button" class="btn s f1" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="st">Add task</button></div>');setTimeout(function(){if($("tq"))$("tq").focus()},40)};
A.nsadd=function(){var inp=$("nsbi"),v=inp&&inp.value.trim();if(!v)return;newSubs.push({id:uid(),t:v,done:false});inp.value="";drawNewSubs();inp.focus()};
A.nstog=function(i){var s=newSubs.filter(function(x){return x.id==i})[0];if(!s)return;s.done=!s.done;drawNewSubs();hap(8)};
A.nsdel=function(i){newSubs=newSubs.filter(function(x){return x.id!=i});drawNewSubs()};
A.st=function(){var v=$("tq").value.trim();if(!v){toast("Enter a task title first");if($("tq"))$("tq").focus();return}var f=readNewTaskFields(v),ntEl=$("tnt"),sbiEl=$("nsbi"),alEl=$("tal"),useNotes=ntEl?ntEl.value:"",subs=newSubs.slice();
 if(sbiEl&&sbiEl.value.trim())subs.push({id:uid(),t:sbiEl.value.trim(),done:false});
 newSubs=[];
 var t=newTask({t:f.t,time:f.time,dur:f.dur,rep:f.rep,prio:f.prio||0,link:f.link,notes:useNotes,sub:subs,date:f.date,rem:f.rem,remAt:f.remAt,alarm:(alEl&&alEl.checked)?1:0});lastTog=t.id;if(f.date&&f.date!=td())tday=f.date;save();close();toast((f.rem?"Reminder set":"Added")+(f.date!=td()?" for "+fday(f.date):""))};
var rmIn=0;
function rmUpd(){var pv=$("rmpv");if(!pv)return;var d=($("rmd")&&$("rmd").value)||td(),tm2=($("rmt")&&$("rmt").value)||"",isAl=$("rmal")?$("rmal").checked:true;if(!tm2){pv.textContent="Choose a quick delay above or pick a time.";return}pv.innerHTML=(isAl?"🔔 Rings like alarm ":"Silent alert ")+(d==td()?"today":fday(d))+" at <b>"+tm2+"</b>"+(rmIn?" (in "+rmIn+" min)":"")}
A.rm=function(){var tg=new Date(Date.now()+10*60000);rmIn=10;sheet('<h2>Quick reminder</h2><div class="mu" style="margin-bottom:8px">Short-term alert in a few minutes or at an exact time.</div><div class="fld"><label>Remind me to</label><div class="row"><input id="rmq" data-ent placeholder="Call Alex, Drink water, Join meet…" autofocus><button class="btn" data-a="rms">Set</button></div></div><div class="chips" style="padding-bottom:6px">'+[[1,"In 1m"],[5,"In 5m"],[10,"In 10m"],[15,"In 15m"],[30,"In 30m"],[60,"In 1h"]].map(function(x){return '<button type="button" class="fl'+(rmIn==x[0]?" on":"")+'" data-a="rmp" data-i="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div><div class="grid2"><div class="fld"><label>At time</label><input id="rmt" type="time" value="'+("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2)+'"></div><div class="fld"><label>Date</label><input id="rmd" type="date" value="'+ds(tg)+'"></div></div><label class="sw" style="margin:2px 0 6px"><input id="rmal" type="checkbox" checked> Alarmed notification (rings like phone alarm)</label><div id="rmpv" class="mu" style="min-height:20px;margin-bottom:8px"></div>'+(("Notification" in window)&&Notification.permission=="default"?'<button type="button" class="chip g" data-a="gnotif" style="margin-bottom:10px">Enable browser popup alerts</button>':"")+'<button type="button" class="btn s" data-a="close" style="width:100%">Cancel</button>');rmUpd();setTimeout(function(){if($("rmq"))$("rmq").focus()},40)};
A.rmp=function(i){rmIn=+i;var tg=new Date(Date.now()+rmIn*60000);if($("rmt")){$("rmt").value=("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2);$("rmt").dataset.manual="1"}if($("rmd")){$("rmd").value=ds(tg);$("rmd").dataset.manual="1"}[].forEach.call(document.querySelectorAll('#sh [data-a="rmp"]'),function(b){b.classList.toggle("on",+b.dataset.i==rmIn)});rmUpd()};
A.rms=function(){var v=$("rmq")?$("rmq").value.trim():"";if(!v){toast("Say what to remind you about");return}
 var p=nlParse(v),dEl=$("rmd"),tEl=$("rmt"),alEl=$("rmal"),d=(dEl&&dEl.dataset.manual=="1"&&dEl.value)||p.date||(dEl&&dEl.value)||td(),tm2=(tEl&&tEl.dataset.manual=="1"&&tEl.value)||p.time||(tEl&&tEl.value)||"",isAl=alEl?(alEl.checked?1:0):1;
 if(!tm2){toast("Pick a time or quick delay");return}
 var trg=rmIn>0?(Date.now()+rmIn*60000):((!(tEl&&tEl.dataset.manual=="1")&&p.remAt)||remMsFor({date:d,time:tm2}));
 if(!p.inMin&&!rmIn&&d==td()&&trg<Date.now()-30000){d=plus(1);trg=remMsFor({date:d,time:tm2})}
 var tk=newTask({t:p.t,date:d,time:tm2,dur:p.dur,link:p.link,rem:1,remAt:trg,alarm:isAl,nf:0});rmIn=0;lastTog=tk.id;if(d!=td())tday=d;save();close();toast((isAl?"🔔 Alarm set for ":"Silent reminder set for ")+(d!=td()?fday(d)+" at ":"")+tm2)};
A.almstop=function(){stopAlarmRing();if($("ts"))$("ts").className=""};
A.rmdone=function(i){var tk=getT(i);stopAlarmRing();if(!tk)return;snap();tickTask(i,td());save();$("ts").className="";render();toast("Done",1)};
A.rmsnz=function(i){var tk=getT(i);stopAlarmRing();if(!tk)return;var tg=new Date(Date.now()+5*60000);tk.date=ds(tg);tk.time=("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2);tk.rem=1;tk.remAt=tg.getTime();tk.nf=0;addTaskLog(tk,"moved","Snoozed +5m to "+tk.time);save();$("ts").className="";render();toast("Snoozed 5 min")};
A.nrclr=function(){if(!cur)return;cur.rem=0;cur.remDate="";cur.remTime="";cur.remAt=0;cur.alarm=0;cur.nf=0;cur.upd=Date.now();save();drawNote();toast("Note reminder cleared")};
A.nrsnz=function(i){var n=getN(i);stopAlarmRing();if(!n)return;var tg=new Date(Date.now()+5*60000);n.rem=1;n.remDate=ds(tg);n.remTime=("0"+tg.getHours()).slice(-2)+":"+("0"+tg.getMinutes()).slice(-2);n.remAt=tg.getTime();n.nf=0;n.upd=Date.now();save();if($("ts"))$("ts").className="";render();toast("Note reminder snoozed 5 min")};
A.mvtmr=function(i){var t=getT(i);if(!t)return;snap();moveTaskDate(t,plus(1));save();if(sheetOpen())close();else render();toast("Moved to tomorrow",1)};
A.te=function(i){var t=getT(i);if(!t)return;tcur=i;sheet(teHtml(t))};
A.sadd=function(i){var t=getT(i),v=$("sbi").value.trim();if(!t||!v)return;t.sub.push({id:uid(),t:v,done:false});$("sbi").value="";$("sbl").innerHTML=subsHtml(t,1);save();render()};
A.stog=function(i){var p=pair(i),t=getT(p[0]),s=t&&t.sub.filter(function(x){return x.id==p[1]})[0];if(!s)return;s.done=!s.done;save();if($("sbl")&&tcur==p[0])$("sbl").innerHTML=subsHtml(t,1);render();hap(8)};
A.sdel=function(i){var p=pair(i),t=getT(p[0]);if(!t)return;t.sub=t.sub.filter(function(x){return x.id!=p[1]});save();if($("sbl"))$("sbl").innerHTML=subsHtml(t,1);render()};
A.rev=function(){fill(revHtml())};
A.rmv=function(i){var t=getT(i);if(!t)return;snap();moveTaskDate(t,plus(1));save();fill(revHtml());render();toast("Moved to tomorrow",1)};
A.rdn=function(i){tickTask(i);save();fill(revHtml());render()};
A.rall=function(){snap();revList().forEach(function(t){moveTaskDate(t,plus(1))});save();if(sheetOpen())close();else render();toast("Moved to tomorrow",1)};
A.plan=function(){var ap=PLAN.filter(function(x){return!!getT(x.id)});if(!ap.length){PLAN=[];toast("Nothing left to apply");return}snap();ap.forEach(function(x){var t=getT(x.id);if(t){t.time=x.time;t.dur=x.dur;addTaskLog(t,"moved","Auto-scheduled "+x.time)}});var n=ap.length;PLAN=[];save();toast("Plan applied to "+n+" task"+(n==1?"":"s"),1);render()};
A.fillday=function(i){var d=i||selDay(),p=planDay(d);if(!p.length){toast("No open slots left");return}snap();p.forEach(function(x){var t=getT(x.id);if(t){t.time=x.time;t.dur=x.dur;addTaskLog(t,"moved","Auto-scheduled "+x.time)}});save();render();toast("Filled "+p.length+" open slot"+(p.length==1?"":"s"),1)};
/* focus */
A.focus=function(){fill(focusHtml());fUpd()};
A.ffocus=function(i){F.tid=i;var tk=getT(i);F.topic=tk?tk.t:"";A.focus()};
A.fgo=function(){if(F.run){F.left=fRem();F.run=false;clearInterval(F.iv)}else{if(F.left<=0)F.left=F.len*60;F.end=Date.now()+F.left*1000;F.run=true;clearInterval(F.iv);F.iv=setInterval(fUpd,250)}fUpd()};
A.flen=function(i){F.len=+i;if(!F.run)F.left=F.len*60;fill(focusHtml());fUpd()};
A.frst=function(){F.run=false;clearInterval(F.iv);F.left=F.len*60;fUpd()};
/* goals & habits */
A.gf=function(i){gf=i;render()};
A.ng=function(){sheet('<h2>New goal</h2><div class="fld"><label>What do you want to achieve?</label><input id="gt" placeholder="e.g. Solve 1 problem daily or finish portfolio"></div><div class="fld"><label>Target type</label><select id="gk"><option value="daily">Recurring habit (everyday / weekly)</option><option value="short">Short term (1 week – 1 month)</option><option value="long">Long term (1 – 6 months)</option></select></div><div id="gdl" style="display:none"><div class="fld"><label>Target duration &amp; deadline</label><div class="chips">'+[[3,"3 days"],[7,"1 week"],[30,"1 month"],[90,"3 months"],[180,"6 months"]].map(function(h){return '<button class="fl" data-a="hz" data-i="'+h[0]+'">'+h[1]+'</button>'}).join("")+'</div><input id="gd" type="date" value="'+plus(30)+'"></div><div class="grid2"><div class="fld"><label>Notify cadence</label><select id="gcad"><option value="0">Auto (by duration)</option><option value="1">Every day</option><option value="2">Every 2 days</option><option value="3">Every 3 days</option><option value="5">Every 5 days</option><option value="7">Weekly</option></select></div><div class="fld"><label>Notify at (optional)</label><input id="gt3" type="time"></div></div><div class="fld"><label>Effort estimate in hours (optional)</label><input id="gef" type="number" min="0" placeholder="e.g. 10"></div></div><div id="ghb"><div class="grid2"><div class="fld"><label>Schedule</label><select id="gsc"><option value="daily">Every day</option><option value="weekdays">Weekdays</option><option value="w2">2× a week</option><option value="w3">3× a week</option><option value="w4">4× a week</option><option value="w5">5× a week</option></select></div><div class="fld"><label>Notify at (optional)</label><input id="gt2" type="time"></div></div></div><div id="gpv" class="mu"></div><div class="row" style="margin-top:14px"><button class="btn s" data-a="close">Cancel</button><button class="btn f1" data-a="sg2">Plant goal</button></div>');gprev()};
function gprev(){var e=$("gpv"),k=$("gk");if(!e||!k)return;if(k.value=="daily"){var ht=($("gt2")&&$("gt2").value)||"19:00";e.innerHTML="You’ll be notified on your chosen recurring schedule at <b>"+ht+"</b> until done.";return}var d=$("gd").value;if(!d)return;var n=days(d),ov=$("gcad")?parseInt($("gcad").value)||0:0,c=ov>0?ov:cadN(Math.max(1,n)),tm3=($("gt3")&&$("gt3").value)||S.set.rem;e.innerHTML=n<0?"Pick a date in the future.":"Notifications scheduled every <b>"+c+" day"+(c>1?"s":"")+"</b> at <b>"+tm3+"</b> until "+fdate(d)+"."}
A.hz=function(i){$("gd").value=plus(+i);$("gk").value=+i<=30?"short":"long";$("gdl").style.display="";$("ghb").style.display="none";gprev()};
A.sg2=function(){var t=$("gt").value.trim(),k=$("gk").value,g;if(!t){toast("Give the goal a name");return}
 if(k=="daily"){g=newGoal({t:t,kind:"daily",time:$("gt2")?$("gt2").value:""});applySched(g,$("gsc")?$("gsc").value:"daily")}
 else{var d=$("gd").value;if(!d||days(d)<0){toast("Pick a future deadline");return}g=newGoal({t:t,kind:k,due:d,eff:parseFloat($("gef")?$("gef").value:0)||0,cad:$("gcad")?parseInt($("gcad").value)||0:0,time:$("gt3")?$("gt3").value:""});g.next=nextDate(g)}
 save();close();toast(k=="daily"?"Habit planted":"Goal planted")};
A.gdid=function(i,b){var g=getG(i),r=b.getBoundingClientRect();if(!g)return;g.last=td();g.next=nextDate(g);save();render();burst(r.left+20,r.top+8)};
A.gren=function(i){var g=getG(i);if(!g)return;sheet('<h2>Edit '+(isHab(g)?"habit":"goal")+' name</h2><div class="fld"><label>Name</label><div class="row"><input id="gnm" data-ent value="'+esc(g.t)+'" autofocus><button type="button" class="btn" data-a="grensave" data-i="'+g.id+'">Save</button></div></div><button type="button" class="btn s" data-a="close" style="width:100%;margin-top:6px">Cancel</button>');setTimeout(function(){if($("gnm")){$("gnm").focus();$("gnm").select&&$("gnm").select()}},40)};
A.grensave=function(i){var g=getG(i),v=$("gnm")&&$("gnm").value.trim();if(!g)return;if(!v){toast("Give the goal a name");if($("gnm"))$("gnm").focus();return}if(v!==g.t){snap();g.t=v;save();close();toast("Name updated",1)}else close()};
A.gdel=function(i,b){if(!getG(i))return;var el=b&&b.closest(".gc");snap();unlinkNotes("g:"+i);delete gopen[i];S.goals=S.goals.filter(function(g){return g.id!=i});save();if(el){el.classList.add("out");setTimeout(function(){render()},220)}else render();toast("Removed",1)};
A.gma=function(i,b){var g=getG(i),inp=b.parentNode.querySelector("input"),v=inp.value.trim();if(!g||!v)return;g.ms.push({id:uid(),t:v,done:false});gopen[i]=true;save();render()};
A.gmt=function(i,b){var p=pair(i),g=getG(p[0]),m=g&&g.ms.filter(function(x){return x.id==p[1]})[0];if(!m)return;var r=b.getBoundingClientRect();m.done=!m.done;gopen[g.id]=true;save();render();hap(8);if(progOf(g)>=100)burst(r.left+10,r.top+10)};
A.gmd=function(i){var p=pair(i),g=getG(p[0]);if(!g)return;snap();g.ms=g.ms.filter(function(x){return x.id!=p[1]});gopen[g.id]=true;save();render()};
A.gtick=function(i,b){var g=getG(i);if(!g)return;var r=b.getBoundingClientRect(),d=td(),k=g.hist.indexOf(d);snap();if(k<0){g.hist.push(d);hap();var s=streak(g);if(s>0&&s%7==0){burst(r.left+15,r.top+15);toast(s+"-day streak!")}else toast("Habit done",1)}else{g.hist.splice(k,1);toast("Unmarked",1)}lastTog=i;save();render()};
A.gday=function(i){var p=pair(i),g=getG(p[0]),x=+p[1];if(!g)return;var k=g.sched.d.indexOf(x);if(k<0)g.sched.d.push(x);else if(g.sched.d.length<=1){toast("Keep at least one day");return}else g.sched.d.splice(k,1);gopen[g.id]=true;save();render()};
A.gfrz=function(i){var g=getG(i);if(!g||!canFreeze(g))return;g.frz.push(plus(-1));gopen[i]=true;save();toast("Streak freeze used for yesterday");render()};
A.gpause=function(i){var g=getG(i);if(!g)return;var u=g.pauseUntil||plus(7),w=g.pauseWhy||"Exams";
 sheet('<h2>Pause · '+esc(g.t)+'</h2><div class="mu" style="margin-bottom:8px">Protects your streak, pauses red missed marks, and silences reminders during exams or travel.</div><div class="chips">'+["Exams","Travel","Rest","Family"].map(function(x){return '<button type="button" class="fl'+(w==x?" on":"")+'" data-a="gpwhy" data-i="'+x+'">'+x+'</button>'}).join("")+'</div><div class="fld"><label>Reason</label><input id="gpwhy" value="'+esc(w)+'" placeholder="e.g. Semester exams, Goa trip"></div><div class="fld"><label>Auto-resume on (optional)</label><div class="chips">'+[[3,"+3d"],[7,"+1w"],[14,"+2w"],["","Until I resume"]].map(function(x){var v=x[0]===""?"":plus(x[0]);return '<button type="button" class="fl'+(u==v?" on":"")+'" data-a="gpuntil" data-i="'+v+'">'+x[1]+'</button>'}).join("")+'</div><input id="gpuntil" type="date" value="'+esc(u)+'"></div><div class="row" style="margin-top:12px"><button type="button" class="btn s f1" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="gpausego" data-i="'+g.id+'">Pause</button></div>')};
A.gpwhy=function(i){if($("gpwhy"))$("gpwhy").value=i;[].forEach.call(document.querySelectorAll('#sh [data-a="gpwhy"]'),function(b){b.classList.toggle("on",b.dataset.i==i)})};
A.gpuntil=function(i){if($("gpuntil"))$("gpuntil").value=i;[].forEach.call(document.querySelectorAll('#sh [data-a="gpuntil"]'),function(b){b.classList.toggle("on",b.dataset.i==i)})};
A.gpausego=function(i){var g=getG(i);if(!g)return;var w=$("gpwhy")?$("gpwhy").value.trim():"",u=$("gpuntil")?$("gpuntil").value:"";if(u&&u<td()){toast("Pick today or a future resume date");return}snap();g.paused=1;g.pauseWhy=w||"Paused";g.pauseFrom=td();g.pauseUntil=u;save();close();toast("Paused"+(u?" until "+fdate(u):""),1)};
A.gresume=function(i){var g=getG(i);if(!g)return;snap();if(td()>g.pauseFrom&&g.pauseFrom)archivePause(g,plus(-1,td()));else{g.paused=0;g.pauseWhy="";g.pauseFrom="";g.pauseUntil=""}save();render();toast("Resumed “"+g.t+"”",1)};
A.pop=function(){popup()};
A.gpd=function(i,b){var g=getG(i),r=b.getBoundingClientRect();if(!g)return;if(isHab(g)){if(g.hist.indexOf(td())<0)g.hist.push(td())}else{g.last=td();g.next=nextDate(g)}save();burst(r.left+20,r.top+8);popup();render()};
A.gsn=function(i){var g=getG(i);if(!g)return;g.sn.push(td());if(isHab(g))g.snz=td();else g.next=plus(1);save();popup();render()};
A.gmove=function(i){var g=getG(i);if(!g)return;g.time="20:00";g.sn=[];save();toast("Reminder moved to 8 PM");popup();render()};
A.gbreak=function(i){close();tab="goals";gopen[i]=true;render(1)};
A.mdone=function(i){var p=pair(i),c=getC(p[0]),m=c&&c.ms.filter(function(x){return x.id==p[1]})[0];if(!m)return;setMs(c,m,true);save();popup();render()};
A.msn=function(i){var p=pair(i),c=getC(p[0]),m=c&&c.ms.filter(function(x){return x.id==p[1]})[0];if(!m)return;m.snz=td();save();popup();render()};
A.gopen=function(){close();tab="goals";render(1)};
A.gopen1=function(i){tab="goals";gopen[i]=true;render(1)};
A.gnotif=function(){try{Notification.requestPermission().then(function(){render();notify()})}catch(e){toast("Notifications aren’t available here")}};
A.wr=function(){fill(wrHtml())};
/* competitions */
A.flt=function(i){flt=i;render()};
A.cflt=function(i){cflt=i;render()};
A.cvv=function(i){if(i!==cv)navPush();cv=i;if(i=="disc"&&window.SKH&&SKH.onDiscoverOpen)SKH.onDiscoverOpen();render()};
A.cprev=function(){scrollCalBy("vcal",-1)};
A.cnext=function(){scrollCalBy("vcal",1)};
A.ctd=function(){cal.m=0;cal.sel="";calAnn.vcal=monthOff(0).d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});render()};
A.cday=function(i){cal.sel=cal.sel==i?"":i;render()};
A.co=function(i){if(sheetOpen())close();if(getC(i))openComp(i)};
A.cclose=function(){cdClose()};
A.dc=function(i,b){if(!getC(i))return;var el=b&&b.closest(".tk");snap();var old=removeComp(i);save();if(window.SKH&&SKH.onCompDelete)SKH.onCompDelete(old);if(el){el.classList.add("out");setTimeout(function(){render()},220)}else render();toast("Entry removed",1)};
A.cdel=function(i){if(!getC(i))return;snap();var old=removeComp(i);save();if(window.SKH&&SKH.onCompDelete)SKH.onCompDelete(old);dc=null;var e=$("cd").firstChild;if(e)e.classList.add("out");setTimeout(function(){$("cd").innerHTML="";render()},220);toast("Entry deleted",1)};
A.nc=function(){sheet('<h2>New competition or event</h2><div class="grid2"><div class="fld"><label>Type</label><select id="ckd"><option value="competition">Competition</option><option value="event">Event / Session</option></select></div><div class="fld"><label>Hours / effort</label><input id="cef" type="number" min="0" placeholder="e.g. 6"></div></div><div class="fld"><label>Name</label><input id="cn" placeholder="Hackathon, contest, workshop…"></div><div class="grid2"><div class="fld"><label>Organizer</label><input id="co"></div><div class="fld"><label>Date</label><input id="cdt" type="date" value="'+(selDay()||plus(7))+'"></div></div><div class="grid2"><div class="fld"><label>Time (optional)</label><input id="ctm" type="time"></div><div class="fld"><label>Venue / Platform</label><input id="cloc" placeholder="Online or place"></div></div><div class="fld"><label>Link</label><input id="cl" placeholder="https://"></div><div class="fld"><label>Details</label><input id="cdsc" placeholder="Short summary, tracks, notes"></div><div class="row"><button class="btn s" data-a="close">Cancel</button><button class="btn f1" data-a="sc">Save</button></div>')};
A.sc=function(){var n=$("cn").value.trim();if(!n){toast("Add a name");return}var kd=$("ckd")?$("ckd").value:"competition";var c=newComp({name:n,kind:kd,org:$("co").value.trim(),time:$("ctm")?$("ctm").value:"",loc:$("cloc")?$("cloc").value.trim():"",desc:$("cdsc")?$("cdsc").value.trim():"",link:$("cl").value.trim(),eff:parseFloat($("cef").value)||0});addMs(c,kd=="event"?"Event":"Submission",$("cdt").value||plus(7));save();close();openComp(c.id)};
A.cma=function(i){var c=getC(i),d=$("mdt").value;if(!c)return;if(!d){toast("Pick a date");return}addMs(c,$("mty").value,d);save();drawComp()};
A.cmt=function(i){var p=pair(i),c=getC(p[0]),m=c&&c.ms.filter(function(x){return x.id==p[1]})[0];if(!m)return;setMs(c,m,!m.done);save();if(dc)drawComp();render()};
A.cmd=function(i){var p=pair(i),c=getC(p[0]);if(!c)return;snap();S.tasks.forEach(function(t){if(t.cid==c.id&&t.mid==p[1])cleanupTaskRefs(t.id)});delMs(c,p[1]);save();drawComp();toast("Milestone removed",1)};
A.cka=function(i,b){var c=getC(i),inp=b.parentNode.querySelector("input"),v=inp.value.trim();if(!c||!v)return;c.chk.push({id:uid(),t:v,done:false});save();drawComp()};
A.ckt=function(i){var p=pair(i),c=getC(p[0]),x=c&&c.chk.filter(function(y){return y.id==p[1]})[0];if(!x)return;x.done=!x.done;save();drawComp()};
A.ckd=function(i){var p=pair(i),c=getC(p[0]);if(!c)return;c.chk=c.chk.filter(function(y){return y.id!=p[1]});save();drawComp()};
A.sbm=function(i){var c=getC(i);if(!c)return;c.subs.push({id:uid(),ver:$("sv1").value.trim()||"v"+(c.subs.length+1),status:$("sv2").value,link:$("sv3").value.trim(),fb:$("sv4").value.trim(),score:$("sv5").value.trim(),at:td()});save();drawComp();toast("Submission logged")};
A.sbd=function(i){var p=pair(i),c=getC(p[0]);if(!c)return;snap();c.subs=c.subs.filter(function(s){return s.id!=p[1]});save();drawComp();toast("Submission removed",1)};
A.cics=function(i){var c=getC(i);if(c)xSheet("Calendar file","Download or copy this text into todo.ics and import it into any calendar app. Each date gets a one-day-before alert.",icsFor([c],[]),"todo-"+c.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".ics")};
A.imp=function(){sheet('<h2>Import link, poster, or file</h2><div class="mu" style="margin-bottom:8px">Paste a link or poster text, or upload a poster image, PDF, or <code>.ics</code> file. I’ll extract the name, link, and dates automatically.</div><div class="fld"><label for="imf">Poster image, PDF, or text file</label><input id="imf" type="file" accept="image/*,.pdf,.txt,.md,.csv,.ics,application/pdf,text/*"></div><div class="fld"><label for="imt">Or paste text / URL</label><textarea id="imt" rows="5" placeholder="e.g. https://codestorm.dev  or  CodeStorm 2026. Registration closes 12 Dec. Submission deadline 20 Dec 2026."></textarea></div><div class="row" style="margin-top:12px"><button type="button" class="btn s" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="impgo">Extract &amp; add</button></div>');setTimeout(function(){if($("imt"))$("imt").focus()},40)};
A.impgo=function(){var fl=$("imf")&&$("imf").files&&$("imf").files[0],v=$("imt").value.trim();if(fl&&window.SKH&&SKH.importFile){SKH.importFile(fl,v);return}if(!v){toast("Paste text, a link, or pick a file first");return}
 var u=(v.match(/https?:\/\/[^\s)]+/)||[""])[0];
 if(u&&window.SKH&&SKH.extractUrl&&!findDates(v).length){
  toast("Reading page…");
  SKH.extractUrl(u).then(function(meta){var r=compFromMeta(meta,u);close();toast(r.found?"Fetched "+r.found+" date"+(r.found==1?"":"s"):"Fetched page. Added placeholder date.");openComp(r.c.id)},function(){var r=importText(v);close();toast(r.found?"Found "+r.found+" date"+(r.found==1?"":"s"):"No dates found. Added a placeholder.");openComp(r.c.id)});
  return;
 }
 var r=importText(v);close();toast(r.found?"Found "+r.found+" date"+(r.found==1?"":"s"):"No dates found. Added a placeholder.");openComp(r.c.id)};
/* notes */
A.nn=function(){sheet('<h2>New note</h2><div class="mu" style="margin-bottom:8px">Start from a template, attach a photo/audio/file, record a voice note, or draw a doodle.</div><div class="n-new-tpl">'+Object.keys(TPL).map(function(k){return '<button class="fl" data-a="ntp" data-i="'+k+'">'+k+'</button>'}).join("")+'</div><div class="lb" style="margin:10px 0 6px">Or start with</div><div class="n-new-grid"><button type="button" class="btn s" data-a="nnewimg">Photo</button><button type="button" class="btn s" data-a="nnewrec">Record</button><button type="button" class="btn s" data-a="nnewaud">Audio</button><button type="button" class="btn s" data-a="nnewdoc">Document</button><button type="button" class="btn s" data-a="nnewdoodle">Doodle</button></div>')};
function mkNote(body,link,asDraft){var n={id:uid(),title:"",body:body||"",upd:Date.now(),pin:false,arch:false,tags:[],link:link||"",linkPrev:null,linkPrevOff:"",atts:[],ver:[]};ensureNoteRich(n);S.notes.push(n);if(asDraft&&isNoteEmpty(n))noteDraftId=n.id;else save();return n}
A.ntp=function(i){var n=mkNote(TPL[i],"",true);close();openNote(n.id)};
A.nnew=function(i){var n=mkNote("",i,true);openNote(n.id)};
A.nopen=function(i){openNote(i)};
A.on=function(i){if(nPressSup){nPressSup=false;return}if(nClrPop){nClrPop="";render();return}openNote(i)};
A.ncopen=function(i){close();openNote(i)};
A.nsec=function(i){var ns=i=="archive"?"archive":"active";if(ns!==nSec)navPush();nSec=ns;nClrPop="";ntag="";render()};
A.ntag=function(i){ntag=ntag==i?"":i;render()};
A.nclose=function(){nMenu="";if(REC)REC.stop();if(window.SKH&&SKH.stopNoteRecord)SKH.stopNoteRecord(true);clearTimeout(tm);clearTimeout(nUndoT);clearTimeout(nLpT);if(cur){readNoteInputs(cur);if(isNoteEmpty(cur)){var id=cur.id,wasDraft=noteDraftId===id;if(wasDraft)noteDraftId="";else snap();S.notes=S.notes.filter(function(n){return n.id!=id});cur=null;if(!wasDraft)save();edClose(render);toast(wasDraft?"Empty note discarded":"Empty note deleted",wasDraft?0:1);return}autoLinkEditorUrls();noteSave()}cur=null;edClose(render)};
A.ndel=function(){if(!cur)return;if(window.SKH&&SKH.stopNoteRecord)SKH.stopNoteRecord(true);clearTimeout(tm);clearTimeout(nUndoT);var id=cur.id,wasDraft=noteDraftId===id;if(wasDraft)noteDraftId="";else snap();S.notes=S.notes.filter(function(n){return n.id!=id});if(!wasDraft)save();cur=null;edClose(render);toast("Note deleted",wasDraft?0:1)};
A.npin=function(){noteSave();cur.pin=!cur.pin;if(cur.pin)cur.arch=false;save();drawNote()};
A.narch=function(){if(!cur)return;noteSave();cur.arch=!cur.arch;if(cur.arch)cur.pin=false;cur.upd=Date.now();var msg=cur.arch?"Note archived":"Note moved back to Notes";save();cur=null;edClose(render);toast(msg)};
A.nshare=function(){if(!cur)return;noteSave();shareNoteObj(cur)};
A.nmenu=function(i){nMenu=(!i||nMenu===i)?"":i;refreshNoteBottomBar()};
A.nlpx=function(i){var n=getN(i);if(!n)return;var u=noteFirstUrl(n);if(!u)return;n.linkPrevOff=u;n.linkPrev=null;n.upd=Date.now();save();if(cur&&cur.id==n.id&&$("n_lp"))$("n_lp").innerHTML="";else render();toast("Link preview removed")};
A.nchkdel=function(i){if(!cur)return;pushNoteUndo(true);cur.chk=(cur.chk||[]).filter(function(c){return c.id!=i});cur.body=plainNoteBody(cur);cur.upd=Date.now();if($("nchk"))$("nchk").innerHTML=noteChkEditorHtml(cur);if($("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(cur);ensureNoteLinkPreview(cur);pushNoteUndo(true);save()};
A.nfmt=function(i){applyNoteFmt(i)};
A.nundo=function(){if(nUndo.length<=1)return;nRedo.push(nUndo.pop());applyNoteSnap(nUndo[nUndo.length-1])};
A.nredo=function(){if(!nRedo.length)return;var s=nRedo.pop();nUndo.push(s);applyNoteSnap(s)};
A.ncpin=function(i){var n=getN(i);if(!n)return;n.pin=!n.pin;if(n.pin)n.arch=false;n.upd=Date.now();nClrPop="";if(sheetOpen())close();save();render();toast(n.pin?"Note pinned":"Note unpinned")};
A.ncarch=function(i){var n=getN(i);if(!n)return;snap();n.arch=!n.arch;if(n.arch)n.pin=false;n.upd=Date.now();nClrPop="";if(sheetOpen())close();save();render();toast(n.arch?"Note archived":"Note unarchived",1)};
A.ncdel=function(i){var n=getN(i);if(!n)return;snap();S.notes=S.notes.filter(function(x){return x.id!=i});nClrPop="";if(sheetOpen())close();save();render();toast("Note deleted",1)};
A.nccol=function(i){nClrPop=(nClrPop===i?"":i);render()};
A.nccset=function(i){var p=pair(i),n=getN(p[0]);if(!n)return;n.color=p[1]||"";n.upd=Date.now();nClrPop="";save();if(sheetOpen())close();render()};
A.ncshare=function(i){var n=getN(i);if(sheetOpen())close();shareNoteObj(n)};
A.ncctog=function(i){nDoneOpen[i]=!nDoneOpen[i];render()};
A.nvctog=function(i){nDoneOpen[i]=(nDoneOpen[i]===false?true:false);if($("nchk")&&cur)$("nchk").innerHTML=noteChkEditorHtml(cur)};
A.nview=function(){nv=0;drawNote()};
A.nclr=function(i){if(!cur)return;noteSave();cur.color=i||"";save();drawNote()};
A.nlv=function(){nviewMode=nviewMode=="list"?"grid":"list";render()};
A.vedit=function(){var v=vaultData();
 sheet('<h2>Submission vault</h2><div class="mu" style="margin-bottom:8px">Save your hackathon &amp; form links once. One tap copies them anywhere in Notes or Dates.</div>'+VAULT_FLDS.map(function(f){return '<div class="fld"><label>'+f[1]+'</label><input id="vlt_'+f[0]+'" value="'+esc(v[f[0]]||"")+'" placeholder="'+esc(f[2])+'"></div>'}).join("")+'<div class="row" style="margin-top:12px"><button type="button" class="btn s f1" data-a="close">Cancel</button><button type="button" class="btn f1" data-a="vsave">Save snippets</button></div>')};
A.vsave=function(){var v=vaultData();snap();VAULT_FLDS.forEach(function(f){var el=$("vlt_"+f[0]);if(el)v[f[0]]=el.value.trim()});vltOpen=true;save();close();render();if(dc)drawComp();toast("Submission vault saved",1)};
A.vcopy=function(i){var f=VAULT_FLDS.filter(function(x){return x[0]==i})[0],v=vaultData()[i]||"";if(!v.trim()){A.vedit();return}copyText(v);toast("Copied "+(f?f[1]:i))};
A.vcopyall=function(){var v=vaultData(),lines=VAULT_FLDS.filter(function(f){return(v[f[0]]||"").trim()}).map(function(f){return f[1]+": "+v[f[0]].trim()});if(!lines.length){A.vedit();return}copyText(lines.join("\n"));toast("Copied all snippets")};
A.vfill=function(i){var v=vaultData()[i]||"",el=$("sv3");if(!el||!v.trim())return;el.value=v;if(el.focus)el.focus();if(el.scrollIntoView)el.scrollIntoView({block:"center"});toast("Filled submission link")};
A.ncchk=function(i){var p=pair(i),n=getN(p[0]);if(!n)return;ensureNoteRich(n);var c=(n.chk||[]).filter(function(x){return x.id==p[1]})[0];if(!c)return;c.done=!c.done;n.body=plainNoteBody(n);n.upd=Date.now();save();render()};
A.ncl=function(){if(!cur)return;ensureNoteRich(cur);pushNoteUndo(true);var id=uid();cur.chk.push({id:id,t:"",done:false});cur.body=plainNoteBody(cur);cur.upd=Date.now();if($("nchk"))$("nchk").innerHTML=noteChkEditorHtml(cur);var inp=document.querySelector('[data-chki="'+id+'"]');if(inp)inp.focus();pushNoteUndo(true);save()};
A.nck=function(i){if(!cur)return;ensureNoteRich(cur);var c=(cur.chk||[]).filter(function(x){return x.id==i})[0];if(!c)return;pushNoteUndo(true);c.done=!c.done;cur.body=plainNoteBody(cur);cur.upd=Date.now();if($("nchk"))$("nchk").innerHTML=noteChkEditorHtml(cur);pushNoteUndo(true);save()};
A.nmic=function(){nmic()};
A.nhist=function(){noteSave();var h=cur.ver.slice().reverse();sheet('<h2>Version history</h2><div class="mu" style="margin-bottom:6px">Snapshots are saved as you write.</div>'+(h.length?h.map(function(v,k){var idx=cur.ver.length-1-k;return '<div class="gn2"><div class="row sp"><div class="f1"><b>'+esc(v.t||"Untitled")+'</b><div class="mu">'+new Date(v.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+' · '+esc((v.b||"").slice(0,50))+'</div></div><button class="chip" data-a="nrest" data-i="'+idx+'">restore</button></div></div>'}).join(""):'<div class="mu">No versions yet.</div>')+'<button class="btn s" data-a="close" style="width:100%;margin-top:12px">Close</button>')};
A.nrest=function(i){var v=cur.ver[+i];if(!v)return;cur.ver.push({at:Date.now(),t:cur.title,b:cur.body,h:cur.html,c:JSON.parse(JSON.stringify(cur.chk||[]))});cur.title=v.t||"";if(typeof v.h=="string"){cur.html=sanitizeNoteHtml(v.h);cur.chk=Array.isArray(v.c)?JSON.parse(JSON.stringify(v.c)):[]}else{var p=legacyBodyToParts(v.b||"");cur.html=p.html;cur.chk=p.chk}cur.body=plainNoteBody(cur);cur.upd=Date.now();var sn=noteSnapOf(cur);nUndo.push(sn);nRedo=[];nUndoLast=sn.k;save();close();drawNote();ensureNoteLinkPreview(cur);toast("Version restored")};
/* assistant */
A.send=function(){var v=$("cq").value.trim();$("cq").value="";sendChat(v)};
A.sg=function(i){sendChat(i)};
/* search, tour, lock, export, settings */
A.srch=function(){sheet('<h2>Search</h2><div class="fld"><input id="sq" placeholder="Search everything" autofocus></div><div id="sr">'+searchHtml("")+'</div>');setTimeout(function(){if($("sq"))$("sq").focus()},40)};
A.sr=function(i){var k=i.slice(0,1),id=i.slice(2);close();if(k=="t")A.te(id);else if(k=="c")openComp(id);else if(k=="g"){tab="goals";gopen[id]=true;render(1)}else if(k=="n")openNote(id)};
A.obn=function(){if(obi<OB.length-1){obi++;fill(obHtml())}else A.obs()};
A.obs=function(){S.set.seen=1;save();close();setTimeout(function(){if(dueG().length||dueM().length)popup()},400)};
A.tour=function(){obi=0;sheet(obHtml())};
A.pinset=function(){sheet('<h2>Set a PIN</h2><div class="fld"><label>4 digits</label><input id="pn1" type="password" inputmode="numeric" maxlength="4"></div><div class="fld"><label>Repeat it</label><input id="pn2" type="password" inputmode="numeric" maxlength="4"></div><div class="row"><button class="btn s" data-a="close">Cancel</button><button class="btn f1" data-a="pinsave">Save PIN</button></div>')};
A.pinsave=function(){var a=$("pn1").value,b=$("pn2").value;if(!/^\d{4}$/.test(a)){toast("Use exactly 4 digits");return}if(a!=b){toast("The PINs don’t match");return}S.set.pin=btoa(a);save();close();toast("PIN lock is on")};
A.pinoff=function(){S.set.pin="";S.set.bio=0;save();render();toast("PIN lock removed")};
A.bioauth=function(){tryBioUnlock()};
A.biotog=function(i,b){S.set.bio=b&&b.checked?1:0;save();toast(S.set.bio?"Biometric unlock enabled":"Biometric unlock disabled")};
A.pk=function(i){if(pk.length>=4)return;pk+=i;$("lk").innerHTML=lockHtml();if(pk.length==4){if(btoa(pk)==S.set.pin){unlockOk()}else{pk="";var f=$("lk").firstChild;if(f)f.classList.add("shk");setTimeout(function(){if(!unl)$("lk").innerHTML=lockHtml()},400);hap([60,40,60])}}};
A.pdel=function(){pk=pk.slice(0,-1);$("lk").innerHTML=lockHtml()};
A.xbk=function(){xSheet("Backup","Download or copy this text and keep it somewhere safe. Use Restore to bring it back.",JSON.stringify(Object.assign({},S,{set:Object.assign({},S.set,{pin:""})})),"todo-backup-"+td()+".json")};
A.xrs=function(){sheet('<h2>Restore backup</h2><div class="mu" style="margin-bottom:8px">Paste a backup you copied earlier. This replaces your current data.</div><textarea id="xi" rows="8" style="font:12px var(--mono)"></textarea><div class="row" style="margin-top:12px"><button class="btn s" data-a="close">Cancel</button><button class="btn f1" data-a="xrest">Restore</button></div>')};
A.xrest=function(){var o;try{o=JSON.parse($("xi").value)}catch(e){toast("That doesn’t look like a backup");return}if(!o||typeof o!=="object"||Array.isArray(o)||(!Array.isArray(o.tasks)&&!Array.isArray(o.comps)&&!Array.isArray(o.goals)&&!Array.isArray(o.notes))){toast("That doesn’t look like a backup");return}snap();var oldComps=S.comps.slice(),keep=S.set.pin;S=o;ens();pruneEmptyNotes();S.set.pin=keep;var newShared={};S.comps.forEach(function(c){if(c.sharedId)newShared[c.sharedId]=1});oldComps.forEach(function(c){if(c.sharedId&&!newShared[c.sharedId]&&window.SKH&&SKH.onCompDelete)SKH.onCompDelete(c)});cur=null;noteDraftId="";dc=null;PLAN=[];if(F.tid&&!getT(F.tid)){F.tid="";if(!F.run)F.topic="";fUpd()}save();applySet();close();render(1);toast("Backup restored",1)};
A.xics=function(){xSheet("Calendar file","Download or copy this text into todo.ics and import it into your calendar app.",icsFor(S.comps,S.goals,S.tasks),"todo.ics")};
A.xcopy=function(){var t=$("xt");copyText(t.value,t)};
A.xdown=function(i){var t=$("xt");if(!t)return;var fn=i||"todo.txt",mime=fn.endsWith(".ics")?"text/calendar;charset=utf-8":"application/json;charset=utf-8";if(window.SKH&&SKH.native&&SKH.shareFile){SKH.shareFile(fn,t.value,mime).then(function(){toast("Choose where to save or share")},function(){toast("Couldn’t export — use Copy")});return}try{var b=new Blob([t.value],{type:mime}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);toast("Downloaded")}catch(e){toast("Couldn’t download here — use Copy")}};
A.wipe=function(){sheet('<h2>Erase everything?</h2><div class="mu" style="margin-bottom:12px">This deletes all tasks, competitions, goals and notes on this device and in your account if you’re signed in. You can undo for a few seconds.</div><div class="row"><button class="btn s f1" data-a="close">Cancel</button><button class="btn f1" data-a="wipeok">Erase</button></div>')};
A.wipeok=function(){snap();var oldComps=S.comps.slice(),set=S.set;S={tasks:[],comps:[],goals:[],notes:[],chat:[],stats:{},focus:{},set:set};ens();oldComps.forEach(function(c){if(c.sharedId&&window.SKH&&SKH.onCompDelete)SKH.onCompDelete(c)});cur=null;noteDraftId="";dc=null;PLAN=[];F.run=false;clearInterval(F.iv);F.tid="";F.topic="";F.left=F.len*60;fUpd();save();close();render(1);toast("Everything erased",1)};
/* custom date & time picker dialog */
var PK=null,pkTouch=null;
function pkLabel(el){var f=el.closest&&el.closest(".fld"),lb=f&&f.querySelector("label");if(lb&&lb.textContent.trim())return lb.textContent.trim();if(el.dataset&&el.dataset.mf)return "Milestone date";return el.type=="time"?"Pick a time":"Pick a date"}
function closePicker(){var d=$("pkd");PK=null;if(!d)return;try{d.returnValue="";if(d.open&&d.close)d.close();else d.removeAttribute("open")}catch(e){d.removeAttribute("open")}}
function commitPicker(val){var el=PK&&PK.el;closePicker();if(!el)return;el.value=val;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
function drawPicker(){var d=$("pkd");if(!d||!PK)return;
 if(PK.kind=="date"){
  var y=PK.y,m=PK.m,tdy=td(),ev={};
  function put(dtS,c){(ev[dtS]=ev[dtS]||[]).push(c)}
  S.comps.forEach(function(c){if(c.status!="Won"&&c.status!="Lost")c.ms.forEach(function(x){if(!x.done)put(x.date,SC[c.status])})});
  S.tasks.forEach(function(t){if(!t.rep&&!t.mid&&!t.done&&t.date)put(t.date,"#4E6B4D")});
  var bodyHtml;
  if(pkMode=="scroll"){
   var sc="";
   for(var off=-3;off<=14;off++){var mx=new Date(y,m+off,1),my=mx.getFullYear(),mm=mx.getMonth(),mt=mx.toLocaleDateString("en-IN",{month:"long",year:"numeric"});
    sc+='<div data-pkmk="'+my+'-'+mm+'"><div class="pk-mh">'+mt+'</div><div class="cgh">'+["M","T","W","T","F","S","S"].map(function(x){return '<span>'+x+'</span>'}).join("")+'</div><div class="cg">'+monthCellsHtml(my,mm,"pk",ev,null,PK.val,tdy)+'</div></div>'}
   bodyHtml='<div class="pk-scrl" id="pk_scrl">'+sc+'</div>';
  }else{
   bodyHtml=calCarouselHtml("pk",y,m,ev,null,PK.val,tdy,"Date picker calendar — swipe sideways or jump by month and year");
  }
  d.innerHTML='<div class="pk-hd"><div><div class="lb">Calendar</div><h2 id="pkdt">'+esc(PK.label)+'</h2></div><button type="button" class="ib" data-pka="close" aria-label="Close">✕</button></div>'+
   '<div class="row sp" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><div class="chips" style="padding:0;flex:1;min-width:0">'+[[tdy,"Today"],[plus(1),"Tomorrow"],[plus(3),"+3d"],[plus(7),"+1w"],[plus(30),"+1m"]].map(function(q){return '<button type="button" class="fl'+(PK.val==q[0]?" on":"")+'" data-pka="dapply" data-v="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div><div class="seg" style="margin:0;flex:none"><button type="button" class="'+(pkMode=="swipe"?"on":"")+'" data-pka="mode" data-v="swipe" style="padding:4px 9px;font-size:10.5px">Swipe</button><button type="button" class="'+(pkMode=="scroll"?"on":"")+'" data-pka="mode" data-v="scroll" style="padding:4px 9px;font-size:10.5px">Scroll</button></div></div>'+
   '<div class="pk-nav"><button type="button" class="ib" data-pka="mprev" aria-label="Previous month">‹</button>'+monthYearSelectsHtml(y,m,"pkm","pky")+'<button type="button" class="ib" data-pka="mnext" aria-label="Next month">›</button></div>'+
   bodyHtml+
   '<div class="row" style="margin-top:12px"><button type="button" class="btn s" data-pka="dapply" data-v="'+tdy+'">Today</button><button type="button" class="btn f1" data-pka="close">Cancel</button></div>';
  if(pkMode=="scroll"){var scEl=$("pk_scrl"),tgt=scEl&&scEl.querySelector('[data-pkmk="'+y+'-'+m+'"]');if(scEl&&tgt)scEl.scrollTop=Math.max(0,tgt.offsetTop-4)}
  else initCalCarousels(d);
 }else{
  var h12=(PK.h24%12)||12,ap=PK.h24>=12?"PM":"AM",mm=("0"+PK.min).slice(-2),h24s=("0"+PK.h24).slice(-2),hrs=[12,1,2,3,4,5,6,7,8,9,10,11],m5=[],k;
  for(k=0;k<60;k+=5)m5.push(k);
  d.innerHTML='<div class="pk-hd"><div><div class="lb">Clock</div><h2 id="pkdt">'+esc(PK.label)+'</h2></div><button type="button" class="ib" data-pka="close" aria-label="Close">✕</button></div>'+
   '<div class="pk-tmr"><div><div class="lb">'+h24s+':'+mm+' · 24h</div><b>'+("0"+h12).slice(-2)+':'+mm+' '+ap+'</b></div><div class="seg" style="margin:0"><button type="button" class="'+(ap=="AM"?"on":"")+'" data-pka="ampm" data-v="AM">AM</button><button type="button" class="'+(ap=="PM"?"on":"")+'" data-pka="ampm" data-v="PM">PM</button></div></div>'+
   '<div class="chips" style="padding-bottom:6px"><button type="button" class="fl" data-pka="tpre" data-v="now">Now</button>'+[["09:00","9 AM"],["12:00","12 PM"],["14:00","2 PM"],["18:00","6 PM"],["21:00","9 PM"]].map(function(q){return '<button type="button" class="fl'+(h24s+":"+mm==q[0]?" on":"")+'" data-pka="tpre" data-v="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div>'+
   '<div class="lb">Hour</div><div class="pk-grid">'+hrs.map(function(h){return '<button type="button" class="pk-b'+(h12==h?" on":"")+'" data-pka="hr" data-v="'+h+'">'+h+'</button>'}).join("")+'</div>'+
   '<div class="pk-minrow"><span class="lb">Minutes</span><div class="pk-adj"><button type="button" data-pka="mstep" data-v="-1" aria-label="Minus 1 minute">−</button><span>:'+mm+'</span><button type="button" data-pka="mstep" data-v="1" aria-label="Plus 1 minute">+</button></div></div>'+
   '<div class="pk-grid">'+m5.map(function(m2){var s2=("0"+m2).slice(-2);return '<button type="button" class="pk-b'+(PK.min==m2?" on":"")+'" data-pka="min" data-v="'+m2+'">'+s2+'</button>'}).join("")+'</div>'+
   '<div class="row" style="margin-top:10px;flex-wrap:wrap"><button type="button" class="btn s" data-pka="clear">Clear</button><button type="button" class="btn s" data-pka="close">Cancel</button><button type="button" class="btn f1" data-pka="tapply">Set time</button></div>';
 }}
function openPicker(el){var d=$("pkd");if(!d||!el)return;
 if(el.type=="date"){var v=el.value||td(),x=dt(v);if(isNaN(x.getTime()))x=new Date();PK={el:el,kind:"date",label:pkLabel(el),val:el.value||"",y:x.getFullYear(),m:x.getMonth()}}
 else{var tv=el.value||"09:00",pt=tv.split(":");PK={el:el,kind:"time",label:pkLabel(el),h24:Math.max(0,Math.min(23,parseInt(pt[0])||0)),min:Math.max(0,Math.min(59,parseInt(pt[1])||0))}}
 drawPicker();try{if(!d.open)navPushWeb();if(d.showModal&&!d.open)d.showModal();else d.setAttribute("open","")}catch(e){d.setAttribute("open","")}}
/* listeners */
function handleBack(){if(window.SKH&&SKH.closeNoteOverlays&&SKH.closeNoteOverlays())return true;var pkdEl=$("pkd");if(pkdEl&&(pkdEl.open||pkdEl.hasAttribute("open"))){closePicker();return true}if(cur&&nMenu){nMenu="";refreshNoteBottomBar();return true}if(nClrPop){nClrPop="";render();return true}if(sheetOpen()){close();return true}if(cur){A.nclose();return true}if(dc){cdClose();return true}while(navStack.length){var pv=navStack.pop();if(pv.tab!==tab||pv.cv!==cv||pv.nSec!==nSec){tab=pv.tab;cv=pv.cv;nSec=pv.nSec;if(tab=="notes"&&pruneEmptyNotes(noteDraftId))save();render(1);window.scrollTo(0,0);return true}}if(tab=="notes"&&nSec=="archive"){nSec="active";render(1);window.scrollTo(0,0);return true}if(tab=="comps"&&cv!="tickets"){cv="tickets";render(1);window.scrollTo(0,0);return true}if(tab!="today"){tab="today";render(1);window.scrollTo(0,0);return true}return false}
window.addEventListener("popstate",function(){handleBack(true)});
if(window.visualViewport){window.visualViewport.addEventListener("resize",syncEdViewport);window.visualViewport.addEventListener("scroll",syncEdViewport)}
document.addEventListener("selectionchange",function(){if(cur&&nMenu=="fmt")updateFmtState()});
document.addEventListener("pointerdown",function(e){if(e.pointerType=="touch"&&e.target&&e.target.matches&&e.target.matches('input[type="date"],input[type="time"]'))pkTouch=e.target;else pkTouch=null;
 var nc=e.target.closest&&e.target.closest(".nc[data-nid]");
 if(nc&&!e.target.closest(".nc-acts,.nc-sw,.nc-ck,.nc-lp-x,[data-nlink]")&&e.pointerType!=="mouse"){nPressId=nc.dataset.nid;nPressMoved=false;nPressStart=[e.clientX||0,e.clientY||0];clearTimeout(nPressT);nPressT=setTimeout(function(){if(!nPressMoved&&nPressId){nPressSup=true;hap(18);noteActionsSheet(nPressId)}},460)}});
document.addEventListener("pointermove",function(e){if(!nPressT)return;var dx=(e.clientX||0)-nPressStart[0],dy=(e.clientY||0)-nPressStart[1];if(dx*dx+dy*dy>100){nPressMoved=true;clearTimeout(nPressT);nPressT=null}});
document.addEventListener("pointerup",function(){if(nPressT){clearTimeout(nPressT);nPressT=null}});
document.addEventListener("pointercancel",function(){if(nPressT){clearTimeout(nPressT);nPressT=null}});
document.addEventListener("contextmenu",function(e){var nc=e.target.closest&&e.target.closest(".nc[data-nid]");if(nc&&!e.target.closest("[data-nlink]")){e.preventDefault();noteActionsSheet(nc.dataset.nid)}});
document.addEventListener("keydown",function(e){if(!cur)return;var mod=e.ctrlKey||e.metaKey;
 if(mod&&e.key.toLowerCase()=="z"&&!e.shiftKey){if(nUndo.length>1){e.preventDefault();A.nundo()}}
 else if(mod&&(e.key.toLowerCase()=="y"||(e.key.toLowerCase()=="z"&&e.shiftKey))){if(nRedo.length){e.preventDefault();A.nredo()}}
 else if(e.key=="Tab"&&e.target&&e.target.id=="nbd"){e.preventDefault();applyNoteFmt(e.shiftKey?"out":"ind")}});
document.addEventListener("focusin",function(e){var el=e.target.closest&&e.target.closest("[data-hd]");if(el&&$("wkpvt"))$("wkpvt").textContent=dayHoverSummary(el.dataset.hd);if(pkTouch&&e.target===pkTouch){pkTouch=null;try{e.target.blur()}catch(x){}}});
document.addEventListener("click",function(e){if(e.target.id=="sh")return close();var nl=e.target.closest&&e.target.closest("a[data-nlink]");if(nl&&nl.href){e.stopPropagation();if(/^https?:/i.test(nl.href)){if(window.SKH&&SKH.native&&SKH.openExternal){e.preventDefault();SKH.openExternal(nl.href)}else if(nl.closest&&nl.closest("#nbd")){e.preventDefault();try{window.open(nl.href,"_blank","noopener,noreferrer")}catch(x){}}}return}var ext=e.target.closest&&e.target.closest('a[target="_blank"]');if(ext&&ext.href&&/^https?:/i.test(ext.href)&&window.SKH&&SKH.native&&SKH.openExternal){e.preventDefault();SKH.openExternal(ext.href);return}if(e.target.matches&&e.target.matches('input[type="date"],input[type="time"]')){e.preventDefault();openPicker(e.target);return}var pb=e.target.closest&&e.target.closest("[data-pka]");if(pb&&PK){var a=pb.dataset.pka,v=pb.dataset.v;if(a=="close")closePicker();else if(a=="clear")commitPicker("");else if(a=="dapply")commitPicker(v);else if(a=="mode"){pkMode=v=="scroll"?"scroll":"swipe";try{localStorage.setItem("sk_pk_mode",pkMode)}catch(x){}drawPicker()}else if(a=="mprev"){if(pkMode=="scroll")stepCalKind("pk",-1);else scrollCalBy("pk",-1)}else if(a=="mnext"){if(pkMode=="scroll")stepCalKind("pk",1);else scrollCalBy("pk",1)}else if(a=="ampm"){var isP=PK.h24>=12;if(v=="PM"&&!isP)PK.h24+=12;if(v=="AM"&&isP)PK.h24-=12;drawPicker()}else if(a=="hr"){var h=+v%12;PK.h24=(PK.h24>=12?12:0)+h;drawPicker()}else if(a=="min"){PK.min=+v;drawPicker()}else if(a=="mstep"){PK.min=(PK.min+ +v+60)%60;drawPicker()}else if(a=="tpre"){var s=v=="now"?nowHM():v,p=s.split(":");PK.h24=+p[0];PK.min=+p[1];drawPicker()}else if(a=="tapply")commitPicker(hm(PK.h24*60+PK.min));return}var b=e.target.closest("[data-a]");if(!b)return;var inPop=!!(b.closest&&b.closest(".n-pop-add"));var f=A[b.dataset.a];if(f)f(b.dataset.i,b,e);if(inPop&&cur&&nMenu=="add"){nMenu="";refreshNoteBottomBar()}});
document.addEventListener("toggle",function(e){var d=e.target;if(d.id=="tcal"){tcalOpen=d.open;if(d.open)initCalCarousels(d)}else if(d.id=="vlt")vltOpen=d.open;else if(d.tagName=="DETAILS"&&d.dataset.gid)gopen[d.dataset.gid]=d.open},true);
document.addEventListener("mouseover",function(e){var el=e.target.closest&&e.target.closest("[data-hd]");if(el&&$("wkpvt"))$("wkpvt").textContent=dayHoverSummary(el.dataset.hd)});
document.addEventListener("mouseleave",function(e){var el=e.target.closest&&e.target.closest(".wk,.tcal");if(el&&$("wkpvt"))$("wkpvt").textContent=dayHoverSummary(selDay())},true);
document.addEventListener("input",function(e){var t=e.target,id=t.id,x=t.dataset;
 if(id=="tq"){var p=nlParse(t.value),hasD=/\b(today|tonight|tomorrow|tmrw|tmr|in\s+\d+\s+days?|next\s+week|sun|mon|tue|wed|thu|fri|sat)/i.test(t.value)||findDates(t.value).length>0;if(hasD&&$("tdt")&&$("tdt").dataset.manual!="1")$("tdt").value=p.date;if(p.time&&$("ttm")&&$("ttm").dataset.manual!="1")$("ttm").value=p.time;if(p.dur&&$("tdur")&&$("tdur").dataset.manual!="1")$("tdur").value=p.dur;if(p.rep&&$("trep")&&$("trep").dataset.manual!="1")$("trep").value=p.rep;if(p.prio&&$("tpri")&&$("tpri").dataset.manual!="1")$("tpri").value=String(p.prio);if(p.link&&$("tlk")&&$("tlk").dataset.manual!="1")$("tlk").value=p.link;ntPrev()}
 else if(id=="tdt"||id=="ttm"||id=="tdur"||id=="trep"||id=="tpri"||id=="tlk"){t.dataset.manual="1";ntPrev()}
 else if(id=="gd"||id=="gt2"||id=="gt3")gprev();
 else if(x.tf&&tcur){var tk=getT(tcur),f=x.tf,v=t.type=="checkbox"?(t.checked?1:0):t.value;if(!tk)return;if(f=="dur")tk.dur=Math.max(0,parseInt(v)||0);else if(f=="alarm"){tk.alarm=v?1:0;addTaskLog(tk,"prio",v?"Alarm ON":"Silent mode")}else if(f=="prio"){var np=Math.max(0,Math.min(2,parseInt(v)||0));if(np!==tk.prio){tk.prio=np;addTaskLog(tk,"prio","→ "+prioLabel(np))}}else if(f=="date"){if(v)moveTaskDate(tk,v)}else if(f=="time"){tk.time=v;if(tk.rem&&tk.date&&v){tk.remAt=remMsFor({date:tk.date,time:v});tk.nf=0}}else tk[f]=v;tk.updatedAt=Date.now();save()}
 else if(x.cf&&dc){var c=getC(dc);if(!c)return;var cf=x.cf,val=t.value;if(cf=="team")c.team=val.split(",").map(function(s){return s.trim()}).filter(Boolean);else if(cf=="eff")c.eff=parseFloat(val)||0;else c[cf]=val;if(cf=="name")renameTasks(c);if(cf=="link"){c.link=val.trim();S.tasks.forEach(function(tk){if(tk.cid===c.id&&tk.mid)tk.link=c.link})}save();if(cf=="status"||cf=="kind")drawComp()}
 else if(x.gp){var g=getG(x.gp),cd2=t.closest(".gc");if(!g)return;g.prog=+t.value;cd2.querySelector(".gv").textContent=g.prog+"%";cd2.querySelector(".pr i").style.width=g.prog+"%"}
 else if(x.gfld){var g2=getG(x.gid);if(!g2)return;if(x.gfld=="t"){var nv2=t.value.trim(),cd3=t.closest&&t.closest(".gc");if(cd3&&cd3.querySelector("h3"))cd3.querySelector("h3").textContent=nv2||g2.t;if(nv2)g2.t=nv2}else if(x.gfld=="due"&&t.value)g2.due=t.value;else if(x.gfld=="eff")g2.eff=parseFloat(t.value)||0;else if(x.gfld=="time")g2.time=t.value;save()}
 else if(x.chki&&cur){ensureNoteRich(cur);var ci=(cur.chk||[]).filter(function(z){return z.id==x.chki})[0];if(ci){ci.t=t.value;cur.body=plainNoteBody(cur);if(!noteFirstUrl(cur)){cur.linkPrev=null;cur.linkPrevOff="";if($("n_lp"))$("n_lp").innerHTML=""}else if($("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(cur);clearTimeout(nUndoT);nUndoT=setTimeout(function(){pushNoteUndo(false)},380);clearTimeout(nLpT);nLpT=setTimeout(function(){if(cur)ensureNoteLinkPreview(cur)},650);noteSched()}}
 else if(id=="nti"||id=="nbd"||id=="ntg"||id=="nlk"||id=="nrd"||id=="nrt"||id=="nral"){if(id=="nti"||id=="nbd"){clearTimeout(nUndoT);nUndoT=setTimeout(function(){pushNoteUndo(false)},380);if(id=="nbd"&&cur){cur.html=sanitizeNoteHtml(t.innerHTML);cur.body=plainNoteBody(cur);var fu=noteFirstUrl(cur);if(!fu){cur.linkPrev=null;cur.linkPrevOff="";if($("n_lp"))$("n_lp").innerHTML=""}else{if(cur.linkPrev&&cur.linkPrev.url!==fu)cur.linkPrev=null;if(cur.linkPrevOff&&cur.linkPrevOff!==fu)cur.linkPrevOff="";if($("n_lp"))$("n_lp").innerHTML=linkPrevCardHtml(cur)}clearTimeout(nLpT);nLpT=setTimeout(function(){if(cur){if(autoLinkEditorUrls()){cur.html=sanitizeNoteHtml($("nbd").innerHTML);cur.body=plainNoteBody(cur)}ensureNoteLinkPreview(cur)}},650);if(nMenu=="fmt")updateFmtState()}}noteSched()}
 else if(id=="rmd"||id=="rmt"){t.dataset.manual="1";rmIn=0;[].forEach.call(document.querySelectorAll('#sh [data-a="rmp"]'),function(b){b.classList.remove("on")});rmUpd()}
 else if(id=="rmq"){var pr=nlParse(t.value);if(pr.inMin||pr.time){rmIn=pr.inMin||0;if($("rmt")){$("rmt").value=pr.time;delete $("rmt").dataset.manual}if($("rmd")){$("rmd").value=pr.date;delete $("rmd").dataset.manual}[].forEach.call(document.querySelectorAll('#sh [data-a="rmp"]'),function(b){b.classList.toggle("on",+b.dataset.i==rmIn)})}rmUpd()}
 else if(id=="ftp"){F.topic=t.value;F.tid="";if($("ftk"))$("ftk").value="";fUpd()}
 else if(id=="nq"){nf=t.value;$("nl").innerHTML=noteList();if(window.SKH&&SKH.hydrateAtts)SKH.hydrateAtts($("nl"))}
 else if(id=="thq"){thQ=t.value;if($("thlist"))$("thlist").innerHTML=taskHistoryListHtml()}
 else if(id=="sq")$("sr").innerHTML=searchHtml(t.value)});
document.addEventListener("change",function(e){var t=e.target,x=t.dataset,id=t.id;
 if(id=="pkm"&&PK){PK.m=+t.value;drawPicker();return}
 else if(id=="pky"&&PK){PK.y=+t.value;drawPicker();return}
 else if(id=="tcm"){tcalM=offFromYM(monthOff(tcalM).y,+t.value);tcalOpen=true;render();return}
 else if(id=="tcy"){tcalM=offFromYM(+t.value,monthOff(tcalM).m);tcalOpen=true;render();return}
 else if(id=="cm"){cal.m=offFromYM(monthOff(cal.m).y,+t.value);cal.sel="";render();return}
 else if(id=="cy"){cal.m=offFromYM(+t.value,monthOff(cal.m).m);cal.sel="";render();return}
 if(x.st){var c=getC(x.st);if(c){c.status=t.value;save();render()}}
 else if(x.mf&&dc){var c2=getC(dc),m=c2&&c2.ms.filter(function(q){return q.id==x.mf})[0];if(m&&t.value){moveMs(c2,m,t.value);save();drawComp()}}
 else if(x.gp){var g=getG(x.gp);if(!g)return;var r=t.getBoundingClientRect();if(g.prog>=100){g.last=td();burst(r.left+r.width/2,r.top)}save();render()}
 else if(x.gfld){var g2=getG(x.gid);if(!g2)return;gopen[g2.id]=true;if(x.gfld=="t"){var nv3=t.value.trim();if(!nv3){t.value=g2.t;return}g2.t=nv3}if(x.gfld=="sch")applySched(g2,t.value);if(x.gfld=="cad"){g2.cad=parseInt(t.value)||0;g2.next=nextDate(g2)}if(x.gfld=="due"){if(!t.value){render();return}g2.next=nextDate(g2)}save();render()}
 else if(x.sf){var k=x.sf,v=t.type=="checkbox"?(t.checked?1:0):t.value;if(k=="fs")v=parseFloat(v);S.set[k]=v;save();if(k=="theme"||k=="fs")applySet()}
 else if(id=="gk"){var dd=t.value=="daily";$("gdl").style.display=dd?"none":"";$("ghb").style.display=dd?"":"none";gprev()}
 else if(id=="gcad")gprev();
 else if(id=="ftk"){F.tid=t.value;var ftk=getT(t.value);F.topic=ftk?ftk.t:"";if($("ftp"))$("ftp").value=F.topic;fUpd()}
 else if(id=="trep"||id=="tdt"||id=="ttm"||id=="tdur"||id=="tpri"||id=="tlk"){t.dataset.manual="1";ntPrev()}
 else if(id=="nlk"||id=="nrd"||id=="nrt"||id=="nral")noteSched();
 else if(id=="rmal")rmUpd()});
document.addEventListener("keydown",function(e){var t=e.target;if(t&&t.matches&&t.matches('input[type="date"],input[type="time"]')&&(e.key=="Enter"||e.key==" "||e.key=="ArrowDown")){e.preventDefault();openPicker(t);return}if(e.key=="Escape"){var pkdEl=$("pkd");if(pkdEl&&(pkdEl.open||pkdEl.hasAttribute("open"))){if(!pkdEl.open)closePicker();return}if(cur&&nMenu){nMenu="";refreshNoteBottomBar();return}if(sheetOpen()){close();return}if(cur){A.nclose();return}if(dc){cdClose();return}}if(e.key!="Enter")return;
 if(t.dataset&&t.dataset.ent!==undefined){e.preventDefault();var b=t.parentNode.querySelector("[data-a]");if(b)b.click();return}
 if(t.dataset&&t.dataset.chki&&cur){e.preventDefault();A.ncl()}});
var DR=null;
document.addEventListener("pointerdown",function(e){var h=e.target.closest&&e.target.closest(".dg");if(!h)return;var row=h.closest(".t");DR={id:row.dataset.tid,row:row,y:e.clientY};row.classList.add("drag");try{h.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
document.addEventListener("pointermove",function(e){if(DR)DR.row.style.transform="translateY("+(e.clientY-DR.y)+"px)"});
function dragEnd(e,cancel){if(!DR)return;var rows=[].slice.call(document.querySelectorAll(".pg>.t[data-un]")).filter(function(r){return r!==DR.row}),idx=0,ids;if(!cancel){rows.forEach(function(r){var b=r.getBoundingClientRect();if(e.clientY>b.top+b.height/2)idx++});ids=rows.map(function(r){return r.dataset.tid});ids.splice(idx,0,DR.id);ids.forEach(function(id,i){var t=getT(id);if(t)t.ord=i});save()}DR=null;render()}
document.addEventListener("pointerup",function(e){dragEnd(e,false)});document.addEventListener("pointercancel",function(e){dragEnd(e,true)});
window.addEventListener("orientationchange",function(){window.scrollTo(0,window.scrollY);if(tab=="ai")setTimeout(function(){window.scrollTo(0,document.body.scrollHeight)},120)});
/* dialog light-dismiss fallback & state reset */
(function(){var d=$("pkd");if(!d)return;d.addEventListener("close",function(){d.returnValue="";PK=null});if(!("closedBy" in (window.HTMLDialogElement?HTMLDialogElement.prototype:{}))){var out=false,outside=function(e){var r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};d.addEventListener("pointerdown",function(e){out=d.open&&outside(e)});d.addEventListener("pointerup",function(e){if(out&&d.open&&outside(e))closePicker();out=false})}})();
/* start */
try{if("serviceWorker" in navigator&&navigator.serviceWorker.addEventListener){navigator.serviceWorker.addEventListener("message",function(ev){var m=ev&&ev.data;if(!m||m.type!="sk-notif-action"||!m.taskId)return;if(m.action=="done"&&A.rmdone)A.rmdone(m.taskId);else if(m.action=="snooze"&&A.rmsnz)A.rmsnz(m.taskId)})}}catch(e){}
try{var sp=new URLSearchParams(location.search),qt=sp.get("tab"),qnid=sp.get("nid"),na=sp.get("notifAction"),ntid=sp.get("tid");if(qt&&TABS.some(function(x){return x[0]==qt}))tab=qt;load();applySet();if(na&&ntid){if(na=="done"&&A.rmdone)A.rmdone(ntid);else if(na=="snooze"&&A.rmsnz)A.rmsnz(ntid);try{sp.delete("notifAction");sp.delete("tid");var q=sp.toString();history.replaceState(null,"",location.pathname+(q?"?"+q:"")+location.hash)}catch(x){}}render(1);if(qnid&&getN(qnid)){tab="notes";render(1);openNote(qnid);try{sp.delete("nid");var q2=sp.toString();history.replaceState(null,"",location.pathname+(q2?"?"+q2:"")+location.hash)}catch(x){}}setInterval(notify,10000);if(S.set.pin)lock();else afterOpen()}catch(e){load();applySet();render(1);setInterval(notify,10000);if(S.set.pin)lock();else afterOpen()}
try{if(window.matchMedia)window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){if(S&&S.set&&S.set.theme=="auto"&&window.SKH&&SKH.syncTheme)SKH.syncTheme("auto")})}catch(e){}
