(() => {
 let ctx,output
 const buffers=new Map()
 // Volumen, silencio y tipo de sonido se eligen en Ajustes. Este es el de madera; los otros los hace sound.js.
 const sonido=()=>({vol:.8,mute:false,set:'clasico',...window.ChessJourney?.ajustes.get('sonido')})
 function init(){
  if(sonido().mute||!window.AudioContext)return
  if(!ctx){
   ctx=new AudioContext()
   output=ctx.createGain()
   output.connect(ctx.destination)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 for(const event of ['pointerdown','keydown'])document.addEventListener(event,init)
 // Se abre con la página: si el navegador permite sonido acá, ya está listo para la primera jugada.
 addEventListener('load',init)
 // El parlante tarda un momento en abrirse. El primer sonido lo espera hasta 1,2 s; más tarde se descarta, para que no suene a destiempo.
 function cuando(fn){
  if(ctx.state==='running')return fn()
  const pedido=performance.now()
  ctx.resume().then(()=>{if(performance.now()-pedido<1200)fn()}).catch(()=>{})
 }

 // Short contact, then the piece and the deeper resonance of the board.
 const wood=[[292,.48,.032],[535,1,.019],[934,.62,.012],[1610,.36,.008],[2570,.21,.004]]
 function sample(name,hz){
  if(buffers.has(name))return buffers.get(name)
  const sr=ctx.sampleRate
  const buf=ctx.createBuffer(1,Math.ceil(sr*(hz ? .36 : .22)),sr)
  const data=buf.getChannelData(0)
  const modes=hz ? [[hz,1,.055],[hz*2,.12,.023]] : wood
  let peak=0,grain=0
  for(let i=0;i<data.length;i++){
   const t=i/sr
   grain=.58*grain+.42*(2*Math.random()-1)
   let v=hz ? 0 : grain*1.7*Math.exp(-t/.004)
   for(const [f,a,decay] of modes)v+=a*Math.sin(2*Math.PI*f*t)*Math.exp(-t/decay)
   data[i]=v*Math.min(1,t/(hz ? .006 : .0006),(data.length-i)/(.008*sr))
   peak=Math.max(peak,Math.abs(data[i]))
  }
  for(let i=0;i<data.length;i++)data[i]/=peak
  buffers.set(name,buf)
  return buf
 }
 // yo: el color de quien juega acá. Un jaque suena distinto si lo damos o si lo recibimos.
 window.moveSound=(move,dropped=false,yo)=>{
  if(move.from&&!dropped&&document.documentElement.dataset.desliza!=='no'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   requestAnimationFrame(()=>{
    const from=document.querySelector('[data-s="'+move.from+'"]'),to=document.querySelector('[data-s="'+move.to+'"]')
    if(!from||!to||!to.offsetWidth)return
    const start=from.getBoundingClientRect(),end=to.getBoundingClientRect()
    const piece=to.querySelector('.piece')
    if(!piece)return
    piece.animate([{transform:'translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px)',zIndex:4},{transform:'none',zIndex:4}],{duration:170,easing:'cubic-bezier(.24,.7,.22,1)'})
   })
  }
  const {mute,vol,set}=sonido()
  if(mute||!vol)return
  if(set!=='wood')return window.ChessSound?.move(move,yo)
  try{
   init();if(!ctx)return
   output.gain.value=vol/.8
   cuando(()=>{
   const t=ctx.currentTime
   function play(delay,level,rate=1,hz=0){
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=sample(hz||'wood',hz)
    source.playbackRate.value=rate
    gain.gain.value=level
    source.connect(gain).connect(output)
    source.start(t+delay)
   }
   const san=move.san||''
   const pitch=(move.color==='b' ? .94 : 1.02)*(.98+.04*Math.random())
   const capture=move.captured||san.includes('x')||/[ce]/.test(move.flags||'')
   const castle=/^O-O/.test(san)||/[kq]/.test(move.flags||'')
   const landing=capture ? .047 : 0
   if(capture)play(0,.32,pitch*1.44)
   play(landing,capture ? .48 : .38,pitch*(capture ? .85 : 1))
   if(castle)play(.112,.34,pitch*.81)
   let cue=landing+(castle ? .16 : .065)
   if(move.promotion||san.includes('=')){
    play(cue,.09,1,659)
    play(cue+.082,.085,1,988)
    cue+=.17
   }
   if(san.includes('#')){
    play(cue,.115,1,784)
    play(cue+.115,.11,1,523)
   }else if(san.includes('+'))play(cue,.105,1,yo&&move.color&&move.color!==yo ? 784 : 1175)
   })
  }catch{}
 }
})()
