const $=id=>document.getElementById(id);
const COLORS=[{k:"W",n:"Branco"},{k:"U",n:"Azul"},{k:"B",n:"Preto"},{k:"R",n:"Vermelho"},{k:"G",n:"Verde"}];
const state={cards:[],grimorio:[],auth:null,sb:null,catalog:{cards:[],offset:0,apiPage:1,hasMore:false,query:""}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
function configReady(){return window.APP_CONFIG?.SUPABASE_URL?.startsWith("https://")&&!window.APP_CONFIG.SUPABASE_URL.includes("SEU-PROJETO")&&window.APP_CONFIG.SUPABASE_ANON_KEY&&!window.APP_CONFIG.SUPABASE_ANON_KEY.includes("SUA_CHAVE")}
function showLogin(){
  const setupDone = localStorage.getItem("mtg-setup-complete");

  $("appView").hidden = true;
  $("signOut").hidden = true;

  if(setupDone){
    $("setupView").hidden = true;
    $("loginView").hidden = false;
  }else{
    $("loginView").hidden = true;
    $("setupView").hidden = false;
  }
}
function showApp(){ $("loginView").hidden=true;$("appView").hidden=false;$("signOut").hidden=false; }
function authUi(){
 if(state.auth?.user){
  showApp();
  loadLocal();
  loadGrimorio();
  renderGrimorio();
  loadCloudDecks();
 }else{
  showLogin();
 }
}
function initAuth(){
 if(!configReady()||!window.supabase){$("loginHelp").textContent="Configure SUPABASE_URL e SUPABASE_ANON_KEY em mobile/static/config.js antes de usar.";return}
 state.sb=window.supabase.createClient(APP_CONFIG.SUPABASE_URL,APP_CONFIG.SUPABASE_ANON_KEY);
 state.sb.auth.getSession().then(({data})=>{state.auth=data.session;authUi()});
 state.sb.auth.onAuthStateChange((_event,session)=>{state.auth=session;authUi()});
}
async function auth(mode){
 if(!state.sb)return toast("Configure o Supabase primeiro. Veja o README.");
 const email=$("email").value.trim(),password=$("password").value;
 if(!email||!password)return toast("Informe e-mail e senha.");
 if(password.length<6)return toast("A senha precisa ter pelo menos 6 caracteres.");
 const r=mode==="in"?await state.sb.auth.signInWithPassword({email,password}):await state.sb.auth.signUp({email,password});
 if(r.error)return toast(r.error.message);
 if(mode==="up"&&!r.data.session)toast("Conta criada. Confirme seu e-mail e depois entre.");
 else toast("Login realizado.");
}
function initColors(){$("colors").innerHTML=COLORS.map(c=>`<label class="color-choice"><input type="checkbox" value="${c.k}">${c.k} · ${c.n}</label>`).join("")}
function selectedColors(){return [...document.querySelectorAll(".color-choice input:checked")].map(x=>x.value)}
function meta(){return{name:$("deckName").value.trim()||"Deck sem nome",format:$("format").value,colors:selectedColors(),guild:$("guild").value,style:$("style").value,substyles:$("substyles").value.trim()}}
function payload(){return{...meta(),cards:state.cards,updated_at:new Date().toISOString()}}
async function scry(q){const r=await fetch("https://api.scryfall.com/cards/search?q="+encodeURIComponent(q)+"&order=name");const j=await r.json();if(!r.ok)throw Error(j.details||"Busca sem resultados");return j.data||[]}
function cardImage(c){return c.image_uris?.normal||c.card_faces?.[0]?.image_uris?.normal||""}
function addCard(c,qty=1){const x=state.cards.find(v=>v.id===c.id);if(x)x.qty+=qty;else state.cards.push({id:c.id,name:c.name,qty,cmc:c.cmc||0,type_line:c.type_line||"",colors:c.colors||[],color_identity:c.color_identity||[],mana_cost:c.mana_cost||"",image:c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small||"",legalities:c.legalities||{},oracle_text:c.oracle_text||c.card_faces?.map(f=>f.oracle_text).join("\n//\n")||""});renderDeck();renderStats()}
function addToGrimorio(c,qty=1){
 const x=state.grimorio.find(v=>v.id===c.id);

 if(x){
  x.qty+=qty;
 }else{
  state.grimorio.push({
   id:c.id,
   name:c.name,
   qty,
   cmc:c.cmc||0,
   type_line:c.type_line||"",
   colors:c.colors||[],
   color_identity:c.color_identity||[],
   mana_cost:c.mana_cost||"",
   image:c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small||"",
   legalities:c.legalities||{},
   oracle_text:c.oracle_text||c.card_faces?.map(f=>f.oracle_text).join("\n//\n")||""
  });
 }

 saveGrimorio();
 renderGrimorio();
}
// TRADUÇÃO DAS CARTAS
const cardLanguages = {
  en:"Inglês",
  pt:"Português",
  es:"Espanhol",
  fr:"Francês",
  de:"Alemão",
  it:"Italiano",
  ja:"Japonês",
  ko:"Coreano",
  ru:"Russo",
  "zh-CN":"Chinês simplificado",
  "zh-TW":"Chinês tradicional",
  nl:"Holandês",
  pl:"Polonês",
  sv:"Sueco",
  da:"Dinamarquês",
  fi:"Finlandês",
  tr:"Turco",
  uk:"Ucraniano",
  ar:"Árabe"
};

const scryfallLanguages = {
  zhs:"zh-CN",
  zht:"zh-TW"
};

function cardSourceLanguage(card){
  return scryfallLanguages[card.lang] || card.lang || "en";
}

function languageName(code){
  return cardLanguages[code] || code;
}

async function translatePart(text, source, target){
  if(!text.trim()) return "";

  const words = text.split(/(\s+)/);
  const chunks = [];
  let chunk = "";

  for(const word of words){
    if(new TextEncoder().encode(chunk + word).length > 430){
      if(chunk.trim()) chunks.push(chunk);
      chunk = word;
    }else{
      chunk += word;
    }
  }

  if(chunk.trim()) chunks.push(chunk);

  const translated = [];

  for(const part of chunks){
    const params = new URLSearchParams({
      q: part,
      langpair: source + "|" + target
    });

    const response = await fetch(
      "https://api.mymemory.translated.net/get?" + params
    );

    const data = await response.json();

    if(!response.ok || Number(data.responseStatus) !== 200){
      throw Error(data.responseDetails || "Falha na tradução.");
    }

    translated.push(data.responseData.translatedText);
  }

  return translated.join("");
}

async function translateCard(){
  const card = window.currentTranslationCard;
  if(!card) return;

  const source = cardSourceLanguage(card);
  const target = $("translationTarget").value;
  const result = $("translationResult");
  const button = $("translateButton");

  if(source === target){
    return toast("Escolha um idioma diferente do original.");
  }

  const rules = card.oracle_text ||
    card.card_faces?.map(f=>f.oracle_text || "").join("\n\n//\n\n") || "";

  result.innerHTML = '<p class="muted">Traduzindo carta...</p>';
  button.disabled = true;

  try{
    const name = await translatePart(card.name,source,target);
    const text = await translatePart(rules,source,target);

    result.innerHTML = `
      <h3>Tradução (${esc(languageName(target))})</h3>
      <p><b>Nome:</b> ${esc(name)}</p>
      <h4>Regras traduzidas</h4>
      <p class="rules">${esc(text || "Sem texto de regras.")}</p>
      <button id="copyTranslation">Copiar tradução</button>
    `;

    $("copyTranslation").onclick = async()=>{
      const content = name + "\n\n" + text;

      try{
        await navigator.clipboard.writeText(content);
        toast("Tradução copiada!");
      }catch{
        toast("Não foi possível copiar automaticamente.");
      }
    };

  }catch(error){
    result.innerHTML =
      `<p class="muted">${esc(error.message)}</p>`;
  }finally{
    button.disabled = false;
  }
}


function detailMarkup(c){
  const faces=c.card_faces||[];
  const rules=c.oracle_text||faces.map(f=>f.oracle_text||"").join("\n\n//\n\n");
  const liga="https://www.ligamagic.com.br/?view=cards/card&card="+encodeURIComponent(c.name);
  const bolovo="https://www.bolovogames.com.br/?view=ecom/home";
  const source=cardSourceLanguage(c);

  return `<div class="detail-layout">
    ${cardImage(c)?`<img class="detail-image" src="${esc(cardImage(c))}" alt="${esc(c.name)}">`:""}
    <div>
      <h2>${esc(c.name)}</h2>
      <p class="muted">${esc(c.mana_cost||"")} · ${esc(c.type_line||"")}</p>

      <h3>Texto original (${esc(languageName(source))})</h3>
      <p class="rules">${esc(rules||"Sem texto de regras.")}</p>

      <h3>Traduzir carta</h3>
      <label>Idioma de destino</label>
      <select id="translationTarget">
        ${Object.entries(cardLanguages).map(([code,name])=>
          `<option value="${code}" ${code==="pt"?"selected":""}>${name}</option>`
        ).join("")}
      </select>

      <button id="translateButton">Traduzir carta</button>
      <div id="translationResult"></div>

      ${c.power!==undefined?`<p><b>Força/Resistência:</b> ${esc(c.power)}/${esc(c.toughness)}</p>`:""}
      <p class="muted">Coleção: ${esc(c.set_name||"")} · Raridade: ${esc(c.rarity||"")}</p>

      <div class="market-actions">
        <button id="checkMarket">Consultar preço e estoque</button>
        <a class="market-link" href="${liga}" target="_blank" rel="noopener">Abrir esta carta na LigaMagic</a>
        <a class="market-link secondary-link" href="${bolovo}" target="_blank" rel="noopener">Abrir catálogo da Bolovo Games</a>
      </div>
    </div>
  </div>
  <div id="marketInfo" class="market-info"></div>`;
}

async function openDetails(c){
  window.currentTranslationCard = c;

  $("cardDetail").innerHTML = detailMarkup(c);
  $("cardModal").hidden = false;

  const b = $("checkMarket");
  if(b) b.onclick = () => loadMarket(c);

  const translateButton = $("translateButton");
  if(translateButton){
    translateButton.onclick = translateCard;
  }
}
function closeDetails(){$("cardModal").hidden=true}
async function searchCards(){const q=$("search").value.trim();if(!q)return;$("searchResults").innerHTML='<p class="muted">Buscando…</p>';try{const cards=await scry(q);$("searchResults").innerHTML=cards.slice(0,20).map((c,i)=>`<div class="card-row">${c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small?`<img src="${esc(c.image_uris?.small||c.card_faces[0].image_uris.small)}" alt="">`:""}<div class="grow"><strong>${esc(c.name)}</strong><small>${esc(c.type_line)} · MV ${c.cmc}</small></div><button data-detail="${i}" class="secondary">Detalhes</button><button data-add="${i}">Adicionar</button></div>`).join("");$("searchResults").querySelectorAll("[data-detail]").forEach(b=>b.onclick=()=>openDetails(cards[+b.dataset.detail]));$("searchResults").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{addCard(cards[+b.dataset.add]);toast("Carta adicionada.")})}catch(e){$("searchResults").innerHTML=`<p class="muted">${esc(e.message)}</p>`}}
async function searchGrimorio(){
 const q=$("grimorioSearch").value.trim();
 if(!q)return;

 $("grimorioResults").innerHTML='<p class="muted">Buscando cartas…</p>';

 try{
  const cards=await scry(q);

  $("grimorioResults").innerHTML=cards.slice(0,20).map((c,i)=>`
   <div class="card-row">
    ${c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small?`<img src="${esc(c.image_uris?.small||c.card_faces[0].image_uris.small)}" alt="">`:""}
    <div class="grow">
     <strong>${esc(c.name)}</strong>
     <small>${esc(c.type_line)} · MV ${c.cmc}</small>
    </div>
    <button data-gdetail="${i}" class="secondary">Detalhes</button>
    <button data-gadd="${i}">Adicionar</button>
   </div>
  `).join("");

  $("grimorioResults").querySelectorAll("[data-gdetail]").forEach(b=>{
   b.onclick=()=>openDetails(cards[+b.dataset.gdetail]);
  });

  $("grimorioResults").querySelectorAll("[data-gadd]").forEach(b=>{
   b.onclick=()=>{
    addToGrimorio(cards[+b.dataset.gadd]);
    toast("Carta adicionada ao Grimório!");
   };
  });

 }catch(e){
  $("grimorioResults").innerHTML=`<p class="muted">${esc(e.message)}</p>`;
 }
}
function renderDeck(){$("deckCount").textContent=state.cards.reduce((s,c)=>s+c.qty,0)+" cartas";$("deckList").innerHTML=state.cards.length?state.cards.map((c,i)=>`<div class="card-row">${c.image?`<img src="${esc(c.image)}" alt="">`:""}<div class="grow"><strong>${esc(c.name)}</strong><small>${esc(c.type_line)} · MV ${c.cmc}</small></div><button data-info="${i}" class="secondary">Ver</button><button data-minus="${i}" class="secondary">−</button><b>${c.qty}</b><button data-plus="${i}">+</button><button data-del="${i}" class="danger">×</button></div>`).join(""):'<p class="muted">Adicione cartas para começar.</p>';
 $("deckList").querySelectorAll("[data-info]").forEach(b=>b.onclick=async()=>{try{const r=await fetch("https://api.scryfall.com/cards/"+state.cards[+b.dataset.info].id);openDetails(await r.json())}catch{toast("Não foi possível carregar os detalhes.")}});
 $("deckList").querySelectorAll("[data-minus]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.minus,-1));$("deckList").querySelectorAll("[data-plus]").forEach(b=>b.onclick=()=>changeQty(+b.dataset.plus,1));$("deckList").querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{state.cards.splice(+b.dataset.del,1);renderDeck();renderStats()})}

function renderGrimorio(){
 $("grimorioCount").textContent=state.grimorio.reduce((s,c)=>s+c.qty,0)+" cartas";

 const filtro=($("grimorioFilter").value||"").toLowerCase();

 const cartas=state.grimorio.filter(c=>c.name.toLowerCase().includes(filtro));

 $("grimorioList").innerHTML=cartas.length?cartas.map((c,i)=>{
  const noDeck=state.cards.find(x=>x.id===c.id);
  const disponiveis=Math.max(0,c.qty-(noDeck?.qty||0));

  return `
   <div class="card-row">
    ${c.image?`<img src="${esc(c.image)}" alt="">`:""}
    <div class="grow">
     <strong>${esc(c.name)}</strong>
     <small>${esc(c.type_line)} · MV ${c.cmc}</small>
     <small>Disponíveis para o deck: ${disponiveis}</small>
    </div>
    <button data-gdeck="${i}" ${disponiveis<=0?"disabled":""}>Adicionar ao Deck</button>
    <button data-gminus="${i}" class="secondary">−</button>
    <b>${c.qty}</b>
    <button data-gplus="${i}">+</button>
    <button data-gdel="${i}" class="danger">×</button>
   </div>`;
 }).join(""):'<p class="muted">Nenhuma carta encontrada.</p>';

 $("grimorioList").querySelectorAll("[data-gdeck]").forEach(b=>b.onclick=()=>{
  const c=cartas[+b.dataset.gdeck];
  const noDeck=state.cards.find(x=>x.id===c.id);
  const usados=noDeck?.qty||0;

  if(usados>=c.qty){
   toast("Você não possui mais cópias disponíveis!");
   return;
  }

  addCard(c,1);
  renderGrimorio();
  toast("Carta adicionada ao Deck!");
 });

 $("grimorioList").querySelectorAll("[data-gminus]").forEach(b=>b.onclick=()=>{
  const c=cartas[+b.dataset.gminus];
  if(c.qty>1)c.qty--;
  else state.grimorio=state.grimorio.filter(x=>x.id!==c.id);
  saveGrimorio();
  renderGrimorio();
 });

 $("grimorioList").querySelectorAll("[data-gplus]").forEach(b=>b.onclick=()=>{
  cartas[+b.dataset.gplus].qty++;
  saveGrimorio();
  renderGrimorio();
 });

 $("grimorioList").querySelectorAll("[data-gdel]").forEach(b=>b.onclick=()=>{
  const c=cartas[+b.dataset.gdel];
  state.grimorio=state.grimorio.filter(x=>x.id!==c.id);
  saveGrimorio();
  renderGrimorio();
 });
}
function changeQty(i,d){state.cards[i].qty+=d;if(state.cards[i].qty<=0)state.cards.splice(i,1);renderDeck();renderStats()}
async function importList(){const lines=$("importText").value.split(/\n/).map(x=>x.trim()).filter(Boolean);for(const line of lines){const m=line.match(/^(\d+)\s+(.+)$/),qty=m?Math.max(1,Math.min(99,+m[1])):1,name=m?m[2]:line;try{const cards=await scry('!"'+name.replace(/"/g,"")+'"');if(cards[0])addCard(cards[0],qty);else toast("Não encontrada: "+name)}catch{toast("Não encontrada: "+name)}}toast("Importação concluída.")}
function renderBars(id,obj){const max=Math.max(1,...Object.values(obj));$(id).innerHTML=Object.entries(obj).map(([k,v])=>`<div class="bar-row"><span>${esc(k)}</span><div class="bar-bg"><div class="bar-fill" style="width:${v/max*100}%"></div></div><b>${v}</b></div>`).join("")}
function renderStats(){if(!$("stats"))return;const total=state.cards.reduce((s,c)=>s+c.qty,0),sum=k=>state.cards.filter(c=>k.test(c.type_line)).reduce((s,c)=>s+c.qty,0),lands=sum(/land/i),creatures=sum(/creature/i),instants=sum(/instant/i),sorceries=sum(/sorcery/i),avg=total?state.cards.reduce((s,c)=>s+c.cmc*c.qty,0)/total:0;
 $("stats").innerHTML=[["Total",total],["Terrenos",lands],["Criaturas",creatures],["Média de mana",avg.toFixed(2)],["Instantâneas",instants],["Feitiços",sorceries],["Não terrenos",total-lands],["Nomes diferentes",state.cards.length]].map(x=>`<div class="stat"><b>${x[1]}</b><span>${x[0]}</span></div>`).join("");
 const mv={};state.cards.forEach(c=>{const k=Math.min(7,Math.floor(c.cmc||0));mv[k]=(mv[k]||0)+c.qty});const max=Math.max(1,...Object.values(mv));$("curve").innerHTML=Array.from({length:8},(_,i)=>`<div class="curve-col"><span>${mv[i]||0}</span><div class="curve-bar" style="height:${(mv[i]||0)/max*85}%"></div><span>${i===7?"7+":i}</span></div>`).join("");
 renderBars("types",{"Criaturas":creatures,"Terrenos":lands,"Instantâneas":instants,"Feitiços":sorceries,"Artefatos":sum(/artifact/i),"Encantamentos":sum(/enchantment/i),"Planeswalkers":sum(/planeswalker/i)});
 const cc={W:0,U:0,B:0,R:0,G:0,Incolor:0};state.cards.forEach(c=>{if(!c.colors?.length)cc.Incolor+=c.qty;(c.colors||[]).forEach(x=>cc[x]=(cc[x]||0)+c.qty)});renderBars("colorStats",cc);
 const target=$("format").value==="commander"?100:60;let notes=[];if(total&&total!==target)notes.push(`O deck tem ${total} cartas. Referência comum para ${$("format").value}: ${target}; confira as regras do formato.`);if(total&&lands/total<.25)notes.push("Proporção de terrenos abaixo de 25%.");if(avg>4.2)notes.push("Custo médio de mana elevado.");if(state.cards.some(c=>["not_legal","banned"].includes(c.legalities?.[$("format").value])))notes.push("Há cartas não legais ou banidas no formato selecionado.");if(!notes.length)notes.push("Nenhum alerta básico identificado.");$("analysisNotes").innerHTML=notes.map(n=>`<div class="note">${esc(n)}</div>`).join("")}
function storageKey(){return"mtg-mobile-deck-"+(state.auth?.user?.id||"")}
function grimorioStorageKey(){return"mtg-mobile-grimorio-"+(state.auth?.user?.id||"")}

function saveGrimorio(){
 localStorage.setItem(grimorioStorageKey(),JSON.stringify(state.grimorio));
}

function loadGrimorio(){
 try{
  const dados=JSON.parse(localStorage.getItem(grimorioStorageKey())||"[]");
  state.grimorio=Array.isArray(dados)?dados:[];
 }catch(e){
  state.grimorio=[];
 }
}
function saveLocal(){localStorage.setItem(storageKey(),JSON.stringify(payload()));toast("Deck salvo neste aparelho.")}
function loadLocal(){try{const d=JSON.parse(localStorage.getItem(storageKey())||"null");if(d)applyDeck(d)}catch{}}
function applyDeck(d){$("deckName").value=d.name||"Meu deck";$("format").value=d.format||"standard";$("guild").value=d.guild||"";$("style").value=d.style||"Aggro";$("substyles").value=d.substyles||"";document.querySelectorAll(".color-choice input").forEach(x=>x.checked=(d.colors||[]).includes(x.value));state.cards=d.cards||[];renderDeck();renderStats()}
async function saveCloud(){if(!state.sb||!state.auth)return toast("Entre na conta primeiro.");const d=payload(),{error}=await state.sb.from("decks").insert({user_id:state.auth.user.id,name:d.name,format:d.format,colors:d.colors,archetype:d.style,metadata:{guild:d.guild,substyles:d.substyles},cards:d.cards});if(error)return toast(error.message);toast("Deck salvo na nuvem.");loadCloudDecks()}
async function loadCloudDecks(){if(!state.sb||!state.auth)return;const{data,error}=await state.sb.from("decks").select("*").order("created_at",{ascending:false});if(error){$("savedDecks").innerHTML='<p class="muted">Tabela não configurada. Execute o SQL do README.</p>';return}$("savedDecks").innerHTML=(data||[]).map((d,i)=>`<div class="card-row"><div class="grow"><strong>${esc(d.name)}</strong><small>${esc(d.format)} · ${esc(d.archetype||"")}</small></div><button data-load="${i}">Abrir</button></div>`).join("")||'<p class="muted">Nenhum deck na nuvem.</p>';$("savedDecks").querySelectorAll("[data-load]").forEach(b=>b.onclick=()=>{const d=data[+b.dataset.load];applyDeck({name:d.name,format:d.format,colors:d.colors,guild:d.metadata?.guild,style:d.archetype,substyles:d.metadata?.substyles,cards:d.cards});document.querySelector('[data-page="builder"]').click();toast("Deck carregado.")})}
function exportDeck(){const d=payload(),lines=[d.name,`Formato: ${d.format}`,`Cores: ${d.colors.join("")||"Incolor"}`,`Guilda: ${d.guild||"Personalizada"}`,`Estilo: ${d.style}`, "",...state.cards.map(c=>`${c.qty} ${c.name}`)],blob=new Blob([lines.join("\n")],{type:"text/plain"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=(d.name.replace(/[^a-z0-9-_]/gi,"_")||"deck")+".txt";a.click();URL.revokeObjectURL(a.href)}
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-page]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+b.dataset.page))});
$("signIn").onclick=()=>auth("in");$("signUp").onclick=()=>auth("up");$("signOut").onclick=async()=>{if(state.sb)await state.sb.auth.signOut();state.auth=null;authUi()};
$("searchBtn").onclick=searchCards;$("search").addEventListener("keydown",e=>{if(e.key==="Enter")searchCards()});$("importBtn").onclick=importList;$("saveLocal").onclick=saveLocal;$("saveCloud").onclick=saveCloud;$("clearDeck").onclick=()=>{if(confirm("Limpar todas as cartas?")){state.cards=[];renderDeck();renderStats()}};$("exportDeck").onclick=exportDeck;$("closeModal").onclick=closeDetails;$("cardModal").onclick=e=>{if(e.target===$("cardModal"))closeDetails()};$("format").onchange=renderStats;
initColors();initAuth();renderStats();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/static/sw.js").catch(()=>{}));


const CATALOG_PAGE_SIZE=20;
function catalogQuery(){const t=$("catalogType")?.value||"",n=$("catalogSearch")?.value.trim()||"";return ["game:paper",t?`t:${t}`:"",n].filter(Boolean).join(" ")}
function renderCatalog(){const s=state.catalog,start=s.offset,cards=s.cards.slice(start,start+CATALOG_PAGE_SIZE);$("catalogPageLabel").textContent=cards.length?`Cartas ${start+1}–${start+cards.length}`:"Página 1";$("catalogCount").textContent=s.cards.length?`${s.cards.length} cartas carregadas`:"";$("catalogResults").innerHTML=cards.map((c,i)=>`<div class="card-row catalog-row">${cardImage(c)?`<img src="${esc(c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small||"")}" alt="">`:""}<div class="grow"><strong>${esc(c.name)}</strong><small>${esc(c.type_line||"")} · MV ${c.cmc??0}</small></div><button class="secondary" data-cat-detail="${i}">Detalhes</button><button data-cat-add="${i}">Adicionar</button></div>`).join("")||'<p class="muted">Nenhuma carta encontrada.</p>';$("catalogResults").querySelectorAll("[data-cat-detail]").forEach(b=>b.onclick=()=>openDetails(cards[+b.dataset.catDetail]));$("catalogResults").querySelectorAll("[data-cat-add]").forEach(b=>b.onclick=()=>{addCard(cards[+b.dataset.catAdd]);toast("Carta adicionada ao deck.")});$("catalogPrev").disabled=start===0;$("catalogNext").disabled=!(start+CATALOG_PAGE_SIZE<s.cards.length||s.hasMore)}
async function loadCatalog(reset=true){const s=state.catalog;if(reset){s.cards=[];s.offset=0;s.apiPage=1;s.hasMore=false;s.query=catalogQuery()}$("catalogResults").innerHTML='<p class="muted">Carregando cartas…</p>';try{const u=`https://api.scryfall.com/cards/search?q=${encodeURIComponent(s.query)}&unique=cards&order=name&page=${s.apiPage}`;const r=await fetch(u),d=await r.json();if(!r.ok)throw Error(d.details||"Não foi possível carregar o catálogo.");s.cards=s.cards.concat(d.data||[]);s.hasMore=!!d.has_more;renderCatalog()}catch(e){$("catalogResults").innerHTML=`<p class="muted">${esc(e.message)}</p>`}}
async function catalogNext(){const s=state.catalog;if(s.offset+CATALOG_PAGE_SIZE<s.cards.length){s.offset+=CATALOG_PAGE_SIZE;renderCatalog();return}if(s.hasMore){s.apiPage++;s.offset=s.cards.length;await loadCatalog(false)}}
function catalogPrevious(){state.catalog.offset=Math.max(0,state.catalog.offset-CATALOG_PAGE_SIZE);renderCatalog()}
function deepFind(obj,keys){if(!obj||typeof obj!=="object")return null;for(const [k,v] of Object.entries(obj))if(keys.includes(k)&&v!==null&&v!==undefined)return v;for(const v of Object.values(obj)){const f=deepFind(v,keys);if(f!==null)return f}return null}
function findOfferLists(obj,out=[]){if(!obj||typeof obj!=="object")return out;if(Array.isArray(obj)){if(obj.length&&obj.some(x=>x&&typeof x==="object"&&["price_brl","price","quantity","stock","copies_in_stock"].some(k=>k in x)))out.push(obj);obj.forEach(x=>findOfferLists(x,out))}else Object.values(obj).forEach(x=>findOfferLists(x,out));return out}
async function loadMarket(card){const box=$("marketInfo");if(!box)return;box.innerHTML='<p class="muted">Consultando preços e estoque…</p>';try{const r=await fetch(`/api/market/ligamagic?card=${encodeURIComponent(card.name)}`),j=await r.json();if(!r.ok)throw Error(j.detail||"Falha na consulta.");if(j.configured===false){box.innerHTML='<div class="note">Para exibir preço e quantidade dentro do app, configure a variável <b>REEFAPI_KEY</b> no Render. A consulta usa um serviço externo com créditos gratuitos iniciais e possível cobrança após esse limite. Os links das lojas continuam disponíveis.</div>';return}const d=j.data||j,min=deepFind(d,["price_min_brl","min_price_brl"]),avg=deepFind(d,["price_avg_brl","avg_price_brl"]),max=deepFind(d,["price_max_brl","max_price_brl"]),offers=findOfferLists(d).flat().slice(0,8);const money=v=>v==null?"—":Number(String(v).replace(/[^0-9,.-]/g,"").replace(".","").replace(",",".")).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});let out="<h3>Preços e estoque encontrados</h3>";if(min!=null||avg!=null||max!=null)out+=`<div class="price-grid"><div><small>Mínimo</small><b>${money(min)}</b></div><div><small>Médio</small><b>${money(avg)}</b></div><div><small>Máximo</small><b>${money(max)}</b></div></div>`;if(offers.length)out+="<h3>Ofertas de lojas</h3>"+offers.map(o=>{const price=o.price_brl??o.price??o.value_brl,qty=o.quantity??o.stock??o.copies_in_stock??o.available_quantity,store=o.store_name??o.store??o.name??"Loja";return `<div class="offer-row"><span>${esc(store)}</span><b>${money(price)}</b><small>${qty==null?"Estoque não informado":esc(qty)+" un."}</small></div>`}).join("");if(min==null&&avg==null&&max==null&&!offers.length)out+='<p class="muted">A consulta não retornou ofertas legíveis. Confira diretamente na LigaMagic.</p>';out+='<p class="hint">Preços e estoque mudam rapidamente. Confira edição, idioma, acabamento, condição e frete antes de comprar.</p>';box.innerHTML=out}catch(e){box.innerHTML=`<p class="muted">Não foi possível consultar agora: ${esc(e.message)}</p>`}}

$("catalogLoad")?.addEventListener("click",()=>loadCatalog(true));$("catalogReset")?.addEventListener("click",()=>{$("catalogSearch").value="";$("catalogType").value="";loadCatalog(true)});$("catalogNext")?.addEventListener("click",catalogNext);$("catalogPrev")?.addEventListener("click",catalogPrevious);$("catalogSearch")?.addEventListener("keydown",e=>{if(e.key==="Enter")loadCatalog(true)});$("catalogType")?.addEventListener("change",()=>loadCatalog(true));
// ABRIR E FECHAR CONFIGURAÇÕES
function openSettings(){
  toast("Página de configurações será adicionada na próxima etapa.");
}

$("openSettings")?.addEventListener("click",openSettings);

// CONFIGURAÇÕES DO APLICATIVO
const settingsKey = "mtg-app-settings";

function openSettings(){
  $("loginView").hidden = true;
  $("appView").hidden = true;
  $("settingsView").hidden = false;
  loadSettings();
}

function closeSettings(){
  $("settingsView").hidden = true;
  if(state.auth?.user) showApp();
  else showLogin();
}

function loadSettings(){
  const s = JSON.parse(localStorage.getItem(settingsKey) || "{}");
  $("appLanguage").value = s.language || "pt-BR";
  $("pageBackground").value = s.background || "#000000";
  $("panelColor").value = s.panel || "cinza";
  $("buttonColor").value = s.button || "azul";
  applySettings(s);
}

function applySettings(s){
  const colors = {
    preto:"#000000",
    branco:"#ffffff",
    cinza:"#333333",
    azul:"#2563eb",
    verde:"#16a34a",
    vermelho:"#dc2626",
    roxo:"#7c3aed",
    amarelo:"#eab308",
    laranja:"#ea580c",
    rosa:"#db2777"
  };

  const buttonColors = {
    azul: {bg:"#2563eb", text:"#ffffff"},
    verde: {bg:"#16a34a", text:"#ffffff"},
    vermelho: {bg:"#dc2626", text:"#ffffff"},
    roxo: {bg:"#7c3aed", text:"#ffffff"},
    amarelo: {bg:"#eab308", text:"#111111"},
    laranja: {bg:"#ea580c", text:"#ffffff"},
    rosa: {bg:"#db2777", text:"#ffffff"},
    preto: {bg:"#000000", text:"#ffffff"},
    branco: {bg:"#ffffff", text:"#111111"},
    cinza: {bg:"#333333", text:"#ffffff"}
  };

  const selectedButton = buttonColors[s.button] || buttonColors.azul;

  document.documentElement.style.setProperty(
    "--bg", s.background || "#000000"
  );

  document.documentElement.style.setProperty(
    "--panel", colors[s.panel] || "#333333"
  );

  document.documentElement.style.setProperty(
    "--accent", selectedButton.bg
  );

  document.documentElement.style.setProperty(
    "--button-text", selectedButton.text
  );

  document.documentElement.style.setProperty(
    "--text", s.background === "#ffffff" ? "#111111" : "#ffffff"
  );
}

function saveSettings(){
  const s = {
    language: $("appLanguage").value,
    background: $("pageBackground").value,
    panel: $("panelColor").value.trim().toLowerCase(),
    button: $("buttonColor").value.trim().toLowerCase()
  };

  const validColors = [
    "preto","branco","cinza","azul","verde",
    "vermelho","roxo","amarelo","laranja","rosa"
  ];

  if(!validColors.includes(s.panel) || !validColors.includes(s.button)){
    return toast("Escolha cores válidas da lista.");
  }

  if(s.panel === s.button){
    return toast("Escolha cores diferentes para painéis e botões.");
  }

  localStorage.setItem(settingsKey, JSON.stringify(s));
  applySettings(s);
  toast("Configurações salvas!");
  closeSettings();
}

$("openSettings")?.addEventListener("click", openSettings);
$("closeSettings")?.addEventListener("click", closeSettings);
$("saveSettings")?.addEventListener("click", saveSettings);
// FINALIZAR CONFIGURAÇÃO INICIAL
function finishSetup(){
  const s = {
    language: $("setupLanguage").value,
    background: $("setupBackground").value,
    panel: $("setupPanel").value.trim().toLowerCase(),
    button: $("setupButton").value.trim().toLowerCase()
  };

  const validColors = [
    "preto","branco","cinza","azul","verde",
    "vermelho","roxo","amarelo","laranja","rosa"
  ];

  if(!validColors.includes(s.panel) || !validColors.includes(s.button)){
    return toast("Escolha cores válidas da lista.");
  }

  if(s.panel === s.button){
    return toast("Escolha cores diferentes para painéis e botões.");
  }

  localStorage.setItem(settingsKey, JSON.stringify(s));
  localStorage.setItem("mtg-setup-complete", "true");

  applySettings(s);
  $("setupView").hidden = true;
  showLogin();
}

$("finishSetup")?.addEventListener("click", finishSetup);
// RESTAURAR CORES AO ABRIR O APLICATIVO
const startupSettings = JSON.parse(
  localStorage.getItem(settingsKey) || "{}"
);

applySettings(startupSettings);
$("grimorioSearchBtn").onclick=searchGrimorio;

$("grimorioSearch").addEventListener("keydown",e=>{
 if(e.key==="Enter")searchGrimorio();
});

$("grimorioFilter").addEventListener("input",renderGrimorio);
// ======================================
// SCANNER DE CARTAS - CONFIGURAÇÃO
// ======================================

let scannerStream = null;
let scannerMode = null;
let scannerRunning = false;
let scannerBusy = false;
let scannerWorker = null;

let scannerLastText = "";
let scannerLastSeenAt = 0;
let scannerSameCount = 0;

let scannedCards = [];

function scannerStatus(text) {
    const el = $("scannerStatus");
    if (el) el.textContent = text;
}

function normalizeScannerText(text) {
    return String(text || "")
        .replace(/[|_~]/g, " ")
        .replace(/[^a-zA-ZÀ-ÿ0-9'’., -]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function scannerStopCamera() {
    scannerRunning = false;
    scannerBusy = false;

    if (scannerStream) {
        scannerStream.getTracks().forEach(track => track.stop());
        scannerStream = null;
    }

    const video = $("scannerVideo");
    if (video) video.srcObject = null;

    const area = $("scannerArea");
    if (area) area.hidden = true;

    scannerStatus("Scanner parado.");
}
// ======================================
// INICIALIZAÇÃO DA CÂMERA E DO OCR
// ======================================

async function scannerPrepareWorker() {
    if (scannerWorker) return;

    if (!window.Tesseract) {
        throw new Error("Biblioteca de reconhecimento não carregada.");
    }

    scannerStatus("Carregando reconhecimento de texto...");

    scannerWorker = await Tesseract.createWorker("eng");
}

async function scannerStart(mode) {
    if (scannerRunning) return;

    try {
        scannerMode = mode;
        scannerLastText = "";
        scannerLastSeenAt = 0;
        scannerSameCount = 0;

        if (!navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia) {
            throw new Error("Câmera não disponível neste navegador.");
        }

        $("scannerArea").hidden = false;
        scannerStatus("Solicitando acesso à câmera...");

        scannerStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: "environment" }
            },
            audio: false
        });

        const video = $("scannerVideo");
        video.srcObject = scannerStream;

        await video.play();

        await scannerPrepareWorker();

        scannerRunning = true;

        scannerStatus(
            mode === "continuous"
                ? "Câmera ativa. Preparando leitura contínua..."
                : "Câmera ativa. Preparando leitura..."
        );

    } catch (error) {
        console.error("Erro no scanner:", error);

        scannerStopCamera();

        scannerStatus(
            "Não foi possível iniciar: " + error.message
        );

        alert("Erro ao iniciar o scanner: " + error.message);
    }
}

