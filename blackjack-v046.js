/* Luxe Arcade Blackjack update: five seats, splits, touch betting, payouts. */
(function(){'use strict';
let bj=null,selected=25,seat=0,animationTimer=null,sequence=0;
let previouslyVisible=new WeakSet(), leaving=false;
const sideRules={trips:30,straight:10,flush:5,straightFlush:40};
function sideResult(cs){const ranks=cs.map(c=>'A23456789TJQK'.indexOf(c.r==='10'?'T':c.r)+1).sort((a,b)=>a-b);const flush=cs.every(c=>c.s===cs[0].s),trips=ranks.every(n=>n===ranks[0]);const straight=new Set(ranks).size===3&&((ranks[1]===ranks[0]+1&&ranks[2]===ranks[1]+1)||ranks.join(',')==='1,12,13');return trips?'trips':straight&&flush?'straightFlush':straight?'straight':flush?'flush':null;}
function history(stake,returned){window.LUXResults?.record('Blackjack',stake,returned);}
function leave(){if(!bj)return;sequence++;if(bj.phase==='bet'){refund(bj.bets.reduce((a,b)=>a+b,0)+bj.side.reduce((a,b)=>a+b,0)+bj.pairs.reduce((a,b)=>a+b,0));}else if(bj.phase!=='done'){history(bj.invested,0);}bj=null;}
function changeSide(i,type){if(bj.phase!=='bet'||!bj.bets[i]||!spend(selected))return;bj[type][i]+=selected;seat=i;render();}

const $b=s=>document.querySelector(s), fmt=n=>Math.round(n).toLocaleString('en-US');
const denominations=[5,25,100,500];
const rank=c=>c.r;
const cardValue=h=>value(h.cards);
const isNatural=h=>h.cards.length===2&&value(h.cards)===21&&!h.split;
const sameRank=(a,b)=>a.r===b.r;
function bank(){return Math.max(0,Math.floor(Number(state.cash)||0));}
function spend(n){if(n>bank()||n<=0)return false;state.cash-=n;save();return true;}
function refund(n){state.cash+=n;save();}
function hand(cards,bet,split=false){return {cards,bet,split,done:false,result:'',returned:0};}
function create(){if(bj)leave();previouslyVisible=new WeakSet();bj={phase:'bet',bets:[0,0,0,0,0],side:[0,0,0,0,0],pairs:[0,0,0,0,0],seats:1,sideReturned:0,sideNotes:[],shoe:Array.from({length:6},()=>deck()).flat(),hands:[],dealer:[],turn:0,message:'Select a chip denomination and place bets using your cash balance.',lastBets:null,settled:[],invested:0,roundNet:0,reveal:0,modal:false};selected=25;seat=0;render();}
function takeCard(){if(!bj.shoe.length)bj.shoe=deck();return bj.shoe.pop();}
function setBet(i,n){
 if(bj.phase!=='bet'||i<0||i>4)return;
 const old=bj.bets[i],diff=n-old;
 if(!Number.isInteger(n)||n<0){bj.message='Select a valid chip amount.';render();return;}
 if(diff>bank()){bj.message=`Not enough money for this bet. You have ${fmt(bank())} available.`;render();return;}if(diff>0)spend(diff);else if(diff<0)refund(-diff);bj.bets[i]=n;seat=i;
 bj.message=diff>0?`Added $${fmt(diff)} to Hand ${i+1}. Tap another hand or DEAL CARDS.`:'Bet updated.';
 render();if(diff>0)animateChipToSeat(i,diff);}
function add(i,n){setBet(i,bj.bets[i]+n)}
function deal(){
 if(bj.phase!=='bet'||!bj.bets.some(Boolean))return;
 if(bj.shoe.length<24)bj.shoe=Array.from({length:6},()=>deck()).flat();bj.lastBets=bj.bets.slice();bj.invested=bj.bets.reduce((a,b)=>a+b,0)+bj.side.reduce((a,b)=>a+b,0)+bj.pairs.reduce((a,b)=>a+b,0);bj.sideReturned=0;bj.sideNotes=[];
 bj.hands=bj.bets.map(n=>n?[hand([],n)]:[]);bj.dealer=[];bj.order=[];for(let pass=0;pass<2;pass++){for(let i=0;i<5;i++)if(bj.hands[i].length){bj.hands[i][0].cards.push(takeCard());bj.order.push(i)}bj.dealer.push(takeCard());bj.order.push(-1);}
 bj.phase='dealing';bj.turn=0;bj.reveal=0;bj.modal=false;
 bj.message='Dealing cards from the shoe…';render();
 const token=++sequence;
 const count=2+bj.hands.reduce((n,g)=>n+(g[0]?.cards.length||0),0);
 function step(){
   if(token!==sequence||!bj||bj.phase!=='dealing')return;
   bj.reveal++;render();
   if(bj.reveal<count)setTimeout(step,340);
   else setTimeout(()=>{
     if(token!==sequence||!bj||bj.phase!=='dealing')return;
     bj.phase='play';for(let i=0;i<5;i++){const h=bj.hands[i][0];if(!h)continue;if(bj.side[i]){const kind=sideResult([...h.cards,bj.dealer[0]]);bj.sideReturned+=kind?bj.side[i]*(sideRules[kind]+1):0;bj.sideNotes.push('H'+(i+1)+' 21+3: '+(kind||'Loss'));}if(bj.pairs[i]){const [a,b]=h.cards;const odds=a.r!==b.r?0:a.s===b.s?25:('♥♦'.includes(a.s)=== '♥♦'.includes(b.s)?12:6);bj.sideReturned+=odds?bj.pairs[i]*(odds+1):0;bj.sideNotes.push('H'+(i+1)+' Pair: '+(odds?'Win':'Loss'));}}bj.message='Play each hand. Dealer stands on all 17s.';
     if(natural(bj.dealer))settle();else nextTurn();
   },440);
 }
 setTimeout(step,300);
}
function natural(cards){return cards.length===2&&value(cards)===21;}
function active(){const s=bj.hands[bj.turn];return s?.find(h=>!h.done)||null;}
function nextTurn(){while(bj.turn<5){const h=active();if(h){if(isNatural(h)||cardValue(h)===21){h.done=true;continue;}render();return;}bj.turn++;}dealerPlay();}
function hit(){const h=active();if(!h)return;h.cards.push(takeCard());if(cardValue(h)>=21)h.done=true;bj.message='Card dealt from dealer shoe.';nextTurn();}
function stand(){const h=active();if(!h)return;h.done=true;nextTurn();}
function split(){const h=active();if(!h||h.cards.length!==2||!sameRank(h.cards[0],h.cards[1])||bj.hands[bj.turn].length>=4||!spend(h.bet))return;bj.invested+=h.bet;const group=bj.hands[bj.turn],idx=group.indexOf(h);const a=hand([h.cards[0],takeCard()],h.bet,true),b=hand([h.cards[1],takeCard()],h.bet,true);group.splice(idx,1,a,b);bj.message='Split hands play independently. Split aces may be hit.';render();animateChipToSeat(bj.turn,h.bet);}
function double(){const h=active();if(!h||h.cards.length!==2||!spend(h.bet))return;bj.invested+=h.bet;h.bet*=2;h.cards.push(takeCard());h.done=true;nextTurn();}
function dealerPlay(){bj.phase='dealer';bj.message='Dealer reveals the hole card…';render();
 const token=++sequence;
 setTimeout(function drawDealer(){
  if(token!==sequence||!bj||bj.phase!=='dealer')return;
  if(value(bj.dealer)<17){bj.dealer.push(takeCard());bj.message='Dealer draws a card…';render();setTimeout(drawDealer,650);}
  else settle();
 },750);}
function settle(){if(!bj||bj.phase==='done')return;bj.phase='done';const dv=value(bj.dealer),dn=natural(bj.dealer);let won=bj.sideReturned||0;if(won)refund(won);bj.settled=[];for(let i=0;i<5;i++)for(const h of bj.hands[i]){const p=cardValue(h),pn=isNatural(h);let payout=0;if(p>21){h.result='Bust';}else if(pn&&!dn){payout=Math.floor(h.bet*2.5);h.result='Blackjack 3:2';}else if(dn&&!pn){h.result='Dealer blackjack';}else if(dv>21||p>dv){payout=h.bet*2;h.result='Win';}else if(p===dv){payout=h.bet;h.result='Push';}else h.result='Lose';h.returned=payout;if(payout){refund(payout);won+=payout;}bj.settled.push({i,payout,result:h.result});}bj.roundNet=won-bj.invested;history(bj.invested,won);window.luxCreditGame?.(bj.roundNet>0);
 bj.message=`Round complete · ${bj.roundNet>=0?'+':'−'}$${fmt(Math.abs(bj.roundNet))} ${bj.roundNet>=0?'profit':'loss'}.`;
 bj.modal=false;render();}
function repeat(mult){if(bj.phase!=='done')return;const bets=bj.lastBets.map(n=>n*mult),total=bets.reduce((a,b)=>a+b,0);if(total>bank()){bj.message=`Not enough money: need ${fmt(total)}, have ${fmt(bank())}.`;render();return;}bj.phase='bet';bj.side=[0,0,0,0,0];bj.pairs=[0,0,0,0,0];bj.sideReturned=0;bj.sideNotes=[];bj.bets=[0,0,0,0,0];bj.hands=[];bj.dealer=[];bj.modal=false;for(let i=0;i<5;i++)if(bets[i]){spend(bets[i]);bj.bets[i]=bets[i];}deal();}
function newBets(){bj.phase='bet';bj.side=[0,0,0,0,0];bj.pairs=[0,0,0,0,0];bj.sideReturned=0;bj.sideNotes=[];bj.bets=[0,0,0,0,0];bj.hands=[];bj.dealer=[];bj.modal=false;bj.turn=0;bj.message='Place new bets on any seats.';render();}
function cards(cs,hidden=false){return cs.map((c,i)=>{const fresh=!previouslyVisible.has(c);previouslyVisible.add(c);const motion=fresh?' bj-new-card':'';return hidden&&i===1?`<span class="bj-card bj-back${motion}">◆</span>`:`<span class="bj-card${motion} ${'♥♦'.includes(c.s)?'bj-red':''}"><span class="bj-corner">${c.r}</span><small>${c.s}</small><span class="bj-corner bj-corner-bottom">${c.r}</span></span>`}).join('');}
function render(){
 if(!bj)return;
 const betting=bj.phase==='bet',done=bj.phase==='done',playing=bj.phase==='play',h=playing?active():null;
 const dealing=bj.phase==='dealing';
 let visible=bj.reveal;
 const revealed=dealing?bj.order.slice(0,visible):[];const dealerCards=dealing?bj.dealer.slice(0,revealed.filter(i=>i===-1).length):bj.dealer;
 const seatHTML=Array.from({length:bj.seats},(_,i)=>{
   const group=bj.hands[i]||[],on=playing&&i===bj.turn;
   const shown=group.map(x=>{
      let cs=x.cards;
      if(dealing){const shownCount=revealed.filter(n=>n===i).length;cs=cs.slice(0,shownCount);}
      return `<div class="bj-hand">${cards(cs)}<span class="${x.result?'bj80-outcome '+(x.returned>x.bet?'bj80-win':x.returned===x.bet?'bj80-push':'bj80-loss'):''}">${x.result?(x.returned>x.bet?'WIN':x.returned===x.bet?'PUSH':'LOSE')+' · $'+fmt(x.returned):(!dealing&&x.cards.length?value(x.cards):'')}</span></div>`;
   }).join('');
   const stake=group.length?group.reduce((sum,x)=>sum+x.bet,0):bj.bets[i];
   return `<div class="bj-seat ${on?'bj-active':''} ${betting&&i===seat?'bj-selected':''}" id="seat-${i}"><span class="bj-seat-label">HAND ${i+1}</span><div class="bj-seat-cards">${shown}</div><div class="bj80-bets"><button class="bj80-side" data-side="pairs" data-index="${i}" ${!betting||!stake?'disabled':''}>PAIR<small>${bj.pairs[i]?'$'+fmt(bj.pairs[i]):'+'}</small></button><button class="bj80-main" data-seat="${i}" ${!betting?'disabled':''}>${stake?'$'+fmt(stake):'+ BET'}</button><button class="bj80-side" data-side="side" data-index="${i}" ${!betting||!stake?'disabled':''}>21+3<small>${bj.side[i]?'$'+fmt(bj.side[i]):'+'}</small></button></div></div>`;
 }).join('');
 page('Blackjack',`<section class="bj-app">
 <div class="bj-top"><span>PRIVATE TABLE · ${bj.seats} ${bj.seats===1?'HAND':'HANDS'}</span><strong>$${fmt(bank())} CASH</strong></div>
 <div class="bj-table bj80-table bj80-count-${bj.seats}"><div class="bj-dealer" id="dealer"><span>DEALER ${bj.dealer.length&&!playing&&!dealing?value(bj.dealer):''}</span>
 <div class="bj-shoe" aria-hidden="true">▰<small>SHOE</small></div><div class="bj-dealer-cards">${cards(dealerCards,playing||dealing)}</div></div>
 <div class="bj-seats">${seatHTML}</div>${betting?`<div class="bj80-count"><button id="bj80-minus" ${bj.seats===1?'disabled':''}>−</button><span>${bj.seats} / 5 hands</span><button id="bj80-plus" ${bj.seats===5?'disabled':''}>+</button></div>`:''}<div class="bj-table-caption">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</div></div>
 <p class="bj-message" role="status">${bj.message}</p><div id="bj-controls"></div><div id="bj-flying" aria-hidden="true"></div>
 ${done?`<div class="bj80-result" role="status">Returned $${fmt(bj.invested+bj.roundNet)} · Net ${bj.roundNet>=0?'+':'−'}$${fmt(Math.abs(bj.roundNet))}<small>${bj.sideNotes.join(' · ')}</small></div>`:''}
 </section>`);
 const controls=$b('#bj-controls');
 document.querySelectorAll('[data-side]').forEach(el=>el.onclick=()=>changeSide(+el.dataset.index,el.dataset.side));
 if(betting){$b('#bj80-plus').onclick=()=>{if(bj.seats<5){bj.seats++;render()}};$b('#bj80-minus').onclick=()=>{if(bj.seats>1){let i=--bj.seats;refund(bj.bets[i]+bj.side[i]+bj.pairs[i]);bj.bets[i]=bj.side[i]=bj.pairs[i]=0;seat=Math.min(seat,i-1);render()}};}

 document.querySelectorAll('[data-seat]').forEach(el=>{
  const i=Number(el.dataset.seat);
  el.onclick=()=>{if(betting){seat=i;add(i,selected);}};
  el.ondragover=e=>{if(betting)e.preventDefault()};
  el.ondrop=e=>{e.preventDefault();if(betting){seat=i;add(i,Number(e.dataTransfer.getData('text/plain'))||selected);}};
 });
 if(betting){
  controls.innerHTML=`<div class="bj-tray"><div class="bj-tray-label">SELECT A CHIP · TAP A HAND TO BET</div>
  <div class="bj-chiprow">${denominations.map(n=>`<button draggable="true" data-chip="${n}" class="bj-chip ${selected===n?'chosen':''}" >$${fmt(n)}</button>`).join('')}</div>
  <div class="bj-summary">Total wager: <b>$${fmt(bj.bets.reduce((a,b)=>a+b,0)+bj.side.reduce((a,b)=>a+b,0)+bj.pairs.reduce((a,b)=>a+b,0))}</b></div>
  <details class="bj80-rules"><summary>Side bet rules</summary>Pairs: mixed 6:1, colored 12:1, perfect 25:1. 21+3: flush 5:1, straight 10:1, trips 30:1, straight flush 40:1. Main wager required.</details><div class="bj-buttons bj-bet-actions"><button id="bj-clear">Clear Bets</button><button class="bj-primary" id="bj-deal" ${bj.bets.some(Boolean)?'':'disabled'}>DEAL CARDS <span>➜</span></button></div></div>`;
  controls.querySelectorAll('[data-chip]').forEach(el=>{el.onclick=()=>{selected=+el.dataset.chip;bj.message=`$${fmt(selected)} chip selected. Tap a hand to place it.`;render()};el.ondragstart=e=>e.dataTransfer.setData('text/plain',el.dataset.chip)});
  $b('#bj-clear').onclick=()=>{refund(bj.side.reduce((a,b)=>a+b,0)+bj.pairs.reduce((a,b)=>a+b,0));bj.side.fill(0);bj.pairs.fill(0);for(let i=0;i<5;i++)if(bj.bets[i])refund(bj.bets[i]);bj.bets.fill(0);render()};
  $b('#bj-deal').onclick=deal;
 }else if(playing){
  controls.innerHTML=`<div class="bj-turn">HAND ${bj.turn+1} · $${fmt(h.bet)} · Split ${bj.hands[bj.turn].indexOf(h)+1}/${bj.hands[bj.turn].length}</div>
  <div class="bj-buttons bj-play-actions"><button class="bj-primary" id="bj-hit">HIT</button><button id="bj-stand">STAND</button>
  <button id="bj-double" ${h.cards.length===2&&bank()>=h.bet?'':'disabled'}>DOUBLE</button>
  <button id="bj-split" ${h.cards.length===2&&sameRank(h.cards[0],h.cards[1])&&bj.hands[bj.turn].length<4&&bank()>=h.bet?'':'disabled'}>SPLIT</button></div>`;
  $b('#bj-hit').onclick=hit;$b('#bj-stand').onclick=stand;$b('#bj-double').onclick=double;$b('#bj-split').onclick=split;
 }else if(done){
  controls.innerHTML=`<div class="bj-buttons bj-repeat"><button class="bj-primary" id="bj-repeat">Repeat main bets</button><button id="bj-new">New Bet</button></div>`;
  $b('#bj-repeat').onclick=()=>repeat(1);$b('#bj-new').onclick=newBets;
 }else controls.innerHTML='<div class="bj-dealing-label">DEALING IN PROGRESS…</div>';

}
function animateChipToSeat(i,amount){
 const target=document.getElementById(`seat-${i}`), origin=document.querySelector(`[data-chip="${selected}"]`)||document.querySelector('.bj-chip');
 if(!target||!origin)return;
 const a=origin.getBoundingClientRect(),b=target.getBoundingClientRect();
 const count=Math.min(3,Math.max(1,Math.ceil(amount/100)));
 for(let j=0;j<count;j++){
  const token=document.createElement('span');token.className='bj-fly bj-bet-fly';
  token.textContent='◉';token.style.left=(a.left+a.width/2)+'px';token.style.top=(a.top+a.height/2)+'px';
  token.style.setProperty('--dx',(b.left+b.width/2-a.left-a.width/2)+'px');
  token.style.setProperty('--dy',(b.top+b.height*.83-a.top-a.height/2)+'px');
  token.style.animationDelay=(j*90)+'ms';token.style.zIndex='99999';document.body.append(token);
  token.addEventListener('animationend',()=>token.remove(),{once:true});
 }
}
function animate(from,to,amount){const a=document.getElementById(from),b=document.getElementById(to),layer=$b('#bj-flying');if(!a||!b||!layer)return;const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();const chip=document.createElement('span');chip.className='bj-fly';chip.textContent='◉';chip.style.left=(ar.left+ar.width/2)+'px';chip.style.top=(ar.top+ar.height/2)+'px';chip.style.setProperty('--dx',(br.left+br.width/2-ar.left-ar.width/2)+'px');chip.style.setProperty('--dy',(br.top+br.height/2-ar.top-ar.height/2)+'px');document.body.append(chip);chip.addEventListener('animationend',()=>chip.remove(),{once:true});}
const oldPage78=page; // page is wrapped by later modules, this guard remains in the chain.
page=function(title,body){if(bj&&title!=='Blackjack')leave();return oldPage78(title,body)};
blackjack=create;
})();
