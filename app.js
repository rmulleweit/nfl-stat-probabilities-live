'use strict';
const $=id=>document.getElementById(id), P=D.players, ids=Object.keys(P).sort((a,b)=>P[a].name.localeCompare(P[b].name));
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const label=i=>esc(P[i].name)+' · '+P[i].team+' '+P[i].pos;
let id,p,stat,s,t,h,opponent;
const chance=(data,v)=>data.chance[Math.round(v*2)];
const fmt=displayChance;
function player(i){
 $('search').blur()
 if(D.directory){
  $('results').hidden=true
  $('search').value=''
  return Site.go(Site.route('Players',i))
 }
 if(!$('welcome').hidden){
  $('welcome').hidden=true
  $('dashboard').hidden=false
  document.body.classList.remove('searching')
  $('stamp').before($('find'))
  $('search').placeholder='Find a player or team'
 }
 club='';id=i;p=P[i];$('modal').close();$('results').hidden=true;$('search').value='';
 let e=D.games[p.team];
 opponent=e?(e.home===p.team?e.away:e.home):'';
 $('bio').innerHTML='<div class=identity>'+teamMark(p.team)+'<div><div class=nameLine><h1>'+esc(p.name)+'</h1><span>'+p.pos+(p.number!=null?' #'+p.number:'')+'</span></div><div class=byline>'+esc(D.teams[p.team])+'</div></div></div>'+
 (e?'<button onclick="matchups()"><span>'+(e.home===p.team?'vs':'at')+' '+esc(D.teams[opponent])+'</span>'+teamMark(opponent)+'<small>'+e.date+'</small></button>':'No upcoming game')
 $('portrait').replaceChildren(portrait(p));document.querySelector('.nameLine').append(Site.star(i))
 if(window.scrollY>60)window.scrollTo(0,0)
 $('notice').textContent=Weather.lag(p.team)||(p.missed?'Last recorded in Week '+p.missed+' · Check availability before interpreting this projection.':'');
 selectStat(Object.keys(p.stats).find(k=>p.stats[k].chance[2]>50)||Object.keys(p.stats)[0]);
}
function selectStat(k){
 stat=k;s=p.stats[k];

 $('tabs').innerHTML=Object.keys(p.stats).map(x=>'<button class="'+(x===k?'on':'')+'">'+x+'</button>').join('');
 for(let b of $('tabs').children)b.onclick=()=>selectStat(b.textContent);

 $('num').max=$('slider').max=(s.chance.length-1)/2;
 $('projection').innerHTML=s.proj+' <em>'+unit()+'</em>';metrics();bindStats();
 setupHistory();
 
 update(openingLine(s));
}
function update(v){
 t=Math.max(0,Math.min(+$('slider').max,Math.round(v*2)/2));
 $('slider').value=$('num').value=t;
 $('slider').setAttribute('aria-valuetext',t+' or more '+statLabel(stat))
 const saved=document.querySelector('.savedDate')
 $('weatherPanel').innerHTML=Weather.strip(D.games[p.team],stat,p,false,id,t);
 if(saved)$('weatherPanel').append(saved)
 let n=+$('period').value;
 h=n===100?s.history.filter(r=>r[0]===D.year):s.history.slice(-n);
 let count=h.filter(r=>r[3]>=t).length;
 
 $('hitlabel').textContent=n===100?'Season hit rate':'Last '+h.length+' hit rate';
 $('hit').innerHTML=count+'/'+h.length+' <em>('+Math.round(count/h.length*100)+'%)</em>';
 const initial=openingLine(s)
 $('lineSource').textContent='Revert to model projection'
 $('lineSource').hidden=t===initial
 const verb={'Anytime TD':'score','Passing TDs':'throw','Rushing TDs':'run for','Receiving TDs':'catch'}
 $('question').textContent=isTD(stat)?'Will '+p.name+' '+verb[stat]+' '+Math.ceil(t)+'+ TDs?':'Will '+p.name+' have '+t+'+ '+statLabel(stat)+'?'
 if(stat==='Anytime TD')$('question').textContent='Will '+p.name+' score '+(Math.ceil(t)===1?'a TD':Math.ceil(t)+'+ TDs')+' rushing or receiving?'
 $('curveTitle').textContent=stat+' — Probability curve'
 $('recent').querySelector('h3').textContent=(n===100?'Season':'Last '+h.length+' games')+' — '+statLabel(stat)
 $('more').querySelector('summary').textContent=stat+' — Threshold table'
 $('lineHelp').textContent=isTD(stat)&&!Number.isInteger(t)
  ?'A '+t+' line needs '+Math.ceil(t)+' or more '+statLabel(stat)
  :'Chance of at least '+t+' '+statLabel(stat)
 if(stat==='Anytime TD'&&t===1)$('lineHelp').textContent='Scores at least one rushing or receiving touchdown'
 $('slider').style.setProperty('--pos',100*t/$('slider').max+'%')
 
 $('pct').textContent=fmt(chance(s,t));
 $('legend').textContent='– –  '+t+' '+(t===1&&isTD(stat)?'TD':unit())
 $('hint').textContent='Select a game for details'
 $('bars').setAttribute('aria-label',stat+' in the last '+h.length+' games')
 panels()
 drawCurve(t);bars();historyView()
 Site.motion($('bars'),h);Site.motion($('curve'),[id,stat])
 Site.sync({id,prop:stat,line:t,period:n})
}
function txt(x,y,a){return '<text x="'+x+'" y="'+y+'" text-anchor="middle">'+a+'</text>'}
function line(x,y,u,v,dash=false){return '<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+(dash?'#bec9d6':'#2c333c')+'" '+(dash?'stroke-dasharray="5 4"':'')+'/>'}
let curveCache
function drawCurve(v){
 let max=+$('slider').max,X=a=>52+360*a/max,Y=a=>188-1.7*chance(s,a),path='',grid='';
 for(let i=0;i<=10;i++)grid+=line(52,188-i*17,412,188-i*17)+txt(32,191-i*17,i*10+'%');
 const ticks=isTD(stat)?max:5
 for(let i=0;i<=ticks;i++){
  const label=i*max/ticks
  grid+=line(X(label),18,X(label),188)+txt(X(label)-(i===ticks?4:0),201,label)
 }
 grid+=txt(227,216,stat);
 if(curveCache?.series!==s){
  if(isTD(stat)){
   path='M'+X(0)+' '+Y(0)
   for(let a=1;a<=max;a++)path+='V'+Y(a)+'H'+X(a)
  }else for(let a=0;a<=max;a+=.5)path+=(a?'L':'M')+X(a)+' '+Y(a)
  curveCache={series:s,path}
 }
 path=curveCache.path
 $('curve').innerHTML='<defs><linearGradient id="blue" x2="0" y2="1"><stop stop-color="#078cff"/><stop offset="1" stop-color="#005bff" stop-opacity=".06"/></linearGradient></defs>'+grid+'<path d="'+path+'L412 188H52Z" fill="url(#blue)" opacity=".53"/><path d="'+path+'" stroke="#31baff" stroke-width="2.3" fill="none"/>'+line(52,Y(v),X(v),Y(v),true)+line(X(v),Y(v),X(v),188,true)+tooltip(X(v),Y(v),v)+'<circle cx="'+X(v)+'" cy="'+Y(v)+'" r="6" fill="white"/>';
 $('cursor').textContent=v+'+ · '+fmt(chance(s,v));
}
function bars(){
 let vals=h.map(r=>r[3]),max=scaleFor(h,t)[1],min=Math.min(0,...vals),Y=a=>185-151*(a-min)/(max-min),w=374/h.length;
 $('bars').innerHTML=Array.from({length:6},(_,i)=>{let a=max*i/5;return line(42,Y(a),416,Y(a))+txt(26,Y(a)+3,a)}).join('')+'<text transform="translate(9 130) rotate(-90)">'+stat+'</text>'+h.map(([y,n,o,a],i)=>{
 let x=42+w*(i+.5),r=D.outcomes[y+'-'+n+'-'+o]||[];
 return '<g tabindex="0" role="button" aria-label="'+y+' week '+n+' '+o+' '+a+'"><rect x="'+(x-w*.39)+'" y="'+Y(Math.max(a,0))+'" width="'+w*.78+'" height="'+Math.max(2,Math.abs(Y(a)-Y(0)))+'" rx="3" fill="'+(a>=t?'#259cff':'#235687')+'"/>'+ (h.length<=10?txt(x,Y(Math.max(a,0))-(Math.abs(Y(a)-7-Y(t))<7?16:7),a)+Site.badge(o,x,187,20)+txt(x,217,(r[1]||'')+o)+txt(x,231,r[2]||''):Site.badge(o,x,189,17)+txt(x,219,i+1))+'</g>'
 }).join('')+line(42,Y(t),416,Y(t),true);
 $('bars').querySelectorAll('g').forEach((g,i)=>g.onmouseenter=g.onclick=g.onfocus=()=>{
 let [y,n,o,a]=h[i];$('hint').textContent=y+' W'+n+(D.outcomes[y+'-'+n+'-'+o]?.[1]?' at ':' vs ')+o+' · '+a+' '+statLabel(stat)+' · '+(a>=t?'Hit':'Miss')
 });
}
$('curve').onpointermove=e=>{if(e.pointerType==='touch')return;let matrix=$("curve").getScreenCTM();if(!matrix)return;let x=(e.clientX-matrix.e)/matrix.a;
 let v=Math.min(+$('slider').max,Math.max(0,Math.round((x-52)/360*$('slider').max*2)/2));
 if(e.buttons===1){if(v!==t)update(v)}else drawCurve(v)};
$('curve').onclick=e=>$('curve').onpointermove({clientX:e.clientX,buttons:1});
$('curve').onpointerleave=()=>drawCurve(t);
$('slider').oninput=e=>update(+e.target.value);
$('num').onchange=e=>update(e.target.value===''?t:+e.target.value);
$('period').onchange=()=>update(t);
function normalizeName(x){return x.toLowerCase().replace(/[^a-z0-9]/g,'')}
function choices(list){return list.map(i=>'<button onclick="player(\''+i+'\')"><img loading="lazy" src="assets/'+i+'.png" alt="" onerror="this.hidden=true">'+label(i)+teamMark(P[i].team)+'</button>').join('')}
$('search').oninput=$('search').onfocus=()=>{
 let q=normalizeName($('search').value);
 if(!q){$('results').replaceChildren();$('results').hidden=true;return}
 $('results').hidden=false;$('results').scrollTop=0;$('results').innerHTML=choices(ids.filter(i=>normalizeName(P[i].name+' '+P[i].team+' '+P[i].pos+' '+D.teams[P[i].team]).includes(q)).sort((a,b)=>Number(!!P[a].missed)-Number(!!P[b].missed)||P[b].extra.length-P[a].extra.length).slice(0,35))||'No players found';
};
$('search').onkeydown=e=>{
 const items=Array.from($('results').children)
 const i=items.findIndex(b=>b.classList.contains('selected'))
 if(e.key==='Escape')$('results').hidden=true
 if(e.key==='Enter'&&!$('results').hidden)items[Math.max(i,0)]?.click()
 if(['ArrowDown','ArrowUp'].includes(e.key)&&items.length){
  e.preventDefault();$('results').hidden=false
  const j=e.key==='ArrowDown'?(i+1)%items.length:(i<=0?items.length-1:i-1)
  items.forEach((b,k)=>b.classList.toggle('selected',k===j))
  items[j].scrollIntoView({block:'nearest'})
 }
}
document.addEventListener('click',e=>{if(!$('find').contains(e.target))$('results').hidden=true});
function show(html){$('content').innerHTML=html;$('modal').showModal();$('modal').scrollTop=0}
function matchups(){Site.go(Site.route('Matchups'))}
function compare(){Site.go(Site.route('Compare'))}
$('foot').textContent='nflverse · '+D.year+' through Week '+D.week+' · Snapshot '+D.stamp+(offlineDemo?' · Saved for offline viewing.':' · Run Refresh.command for updates.')+' Projections assume participation. Research only.';
let club='',filtered=false;
const query=new URLSearchParams(location.search);
init()
if(ids.includes(query.get('id'))){
 player(query.get('id'))
 if(Object.hasOwn(p.stats,query.get('prop')))selectStat(query.get('prop'))
 if(query.has('line')&&Number.isFinite(+query.get('line')))update(+query.get('line'))
 if(['#history','#defense'].includes(location.hash))requestAnimationFrame(()=>$(location.hash.slice(1)).scrollIntoView())
}else{
 $('seasonInfo').textContent=D.year+' season · Stats through Week '+D.week
 $('searchHome').append($('find'))
 $('search').value=''
 $('results').hidden=true
}

function unit(){return isTD(stat)?'TDs':stat.includes('yards')?'yards':statLabel(stat)}
function tooltip(x,y,v){
 let a=x>300?x-102:x+8,b=y<60?y+7:y-43;
 return '<g transform="translate('+a+' '+b+')"><rect width="96" height="36" rx="4" stroke="#27aaff" fill="#07121c"/>'+txt(48,14,'≥ '+v+' '+(v===1&&isTD(stat)?'TD':unit()))+txt(48,28,'P = '+fmt(chance(s,v)))+'</g>'
}
function mean(a){return a.reduce((z,x)=>z+x,0)/a.length}
function metrics(){
 let games=k=>p.stats[k]?.history.filter(r=>r[0]===D.year).map(r=>r[3])||[],extra=i=>p.extra.map(r=>r[i]),pass=games('Passing yards'),rush=games('Rushing yards'),rec=games('Receiving yards'),att=extra(0);
 let rows=p.pos==='QB'?[['Pass Yds/G',pass],['Comp %',games('Completions').map((a,i)=>att[i]?100*a/att[i]:0), (100*mean(games('Completions'))/mean(att)||0).toFixed(1)+'%'],['Pass TD/G',extra(1)],['INT/G',extra(2)],['Rush Yds/G',rush]]:[['Rec Yds/G',rec],['Rec/G',games('Receptions')],['Targets/G',extra(3)],['Rec TD/G',extra(4)],rush.length?['Rush Yds/G',rush]:['Last 5 Yds',rec.slice(-5)]];
 if(stat==='Rushing TDs')rows[2]=['Rush TD/G',extra(5)]
 rows.unshift(['Proj '+stat.replace('Passing TDs','Pass TDs').replace('Receiving TDs','Rec TDs').replace('Rushing TDs','Rush TDs').replace('Passing yards','Pass Yds').replace('Receiving yards','Rec Yds').replace('Rushing yards','Rush Yds'),[],s.proj]);
 $('metrics').innerHTML=rows.map(([k,a,v])=>{
 let vals=a.slice(-10),lo=Math.min(...vals),hi=Math.max(...vals);
 let points=vals.map((x,i)=>i*80/(vals.length-1||1)+','+(21-17*(x-lo)/(hi-lo||1))).join(' ');
 return '<div>'+k+'<strong>'+(v??(a.length?mean(a).toFixed(1):'—'))+(vals.length?'<svg viewBox="0 0 80 25"><polyline points="'+points+'" fill="none" stroke="#28aaff" stroke-width="3"/></svg>':'')+'</strong></div>'
 }).join('')
}
function bindStats(){
 const jumps={'Pass TD/G':'Passing TDs','Rush TD/G':'Rushing TDs','Rec TD/G':'Receiving TDs','Pass Yds/G':'Passing yards','Rush Yds/G':'Rushing yards','Rec Yds/G':'Receiving yards','Rec/G':'Receptions','Comp %':'Completions'}
 for(const cell of $('metrics').children){
  const key=jumps[cell.firstChild.textContent]
  if(!p.stats[key])continue
  cell.className='statJump';cell.tabIndex=0;cell.role='button';cell.title='View '+key.toLowerCase()
  cell.onclick=()=>selectStat(key)
  cell.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();selectStat(key)}}
 }
}
function panels(){
 let m=+$('slider').max,step=stat==='Passing yards'?25:stat.includes('yards')?10:stat==='Completions'?2:1;
 let lines=nearbyLines(t,step,m,6,isTD(stat)&&t>=1?1:0);
 $('thresholds').innerHTML='<div><span>Line</span><span>Probability</span><span>Projection minus line</span></div>'+lines.map(l=>{
 let v=chance(s,l),diff=+(s.proj-l).toFixed(isTD(stat)?2:1);
 return '<button onclick="update('+l+')" class="'+(l===t?'active':'')+'"><span>≥ '+l+'</span><span>'+fmt(v)+'</span><span><i style="--v:'+v+'%"></i>'+(diff>0?'+':'')+diff+'</span></button>'
 }).join('');

 $('bottom').innerHTML='<div>Current line<b>'+t+'</b></div><div>Recent average<b>'+mean(h.map(r=>r[3])).toFixed(1)+'</b></div><div>Season average<b>'+mean(s.history.filter(r=>r[0]===D.year).map(r=>r[3])).toFixed(1)+'</b></div>';
}
$('more').ontoggle=panels

