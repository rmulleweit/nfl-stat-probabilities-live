'use strict'
const Site=(()=>{
 const by=id=>document.getElementById(id),all=s=>document.querySelectorAll(s)
 const page=location.pathname.split('/').pop().split('.')[0],isPlayer=['','index','Midnight','fourth-and-forecast'].includes(page)
 const players=D.players,params=new URLSearchParams(location.search)
 const key=offlineDemo?'midnight.demo.favorites':'midnight.favorites'
 const read=()=>{try{return new Set(JSON.parse(localStorage.getItem(key)||'[]').filter(i=>Object.hasOwn(players,i)))}catch{return new Set()}}
 let saved=read(),persistent=true
 let ctx={id:params.get('player')||params.get('left')||params.get('id'),prop:params.get('prop'),line:params.get('line'),period:params.get('period'),right:params.get('right'),game:params.get('game')}
 const first=Object.hasOwn(players,'00-0034857')?'00-0034857':Object.keys(players)[0]
 const clean=o=>new URLSearchParams(Object.entries(o).filter(([k,v])=>v!=null&&v!==''))
 function route(dest,i=ctx.id){
  const p=players[i],valid=p?.stats?.[ctx.prop]
  const common={prop:valid?ctx.prop:null,line:valid?ctx.line:null,period:ctx.period,right:ctx.right!==i?ctx.right:null}
  if(dest==='Explore')return 'Explore.html?'+clean({...common,player:i})
  if(dest==='Players')return 'fourth-and-forecast.html?'+clean({...common,id:i})
  if(dest==='Compare')return 'Compare.html?'+clean({...common,left:i})
  const game=D.schedule[ctx.game]
  const keep=game&&(!p||[game.away,game.home].includes(p.team)||game.box?.[i])
  return 'Matchups.html?'+clean({...common,team:p?.team,player:i,game:keep?ctx.game:null,prop:ctx.prop,line:ctx.line})
 }
 const go=url=>location.href=appearance.url(url)
 const brand=document.querySelector('header strong')
 const home=document.createElement('a')
 home.href='fourth-and-forecast.html'
 home.title='Return to player search'
 home.className='homeLink'
 brand.replaceWith(home)
 home.append(brand)
 const rail=by('rail')
 const modal=by('modal')
 const show=html=>{by('content').innerHTML=html;modal.showModal();modal.scrollTop=0}
 const starPath='M12 2 15 8.6 22 9.6 17 14.4 18.2 21.5 12 18.1 5.8 21.5 7 14.4 2 9.6 9 8.6Z'
 const paths=['M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2Z','M3 7h18l-4-4m4 14H3l4 4M21 7l-4 4M3 17l4-4','M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M7 2v5M17 2v5M3 10h18','M4 20v-6M12 20V8M20 20V3','M21 12a9 9 0 1 1-9-9 9 9 0 0 1 6 2M16 12a4 4 0 1 1-4-4M12 12l9-9','M3 18h18l-2-4V9a7 7 0 0 0-14 0v5ZM10 21h4','M3 6h6m4 0h8M3 17h11m4 0h3M13 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0']
 paths[5]=starPath
 const icon=d=>'<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
 function decorate(b){
  const on=saved.has(b.dataset.save)
  b.setAttribute('aria-pressed',on)
  b.title=(on?'Remove from favorites':'Add to favorites')+' · '+players[b.dataset.save].name
  b.setAttribute('aria-label',b.title)
 }
 function star(i){
  const b=document.createElement('button')
  b.className='favorite';b.dataset.save=i;b.innerHTML=icon(starPath);decorate(b)
  b.onclick=()=>{
   saved=readIfStored()
   if(saved.has(i))saved.delete(i);else saved.add(i)
   try{localStorage.setItem(key,JSON.stringify([...saved]))}catch{persistent=false}
   all('[data-save]').forEach(decorate)
   if(modal.open&&by('favoritesList'))favorites()
  }
  return b
 }
 function readIfStored(){return persistent?read():saved}
 function person(i,click){
  const p=players[i],b=document.createElement('button')
  b.className='person';b.onclick=click
  const label=document.createElement('span')
  label.textContent=p.name+' · '+p.team+' '+p.pos
  const img=new Image();img.alt='';img.loading='lazy';img.src='assets/'+i+'.png';img.onerror=()=>img.hidden=true
  b.append(img,label);b.insertAdjacentHTML('beforeend',teamMark(p.team))
  return b
 }
 function favorites(){
  show('<h2>Favorites</h2><div id="favoritesList"></div>')
  const list=by('favoritesList')
  if(!saved.size)list.innerHTML='<p>Select the star beside a player’s name to save them here.</p>'
  for(const i of saved){
   const row=document.createElement('div')
   row.append(person(i,()=>go(route('Players',i))),star(i));list.append(row)
  }
  list.insertAdjacentHTML('beforeend','<p class="muted">'+(persistent?'Saved in this browser.':'Storage unavailable. Favorites last until this page closes.')+'</p>')
 }
 function projections(){
  if(isPlayer&&by('dashboard').hidden){by('search').focus();return}
  const i=ctx.id||first,p=players[i]
  show('<h2>Projections · '+Weather.escape(p.name)+'</h2>')
  for(const [k,s] of Object.entries(p.stats)){
   const b=document.createElement('button')
   b.textContent=k+' · '+s.proj+' ↗'
   b.onclick=()=>go('fourth-and-forecast.html?'+clean({id:i,prop:k,line:ctx.prop===k?ctx.line:null}))
   by('content').append(b)
  }
 }
 function settings(){
  show('<h2>Settings</h2><button id="labels">Larger chart labels</button><button id="dataInfo">Data and model</button>')
  const toggle=by('labels')
  function paint(){toggle.textContent='Larger chart labels · '+(document.body.classList.contains('large')?'On':'Off')}
  toggle.onclick=()=>{document.body.classList.toggle('large');paint()};paint()
  by('dataInfo').onclick=()=>show('<h2>Data and model</h2><p>nflverse · Week '+D.week+' · '+Weather.escape(D.stamp)+'</p><p>Projections use weighted game history and historical outcomes. Passing TDs and anytime TDs use opponent defense after three recorded games. All stats use available weather. Projections assume participation and omit injuries.</p>')
 }
 const names=['Players','Compare','Matchups','Opponent History','Projections','Favorites','Settings']
 const actions=[()=>isPlayer?by('search').focus():go(route('Players')),()=>go(route('Compare')),()=>go(route('Matchups')),()=>isPlayer?(by('dashboard').hidden?by('search').focus():by('history').scrollIntoView({behavior:'smooth'})):go(route('Players')+'#history'),projections,favorites,settings]
 paths.splice(3,0,'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16.5 7.5l-3 6-6 3 3-6z')
 names.splice(3,0,'Explore')
 actions.splice(3,0,()=>go(route('Explore')))
 names.forEach((label,j)=>{
  const b=document.createElement('button')
  if(label==='Favorites')b.className='favoriteNav'
  b.innerHTML=icon(paths[j])+'<span>'+label+'</span>'
  b.onclick=()=>{closeMenu();actions[j]()}
  if((isPlayer?0:page==='Compare'?1:page==='Explore'?3:2)===j)b.className='current'
  rail.append(b)
 })
 const dock=document.createElement('div')
 dock.id='phoneNav';dock.style.display='none';dock.setAttribute('role','navigation');dock.setAttribute('aria-label','Main')
 Array.from(rail.children).slice(0,4).forEach((b,j)=>{
  const item=b.cloneNode(true)
  if(item.classList.contains('current'))item.setAttribute('aria-current','page')
  item.onclick=()=>{
   closeMenu()
   if(!j&&isPlayer){window.scrollTo(0,0);by('search').focus();return}
   if(item.classList.contains('current')&&page!=='GameWeather'&&page!=='Weather')window.scrollTo(0,0)
   else actions[j]()
  }
  dock.append(item)
 })
 document.body.append(dock)
 const menu=by('openRail')
 function closeMenu(){rail.classList.remove('shown');menu.setAttribute('aria-expanded','false')}
 menu.onclick=()=>menu.setAttribute('aria-expanded',rail.classList.toggle('shown'))
 document.addEventListener('click',e=>{if(!rail.contains(e.target)&&!menu.contains(e.target))closeMenu()})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenu()
  if(!isPlayer&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!modal.open&&!e.target.closest('input,select,textarea')){e.preventDefault();by('search').focus()}
 })
 function sync(next){
  if(next.id&&ctx.id!==next.id&&['','index','Midnight','fourth-and-forecast'].includes(page))ctx.game=null
  ctx={...ctx,...next}
  if(!Object.hasOwn(players,ctx.id))ctx.id=null
  all('header nav a').forEach(a=>a.href=route(a.textContent.trim()))
  const weekly=document.querySelector('.weekly')
  if(weekly)weekly.href='Weather.html?'+clean({...ctx,player:ctx.id,id:null})
  const url=new URL(location.href)
  const state=clean({prop:ctx.prop,line:ctx.line,period:ctx.period,right:ctx.right,game:ctx.game,[isPlayer?'id':page==='Compare'?'left':'player']:ctx.id})
  for(const k of ['prop','line','period','right','game','player','left','id'])url.searchParams.delete(k)
  state.forEach((v,k)=>url.searchParams.set(k,v))
  if(page==='Matchups'&&!ctx.game&&next.team){url.searchParams.set('team',next.team);url.searchParams.set('vs',next.vs)}
  if(url.href!==location.href)try{history.replaceState(history.state,'',url)}catch{}
 }
 function picker(input,list,options,choose){
  const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
  let index=-1
  input.setAttribute('role','combobox');input.setAttribute('aria-controls',list.id)
  list.setAttribute('role','listbox')
  function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');index=-1}
  function search(){
   const q=norm(input.value)
   const found=options().filter(i=>{const p=players[i];return norm(p.name+' '+p.team+' '+p.pos+' '+D.teams[p.team]).includes(q)})
   found.sort((a,b)=>Number(saved.has(b))-Number(saved.has(a))||Number(!!players[a].missed)-Number(!!players[b].missed)||players[b].extra.length-players[a].extra.length)
   list.replaceChildren();index=-1;list.hidden=false;list.scrollTop=0;input.setAttribute('aria-expanded','true')
   for(const i of (matchMedia('(max-width:850px)').matches ? found.slice(0,40) : found)){
    const b=person(i,()=>{close();input.value='';input.blur();choose(i)})
    b.id=list.id+'-'+i;b.tabIndex=-1;b.setAttribute('role','option')
    b.onmousedown=e=>e.preventDefault()
    list.append(b)
   }
   if(!found.length)list.textContent='No matching players for this stat.'
  }
  input.onfocus=search;input.oninput=search;input.onclick=()=>{if(list.hidden)search()}
  input.onblur=()=>{close();input.value=''}
  input.onkeydown=e=>{
   if(e.key==='Escape'){close();input.blur()}
   if(e.key==='Enter'&&!list.hidden){e.preventDefault();list.children[Math.max(0,index)]?.click()}
   if(['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();if(list.hidden)search()
    const a=list.children;if(!a.length)return
    if(a[index])a[index].classList.remove('selected')
    index=e.key==='ArrowDown'?(index+1)%a.length:index<=0?a.length-1:index-1
    a[index].classList.add('selected');a[index].scrollIntoView({block:'nearest'})
    input.setAttribute('aria-activedescendant',a[index].id)
   }
  }
  close()
 }
 if(!isPlayer)picker(by('search'),by('results'),()=>Object.keys(players),i=>go(route('Players',i)))
 addEventListener('pageshow',()=>{saved=readIfStored();all('[data-save]').forEach(decorate)})
 addEventListener('storage',e=>{if(e.key===key){saved=read();all('[data-save]').forEach(decorate)}})
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]')
  if(!a||!a.pathname.endsWith('.html')||a.host!==location.host)return
  const u=new URL(a.href)
  if(page==='Compare'&&u.searchParams.get('player')===ctx.right)u.searchParams.set('right',ctx.id)
  for(const k of ['period','right'])if(ctx[k]&&!u.searchParams.has(k))u.searchParams.set(k,ctx[k])
  a.href=u.href
 },true)
 function motion(el,rows){
  const signature=JSON.stringify(rows)
  if(el.dataset.series===signature)return
  el.dataset.series=signature
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:230,easing:'ease-out'})
 }
 function badge(team,x,y,size){
  return '<image href="assets/'+team+'.png" x="'+(x-size/2)+'" y="'+y+'" height="'+size+'" width="'+size+'"><title>'+Weather.escape(D.teams[team]||team)+'</title></image>'
 }
 return {sync,route,go,star,picker,motion,badge,isFavorite:i=>saved.has(i)}
})()

