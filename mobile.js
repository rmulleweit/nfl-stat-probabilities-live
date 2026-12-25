// Use the existing inputs and event handlers in either layout.
;(()=>{
 const phone=matchMedia('(max-width:850px)')
 const el=id=>document.getElementById(id)
 const one=s=>document.querySelector(s)
 const bar=el('tabs')||el('props')
 function reveal(){
  const b=bar?.querySelector('.on,[aria-pressed=true]')
  if(!phone.matches||!b)return
  const pos=b.getBoundingClientRect().left-bar.getBoundingClientRect().left
  if(pos<0||pos+b.offsetWidth>bar.clientWidth)bar.scrollLeft+=pos-15
 }
 if(bar){
  const observer=new MutationObserver(reveal)
  observer.observe(bar,{childList:true,attributes:true,attributeFilter:['aria-pressed'],subtree:true})
 }
 const filters=one('.exploreFilters')
 if(filters){
  const button=document.createElement('button')
  button.id='filtersToggle';filters.id='filterPanel'
  button.setAttribute('aria-controls',filters.id)
  el('resetFilters').before(button)
  function label(){
   const n=['position','team','opponent','day','minimum'].filter(id=>!['','0'].includes(el(id).value)).length+Number(el('onlyFav').checked)
   button.setAttribute('aria-expanded',filters.classList.contains('expanded'))
   button.textContent=(filters.classList.contains('expanded')?'Done':'Filters')+(n?' ('+n+')':'')
  }
  button.onclick=()=>{filters.classList.toggle('expanded');label()}
  document.addEventListener('input',label)
  document.addEventListener('click',label)
  label()
 }
 const pair=el('pair')
 function rosters(){
  if(!pair)return
  pair.querySelectorAll('.roster').forEach(list=>{
   const card=list.parentElement
   if(card.querySelector('.rosterToggle'))return
   const b=document.createElement('button')
   b.className='rosterToggle'
   list.id=card.id+'List'
   b.setAttribute('aria-controls',list.id)
   const paint=()=>{
    const open=list.classList.contains('expanded')
    b.setAttribute('aria-expanded',open)
    b.textContent=(open?'Hide':'Show')+' '+list.firstElementChild.firstElementChild.textContent.split(' · ')[0]+' roster ('+(list.children.length-1)+') '+(open?'−':'+')
   }
   b.onclick=()=>{list.classList.toggle('expanded');paint()}
   new MutationObserver(paint).observe(list,{childList:true})
   list.before(b);paint()
  })
 }
 if(pair)new MutationObserver(rosters).observe(pair,{childList:true,subtree:true})
 const card=one('.lineCard'),metrics=el('metrics')
 let stats
 if(card){
  stats=document.createElement('details')
  stats.innerHTML='<summary>Player stats &amp; averages</summary>'
  stats.id='statsDrawer'
 }
 const schedule=el('schedulePanel')
 function layout(){
  if(card){
   if(phone.matches){
    one('.plot').before(card)
    one('.toolsGrid').before(stats)
    stats.append(metrics,el('bottom'))
   }else{
    el('tabs').before(metrics)
    one('.toolsGrid').append(card)
    card.append(el('bottom'))
    stats.remove()
   }
  }
  if(schedule){
   schedule.open=phone.matches
   const selected=one('#fixtures [aria-pressed=true]')
   if(selected&&phone.matches)el('fixtures').scrollLeft=selected.offsetLeft
  }
  reveal()
 }
 layout();rosters()
 phone.addEventListener('change',layout)
})()