// Botões do scanner
$("startSingleScan").onclick = () => {
    scannerStart("single");
};

$("startContinuousScan").onclick = () => {
    scannerStart("continuous");
};

$("stopScanner").onclick = () => {
    scannerStopCamera();
};
// ======================================
// RECONHECIMENTO E BUSCA DAS CARTAS
// ======================================

function scannerGetCardName(text) {
    const lines = normalizeScannerText(text)
        .split("\n")
        .map(line => line.trim())
        .filter(line => line.length >= 3);

    return lines[0] || "";
}

async function scannerFindCard(name) {
    if (!name || name.length < 2) return null;

    const url =
        "https://api.scryfall.com/cards/named?fuzzy=" +
        encodeURIComponent(name);

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Carta não encontrada: " + name);
    }

    return await response.json();
}

function scannerEscapeHTML(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function scannerAddResult(card) {
    const existing = scannedCards.find(
        item => item.id === card.id
    );

    if (existing) {
        existing.qty++;
    } else {
        scannedCards.push({
            ...card,
            qty: 1
        });
    }

    scannerRenderResults();
}

function scannerRenderResults() {
    const area = $("scannerResults");
    const saveButton = $("saveScannedCards");

    if (!scannedCards.length) {
        area.innerHTML =
            '<p class="muted">Nenhuma carta reconhecida ainda.</p>';

        saveButton.hidden = true;
        return;
    }

    area.innerHTML = scannedCards.map(card => `
        <div class="panel" data-scanned-id="${scannerEscapeHTML(card.id)}">
            <strong>${scannerEscapeHTML(card.name)}</strong>

            <p class="muted">
                Quantidade: ${card.qty}
            </p>

            <div class="row">
                <button data-scanner-action="minus">−</button>
                <button data-scanner-action="plus">+</button>
                <button data-scanner-action="remove" class="danger">
                    Remover
                </button>
            </div>
        </div>
    `).join("");

    saveButton.hidden = false;
}

$("scannerResults").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;

    const item = button.closest("[data-scanned-id]");
    if (!item) return;

    const id = item.dataset.scannedId;
    const card = scannedCards.find(c => c.id === id);

    if (!card) return;

    const action = button.dataset.scannerAction;

    if (action === "plus") {
        card.qty++;
    }

    if (action === "minus") {
        card.qty--;

        if (card.qty <= 0) {
            scannedCards = scannedCards.filter(c => c.id !== id);
        }
    }

    if (action === "remove") {
        scannedCards = scannedCards.filter(c => c.id !== id);
    }

    scannerRenderResults();
});

