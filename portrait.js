/* LEVEL — medallón del cazador. Script clásico: expone window.LevelPortrait.
   svg({lv, cats:[primaria, secundaria], color}) → cadena SVG cuadrada (viewBox 200).
   El cazador es una ilustración pintada por escalón (img/hunter-t{0..4}.webp, ojos y luz de borde en violeta).
   Un mapa de degradado (luminancia → negro · tono del arquetipo · blanco) la tiñe: todo queda en la familia del
   tono, los negros siguen negros y la luz de borde sube un poco.
   Alrededor: doble anillo neón, trazos de circuito y los 2 objetos de categoría (también pintados y teñidos).
   badge(src,color): imagen pintada suelta teñida igual (medallones de esquina del marco). */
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

  window.LevelPortrait={tierFor,svg,badge};
})();
