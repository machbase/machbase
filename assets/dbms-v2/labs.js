// All diagrams use local examples. The browser never connects to a database.
(() => {
  'use strict';
  const series = JSON.parse(document.getElementById('lab-series')?.textContent || 'null');
  const svgNS = 'http://www.w3.org/2000/svg';
  function node(type, text, attrs = {}, svg = false) {
    const e = svg ? document.createElementNS(svgNS, type) : document.createElement(type);
    if (text != null) e.textContent = text;
    for (const [name,v] of Object.entries(attrs)) e.setAttribute(name,v);
    return e;
  }
  const f = n => n == null ? 'NULL' : Number(n).toLocaleString('ko-KR', {maximumFractionDigits: 3});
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
    pre.append(node('code',statement)); details.append(node('summary','이 조건의 SQL'),pre);
    root.append(details);
  }
  const A='var(--a)', B='var(--b)', C='var(--c)', D='var(--d)', FG='var(--ink)';
  function join({root,add,preset}) {
    const modes=['ASOF','LT','NEAREST','INTERPOLATE','WINDOW','HORIZON','SPLICE'];
    const sel=add('JOIN 방식',modes,modes.includes(preset.toUpperCase())?preset.toUpperCase():'ASOF');
    const time=add('이벤트 시각',series.events,21,'초');
    const gap=add('MAX GAP',[1,2,3,4,5,10,120],4,'초');
    return () => {
      const kind=sel.value.toLowerCase(), t=+time.value, i=series.events.indexOf(t);
      const info=series.joins[kind], row=info.rows[i], m=series.motors, vs=series.motorValues;
      gap.parentElement.hidden=kind!=='interpolate';
      let detail, selected=[], sql=info.sql, extra, line2='';
      if (kind==='interpolate') {
        sql=sql.replace('MAX GAP 120s','MAX GAP '+gap.value+'s');
        const l=m.filter(v=>v<=t).at(-1), r=m.find(v=>v>=t), value=series.gaps[gap.value][i];
        selected=[...new Set([l,r].filter(v=>v!=null))];
        if(l===r) detail=t+'초에 실측이 있어 그 값 '+f(value)+'을 그대로 사용합니다.';
        else if(r==null||l==null) detail='두 실측으로 감쌀 수 없는 시각입니다. 범위 밖의 값을 연장하지 않으므로 결과는 NULL입니다.';
        else {
          const p=vs[m.indexOf(l)],q=vs[m.indexOf(r)];
          line2='양쪽 실측 간격 '+(r-l)+'초';
          detail=value==null?'두 실측의 간격 '+(r-l)+'초가 MAX GAP '+gap.value+'초를 초과하므로 결과는 NULL입니다.':
            p+' + ('+q+' − '+p+') × ('+t+' − '+l+') ÷ ('+r+' − '+l+') = '+f(value)+'. 두 실측 사이의 시간 비율로 추정한 값입니다.';
        }
      } else if(kind==='window') {
        selected=m.filter(v=>v>=t-60&&v<=t);
        detail='이벤트 직전 60초부터 현재까지 측정 '+row[1]+'건의 평균은 '+f(row[2])+'입니다. 합산할 관측을 아래에서 확인하세요.';
        line2='현재 행 포함 · 60초 창';
      } else if(kind==='horizon') {
        const rr=info.rows.filter(r=>r[0]===i+1);
        selected=[...new Set(rr.map(a=>a[4]).filter(x=>x!=null))];
        extra=()=>grid(root,['기준 대비','조회 시각','선택 실측','값'],rr.map(r=>[r[2]/1e9+'초',r[3]+'초',r[4]===null?'NULL':r[4]+'초',f(r[5])]));
        detail='이벤트 '+t+'초에서 1분 전·현재·1분 후의 세 시각을 만들고 각 시각에 ASOF를 적용합니다. 이후 관측이 없어도 직전 값은 남습니다.';
      } else if(kind==='splice') {
        const rr=info.rows.filter(r=>r[0]===i+1);
        selected=rr.map(r=>m[r[1]-101]);
        extra=()=>grid(root,['이벤트 ID','모터 ID','실측 시각','값'],rr.map(r=>[r[0],r[1],m[r[1]-101]+'초',r[2]]));
        detail='이벤트 '+(i+1)+'은 다음 이벤트까지 '+rr.length+'행에 나타납니다. 첫 행에는 해당 시점까지 알려진 모터값을 붙이고 새 측정마다 갱신합니다.';
      } else {
        const rule={asof:'같은 시각을 포함한 직전',lt:'같은 시각을 제외한 직전',nearest:'앞뒤에서 가장 가까운'}[kind];
        selected=row[3]===null?[]:[row[3]];
        detail='허용차 5초 안에서 '+rule+' 관측을 찾습니다. '+(selected.length?'선택 시각 '+row[3]+'초, 측정값 '+f(row[4])+'.':'조건에 맞는 관측이 없어 결과는 NULL입니다.');
        line2='TOLERANCE 5s';
      }
      const {width:w,label,line,dot,rect}=plot(root,172,'이벤트 '+t+'초. 선택된 실측 '+(selected.join(', ')||'없음')+'. '+detail);
      const x=v=>18+(w-39)*v/60, event=x(t), end=w-21;
      if (kind==='window') rect(x(Math.max(t-60,0)),67,event-x(Math.max(t-60,0)),45,'var(--tint)');
      if (line2) label(14,16,line2,FG,'start');
      for(let n=0;n<=60;n+=10){
        line(x(n),61,x(n),134,'var(--chart)',1,'3 4');
        label(x(n),149,n+'초');
      }
      line(18,95,end,95,'var(--chart)',2);
      for (const mt of m) {
        const active=selected.includes(mt);
        dot(x(mt),95,active?5:3.4,active?A:'var(--dim)');
        if(active && selected.length<=3) label(x(mt),120,mt+'s',A);
      }
      line(event,54,event,105,C,2,'4 3');
      label(Math.max(43,Math.min(w-43,event)),43,'이벤트 '+t+'초',C);
      for(const mt of selected) if(selected.length<=3) line(x(mt),87,event,55,A,2);
      if(kind==='interpolate' && selected.length===2 && series.gaps[gap.value][i]!=null)dot(event,55,5,'var(--paper)',C);
      if(extra)extra();
      else if(selected.length)grid(root,['선택한 실측 시각(초)','관측값'],[[selected.join(' · '),selected.map(v=>f(vs[m.indexOf(v)])).join(' · ')]]);
      source(root,sql);
      return detail;
    };
  }
  function sampled({root,add,preset}) {
    const m=add('선택 방식',Object.keys(series.selected).map(k=>k.toUpperCase()),(preset||'lttb').toUpperCase());
    const n=add('목표 행 수',[3,4,5,6,7,8],4);
    let old='';
    return () => {
      const method=m.value.toLowerCase(), opt=series.selected[method];
      if(method!==old) {
        const v=old && !['cadence','sdt'].includes(old)?+n.value:4;
        const name=method==='sdt'?'허용 편차':method==='cadence'?'선택 간격(행)':'목표 행 수';
        n.parentElement.firstChild.textContent=name;
        n.replaceChildren(...opt.map(o=>node('option',o.n,{value:o.n})));
        n.value=method==='sdt'?1:method==='cadence'?3:Math.max(opt[0].n,v); old=method;
      }
      const ids=opt.find(v=>v.n===+n.value).ids;
      const sig=series.signal;
      const {width:w,label,line,dot}=plot(root,213,'선택된 ID '+ids.join(', '));
      const x=i=>24+i*(w-48)/(sig.length-1),y=v=>166-(v+1)*16;
      for(let i=0;i<sig.length;i++){
        if(i)line(x(i-1),y(sig[i-1]),x(i),y(sig[i]),'var(--dim)',1.4,'4 3');
        label(x(i),198,''+i);
      }
      ids.slice(1).forEach((id,k)=>line(x(ids[k]),y(sig[ids[k]]),x(id),y(sig[id]),A,2.5));
      sig.forEach((v,i)=>{
        const active=ids.includes(i);
        dot(x(i),y(v),active?5:4,active?A:'var(--paper)',active?A:'var(--dim)');
        label(x(i),y(v)-14,v,active?A:'var(--dim)');
      });
      label(w/2,15,'가로축 ID · 채운 점은 선택한 원본',FG);
      const clause=method+'('+(['uniform','cadence'].includes(method)?'':'V,')+n.value+')';
      source(root,'SELECT ID, V, TIME FROM TS13_SUB TIMESTAMP(TIME)\nSUBSAMPLE '+clause+' ORDER BY TIME;');
      const rule={m4:'구간의 첫 값·최솟값·최댓값·끝값 후보를 중복 제거한 뒤 시간순으로 선택합니다.',
        minmax:'구간에서 작은 값과 큰 값을 고릅니다.',lttb:'삼각형의 면적을 비교해 변화가 큰 지점을 남깁니다.',
        uniform:'행 위치를 기준으로 고르게 선택합니다.',cadence:'일정한 행 간격으로 선택하고 마지막 행도 남깁니다.',
        sdt:'편차를 기준으로 기울기가 유지되는 구간을 압축합니다.'}[method];
      return rule+' 원본 8행 중 '+ids.length+'행 선택. ID는 '+ids.join(', ')+'입니다.';
    };
  }
  function frame({root,add}) {
    const id=add('현재 ID',[0,1,2,3,4,5,6,7],3);
    const prev=add('앞쪽 행 수',[1,2,3,4,7],2);
    return ()=>{
      const index=+id.value, start=Math.max(0,index-prev.value),v=series.signal;
      const {width:w,label,rect}=plot(root,140,'ID '+start+'부터 '+index+'까지 합산');
      const width=(w-8)/8;
      v.forEach((value,i)=>{
        const x=4+width*i, chosen=i>=start&&i<=index;
        rect(x+1,42,width-2,42,i===index?A:chosen?'var(--tint)':'var(--wash)');
        label(x+width/2,25,'#'+i);
        label(x+width/2,68,value,i===index?'white':FG);
        if(i===index)label(Math.min(w-22,x+width/2),110,'현재',A);
      });
      source(root,'SELECT ID, SUM(V) OVER (ORDER BY TIME, ID\n  ROWS BETWEEN '+prev.value+' PRECEDING AND CURRENT ROW) AS S\nFROM TS13_SUB ORDER BY ID;');
      return '현재 행을 포함해 '+(1+index-start)+'행을 더합니다. '+v.slice(start,index+1).map(x=>x<0?'('+x+')':x).join(' + ')+' = '+series.windows[prev.value][index];
    };
  }
  function buckets({root,add}) {
    const span=add('시간 간격',[1,2,5,10],5,'초');
    return ()=>{
      const rows=series.intervals[span.value];
      const {width:w,rect,label}=plot(root,209,span.value+'초마다 구한 모터 평균 '+rows.length+'개');
      const x=t=>14+(w-30)*t/(50+(+span.value));
      const gap=x(+span.value)-x(0);
      rows.forEach(([sec,count,v])=>{
        const h=135*v/2500;
        rect(x(sec),168-Math.max(2,h),Math.max(1,gap-2),Math.max(2,h),A);
        if(gap>=42)label(x(sec)+gap/2,160-h,f(v),FG);
      });
      for(let i=0;i<=50;i+=10)label(x(i),190,i+'초');
      label(14,17,'세로축  구간 평균',FG,'start');
      const a=rows.slice(0,3);
      grid(root,['첫 세 구간의 시작','건수','평균'],a.map(([s,c,v])=>[s+'초',c,f(v)]));
      source(root,"SELECT NAME, TIME, COUNT(*), AVG(VALUE)\nFROM TS13_MOTOR WHERE NAME='edu27_main'\nSAMPLE BY "+span.value+"s ALIGN TO CALENDAR TIME ZONE 'UTC';");
      return '18개 실측을 '+span.value+'초 간격으로 묶으면 관측이 있는 구간은 '+rows.length+'개입니다. 빈 구간의 막대는 표시하지 않습니다.';
    };
  }

  function license({root,add,range}) {
    const base=add('라이선스 기준',[64,100],64,' GiB');
    const amount=range('DBS 사용량',0,150,64);
    const offset=add('경계 확인',['추가 없음','1바이트 추가'],'추가 없음');
    return () => {
      const b=+base.value, a=+amount.value, diff=offset.selectedIndex, ratio=(a+diff/1073741824)/b;
      const colors=[A,B,C,'var(--danger)'];
      const labels=['정상','로그 경고','Neo 경고 대상','새 SELECT 차단'];
      const pos=ratio<.75 ? 0:ratio<1 ? 1:ratio<=1.25 ? 2:3;
      const {width:w,label,rect,line}=plot(root,125,a+' GiB, '+labels[pos]);
      const x=v=>10+(w-20)*v/150;
      const edges=[0,b*.75,b,b*1.25,150];
      for(let i=0;i<4;i++) rect(x(edges[i]),45,x(edges[i+1])-x(edges[i])-1,21,colors[i]);
      edges.slice(1,4).forEach((v,i)=>label(x(v),i===1&&w<430?24:36,v,FG));
      const xx=x(a);
      line(xx,39,xx,81,FG,2);
      label(Math.max(65,Math.min(w-65,xx)),103,a+' GiB'+(diff?' + 1 B':''),FG);
      grid(root,['이번 점검','로그','새 SELECT','쓰기'],[[labels[pos],pos?'MM-WARN':'MM-INFO',pos===3?'차단':'허용','허용']]);
      return (b===64?'기본 Express':'EXPRESS-UP 예시')+'의 제한 용량은 '+(b*1.25)+' GiB입니다. '+
        (pos===3?'한도를 초과해 SYS를 포함한 모든 계정의 새 SELECT가 거절됩니다.':'경계값과 같거나 작으므로 조회할 수 있습니다.')+
        ' 측정이 성공한 시점의 모의 판정입니다.';
    };
  }
  function zone({root,add}) {
    const city=add('표시 시간대',['UTC','Asia/Seoul','America/New_York','Europe/Berlin'],'Asia/Seoul');
    const when=add('UTC 기준 시각',['2024-01-15T17:00:00Z','2024-07-15T16:00:00Z','2024-11-03T05:30:00Z','2024-11-03T06:30:00Z'],'2024-11-03T05:30:00Z');
    return ()=>{
      const date=new Date(when.value);
      const show=zone=>new Intl.DateTimeFormat('ko-KR',{timeZone:zone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'}).format(date);
      grid(root,['지역','같은 순간의 시계값'],[...city.options].map(o=>[o.value,show(o.value)]),[city.selectedIndex]);
      source(root,"SELECT TO_DATE('"+when.value+"') AT TIME ZONE '"+city.value+"' AS local_time;");
      return '선택한 지역은 '+show(city.value)+'입니다. 뉴욕의 11월 두 예시는 시계값이 01:30으로 같아도 UTC 오프셋이 다릅니다. 지역 표기는 브라우저의 시간대 자료를 사용합니다.';
    };
  }
  function validate({root,add}) {
    const option=add('실행 방식',['VALIDATE COPY','COPY · 오류 수집','수정 파일 재검증'],'VALIDATE COPY');
    const rows=[['2','ok','1','정상'],['3','longer','2','길이 초과'],['4','abc','bad','숫자 변환 실패'],['5','ok','1','키 중복'],['6','z','3','정상']];
    return ()=>{
      const i=option.selectedIndex;
      grid(root,['원본 줄','LABEL','ID','판정'], i===2?[['2','long','2','정상'],['3','abc','4','정상']]:rows,i===2?[0,1]:[0,4]);
      grid(root,['STATUS','정상','읽기 거부','대상 거부','삽입'],[[['INVALID','PARTIAL_SUCCESS','VALID'][i],2,i===2?0:1,i===2?0:2,i===1?2:0]]);
      return ['정상 2건도 쓰지 않습니다. 읽기 실패 1건은 SELECT_ROWS에 포함되지 않아 대상 검사는 4건입니다.',
        '읽기 오류 건너뛰기와 ON ERROR IGNORE를 함께 사용합니다. 처음에 비어 있던 테이블에 ID 1과 3만 저장합니다.',
        'ID 1과 3을 먼저 저장한 뒤 수정 파일만 검사한 상태입니다. 중복을 제외한 ID 2와 4를 실제 적재하면 총 4건입니다.'][i];
    };
  }
  function tx({root,add}) {
    const steps=['BEGIN','INSERT A','CREATE TABLE','INSERT B','ROLLBACK'];
    const sel=add('마지막 실행 문장',steps,'ROLLBACK');
    return ()=>{
      const i=sel.selectedIndex;
      grid(root,['순서','문장','A','B','새 테이블'],steps.slice(0,i+1).map((st,j)=>[
        j+1,st,j===0?'없음':j===1?'미확정':'확정',j<3?'없음':j===3?'미확정':'취소',j<2?'없음':'유지']),[i]);
      return ['같은 연결에서 트랜잭션을 시작합니다.','다른 연결에는 아직 A가 보이지 않습니다.',
        '9.0 Standard에서 대상 DDL은 앞선 A를 먼저 커밋합니다. 이 예제에서는 테이블 생성도 성공합니다.',
        'B는 새 테이블을 생성한 뒤 입력했으므로 아직 확정되지 않았습니다.','마지막 ROLLBACK은 B를 취소합니다. A와 새 테이블은 남습니다.'][i];
    };
  }
  function nulls({root,add}) {
    const opt=add('빈 필드 처리',['빈 문자열 보존','인용 여부와 무관하게 NULL로 변환'],'빈 문자열 보존');
    return ()=>{
      const conv=!!opt.selectedIndex;
      grid(root,['CSV 행','수량','LABEL의 길이','IS NULL'],[['1,0,0',0,1,'FALSE'],['2,5,',5,conv?'NULL':0,conv?'TRUE':'FALSE'],
        ['3,7,""',7,conv?'NULL':0,conv?'TRUE':'FALSE'],['4,9,abc',9,3,'FALSE']]);
      return 'COUNT(*) = 4, COUNT(qty) = 4, COUNT(label) = '+(conv?2:4)+'. '+
        (conv?'null_values=""와 allow_quoted_nulls=true로 바꾼 두 NULL은 집계에서 빠집니다.':'숫자 0과 문자 0, 길이가 0인 값도 각각 하나의 값입니다.');
    };
  }
  function tree({root,add}) {
    const mode=add('결합 방법',['IN','노드별 JOIN','DISTINCT 후 LEFT JOIN'],'IN');
    return ()=>{
      const list=node('div',null,{class:'tree-paths'});
      [['건물 4','층 40','설비 5','M5'],['건물 4','층 40','설비 6','M6'],['건물 4','직속','설비 7','M5']].forEach(path=>{
        const item=node('div');
        path.forEach((v,i)=>{if(i)item.append(node('span','→'));item.append(node('b',v));});
        list.append(item);
      });
      root.append(list);
      const i=mode.selectedIndex;
      grid(root,['구분','측정 건수','합계'],[[['건물 4',2,11]],[['설비 5',2,11],['설비 7',2,11]],[['M5',2,11],['M6',0,'NULL']]][i]);
      return ['M5의 측정값 2와 9는 한 번씩만 합산합니다. M6에는 측정값이 없습니다.',
        'M5가 두 설비에 연결돼 같은 측정이 각각 표시됩니다. 두 행을 더한 22를 건물 전체 사용량으로 쓰면 중복입니다.',
        '센서 이름을 먼저 중복 제거합니다. 기간 조건은 ON에 두고 COUNT(d.name)으로 M6의 관측 수를 0으로 표시합니다.'][i];
    };
  }
  function tie({root,add}) {
    const options=add('동률 정책',['TIE ERROR','TIE FIRST BY l.SEQ','TIE LAST BY l.SEQ'],'TIE ERROR');
    return ()=>{
      const i=options.selectedIndex;
      grid(root,['시각','키','순번','ID','측정값'],[['18초',1,1,301,324],['18초',1,2,302,325]],i?[i-1]:[]);
      return ['같은 키의 최신 관측 두 건을 구별할 수 없어 ERR-02391이 발생합니다.',
        '작은 순번 1을 선택합니다. 결과 ID는 301입니다.','큰 순번 2를 선택합니다. 결과 ID는 302입니다.'][i];
    };
  }
  function searchFlow({root,add}) {
    const sel=add('검색 목적',['정확한 용어','유사한 내용','용어와 의미 결합'],'유사한 내용');
    return ()=>{
      const i=sel.selectedIndex;
      grid(root,['입력','SQL','순위 기준'],[['장비 명칭','TEXT_SEARCH','텍스트 점수'],['질문 벡터','VECTOR_SEARCH','벡터 거리'],['두 입력','HYBRID_SEARCH','결합 점수']],[i]);
      return ['고장 코드나 부품 이름을 포함한 문단은 키워드 검색으로 좁힙니다.','같은 모델과 차원으로 만든 질문 벡터와 문서 벡터를 비교합니다.','장비명과 증상 설명을 함께 반영합니다. 실제 후보 수와 가중치는 질문별로 평가하세요.'][i];
    };
  }
  // First response in the loopback example. Later requests depend on the query.
  function ranges({root,add}) {
    const inputs = {
      CSV: {name:'meter.csv', size:237793, first:65536, tail:false, hint:'헤더와 타입을 지정하고 자동 감지를 끈 표본입니다. 첫 범위에서 세 행을 얻습니다.'},
      JSONL: {name:'meter.jsonl', size:517788, first:65536, tail:false, hint:'처음 100행으로 구조를 확인합니다. 전체 합계를 구할 때는 나머지 범위도 읽습니다.'},
      Parquet: {name:'measurements.parquet', size:5472, first:5472, tail:true, hint:'파일이 64 KiB보다 작아 마지막 구간 하나에 파일 전체가 포함됩니다.'},
      MCAP: {name:'frame.mcap', size:811715, first:65536, tail:true, hint:'파일 끝을 확인한 뒤 메시지 위치를 찾아 여러 범위를 더 읽습니다.'},
    };
    const file=add('실습 파일',Object.keys(inputs),'CSV');
    const response=add('읽기 조건',['범위 지원','전체 응답','고정 사본'],'범위 지원');
    return () => {
      const x=inputs[file.value], range=response.selectedIndex===0, fixed=response.selectedIndex===2;
      const size=range?x.first:x.size;
      const area=plot(root,114,x.name+' 파일 '+f(x.size)+'바이트 중 첫 응답으로 '+f(size)+'바이트 수신');
      const {width,rect,label}=area, left=6, right=width-6;
      const used=(width-12)*size/x.size;
      label(left,19,x.name,FG,'start');
      label(right,19,f(x.size)+' B',FG,'end');
      rect(left,34,width-12,22,'var(--line)');
      rect(x.tail?right-used:left,34,used,22,A);
      label(left,80,'요청',FG,'start');
      label(right,80,fixed?'전체 파일':x.tail?'bytes=-65536':'bytes=0-65535',FG,'end');
      label(left,105,'첫 응답',FG,'start');
      label(right,105,(range?'206':'200')+'  ·  '+f(size)+' B',A,'end');
      if(fixed) return 'source.consistency=strong을 지정하면 고정 사본을 준비하기 위해 파일 전체를 받습니다.';
      if(!range) return '서버가 범위 요청에 파일 전체를 응답했습니다. SQL 결과가 같아도 첫 응답 크기는 달라질 수 있습니다.';
      return x.hint;
    };
  }

  function press({root,add}) {
    const readAt=add('정지 경보를 다시 보는 시각',['10:00:00','10:00:02','10:00:03'],'10:00:00');
    const rows=[
      {time:-5, received:-4, temp:72, y:1.8, name:'A'},
      {time:-1, received:3, temp:79, y:2.9, name:'B'},
      {time:1, received:2, temp:82, y:3.2, name:'C'},
    ];
    const clock=s=>s<0?'09:59:'+(60+s):'10:00:0'+s;
    return () => {
      const cutoff=Number(readAt.value.slice(-2));
      const prior=rows.filter(r=>r.time<=0 && r.received<=cutoff).at(-1);
      const desc='경보는 10시 정각입니다. '+clock(cutoff)+'까지 수신한 기록 중 직전 온도는 '+
        prior.temp+'°C입니다. 관측별 시각과 선택 여부를 아래 표에 표시합니다.';
      const {width,label,line,dot,rect}=plot(root,202,desc);
      const x=t=>34+(t+5)*(width-62)/8;
      label(0,16,'● 측정',A,'start');
      label(70,16,'■ 수신',B,'start');
      label(width-1,16,'10시 정각 기준',FG,'end');
      line(x(-5),170,x(3),170);
      line(x(0),46,x(0),174,C,2,'4 3');
      label(x(0),38,'정지 경보',C);
      for(const t of [-5,-3,-1,0,1,3]) label(x(t),190,(t>0?'+':'')+t+'초');
      for(const [i,r] of rows.entries()){
        const y=62+i*43, active=r===prior;
        const muted='var(--dim)', show=r.received<=cutoff;
        label(4,y+4,r.name,active?A:FG,'start');
        line(x(r.time),y,x(r.received),y,active?A:muted,active?3:1.5,show?'':'3 3');
        dot(x(r.time),y,5,A);
        rect(x(r.received)-5,y-5,10,10,show?B:'var(--line)');
        label(x(r.time),y-11,r.temp+'°',active?A:FG);
      }
      grid(root,['행','측정','수신','판정'],rows.map(r=>[
        r.name,clock(r.time),clock(r.received),
        r.received>cutoff?'수신 전':r.time>0?'경보 뒤 측정':r===prior?'선택':'더 이른 측정'
      ]),[rows.indexOf(prior)]);
      return '정지 직전의 측정은 '+prior.name+'입니다. 온도 '+prior.temp+'°C, 진동 Y축 '+prior.y+
        ' mm/s입니다. '+(cutoff===0?'B는 1초 전에 측정했지만 아직 수신하지 못했습니다.':
        cutoff===2?'C를 먼저 받았지만 경보 후의 측정이므로 제외합니다.':
        '늦게 도착한 B를 추가하면 경보 전 마지막 측정이 바뀝니다.');
    };
  }

  const renderers={press,ranges,join,samples:sampled,rows:frame,buckets,license,timezone:zone,validate,txn:tx,nulls,hierarchy:tree,tie,retrieval:searchFlow};
  document.querySelectorAll('.lab[data-lab]').forEach(lab=>{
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
    let width;
    function draw(){
      const expanded=root.querySelector('details')?.open;
      root.replaceChildren();
      answer.textContent=paint();
      if(expanded&&root.querySelector('details'))root.querySelector('details').open=true;
      width=root.clientWidth;
    }
    controls.addEventListener('input',draw);
    draw();
    new ResizeObserver(()=>{if(width!==root.clientWidth)draw();}).observe(root);
  });
})();
