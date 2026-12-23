// Cataratas, parede, faixa da serra e mundo do cume. Devolve SVG em texto. Usa TV.quati e TV.regras.
(()=>{
const TV=globalThis.TV??={};
let uid=0;
const R=()=>TV.regras,CUMES=()=>R().CUMES,PICO=()=>CUMES()[CUMES().length-1].alt;
const mil=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g,'.'),mt=v=>mil(v)+' m',n=v=>+(+v).toFixed(1);
const periodo=(h=new Date().getHours())=>{return h>=6&&h<17?'dia':h>=17&&h<19?'tarde':'noite'};
/* depois do Pico há um cume sem nome a cada PASSO metros; cume(j) é o de número j, e seguinte(alt), o número do primeiro acima de alt */
const PASSO=()=>{const p=R().cumeDepois(PICO());return p&&p.alt>PICO()?p.alt-PICO():1400};
const cume=j=>{const C=CUMES();return j<=C.length?C[j-1]:{n:j,alt:PICO()+(j-C.length)*PASSO(),nome:''}};
const seguinte=alt=>{const C=CUMES(),i=C.findIndex(c=>c.alt>alt);return i>=0?i+1:C.length+Math.floor((alt-PICO())/PASSO())+1};
/* copa da mata numa peça só: lombadas de x0 até passar de x1, na altura y, fechando embaixo em yb */
const mata=(x0,x1,y,yb,r=20,dx=26)=>{let d=`M${x0} ${yb}V${y}`,x=x0,i=0;while(x<x1){x+=dx;const rr=r+((i*23)%7)-3;d+=`A${rr} ${rr} 0 0 1 ${x} ${y+((i*37)%11)-5}`;i++}return d+`V${yb}Z`};
const bolas=L=>L.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
/* põe o SVG de um bicho no desenho: largura w, com o ponto (ax, ay) da caixa dele em (x, y) */
const poe=(svg,x,y,w,ax,ay,giro='')=>{const m=/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(svg),vw=m?+m[1]:156,vh=m?+m[2]:112,h=w*vh/vw;
  return `<g transform="translate(${n(x-ax*w)} ${n(y-ay*h)})${giro}">${svg.replace('<svg',`<svg width="${n(w)}" height="${n(h)}"`)}</g>`};
const LUA='M14.2 4.7A15 15 0 1 1 1.1-15A12 12 0 1 0 14.2 4.7Z';
const FOLIOLO='M0 0C6-14 20-24 40-26C34-10 20 0 0 0Z';
const samambaia=(x,y,s,cls)=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="${cls}">${[-150,-128,-104,-80,-56,-32].map((a,i)=>`<path d="${FOLIOLO}" transform="rotate(${a+30}) scale(${1+(i%3)*.18})"/>`).join('')}</g></g>`;
const nevoa=(u,cor='nv')=>`<radialGradient id="${u}n"><stop style="stop-color:var(--${cor})" stop-opacity=".95"/><stop offset=".6" style="stop-color:var(--${cor})" stop-opacity=".5"/><stop offset="1" style="stop-color:var(--${cor})" stop-opacity="0"/></radialGradient>`;

/* O mapa: as Cataratas, com o quati de olho no Pico da Prova.
   São três camadas, porque o título da tela fica preso ao canto de cima, à esquerda, e a cena, ao pé:
   estrelas (medidas da tela, a partir do canto do título, sempre fora das letras), o Pico com o sol ou a lua
   (medidas da tela, a partir do canto direito) e as Cataratas (desenho de 600 x 300 que cresce com a altura). */
function cena(per,comQuati='olha fixo',extra=''){
  const u='c'+(++uid);
  const sup=[[-58,16],[-34,18],[68,14],[91,19],[117,15],[277,15],[301,20],[327,14],[436,18],[461,15]],
    inf=[[-70,13],[-46,22],[-20,16],[60,13],[83,22],[111,24],[136,11],[266,11],[290,22],[317,22],[341,12],[424,16],[448,22],[474,13]],
    meio=[[174,19],[196,22],[220,22],[241,17]];
  const corpo=(L,a,b)=>`<path fill="url(#${u}a)" d="${L.map(([x,w])=>`M${n(x-w/2)} ${a}q${n(w/2)}-6 ${w} 0l${n(w*.14)} ${b-a}h${n(-w*1.28)}z`).join('')}"/>`;
  const fios=G=>[0,1,2].map(k=>`<path class="queda k${k}" d="${G.map(([L,a,b,o])=>L.map(([x,w],i)=>(i+o)%3===k?`M${n(x-w*.25)} ${a+2}V${b}M${n(x+w*.05)} ${a+8}V${b}M${n(x+w*.3)} ${a}V${b}`:'').join('')).join('')}"/>`).join('');
  return `<svg aria-hidden="true"><defs>
<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--c1)"/><stop offset=".62" style="stop-color:var(--c2)"/></linearGradient>
<linearGradient id="${u}a" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--q1)"/><stop offset="1" style="stop-color:var(--q2)"/></linearGradient>
<linearGradient id="${u}r" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--p1)"/><stop offset="1" style="stop-color:var(--p2)"/></linearGradient>
<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient>
${nevoa(u)}</defs>
<rect width="100%" height="100%" fill="url(#${u}s)"/>
<g class="estrelas" fill="#fff">${[[286,14],[322,38],[356,10],[396,30],[432,52],[470,16],[506,40],[26,112],[70,128],[118,106],[150,134],[270,130],[300,118],[340,112],[388,132],[452,108],[496,128]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1:1.6}"/>`).join('')}</g>
<svg x="100%" width="1" height="1" style="overflow:visible"><g class="astros"><circle class="sol" cx="-92" cy="80" r="17"/><path class="lua" transform="translate(-92 80) scale(1.13)" d="${LUA}"/></g>
<g class="nuvens" fill="#fff"><g><ellipse cx="-236" cy="110" rx="24" ry="7"/><ellipse cx="-244" cy="105" rx="12" ry="8"/><ellipse cx="-229" cy="104" rx="10" ry="7"/></g></g>
<path style="fill:var(--s1)" d="M-262 250L-208 203 -165 158 -146 167 -110 114 -93 124 -67 76 -52 62 -33 28 -16 62 -4 54 22 107 37 100V250Z"/>
<path d="M-33 28L-16 62 -4 54 22 107 37 100V250H-9L-23 131Z" fill="#000" opacity=".1"/>
<path style="fill:var(--sn)" d="M-33 28L-16 62 -25 57 -29 72 -38 57 -46 68 -52 62Z"/><path style="fill:var(--sn)" opacity=".7" d="M-110 114l17 10-8 1-5 11-7-12z"/>
<path d="M-33 28v-17" style="stroke:var(--tit)" stroke-width="2.2" stroke-linecap="round"/><path class="pano2" style="transform-origin:-33px 16px" d="M-32 11c5 2 8-1 14 2c-6 2-10 1-14 7z" fill="#f0b429"/>
<g class="nuvens" fill="#fff"><g class="n2"><ellipse cx="-10" cy="104" rx="22" ry="6"/><ellipse cx="-16" cy="99" rx="11" ry="7"/></g></g></svg>
<svg viewBox="-100 -70 600 300" preserveAspectRatio="xMidYMax slice" width="100%" height="100%">
<path style="fill:var(--s2)" d="M-110 100L-96 70 -72 52 -50 68 -22 50 0 68 24 62 46 74 84 48 104 60 142 44 166 58 200 50 232 70 262 52 290 72 322 50 350 66 378 46 410 70 434 54 460 72 486 52 510 78V100Z"/>
<path style="fill:var(--sn)" opacity=".55" d="M142 44l9 7-6 0-3 6-5-5zM84 48l9 7-6 0-3 6-5-5z"/>
<path style="fill:var(--m1)" d="${mata(-114,500,92,152)}"/>
<g class="iris" fill="none" stroke-width="4"><path d="M196 176A92 92 0 0 1 380 176" stroke="#e8674a"/><path d="M200 176A88 88 0 0 1 376 176" stroke="#f3c64b"/><path d="M204 176A84 84 0 0 1 372 176" stroke="#5fbf8a"/><path d="M208 176A80 80 0 0 1 368 176" stroke="#5a9fd6"/></g>
<path d="M-100 102h18l6-6h68l8 4h58l6-6h76l10-4 8-6h100l8 8 6 4h74l10 6h56l8-6h60l6 4h14v110H-100z" fill="url(#${u}g)"/>
<path style="stroke:var(--g3)" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none" d="M20 118h22M8 138h30M148 104v22M152 142h12M256 106v20M364 116h20M372 140h22M46 160h10M352 158h14M-92 120h20M8 108v20M396 112v22M-96 160h12M488 160h10"/>
<g style="fill:var(--m2)">${bolas([[-80,99,9],[-64,98,11],[-12,100,10],[2,97,9],[19,104,12],[36,100,15],[53,96,11],[150,90,7],[158,95,10],[254,89,8],[264,95,11],[344,95,9],[359,103,14],[374,100,12],[389,97,10],[404,105,13],[420,98,10],[484,100,11],[497,98,9]])}</g>
${corpo(meio,90,186)}${corpo(sup,98,136)}${fios([[meio,90,186,0],[sup,98,136,1]])}
<path d="M-88 134h86l4 10h-94zM38 134h112l4 10H34zM252 134h110l4 10H250zM414 134h82l4 10h-90z" style="fill:var(--g2)"/>
<g style="fill:var(--m2)">${bolas([[-88,137,7],[-2,137,6],[42,136,8],[52,138,5],[74,138,4],[101,137,5],[148,137,8],[255,137,8],[309,137,5],[352,136,8],[362,138,6],[412,137,7],[497,137,6]])}</g>
${corpo(inf,142,184)}${fios([[inf,142,184,1]])}
<path d="M-100 182q50-7 100 0t100 0 100 0 100 0 100 0 100 0v50H-100z" fill="url(#${u}r)"/>
<g class="brilhos" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M88 200h34"/><path d="M140 210h52"/><path d="M306 206h30"/></g>
<path stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".4" d="M96 218h22M178 198h26M-40 204h30M424 212h34"/>
<g class="nevoas"><ellipse cx="96" cy="184" rx="78" ry="17" fill="url(#${u}n)"/><ellipse cx="208" cy="186" rx="76" ry="24" fill="url(#${u}n)"/><ellipse cx="306" cy="184" rx="78" ry="17" fill="url(#${u}n)"/></g>
<ellipse cx="208" cy="160" rx="44" ry="20" fill="url(#${u}n)" opacity=".5"/><ellipse cx="-46" cy="184" rx="66" ry="15" fill="url(#${u}n)"/><ellipse cx="448" cy="184" rx="66" ry="15" fill="url(#${u}n)"/>
<path d="M204 232c0-18 12-28 36-29q26-5 52 0c22 1 34 11 36 29z" style="fill:var(--g2)"/><path d="M222 212q20-8 44-6" style="stroke:var(--g3)" stroke-width="3" fill="none" stroke-linecap="round"/>
${extra}<g class="salto">${poe(TV.quati(comQuati),268.5,205,96.7,.48,.951)}</g>
<g style="fill:var(--m3)"><path d="M-100 222H96V232H-100zM352 222H500V232H352z"/>${samambaia(72,236,1.15,'ramo f1')}${samambaia(110,240,.8,'ramo f2')}${samambaia(336,238,.9,'ramo f2')}${samambaia(26,236,1.2,'ramo f2')}${samambaia(378,236,1.2,'ramo f1')}${samambaia(-48,238,1.2,'')}${samambaia(452,238,1.2,'')}</g>
<g class="vagalumes" fill="#f6f29a">${bolas([[86,170,1.9],[120,196,1.9],[156,150,1.9],[240,120,1.9],[318,176,1.9]])}</g></svg></svg>`;
}
const onda=(de,para)=>`<svg class="onda" viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true"><rect width="400" height="26" fill="${para}"/><path d="M0 0h400v8q-50 12-100 0t-100 0-100 0T0 8z" fill="${de}"/><path d="M0 12q50 12 100 0t100 0 100 0 100 0" fill="none" stroke="#6fd3cf" stroke-width="7"/><path class="corre" d="M-80 12q50 12 100 0t100 0 100 0 100 0 100 0" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="14 40" stroke-linecap="round"/></svg>`;

/* `grande`: o pano do Pico da Prova, maior e com contorno, para o dourado se ver de longe */
const mastro=(x,y,h=28,cls='',cor='#c8452a',d=0,grande=false)=>`<g class="finca ${cls}" style="--d:${d}s;transform-origin:${x}px ${y}px"><path d="M${x} ${y}v${-h}" stroke="#0a2a21" stroke-width="3" stroke-linecap="round"/><path d="M${x} ${y}v${-h}" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".5"/><path class="pano2" style="transform-origin:${x}px ${y-h+7}px" d="M${x+1} ${y-h}${grande?'c11 6 19-3 32 5c-11 6-19 3-32 17z':'c7 4 12-2 20 3c-7 4-12 2-20 11z'}" fill="${cor}"${grande?' stroke="#825018" stroke-width="1.500" stroke-linejoin="round"':''}/></g>`;
/* marco de pedras, para o trecho da trilha que ainda não tem cume anterior */
const marco=(x,y)=>`<g fill="#e3dccb" stroke="#0a2a21" stroke-opacity=".45" stroke-width="1.2"><ellipse cx="${x}" cy="${y-4}" rx="10" ry="5.5"/><ellipse cx="${x+1.5}" cy="${y-12}" rx="7" ry="4.5"/><ellipse cx="${x-.5}" cy="${y-19}" rx="4.5" ry="3.5"/></g>`;
/* o clarão da lanterna é recortado pelo pano da barraca: sem isso, o disco passava do chão e da lona */
const barraca=u=>`<g class="barraca"><clipPath id="${u}b"><path d="M0 44L30 0L60 44Z"/></clipPath><path d="M0 44L30 0L60 44Z" fill="#c8452a"/><path d="M30 0L60 44H44Z" fill="#9d2f19"/><path d="M30 8L21 44H39Z" fill="#33110a"/><path d="M30 0v-7" stroke="#0a2a21" stroke-width="2.5" stroke-linecap="round"/><g clip-path="url(#${u}b)"><circle class="lume" cx="30" cy="36" r="5" fill="#ffe27a"/><circle class="lume" cx="30" cy="36" r="14" fill="#ffe27a" opacity=".25"/></g></g>`;

/* as Cataratas vistas de longe e de cima; lado é a cor da mata que fecha as pontas */
const QUEDAS=[12,30,56,84,104,130,150];
const miniCat=(x,y,s=1,lado='m1')=>`<g transform="translate(${x} ${y}) scale(${s})"><path style="fill:var(--m1)" d="${mata(-24,204,10,40,15,19)}"/>
<path d="M-12 14h208v42H-12z" style="fill:var(--g1)"/><g style="fill:var(--m2)">${bolas([[6,13,5],[48,14,6],[74,13,7],[122,14,5],[170,13,6]])}</g>
<path style="fill:var(--q1)" d="${QUEDAS.map(cx=>`M${cx-1} 13q8-4 16 0l3 34h-22z`).join('')}"/><path class="queda k1" style="stroke-width:1.5" d="${QUEDAS.map(cx=>`M${cx+3} 17v28M${cx+10} 15v30`).join('')}"/>
<path d="M-12 44q26-5 52 0t52 0 52 0 52 0v24H-12z" style="fill:var(--p1)"/><ellipse cx="92" cy="45" rx="104" ry="9" style="fill:var(--nv)" opacity=".6"/>
<g style="fill:var(--${lado})">${bolas([[-16,34,16],[-12,58,17],[200,34,16],[196,58,17]])}</g></g>`;

/* fim de rodada: a parede de perto, o cume logo acima e as Cataratas lá embaixo.
   O desenho tem 520 de largura para a altura mandar sempre: tela larga vê mais dos lados, e o cume nunca é cortado. */
/* A face que o quati sobe é uma reta, de (204,222) a (260,64). O lugar dele nela vai de 0 (o cume anterior, embaixo) a 1
   (logo abaixo do próximo); a mão de cima fica sobre a reta, e a bandeira do cume, à direita, nunca é coberta. */
const QS=.52,FACE=[[223.8,166],[255,78]];
const paredeLugar=f=>{f=Math.min(1,Math.max(0,+f||0));return `translate(${n(FACE[0][0]+(FACE[1][0]-FACE[0][0])*f-QS*107.6)}px,${n(FACE[0][1]+(FACE[1][1]-FACE[0][1])*f-QS*51.9)}px)`};
function parede(per,modo='escala',f=.5){
  const u='p'+(++uid);
  return `<svg viewBox="-60 0 520 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--c1)"/><stop offset=".8" style="stop-color:var(--c2)"/></linearGradient>
<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient>
${nevoa(u)}</defs>
<rect x="-60" width="520" height="230" fill="url(#${u}s)"/>
<g class="estrelas" fill="#fff">${[[-30,30],[14,84],[40,16],[110,14],[150,40],[190,18],[132,84],[236,30],[348,22],[376,60],[430,36]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1:1.6}"/>`).join('')}</g>
<circle class="sol" cx="72" cy="40" r="15"/><path class="lua" transform="translate(72 40)" d="${LUA}"/>
<path style="fill:var(--s1)" d="M-70 214L-44 150 -20 166 30 120 46 130 84 70 96 78 122 34 138 62 150 54 190 130 214 110 274 204V214Z"/><path style="fill:var(--sn)" d="M122 34l16 28-8-3-5 10-7-12-7 6z"/>
<path style="fill:var(--s2)" d="M-70 214L-50 176 -24 190 20 160 44 172 80 132 108 156 140 126 176 164 210 140 280 210V214Z"/>
<g class="nuvens" fill="#fff"><g><ellipse cx="150" cy="96" rx="26" ry="7"/><ellipse cx="142" cy="91" rx="12" ry="8"/></g><g class="n2"><ellipse cx="70" cy="150" rx="22" ry="6"/><ellipse cx="78" cy="146" rx="10" ry="6"/></g></g>
<path style="fill:var(--m1)" d="${mata(-66,290,190,232,15,22)}"/>
${miniCat(42,178,.58)}
<g class="nevoas"><ellipse cx="92" cy="212" rx="62" ry="9" fill="url(#${u}n)"/><ellipse cx="178" cy="208" rx="60" ry="12" fill="url(#${u}n)"/></g>
<path d="M92 240L150 214 204 222 260 64 274 58 290 40 304 44 320 64 338 60 372 104 410 118 470 148V240Z" fill="url(#${u}g)"/>
<path d="M260 64L274 58 290 40 296 66 262 150 232 218 204 222Z" fill="#fff" opacity=".1"/><path d="M304 44L320 64 338 60 372 104 410 118 470 148V240H330Z" fill="#000" opacity=".14"/>
<path style="stroke:var(--g3)" stroke-width="3" stroke-linecap="round" opacity=".8" fill="none" d="M300 84h24M310 120h34M270 156h20M320 176h40M246 198h24M356 140h26M300 216h22M420 170h26"/>
<g style="stroke:var(--tit)"><path d="M291 41v-27" stroke-width="3" stroke-linecap="round"/><path d="M292 14l19 6-19 7z" fill="none" stroke-width="2" stroke-dasharray="3 3"/></g>
${modo==='acampa'?`<path d="M90 240L113 201Q115 197.500 121 197.500H251Q257 197.500 260 201L282 240Z" style="fill:var(--g2)"/><path d="M122 199.500H250" fill="none" style="stroke:var(--g3)" stroke-width="3" stroke-linecap="round"/><g transform="translate(126 161) scale(.84)">${barraca(u)}</g>${poe(TV.quati('olha fixo'),219,198.500,66,.48,.951)}`
:`<g class="sobe-q" style="transform:${paredeLugar(f)}"><g transform="scale(${QS}) rotate(8 70 88)">${TV.quatiEscala().replace('<svg','<svg width="140" height="176"')}</g></g>`}
<g class="vagalumes" fill="#f6f29a">${bolas([[60,170,1.9],[120,150,1.9],[200,120,1.9]])}</g></svg>`;
}

/* a faixa da serra no mapa: oito cumes, do mais baixo ao mais alto, e um pino com a cara do quati onde você está
   (o quati inteiro é o da cena de cima: um por tela).
   Até o Pico da Prova, são os oito do jogo. Depois dele, a janela anda: o Pico fica para trás, com a bandeira dourada,
   e aparecem os cumes sem nome, com o próximo sempre no sétimo lugar e mais serra no fundo.
   Os nomes ficam numa linha própria, embaixo, onde o quati e as bandeiras nunca chegam. */
const larg=t=>[...t].reduce((s,c)=>s+(/\d/.test(c)?.62:c===' '?.27:c==='.'||c===','?.3:c==='º'?.42:c==='m'?.9:/[A-ZÀ-Ú]/.test(c)?.68:.56),0);
function faixa(ALT){
  ALT=Math.max(0,+ALT||0);
  const u='f'+(++uid),C=CUMES(),N=C.length,pico=PICO(),W=328,B=109,F=15;
  const X=i=>18+i*33.5,T=[null].concat(C.map((c,i)=>[X(i+1),B-80*Math.sqrt(c.alt/pico)])),S=i=>[T[i][0]+15,T[i][1]+10];
  const nx=seguinte(ALT),off=ALT<pico?0:nx-(N-1),ps=nx-1-off,ns=nx-off,px=cume(nx);
  const a0=nx>1?cume(nx-1).alt:0,f=Math.min(1,Math.max(0,(ALT-a0)/(px.alt-a0)));
  const P=off?[[0,T[1][1]+5],[X(1)-24,T[1][1]+13]]:[[0,B],[22,B-2]];
  for(let i=1;i<=N;i++){P.push(T[i]);if(i<N)P.push(S(i))}
  const [p0,p1,g]=ps<1?[P[1],T[1],f]:f<.3?[T[ps],S(ps),f/.3]:[S(ps),T[ns],(f-.3)/.7];
  const qx=p0[0]+(p1[0]-p0[0])*g,qy=p0[1]+(p1[1]-p0[1])*g,L=A=>A.map(p=>n(p[0])+' '+n(p[1])).join('L');
  const feito=P.filter(p=>p[0]<qx).concat([[qx,qy]]),resto=[[qx,qy]].concat(P.filter(p=>p[0]>qx));
  const ganho=i=>off+i<nx,VERDE=['#3f9a80','#3a9179','#368a73','#32836d','#2f7d68','#2c7763','#29715e','#266b59'];
  const monte=i=>{const [x,y]=T[i],hb=15+(B-y)*.3;return `<path d="M${n(x-hb)} ${B}L${n(x)} ${n(y)}L${n(x+hb)} ${B}Z" fill="${ganho(i)?'#b9ece8':VERDE[Math.min(i,8)-1]}"/><path d="M${n(x)} ${n(y)}L${n(x+hb)} ${B}H${n(x+hb*.25)}Z" fill="#000" opacity=".13"/>${i>4?`<path d="M${n(x)} ${n(y)}l5 15-4-3-2 6-3-6-3 3z" fill="#fff" opacity="${ganho(i)?1:.8}"/>`:''}`};
  const alto=x=>Math.abs(x-qx)<15?44:13;   // a bandeira do cume em que o pino está sobe acima dele
  const band=i=>{const [x,y]=T[i];return off+i===N?`<path d="M${n(x)} ${n(y)}v-30" stroke="#f3fbf8" stroke-width="2" stroke-linecap="round"/><path class="pano2" style="transform-origin:${n(x)}px ${n(y-26)}px" d="M${n(x+1)} ${n(y-30)}l13 4.500-13 5z" fill="#f0b429"/>`
    :ganho(i)?`<path d="M${n(x)} ${n(y)}v${-alto(x)}" stroke="#f3fbf8" stroke-width="2" stroke-linecap="round"/><path d="M${n(x+1)} ${n(y-alto(x))}l10 3.500-10 4z" fill="#c8452a"/>`:''};
  /* a linha dos nomes: o próximo cume e a Prova, afastados um do outro quando os cumes são vizinhos */
  const pl=N-off,rot=[];
  if(nx!==N)rot.push({t:px.nome||mt(px.alt),x:X(ns),c:''});
  rot.push(pl>=1?{t:'Prova',x:X(pl),c:' rpv'}:{t:'Prova',x:0,c:' rpv',atras:12});
  rot.forEach(r=>{r.w=larg(r.t)*F+4;r.min=2+r.w/2+(r.atras||0);r.cx=Math.min(W-2-r.w/2,Math.max(r.min,r.x))});
  rot.sort((a,b)=>a.x-b.x);
  if(rot.length>1){const [a,b]=rot,aperto=(a.w+b.w)/2+8-(b.cx-a.cx);
    if(aperto>0){a.cx-=aperto/2;b.cx+=aperto/2;const e=a.min-a.cx;if(e>0){a.cx+=e;b.cx+=e}const d=b.cx-(W-2-b.w/2);if(d>0){b.cx-=d;a.cx-=d}}}
  const nomes=rot.map(r=>(r.atras?`<path d="M10 ${B+7}l-8 5.500 8 5.500z" fill="#f0b429"/>`:`<path d="M${n(r.x)} ${B+1.5}v4" stroke="${r.c?'#f0b429':'#f3fbf8'}" stroke-width="2" stroke-linecap="round"/>`)+`<text x="${n(r.cx)}" y="${B+18}" text-anchor="middle" class="rot${r.c}">${r.t}</text>`).join('');
  return `<div class="faixa" role="img" aria-label="Altitude: ${mt(ALT)}. Faltam ${mt(px.alt-ALT)} para o ${R().cumeDepois(ALT).nome}."><svg viewBox="0 0 ${W} 132" aria-hidden="true"><defs>
