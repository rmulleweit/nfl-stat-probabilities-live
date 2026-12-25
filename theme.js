'use strict'
const offlineDemo=document.documentElement.hasAttribute('data-snapshot')
const appearance=(()=>{
 const root=document.documentElement,key=offlineDemo?'midnight.demo.theme':'midnight.theme'
 const preference=new URL(location.href).searchParams.get('theme')
 let saved
 try{saved=localStorage.getItem(key)}catch{}
 function paint(theme){
  root.dataset.theme=theme
  document.querySelectorAll('#appearance button').forEach(b=>b.setAttribute('aria-pressed',b.value===theme))
  try{localStorage.setItem(key,theme)}catch{}
 }
 paint(['white','black'].includes(preference)?preference:saved==='white'?'white':'black')
 function url(path){
  const dest=new URL(path,location.href)
  dest.searchParams.set('theme',root.dataset.theme)
  return dest.href
 }
 document.addEventListener('DOMContentLoaded',()=>{
  const group=document.createElement('div')
  group.id='appearance'
  group.setAttribute('role','group')
  group.setAttribute('aria-label','Background color')
  for(const title of ['White','Black']){
   const b=document.createElement('button')
   b.type='button'
   b.textContent=title==='White'?'Light':'Dark'
   b.value=title.toLowerCase()
   b.setAttribute('aria-pressed',b.value===root.dataset.theme)
   b.onclick=()=>{
    paint(b.value)
    try{history.replaceState(history.state,'',url(location.href))}catch{}
   }
   group.append(b)
  }
  document.querySelector('header').append(group)
 })
 // Local file URLs can have separate storage for each document.
 function carry(e){
  const a=e.target.closest('a[href]')
  if(a && /\.html$/i.test(a.pathname) && a.protocol===location.protocol && a.host===location.host)a.href=url(a.href)
 }
 document.addEventListener('click',carry,true)
 document.addEventListener('auxclick',carry,true)
 window.addEventListener('storage',e=>{if(e.key===key&&e.newValue)paint(e.newValue)})
 return {url}
})()
