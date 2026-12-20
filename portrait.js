/* LEVEL — medallón del cazador. Script clásico: expone window.LevelPortrait.
   svg({lv, cats:[primaria, secundaria], color}) → cadena SVG cuadrada (viewBox 200).
   El cazador es una ilustración pintada por escalón (img/hunter-t{0..4}.webp, ojos y luz de borde en violeta).
   Un mapa de degradado (luminancia → negro · tono del arquetipo · blanco) la tiñe: todo queda en la familia del
   tono, los negros siguen negros y la luz de borde sube un poco.
   Alrededor: doble anillo neón, trazos de circuito y los 2 objetos de categoría (también pintados y teñidos).
   badge(src,color): imagen pintada suelta teñida igual (medallones de esquina del marco).
   body({lv, cats, color}) → cadena HTML con el cazador de cuerpo completo (img/body-t{0..9}.webp) y sus capas animables.
   bodyStage(lv) → 0..9 · STAGES = nombres de mejora · EYES = posición de los ojos por escalón (ajustable). */
(function(){
  const DEF='#9d6bff',BG=[29,29,37],DEEP=[21,21,27];
  let uid=0;
  const rgb=h=>{h=String(h).replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');const n=parseInt(h,16)||0;return[n>>16&255,n>>8&255,n&255];};
  const mix=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')';
  const luma=c=>(.2126*c[0]+.7152*c[1]+.0722*c[2])/255; // luminancia en sRGB, como la calcula el filtro
  // Tinte: cada píxel = a·gris + b·(luz violeta de la pintura, PREF), por mínimos cuadrados (lineal).
  // b pasa por una curva que deja casi en 0 la luz débil (brillo violáceo de capa y capucha) y deja pasar la fuerte
  // (bordes, aura, ojos); luego sale a + f(b)·T, con T = tono del arquetipo. Sin realce de contraste.
  // Lo que no es gris ni violeta (gemas verdes/rojas) se descarta. Violeta por defecto: lineal, T = PREF·1,15.
  const PREF=[110,23,167].map(v=>v/255),SP=PREF[0]+PREF[1]+PREF[2],PP=PREF.reduce((a,x)=>a+x*x,0),DET=3*PP-SP*SP;
  const RA=PREF.map(p=>(PP-SP*p)/DET),RB=PREF.map(p=>(3*p-SP)/DET); // filas de la pseudo-inversa de [gris | PREF]
  const CURVE='0 .007 .027 .08 .2 .367 .547 .7 .8 .9 1'; // f(b)/1,5 en 11 pasos de b/1,5
  const tintM=C=>{const def=C.join()===rgb(DEF).join(),m=Math.max(...C)||1,T=def?PREF.map(x=>x*1.15):C.map(c=>c/m*.75),f=x=>x.toFixed(4);
    return'<feColorMatrix type="matrix" values="'+RA.map(f).join(' ')+' 0 0 '+RB.map(x=>f(x/1.5)).join(' ')+' 0 0 0 0 0 0 0 0 0 0 1 0"/>'+
      '<feComponentTransfer><feFuncG type="table" tableValues="'+(def?'0 1':CURVE)+'"/></feComponentTransfer>'+
      '<feColorMatrix type="matrix" values="'+T.map(t=>'1 '+f(1.5*t)+' 0 0 0').join(' ')+' 0 0 0 1 0" result="t"/>';};
  const tierFor=lv=>lv<10?0:lv<25?1:lv<50?2:lv<75?3:4;
  const flip=s=>s+'<g transform="matrix(-1 0 0 1 200 0)">'+s+'</g>'; // simétrico respecto a x=100

  // Objetos de categoría: ilustraciones pintadas (violeta sobre negro) en img/item-{cat}.webp
  const ITEMS={fisico:1,mental:1,espiritual:1,habilidades:1,social:1,creativo:1};
  // Filtro de tinte. alpha=true: además vuelve transparente el negro (alfa = 12·luminancia − 0,15: el negro puro desaparece, el metal oscuro queda sólido) para pintar sobre cualquier fondo.
  const tintFilter=(fid,C,alpha)=>'<filter id="'+fid+'" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">'+tintM(C)+
    (alpha?'<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.55 8.58 .87 0 -.15" result="a"/><feComposite in="t" in2="a" operator="in"/>':'')+'</filter>';
  // Imagen suelta teñida (medallones de esquina del marco)
  function badge(src,color){
    const id='lb'+(++uid);
    return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" aria-hidden="true" focusable="false"><defs>'+tintFilter(id,rgb(color||DEF),true)+
      '</defs><image href="'+src+'" width="192" height="192" filter="url(#'+id+')"/></svg>';
  }

  function svg(o){
    o=o||{};
    const t=tierFor(o.lv|0),hex=o.color||DEF,C=rgb(hex),cats=(o.cats||[]).filter(c=>ITEMS[c]);
    const id='lp'+(++uid),neon='rgb('+C.join(',')+')',hi=mix(C,[255,255,255],.45),lo=mix(C,BG,.62);
    // anillo con luminancia pareja entre tonos: los claros (amarillo, verde) bajan opacidad, los oscuros (magenta, azul) se mezclan hacia blanco
    const L=luma(C),ringOp=Math.min(1,Math.max(.7,.6/L)).toFixed(2),ring=L<.6?mix(C,[255,255,255],(.6-L)/(1-L)):neon;
    let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false">'+
    '<defs>'+
      '<filter id="'+id+'g" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
      '<filter id="'+id+'h" color-interpolation-filters="sRGB">'+tintM(C)+'</filter>'+tintFilter(id+'i',C,true)+
      '<radialGradient id="'+id+'r"><stop offset=".68" stop-color="'+neon+'" stop-opacity="0"/><stop offset="1" stop-color="'+neon+'" stop-opacity=".28"/></radialGradient>'+
      '<linearGradient id="'+id+'f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".05" stop-color="#fff"/></linearGradient><mask id="'+id+'m"><rect x="30" y="33" width="140" height="140" fill="url(#'+id+'f)"/></mask>'+'<clipPath id="'+id+'c"><circle cx="100" cy="100" r="73"/></clipPath>'+
    '</defs>';

    // ── Interior (mismo carbón que el fondo pintado) + ilustración del escalón. 140 de lado, arriba en y=33:
    //    las puntas y la curva más ancha de los cuernos (t3/t4) caen dentro del círculo; los hombros los corta el borde inferior ──
    s+='<circle cx="100" cy="100" r="76" fill="#16161f"/>';
    s+='<g clip-path="url(#'+id+'c)"><image href="img/hunter-t'+t+'.webp" x="30" y="33" width="140" height="140" mask="url(#'+id+'m)" filter="url(#'+id+'h)"/>';
    // campo iluminado y trazos de circuito en los costados, sumados en modo «screen»: se ven sobre el fondo
    // oscuro alrededor de la capucha y casi no tocan la figura del centro
    s+='<circle cx="100" cy="100" r="73" fill="url(#'+id+'r)" style="mix-blend-mode:screen"/>';
    s+='<g style="mix-blend-mode:screen" opacity=".5"><g fill="none" stroke="'+neon+'" stroke-width="1">'+flip('<path d="M27 84h12l6-6h9M29 98h8l5 5h7M35 66h9l5-5v-7M33 116h6M45 78v-8"/>')+
      '<circle cx="100" cy="100" r="70" stroke-width="2" stroke-dasharray="1 6" opacity=".6"/></g>'+
      '<g fill="'+hi+'">'+flip('<circle cx="54" cy="78" r="1.7"/><circle cx="49" cy="103" r="1.7"/><circle cx="49" cy="54" r="1.7"/><circle cx="39" cy="116" r="1.7"/>')+'</g></g>';
    s+='</g>';

    // ── Anillos neón: grueso + fino + filete exterior, con muescas ──
    s+='<circle cx="100" cy="100" r="84" fill="none" stroke="'+lo+'" stroke-width=".8"/>';
    s+='<circle cx="100" cy="100" r="73.5" fill="none" stroke="'+neon+'" stroke-width="1" opacity=".75"/>';
    s+='<circle cx="100" cy="100" r="78" fill="none" stroke="'+ring+'" stroke-width="3.6" opacity="'+ringOp+'" filter="url(#'+id+'g)"/>';
    s+='<g fill="#16161f" stroke="'+hi+'" stroke-width="1">'+[0,90,180,270].map(a=>'<rect x="95.5" y="19" width="9" height="6" transform="rotate('+a+' 100 100)"/>').join('')+'</g>';

    // ── Objetos de categoría (solo con arquetipo): ilustraciones teñidas, negro → transparente.
    //    Primario ≈30 % del recuadro abajo a la derecha montado sobre el anillo; secundario ≈22 % arriba a la izquierda ──
    if(t>=1&&cats.length){
      // placa oscura difusa detrás de cada objeto para separarlo del anillo y del fondo
      s+='<radialGradient id="'+id+'k"><stop offset="0" stop-color="#0b0b10" stop-opacity=".92"/><stop offset=".65" stop-color="#0b0b10" stop-opacity=".75"/><stop offset="1" stop-color="#0b0b10" stop-opacity="0"/></radialGradient>';
      const item=(k,cx,cy,sz,rot)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+(sz*.56)+'" fill="url(#'+id+'k)"/>'+
        '<image href="img/item-'+k+'.webp" x="'+(cx-sz/2)+'" y="'+(cy-sz/2)+'" width="'+sz+'" height="'+sz+'" transform="rotate('+rot+' '+cx+' '+cy+')" filter="url(#'+id+'i)"/>';
      // justo fuera del filete exterior (r=84): primario ≈25 % del diámetro del medallón, secundario ≈20 %
      s+=item(cats[0],173,173,46,8);
      if(cats[1])s+=item(cats[1],28,28,38,-8);
    }
    return s+'</svg>';
  }

  // ── Cuerpo completo (sección Cazador): img/body-t{0..9}.webp, 2:3, un escalón cada 10 niveles (Nv 90–100 → t9).
  //    Capas en HTML para que el CSS de la app las anime: aura · figura (respira) con brillo de ojos · plataforma de runas · brasas · objetos ──
  const bodyStage=lv=>Math.max(0,Math.min(9,Math.floor((lv|0)/10)));
  // Mejoras de tu personaje anime (cada etapa suma músculo y equipo; diseño en ~/personaje-3d/DISENO.md)
  const STAGES=['Novato','Vendas','Hombrera de cuero','Cinturón de guerrero','Brazales de metal','Capa con capucha','Hombreras de acero','Capa larga','Runas','Aura soberana'];
  // ── Tu personaje anime (desde el 17 dic 2026, en lugar del cazador pintado). Por etapa, animaciones 2D con fondo
  //    transparente hechas con Gemini desde tu dibujo: img/yo-t{t}-reposo.webp (bucle) · yo-t{t}.webp (quieto, movimiento
  //    reducido) · yo-t{t}-{jab|nivel|toque}.webp (una vez; empiezan y acaban en la misma guardia que el reposo).
  //    YO[t] = cuánto dura cada una (ms). Una etapa sin animaciones usa la más cercana hacia abajo; sin ninguna, el cazador.
  const YO={1:{jab:6000,nivel:6000},2:{jab:5833,nivel:6833}}; // etapa 1 (vendas, ojos rojos): reposo parado + aura; jab; nivel = lagartijas de tres cuartos · etapa 2 (hombrera): reposo + aura + jab; nivel = sombra de box
  // Qué tan fuerte sale el aura de tu personaje: crece con cada nivel (nivel 1 → .2, 18 → .34, 50 → .6, 100 → 1).
  const fuerza=lv=>Math.min(1,.2+Math.max(0,(lv|0)-1)/99*.8);
  const yoDe=t=>{for(let k=t;k>=0;k--)if(YO[k])return k;const ks=Object.keys(YO);return ks.length?+ks[0]:-1;};
  const quieto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blobs={};
  const pedir=u=>blobs[u]||(blobs[u]=fetch(u).then(r=>{if(!r.ok)throw r.status;return r.blob();}).catch(e=>{delete blobs[u];throw e;}));
  // Un movimiento encima del reposo: se carga como blob para que cada vez empiece en su primer cuadro
  // (una WebP animada con la misma URL seguiría donde iba), se muestra al estar decodificado y se quita al terminar.
  async function mover(el,clip){
    const k=+el.dataset.yo,ms=YO[k]&&YO[k][clip],caja=el.querySelector('.lpb-yo');
    if(!ms||!caja)return;
    if(caja.dataset.ocupado){if(clip==='nivel')el._espera=clip;return;} // la subida de nivel espera a que termine el que va
    caja.dataset.ocupado='1';let url;
    try{
      url=URL.createObjectURL(await pedir('img/yo-t'+k+'-'+clip+'.webp'));
      const img=new Image();img.alt='';img.className='lpb-yo-mov';img.src=url;
      await img.decode().catch(()=>{});
      caja.appendChild(img);caja.classList.add('mov');
      await new Promise(r=>setTimeout(r,ms));
      caja.classList.remove('mov');img.remove();
    }catch(e){/* sin red: se queda el reposo */}
    finally{if(url)URL.revokeObjectURL(url);delete caja.dataset.ocupado;if(el._espera){const c=el._espera;el._espera=null;mover(el,c);}}
  }
  // Ojos por escalón, en % de la caja de la figura (2:3): [x ojo izq., x ojo der., y]. Ajustar al repintar body-t*.webp.
  const EYES=[[46.6,53.0,12.4],[46.4,53.0,12.4],[46.3,52.8,12.3],[46.4,52.9,12.3],[46.5,52.8,12.4],
              [46.1,53.0,12.6],[46.3,52.8,12.5],[46.5,52.8,14.9],[46.5,52.9,14.9],[46.5,52.8,14.9]]; // medidos en img/body-t*.webp
  const EMBERS=[[38,0],[47,-1.4],[55,-2.6],[62,-.7],[43,-3.3],[58,-2]]; // [x %, retraso s]
  // chispas del gesto (salen del pecho): [dx px, dy px, retraso s]
  const BURST=[[-70,-90,0],[60,-110,.05],[-40,-150,.1],[85,-60,.02],[-95,-30,.08],[30,-170,.12],[100,-120,.15],[-110,-100,.04],[10,-120,.09],[-20,-60,.13],[70,-20,.06],[-60,-170,.11]];
  // Escalones con video en loop (Gemini/Veo, 9:16, la pintura ajustada a lo alto): va encima de la imagen,
  // con el mismo filtro de tinte, y solo aparece cuando ya está reproduciendo (si falla queda la imagen).
  const VIDS=[]; // body-t0.mp4 trae el fondo pintado viejo (sin alfa): tapaba la figura recortada. Volver a [0] con un video sin fondo
  const vid=(t,id)=>VIDS.includes(t)&&!matchMedia('(prefers-reduced-motion: reduce)').matches?
    '<span class="lpb-vid"><video src="img/body-t'+t+'.mp4" autoplay loop muted playsinline preload="auto" aria-hidden="true" '+
    'style="filter:url(#'+id+'h)" onplaying="this.parentNode.classList.add(\'on\')"></video></span>':'';
  function body(o){
    o=o||{};
    const lv=o.lv|0,t=bodyStage(lv),C=rgb(o.color||DEF),cats=(o.cats||[]).filter(c=>ITEMS[c]),e=EYES[t]||EYES[0];
    const id='lb'+(++uid),neon='rgb('+C.join(',')+')',hi=mix(C,[255,255,255],.45),yo=yoDe(t);
    if(yo>=0&&!quieto())setTimeout(()=>['jab','nivel','toque'].forEach(c=>YO[yo][c]&&pedir('img/yo-t'+yo+'-'+c+'.webp').catch(()=>{})),3000);
    // figura teñida con el mismo filtro de croma del medallón. La pintura ya viene recortada (fondo transparente,
    // 1024×1536 desde los originales de ~/Descargas/body-t*.png), así que no lleva máscara y se ven los pies completos
    const fig='<svg class="lpb-svg" viewBox="0 0 200 300" aria-hidden="true" focusable="false"><defs>'+
      '<filter id="'+id+'h" color-interpolation-filters="sRGB">'+tintM(C)+'</filter></defs>'+
      '<image href="img/body-t'+t+'.webp" width="200" height="300" preserveAspectRatio="xMidYMid slice" filter="url(#'+id+'h)"/></svg>';
    // plataforma: círculo de runas visto desde arriba (el CSS lo inclina y lo gira)
    const plat='<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false"><g fill="none" stroke="'+neon+'">'+
      '<circle cx="100" cy="100" r="96" stroke-width="1.2"/><circle cx="100" cy="100" r="88" stroke-width="5" stroke-dasharray="1 6" stroke="'+hi+'"/>'+
      '<circle cx="100" cy="100" r="80" stroke-width=".8"/><path d="M100 22L167.5 139H32.5zM100 178L32.5 61h135z" stroke-width=".8"/>'+
      '<circle cx="100" cy="100" r="44" stroke-width="2.5" stroke-dasharray="2 5"/></g>'+
      '<circle cx="100" cy="100" r="60" fill="'+neon+'" opacity=".18"/></svg>';
    // de atrás hacia adelante: aura · círculo de runas · onda de nivel · sombra de luz bajo los pies · figura · brasas.
    // .lpb-act es la capa de los gestos (act); .lpb-float y .lpb-fig siguen con la flotación y la respiración
    // tu personaje: sin tinte (es tu piel), sin ojos pintados y sin flotar; el reposo ya se mueve solo
    // aura estilo Solo Leveling: capa de fuego aparte detrás (img/yo-t{t}-aura.webp, del color del arquetipo) y un
    // borde de luz pegado a la silueta con drop-shadow (--rim), que sigue cualquier animación
    const figura=yo>=0?'<div class="lpb-yo" style="--rim:'+neon+'">'+
      (quieto()?'':'<img class="lpb-yo-aura" src="img/yo-t'+yo+'-aura.webp" alt="" decoding="async" onerror="this.remove()">')+
      '<img class="lpb-yo-rep" src="img/yo-t'+yo+(quieto()?'':'-reposo')+'.webp" alt="" decoding="async"></div>':
      fig+vid(t,id)+'<span class="lpb-eyes"><i style="left:'+e[0]+'%;top:'+e[2]+'%"></i><i style="left:'+e[1]+'%;top:'+e[2]+'%"></i></span>';
    let s='<div class="lpb'+(yo>=0?' yo" data-yo="'+yo:'')+'" data-t="'+t+'" style="--aura:'+(.3+t*.06).toFixed(2)+';--f:'+fuerza(lv).toFixed(2)+'">'+
      '<span class="lpb-aura"></span>'+
      '<span class="lpb-plat">'+plat+'</span><span class="lpb-ring"></span><span class="lpb-shadow"></span>'+
      '<div class="lpb-float"><div class="lpb-act"><div class="lpb-fig">'+figura+'</div></div></div>'+
      '<span class="lpb-embers">'+EMBERS.map(([x,d])=>'<i style="left:'+x+'%;animation-delay:'+d+'s"></i>').join('')+'</span>'+
      '<span class="lpb-burst">'+BURST.map(([x,y,d])=>'<i style="--bx:'+x+'px;--by:'+y+'px;animation-delay:'+d+'s"></i>').join('')+'</span>';
    // objetos de categoría (solo con arquetipo, como en el medallón): primario a la derecha, secundario arriba a la izquierda
    if(lv>=10&&cats.length){
      const item=(k,cls)=>'<svg class="lpb-item '+cls+'" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>'+tintFilter(id+cls,C,true)+
        '<radialGradient id="'+id+cls+'k"><stop offset="0" stop-color="#0b0b10" stop-opacity=".9"/><stop offset=".65" stop-color="#0b0b10" stop-opacity=".7"/><stop offset="1" stop-color="#0b0b10" stop-opacity="0"/></radialGradient></defs>'+
        '<circle cx="50" cy="50" r="50" fill="url(#'+id+cls+'k)"/><image href="img/item-'+k+'.webp" x="6" y="6" width="88" height="88" filter="url(#'+id+cls+')"/></svg>';
      s+=item(cats[0],'i1');
      if(cats[1])s+=item(cats[1],'i2');
    }
    return s+'</div>';
  }

  // Gestos: act(contenedor, nombre) pone .act-<nombre> en el .lpb un rato; el CSS de la app hace el movimiento.
  // poder · balanceo · agacharse (de vez en cuando) · salto (hábito marcado) · nivel (subida de nivel) · toque (lo tocaste)
  // Con tu personaje anime, el CSS ya no mueve la figura (solo aura y chispas): se reproduce su animación.
  const ACTS={poder:1700,balanceo:2500,agacharse:1400,salto:1600,nivel:2800,toque:1400}; // ms ≥ la animación más larga del gesto
  // Tu personaje casi siempre está parado (reposo: respira y aprieta los puños). Los movimientos salen solo:
  // al tocarlo (uno al azar), al subir de nivel (el de su etapa) y de vez en cuando (1 de cada 5 gestos sueltos).
  // Marcar un hábito ya no lo pone a pelear: solo enciende el aura (lo hace el CSS con .act-salto).
  const MOVS=k=>Object.keys(YO[k]||{}).filter(c=>YO[k][c]); // los que ya tienen animación
  const alAzar=l=>l[Math.random()*l.length|0]||'';
  function clipDe(el,name){
    const l=MOVS(+el.dataset.yo);
    if(name==='nivel')return YO[+el.dataset.yo].nivel?'nivel':alAzar(l); // sin su movimiento de nivel todavía: uno de los que tiene
    if(name==='toque')return alAzar(l);
    if(name==='salto')return '';
    return Math.random()<.2?alAzar(l):'';
  }
  function act(root,name){
    const el=root&&root.querySelector('.lpb');
    if(!el||!ACTS[name]||quieto())return;
    if(el.classList.contains('yo'))mover(el,clipDe(el,name));
    Object.keys(ACTS).forEach(k=>el.classList.remove('act-'+k));
    void el.offsetWidth; // reinicia la animación si se repite el mismo gesto
    el.classList.add('act-'+name);
    clearTimeout(el._actT);el._actT=setTimeout(()=>el.classList.remove('act-'+name),ACTS[name]);
  }

  window.LevelPortrait={tierFor,svg,badge,body,bodyStage,STAGES,EYES,act,ACTS:Object.keys(ACTS),fuerza};
})();