<linearGradient id="${u}d" gradientUnits="userSpaceOnUse" x1="292" x2="328"><stop stop-color="#124d3c"/><stop offset="1" stop-color="#124d3c" stop-opacity="0"/></linearGradient>
<linearGradient id="${u}e" gradientUnits="userSpaceOnUse" x1="0" x2="30"><stop stop-color="#b9ece8" stop-opacity="0"/><stop offset="1" stop-color="#b9ece8" stop-opacity=".8"/></linearGradient></defs>
<path d="M254 ${B}L294 ${B-62} 304 ${B-52} 320 ${B-86} 328 ${B-76}V${B}Z" fill="url(#${u}d)"/>${off?`<path d="M0 ${B}V${B-22}L8 ${B-30} 20 ${B-16} 36 ${B}Z" fill="url(#${u}e)"/>`:''}
${Array.from({length:N},(_,i)=>monte(N-i)).join('')}
<path d="M0 ${B}H${W}" stroke="#f3fbf8" stroke-width="1.5" opacity=".2"/>
<path d="M${L(resto)}" fill="none" stroke="#f3fbf8" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".75"/>
<path d="M${L(feito)}" fill="none" stroke="#c8452a" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>
${Array.from({length:N},(_,i)=>band(i+1)).join('')}
<g transform="translate(${n(qx)} ${n(qy)})"><path d="M0 0C-3.500-7-12.500-10.500-12.500-20.500A12.500 12.500 0 1 1 12.500-20.500C12.500-10.500 3.500-7 0 0Z" fill="#f3fbf8" stroke="#0a2a21" stroke-width="2" stroke-linejoin="round"/>${TV.quatiCara().replace('<svg','<svg x="-10.200" y="-29" width="21.600" height="16.200"')}</g>
${nomes}</svg></div>`;
}

/* o mundo da cena do cume: das Cataratas, embaixo, à serra que vem depois, em cima.
   Medidas que as telas usam para a câmera: 400 x 960, com o cume em y = 533.
   A mata de baixo continua para além dos 960: quando o painel desce, em "Olhar adiante", o que aparece é mata, e não o fundo da tela. */
const MW=400,MH=960,CY=533;
/* a serra sem nome, que só aparece do Pico em diante: é meio transparente, e por isso nenhuma estrela fica atrás dela */
const GIGANTE=[[-90,620],[-10,560],[46,250],[80,300],[150,60],[176,110],[200,-30],[300,-30],[330,90],[352,50],[410,260],[490,420],[490,620]];
const dentro=(x,y,P)=>{let d=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)d=!d}return d};
function mundo(c){
  const u='w'+(++uid),ult=c.alt>=PICO(),px=cume(seguinte(c.alt)),k=seguinte(c.alt-.5);
  const ant=[k-1,k-2].map(j=>j>0?cume(j):null);   // os dois cumes anteriores, do mais perto ao mais longe
  /* cada cume parece mais alto que o anterior: do 4º em diante, neve no alto da pedra; do 6º, nuvens abaixo do topo; no Pico, a bandeira é dourada */
  const num=seguinte(c.alt-.5),nuvem=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="46" ry="11"/><ellipse cx="-18" cy="-9" rx="20" ry="13"/><ellipse cx="12" cy="-12" rx="24" ry="16"/></g>`;
  /* o sol ou a lua fica atrás do Pico da Prova. No Pico e depois dele, a serra sem nome ocupa esse lugar e é meio transparente:
     o astro vai para o céu livre, à esquerda, e o clarão dele é recortado pela serra, para nada aparecer através da montanha */
  const GIG='M'+GIGANTE.map(p=>p.join(' ')).join('L')+'Z',[ax,ay]=ult?[62,124]:[246,112];
  /* letreiro de uma ou mais linhas; as de baixo descem em "em", porque a letra cresce quando a câmera encolhe o mundo */
  const rot=(x,y,L,a='start')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="rot">${[].concat(L).map((t,i)=>i?`<tspan x="${x}" dy="1.06em">${t}</tspan>`:t).join('')}</text>`;
  /* nome comprido (Pico da Prova) quebra em dois, para caber ao lado da bandeira sem sair da tela */
  const nomeAlt=a=>(a.nome?a.nome.length>9?[a.nome.slice(0,a.nome.indexOf(' ')),a.nome.slice(a.nome.indexOf(' ')+1)]:[a.nome]:[]).concat(mt(a.alt));
  const passado=(a,x,y,d,xr,yr,lado)=>{if(!a)return marco(x,y+2);const L=nomeAlt(a);return mastro(x,y,24,'',a.alt===PICO()?'#f0b429':'#e8674a',d)+rot(xr,yr-(L.length-2)*9,L,lado)};
  return `<svg viewBox="0 0 ${MW} ${MH}" aria-hidden="true"><defs>
