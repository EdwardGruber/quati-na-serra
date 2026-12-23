// Onça, tucano e ícones. Cada função devolve SVG em texto; os id internos são únicos a cada chamada.
(()=>{
const TV=globalThis.TV??={};
let uid=0;
const ESC='#2a1608',TINTA='#0a2a21';

/* ---------- onça-pintada, de frente, deitada com as patas à frente ---------- */
/* o que se desenha na metade esquerda (x < 100) sai igual na direita */
const esp=x=>x+`<g transform="matrix(-1 0 0 1 200 0)">${x}</g>`;
/* roseta: pedaços grossos, tortos e desiguais em volta de um miolo mais escuro, com ou sem pinta no meio */
const ROS=[
 ['M-6-3L-3-6.5 2-6.8 2.5-4.8-2.2-4.4-4.2-2ZM5-5L7-1 6.2 2.5 4.4 2 5-.8 3.8-3.8ZM3.5 5L0 7-2 6.2-.5 4.6 2.6 3.6ZM-5 5.4L-7 2-6.5 0-4.8.4-4.6 2.6-3.4 4.2Z',''],
 ['M-2-7L-6-4-7 1-4.5 5.5-2.6 4.6-4.6 1-3.8-2.6-1-5ZM2-6.5L6-3.5 5-1.6 1.4-4.4ZM6.5 1.5L5 5.5 1 7 .2 5.2 3.4 3.8 4.6 1Z','<circle cx=".4" cy="0" r="1.5"/>'],
 ['M-3-7L1-7.2 1.4-5.2-2.4-5ZM4-5.6L7-2 5.2-.8 2.8-4ZM7 1.6L5.6 5.2 3.6 4.6 5 1ZM1.5 6.2L-3 7-3.4 5 1 4.4ZM-5.6 4L-7.4-1-5.4-3.6-4-2.4-5.4-.6-3.8 3Z','<circle cx="-1.2" cy="-.8" r="1.2"/><circle cx="1.6" cy="1.4" r="1"/>'],
].map(([d,p])=>`<ellipse rx="4.8" ry="4.6" fill="#9c5410" opacity=".55"/><g fill="${ESC}"><path d="${d}" stroke="${ESC}" stroke-width="1.5" stroke-linejoin="round"/>${p}</g>`);
const roseta=(x,y,s=1,a=0,v=0)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${ROS[v]}</g>`;
const pinta=(x,y,rx,ry,a=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})"/>`;
const LOMBO='M0 178C0 140 14 112 50 106H150C186 112 200 140 200 178Z';

const onca=(cls='')=>{
const u='on'+(++uid);
const orelha=`<g class="orelha"><circle cx="47" cy="37" r="21" fill="#c9781d"/><circle cx="48" cy="39" r="14" fill="${ESC}"/><ellipse cx="50.5" cy="43" rx="7.5" ry="9" fill="#f7e2bd"/></g>`;
/* metade do rosto: pintas cheias (roseta é do pescoço para trás), marca clara sobre o olho, sobrancelha e olho */
const rosto=`<g fill="${ESC}">${[[88,34,2.6,4.6,-8],[90,48,2.3,4,-6],[77,30,2.7,4.4,-24],[78,45,2.5,3.9,-20],[65,36,2.7,4,-40],[56,47,2.4,3.4,-50],[47,60,2.6,3.4,-60],[41,73,2.6,3.6,8],[47,88,3.2,2.6,-20],[40,90,2,2.8,0],[45,101,2.6,3.2,-12],[57,99,2.8,3.2,-30],[52,112,3,2.6,-35],[60,109,2.2,2.6,-40],[60,126,2.6,2.4,-50],[77,135,2.6,2.2,10]].map(a=>pinta(...a)).join('')}</g>
<ellipse cx="70" cy="56" rx="9.5" ry="3.2" fill="#ffe9b8" transform="rotate(-8 70 56)"/>
<path class="sobr" d="M52 67.5C62 58 81 60 93.5 72.5C94.6 74.2 93 76.2 91 75C80 67.5 64 65.5 53.6 70C52 70.6 51 68.6 52 67.5Z" fill="${ESC}"/>
<g class="olho"><path d="M53 76C59 65 80 66 90 87C79 94 60 93 53 76Z" fill="#e3f07c" stroke="${ESC}" stroke-width="4.2" stroke-linejoin="round"/><circle cx="72" cy="80" r="6.2" fill="#140a03"/><circle cx="74.6" cy="77.3" r="2.1" fill="#fff"/></g>`;
/* metade do focinho: almofada dos bigodes, pintas, bigodes e a linha da boca */
const almofada=`<path d="M101 104C95 100 76 99 68 108C61 116 66 127 78 129C88 130.5 97 127 101 122Z" fill="#fff3df"/>
<g fill="${ESC}"><circle cx="77" cy="111" r="1.4"/><circle cx="84" cy="109.5" r="1.4"/><circle cx="91" cy="110.5" r="1.4"/><circle cx="76" cy="117.5" r="1.4"/><circle cx="83" cy="116.5" r="1.4"/><circle cx="90" cy="117.5" r="1.4"/></g>
<path d="M72 112L35 104M71 117L32 118M73 122L37 131" stroke="#fff7e6" stroke-width="1.6" stroke-linecap="round"/>
<path d="M100 110V121C96 128 86 131 77.5 128.5C72 127 68.5 123.5 67 119.5" fill="none" stroke="${ESC}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const pata=`<path d="M30 178C25 160 28 142 40 132L74 136C79 150 79 166 77 178Z" fill="#dc8c24"/><g fill="${ESC}">${pinta(40,147,3,2.4,-20)}${pinta(55,149,2.6,2.2,10)}${pinta(68,145,2.8,2.2,30)}${pinta(48,140,2.2,1.8,0)}</g>
<path d="M24 170C24 160 36 154 51 154C66 154 78 160 78 170C78 175 77 178 76 178H26C25 178 24 175 24 170Z" fill="#f4b043"/><path class="dedos" d="M41 166.5V177M51 167.5V177M61 166.5V177" stroke="${ESC}" stroke-width="2.6" stroke-linecap="round"/>`;
/* no lombo, as rosetas ficam acima da linha do mato da toca: as do pé do corpo saíam picotadas por ele */
/* a boca: o fundo escuro fica parado atrás do queixo; o queixo desce, e a goela e os dentes crescem a partir de trás do focinho.
   Fechada, tudo o que é de dentro da boca está com altura zero (bichos.css). */
return `<svg class="onca ${cls}" viewBox="0 0 200 178" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f9bb49"/><stop offset="1" stop-color="#e08a22"/></linearGradient><clipPath id="${u}c"><path d="${LOMBO}"/></clipPath></defs>
<g class="corpo"><path d="${LOMBO}" fill="#c9781d"/><g clip-path="url(#${u}c)">${esp(roseta(27,126,1.15,15,0)+roseta(11,146,1.05,70,1)+roseta(44,110,.9,100,2))}</g></g>
<g class="patas">${esp(pata)}</g><ellipse cx="100" cy="150" rx="48" ry="12" fill="#7a3f0c" opacity=".4"/>
<g class="cabeca">${esp(orelha)}<path d="M100 21C76 21 54 27 42 46C32 62 30 84 36 102C42 120 56 134 74 141C84 145 92 146 100 146C108 146 116 145 126 141C144 134 158 120 164 102C170 84 168 62 158 46C146 27 124 21 100 21Z" fill="url(#${u})"/>
<g fill="${ESC}">${pinta(100,30,2.9,5)}${pinta(100,44,2.7,4.6)}</g>${esp(rosto)}
<rect x="80" y="108" width="40" height="28" rx="4" fill="#4a0f08"/>
<g class="queixo"><path d="M81 103H119C125 110 127 126 122 138C117 145 108 147.5 100 147.5C92 147.5 83 145 78 138C73 126 75 110 81 103Z" fill="#fff3df"/>
<g class="goela"><path d="M84 100H116C119 105 120 110 120 116V128C120 133 116 137 110 137H90C84 137 80 133 80 128V116C80 110 81 105 84 100Z" fill="#4a0f08"/><ellipse cx="100" cy="131" rx="11.5" ry="5.5" fill="#e0705a"/><path d="M100 126.5V133" stroke="#b94a3c" stroke-width="1.6" stroke-linecap="round"/><path d="M89.5 137L92.4 126L95.5 137ZM110.5 137L107.6 126L104.5 137ZM96.8 137v-3a1.5 1.5 0 0 1 3 0v3zM100.2 137v-3a1.5 1.5 0 0 1 3 0v3z" fill="#fffdf5"/></g></g>
<g class="dentes" fill="#fffdf5"><path d="M81.5 119C82 128 83.5 135 86 139C88.5 134 90 127 90.5 119ZM118.5 119C118 128 116.5 135 114 139C111.5 134 110 127 109.5 119Z"/><path d="M92 119v9.5a1.9 1.9 0 0 0 3.8 0v-9.5zM96.2 119v10.5a1.9 1.9 0 0 0 3.8 0v-10.5zM100 119v10.5a1.9 1.9 0 0 0 3.8 0v-10.5zM104.2 119v9.5a1.9 1.9 0 0 0 3.8 0v-9.5z"/></g>
<g class="focinho">${esp(almofada)}<path d="M86 96.5C89 93.5 111 93.5 114 96.5C116 101 108 109.5 100 109.5C92 109.5 84 101 86 96.5Z" fill="#9e402b"/><path d="M91.5 98.2Q100 95.8 108.5 98.2" stroke="#d98a75" stroke-width="2" fill="none" stroke-linecap="round"/></g></g></svg>`};

/* ---------- tucano-toco, de lado ---------- */
const PRETO='#14201c';
const ASA='M49.5 27C50.5 33 45 39.5 36 42.5L31 46 29.5 43.6 23.5 47 22.5 44.2 15 46C19 38 31 27 41 24C45 23 48.5 24 49.5 27Z';
const tucano=(cls='')=>`<svg class="tucano ${cls}" viewBox="0 0 104 62" aria-hidden="true">
<path class="asa2" d="${ASA}" fill="#0c1512"/>
<path d="M27 33L4 44.5Q1 49 5.5 52L31 44Z" fill="${PRETO}"/><path d="M19 42.5L9 50.5Q12 52.5 16 50.5L26 45Z" fill="#c8452a"/>
<ellipse cx="38" cy="35" rx="21" ry="12.5" fill="${PRETO}" transform="rotate(-14 38 35)"/>
<path d="M47 14C54 7 67 10 68 20C68 27 63 31 57 33L46 41L38 27Z" fill="${PRETO}"/>
<path d="M66.5 21C67 33 59 42 50 42.5C46 38 47 30 52 26C56 23 61 21.5 66.5 21Z" fill="#fff6e0"/>
<path d="M66 12.5C78 5 97 8 101 26C101.5 30 99.5 33 97 34.5C93 27 83 24.5 67 24Z" fill="#f7931e"/><path d="M69 12.5C79 7 92 9 98 19C90 13 79 12 69 15.5Z" fill="#ffc23d"/>
<path d="M67 23.5C80 23 91 26.5 97 34.5C88 33.5 76 31.5 67 28Z" fill="#e2591c"/>
<path d="M90 9.5C97 12.5 101.5 19 101 27C100.5 31 99 33.5 97 34.5C95 28.5 92 24 87 21.5C89.5 18 90.5 14 90 9.5Z" fill="${PRETO}"/><path d="M66.7 13.6V27" stroke="${PRETO}" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="60" cy="18" r="5.2" fill="#f58a1f"/><circle cx="60" cy="18" r="3.4" fill="#3aa6dd"/><circle cx="60.2" cy="18" r="2.2" fill="#000"/><circle cx="60.9" cy="17.2" r=".8" fill="#fff"/>
<path class="pe" d="M37 45V50.2L33.4 52.4M37 50.2L37.8 53M37 50.2L40.8 51.8M45 44V49.2L41.4 51.4M45 49.2L45.8 52M45 49.2L48.8 50.8" fill="none" stroke="#5f8497" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
<g class="asa"><path d="${ASA}" fill="#23342e"/><path d="M24 43.2C31 39.5 38 34.5 43.5 28.5M31.5 42.6C37 39.6 42 35.6 46 31.5" stroke="#0c1512" stroke-width="1.7" fill="none" stroke-linecap="round"/></g></svg>`;

/* ---------- ícones: miolo claro e contorno escuro, para aparecer em fundo claro e em fundo escuro ---------- */
const C=`stroke="${TINTA}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke"`;
const PATA=`<svg viewBox="0 0 30 30" fill="#f2a63a" ${C} aria-hidden="true"><path d="M15 14.5C18.8 14.5 23 18.2 23 22.3C23 25.5 20.3 27 18.1 26.2C16.6 25.7 16 25.3 15 25.3C14 25.3 13.4 25.7 11.9 26.2C9.7 27 7 25.5 7 22.3C7 18.2 11.2 14.5 15 14.5Z"/><ellipse cx="5.8" cy="13.8" rx="2.9" ry="3.6" transform="rotate(-24 5.8 13.8)"/><ellipse cx="11.2" cy="7.4" rx="3" ry="3.9" transform="rotate(-8 11.2 7.4)"/><ellipse cx="18.8" cy="7.4" rx="3" ry="3.9" transform="rotate(8 18.8 7.4)"/><ellipse cx="24.2" cy="13.8" rx="2.9" ry="3.6" transform="rotate(24 24.2 13.8)"/></svg>`;
const ARV=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.7 14h2.6v7.5h-2.6z" fill="#c08445" ${C}/><g fill="${TINTA}"><circle cx="12" cy="7.8" r="6.5"/><circle cx="7.2" cy="11.8" r="5.2"/><circle cx="16.8" cy="11.8" r="5.2"/><circle cx="12" cy="12.6" r="4.6"/></g><g fill="#4dbb83"><circle cx="12" cy="7.8" r="5.4"/><circle cx="7.2" cy="11.8" r="4.1"/><circle cx="16.8" cy="11.8" r="4.1"/><circle cx="12" cy="12.6" r="3.5"/></g><circle cx="10.3" cy="6.3" r="2.3" fill="#93e6b7"/><circle cx="6.3" cy="11" r="1.3" fill="#93e6b7"/></svg>`;
const BAND=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v19" stroke="${TINTA}" stroke-width="3.6" stroke-linecap="round"/><path d="M6 3v19" stroke="#f6e7c6" stroke-width="1.4" stroke-linecap="round"/><g class="pano"><path d="M7 4c4.5-2 7.5 2 13.5 0v9c-6 2-9-2-13.5 0z" fill="#d94a2c" ${C}/><path d="M8.3 5.4c3.8-1.3 6.7 1.7 10.9.9" stroke="#f08a6c" stroke-width="1.3" fill="none" stroke-linecap="round"/></g></svg>`;
const MARCO=`<svg viewBox="0 0 24 24" aria-hidden="true" ${C}><ellipse cx="12" cy="19.3" rx="8.6" ry="3.3" fill="#cfdad3"/><ellipse cx="12.7" cy="14.3" rx="6.2" ry="2.9" fill="#eef4ee"/><ellipse cx="11.4" cy="9.7" rx="4.4" ry="2.5" fill="#cfdad3"/><ellipse cx="12.3" cy="5.6" rx="2.8" ry="2" fill="#eef4ee"/></svg>`;
const MONTE=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 21L9 5l4.2 6.8L16 8.3 22.5 21z" fill="#6f9ea3" ${C}/><path d="M13.2 11.8L16 8.3 22.5 21H12z" fill="#4f7d85"/><path d="M9 5l3.1 5-1.9.9-1.5-1.7-2 1.9-.6-.2z" fill="#fff"/><path d="M16 8.3l1.8 3.5-1.2-.4-.9.9-.9-2.4z" fill="#fff"/></svg>`;
/* os estágios do território em disputa: trilha aberta (a placa), clareira (a fogueira) e acampamento (a barraca).
   A trilha fechada é a árvore; a conquista, a bandeira */
const TRILHA=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.700 4h2.600v17.500h-2.600z" fill="#c08445" ${C}/><path d="M4 6.500h12.500l4 3.500-4 3.500H4z" fill="#f6e7c6" ${C}/><path d="M7 10h7" stroke="#c08445" stroke-width="1.600" stroke-linecap="round"/></svg>`;
const CLAREIRA=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500C13 6.500 17.500 8.500 17.500 13.500C17.500 17 15 19 12 19C9 19 6.500 17 6.500 13.500C6.500 11 8 9.500 8.800 7.500C10 8.500 10.500 9.500 10.600 10.500C11.800 8.500 12.300 5.500 12 2.500Z" fill="#f2a63a" ${C}/><path d="M12 11C13 13 14.500 13.800 14.500 15.800C14.500 17.500 13.400 18.300 12 18.300C10.600 18.300 9.500 17.500 9.500 15.800C9.500 14.300 11.500 13.300 12 11Z" fill="#ffe27a"/><path d="M4.500 17.500L19.500 21.500M19.500 17.500L4.500 21.500" stroke="${TINTA}" stroke-width="4.600" stroke-linecap="round"/><path d="M4.500 17.500L19.500 21.500M19.500 17.500L4.500 21.500" stroke="#c08445" stroke-width="2.200" stroke-linecap="round"/></svg>`;
const TENDA=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500v3" stroke="${TINTA}" stroke-width="2.200" stroke-linecap="round"/><path d="M2.500 20.500L12 5.500L21.500 20.500Z" fill="#d94a2c" ${C}/><path d="M12 5.500L21.500 20.500H16Z" fill="#9d2f19"/><path d="M12 10.500L8.800 20.500H15.200Z" fill="#33110a"/></svg>`;
/* depois da gamificação: a ponte (a lembrança que resistiu ao tempo), o nó (a falsa segurança) e a mira */
const PONTE=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 5v14.500M20.500 5v14.500" stroke="${TINTA}" stroke-width="3" stroke-linecap="round"/><path d="M3.500 7.500q8.500 7 17 0" fill="none" stroke="#7a4a24" stroke-width="1.500"/><path d="M3.500 15q8.500 5 17 0" fill="none" stroke="${TINTA}" stroke-width="5.600" stroke-linecap="round"/><path d="M3.500 15q8.500 5 17 0" fill="none" stroke="#c08445" stroke-width="3.400" stroke-linecap="round"/><path d="M8 10.800v5.600M12 11.500v6M16 10.800v5.600" stroke="#7a4a24" stroke-width="1.300"/></svg>`;
const NO=`<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M2 12.500c4 0 6-1 8-3.500s6-2.500 6 1-5 5.500-7 2.500 3-4 6-1.500 4 1.500 7 1.500" stroke="${TINTA}" stroke-width="5.400"/><path d="M2 12.500c4 0 6-1 8-3.500s6-2.500 6 1-5 5.500-7 2.500 3-4 6-1.500 4 1.500 7 1.500" stroke="#c08445" stroke-width="3"/></g></svg>`;
const MIRA=`<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500" fill="#f6e7c6" stroke="${TINTA}" stroke-width="1.600"/><circle cx="12" cy="12" r="6" fill="#d94a2c"/><circle cx="12" cy="12" r="2.600" fill="#f6e7c6"/></svg>`;
/* a ponte de corda entre duas beiras, vista de lado. O quati que atravessa é posto por cima, pela tela (estilo.css, .pc) */
const ponte=()=>`<svg class="ponte" viewBox="0 0 320 84" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M0 84V50q22-8 44-2l18 6v30z" fill="#124d3c"/><path d="M320 84V50q-22-8-44-2l-18 6v30z" fill="#124d3c"/><path d="M0 50q22-8 44-2l18 6" fill="none" stroke="#4dbb83" stroke-width="3" stroke-linecap="round"/><path d="M320 50q-22-8-44-2l-18 6" fill="none" stroke="#4dbb83" stroke-width="3" stroke-linecap="round"/>
<g fill="#fff" opacity=".7"><ellipse cx="120" cy="80" rx="46" ry="6"/><ellipse cx="204" cy="82" rx="52" ry="5"/></g>
<path d="M58 56V30M262 56V30" stroke="#5b3620" stroke-width="6" stroke-linecap="round"/>
<path d="M58 34Q160 62 262 34" fill="none" stroke="#7a4a24" stroke-width="2"/>
<path d="M${Array.from({length:11},(_,i)=>{const x=76+i*16.800,t=(x-58)/204,y=k=>k+(4*t*(1-t))*14;return `${x.toFixed(1)} ${y(34).toFixed(1)}V${(y(54)).toFixed(1)}`}).join('M')}" stroke="#7a4a24" stroke-width="1.400"/>
<path d="M58 54Q160 82 262 54" fill="none" stroke="#0a2a21" stroke-width="9" stroke-linecap="round"/><path d="M58 54Q160 82 262 54" fill="none" stroke="#c08445" stroke-width="6" stroke-linecap="round"/><path d="M58 54Q160 82 262 54" fill="none" stroke="#7a4a24" stroke-width="6" stroke-dasharray="1.500 9"/></svg>`;
/* a corda com o nó: o laço apertado (.laco) se abre e a corda fica frouxa, sem nó (.solta); o quati que o desfez fica
   ao lado, posto pela tela (estilo.css, .nc). Sem animação, a corda já aparece solta (bichos.css) */
const CORDA='M88 30Q130 37 168 35c10-1 12-7 20-7s10 9 20 9s12-6 22-6Q262 31 300 28';
const LACO='M88 30Q130 37 176 36c13 0 17-7 22-15s20-7 20 4-17 19-25 10 8-15 21-8 20 5 30 4Q270 31 300 28';
const no=()=>`<svg class="no" viewBox="0 0 320 62" aria-hidden="true"><path d="M88 60V22M300 60V20" stroke="#5b3620" stroke-width="6" stroke-linecap="round"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="solta"><path d="${CORDA}" stroke="#0a2a21" stroke-width="7"/><path d="${CORDA}" stroke="#c08445" stroke-width="4"/><path d="M186 16l-4-8M198 13v-9M210 16l4-8" stroke="#0a2a21" stroke-width="2.200" opacity=".55"/></g>
<g class="laco"><path d="${LACO}" stroke="#0a2a21" stroke-width="7"/><path d="${LACO}" stroke="#c08445" stroke-width="4"/></g></g></svg>`;
Object.assign(TV,{onca,tucano,PATA,ARV,BAND,MARCO,MONTE,TRILHA,CLAREIRA,TENDA,PONTE,NO,MIRA,ponte,no});
})();
