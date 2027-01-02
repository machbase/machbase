// All diagrams use local examples. The browser never connects to a database.
(() => {
  'use strict';
  const L = labStrings;
  const say = (key,...args) => L[key].replace(/\{([0-9]+)\}/g,(_,n)=>String(args[n]));
  const locale = document.documentElement.lang;
  const series = JSON.parse(document.getElementById('lab-series')?.textContent || 'null');
  const svgNS = 'http://www.w3.org/2000/svg';
  function node(type, text, attrs = {}, svg = false) {
    const e = svg ? document.createElementNS(svgNS, type) : document.createElement(type);
    if (text != null) e.textContent = text;
    for (const [name,v] of Object.entries(attrs)) e.setAttribute(name,v);
    return e;
  }
  const f = n => n == null ? 'NULL' : Number(n).toLocaleString(locale, {maximumFractionDigits: 3});
  function plot(root, height, desc) {
    const width = Math.max(235, Math.floor(root.clientWidth));
    const svg = node('svg', null, {width, height, viewBox:'0 0 '+width+' '+height,role:'img','aria-label':desc}, true);
    const draw = (kind, attrs, text) => {
      const e = node(kind, text, attrs, true);
      svg.append(e); return e;
    };
    const label = (x,y,s,color='var(--dim)',anchor='middle') =>
      draw('text',{x,y,fill:color,'text-anchor':anchor,'font-size':12},s);
    const line = (x1,y1,x2,y2,stroke='var(--line)',weight=1,dash='') =>
      draw('line',{x1,y1,x2,y2,stroke,'stroke-width':weight,'stroke-dasharray':dash||'none'});
    const dot = (cx,cy,r,fill,stroke='none') => draw('circle',{cx,cy,r,fill,stroke,'stroke-width':2});
    const rect = (x,y,w,h,fill) => draw('rect',{x,y,width:w,height:h,fill,rx:3});
    root.append(svg);
    return {width,label,line,dot,rect,draw};
  }
  function grid(root,cols,rows,marked=[]) {
    const wrap=node('div',null,{class:'table-wrap'}), table=node('table');
    const head=table.createTHead().insertRow(), body=table.createTBody();
    for (const v of cols) head.append(node('th',v,{scope:'col'}));
    for (const [i,row] of rows.entries()) {
      const tr=body.insertRow();
      if(marked.includes(i)) tr.className='marked';
      for (const v of row) tr.insertCell().textContent = v ?? 'NULL';
    }
    wrap.append(table);root.append(wrap);
  }
  function source(root,statement) {
    const details=node('details'), pre=node('pre');
    const block=node('div',null,{class:'hextra-code-block'});
    pre.append(node('code',statement,{'data-lang':'sql'}));
    block.append(pre);
    details.append(node('summary',L.sql),block);
    root.append(details);
  }
  const A='var(--a)', B='var(--b)', C='var(--c)', D='var(--d)', FG='var(--ink)';
  function join({root,add,preset}) {
    const modes=['ASOF','LT','NEAREST','INTERPOLATE','WINDOW','HORIZON','SPLICE'];
    const sel=add(L.joinMode,modes,modes.includes(preset.toUpperCase())?preset.toUpperCase():'ASOF');
    const time=add(L.eventTime,series.events,21,L.sec);
    const gap=add('MAX GAP',[1,2,3,4,5,10,120],4,L.sec);
    return () => {
      const kind=sel.value.toLowerCase(), t=+time.value, i=series.events.indexOf(t);
      const info=series.joins[kind], row=info.rows[i], m=series.motors, vs=series.motorValues;
      gap.parentElement.hidden=kind!=='interpolate';
      let detail, selected=[], sql=info.sql, extra, line2='';
      if (kind==='interpolate') {
        sql=sql.replace('MAX GAP 120s','MAX GAP '+gap.value+'s');
        const l=m.filter(v=>v<=t).at(-1), r=m.find(v=>v>=t), value=series.gaps[gap.value][i];
        selected=[...new Set([l,r].filter(v=>v!=null))];
        if(l===r) detail=say('exact',t,f(value));
        else if(r==null||l==null) detail=L.outside;
        else {
          const p=vs[m.indexOf(l)],q=vs[m.indexOf(r)];
          line2=say('gap',r-l);
          detail=value==null?say('gapExceeded',r-l,gap.value):
            p+' + ('+q+' − '+p+') × ('+t+' − '+l+') ÷ ('+r+' − '+l+') = '+f(value)+'. '+L.linear;
        }
      } else if(kind==='window') {
        selected=m.filter(v=>v>=t-60&&v<=t);
        detail=say('windowMean',row[1],f(row[2]));
        line2=L.windowSize;
      } else if(kind==='horizon') {
        const rr=info.rows.filter(r=>r[0]===i+1);
        selected=[...new Set(rr.map(a=>a[4]).filter(x=>x!=null))];
        extra=()=>grid(root,[L.relative,L.queryTime,L.chosen,L.value],rr.map(r=>[r[2]/1e9+L.sec,r[3]+L.sec,r[4]===null?'NULL':r[4]+L.sec,f(r[5])]));
        detail=say('atOffsets',t);
      } else if(kind==='splice') {
        const rr=info.rows.filter(r=>r[0]===i+1);
        selected=rr.map(r=>m[r[1]-101]);
        extra=()=>grid(root,[L.eventId,L.motorId,L.readingTime,L.value],rr.map(r=>[r[0],r[1],m[r[1]-101]+L.sec,r[2]]));
        detail=say('splice',i+1,rr.length);
      } else {
        const rule={asof:L.asof,lt:L.lt,nearest:L.nearest}[kind];
        selected=row[3]===null?[]:[row[3]];
        detail=say('tolerance',rule)+' '+(selected.length?say('atTime',row[3],f(row[4])):L.noValue);
        line2='TOLERANCE 5s';
      }
      const {width:w,label,line,dot,rect}=plot(root,172,say('timeSelection',t,selected.join(', ')||L.none)+' '+detail);
      const x=v=>18+(w-39)*v/60, event=x(t), end=w-21;
      if (kind==='window') rect(x(Math.max(t-60,0)),67,event-x(Math.max(t-60,0)),45,'var(--tint)');
      if (line2) label(14,16,line2,FG,'start');
      for(let n=0;n<=60;n+=10){
        line(x(n),61,x(n),134,'var(--chart)',1,'3 4');
        label(x(n),149,n+L.sec);
      }
      line(18,95,end,95,'var(--chart)',2);
      for (const mt of m) {
        const active=selected.includes(mt);
        dot(x(mt),95,active?5:3.4,active?A:'var(--dim)');
        if(active && selected.length<=3) label(x(mt),120,mt+'s',A);
      }
      line(event,54,event,105,C,2,'4 3');
      label(Math.max(47,Math.min(w-47,event)),43,say('eventAt',t),C);
      for(const mt of selected) if(selected.length<=3) line(x(mt),87,event,55,A,2);
      if(kind==='interpolate' && selected.length===2 && series.gaps[gap.value][i]!=null)dot(event,55,5,'var(--paper)',C);
      if(extra)extra();
      else if(selected.length)grid(root,[L.readingSeconds,L.readings],[[selected.join(' · '),selected.map(v=>f(vs[m.indexOf(v)])).join(' · ')]]);
      source(root,sql);
      return detail;
    };
  }
  function sampled({root,add,preset}) {
    const m=add(L.selection,Object.keys(series.selected).map(k=>k.toUpperCase()),(preset||'lttb').toUpperCase());
    const n=add(L.target,[3,4,5,6,7,8],4);
    let old='';
    return () => {
      const method=m.value.toLowerCase(), opt=series.selected[method];
      if(method!==old) {
        const v=old && !['cadence','sdt'].includes(old)?+n.value:4;
        const name=method==='sdt'?L.deviation:method==='cadence'?L.stride:L.target;
        n.parentElement.firstChild.textContent=name;
        n.replaceChildren(...opt.map(o=>node('option',o.n,{value:o.n})));
        n.value=method==='sdt'?1:method==='cadence'?3:Math.max(opt[0].n,v); old=method;
      }
      const ids=opt.find(v=>v.n===+n.value).ids;
      const sig=series.signal;
      const {width:w,label,line,dot}=plot(root,228,say('ids',ids.join(', ')));
      const x=i=>24+i*(w-48)/(sig.length-1),y=v=>181-(v+1)*16;
      for(let i=0;i<sig.length;i++){
        if(i)line(x(i-1),y(sig[i-1]),x(i),y(sig[i]),'var(--dim)',1.4,'4 3');
        label(x(i),213,''+i);
      }
      ids.slice(1).forEach((id,k)=>line(x(ids[k]),y(sig[ids[k]]),x(id),y(sig[id]),A,2.5));
      sig.forEach((v,i)=>{
        const active=ids.includes(i);
        dot(x(i),y(v),active?5:4,active?A:'var(--paper)',active?A:'var(--dim)');
        label(x(i),y(v)-14,v,active?A:'var(--dim)');
      });
      label(w/2,15,L.chartKey,FG);
      const clause=method+'('+(['uniform','cadence'].includes(method)?'':'V,')+n.value+')';
      source(root,'SELECT ID, V, TIME FROM TS13_SUB TIMESTAMP(TIME)\nSUBSAMPLE '+clause+' ORDER BY TIME;');
      const rule={m4:L.m4,
        minmax:L.minmax,lttb:L.lttb,
        uniform:L.uniform,cadence:L.cadence,
        sdt:L.sdt}[method];
      return rule+' '+say('selected',ids.length,ids.join(', '));
    };
  }
  function frame({root,add}) {
    const id=add(L.currentId,[0,1,2,3,4,5,6,7],3);
    const prev=add(L.preceding,[1,2,3,4,7],2);
    return ()=>{
      const index=+id.value, start=Math.max(0,index-prev.value),v=series.signal;
      const {width:w,label,rect}=plot(root,140,say('sum',start,index));
      const width=(w-8)/8;
      v.forEach((value,i)=>{
        const x=4+width*i, chosen=i>=start&&i<=index;
        rect(x+1,42,width-2,42,i===index?A:chosen?'var(--tint)':'var(--wash)');
        label(x+width/2,25,'#'+i);
        label(x+width/2,68,value,i===index?'white':FG);
        if(i===index)label(Math.min(w-22,x+width/2),110,L.current,A);
      });
      source(root,'SELECT ID, SUM(V) OVER (ORDER BY TIME, ID\n  ROWS BETWEEN '+prev.value+' PRECEDING AND CURRENT ROW) AS S\nFROM TS13_SUB ORDER BY ID;');
      return say('frame',1+index-start)+' '+v.slice(start,index+1).map(x=>x<0?'('+x+')':x).join(' + ')+' = '+series.windows[prev.value][index];
    };
  }
  function buckets({root,add}) {
    const span=add(L.interval,[1,2,5,10],5,L.sec);
    return ()=>{
      const rows=series.intervals[span.value];
      const {width:w,rect,label}=plot(root,209,say('meanAlt',span.value,rows.length));
      const x=t=>14+(w-30)*t/(50+(+span.value));
      const gap=x(+span.value)-x(0);
      rows.forEach(([sec,count,v])=>{
        const h=135*v/2500;
        rect(x(sec),168-Math.max(2,h),Math.max(1,gap-2),Math.max(2,h),A);
        if(gap>=42)label(x(sec)+gap/2,160-h,f(v),FG);
      });
      for(let i=0;i<=50;i+=10)label(x(i),190,i+L.sec);
      label(14,17,L.vertical,FG,'start');
      const a=rows.slice(0,3);
      grid(root,[L.starts,L.count,L.mean],a.map(([s,c,v])=>[s+L.sec,c,f(v)]));
      source(root,"SELECT NAME, TIME, COUNT(*), AVG(VALUE)\nFROM TS13_MOTOR WHERE NAME='edu27_main'\nSAMPLE BY "+span.value+"s ALIGN TO CALENDAR TIME ZONE 'UTC';");
      return say('grouped',span.value,rows.length);
    };
  }

  function license({root,add,range}) {
    const base=add(L.licenseBase,[64,100],64,' GiB');
    const amount=range(L.used,0,150,64);
    const offset=add(L.boundary,[L.noExtra,L.oneMore],L.noExtra);
    return () => {
      const b=+base.value, a=+amount.value, diff=offset.selectedIndex, ratio=(a+diff/1073741824)/b;
      const colors=[A,B,C,'var(--danger)'];
      const labels=[L.ok,L.warn,L.neoWarn,L.blocked];
      const pos=ratio<.75 ? 0:ratio<1 ? 1:ratio<=1.25 ? 2:3;
      const {width:w,label,rect,line}=plot(root,125,a+' GiB, '+labels[pos]);
      const x=v=>10+(w-20)*v/150;
      const edges=[0,b*.75,b,b*1.25,150];
      for(let i=0;i<4;i++) rect(x(edges[i]),45,x(edges[i+1])-x(edges[i])-1,21,colors[i]);
      edges.slice(1,4).forEach((v,i)=>label(x(v),i===1&&w<430?24:36,v,FG));
      const xx=x(a);
      line(xx,39,xx,81,FG,2);
      label(Math.max(65,Math.min(w-65,xx)),103,a+' GiB'+(diff?' + 1 B':''),FG);
      grid(root,[L.check,L.log,L.newSelect,L.writes],[[labels[pos],pos?'MM-WARN':'MM-INFO',pos===3?L.deny:L.allow,L.allow]]);
      return say('bound',b===64?L.express:L.up,b*1.25)+' '+
        (pos===3?L.over:L.within)+
        ' '+L.simulated;
    };
  }
  function zone({root,add}) {
    const city=add(L.timezone,['UTC','Asia/Seoul','America/New_York','Europe/Berlin'],'Asia/Seoul');
    const when=add(L.utc,['2024-01-15T17:00:00Z','2024-07-15T16:00:00Z','2024-11-03T05:30:00Z','2024-11-03T06:30:00Z'],'2024-11-03T05:30:00Z');
    return ()=>{
      const date=new Date(when.value);
      const show=zone=>new Intl.DateTimeFormat(locale,{timeZone:zone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'}).format(date);
      grid(root,[L.zone,L.sameTime],[...city.options].map(o=>[o.value,show(o.value)]),[city.selectedIndex]);
      source(root,"SELECT TO_DATE('"+when.value+"') AT TIME ZONE '"+city.value+"' AS local_time;");
      return say('local',show(city.value));
    };
  }
  function validate({root,add}) {
    const option=add(L.method,['VALIDATE COPY',L.collect,L.recheck],'VALIDATE COPY');
    const rows=[['2','ok','1',L.ok],['3','longer','2',L.tooLong],['4','abc','bad',L.invalid],['5','ok','1',L.duplicate],['6','z','3',L.ok]];
    return ()=>{
      const i=option.selectedIndex;
      grid(root,[L.line,'LABEL','ID',L.verdict], i===2?[['2','long','2',L.ok],['3','abc','4',L.ok]]:rows,i===2?[0,1]:[0,4]);
      grid(root,['STATUS',L.ok,L.readRejected,L.targetRejected,L.inserted],[[['INVALID','PARTIAL_SUCCESS','VALID'][i],2,i===2?0:1,i===2?0:2,i===1?2:0]]);
      return [L.validHelp,
        L.ignoreHelp,
        L.fixedHelp][i];
    };
  }
  function tx({root,add}) {
    const steps=['BEGIN','INSERT A','CREATE TABLE','INSERT B','ROLLBACK'];
    const sel=add(L.lastStatement,steps,'ROLLBACK');
    return ()=>{
      const i=sel.selectedIndex;
      grid(root,[L.step,L.stmt,'A','B',L.newTable],steps.slice(0,i+1).map((st,j)=>[
        j+1,st,j===0?L.none:j===1?L.uncommitted:L.committed,j<3?L.none:j===3?L.uncommitted:L.undone,j<2?L.none:L.kept]),[i]);
      return [L.beginHelp,L.insertA,
        L.createHelp,
        L.insertB,L.rollbackHelp][i];
    };
  }
  function nulls({root,add}) {
    const opt=add(L.emptyField,[L.keepEmpty,L.toNull],L.keepEmpty);
    return ()=>{
      const conv=!!opt.selectedIndex;
      grid(root,[L.csvRow,L.qty,L.length,'IS NULL'],[['1,0,0',0,1,'FALSE'],['2,5,',5,conv?'NULL':0,conv?'TRUE':'FALSE'],
        ['3,7,""',7,conv?'NULL':0,conv?'TRUE':'FALSE'],['4,9,abc',9,3,'FALSE']]);
      return 'COUNT(*) = 4, COUNT(qty) = 4, COUNT(label) = '+(conv?2:4)+'. '+
        (conv?L.nullHelp:L.zeroHelp);
    };
  }
  function tree({root,add}) {
    const mode=add(L.combine,['IN',L.eachNode,L.afterDistinct],'IN');
    return ()=>{
      const list=node('div',null,{class:'tree-paths'});
      [[L.building,L.floor,L.asset5,'M5'],[L.building,L.floor,L.asset6,'M6'],[L.building,L.direct,L.asset7,'M5']].forEach(path=>{
        const item=node('div');
        path.forEach((v,i)=>{if(i)item.append(node('span','→'));item.append(node('b',v));});
        list.append(item);
      });
      root.append(list);
      const i=mode.selectedIndex;
      grid(root,[L.role,L.samples,L.total],[[[L.building,2,11]],[[L.asset5,2,11],[L.asset7,2,11]],[['M5',2,11],['M6',0,'NULL']]][i]);
      return [L.inHelp,
        L.joinHelp,
        L.leftHelp][i];
    };
  }
  function tie({root,add}) {
    const options=add(L.tie,['TIE ERROR','TIE FIRST BY l.SEQ','TIE LAST BY l.SEQ'],'TIE ERROR');
    return ()=>{
      const i=options.selectedIndex;
      grid(root,[L.time,L.key,L.seq,'ID',L.measurement],[[L.t18,1,1,301,324],[L.t18,1,2,302,325]],i?[i-1]:[]);
      return [L.tieFail,
        L.tieFirst,L.tieLast][i];
    };
  }
  function searchFlow({root,add}) {
    const sel=add(L.searchTask,[L.term,L.similar,L.both],L.similar);
    return ()=>{
      const i=sel.selectedIndex;
      grid(root,[L.input,'SQL',L.rank],[[L.machineName,'TEXT_SEARCH',L.score],[L.queryVector,'VECTOR_SEARCH',L.distance],[L.bothInputs,'HYBRID_SEARCH',L.combined]],[i]);
      return [L.textHelp,L.vectorHelp,L.hybridHelp][i];
    };
  }
  // First response in the loopback example. Later requests depend on the query.
  function ranges({root,add}) {
    const inputs = {
      CSV: {name:'meter.csv', size:237793, first:65536, tail:false, hint:L.csv},
      JSONL: {name:'meter.jsonl', size:517788, first:65536, tail:false, hint:L.jsonl},
      Parquet: {name:'measurements.parquet', size:5472, first:5472, tail:true, hint:L.parquet},
      MCAP: {name:'frame.mcap', size:811715, first:65536, tail:true, hint:L.mcap},
    };
    const file=add(L.file,Object.keys(inputs),'CSV');
    const response=add(L.mode,[L.partial,L.full,L.snapshot],L.partial);
    return () => {
      const x=inputs[file.value], range=response.selectedIndex===0, fixed=response.selectedIndex===2;
      const size=range?x.first:x.size;
      const area=plot(root,114,say('received',x.name,f(x.size),f(size)));
      const {width,rect,label}=area, left=6, right=width-6;
      const used=(width-12)*size/x.size;
      label(left,19,x.name,FG,'start');
      label(right,19,f(x.size)+' B',FG,'end');
      rect(left,34,width-12,22,'var(--line)');
      rect(x.tail?right-used:left,34,used,22,A);
      label(left,80,L.request,FG,'start');
      label(right,80,fixed?L.fileAll:x.tail?'bytes=-65536':'bytes=0-65535',FG,'end');
      label(left,105,L.firstResponse,FG,'start');
      label(right,105,(range?'206':'200')+'  ·  '+f(size)+' B',A,'end');
      if(fixed) return L.fixed;
      if(!range) return L.complete;
      return x.hint;
    };
  }

  function press({root,add}) {
    const readAt=add(L.readAt,['10:00:00','10:00:02','10:00:03'],'10:00:00');
    const rows=[
      {time:-5, received:-4, temp:72, y:1.8, name:'A'},
      {time:-1, received:3, temp:79, y:2.9, name:'B'},
      {time:1, received:2, temp:82, y:3.2, name:'C'},
    ];
    const clock=s=>s<0?'09:59:'+(60+s):'10:00:0'+s;
    return () => {
      const cutoff=Number(readAt.value.slice(-2));
      const prior=rows.filter(r=>r.time<=0 && r.received<=cutoff).at(-1);
      const desc=say('alarmReport',clock(cutoff),prior.temp);

      const {width,label,line,dot,rect}=plot(root,202,desc);
      const x=t=>34+(t+5)*(width-62)/8;
      label(0,16,L.measuredDot,A,'start');
      label(80,16,L.receivedDot,B,'start');
      label(width-1,16,L.ten,FG,'end');
      line(x(-5),170,x(3),170);
      line(x(0),46,x(0),174,C,2,'4 3');
      label(x(0),38,L.alarm,C);
      for(const t of [-5,-3,-1,0,1,3]) label(x(t),190,(t>0?'+':'')+t+L.sec);
      for(const [i,r] of rows.entries()){
        const y=62+i*43, active=r===prior;
        const muted='var(--dim)', show=r.received<=cutoff;
        label(4,y+4,r.name,active?A:FG,'start');
        line(x(r.time),y,x(r.received),y,active?A:muted,active?3:1.5,show?'':'3 3');
        dot(x(r.time),y,5,A);
        rect(x(r.received)-5,y-5,10,10,show?B:'var(--line)');
        label(x(r.time),y-11,r.temp+'°',active?A:FG);
      }
      grid(root,[L.row,L.measured,L.receipt,L.verdict],rows.map(r=>[
        r.name,clock(r.time),clock(r.received),
        r.received>cutoff?L.pending:r.time>0?L.afterAlarm:r===prior?L.picked:L.prior
      ]),[rows.indexOf(prior)]);
      return say('alarmChoice',prior.name,prior.temp,prior.y)+' '+
        (cutoff===0?L.early:cutoff===2?L.later:L.latest);


    };
  }

  // Paths and CSV payloads mirror list-lab.zip. Inputs are fixed choices, never server paths.
  function stage({root,add}) {
    const samples=JSON.parse(root.closest('.lab').querySelector('.stage-samples').textContent);
    const folders=['','empty/','logs/','logs/shift-b/'];
    const files={'logs-old.csv':samples.a,'ready.flag':''};
    for(const dir of folders.slice(2)){
      files[dir+'part-01.csv']=samples.a;
      files[dir+'part-02.csv']=samples.b;
    }
    const entries=[...folders.slice(1),...Object.keys(files)].map(path=>{
      const dir=path.endsWith('/');
      return {path,dir,size:dir?null:new TextEncoder().encode(files[path]).length};
    });
    const folder=add(L.stageFolder,folders.map(v=>v||'/'),'/');
    const recursive=add(L.stageDepth,[L.stageHere,L.stageBelow],L.stageHere);
    const pattern=add(L.stagePattern,[L.stageAll,'*','*.csv','part-0?.csv','part-01.csv','*.flag'],L.stageAll);
    const sort=add(L.stageSort,[L.stageDirs,L.stageName,L.stageSize],L.stageDirs);
    const limit=add('LIMIT',[2,4,10],4);
    const page=add(L.stagePage,[1,2,3,4,5],1);
    const reset=()=>{
      page.value='1';
    };
    for(const field of [folder,recursive,pattern,sort,limit]) field.addEventListener('input',reset);
    const selected=add(L.stagePreview,['',...Object.keys(files)],'');
    selected.parentElement.hidden=true;
    const trigger=(field,value)=>{
      field.value=value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const button=(title,action,disabled=false)=>{
      const el=node('button',title,{type:'button'});
      el.disabled=disabled;
      el.addEventListener('click',action);
      return el;
    };
    const storage=add('STAGE',['@SYS.LIST_LAB/','@~/','@REPORTS/'],'@SYS.LIST_LAB/');
    storage.addEventListener('input',()=>{reset(); selected.value='';});
    const compare=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
    return ()=>{
      const base=storage.value;
      const dir=folders[folder.selectedIndex], deep=recursive.selectedIndex===1;
      const filter=pattern.selectedIndex?pattern.value:'';
      // The sample names are ASCII. Only the offered patterns are converted.
      const glob=new RegExp('^'+filter.replaceAll('.','\\.').replaceAll('*','.*').replaceAll('?','.')+'$');
      const matches=entries.filter(e=>{
        if(!e.path.startsWith(dir)||e.path===dir)return false;
        const relative=e.path.slice(dir.length);
        if(!deep && relative.replace(/\/$/,'').includes('/'))return false;
        return !filter || (!e.dir && glob.test(relative.split('/').at(-1)));
      });
      const order=sort.selectedIndex;
      matches.sort((a,b)=>{
        if(order===0 && a.dir!==b.dir)return a.dir?-1:1;
        if(order===2 && a.size!==b.size)return (b.size??-1)-(a.size??-1);
        return compare(a,b);
      });
      const pages=Math.max(1,Math.ceil(matches.length/+limit.value));
      for(const opt of page.options)opt.disabled=+opt.value>pages;
      if(+page.value>pages)page.value=1;
      const current=+page.value, offset=(current-1)*+limit.value;
      const rows=matches.slice(offset,offset + +limit.value);
      if(!rows.some(e=>e.path===selected.value))selected.value='';
      const nav=node('div',null,{class:'stage-toolbar'});
      const parent=dir.slice(0,-1).split('/').slice(0,-1).join('/');
      nav.append(button('↑ '+L.stageUp,()=>trigger(folder,parent?parent+'/':'/'),!dir),
                 node('code',base+dir));
      root.append(nav);
      const table=node('table',null,{class:'stage-list'});
      const head=table.createTHead().insertRow(),body=table.createTBody();
      for(const label of ['RELATIVE_PATH','ENTRY_TYPE','SIZE_BYTES'])head.append(node('th',label,{scope:'col'}));
      for(const e of rows){
        const row=body.insertRow(), cell=row.insertCell();
        if(e.dir)cell.append(button(e.path,()=>trigger(folder,e.path)));
        else if(e.size){
          const show=button(e.path,()=>trigger(selected,selected.value===e.path?'':e.path));
          show.setAttribute('aria-expanded',String(e.path===selected.value));
          if(e.path===selected.value)row.className='marked';
          cell.append(show);
        }else cell.textContent=e.path;
        row.insertCell().textContent=e.dir?'DIRECTORY':'FILE';
        row.insertCell().textContent=e.size??'NULL';
      }
      if(rows.length)root.append(table);
      else root.append(node('p',L.stageEmpty));
      const pager=node('div',null,{class:'stage-toolbar'});
      pager.append(button('‹ '+L.stagePrev,()=>trigger(page,current-1),current===1),
                   node('span',current+' / '+pages),
                   button(L.stageNext+' ›',()=>trigger(page,current+1),current===pages));
      root.append(pager);
      const options=[deep?'stage.recursive=true':'', filter?'stage.pattern='+filter:''].filter(Boolean);
      let from="'"+base+dir+"'";
      if(options.length)from="READ("+from+",\n    '"+options.join("',\n    '")+"')";
      const by=['ENTRY_TYPE, RELATIVE_PATH','RELATIVE_PATH','SIZE_BYTES DESC NULLS LAST, RELATIVE_PATH'][order];
      source(root,'SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES\nFROM '+from+'\nORDER BY '+by+'\nLIMIT '+limit.value+' OFFSET '+offset+';');
      if(selected.value){
        const lines=files[selected.value].trim().split(/\r?\n/).map(row=>row.split(','));
        root.append(node('strong',L.stagePreview+' · '+selected.value));
        grid(root,lines[0],lines.slice(1));
        source(root,"SELECT * FROM READ('"+base+selected.value+"', 'header=true') LIMIT 10;");
        root.lastChild.open=true;
      }
      const dirs=matches.filter(e=>e.dir).length;
      return say('stageCount',matches.length,dirs,matches.length-dirs,matches.reduce((n,e)=>n+(e.size??0),0));
    };
  }

  function backup({root,add}) {
    const scope=add(L.bkScope,['INSTANCE','MACHBASEDB','SALES','SYS.SENSOR'],'SALES');
    const store=add(L.bkStore,['DISK','S3','@SYS.VAULT'],'DISK');
    const type=add(L.bkKind,['FULL','INCREMENTAL','RANGE'],'FULL');
    const zip=add('COMPRESSION',['NONE','LZ4'],'NONE');
    const jobs=add('PARALLEL',[1,2,4,8,16,32],4);
    return ()=>{
      const i=scope.selectedIndex;
      const base=['/backup/','s3://my-bucket/production/','@SYS.VAULT/'][store.selectedIndex]
        +['server','default','sales','sensor'][i]+'/';
      const target=['DATABASE','DATABASE MACHBASEDB','DATABASE SALES','TABLE SYS.SENSOR'][i];
      const range=[''," AFTER '"+base+"full'",
        " FROM TO_DATE('2026-01-02 00:00:00') TO TO_DATE('2026-01-03 00:00:00')"][type.selectedIndex];
      const path=base+['full','inc1','range01'][type.selectedIndex];
      grid(root,['MOUNT','RESTORE'],[[i?'DATABASE / TABLE':'—',i===0?'machadmin -r':i===3?'—':'RESTORE DATABASE']]);
      source(root,'USE '+(i===3?'SALES':'MACHBASEDB')+';\nBACKUP '+target+range+
        ' INTO '+(store.selectedIndex?'S3':'DISK')+" = '"+path+"' WITH (COMPRESSION = "+
        zip.value+', PARALLEL = '+jobs.value+');');
      return [L.bkNew,L.bkBase,L.bkRange][type.selectedIndex];
    };
  }

  function reclaim({root,add}) {
    const step=add(L.bkStep,[L.bkFull,L.bkInc,L.bkDrop,L.bkClean],L.bkInc);
    return ()=>{
      const i=step.selectedIndex;
      // A is a shared object, B belongs only to full and C only to inc1.
      const refs=[['full','full','—'],['full + inc1','full','inc1'],
                  ['inc1','—','inc1'],['inc1','—','inc1']][i];
      const state=[L.bkKeep, [L.bkKeep,L.bkKeep,L.bkWait,L.bkGone][i],i?L.bkKeep:'—'];
      grid(root,[L.bkObject,L.bkRefs,L.bkState],refs.map((v,j)=>['ABC'[j],v,state[j]]));
      const commands=["BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';",
        "BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';",
        "-- DROP BACKUP '/backup/sales/full';","-- RECLAIM BACKUP '/backup/sales';"];
      source(root,commands.slice(0,i+1).join('\n'));
      return [L.bkStart,L.bkShare,L.bkPending,L.bkFreed][i];
    };
  }

  function policy({root,add}) {
    const at=add('AT',['00:00:00','02:00:00','12:00:00'],'02:00:00');
    const every=add('FULL EVERY',[1,3,7,14],7);
    const days=add('RETAIN',[1,3,7,14,30],7);
    const last=add('KEEP LAST',[1,3,7,14],3);
    return ()=>{
      const rows=[],full=[];
      for(let n=1;n<=15;n++){
        const isFull=(n-1)%Number(every.value)===0;
        if(isFull)full.push(n-1);
        // Half a day after the 15th success, with no missed runs or active users.
        const keep=15.5-n<Number(days.value)||15-n<Number(last.value);
        rows.push([n,isFull?'FULL':'INC',keep?L.bkKeep:L.bkCandidate]);
      }
      grid(root,[L.bkRun,L.bkKind,L.bkState],rows,full);
      source(root,"CREATE BACKUP POLICY SALES_DAILY ON DATABASE SALES INTO DISK = '/backup/schedules' "+
        "EVERY 1 DAY AT '"+at.value+"' FULL EVERY "+every.value+' RUNS RETAIN '+days.value+
        ' DAYS KEEP LAST '+last.value+';');
      return L.bkAssume;
    };
  }

  const renderers={backup,reclaim,policy,stage,press,ranges,join,samples:sampled,rows:frame,buckets,license,timezone:zone,validate,txn:tx,nulls,hierarchy:tree,tie,retrieval:searchFlow};
  const restored = new URLSearchParams(location.search).getAll('lab');
  document.querySelectorAll('.lab[data-lab]').forEach((lab,index)=>{
    const preset = lab.dataset.preset.toUpperCase();
    const heading = lab.querySelector('.lab-head strong');
    const original = heading.textContent;
    const controls=lab.querySelector('.lab-inputs'),root=lab.querySelector('.lab-view'),answer=lab.querySelector('.lab-answer');
    const add=(caption,values,v,unit='')=>{
      const wrap=node('label'),sel=node('select');
      wrap.append(node('span',caption),sel);
      values.forEach(val=>sel.append(node('option',val+unit,{value:val})));
      sel.value=v;
      controls.append(wrap);
      return sel;
    };
    const range=(caption,min,max,v)=>{
      const wrap=node('label'),rng=node('input',null,{type:'range',min,max,value:v});
      const output=node('output',v+' GiB');
      wrap.append(node('span',caption),rng,output);
      rng.addEventListener('input',()=>output.textContent=rng.value+' GiB');
      controls.append(wrap);
      return rng;
    };
    const paint=renderers[lab.dataset.lab]({root,add,range,preset:lab.dataset.preset});
    const fields = Array.from(controls.querySelectorAll('input[type=range],select'));
    let width;
    function draw(){
      const expanded=root.querySelector('details')?.open;
      root.replaceChildren();
      answer.textContent=paint();
      if (preset && ['samples','join'].includes(lab.dataset.lab)) {
        const current = original.replace(preset, fields[0].value);
        heading.textContent = current;
        lab.setAttribute('aria-label', current);
      }
      if((expanded ?? ['stage','backup','reclaim','policy'].includes(lab.dataset.lab))&&root.querySelector('details'))root.querySelector('details').open=true;
      width=root.clientWidth;
    }
    // Keep the exercise controls when switching languages. Option labels are localized.
    function remember() {
      lab.dataset.choices = fields.map(f => f.type === 'range' ? f.value : f.selectedIndex).join('.');
    }
    controls.addEventListener('input', () => { draw(); remember(); });
    draw();
    const saved = restored[index]?.split('.');
    if (lab.dataset.lab==='stage' && saved?.length===fields.length-1) saved.push('0');
    if (saved?.length === fields.length && saved.every(n => /^\d{1,3}$/.test(n))) {
      fields.forEach((field,i) => {
        const value = Number(saved[i]);
        if (field.type === 'range') {
          field.value = value;
          field.dispatchEvent(new Event('input'));
        } else if (value < field.options.length) {
          field.selectedIndex = value;
        }
        // Changing the reduction method also changes the valid target sizes.
        if (i === 0 && lab.dataset.lab === 'samples') draw();
      });
      draw();
      remember();
    }
    new ResizeObserver(()=>{if(width!==root.clientWidth)draw();}).observe(root);
  });
})();