<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--c1)"/><stop offset=".56" style="stop-color:var(--c2)"/></linearGradient>
<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient>
${nevoa(u)}
<radialGradient id="${u}h"><stop style="stop-color:var(--halo)" stop-opacity=".9"/><stop offset="1" style="stop-color:var(--halo)" stop-opacity="0"/></radialGradient>
<linearGradient id="${u}v" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--nv)" stop-opacity="0"/><stop offset=".55" style="stop-color:var(--nv)" stop-opacity=".9"/><stop offset="1" style="stop-color:var(--nv)" stop-opacity=".96"/></linearGradient>
<linearGradient id="${u}k" gradientUnits="userSpaceOnUse" x1="0" y1="448" x2="0" y2="508"><stop style="stop-color:var(--c2)"/><stop offset="1" style="stop-color:var(--c2)" stop-opacity="0"/></linearGradient>
${ult?`<mask id="${u}a" maskUnits="userSpaceOnUse" x="-90" y="-200" width="580" height="900"><rect x="-90" y="-200" width="580" height="900" fill="#fff"/><path d="${GIG}"/></mask>`:''}
<mask id="${u}m"><path class="risca" pathLength="1" stroke-dasharray="1" d="M200 912C262 892 300 868 292 838C284 806 170 806 114 772C150 734 262 722 240 680C222 644 146 650 166 612C178 584 196 566 186 540" fill="none" stroke="#fff" stroke-width="12"/></mask></defs>
<rect x="-90" width="580" height="${MH}" fill="url(#${u}s)"/>
<g class="estrelas" fill="#fff">${Array.from({length:22},(_,i)=>[(i*137+30)%400,(i*83+12)%430,i%4?1.2:2]).filter(([x,y])=>!ult||!dentro(x,y,GIGANTE)).map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
<g class="sobe a0"><g${ult?` mask="url(#${u}a)"`:''}><circle cx="${ax}" cy="${ay}" r="120" fill="url(#${u}h)"/><circle class="astro2" cx="${ax}" cy="${ay}" r="40"/></g></g>
${ult?`<g class="sobe a0"><path style="fill:var(--s1)" opacity=".5" d="${GIG}"/></g>`:''}
<g class="sobe a1"><path style="fill:var(--s1)" d="M-90 520L-10 470 40 372 62 392 110 300 128 318 168 236 186 262 240 64 262 150 276 136 322 300 344 276 410 420 490 500V620H-90Z"/>
<path style="fill:var(--sn)" d="M240 64L262 150 252 141 245 160 237 141 230 158 222 130Z"/><path style="fill:var(--sn)" opacity=".7" d="M110 300l18 18-9 0-5 12-9-12zM168 236l18 26-9-3-6 12-9-14z"/>
<path d="M240 64L262 150 276 136 322 300 344 276 410 420 490 500V620H300Z" fill="#000" opacity=".07"/>
${ult?'':`<g class="alvo"><path d="M240 64v-24" stroke="#0a2a21" stroke-width="3" stroke-linecap="round"/><path class="pano2" style="transform-origin:240px 47px" d="M241 40c8 4 14-2 22 3c-8 4-14 2-22 12z" fill="#f0b429"/></g>${rot(228,58,['Pico da Prova',mt(PICO())],'end')}`}</g>
<g class="nevoas sobe a1"><ellipse cx="120" cy="330" rx="150" ry="26" fill="url(#${u}n)"/><ellipse cx="330" cy="350" rx="120" ry="22" fill="url(#${u}n)"/></g>
<g class="sobe a2"><path style="fill:var(--s2)" d="M-90 480L-10 440 36 350 60 372 106 282 134 322 158 300 204 398 238 350 262 372 300 276 326 318 348 300 410 392 490 440V640H-90Z"/>
<path style="fill:var(--sn)" opacity=".6" d="M106 282l28 40-12-4-8 14-11-16-8 8zM300 276l26 42-11-5-8 13-10-16-8 6z"/><path d="M300 276L326 318 348 300 410 392 490 440V640H330Z" fill="#000" opacity=".08"/></g>
<g class="nevoas sobe a2"><ellipse cx="90" cy="430" rx="130" ry="22" fill="url(#${u}n)"/><ellipse cx="300" cy="446" rx="130" ry="20" fill="url(#${u}n)"/></g>
<g class="sobe a3"><path style="fill:var(--s3)" d="M-90 540L-10 520 26 462 52 480 96 424 122 448 150 470 190 500 238 470 262 440 312 372 338 408 360 396 410 470 490 520V660H-90Z"/>
<path d="M312 372L338 408 360 396 410 470 490 520V660H340Z" fill="#000" opacity=".1"/>
${ult||px.alt>=PICO()?'':`<g class="prox"><path d="M276 548C290 536 286 500 292 462C297 430 304 400 312 376" fill="none" stroke="#fff" stroke-width="2.600" stroke-dasharray="2 8" stroke-linecap="round" opacity=".9"/><path d="M312 372v-24" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><path d="M313 348l19 6-19 7z" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/>${rot(304,340,[px.nome,mt(px.alt)],'end')}</g>`}</g>
<g class="cortina"><rect x="-90" y="-40" width="580" height="548" fill="url(#${u}k)"/><ellipse cx="80" cy="470" rx="170" ry="60" fill="url(#${u}n)"/><ellipse cx="320" cy="480" rx="180" ry="56" fill="url(#${u}n)"/><ellipse cx="200" cy="420" rx="200" ry="50" fill="url(#${u}n)"/></g>
<rect x="-90" y="548" width="580" height="360" fill="url(#${u}v)"/>
<g class="nevoas"><ellipse cx="40" cy="560" rx="130" ry="26" fill="url(#${u}n)"/><ellipse cx="372" cy="580" rx="120" ry="24" fill="url(#${u}n)"/><ellipse cx="10" cy="640" rx="110" ry="30" fill="url(#${u}n)"/><ellipse cx="396" cy="660" rx="90" ry="26" fill="url(#${u}n)"/></g>
<path d="M146 ${CY}H286L302 562 324 574 352 630 374 642 410 700 490 800V${MH}H-90V800L-10 724 26 678 50 666 84 606 110 596 130 556Z" fill="url(#${u}g)"/>
<path d="M146 ${CY}L130 556 110 596 84 606 50 666 26 678 -10 724 -90 800V870L70 700 120 640 176 580 206 ${CY}Z" fill="#fff" opacity=".1"/>
<path d="M286 ${CY}L302 562 324 574 352 630 374 642 410 700 490 800V${MH}H300L286 700 300 640 262 580Z" fill="#000" opacity=".14"/>
<path style="stroke:var(--g3)" stroke-width="3.500" stroke-linecap="round" opacity=".8" fill="none" d="M170 556h30M236 574h36M120 630h30M300 618h26M196 660h44M70 706h36M320 690h40M150 716h30M258 740h34"/>
${num>=4?`<path style="fill:var(--sn)" d="M146 ${CY}H286L302 562 292 557 284 572 270 560 256 578 240 562 224 576 208 560 192 574 176 558 160 572 142 552 130 556Z"/><path d="M286 ${CY}L302 562 292 557 284 572 270 560 262 568 262 ${CY}Z" fill="#000" opacity=".08"/>`:''}
${num>=6?`<g class="nuv" style="fill:var(--nv)">${nuvem(60,668,1.1)}${nuvem(352,700,1.2)}${nuvem(338,618,.7)}${nuvem(-20,752,1)}${nuvem(300,772,.9)}</g>`:''}
<path style="fill:var(--m1)" d="M-90 832L-10 812 30 790 70 776 114 768 150 786 190 816 250 866 -90 910Z"/><g style="fill:var(--m1)">${bolas([[-60,822,15],[-24,812,14],[20,796,14],[52,784,13],[86,774,12],[130,776,13],[160,796,12],[192,822,12]])}</g>
<path style="fill:var(--m2)" d="M490 892L410 872 360 850 320 838 292 834 262 846 220 872 160 912 490 940Z"/><g style="fill:var(--m2)">${bolas([[466,884,15],[428,874,14],[390,862,14],[352,848,13],[318,838,12],[276,842,12],[244,860,12],[210,882,12]])}</g>
<path style="fill:var(--m3)" d="${mata(-96,496,898,MH+620,18,32)}"/>${miniCat(104,896,1.06,'m3')}<path style="fill:var(--m3)" d="${mata(-96,496,961,MH+620,18,32)}"/>
<path mask="url(#${u}m)" d="M200 912C262 892 300 868 292 838C284 806 170 806 114 772C150 734 262 722 240 680C222 644 146 650 166 612C178 584 196 566 186 540" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
${passado(ant[1],292,836,.5,318,828,'start')}
${passado(ant[0],114,770,1.1,102,758,'end')}
${rot(150,888,'Cataratas, 0 m','middle')}
${mastro(264,CY+2,112,'topo',c.alt===PICO()?'#f0b429':'#c8452a',2,c.alt===PICO())}
<g transform="translate(102 ${CY-171})">${TV.quatiCume('tras').replace('<svg','<svg width="150" height="176"')}</g>
<g class="vagalumes" fill="#f6f29a">${bolas([[60,800,2.2],[330,820,2.2],[120,860,2.2]])}</g></svg>`;
}
/* o acampamento: a barraca, o quati e uma coisa a mais para cada cume passado (n, de 0 a 8), nesta ordem: lampião, rede,
   fogueira, varal, luneta, canoa, mastro e, no Pico da Prova, a bandeira dourada. Só se desenha o que já existe: não há
   lugar vazio à espera. Tudo o que importa fica entre x = 50 e x = 350, que é o que a tela de 320 px mostra. */
const COISAS=['lampião','rede','fogueira','varal','luneta','canoa','mastro','bandeira dourada'];
function acampamento(per,n=0){
  const u='a'+(++uid),tem=k=>n>=k;
  const rede=`<g><path d="M66 190V140M124 190V136" stroke="#5b3620" stroke-width="5" stroke-linecap="round"/><path d="M66 148Q96 186 124 144Q100 168 66 148Z" fill="#f6e7c6" stroke="#0a2a21" stroke-opacity=".4" stroke-width="1.2"/><path d="M72 154Q97 180 119 151M80 160Q98 176 112 158" fill="none" stroke="#c8452a" stroke-width="2.4"/></g>`;
  const varal=`<g><path d="M258 190V128M344 190V124" stroke="#5b3620" stroke-width="4" stroke-linecap="round"/><path d="M258 132Q300 142 344 128" fill="none" stroke="#f6e7c6" stroke-width="1.6"/><path d="M270 135l14 2-1 16-13-2z" fill="#6fd3cf"/><path d="M292 138h12v9l-4 7h-5l1-7h-4z" fill="#f0b429"/><path d="M314 136l13-2 2 15-13 2z" fill="#f3fbf8"/><g fill="none" stroke="#0a2a21" stroke-opacity=".35" stroke-width="1"><path d="M270 135l14 2-1 16-13-2z"/><path d="M292 138h12v9l-4 7h-5l1-7h-4z"/><path d="M314 136l13-2 2 15-13 2z"/></g></g>`;
  const canoa=`<g><path d="M52 196Q84 214 122 194L116 205Q86 214 58 205Z" fill="#9d2f19"/><path d="M52 196Q84 214 122 194Q86 204 52 196Z" fill="#e8674a"/><path d="M70 189l34 14" stroke="#c08445" stroke-width="3" stroke-linecap="round"/><path d="M104 203l8 3-3-8z" fill="#c08445"/></g>`;
  const lamp=`<g><path d="M202 197V140q0-7 8-7" fill="none" stroke="#5b3620" stroke-width="4" stroke-linecap="round"/><path d="M210 133v5" stroke="#0a2a21" stroke-width="1.6"/><circle class="lume" cx="210" cy="146" r="15" fill="#ffe27a" opacity=".28"/><path d="M205 138h10l2 4v9l-2 3h-10l-2-3v-9z" fill="#0a2a21"/><path d="M206.500 142h7v9h-7z" fill="#ffe27a"/></g>`;
  const fogo=`<g><circle class="lume" cx="232" cy="188" r="24" fill="#ffe27a" opacity=".22"/><path d="M232 170c2 7 9 9 9 17c0 6-4 10-9 10s-9-4-9-10c0-4 3-6 4-10c2 2 3 3 3 5c2-3 3-7 2-12z" fill="#f2a63a"/><path d="M232 184c1.500 3 4 4 4 7c0 3-2 5-4 5s-4-2-4-5c0-2 3-4 4-7z" fill="#ffe27a"/><path d="M220 195l24 6M244 195l-24 6" stroke="#33110a" stroke-width="5" stroke-linecap="round"/></g>`;
  const luneta=`<g><path d="M326 199l8-24M342 199l-8-24M334 175v24" stroke="#0a2a21" stroke-width="2.6" stroke-linecap="round"/><path d="M322 178l24-13" stroke="#0a2a21" stroke-width="8" stroke-linecap="round"/><path d="M322 178l24-13" stroke="#f0b429" stroke-width="5" stroke-linecap="round"/><path d="M339 168.700l7-3.800" stroke="#f6e7c6" stroke-width="5" stroke-linecap="round"/></g>`;
  return `<svg viewBox="-60 0 520 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--c1)"/><stop offset=".8" style="stop-color:var(--c2)"/></linearGradient>${nevoa(u)}</defs>
<rect x="-60" width="520" height="230" fill="url(#${u}s)"/>
<g class="estrelas" fill="#fff">${[[-30,30],[14,84],[60,22],[110,50],[150,26],[196,64],[236,18],[280,58],[376,30],[430,56]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%3?1:1.6}"/>`).join('')}</g>
<circle class="sol" cx="92" cy="44" r="15"/><path class="lua" transform="translate(92 44)" d="${LUA}"/>
<path style="fill:var(--s1)" d="M-70 190L-30 120 0 140 44 92 66 110 120 70 150 104 196 84 240 120 300 34 322 78 336 70 380 132 410 118 470 160V190Z"/><path style="fill:var(--sn)" d="M300 34l22 44-10-5-6 12-9-15-9 8z"/>
<g style="stroke:var(--tit)"><path d="M300 35v-22" stroke-width="3" stroke-linecap="round"/><path d="M301 13l17 5-17 6z" fill="none" stroke-width="2" stroke-dasharray="3 3"/></g>
<path style="fill:var(--s2)" d="M-70 196L-40 150 -10 166 30 136 60 150 100 118 140 150 180 128 222 160 262 132 300 164 340 138 390 170 430 150 470 180V196Z"/>
<g class="nuvens" fill="#fff"><g><ellipse cx="180" cy="62" rx="26" ry="7"/><ellipse cx="172" cy="57" rx="12" ry="8"/></g></g>
<path style="fill:var(--m1)" d="${mata(-66,470,168,232,15,22)}"/>
<g class="nevoas"><ellipse cx="60" cy="178" rx="70" ry="9" fill="url(#${u}n)"/><ellipse cx="350" cy="176" rx="80" ry="10" fill="url(#${u}n)"/></g>
<path style="fill:var(--m3)" d="M-60 196Q200 176 460 196V232H-60Z"/><ellipse cx="200" cy="204" rx="170" ry="13" style="fill:var(--m2)" opacity=".55"/>
${tem(7)?mastro(128,192,112,'',tem(8)?'#f0b429':'#c8452a',.2,tem(8)):''}
${tem(2)?rede:''}${tem(4)?varal:''}
<g transform="translate(136 157) scale(.9)">${barraca(u)}</g>
${tem(6)?canoa:''}${tem(1)?lamp:''}${tem(3)?fogo:''}
${poe(TV.quati('olha fixo'),276,199,62,.5,.951)}
${tem(5)?luneta:''}
<g class="vagalumes" fill="#f6f29a">${bolas([[40,160,1.9],[226,128,1.9],[372,150,1.9]])}</g></svg>`;
}
const coisas=n=>COISAS.slice(0,Math.max(0,Math.min(COISAS.length,n|0)));
Object.assign(TV,{periodo,cena,parede,paredeLugar,faixa,mundo,onda,mil,mt,acampamento,coisas});
})();