$("saveScannedCards").onclick = () => {
    if (!scannedCards.length) return;

    scannedCards.forEach(card => {
        addToGrimorio(card, card.qty);
    });

    scannedCards = [];
    scannerRenderResults();

    alert("Cartas adicionadas ao Grimório!");

    scannerStopCamera();
};

async function scannerReadCard() {
    if (!scannerRunning || scannerBusy) return;

    scannerBusy = true;

    try {
        const video = $("scannerVideo");

        if (!video.videoWidth || !video.videoHeight) {
            return;
        }

        const canvas = $("scannerCanvas");
        const context = canvas.getContext("2d");

        // Captura a região superior da carta.
        const cropHeight = Math.floor(video.videoHeight * 0.25);

        canvas.width = video.videoWidth;
        canvas.height = cropHeight;

        context.drawImage(
            video,
            0, 0,
            video.videoWidth, cropHeight,
            0, 0,
            canvas.width, canvas.height
        );

        scannerStatus("Lendo nome da carta...");

        const result = await scannerWorker.recognize(canvas);
        const name = scannerGetCardName(result.data.text);

        if (!name) {
            scannerStatus("Posicione uma carta na câmera.");
            return;
        }

        scannerStatus("Texto identificado: " + name);

        const card = await scannerFindCard(name);

        scannerAddResult(card);

        scannerStatus("Carta reconhecida: " + card.name);

        if (scannerMode === "single") {
            scannerStopCamera();
        }

    } catch (error) {
        console.warn("Falha na leitura:", error);
        scannerStatus("Não foi possível identificar. Tente novamente.");
    } finally {
        scannerBusy = false;
    }
}
