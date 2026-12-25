'use strict'
const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
Site.sync({})
const schedule=Object.values(D.schedule)
const events=new Map(D.events.map(e=>[e.id,e]))
const weeks=[...new Set(schedule.map(g=>g.week))].sort((a,b)=>a-b)
for(const w of weeks)$('week').add(new Option('Week '+w,w))
$('week').value=D.schedule[query.get('game')]?.week||D.events[0]?.week||weeks.at(-1)
$('date').textContent=D.year+' season'
$('asof').textContent='Updated '+D.stamp+' · Open a game to explore player props.'
let filter='All games'
function render(){
 const all=schedule.filter(g=>g.week===+$('week').value).map(g=>events.get(g.id)||g).sort((a,b)=>Number(!!a.score)-Number(!!b.score))
 const filters={'All games':()=>true,'Wind 15+ mph':g=>(g.conditions?.wind??g.wind)>=15,'Cold ≤35°F':g=>(g.conditions?.temp??g.temp??100)<=35,'Precipitation':g=>g.conditions?.precip>0||g.conditions?.snow>0,'Indoors':g=>Weather.weather(g).kind==='indoor'}
 $('wxFilters').replaceChildren()
 for(const [label,fn] of Object.entries(filters)){
  const button=document.createElement('button'),count=all.filter(fn).length
  button.textContent=label+' · '+count
  button.disabled=!count;button.setAttribute('aria-pressed',filter===label)
  button.onclick=()=>{filter=label;render()}
  $('wxFilters').append(button)
 }
 $('wxGames').replaceChildren()
 for(const g of all.filter(filters[filter])){
  const w=Weather.weather(g),f=g.conditions
  const link=document.createElement('a')
  const args=new URLSearchParams(query)
  args.set('game',g.id)
  link.href='Matchups.html?'+args
  const meta=g.date||new Date(g.day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+(g.score?' · Final':g.time?' · '+g.time+' ET':' · TBD')
  const metrics=[w.detail]
  if(f?.precip!=null)metrics.push(f.precip.toFixed(2)+' in precip')
  if(f?.snow>0)metrics.push(f.snow.toFixed(2)+' in snow')
  link.innerHTML='<div class=row><strong>'+g.away+' @ '+g.home+'</strong><span>'+meta+'</span></div><p>'+Weather.escape(g.venue||'Venue pending')+'</p><div class=wxline>'+Weather.icon(w.kind)+'<strong>'+w.title+'</strong>'+ (w.tags?.length?'<mark>'+w.tags.join(' · ')+'</mark>':'')+'</div><p>'+metrics.join(' · ')+'</p><div class=row><span>'+(f?.source||(g.score?'nflverse':'Schedule'))+'</span><span>Matchup ↗</span></div>'
  const title=link.querySelector('strong')
  title.insertAdjacentHTML('afterbegin',teamMark(g.away))
  title.insertAdjacentHTML('beforeend',teamMark(g.home))
  $('wxGames').append(link)
 }
}
$('week').onchange=()=>{filter='All games';render()};render()