function explain(){
 const a=s.trace,c=D.settings?.[stat]
 if(!a||!c)return info()
 const td=a.method==='poisson',rate=chance(s,t),hits=td?0:Math.round(rate*a.sample/100)
 const actual=h.filter(row=>row[3]>=t).length
 const change=x=>Math.abs(x-1)<0.0005?'No change':(x>1?'+':'')+((x-1)*100).toFixed(1)+'%'
 const game=D.games[p.team]
 const adjustments=[]
 if(game&&c.adjust.includes('home'))adjustments.push([game.home===p.team?'Home game':'Away game',change(a.venue)])
 if(game&&c.adjust.includes('weather'))adjustments.push([Weather.description(game),game.weather==='unknown'?'Unavailable':change(a.weather)])
 if(a.defense!=null){
  adjustments.push(['Before defense',a.beforeDefense.toFixed(2)],[a.opponent+' defense',change(a.defense)])
 }
 const rows=[['Weighted baseline',a.base.toFixed(td?2:1)],...adjustments,...(td?[]:[['Adjusted baseline',a.adjusted.toFixed(1)]]),[td?'Expected TDs':'Projected median',s.proj]]
 if(td){
  const need=Math.ceil(t)
  show('<div class="explanation"><h2>'+esc(p.name)+' · '+stat+'</h2>'+
   '<p class="fraction"><b>'+fmt(rate)+'</b> Chance of at least '+need+' touchdown'+(need===1?'':'s')+'</p>'+
   (stat==='Anytime TD'?'<p>Rushing and receiving TDs are added for each game before fitting the model. A player who scores both counts as one hit at 1+. Passing and return TDs are excluded.</p>':'')+
   '<p>The projection is an average per game. The Poisson model uses that average to estimate the chance of each whole touchdown count.</p>'+
   '<dl>'+rows.map(([key,val])=>'<div><dt>'+key+'</dt><dd>'+val+'</dd></div>').join('')+'</dl>'+
   (a.defense!=null?'<p>'+a.opponent+' is compared with the league on '+(stat==='Passing TDs'?'passing TDs allowed to quarterbacks':'rushing and receiving TDs allowed to all positions')+'. The model accounts for the offenses faced and gives less weight to short histories. The adjustment is capped at 15%.</p>':c.defense?'<p>Defense requires a scheduled regular-season opponent and three recorded player games.</p>':'')+
   '<p>The baseline uses '+a.games+' recorded games. A game '+c.half_life+' appearances back carries half the weight of the latest one. The '+p.pos+' average adds the weight of '+c.prior_games+' game'+(c.prior_games===1?'':'s')+'.</p>'+
   '<h3>Recent results</h3><p>'+esc(p.name)+' reached this line in '+actual+' of the last '+h.length+' games.</p>'+
   '<p class="methodNote">A 0.5+ line and a 1+ line both require one touchdown. This estimate assumes participation and a constant scoring rate. It includes available game weather and excludes injuries.</p></div>')
  return
 }
 show('<div class="explanation"><h2>'+esc(p.name)+' · '+t+'+ '+statLabel(stat)+'</h2>'+
 '<p class="fraction"><b>'+fmt(rate)+'</b> '+hits.toLocaleString()+' of '+a.sample.toLocaleString()+' comparable performances</p>'+
 '<p>The model groups '+p.pos+' performances by expected production. For each game, it divides the actual result by the pregame estimate. Applied to the selected game’s baseline, '+hits.toLocaleString()+' of those ratios reach the selected line.</p>'+
 '<h3>How the baseline is built</h3><p>Recent games count more. A game '+c.half_life+' appearances back gets half the weight of the latest one. The position average adds the weight of '+c.prior_games+' game'+(c.prior_games===1?'':'s')+'.</p>'+
 '<dl>'+rows.map(([key,val])=>'<div><dt>'+key+'</dt><dd>'+val+'</dd></div>').join('')+'</dl>'+
 '<p>The projection uses the middle historical ratio. Changing the line changes the probability, not the projection.</p>'+
 '<h3>Recent results</h3><p>'+esc(p.name)+' reached this line in '+actual+' of the last '+h.length+' recorded games. That hit rate describes one player’s history. The forecast also draws on other players at the same position.</p>'+
 '<p class="methodNote">Comparison group: 2021–'+(D.year-1)+'. Assumes participation. Injuries and opposing defense are not modeled. The curve is an empirical estimate, including for half lines.</p></div>')
 $('modal').scrollTop=0
}
function info(){show('<h2>Data & model</h2>'+esc($('foot').textContent)+'<p>The model uses weighted game history and position averages. Touchdown chances use a Poisson distribution. Other props use historical performance ratios. The slider changes the line you want to test. Model weights stay fixed.</p>')}
function init(){
 $('stamp').textContent='Stats through W'+D.week
 if(['5','10','20','100'].includes(query.get('period')))$('period').value=query.get('period')
}
function setupHistory(){
 club=club||opponent||s.history.at(-1)[2]
 filtered=false
 const teams=[...new Set([club,...s.history.map(r=>r[2]).reverse(),...Object.keys(D.teams).sort()])]
 $('clubs').innerHTML=teams.map(o=>'<button title="'+esc(D.teams[o])+'" data-code="'+o+'">'+teamMark(o)+o+(o===opponent?' · Next':'')+'</button>').join('')
 for(const btn of $('clubs').children)btn.onclick=()=>{club=btn.dataset.code;$('changeClub').click();historyView()}
 $('clubs').hidden=true
 $('changeClub').textContent='Change opponent'
 $('changeClub').onclick=()=>{
  $('clubs').hidden=!$('clubs').hidden
  $('changeClub').textContent=$('clubs').hidden?'Change opponent':'Done'
 }
 $('clubs').scrollLeft=0
 $('filterLog').onclick=()=>{filtered=!filtered;historyView()}
}
function gameLink(y,n,o){
 const title=y+' W'+n+' · '+o
 if(y!==D.year)return title
 const g=Object.values(D.schedule).find(g=>g.week===n&&(g.home===o||g.away===o))
 if(!g)return title
 const query=new URLSearchParams({game:g.id,player:id,prop:stat,line:t})
 return '<a style="color:var(--blue)" href="Matchups.html?'+query+'">'+title+' ↗</a>'
}
function historyView(){
 const a=s.history.filter(r=>r[2]===club),m=record(a,t)
 $('vsTitle').innerHTML=teamMark(club)+'Against the '+esc(D.teams[club])
 if(club!==p.team){
  const link=document.createElement('a')
  link.href='Matchups.html?'+new URLSearchParams({team:p.team,vs:club,player:id,prop:stat,line:t})
  link.textContent='Matchup ↗'
  link.style.cssText='color:var(--blue);margin-left:14px;font-size:.8em'
  $('vsTitle').append(link)
 }
 for(const btn of $('clubs').children)btn.setAttribute('aria-pressed',btn.dataset.code===club)
 gameChart($('vsChart'),a,t,scaleFor(a,t),$('vsTip'),true)
 $('vsMetrics').innerHTML='<div>Meetings<b>'+a.length+'</b></div><div>Average<b>'+m.avg+'</b></div><div>'+t+'+ hit rate<b>'+(a.length?m.rate+'%':'—')+'</b></div>'
 const home=r=>D.outcomes[r.slice(0,3).join('-')]?.[1]
 $('splits').innerHTML=[['vs '+club,a],['All games',s.history],['Home',s.history.filter(r=>home(r)==='')],['Away',s.history.filter(r=>home(r)==='@')]].map(([name,rows])=>{
 const r=record(rows,t)
 return '<div class="split"><span>'+name+'</span><i style="--v:'+r.rate+'%"></i><span>'+r.hits+'/'+rows.length+'</span><strong>'+(rows.length?r.rate+'%':'—')+'</strong></div>'
 }).join('')+(a.length<5?'<p class="muted">Limited matchup history. Opponent splits do not change the forecast.</p>':'')
 $('meetings').innerHTML=a.length?'<h3>Games against '+esc(D.teams[club])+' · '+statLabel(stat)+'</h3>'+a.slice().reverse().map(([y,n,o,v])=>'<div class="meeting"><span>'+gameLink(y,n,o)+'</span><span>'+v+' '+unit()+'</span><span class="'+(v>=t?'made':'')+'">'+(v>=t?'Hit':'Miss')+' · '+(v>=t?'+':'')+(v-t)+'</span></div>').join(''):''
 $('filterLog').textContent=filtered?'Show all games':'Only vs '+club
 Defense.panel($('defense'),club,stat,p.pos)
 const defense=Defense.league(stat,p.pos).byTeam[club]
 $('defenseJump').textContent=club+' defense vs '+p.pos+(defense?' · #'+defense.rank:'')+' ↓'
 $('defenseJump').title='Season rank for '+Defense.label(stat).toLowerCase()+' allowed to '+p.pos+'s'
 $('defenseJump').onclick=()=>$('defense').scrollIntoView({block:'start'})
 if(!$('gamesLog').open)return
 $('log').innerHTML=(filtered?a:s.history).slice().reverse().map(([y,n,o,v])=>'<div class=row><span>'+gameLink(y,n,o)+'</span><span>'+v+' '+statLabel(stat)+' · '+(v>=t?'Hit':'Miss')+'</span></div>').join('')||'No games recorded.'
}

$('gamesLog').ontoggle=()=>{if($('gamesLog').open)historyView()}
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!$('modal').open&&!['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)){
  e.preventDefault();$('search').focus();$('search').select()
 }
})
$('search').setAttribute('aria-keyshortcuts','/')
$('search').placeholder=p?'Find a player or team':'Search players or teams';$('search').title='Press / to search'
