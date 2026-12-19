// Interactive readings use the same timestamp offsets and units as the downloadable fixtures.
for (const host of document.querySelectorAll('figure[data-sector-view]')) {
  const model = JSON.parse(host.dataset.input);
  const {id, rows, start, unit} = model;
  const t = JSON.parse(host.dataset.labels);
  const el = selector => host.querySelector(selector);
  const plot = el('.sector-plot'), tools = el('.sector-tools'), output = el('.sector-results');
  const slider = el('.sector-cursor input');
  const clock = offset => new Date(start + offset).toISOString().slice(11, 19);
  const maxIndex = rows.reduce((m, r, i) => r[1] > rows[m][1] ? i : m, 0);
  let index = id==='finance' ? 0 : maxIndex, interval = 1, limit = model.threshold, joint = 1, timer;
  const sum = a => a.reduce((n, v) => n + v, 0);
  const mean = a => sum(a) / a.length;
  const fmt = (v, digits=2) => Number(v.toFixed(digits)).toString();
  const put = (parent, tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  };
  const field = (name, value, wide=false) => {
    const wrap = put(output, 'div');
    if (wide) wrap.className='wide';
    put(wrap, 'dt', name);
    put(wrap, 'dd', value);
  };
  function choose(label, options, selected, set) {
    const group=put(tools,'label',label);
    const select=put(group,'select');
    for (const [key, name] of options) select.add(new Option(name, key));
    select.value=selected;
    select.addEventListener('change',()=>{set(Number(select.value));render()});
  }
  if (id==='manufacturing' || id==='energy' || id==='finance') {
    interval = id==='manufacturing'?4:1;
    const lengths = id==='manufacturing'?[1,2,4,8]:id==='finance'?[1,2,3]:[1,2,4,7];
    choose(t.Window, lengths.map(n=>[n,n+' '+(id==='manufacturing'?t.Seconds:t.Minutes)]),interval,n=>interval=n);
  }
  if (id==='it') {
    // Offset index is the first reading in the selected view.
    interval=8;
    choose(t.Window,[[8,'0–7 '+t.Seconds],[0,'0–3 '+t.Seconds],[4,'4–7 '+t.Seconds]],8,n=>{
      interval=n;
      if (n!==8 && (index<n || index>=n+4)) index=n;
    });
    const group=put(tools,'label',t.Threshold);
    const input=put(group,'input');
    Object.assign(input,{type:'range',min:0,max:100,step:1,value:limit});
    const threshold=put(group,'output',limit+'%');
    input.addEventListener('input',()=>{limit=Number(input.value);threshold.textContent=limit+'%';render()});
  }
  let play;
  function stop() {
    clearInterval(timer);
    timer=undefined;
    if (play) play.textContent=t.Play;
  }
  if (id==='robotics' || id==='mobility') {
    if(id==='robotics') choose(t.Angle,[[1,'J1'],[2,'J2']],1,n=>joint=n);
    play=put(tools,'button',t.Play);
    play.type='button';
    play.addEventListener('click',()=>{
      if (timer) return stop();
      index=0;
      play.textContent=t.Pause;
      render();
      timer=setInterval(()=>{
        index++;
        render();
        if (index===rows.length-1) stop();
      },800);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    window.addEventListener('pagehide',stop);
  }

  const ink='var(--brand)', contrast='var(--c)', blue='var(--b)', grid='var(--line)';
  let bounds;
  function draw() {
    const w=plot.clientWidth;
    if (!w) return;
    const h=w<440?214:256, bottom=h-32, wide=w>545;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox',[0,0,w,h].join(' '));
    svg.setAttribute('aria-hidden','true');
    function add(type, attrs, text) {
      const n=document.createElementNS(svg.namespaceURI,type);
      for (const [key,value] of Object.entries(attrs)) n.setAttribute(key,value);
      if (text!==undefined) n.textContent=text;
      svg.append(n);
      return n;
    }
    const line=(x1,y1,x2,y2,stroke=grid,width=1,dash='none')=>add('line',{x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-dasharray':dash});
    const dot=(cx,cy,r,fill)=>add('circle',{cx,cy,r,fill});
    const text=(x,y,label,align='middle')=>add('text',{x,y,'text-anchor':align},label);
    const selected=rows[index];
    const offset=selected[0];
    const scale=id==='manufacturing'?1000:60000;
    const bucket=ms=>Math.floor(ms/(interval*scale));
    const vals=rows.map(r=>r[joint]);
    const from=id==='it'&&interval!==8?interval:0;
    const to=id==='it'&&interval!==8?interval+3:rows.length-1;
    const inset=(id==='robotics'||id==='mobility')&&wide;
    const left=38, right=inset?w*.67:w-27;
    const top=32;
    const x=ms=>left+(ms-rows[from][0])*(right-left)/(rows[to][0]-rows[from][0]);
    const low=id==='finance'?96:0;
    const high={finance:110,it:100,manufacturing:8,robotics:90,energy:12,mobility:60}[id];
    const y=value=>bottom-(value-low)*(bottom-top)/(high-low);
    text(4,16,id==='robotics'?'J'+joint+' (°)':unit,'start');
    text(w-2,16,clock(offset)+' UTC','end').setAttribute('class','readout');
    for(let n=0;n<=4;n++) {
      const v=low+n*(high-low)/4;
      line(left,y(v),right,y(v));
      text(left-6,y(v)+4,fmt(v),'end');
    }
    const activeWindow=['finance','energy','manufacturing'].includes(id)
      ? rows.filter(r=>bucket(r[0])===bucket(offset)) : [];
    if (id==='finance') {
      const bars=[];
      for(const row of rows)(bars[bucket(row[0])]??=[]).push(row);
      const bw=(right-left)/bars.length;
      const bx=j=>left+bw*(j+0.5);
      bounds={from,to,centers:rows.map(r=>bx(bucket(r[0])))};
      const weighted=group=>{
        const volume=sum(group.map(r=>r[2]));
        return volume?sum(group.map(r=>r[1]*r[2]))/volume:null;
      };
      bars.forEach((bar,j)=>{
        const values=bar.map(r=>r[1]),open=values[0],close=values.at(-1);
        const color=close>=open?ink:contrast;
        if(j===bucket(offset)) add('rect',{x:bx(j)-bw*.46,y:top,width:bw*.92,height:bottom-top,fill:ink,opacity:.08});
        line(bx(j),y(Math.min(...values)),bx(j),y(Math.max(...values)),color,2);
        const width=Math.min(48,bw*.46);
        add('rect',{x:bx(j)-width/2,y:y(Math.max(open,close)),width,height:Math.max(1.5,Math.abs(y(open)-y(close))),
          fill:close>=open?'var(--paper)':color,stroke:color,'stroke-width':2});
        const price=weighted(bar);
        if(price!==null)line(bx(j)-width*.85,y(price),bx(j)+width*.85,y(price),blue,2.5,'4 3');
        text(bx(j),h-10,clock(j*interval*60000).slice(0,5));
      });
      const prices=activeWindow.map(r=>r[1]);
      field(t.Bars,[prices[0],Math.max(...prices),Math.min(...prices),prices.at(-1)].join(' · '),true);
      field(t.Price+' · #'+selected[3],selected[1]+' '+unit);
      field(t.Volume,sum(activeWindow.map(r=>r[2])));
      const vwap=weighted(activeWindow);
      field('VWAP',vwap===null?'—':fmt(vwap,4));
      field('MA3 · #'+selected[3],fmt(mean(vals.slice(Math.max(0,index-2),index+1)),4));
    } else {
      bounds={from,to,centers:rows.map(r=>x(r[0]))};
      const step=(right-left)/(rows[to][0]/scale-rows[from][0]/scale);
      if (id==='manufacturing'||id==='energy') {
        const base=bucket(offset)*interval;
        const a=Math.max(x((base-.5)*scale),left-10),b=Math.min(x((base+interval-.5)*scale),right+10);
        const avg=mean(activeWindow.map(r=>r[1]));
        add('rect',{x:a,y:top,width:b-a,height:bottom-top,fill:ink,opacity:.1});
        line(a,y(avg),b,y(avg),contrast,2,'5 4');
      }
      if(id==='it')line(left,y(limit),right,y(limit),contrast,2,'5 4');
      line(x(offset),top,x(offset),bottom,'var(--dim)',1.2,'3 5');
      for(let j=from;j<=to;j++) {
        const px=x(rows[j][0]),py=y(vals[j]);
        const gap=id==='energy' && j>0 && rows[j][0]-rows[j-1][0]>60000;
        if(gap) {
          text(px-step,bottom-12,'—');
          line(px-step,top,px-step,bottom,'var(--dim)',1,'2 4');
        } else if (j>from) line(x(rows[j-1][0]),y(vals[j-1]),px,py,ink,2.4);
        dot(px,py,3.6,id==='it'&&vals[j]>=limit?contrast:ink);
        if (j===from || j===to || (j===Math.floor((to+from)/2) && right-left>180)) {
          const time=clock(rows[j][0]);
          text(px,h-10,id==='energy'?time.slice(0,5):time.slice(3));
        }
      }
      dot(x(offset),y(vals[index]),7.2,ink);
      dot(x(offset),y(vals[index]),3.6,'var(--paper)');
      field(id==='robotics'?'J'+joint:t.Raw,selected[joint]+' '+unit);
      if(id==='manufacturing') {
        field(t.Previous,index?fmt(selected[1]-rows[index-1][1]):'—');
        field(t.Average,fmt(mean(activeWindow.map(r=>r[1])),3));
      } else if(id==='it') {
        const shown=rows.slice(from,to+1);
        field(t.Samples,shown.filter(r=>r[1]>=limit).length+' / '+shown.length);
        field(t.Errors,fmt(100*shown.filter(r=>r[6]>=500).length/shown.length)+'%');
        field(t.Latency,selected[5]+' ms');field('HTTP',selected[6]);field('RAM',selected[2]+'%');
      } else if(id==='energy') {
        const minutes=Math.min(interval,7-bucket(offset)*interval);
        field(t.Energy,fmt(sum(activeWindow.map(r=>r[1]))/60,3)+' kWh');
        field(t.Gaps,minutes-activeWindow.length);
        field(t.Average,fmt(mean(activeWindow.map(r=>r[1])))+' kW');
        field(t.Counter,selected[4]);field(t.Power,selected[2]+' V · '+selected[3]+' A');
      } else if(id==='mobility'){
        field(t.Distance,selected[6]+' m');
        field(t.Motion,selected[4]+' m/s² · '+selected[5]+' °/s');
        field('GPS',selected[2]+', '+selected[3],true);
      } else if(id==='robotics'){
        field(t.Torque,selected[4]);field(t.Velocity,selected[3]);
        field(t.Cycle,selected[5]+' · '+selected[6],true);
      }
      if(id==='robotics'||id==='mobility') {
        const size=inset?Math.min(w*.26,198):156, cx=inset?(right+w)/2:w/2,cy=inset?h/2:h+size/2;
        if(!inset)svg.setAttribute('viewBox',[0,0,w,h+size+5].join(' '));
        add('rect',{x:cx-size/2,y:cy-size/2,width:size,height:size,rx:10,fill:'var(--wash)',stroke:grid});
        if(id==='mobility') {
          const pos=r=>[cx+size*((r[3]-127.01)/.00315*.794-.285),cy+size*(.39-(r[2]-37.5)/.00315*.78)];
          add('polyline',{points:rows.map(r=>pos(r).join(',')).join(' '),fill:'none',stroke:blue,'stroke-width':3});
          rows.forEach(r=>dot(...pos(r),3,blue));
          dot(...pos(selected),7,contrast);dot(...pos(selected),2.5,'var(--paper)');
        } else {
          const arm=(a,b,angle,len)=>[a+len*Math.cos(angle*Math.PI/180),b-len*Math.sin(angle*Math.PI/180)];
          const base=[cx-size*.12,cy+size*.28],knee=arm(...base,selected[1],size*.31);
          const tip=arm(...knee,selected[1]+selected[2],size*.25);
          line(base[0]-14,base[1]+9,base[0]+14,base[1]+9,blue,5);
          line(...base,...knee,blue,9);line(...knee,...tip,ink,7);
          dot(...base,7,blue);dot(...knee,6,contrast);dot(...tip,5,ink);
        }
      }
    }
    plot.replaceChildren(svg);
  }
  function render(){
    slider.min=id==='it'&&interval!==8?interval:0;
    slider.max=id==='it'&&interval!==8?interval+3:rows.length-1;
    slider.value=index;
    slider.setAttribute('aria-valuetext','#'+(index+1)+' · '+clock(rows[index][0])+' UTC · '+rows[index][joint]+' '+unit);
    el('.sector-cursor output').textContent='#'+(index+1)+' · '+clock(rows[index][0])+' UTC';
    host.querySelectorAll('tbody tr').forEach((r,i)=>r.classList.toggle('is-current',i===index));
    output.replaceChildren();
    draw();
  }
  slider.addEventListener('input',()=>{stop();index=Number(slider.value);render()});
  plot.addEventListener('click',e=>{
    if(!bounds)return;
    const x=e.clientX-plot.getBoundingClientRect().left;
    if(id==='mobility'||id==='robotics') {
      const y=e.clientY-plot.getBoundingClientRect().top;
      if(x>bounds.centers.at(-1)+16 || y>(plot.clientWidth<440?214:256)) return;
    }
    let distance=Infinity;
    for(let j=bounds.from;j<=bounds.to;j++){
      const delta=Math.abs(bounds.centers[j]-x);
      if(delta<distance){distance=delta;index=j;}
    }
    stop();render();
  });
  host.querySelector('details').open=false;
  el('[data-plot-ui]').hidden=false;
  render();
  let width=plot.clientWidth;
  new ResizeObserver(()=>{if (width!==plot.clientWidth){width=plot.clientWidth;render()}}).observe(plot);
  host.dataset.ready='true';
}
