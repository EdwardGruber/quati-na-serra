// O personagem: quati montanhista, de lado, escalando e no cume. Devolve SVG em texto.
(()=>{
const TV=globalThis.TV??={};
let uid=0;
const PELO='#96602f',SOMBRA='#7a4a24',PERTO='#8a562c',LONGE='#5b3620',PATA='var(--qp,#2a1810)',CREME='#f4e2cb',LENCO='#c8452a',LENCO2='#a93a22',OURO='#e9a81f',OCRE='#b9801a',CORDA='#ecd3ae';
/* o colchonete: mais escuro que o fundo da carta de Aquecimento (#6fd3cf), para não sumir nela; as cintas, mais claras que a carta do chefão (#071f18).
   PATA (patas, anéis do rabo e lanterna) é uma variável: quati.css a clareia na carta do chefão, onde o tom de sempre some no fundo */
const rolo=(x,y,w,h,a,b)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h/2}" fill="#3fa9a6"/><rect x="${x+h/2}" y="${y+2.5}" width="${w-h}" height="3" rx="1.5" fill="#8fe0db"/><path d="M${a} ${y}v${h}M${b} ${y}v${h}" stroke="#14524f" stroke-width="2.5"/>`;
const RABO='M46 64C30 60 24 42 31 18C33 7 23 3 18 12C6 42 12 78 42 84Z';
/* a cabeça, de perfil, olhando para a direita. O pescoço é a bola de centro (99,58) e raio 12: é em torno dela que a cabeça gira,
   e por isso nenhum giro abre vão. Quem usa a cabeça em outra pose leva esse ponto para cima do pescoço do corpo. */
const CAB=`<g class="cab"><g class="facho" fill="#ffe9a0"><path d="M130 35L176 18L180 46Z" opacity=".16"/><path d="M130 35L206 8L212 54Z" opacity=".08"/></g>
<g class="orelha"><circle cx="97" cy="33" r="9" fill="${LONGE}"/><circle cx="97.5" cy="34" r="5" fill="#f1dcc2"/></g>
<circle cx="99" cy="58" r="12" fill="${PELO}"/>
<path d="M88 62C84 43 98 28 116 32C127 34 133 43 146 48C152 51 151 58 145 59C134 61 126 68 114 71C102 73 91 71 88 62Z" fill="${PELO}"/>
<path d="M118 56C129 51 140 53 148 56C140 61 128 67 117 68C111 66 112 58 118 56Z" fill="${CREME}"/>
<path d="M103 43C109 35 122 39 128 46C120 52 105 53 103 43Z" fill="#33200f"/>
<path d="M93 40C100 31 113 29 125 35" fill="none" stroke="${LENCO}" stroke-width="4.5" stroke-linecap="round"/><rect x="122" y="30.5" width="9" height="8.5" rx="2.5" style="fill:${PATA}" transform="rotate(24 126 35)"/><circle cx="129.5" cy="36" r="2.4" fill="#ffe27a"/>
<ellipse class="sb0" cx="111" cy="35.5" rx="6" ry="2.5" fill="${CREME}" transform="rotate(8 111 35)"/><ellipse class="sob" cx="112" cy="37" rx="7" ry="2.3" fill="${CREME}" transform="rotate(24 112 37)"/><ellipse cx="108" cy="55" rx="6.5" ry="3" fill="${CREME}"/>
<g class="o1"><circle cx="115" cy="45" r="4.2" fill="#0e0703"/><circle class="ambar" cx="115" cy="45" r="4.8" fill="#f0b429"/><circle class="ambar" cx="116" cy="45" r="2.5" fill="#0e0703"/><circle cx="116.5" cy="43.5" r="1.5" fill="#fff"/><path class="palp" d="M108 37L123 40L123 44.5L108 40Z" fill="#33200f"/></g>
<path class="o2" d="M110 47q5-7 10 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
<path class="b1" d="M124 63q9 0 15-4" fill="none" stroke="#33200f" stroke-width="2" stroke-linecap="round"/><path class="b2" d="M124 65q7-5 15-4" fill="none" stroke="#33200f" stroke-width="2" stroke-linecap="round"/>
<ellipse cx="148" cy="51.5" rx="5" ry="4.2" fill="#1a0e07"/><ellipse cx="147" cy="50" rx="1.6" ry="1" fill="#8d7466"/></g>`;
const perna=(x,y,w,cor,cls)=>`<g class="pe ${cls}" style="transform-origin:${x}px ${y+3}px"><path d="M${x} ${y}V100" stroke="${cor}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x} 103h7" style="stroke:${PATA}" stroke-width="7" stroke-linecap="round"/></g>`;
/* quati montanhista de perfil: lenço, mochila, corda e lanterna de cabeça; classes: respira, olha, fixo, anda, feliz, teima, triste */
const quati=(cls='',st='')=>{const u='tvq'+(++uid);return `<svg class="quati ${cls}" style="${st}" viewBox="0 0 156 112" aria-hidden="true">
<defs><clipPath id="${u}"><path d="${RABO}"/></clipPath></defs>
<g class="rabo"><path d="${RABO}" fill="#a86d40"/><g clip-path="url(#${u})" style="stroke:${PATA}" stroke-width="8"><path d="M4 7l36 6M2 25l42 5M0 43h44M2 61l42-6M14 80l32-16"/></g></g>
${perna(56,78,11,LONGE,'b')}${perna(97,78,10,LONGE,'a')}
<path d="M36 76C34 57 52 47 72 49C92 49 106 56 107 70C108 85 94 91 76 91C56 92 39 91 36 76Z" fill="${PELO}"/>
<path d="M40 66C48 52 66 47 84 50C94 51 102 56 105 63C90 56 60 54 40 66Z" fill="${SOMBRA}"/>
<path d="M50 84C62 78 88 78 100 82C94 90 84 91 76 91C64 92 54 91 50 84Z" fill="#dcae7c"/>
${perna(46,80,12,PERTO,'a')}${perna(87,80,11,PERTO,'b m')}
<path d="M71 54C74.5 64 74.5 79 71 89.8" fill="none" stroke="${OURO}" stroke-width="4.6"/><rect x="69.2" y="69" width="8" height="7" rx="1.8" fill="${OCRE}"/><rect x="71.6" y="71" width="3.2" height="3" rx=".8" fill="${OURO}"/>
<g class="mochila"><rect x="49" y="30" width="38" height="27" rx="9" fill="${OURO}"/><path d="M49 42h38" stroke="${OCRE}" stroke-width="3"/><rect x="62" y="40" width="12" height="9" rx="2.5" fill="${OCRE}"/>${rolo(46,21,44,12,57,79)}<circle cx="50" cy="49" r="7" fill="none" stroke="${CORDA}" stroke-width="3.5"/><circle cx="50" cy="49" r="3.5" fill="none" stroke="#c9ab80" stroke-width="2"/></g>
${CAB}
<path d="M87.6 53.5C87 61 91 68.5 99 69C103.5 69.3 107.5 67 109.4 63.5C109.6 67 109 71 107 74.5L100 92L92.5 80C87 76 84.5 66 87.6 53.5Z" fill="${LENCO}"/>
<path d="M89.5 70C93 76 100 77.5 105.5 74" fill="none" stroke="#ffb59f" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/></svg>`};

const anel=(d,w=14,a='6 10')=>`<path d="${d}" fill="none" stroke="#a86d40" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" style="stroke:${PATA}" stroke-width="${w}" stroke-dasharray="${a}" stroke-dashoffset="-7"/>`;
/* a rocha, nas coordenadas do quati que escala: a face sobe de (89,112) a (115.4,-18); as mãos e os pés ficam sobre essa linha */
const dedos=(x,y)=>`<circle cx="${x}" cy="${y}" r="5.8" style="fill:${PATA}"/><path d="M${x+1.2} ${y+3.9}l6 1M${x+2} ${y+.4}l5.8 1.2M${x+2.7} ${y-3.1}l5.8 1.4" style="stroke:${PATA}" stroke-width="3.2" stroke-linecap="round"/>`;
/* quati agarrado na rocha, de olho no cume; a parede fica à direita */
const quatiEscala=(cls='')=>`<svg class="quati fixo qesc ${cls}" viewBox="0 0 140 176" aria-hidden="true">
<g class="rabo3">${anel('M48 124C34 132 26 146 32 163')}</g>
<path d="M50 123C62 124 76 118 88 109" fill="none" stroke="${LONGE}" stroke-width="10.5" stroke-linecap="round"/><path d="M87.5 110.5l2-9" style="stroke:${PATA}" stroke-width="7.5" stroke-linecap="round"/>
<path d="M66 75C78 70 92 58 101.5 44" fill="none" stroke="${LONGE}" stroke-width="9.5" stroke-linecap="round"/>${dedos(102.5,40.5)}
<g transform="rotate(14 56 98)"><rect x="16" y="66" width="27" height="42" rx="10" fill="${OURO}"/><path d="M16 82h27" stroke="${OCRE}" stroke-width="3"/>${rolo(18,56,26,12,25,37)}
<ellipse cx="56" cy="98" rx="20" ry="34" fill="${PELO}"/><path d="M44 70C36 84 35 112 44 128C38 114 38 84 44 70Z" fill="${SOMBRA}"/><ellipse cx="66" cy="102" rx="9" ry="24" fill="#dcae7c"/>
<path d="M41 76C50 84 64 85 75 78" fill="none" stroke="${OURO}" stroke-width="4.5" stroke-linecap="round"/><circle cx="25" cy="98" r="7" fill="none" stroke="${CORDA}" stroke-width="3.5"/><circle cx="25" cy="98" r="3.5" fill="none" stroke="#c9ab80" stroke-width="2"/></g>
<g class="lenco"><path d="M54 64C45 65 38 73 27 70C32 80 45 81 56 72Z" fill="${LENCO}"/><path d="M55 68C48 73 45 82 37 86C47 88 56 82 60 73Z" fill="${LENCO2}"/></g>
<g transform="translate(-37 2) rotate(-46 99 58)"><g class="mira">${CAB}</g></g>
<path d="M50.5 63C51.5 68 56 72 62.5 72C67.5 72 72 69 73.8 64.5C75.5 68 76 72 75 76L71 84L65.5 79C58 78.5 51 73 50.5 63Z" fill="${LENCO}"/>
<path d="M51 118L70 102" stroke="${PERTO}" stroke-width="15.5" stroke-linecap="round"/><path d="M68 103C76 98 83 96 90 95" fill="none" stroke="${PERTO}" stroke-width="10.5" stroke-linecap="round"/><path d="M90.5 96l2-9" style="stroke:${PATA}" stroke-width="8" stroke-linecap="round"/>
<path d="M65 78C74 86 88 78 97 67" fill="none" stroke="${PERTO}" stroke-width="11" stroke-linecap="round"/>${dedos(98,63.5)}</svg>`;

/* quati no cume, de costas, com o focinho de perfil: classe tras olha o caminho, frente olha a serra.
   São duas cabeças (esquerda e direita) e a nuca: a virada troca de uma para a outra, sem espelhar nada no meio do caminho. */
const quatiCume=(cls='frente')=>`<svg class="quati fixo qcume ${cls}" viewBox="0 0 150 176" aria-hidden="true">
<g class="rabo2">${anel('M88 150C116 150 133 128 131 100C130 82 123 70 126 50',15)}</g>
<path d="M58 150v15M88 150v15" stroke="${LONGE}" stroke-width="13" stroke-linecap="round"/><path d="M52 170h13M82 170h13" style="stroke:${PATA}" stroke-width="8" stroke-linecap="round"/>
<path d="M50 84C39 104 35 132 42 152C52 162 94 162 104 152C111 132 107 104 96 84Z" fill="${PELO}"/>
<path d="M50 84C39 104 35 132 42 152C46 156 52 158 58 159C50 136 50 106 58 84Z" fill="${SOMBRA}"/>
<path d="M51 94C40 100 35 114 39 128" fill="none" stroke="${PERTO}" stroke-width="11" stroke-linecap="round"/><circle cx="39" cy="130" r="6" style="fill:${PATA}"/>
<path d="M95 94C106 100 111 114 107 128" fill="none" stroke="${PERTO}" stroke-width="11" stroke-linecap="round"/><circle cx="107" cy="130" r="6" style="fill:${PATA}"/>
<path d="M61 62A12 12 0 0 1 85 62L88 92H58Z" fill="${PELO}"/><path d="M61 62A12 12 0 0 1 64.5 53.5C63.5 62 64 78 66 92H58Z" fill="${SOMBRA}"/>
<g class="cL"><g transform="translate(172 4) scale(-1 1)"><g class="gL">${CAB}</g></g></g>
<g class="cN"><g class="cN2"><circle cx="59" cy="42" r="8.5" fill="${LONGE}"/><circle cx="87" cy="42" r="8.5" fill="${LONGE}"/><ellipse cx="73" cy="57" rx="20" ry="18.5" fill="${PELO}"/><path d="M55 60C52 50 58 42 66 40C60 46 58 54 60 64Z" fill="${SOMBRA}"/><path d="M54 53C61 47 85 47 92 53" fill="none" stroke="${LENCO}" stroke-width="4.5" stroke-linecap="round"/></g></g>
<g class="cR"><g transform="translate(-26 4)"><g class="gR">${CAB}</g></g></g>
<path d="M58 67C62 76 84 76 88 67L90 80C84 87 62 87 56 80Z" fill="${LENCO}"/>
<rect x="52" y="92" width="42" height="48" rx="11" fill="${OURO}"/><path d="M52 109h42" stroke="${OCRE}" stroke-width="3"/><rect x="64" y="115" width="18" height="14" rx="3" fill="${OCRE}"/><path d="M73 109v6" stroke="${OCRE}" stroke-width="3"/>
${rolo(45,81,56,14,58,88)}
<circle cx="94" cy="113" r="8" fill="none" stroke="${CORDA}" stroke-width="3.5"/><circle cx="94" cy="113" r="4" fill="none" stroke="#c9ab80" stroke-width="2"/>
<g class="lenco"><path d="M77 75C88 69 97 74 108 67C105 80 92 84 78 82Z" fill="${LENCO}"/><path d="M77 79C86 82 92 91 103 91C94 98 82 94 75 84Z" fill="${LENCO2}"/></g>
<rect x="70" y="74" width="10" height="10" rx="4" fill="${LENCO2}"/></svg>`;
/* só a cara, de perfil: para o pino que marca o lugar na faixa da serra */
const quatiCara=()=>`<svg class="quati fixo" viewBox="84 21 72 54" aria-hidden="true">${CAB}</svg>`;
Object.assign(TV,{quati,quatiEscala,quatiCume,quatiCara});
})();
