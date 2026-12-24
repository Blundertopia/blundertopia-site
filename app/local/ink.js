// An independent SVG layer leaves board input, keyboard navigation and the 64 cells intact.
(()=>{
 const board=document.getElementById('board')
 if(!board||window.chessInk)return
 const ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg')
 svg.classList.add('journey-ink')
 svg.setAttribute('viewBox','0 0 800 800')
 svg.setAttribute('aria-hidden','true')
 svg.style.cssText='position:absolute;pointer-events:none;z-index:6;overflow:visible;display:block'
 const marks=new Map()
 let drag,reply
 function fit(){
  if(!svg.isConnected)return
  const r=board.getBoundingClientRect(),p=svg.parentNode
  const a=p.getBoundingClientRect()
  Object.assign(svg.style,{left:r.left-a.left-p.clientLeft+p.scrollLeft+'px',top:r.top-a.top-p.clientTop+p.scrollTop+'px',width:r.width+'px',height:r.height+'px'})
 }
 new ResizeObserver(fit).observe(board)
 function cell(x,y){
  const r=board.getBoundingClientRect()
  if(!r.width||x<r.left||x>=r.right||y<r.top||y>=r.bottom)return -1
  return Math.floor(8*(x-r.left)/r.width)+8*Math.floor(8*(y-r.top)/r.height)
 }
 const xy=i=>[50+100*(i%8),50+100*Math.floor(i/8)]
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 function occupied(i){
  const el=board.children[i]
  return !!(el?.dataset.piece||el?.querySelector('.piece,svg:not(.arr),img'))
 }
 // Draw backwards from the tip. The two shoulders ease into a tapered shaft.
 function contour(d,a,b){
  if(!d)return 'M-43 0a43 43 0 1 0 86 0a43 43 0 1 0 -86 0'
  const start=occupied(a)?Math.min(39,d*.28):5
  const tip=d-(occupied(b)?Math.min(36,d*.26):7)
  return 'M'+start+' -4.4 L'+(tip-24)+' -5.4 q4 0 2.5 -3.7 l-3 -6.5 q-1.2 -3.7 2.6 -2.1 L'+(tip-1)+' -2.8 q4.7 2.8 0 5.6 L'+(tip-21.9)+' 17.7 q-3.8 1.6 -2.6 -2.1 l3 -6.5 q1.5 -3.7 -2.5 -3.7 L'+start+' 4.4 a4.4 4.4 0 0 1 0 -8.8Z'
 }
 function shape(mark,layer=svg){
  const {a,b,color}=mark
  const [x,y]=xy(a),[u,v]=xy(b),d=Math.hypot(u-x,v-y)
  const path=document.createElementNS(ns,'path')
  path.setAttribute('transform','translate('+x+' '+y+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')')
  path.setAttribute('d',contour(d,a,b))
  path.setAttribute('fill',d?color:color+'18')
  path.setAttribute('stroke',d?'none':color)
  path.setAttribute('stroke-width',5.5)
  const opacity=mark===drag ? .54 : mark===reply ? .79 : .71
  path.style.opacity=opacity
  layer.append(path)
  if(mark===reply&&!mark.seen&&!motion.matches){
   path.animate([{opacity:0,translate:(x-u)*.09+'px '+(y-v)*.09+'px'},{opacity,translate:'0px 0px'}],{duration:205,easing:'cubic-bezier(.2,.75,.3,1)'})
   mark.seen=true
  }
 }
 // Older exercises draw either a line with an SVG marker or a line plus a polygon.
 // Their endpoints stop inside the target square. Read in grid units, then draw at 100 units per square.
 const hints=document.querySelector('svg#arrows,svg#arr')
 if(hints){
  const palette={'#6eb4a4':'#1f8574','#d26f55':'#c04a2c','#dacc87':'#b0801f','#e1a263':'#d97f12','#6496ca':'#3b66a3'}
  function restyle(){
   const size=hints.viewBox.baseVal.width
   if(!size)return
   const index=(x,y)=>Math.floor(x*8/size)+8*Math.floor(y*8/size)
   for(const line of hints.querySelectorAll('line')){
    const a=index(line.x1.baseVal.value,line.y1.baseVal.value)
    const b=index(line.x2.baseVal.value,line.y2.baseVal.value)
    const group=line.parentElement
    const source=group.localName==='g'&&group.querySelector('polygon')?group:line
    if(a===b||!line.hasAttribute('marker-end')&&source===line)continue
    const c=source.getAttribute('stroke')
    const layer=document.createElementNS(ns,'g')
    layer.setAttribute('transform','scale('+size/800+')')
    shape({a,b,color:palette[c]||c||'#1f8574'},layer)
    source.replaceWith(layer)
   }
  }
  new MutationObserver(restyle).observe(hints,{childList:true})
  restyle()
 }
 function paint(){
  svg.replaceChildren()
  if(!drag&&!marks.size&&!reply){svg.remove();return}
  if(!svg.isConnected){
   const p=board.parentElement
   if(getComputedStyle(p).position==='static')p.style.position='relative'
   p.append(svg);fit()
  }
  for(const m of marks.values())shape(m)
  if(reply)shape(reply)
  if(drag)shape(drag)
 }
 function clear(){drag=null;marks.clear();paint()}
 window.chessInk={clear,show(move,own=false,color){
  const at=s=>Array.from(board.children).findIndex(b=>b.dataset.s===s)
  reply=move?{a:at(move.from),b:at(move.to),color:color||(own?'#3b66a3':'#c04a2c')}:null
  paint()
 }}
 const onBoard=e=>board.contains(e.target)||(board.inert&&board.parentElement.contains(e.target))
 document.addEventListener('contextmenu',e=>{if(e.pointerType!=='touch'&&onBoard(e))e.preventDefault()},true)
 document.addEventListener('pointerdown',e=>{
  if(!onBoard(e))return
  const a=cell(e.clientX,e.clientY)
  if(a<0)return
  if(e.button===0){clear();return}
  if(e.button!==2||e.pointerType==='touch')return
  e.preventDefault();e.stopPropagation()
  drag={a,b:a,id:e.pointerId,color:e.altKey?'#b0801f':e.ctrlKey?'#3b66a3':'#1f8574'}
  paint()
 },true)
 document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const b=cell(e.clientX,e.clientY)
  if(b>=0&&b!==drag.b){drag.b=b;paint()}
 },true)
 document.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return
  const b=cell(e.clientX,e.clientY)
  if(b>=0){
   drag.b=b
   const key=drag.a+':'+b
   if(marks.get(key)?.color===drag.color)marks.delete(key)
   else marks.set(key,drag)
  }
  drag=null;paint()
 },true)
 document.addEventListener('pointercancel',clear)
 window.addEventListener('blur',()=>{if(drag){drag=null;paint()}})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()})
 new MutationObserver(()=>{if(marks.size)clear()}).observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['data-piece','data-s']})
})()
