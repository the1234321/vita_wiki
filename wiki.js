(() => {
  'use strict';
  const ROOT = 'alterapso/alterapso_data/glossary-data/';
  const SECRET_DOCTOR_ROOT = 'alterapso/alterapso_data/secret-doctor/';
  const ART = 'https://alterapso.com/glossary-data/';
  const SECTION_ID_ART = 'https://alterapso.com/assets/section-ids/';
  const DAILY_OFFSET=8*3600, DAILY_DAY=86400, DAILY_MASK32=0xFFFFFFFFn, DAILY_MASK64=(1n<<64n)-1n;
  const DAILY_SECTIONS=['Viridia','Greenill','Skyly','Bluefull','Purplenum','Pinkal','Redria','Oran','Yellowboze','Whitill'];
  const DAILY_QUESTS={401:'1-1 Planet Ragol',402:'1-2 Torrential Woods',403:'1-3 Subterranean Den',404:'2-1 Infernal Cavern',405:'2-2 Deep Within',406:'2-3 The Mutation',407:'2-4 Waterway Shadow',408:'3-1 The Facility',409:'3-2 Machines Attack',410:'3-3 Central Control',411:'4-1 The Lost Ruins',412:'4-2 Buried Relics',413:'4-3 Hero & Daughter',414:'4-4 The Tomb Stirs',415:'4-5 Dark Inheritance',451:'5-1 Test/VR Temple 1',452:'5-2 Test/VR Temple 2',453:'5-3 Test/VR Temple 3',454:'5-4 Test/VR Temple 4',455:'5-5 Test/VR Temple 5',456:'6-1 Test/Spaceship 1',457:'6-2 Test/Spaceship 2',458:'6-3 Test/Spaceship 3',459:'6-4 Test/Spaceship 4',460:'6-5 Test/Spaceship 5',461:'7-1 From the Past',462:'7-2 Seeking Clues',463:'7-3 Silent Beach',464:'7-4 Central Control',465:'7-5 Isle of Mutants',466:'8-1 Below the Waves',467:"8-2 Desire's End",468:'8-3 Purple Lamplight',701:'9-1 Missing Research',702:'9-2 Data Retrieval',703:'9-3 Reality & Truth',704:'9-4 Pursuit',705:'9-5 The Chosen (1/2)',706:'9-6 The Chosen (2/2)',707:'9-7 Sacred Ground',708:'9-8 The Final Cycle'};
  const $ = selector => document.querySelector(selector);
  const el = $('#content'), search = $('#search'), tip = $('#tooltip'), status = $('#status');
  const detailCache = new Map(), itemMap = new Map(), enemyMap = new Map(), itemNameMap = new Map(), enemyNameMap = new Map();
  const legendaryIds = new Set();
  const state = { view: 'drops', query: '', filters: { ep: '1', diff: '3', unique: 'all', classes: [], kinds: [] }, skillClass: 'HU', skillCategory: '' };
  const skillTooltipEntries = new Map();
  const equipmentClasses=[
    {group:'human-men',name:'人类男',tone:'hunter',jobs:[['HUmar','废柴','人类男战士'],['RAmar','军哥','人类男枪手'],['FOmar','农夫','人类男法师'],['FOnewm','猴子','新人类男法师']]},
    {group:'human-women',name:'人类女',tone:'ranger',jobs:[['HUnewearl','花瓶','新人类女战士'],['RAmarl','军嫂','人类女枪手'],['FOmarl','人妻','人类女法师'],['FOnewearl','萝莉','新人类女法师']]},
    {group:'robot-men',name:'机器人男',tone:'force',jobs:[['HUcast','旦那','机器人男战士'],['RAcast','坦克','机器人男枪手']]},
    {group:'robot-women',name:'机器人女',tone:'ranger',jobs:[['HUcaseal','女忍','机器人女战士'],['RAcaseal','女仆','机器人女枪手']]}
  ];
  const classEnglishGroups={'human-men':'Human men','human-women':'Human women','robot-men':'Android men','robot-women':'Android women'};
  const classEnglishDescriptions={HUmar:'Human male hunter',HUnewearl:'Newman female hunter',HUcast:'Android male hunter',HUcaseal:'Android female hunter',RAmar:'Human male ranger',RAmarl:'Human female ranger',RAcast:'Android male ranger',RAcaseal:'Android female ranger',FOmar:'Human male force',FOmarl:'Human female force',FOnewm:'Newman male force',FOnewearl:'Newman female force'};
  const classDetails=Object.fromEntries(equipmentClasses.flatMap(group=>group.jobs).map(([id,short,description])=>[id,{short,description,englishDescription:classEnglishDescriptions[id],tone:id.startsWith('HU')?'hunter':id.startsWith('RA')?'ranger':'force'}]));
  const routeMemory = {};
  let index, gacha, magData, magPromise, bestiaryEnemies, bestiaryPromise, bestiaryEnemyOrder = new Map(), skillData, skillPromise, doctorData, doctorPromise, translations = {}, itemTranslations = {}, language = localStorage.getItem('wiki-language') || 'en', gachaPromise;
  let uniqueTranslationIndex = null, termTranslationIndex = null, taskItemAliasIndex = null, taskItemAliasLanguage = '', searchDetailsPromise = null, allDetailsIndexed = false;
  const openCategories = new Set(), openTypes = new Set();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const dailyHash=value=>{let x=Number(value)>>>0;x^=x>>>16;x=Math.imul(x,2146121005)>>>0;x^=x>>>15;x=Math.imul(x,2221713035)>>>0;return (x^(x>>>16))>>>0;};
  const dailyMix=value=>{let x=(BigInt(value)+0x9E3779B97F4A7C15n)&DAILY_MASK64;x=((x^(x>>30n))*0xBF58476D1CE4E5B9n)&DAILY_MASK64;x=((x^(x>>27n))*0x94D049BB133111EBn)&DAILY_MASK64;return (x^(x>>31n))&DAILY_MASK64;};
  function dailyShuffle(day){const order=DAILY_SECTIONS.map((_,i)=>i);let seed=dailyMix(0x50484F544F4E4654n^BigInt(day));for(let i=0;i<order.length-1;i++){seed=dailyMix(seed);const j=i+Number(seed%BigInt(order.length-i));[order[i],order[j]]=[order[j],order[i]];}return order;}
  const dailyFortuneCache=new Map();
  function dailyFortune(day){if(dailyFortuneCache.has(day))return dailyFortuneCache.get(day);const start=20768;let previous=[];if(day<=start)previous=dailyShuffle(day).slice(0,3);else{previous=dailyShuffle(start).slice(0,3);for(let current=start+1;current<=day;current++)previous=dailyShuffle(current).filter(id=>!previous.includes(id)).slice(0,3);}const names=previous.map(index=>DAILY_SECTIONS[index]);dailyFortuneCache.set(day,names);return names;}
  function dailyBoost(day){const episode=[1,2,4][dailyHash(day^1447646273)%3],questEpisode=[1,2,4][dailyHash(day^1196381780)%3],span=questEpisode===1?15:questEpisode===2?18:8,questId=(questEpisode===1?401:questEpisode===2?451:701)+(dailyHash(day^1364542803)%span),parts=(DAILY_QUESTS[questId]||`Quest ${questId}`).split(' ');return {day,episode,questEpisode,questId,questCode:parts.shift(),questName:parts.join(' '),ids:dailyFortune(day)};}
  function dailySchedule(){const now=Math.floor(Date.now()/1000),first=Math.floor((now+DAILY_OFFSET)/DAILY_DAY);return Array.from({length:7},(_,offset)=>dailyBoost(first+offset));}
  const dailyDate=day=>new Date((day*DAILY_DAY-DAILY_OFFSET)*1000).toLocaleDateString(language==='cn'?'zh-CN':'en-US',{month:'short',day:'numeric',timeZone:'Asia/Shanghai'});
  const dailyImages=(ids,defer=false)=>ids.map(id=>`<img class="daily-id" ${defer?'data-src':'src'}="${SECTION_ID_ART}${encodeURIComponent(id)}.gif" alt="${esc(id)}" title="${esc(id)}" loading="lazy" decoding="async">`).join('');
  function renderDailyBoosts(){const root=$('#daily-boosts'),current=$('#daily-current'),forecast=$('#daily-forecast');if(!root||!current||!forecast)return;const days=dailySchedule(),today=days[0];current.innerHTML=`<span class="daily-current-frame"><span class="daily-current-line"><b class="daily-episode">EP${today.episode}</b><span class="daily-current-ids">${dailyImages(today.ids)}</span></span><span class="daily-current-quest"><b>${esc(today.questCode)}</b><span>${esc(today.questName)}</span></span></span>`;forecast.innerHTML=`<strong>${language==='cn'?'未来 7 天':'Next 7 days'}</strong>${days.map((entry,index)=>`<div class="daily-forecast-row"><time>${index===0?(language==='cn'?'今天':'Today'):dailyDate(entry.day)}</time><span class="daily-forecast-episode">EP${entry.episode}</span><span class="daily-forecast-ids">${dailyImages(entry.ids,true)}</span><span class="daily-forecast-quest"><b>${esc(entry.questCode)}</b> ${esc(entry.questName)}</span></div>`).join('')}`;}
  function loadDailyForecastImages(){document.querySelectorAll('#daily-forecast img[data-src]').forEach(image=>{image.src=image.dataset.src;image.removeAttribute('data-src');});}
  function scheduleDailyRefresh(){const now=Date.now(),next=(Math.floor((now/1000+DAILY_OFFSET)/DAILY_DAY)+1)*DAILY_DAY-DAILY_OFFSET;setTimeout(()=>{renderDailyBoosts();scheduleDailyRefresh();},Math.max(1000,next*1000-now+250));}
  const t = (key, fallback) => language === 'cn' ? (translations.ui?.[key] || fallback) : fallback;
  const statName = key => t(`stat${key}`,({ATP:'Attack Power',ATA:'Accuracy',MST:'Mental Strength',DFP:'Defense Power',EVP:'Evasion',LCK:'Luck',HP:'HP',TP:'TP'})[key]||key);
  const formatRequirement = value => {
    const text=String(value||'');
    const level=text.match(/^\s*Level\s+(\d+)\s*$/i);
    if(level)return language==='cn'?`${t('level','等级')} ${level[1]}`:`Level ${level[1]}`;
    const match=text.match(/^\s*(\d+)\s+(ATP|ATA|MST|DFP|EVP|LCK|HP|TP)\s*$/i);
    return match?`${match[1]} ${statName(match[2].toUpperCase())}`:term(value);
  };
  const fallbackCn = value => value || '';
  const mappedText = entry => typeof entry === 'string' ? entry : entry?.cn;
  const normalizeTranslationKey = value => String(value ?? '').trim().toLocaleLowerCase();
  function buildTermTranslationIndex() {
    const result = new Map();
    for (const section of ['categories', 'types', 'terms']) {
      for (const [source, entry] of Object.entries(translations[section] || {})) {
        const key = normalizeTranslationKey(source), value = mappedText(entry)?.trim();
        if (key && value) result.set(key, value);
      }
    }
    return result;
  }
  function buildUniqueTranslationIndex() {
    const result = new Map();
    for (const entries of Object.values(translations.unique || {})) {
      for (const entry of Array.isArray(entries) ? entries : [entries]) {
        const source = entry?.source;
        if (!source) continue;
        for (const field of ['name', 'type']) {
          const key = normalizeTranslationKey(source[field]);
          const value = entry[field];
          if (key && value) result.set(key, value);
        }
        const sourceDescriptions = Array.isArray(source.description) ? source.description : [source.description];
        const descriptions = Array.isArray(entry.description) ? entry.description : [entry.description];
        sourceDescriptions.forEach((text, position) => {
          const key = normalizeTranslationKey(text), value = descriptions[position];
          if (key && value) result.set(key, value);
        });
      }
    }
    return result;
  }
  const uniqueSourceTranslation = value => {
    if (!uniqueTranslationIndex) uniqueTranslationIndex = buildUniqueTranslationIndex();
    return uniqueTranslationIndex.get(normalizeTranslationKey(value));
  };
  const uniqueSourceKey = entry => {
    if(!entry)return '';
    const description=entry.description??entry.t;
    return JSON.stringify([
      String(entry.name??entry.n??''),
      String(entry.type??entry.l??''),
      (Array.isArray(description)?description:description?[description]:[]).map(String)
    ]);
  };
  const termSourceTranslation = value => {
    if (!termTranslationIndex) termTranslationIndex = buildTermTranslationIndex();
    return termTranslationIndex.get(normalizeTranslationKey(value));
  };
  const localizedTerm = value => {
    if(!value)return '';
    const mapped = mappedText(translations.categories?.[value]) || mappedText(translations.types?.[value]) || mappedText(translations.terms?.[value]);
    if(mapped?.trim())return mapped.trim();
    const normalizedMapped = termSourceTranslation(value);
    if (normalizedMapped) return normalizedMapped;
    const uniqueMapped = uniqueSourceTranslation(value);
    if (uniqueMapped) return uniqueMapped;
    const item=itemNameMap.get(value);if(item)return mappedText(itemTranslations[item.c.toUpperCase()])?.trim()||value;
    const enemyForm=enemyNameMap.get(value);if(enemyForm){const entry=translations.enemies?.[enemyForm.enemy.k],mapped=enemyForm.form==='ultimate'?entry?.ultimate:entry?.normal;return mappedText(mapped)?.trim()||value;}
    return fallbackCn(value);
  };
  const term = value => !value?'':language==='cn'?localizedTerm(value):value;
  const searchNames = value => `${value || ''} ${localizedTerm(value)}`.toLocaleLowerCase();
  const searchMatches = (...values) => Boolean(state.query&&values.some(value=>searchNames(String(value??'')).includes(state.query.toLocaleLowerCase())));
  function detailSearchMatches(item,detail){
    if(!state.query||!detail)return false;
    const unique=detail.un??detail.us,uniqueEntries=Array.isArray(unique)?unique:(unique?[unique]:[]);
    const sources=(detail.so||[]).flatMap(source=>[source.k,source.t,source.m,source.r,source.c]);
    const stats=Object.entries(detail.st||{}).flatMap(([key,value])=>[key,statName(key),...(Array.isArray(value)?value:[value])]);
    const relatedEnemies=(detail.dr||[]).map(drop=>index.enemies[Number(drop[3])]).filter(Boolean).flatMap(enemy=>[enemy.n,enemy.u]);
    const requirements=(detail.rq||[]).flatMap(value=>[value,formatRequirement(value)]),classes=(detail.cl||[]).flatMap(value=>[value,term(value)]);
    return searchMatches(...stats,...requirements,...classes,detail.mg,detail.sp,...(detail.ef||[]),...uniqueEntries.flatMap(entry=>[entry.l,entry.n,...(Array.isArray(entry.t)?entry.t:[entry.t])]),...sources,...relatedEnemies,...(detail.dr||[]).flat(),item.c);
  }
  function ensureSearchDetails(){
    if(allDetailsIndexed)return Promise.resolve();
    if(searchDetailsPromise)return searchDetailsPromise;
    const representatives=new Map();
    for(const item of index.items){const shard=item.c.slice(-1).toLowerCase();if(!representatives.has(shard))representatives.set(shard,item);}
    searchDetailsPromise=Promise.all([...representatives.values()].map(item=>loadDetail(item.c))).then(()=>{allDetailsIndexed=true;});
    return searchDetailsPromise;
  }
  const itemLabel = item => {
    if (language !== 'cn') return item.n;
    return mappedText(itemTranslations[item.c.toUpperCase()])?.trim() || fallbackCn(item.n);
  };
  const enemyLabel = (enemy, form='normal') => {
    const source=form==='ultimate'&&enemy?.u?enemy.u:enemy?.n;
    if(language!=='cn')return source||'';
    const translation=translations.enemies?.[enemy?.k];
    const mapped=form==='ultimate'?translation?.ultimate:translation?.normal;
    return (mappedText(mapped)?.trim())||fallbackCn(source);
  };
  const uniqueList = (item,detail) => {
    const value=detail?.un??detail?.us??null;
    const entries=(Array.isArray(value)?value:(value?[value]:[])).filter(entry=>entry?.l!=='Weapon type');
    const customSpecial=(detail?.ef||[]).find(text=>/^\s*Special attack\s*:/i.test(String(text)));
    if(!entries.length&&item?.o&&(detail?.sp||customSpecial)){
      const effects=(detail.ef||[]).filter(text=>/special attack|special:/i.test(text));
      entries.push({l:'Unique EX',n:detail.sp||'Unique EX',t:effects.length?effects:detail.ef||[],synthetic:true});
    }
    return entries;
  };
  const isUniqueItem = (item,detail) => Boolean(item?.u) || legendaryIds.has(String(item?.c||'').toUpperCase()) || uniqueList(item,detail).length>0;
  const normalizeSpecialName=value=>(String(value||'').toLocaleLowerCase().match(/[a-z0-9]+/g)||[]).filter(word=>!['and','piercing','volley','volleys'].includes(word)).sort().join('');
  const uniqueText = (id, entry, index, field) => {
    const sourceKey=field==='name'?'n':field==='type'?'l':'t';
    const sourceValue=entry?.[sourceKey];
    const source=Array.isArray(sourceValue)?sourceValue.join('\n'):String(sourceValue||'');
    if(language!=='cn')return source;
    const candidates=translations.unique?.[id];
    const ordered=Array.isArray(candidates)?candidates:[];
    // Prefer the raw source signature so appended translations stay attached if upstream reorders entries.
    const matching=ordered.find(candidate=>candidate?.source&&uniqueSourceKey(candidate.source)===uniqueSourceKey(entry));
    const positional=ordered[index];
    const translationEntry=matching||(positional&&!positional.source?positional:null);
    const raw=translationEntry?.[field];
    const translation=Array.isArray(raw)?raw.join('\n'):String(raw||'').trim();
    if (translation && normalizeTranslationKey(translation)!==normalizeTranslationKey(source)) return translation;
    if (Array.isArray(sourceValue)) return sourceValue.map(line => localizedTerm(line)).join('\n');
    return localizedTerm(source)||translation||fallbackCn(source);
  };
  const bulletLines = value => (Array.isArray(value)?value:[value]).flatMap(entry=>String(entry??'').split(/\r?\n/)).map(line=>line.trim().replace(/^[-•]\s*/,'')).filter(Boolean);
  const ssRankTypes={'Akimbo':'Mechgun','Cane Style':'Cane','Crossbow':'Shot','Lone Virtue':'Saber','Lone Wolf':'Rifle','Niten':'Twin Sword','Rod Style':'Rod','Slicer':'Slicer','Wand Style':'Wand'};
  const categoryFor = item => ['Weapons','S-Rank','SS-Rank'].includes(item.g)?'Weapons':item.g==='Items'?'Other':item.g||'Other';
  const typeFor = item => item.g==='SS-Rank'?(ssRankTypes[item.n]||item.t||'Other'):item.t||'Other';
  const iconUrl = icon => { const file = String(icon || ''); return `${ART}art/${file.startsWith('k') ? file : `k${file}`}${file.endsWith('.webp') ? '' : '.webp'}`; };
  const fraction = value => value > 0 ? `1/${Math.max(1, Math.round(1 / value))}` : '—';
  const percent = value => `${(value * 100).toFixed(value * 100 < .01 ? 4 : 2)}%`;
  const uniqueOf = detail => { const value = detail?.un ?? detail?.us ?? null; return Array.isArray(value) ? (value[0] || null) : value; };
  const rarity = id => legendaryIds.has(id) ? 'legendary' : ((itemMap.get(id)?.s || 0) >= 9 ? 'rare' : '');
  const itemName = id => { const item = itemMap.get(id); return item ? itemLabel(item) : `Unknown item ${id}`; };
  function highlight(value) {
    const safe = esc(value);
    if (!state.query) return safe;
    try { return safe.replace(new RegExp(state.query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), match => `<mark class="mark">${match}</mark>`); }
    catch { return safe; }
  }
  async function ensureTranslations() {
    if (Object.keys(translations).length) return;
    if (!ensureTranslations.promise) ensureTranslations.promise=fetch('cn.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('Chinese translations unavailable');return response.json();}).then(data=>{translations=data;uniqueTranslationIndex=null;termTranslationIndex=null;});
    await ensureTranslations.promise;
  }
  async function ensureItemTranslations() {
    if (Object.keys(itemTranslations).length) return;
    if (!ensureItemTranslations.promise) ensureItemTranslations.promise=fetch('items-cn.json',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('Item translations unavailable');return response.json();}).then(data=>{itemTranslations=data;});
    await ensureItemTranslations.promise;
  }
  async function applyLanguage(next) {
    language = next === 'cn' ? 'cn' : 'en';
    if(language==='en'&&['guide','skills'].includes(state.view))location.hash='#drops';
    if(language==='cn')await Promise.all([ensureTranslations(),ensureItemTranslations()]);
    localStorage.setItem('wiki-language', language);
    document.documentElement.lang = language === 'cn' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-language]').forEach(button => {
      button.classList.toggle('is-active', button.dataset.language === language);
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    renderDailyBoosts();
    render();
  }
  function configureNav() {
    const titles={drops:t('dropTitle','Drop Table'),items:t('itemTitle','Equipment Database'),stats:language==='cn'?'转生计算':'Stat Calculator',skills:language==='cn'?'技能&商店':'Skills & Shops',guide:'新手指引'};
    const subtitles={drops:t('dropSubtitle','Search drops by episode, difficulty, and monster.'),items:t('itemSubtitle','Browse equipment by category, type, and name.'),stats:language==='cn'?'配置职业、转生、技能树、能力药与 MAG，实时查看属性和上限。':'Configure class, rebirth, talents, materials, and MAG to compare stats with caps.',skills:language==='cn'?'按职业、分类和技能查看中英文说明与碎片费用。':'Browse skill descriptions and shard costs by class and category.',guide:'了解前期成长、获取资源与常用命令'};
    $('#title').textContent=titles[state.view];
    $('#subtitle').textContent=subtitles[state.view];
    $('.hero').hidden=state.view==='skills';
    document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === state.view));
    document.querySelector('[data-route="drops"]').innerHTML = `${t('dropTitle','Drop Table')} <small>DROP TABLE</small>`;
    document.querySelector('[data-route="items"]').innerHTML = `${t('itemNav','Equipment')} <small>ITEM DATABASE</small>`;
    document.querySelector('[data-route="stats"]').innerHTML = `${language==='cn'?'转生计算':'Stats'} <small>STAT CALCULATOR</small>`;
    document.querySelector('[data-route="skills"]').innerHTML = `${language==='cn'?'技能&商店':'Skills & Shops'} <small>SKILLS &amp; SHOPS</small>`;
    document.querySelector('[data-route="guide"]').innerHTML = `新手指引 <small>NEW PLAYER GUIDE</small>`;
    document.querySelector('[data-route="stats"]').hidden=false;
    document.querySelector('[data-route="skills"]').hidden=language!=='cn';
    document.querySelector('[data-route="guide"]').hidden=language!=='cn';
    document.querySelector('.language-switcher').setAttribute('aria-label', t('language','Language'));
    search.placeholder = t('searchPlaceholder', 'Search monsters, items, or IDs…');
    $('.toolbar').hidden=['skills','stats','guide'].includes(state.view);
    status.hidden=['skills','stats','guide'].includes(state.view);
  }
  function filtersUI() {
    const filters = $('#filters');
    const dropNav = $('#drop-nav');
    if (state.view === 'drops') {
      dropNav.hidden=false;
      dropNav.innerHTML=`<div class="drop-nav-row"><span>${t('episodeLabel','Episode')}</span>${[['1','Episode 1'],['2','Episode 2'],['4','Episode 4']].map(([v,n])=>`<button type="button" data-drop-ep="${v}" class="drop-tab ${state.filters.ep===v?'active':''}">${t(`ep${v}`,n)}</button>`).join('')}</div><div class="drop-nav-row"><span>${t('difficultyLabel','Difficulty')}</span>${[['0','Normal'],['1','Hard'],['2','Very Hard'],['3','Ultimate']].map(([v,n])=>`<button type="button" data-drop-diff="${v}" class="drop-tab ${state.filters.diff===v?'active':''}">${t(`diff${v}`,n)}</button>`).join('')}</div>`;
      filters.innerHTML=`<div class="monster-filters" role="group" aria-label="${esc(t('typeFilterLabel','Monster type'))}">${[['0','Regular'],['3','Rare'],['1','Big'],['2','Boss']].map(([kind,fallback])=>`<label class="monster-kind-filter monster-kind-filter--${kind}"><input type="checkbox" data-kind-filter="${kind}" ${state.filters.kinds.includes(Number(kind))?'checked':''}><span>${t(`kind${kind}`,fallback)}</span></label>`).join('')}</div>`;
    } else {
      dropNav.hidden=true;
      dropNav.replaceChildren();
      filters.innerHTML = `<label class="unique-filter"><input type="checkbox" data-filter="unique" ${state.filters.unique==='yes'?'checked':''}><span>${t('uniqueYes','Unique items')}</span></label><div class="class-filters">${equipmentClasses.map(group=>`<fieldset class="class-filter-group class-filter-group--${group.group}" aria-label="${esc(language==='cn'?group.name:classEnglishGroups[group.group])}"><span class="class-filter-group-title" aria-hidden="true">${language==='cn'?group.name:classEnglishGroups[group.group]}</span>${group.jobs.map(([id,short,description])=>`<label class="class-filter class-filter--${classDetails[id].tone}" title="${esc(language==='cn'?`${id} · ${short} · ${description}`:`${id} · ${classDetails[id].englishDescription}`)}"><input type="checkbox" data-class-filter="${id}" ${state.filters.classes.includes(id)?'checked':''}><span>${language==='cn'?esc(short):esc(id)}</span></label>`).join('')}</fieldset>`).join('')}</div>`;
    }
  }
  async function ensureGacha() {
    if(gacha)return;
    if(!gachaPromise)gachaPromise=fetch(`${ROOT}gacha.json`).then(response=>{if(!response.ok)throw Error('gacha unavailable');return response.json();}).then(data=>{gacha=data;legendaryIds.clear();for(const id of data.legendary||[])legendaryIds.add(String(id).toUpperCase());});
    await gachaPromise;
  }
  async function ensureSkillData(){
    if(skillData)return skillData;
    if(!skillPromise)skillPromise=fetch('skill.json').then(response=>{if(!response.ok)throw Error('Skill data unavailable');return response.json();}).then(data=>{skillData=data;return data;}).catch(error=>{skillPromise=null;throw error;});
    return skillPromise;
  }
  async function ensureDoctorData(){
    if(doctorData)return doctorData;
    if(!doctorPromise)doctorPromise=fetch(`${SECRET_DOCTOR_ROOT}secret_doctor.json`).then(response=>{if(!response.ok)throw Error('Secret Doctor data unavailable');return response.json();}).then(data=>{
      if(!Array.isArray(data.classes)||!Array.isArray(data.sections)||!Array.isArray(data.nodes))throw Error('secret_doctor.json has an unsupported structure');
      doctorData=data;return data;
    }).catch(error=>{doctorPromise=null;throw error;});
    return doctorPromise;
  }
  async function ensureBestiary() {
    if(bestiaryEnemies)return bestiaryEnemies;
    if(!bestiaryPromise)bestiaryPromise=fetch(`${ROOT}bestiary.json`).then(response=>{if(!response.ok)throw Error('Bestiary unavailable');return response.json();}).then(data=>{
      bestiaryHeaders=data.stats||[];
      bestiaryEnemies=Object.values(data.enemies||{});
      bestiaryEnemyOrder=new Map(bestiaryEnemies.map((enemy,position)=>[enemy.k,position]));
      for(const source of bestiaryEnemies){
        if(!source.k||enemyMap.has(source.k))continue;
        const enemy={k:source.k,n:source.n||source.k,u:source.u||null,b:Boolean(source.b),x:Boolean(source.x)};
        enemyMap.set(source.k,enemy);
        if(enemy.n&&!enemyNameMap.has(enemy.n))enemyNameMap.set(enemy.n,{enemy,form:'normal'});
        if(enemy.u&&!enemyNameMap.has(enemy.u))enemyNameMap.set(enemy.u,{enemy,form:'ultimate'});
      }
      return bestiaryEnemies;
    }).catch(error=>{bestiaryPromise=null;throw error;});
    return bestiaryPromise;
  }
  async function ensureTaskSourceEnemies(items){
    if(bestiaryEnemies)return true;
    // Quest descriptions have no dedicated enemy-id field; detect task sources
    // by their documented q/c fields, then lazily enrich their named monsters.
    const needsMonsterMap=items.some(item=>(detailCache.get(item.c.toUpperCase())?.so||[]).some(source=>source.q===1&&source.c));
    if(!needsMonsterMap)return false;
    try{await ensureBestiary();return true;}catch(error){console.warn('Quest monster previews unavailable',error);return false;}
  }
  async function refreshTaskSourceRows(mount,items){
    const taskItems=items.filter(item=>(detailCache.get(item.c.toUpperCase())?.so||[]).some(source=>source.q===1&&source.c));
    if(!taskItems.length||!await ensureTaskSourceEnemies(taskItems)||!mount.isConnected)return;
    for(const item of taskItems){
      const row=mount.querySelector(`[data-row-id="${CSS.escape(item.c.toUpperCase())}"]`);
      if(!row)continue;
      const buffer=document.createElement('tbody');buffer.innerHTML=itemRow(item);row.replaceWith(buffer.firstElementChild);
    }
  }
  async function setRoute() {
    hideTooltip();
    const was = state.view;
    if(language==='en'&&location.hash.startsWith('#skills')){
      history.replaceState(null,'','#drops');
    }
    const next = location.hash.startsWith('#items') ? 'items' : location.hash.startsWith('#stats') ? 'stats' : (language==='cn'&&location.hash.startsWith('#skills')) ? 'skills' : (language==='cn'&&location.hash.startsWith('#guide')) ? 'guide' : 'drops';
    if (was !== next) {
      routeMemory[was] = { query: state.query, search: search.value, filters: { ...state.filters }, scrollY: window.scrollY };
      state.view = next;
      const saved = routeMemory[next];
      state.query = saved?.query || ''; search.value = saved?.search || '';
      state.filters = { ...state.filters, ...(saved?.filters || {}) };
    }
    if(state.view==='drops')await ensureGacha();
    if(language==='cn')await Promise.all([ensureTranslations(),ensureItemTranslations()]);
    if(state.view==='items'&&state.filters.unique==='yes')await Promise.all([ensureGacha(),allDetailsIndexed?Promise.resolve():ensureSearchDetails()]);
    else if(state.view==='items'&&state.filters.classes.length&&!allDetailsIndexed)await ensureSearchDetails();
    configureNav(); filtersUI(); render();
    const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
    if (state.view === 'items' && id) {
      state.filters.unique='all';state.query = id.toUpperCase(); search.value = state.query; render();
      openItemCategory(id.toUpperCase());
    } else if(!id&&routeMemory[state.view]?.pendingReturn) {
      const saved=routeMemory[state.view];
      state.query=saved.query||'';search.value=saved.search||'';
      state.filters={...state.filters,...(saved.filters||{})};saved.pendingReturn=false;
      render();requestAnimationFrame(()=>window.scrollTo(0,saved.scrollY||0));
    } else if(was!==next&&routeMemory[state.view]?.scrollY!=null) {
      requestAnimationFrame(()=>window.scrollTo(0,routeMemory[state.view].scrollY));
    }
  }
  function rowsDrops() {
    const groups = new Map();
    for (const [key, pool] of Object.entries(gacha.pools || {})) {
      const [enemyKey, ep, diff] = key.split('|');
      if (ep !== state.filters.ep || diff !== state.filters.diff) continue;
      const enemy = enemyMap.get(enemyKey); if (!enemy) continue;
      const form=diff==='3'&&enemy.u?'ultimate':'normal',activeName=form==='ultimate'?enemy.u:enemy.n;
      const rateType=['regular','big','boss','rare'][Number(pool.k)]||'regular';
      const drops = [
        ...(pool.g || []).map(row => {
          const tier=Number(row[1]),fixedRate=gacha.rates?.[rateType]?.[tier]?.[Number(diff)];
          return {id:row[0],probability:Array.isArray(fixedRate)&&fixedRate[1]?Number(fixedRate[0])/Number(fixedRate[1]):row[2],rateText:Array.isArray(fixedRate)&&fixedRate[1]?fixedDropRate(fixedRate):null,category:gacha.names?.[tier]||'Rare',tier};
        }),
        ...(pool.l || []).map(row => ({ id: row[0], probability: row[1], category: gacha.names?.[4] || 'Legendary', tier: 4 })),
        ...(pool.s || []).map(row => ({ id: row[0], probability: row[1], category: '' }))
      ];
      if(!drops.length)continue;
      const searchable = `${searchNames(activeName)} ${enemyKey} AAR ${fraction(pool.p)} ${drops.map(drop => `${searchNames(itemMap.get(drop.id)?.n)} ${itemName(drop.id)} ${searchNames(drop.category)} ${fraction(drop.probability)} ${percent(drop.probability)}`).join(' ')}`;
      if (state.query && !searchable.toLocaleLowerCase().includes(state.query.toLocaleLowerCase())) continue;
      const group = groups.get(enemyKey) || { enemy, kind: Number(pool.k ?? (enemy.b ? 2 : 0)), drops: [], aar: null };
      if(Number(pool.p)>0)group.aar=Number(pool.p);
      group.drops.push(...drops); groups.set(enemyKey, group);
    }
    const episode=Number(state.filters.ep),difficulty=Number(state.filters.diff);
    for(const source of bestiaryEnemies||[]){
      if(!(source.e||[]).includes(episode)||(source.d?.length&&!source.d.includes(difficulty)))continue;
      const specialGroups=(source.sd||[]).filter(section=>!section.d||section.d.includes(difficulty)).map(section=>({...section,g:(section.g||[]).filter(group=>group.i?.length)})).filter(section=>section.g.length);
      if(!specialGroups.length)continue;
      const enemy=enemyMap.get(source.k);if(!enemy)continue;
      const sourcePool=gacha.pools?.[`${source.k}|${episode}|${difficulty}`];
      const searchable=`${searchNames(enemy.n)} ${searchNames(enemy.u)} ${source.k} AAR ${fraction(sourcePool?.p)} ${specialGroups.flatMap(section=>[searchNames(section.h),searchNames(section.t),...(section.g||[]).flatMap(group=>[searchNames(group.n),searchNames(group.w),...(group.i||[]).flatMap(drop=>[searchNames(itemMap.get(String(drop.c).toUpperCase())?.n),drop.c,drop.r?.join('/'),drop.q])])]).join(' ')}`;
      if(state.query&&!searchable.toLocaleLowerCase().includes(state.query.toLocaleLowerCase()))continue;
      const group=groups.get(source.k)||{enemy,kind:Number(sourcePool?.k??(enemy.b?2:0)),drops:[],aar:null};
      if(Number(sourcePool?.p)>0)group.aar=Number(sourcePool.p);
      group.specialGroups=specialGroups;groups.set(source.k,group);
    }
    const qualityRank=drop=>drop.category==='Legendary'?4:({ 'Ultra rare':3,'Super rare':2,'Rare':1,'Common rare':0 }[drop.category]??-1);
    for(const group of groups.values())group.drops.sort((a,b)=>qualityRank(b)-qualityRank(a));
    const selectedKinds=state.filters.kinds||[];
    return [...groups.values()].filter(group=>(group.drops.length||group.specialGroups?.some(section=>section.g?.some(tier=>tier.i?.length)))&&(!selectedKinds.length||selectedKinds.includes(Number(group.kind)))).sort((a,b) =>
      (bestiaryEnemyOrder.get(a.enemy.k) ?? Number.MAX_SAFE_INTEGER) - (bestiaryEnemyOrder.get(b.enemy.k) ?? Number.MAX_SAFE_INTEGER)
    );
  }
  function fixedDropRate(rate){
    const numerator=Number(rate?.[0]),denominator=Number(rate?.[1]);
    if(!denominator)return '';
    const chance=numerator/denominator,percentText=`${(chance*100).toFixed(chance*100<0.01?4:2)}%`;
    return `${numerator}/${denominator.toLocaleString()} · ${percentText}`;
  }
  function specialDropRate(rate,perContainer){
    if(!Array.isArray(rate)||rate.length<2||!Number(rate[1]))return '';
    const numerator=Number(rate[0])||1,denominator=Number(rate[1]);
    const chance=numerator/denominator,percentText=`${(chance*100).toFixed(chance*100<0.01?4:2)}%`;
    return `${numerator===1?'1':numerator}/${denominator.toLocaleString()} (${percentText})${perContainer?` ${t('perContainer','per container')}`:''}`;
  }
  function dropCardHtml(drop){
    const id=String(drop.id||'').toUpperCase(),item=itemMap.get(id),category=drop.category?`${esc(term(drop.category))} · `:'',rate=drop.rateText||(Number.isFinite(Number(drop.probability))?`${fraction(drop.probability)} · ${percent(drop.probability)}`:''),quantity=drop.quantity?` · ×${esc(drop.quantity)}`:'';
    const matched=searchMatches(item?.n,item?itemLabel(item):id,id,drop.category,rate),className=rarity(id);
    const categoryName=String(drop.category||'').toLowerCase();
    const categoryTier=drop.tier!=null&&Number.isInteger(Number(drop.tier))?Number(drop.tier):gacha?.names?.findIndex(name=>String(name).toLowerCase()===categoryName);
    const qualityClass=legendaryIds.has(id)||categoryTier===4||categoryName==='legendary'?'drop-quality-legendary':categoryTier===1||categoryName==='rare'?'drop-quality-rare':categoryTier===2||categoryTier===3||['super rare','ultra rare'].includes(categoryName)?'drop-quality-ultra':'';
    return `<div class="drop ${qualityClass} ${matched?'search-hit':''}" data-item-id="${esc(id)}"><span class="icon-slot"><img loading="lazy" src="${iconUrl(item?.a)}" onerror="this.hidden=true"></span><div class="drop-info"><div class="item-name ${className}">${highlight(itemName(id))}</div><span class="rate">${category?highlight(term(drop.category))+' · ':''}${highlight(rate)}${quantity}</span></div></div>`;
  }
  function specialDropHtml(sections){
    const blocks=[];
    for(const section of sections||[]){
      const perContainer=/container/i.test(section.h||'');
      const cards=[];
      for(const group of section.g||[]){
        const category=group.n||gacha.names?.[Number(group.tier)]||'';
        for(const drop of group.i||[])cards.push(dropCardHtml({id:drop.c,category,tier:group.tier,rateText:specialDropRate(drop.r||group.r,perContainer),quantity:drop.q}));
      }
      if(cards.length){
        const title=section.h||section.g?.map(group=>group.w).find(Boolean)||'';
        blocks.push(`<section class="drop-special-group">${title?`<h4>${esc(term(title))}</h4>`:''}${section.t?`<p>${esc(term(section.t))}</p>`:''}<div class="drops">${cards.join('')}</div></section>`);
      }
    }
    return blocks.join('');
  }
  function enemyNameHtml(enemy,form='normal'){
    const source=form==='ultimate'&&enemy.u?enemy.u:enemy.n||'';
    const localized=enemyLabel(enemy,form);
    return `${highlight(localized)}${language==='cn'&&source!==localized?` <span class="enemy-name-en">${highlight(source)}</span>`:''}`;
  }
  function renderDrops() {
    if(!bestiaryEnemies&&!bestiaryPromise)ensureBestiary().then(()=>{if(state.view==='drops')renderDrops();}).catch(error=>console.error(error));
    const rows = rowsDrops();
    el.innerHTML = rows.length ? `<div class="table-wrap"><table class="data drop-data"><colgroup><col class="drop-monster-col"><col></colgroup><thead><tr><th>${t('monsterHeader','Monster')}</th><th>${t('dropsHeader','Drops')}</th></tr></thead><tbody>${rows.map(({enemy,drops,kind,specialGroups,aar})=>{
      const form=state.filters.diff==='3'&&enemy.u?'ultimate':'normal',activeName=form==='ultimate'?enemy.u:enemy.n;
      const special=specialDropHtml(specialGroups);
      return `<tr><td><span class="enemy ${searchMatches(activeName,enemy.k)?'search-hit':''}" data-enemy-id="${esc(enemy.k)}" data-form="${form}" data-episode="${esc(state.filters.ep)}" data-difficulty="${esc(state.filters.diff)}">${enemyNameHtml(enemy,form)}</span><div><span class="badge monster-kind monster-kind-${kind}">${t(`kind${kind}`,['Regular','Big','Boss','Rare'][kind]||'Regular')}</span>${aar?` <span class="aar-badge ${searchMatches('AAR',fraction(aar))?'search-hit':''}" title="Average Activation Rate">AAR ${highlight(fraction(aar))}</span>`:''}</div></td>
      <td>${drops.length?`<div class="drops">${drops.map(dropCardHtml).join('')}</div>`:''}${special}</td></tr>`;
    }).join('')}</tbody></table></div>` : `<div class="empty">${t('noDrops','No matching drop pools')}</div>`;
    status.textContent = `${rows.length.toLocaleString()} ${t('monsterGroups','monster groups')}`;
  }
  function loadDetail(id) {
    id = String(id).toUpperCase(); const shard = id.slice(-1).toLowerCase();
    if (detailCache.has(id)) return Promise.resolve(detailCache.get(id));
    const key = `_promise${shard}`;
    if (!detailCache.has(key)) detailCache.set(key, fetch(`${ROOT}d${shard}.json`).then(response => { if(!response.ok) throw Error('shard unavailable'); return response.json(); }).then(data => { Object.entries(data).forEach(([itemId,detail]) => detailCache.set(itemId.toUpperCase(),detail)); return data; }).catch(() => ({})));
    return detailCache.get(key).then(() => detailCache.get(id) || null);
  }
  function sourceDescriptionHtml(source,includeTaskMonsterRefs=source.q===1){
    const raw=String(source.c||''),localized=String(term(raw));
    if(!raw||!localized)return esc(localized);
    const itemNameRanges=[...raw.matchAll(/\(([0-9a-f]{6})\)/gi)].map(match=>itemMap.get(match[1].toUpperCase())?.n).filter(Boolean);
    let nameSearchText=raw;
    for(const itemName of itemNameRanges)nameSearchText=nameSearchText.replace(new RegExp(itemName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),' ');
    const hasWholeName=(text,name)=>{
      const lower=text.toLocaleLowerCase(),textName=name.toLocaleLowerCase();let start=0,at;
      while((at=lower.indexOf(textName, start))!==-1){
        const before=lower[at-1]||'',after=lower[at+textName.length]||'';
        if(!/[a-z0-9]/i.test(before)&&!/[a-z0-9]/i.test(after)&&!/^['’]s\b/i.test(lower.slice(at+textName.length)))return true;
        start=at+1;
      }
      return false;
    };
    const aliases=new Map();
    if(includeTaskMonsterRefs)for(const enemy of enemyMap.values())for(const [form,name] of [['normal',enemy.n],['ultimate',enemy.u]]){
      if(!name||!hasWholeName(nameSearchText,name))continue;
      for(const alias of new Set([name,enemyLabel(enemy,form)].filter(Boolean)))if(!aliases.has(alias.toLocaleLowerCase()))aliases.set(alias.toLocaleLowerCase(),{kind:'enemy',id:enemy.k,form,alias});
    }
    if(!taskItemAliasIndex||taskItemAliasLanguage!==language){
      taskItemAliasIndex=new Map();
      for(const item of index.items)for(const alias of new Set([item.n,itemLabel(item)].filter(Boolean)))if(!taskItemAliasIndex.has(alias.toLocaleLowerCase()))taskItemAliasIndex.set(alias.toLocaleLowerCase(),{kind:'item',id:item.c.toUpperCase(),alias});
      taskItemAliasLanguage=language;
    }
    const itemAliases=taskItemAliasIndex;
    if(!taskItemAliasIndex.pattern||taskItemAliasIndex.patternLanguage!==language){
      taskItemAliasIndex.pattern=new RegExp([...itemAliases.keys()].sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gi');
      taskItemAliasIndex.patternLanguage=language;
    }
    const itemPattern=taskItemAliasIndex.pattern;
    for(const text of [raw,localized])for(const match of text.matchAll(itemPattern)){
      const entry=itemAliases.get(match[0].toLocaleLowerCase());
      const context=text.slice(Math.max(0,match.index-48),Math.min(text.length,match.index+match[0].length+48));
      const alias=entry?.alias.toLocaleLowerCase();
      const isTaskTitleToken=source.q===1&&(
        (alias==='genesis'&&/Project\s+C\.A\.R\.D\.\s*:\s*Genesis/i.test(context))||
        (['pioneer','先驱者'].includes(alias)&&/(?:Pioneer\s+Festival|先驱者庆典)/i.test(context))
      );
      if(isTaskTitleToken)continue;
      if(entry&&hasWholeName(text,entry.alias)&&!aliases.has(entry.alias.toLocaleLowerCase()))aliases.set(entry.alias.toLocaleLowerCase(),entry);
    }
    const names=[...aliases.values()].sort((a,b)=>b.alias.length-a.alias.length);
    if(!names.length)return highlight(localized);
    const pattern=new RegExp(names.map(entry=>entry.alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gi');
    let html='',cursor=0;
    for(const match of localized.matchAll(pattern)){
      html+=highlight(localized.slice(cursor,match.index));
      const entry=aliases.get(match[0].toLocaleLowerCase());
      if(entry?.kind==='enemy')html+=`<span class="source-monster-ref" data-enemy-id="${esc(entry.id)}" data-form="${entry.form}">${highlight(match[0])}</span>`;
      else if(entry?.kind==='item')html+=`<span class="source-item-ref" data-item-id="${esc(entry.id)}">${highlight(match[0])}</span>`;
      else html+=esc(match[0]);
      cursor=match.index+match[0].length;
    }
    return html+highlight(localized.slice(cursor));
  }
  function sourceHtml(detail,isMag=false) {
    if (!detail) return `<span class="sub">${t('loadingSources','Loading sources…')}</span>`;
    const formatEpisodeMode=value=>{
      const raw=String(value||'').trim();
      if(/(?:episode\s*)?(?:n\/?a|not applicable|not available|none|unknown)/i.test(raw))return '';
      return raw.replace(/Episode\s+(\d+)/gi,(_,episode)=>t(`ep${episode}`,`Episode ${episode}`)).replace(/,\s*/g,' · ').split(' · ').map(part=>/^EP\d+$/i.test(part)?part:term(part.trim())).join(' · ');
    };
    const formatRate=value=>{
      const rate=String(value||'').trim();
      const match=rate.match(/^(.*?)\s+per\s+(.+)$/i);
      if(!match)return term(rate);
      const key=match[2].toLowerCase().replace(/\s+/g,'');
      const phrase={container:'perContainer',roll:'perRoll',box:'perBox',secretticket:'perSecretTicket'}[key];
      return `${match[1]} ${phrase?t(phrase,`per ${match[2]}`):`per ${term(match[2])}`}`;
    };
    const quests=[],otherSources=[];
    for(const source of detail.so||[]){
      // Some non-quest records store a full instruction sentence in `t`
      // instead of `c` (for example combination and boss sources).
      const description=source.c||(!source.q&&source.t&&/[.!?;]/.test(source.t)?source.t:'');
      const sourceName=description===source.t?(source.k||'Other'):(source.t||source.k||'Other');
      const localizedSourceName=source.q?sourceName:term(sourceName),name=highlight(localizedSourceName);
      const episodeMode=source.m?formatEpisodeMode(source.m):'';
      const meta=episodeMode?` <span class="quest-source__meta ${searchMatches(source.m,episodeMode)?'search-hit':''}">(${highlight(episodeMode)})</span>`:'';
      const rate=source.r?`<div class="quest-source__rate ${searchMatches(source.r,formatRate(source.r))?'search-hit':''}">${highlight(formatRate(source.r))}</div>`:'';
      const note=description?`<div class="quest-source__note ${searchMatches(description,term(description))?'search-hit':''}">${sourceDescriptionHtml({...source,c:description})}</div>`:'';
      const html=`<article class="quest-source"><div class="quest-source__name ${searchMatches(sourceName,localizedSourceName)?'search-hit':''}">${name}${meta}</div>${rate}${note}</article>`;
      (source.q?quests:otherSources).push(html);
    }
      const monsterGroups=new Map();
    for(const drop of detail.dr||[]){
      const episode=Number(drop[0]),diff=Number(drop[2]),enemy=index.enemies[Number(drop[3])];
      if(!enemy)continue;
      const enemyName=diff===3&&enemy.u?enemy.u:enemy.n;
      const groupKey=`${episode}|${diff}`;
      const pool=gacha?.pools?.[`${enemy.k}|${episode}|${diff}`];
      let probability=null;
      for(const tier of ['g','l','s']){
        const found=(pool?.[tier]||[]).find(row=>String(row[0]).toUpperCase()===currentSourceItemId);
        if(!found)continue;
        if(tier==='g'){
          const tag=(pool.t||[]).find(entry=>Number(entry[0])===Number(found[1]));
          if(tag&&Number(tag[2])>0)probability=1/Number(tag[2]);
        }
        if(probability==null&&Number(found[tier==='g'?2:1])>0)probability=Number(found[tier==='g'?2:1]);
        break;
      }
      const group=monsterGroups.get(groupKey)||{episode,diff,enemies:new Map()};
      group.enemies.set(enemy.k,{name:enemyName,form:diff===3&&enemy.u?'ultimate':'normal',probability});monsterGroups.set(groupKey,group);
    }
    const questGroup=quests.length?`<section class="source-section source-section--quests"><h4>${t('quest','Quest sources')}</h4>${quests.join('')}</section>`:'';
    const otherGroup=otherSources.length?`<section class="source-section source-section--other"><h4>${isMag?t('magOtherSources','Feeding Method'):t('otherSources','Other sources')}</h4>${otherSources.join('')}</section>`:'';
    const episodes=[...monsterGroups.values()].sort((a,b)=>a.episode-b.episode||a.diff-b.diff);
    const monsterHtml=episodes.length?`<section class="source-section source-section--monsters"><h4>${t('monsterDrops','Monster drops')}</h4><div class="monster-source-grid">${episodes.map(group=>`<div class="source-episode"><h5>${highlight(`${t(`ep${group.episode}`,`EP${group.episode}`)} · ${t(`diff${group.diff}`,index.difficulties[group.diff]||'')}`)}</h5>${[...group.enemies.entries()].sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([enemyId,enemy])=>{const label=term(enemy.name),matched=searchMatches(enemy.name,label);return `<div class="source-entry"><span class="source-entry__name ${matched?'search-hit':''}" data-enemy-id="${esc(enemyId)}" data-form="${enemy.form}" data-episode="${group.episode}" data-difficulty="${group.diff}">${highlight(label)}</span>${enemy.probability?`<span class="source-entry__rate ${searchMatches(fraction(enemy.probability))?'search-hit':''}">${highlight(fraction(enemy.probability))}</span>`:''}</div>`;}).join('')}</div>`).join('')}</div></section>`:'';
    return questGroup+otherGroup+monsterHtml||`<span class="sub">${t('noSources','No listed source')}</span>`;
  }
  let currentSourceItemId='';
  function itemRow(item) {
    const id=item.c.toUpperCase(), info=detailCache.get(id);
    const uniques=uniqueList(item,info),synthetic=uniques.some(entry=>entry.synthetic);
    const matchingSpecial=Boolean(info?.sp&&uniques.some(entry=>{
      const name=String(entry.n||'').trim();
      if(name.toLocaleLowerCase()===String(info.sp).trim().toLocaleLowerCase())return true;
      if(!/^unique (?:attacks|special)$/i.test(String(entry.l||'')))return false;
      return normalizeSpecialName(name)===normalizeSpecialName(info.sp);
    }));
    currentSourceItemId=id;
    const shownName=itemLabel(item),grind=info?.mg!=null?`+${info.mg}`:'';
    const typeLabel=term(item.t||item.g||'Item'),nameMatched=searchMatches(item.n,shownName,id,grind,info?.mg),typeMatched=searchMatches(item.t,item.g,categoryFor(item),typeFor(item));
    const requirementMatched=searchMatches(...(info?.rq||[]),...(info?.cl||[]),...Object.values(info?.st||{}).flat());
    const effectMatched=searchMatches(info?.sp,term(info?.sp||''));
    const effectHtml=info?.sp&&!synthetic&&!matchingSpecial?`<span class="effect-name ${effectMatched?'search-hit':''}" data-item-id="${esc(id)}">${highlight(term(info.sp))}</span>`:'';
    const uniqueHtml=uniques.map((entry,index)=>{
      const uniqueName=synthetic?term(entry.n):uniqueText(id,entry,index,'name');
      const uniqueDescription=synthetic?(Array.isArray(entry.t)?entry.t.map(term).join(' '):term(entry.t)):uniqueText(id,entry,index,'description');
      const matched=searchMatches(uniqueName,uniqueDescription,uniqueText(id,entry,index,'type'));
      return `<span class="unique-name ${matched?'search-hit':''}" data-unique-id="${esc(id)}" data-unique-index="${index}">${highlight(uniqueName)}</span>`;
    }).join('');
    const magEffects=item.g==='Mags'?magTriggerRowsHtml(id):'';
    return `<tr class="item-row" data-row-id="${esc(id)}"><td><div class="item-cell"><span class="icon-slot"><img class="item-icon" loading="lazy" src="${iconUrl(item.a)}" onerror="this.hidden=true"></span><div class="item-name-block ${nameMatched||requirementMatched?'search-hit':''}"><span class="item-name ${rarity(id)}" data-item-id="${esc(id)}">${highlight(`${shownName}${grind}`)}</span>${language==='cn'&&shownName!==item.n?`<span class="item-name-en">${highlight(`${item.n}${grind}`)}</span>`:''}<div class="star"><span class="star-type ${typeMatched?'search-hit':''}">${highlight(typeLabel)}</span> · <span class="${searchMatches(item.s,`${item.s}★`)?'search-hit':''}">${highlight(`${item.s||0}★`)}</span></div></div></div></td>
      <td class="effect-cell">${effectHtml}${uniqueHtml}${magEffects}</td>
      <td class="source-cell">${sourceHtml(info,item.g==='Mags')}</td></tr>`;
  }
  function categoryData() {
    const groups=new Map();
    for(const item of index.items){
      if(item.t==='Technique Disk')continue;
      const detail=detailCache.get(item.c.toUpperCase());
      if(state.filters.unique==='yes'&&!isUniqueItem(item,detail))continue;
      if(state.filters.classes.length&&allDetailsIndexed&&!state.filters.classes.some(id=>(detail?.cl||[]).map(String).includes(id)))continue;
      const haystack=`${searchNames(item.n)} ${item.c} ${searchNames(item.g)} ${searchNames(item.t)} ${searchNames(categoryFor(item))} ${searchNames(typeFor(item))} ${itemLabel(item)}`;
      if(state.query&&!haystack.toLocaleLowerCase().includes(state.query.toLocaleLowerCase())&&!detailSearchMatches(item,detailCache.get(item.c.toUpperCase())))continue;
      const category=categoryFor(item),type=typeFor(item);
      if(!groups.has(category))groups.set(category,new Map());
      const types=groups.get(category);if(!types.has(type))types.set(type,[]);types.get(type).push(item);
    }
    return groups;
  }
  const categoryOrder=['Weapons','Armor','Shields','Units','Mags','Other'];
  const leafCategories=new Set(['Armor','Shields','Units','Mags','Other']);
  function equipmentTable(items){const first=items[0],isMag=first?.g==='Mags';return `<div class="table-wrap"><table class="data equipment-data"><colgroup><col class="equipment-name-col"><col class="equipment-effect-col"><col class="equipment-source-col"></colgroup><thead><tr><th>${t('equipmentHeader','Equipment')}</th><th>${t('specialEffectsHeader','Special Effects')}</th><th>${isMag?t('magSourcesHeader','Sources'):t('sourcesHeader','Drop Sources')}</th></tr></thead><tbody>${items.map(itemRow).join('')}</tbody></table></div>`;}
  async function populateEquipment(mount,items){
    await ensureGacha();
    if(items.some(item=>item.g==='Mags'))await loadMagData();
    if(state.filters.unique==='all'&&!state.filters.classes.length){
      mount.innerHTML=items.length?equipmentTable(items):`<div class="empty">${t('noItems','No matching equipment')}</div>`;
      Promise.all(items.map(item=>loadDetail(item.c))).then(async()=>{
        if(!mount.isConnected)return;
        mount.innerHTML=items.length?equipmentTable(items):`<div class="empty">${t('noItems','No matching equipment')}</div>`;
        await refreshTaskSourceRows(mount,items);
      }).catch(error=>console.warn('Could not load equipment details',error));
      return;
    }
    mount.innerHTML=`<div class="loading-group">${t('loadingDetails','Loading this equipment group…')}</div>`;
    await Promise.all(items.map(item=>loadDetail(item.c)));
    if(!mount.isConnected)return;
    const visible=items.filter(item=>{
      const detail=detailCache.get(item.c.toUpperCase()),hasUnique=isUniqueItem(item,detail);
      const uniqueMatch=state.filters.unique==='all'||(state.filters.unique==='yes'?hasUnique:!hasUnique);
      const available=Array.isArray(detail?.cl)?detail.cl.map(String):[],classMatch=!state.filters.classes.length||state.filters.classes.some(id=>available.includes(id));
      return uniqueMatch&&classMatch;
    });
    mount.innerHTML=visible.length?equipmentTable(visible):`<div class="empty">${t('noItems','No matching equipment')}</div>`;
    await refreshTaskSourceRows(mount,visible);
  }
  function renderItems() {
    const groups=categoryData();
    const categoryNames=[...groups.keys()].sort((a,b)=>{
      const ai=categoryOrder.indexOf(a),bi=categoryOrder.indexOf(b);
      return (ai<0?categoryOrder.length:ai)-(bi<0?categoryOrder.length:bi)||a.localeCompare(b);
    });
    el.innerHTML=categoryNames.length?categoryNames.map(category=>{
      const types=groups.get(category), categoryKey=`category:${category}`;
      const items=[...types.values()].flat();
      return `<details class="category-group ${leafCategories.has(category)?'category-group--leaf':''}" data-category-group="${esc(category)}" data-group-key="${esc(categoryKey)}"><summary class="category-heading ${searchMatches(category,term(category))?'search-hit':''}">${highlight(term(category))}<span>${items.length}</span></summary><div class="category-contents"></div></details>`;
    }).join(''):`<div class="empty">${t('noItems','No matching equipment')}</div>`;
    const total=[...groups.values()].reduce((n,types)=>n+[...types.values()].reduce((sum,list)=>sum+list.length,0),0);
    status.textContent=`${total.toLocaleString()} ${t('equipmentCount','equipment')}`;
    el.querySelectorAll('.category-group').forEach(categoryNode=>{
      const category=categoryNode.dataset.categoryGroup;
      categoryNode.open=Boolean(state.query&&!state.filters.classes.length)||openCategories.has(category);
      categoryNode.addEventListener('toggle',async()=>{
        if(!categoryNode.open){openCategories.delete(category);const pendingMount=categoryNode.querySelector('.category-contents');if(pendingMount?.querySelector('.loading-group'))pendingMount.dataset.rendered='false';return;}
        openCategories.add(category);
        const mount=categoryNode.querySelector('.category-contents');
        if(mount.dataset.rendered==='true')return;
        mount.dataset.rendered='true';
        const types=groups.get(category);
        if(leafCategories.has(category)){
          const categoryItems=[...types.values()].flat();
          populateEquipment(mount,categoryItems).then(()=>{
            if(!mount.isConnected||!state.filters.classes.length)return;
            categoryNode.querySelector('.category-heading span').textContent=mount.querySelectorAll('.item-row').length.toLocaleString();
          });
          return;
        }
        let displayTypes=types;
        mount.innerHTML=[...displayTypes.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([type,items])=>{
          const key=`${category}|${type}`;
          return `<details class="type-group" data-type-group="${esc(key)}"><summary class="type-heading ${searchMatches(type,term(type))?'search-hit':''}">${highlight(term(type))}<span>${items.length}</span></summary><div class="type-items"></div></details>`;
        }).join('');
        mount.querySelectorAll('.type-group').forEach(typeNode=>{
          const [,type]=typeNode.dataset.typeGroup.split('|');
          typeNode.open=Boolean(state.query&&!state.filters.classes.length)||openTypes.has(typeNode.dataset.typeGroup);
          typeNode.addEventListener('toggle',async()=>{
            const key=typeNode.dataset.typeGroup;
            if(!typeNode.open){openTypes.delete(key);return;}
            openTypes.add(key);
            const typeMount=typeNode.querySelector('.type-items'),items=displayTypes.get(type)||[];
            if(typeMount.dataset.loaded==='true')return;
            typeMount.dataset.loaded='true';
            await populateEquipment(typeMount,items);
            if(state.filters.classes.length&&typeMount.isConnected){
              typeNode.querySelector('.type-heading span').textContent=typeMount.querySelectorAll('.item-row').length.toLocaleString();
              const allTypes=[...mount.querySelectorAll('.type-group')];
              if(allTypes.length&&allTypes.every(node=>node.querySelector('.type-items')?.dataset.loaded==='true'))categoryNode.querySelector('.category-heading span').textContent=allTypes.reduce((sum,node)=>sum+node.querySelectorAll('.item-row').length,0).toLocaleString();
            }
          });
          if(typeNode.open)typeNode.dispatchEvent(new Event('toggle'));
        });
      });
      if(categoryNode.open){
        const event=new Event('toggle');categoryNode.dispatchEvent(event);
      }
    });
  }
  const bilingual = value => {
    const en=typeof value==='string'?value:value?.en||'';
    const cn=typeof value==='object'&&value?value.cn||'':'';
    return {en,cn,label:language==='cn'?(cn||en):(en||cn)};
  };
  function renderSkillTree(){
    if(!skillData||!doctorData){
      el.innerHTML=`<div class="empty">${language==='cn'?'正在读取技能树…':'Loading skill tree…'}</div>`;
      Promise.all([ensureSkillData(),ensureDoctorData()]).then(()=>{if(state.view==='skills')render();}).catch(error=>{el.innerHTML=`<div class="empty">${language==='cn'?'技能数据读取失败，请确认 skill.json 和 Secret Doctor 数据文件可用。':'Could not load skill.json or Secret Doctor data.'}</div>`;console.error(error);});
      return;
    }
    const doctorTranslations=translations.secretDoctor||{},classNicknames=doctorTranslations.classes||{};
    const classes=doctorData.classes.map((id,classIndex)=>({
      id,classIndex,group:Number(doctorData.group?.[classIndex]||0),android:Boolean(doctorData.android?.[classIndex]),
      name:{en:id,cn:classNicknames[id]||''}
    }));
    const sections=[...classes,...(skillData.fragmentShop?[skillData.fragmentShop]:[]),...(skillData.casino?[skillData.casino]:[])];
    let selectedClass=sections.find(entry=>entry.id===state.skillClass)||classes[0];
    state.skillClass=selectedClass.id;
    const isDoctorClass=Number.isInteger(selectedClass.classIndex),isIndependentSection=!isDoctorClass;
    const categories=isDoctorClass?(()=>{
      const mask=1<<selectedClass.classIndex;
      const nodes=[...(doctorData.nodes||[]),...(doctorData.extra_nodes||[])].filter(node=>(Number(node.who||0)&mask)!==0);
      return doctorData.sections.map((name,sectionIndex)=>{
        const translationsForSection=doctorTranslations.nodes||{};
        const items=nodes.filter(node=>Number(node.section)===sectionIndex).map(node=>{
          const translated=translationsForSection[String(node.id)]||doctorTranslations.extraNodes?.[String(node.id)]||{},prices=Array.isArray(node.prices)?node.prices:[];
          const priceSummary=prices.length?`✦ ${prices.join('/')}`:'';
          const priceDetail=prices.map((price,level)=>`${language==='cn'?'等级':'Lv.'}${level+1}: ${price} ${language==='cn'?'碎片':'Shards'}`).join(' · ');
          return {id:`doctor-${node.id}`,name:{en:node.name||node.short||String(node.id),cn:translated.name||''},description:{en:node.text||'',cn:translated.text||node.text||''},prices,price:priceSummary,priceDetail,doctorNode:node};
        });
        return {id:`doctor-section-${sectionIndex}`,name:{en:name,cn:doctorTranslations.sections?.[name]||''},items};
      }).filter(category=>category.items.length);
    })():(selectedClass.categories||[]);
    let selectedCategory=categories.find(entry=>entry.id===state.skillCategory)||categories[0];
    state.skillCategory=selectedCategory?.id||'';
    const skills=selectedCategory&&Array.isArray(selectedCategory.items)?selectedCategory.items:[];
    skillTooltipEntries.clear();
    const preferredClassOrder=['HUmar','HUnewearl','HUcast','HUcaseal','RAmar','RAmarl','RAcast','RAcaseal','FOmarl','FOmar','FOnewm','FOnewearl'];
    const orderedClasses=preferredClassOrder.map(id=>classes.find(entry=>entry.id===id)).filter(Boolean);
    const orderedClassIds=new Set(orderedClasses.map(entry=>entry.id));
    const tabOrder=[...orderedClasses,...classes.filter(entry=>!orderedClassIds.has(entry.id)),...sections.filter(entry=>!Number.isInteger(entry.classIndex))];
    const classTabs=tabOrder.map(entry=>{
      const label=bilingual(entry.name),isDoctor=Number.isInteger(entry.classIndex),icon=entry.id==='SHOP'?'✦':entry.id==='CASINO'?'♠':isDoctor?entry.id.slice(0,2):entry.id;
      const hint=typeof entry.hint==='string'?entry.hint:entry.hint?.[language]||entry.hint?.cn||'';
      const details=isDoctor?(language==='cn'?`${entry.id} · ${label.label} · ${classDetails[entry.id]?.description||''}`:`${entry.id} · ${classDetails[entry.id]?.englishDescription||''}`):'';
      const classes=`skill-class-tab${isDoctor?` skill-class-tab--group-${entry.group}${entry.android?' skill-class-tab--android':''}`:''} ${entry.id===selectedClass.id?'active':''}`;
      return `<button type="button" class="${classes}" data-skill-class="${esc(entry.id)}"${hint?` data-skill-hint="${esc(hint)}"`:''}${details?` title="${esc(details)}"`:''}><strong>${esc(icon)}</strong><span>${esc(label.label||entry.id)}${label.en&&label.cn?`<small class="skill-alt ${language==='cn'?'skill-english':'skill-chinese'}">${esc(language==='cn'?label.en:label.cn)}</small>`:''}</span></button>`;
    }).join('');
    const categoryRows=categories.map(entry=>{const label=bilingual(entry.name);return `<button type="button" class="skill-category ${entry.id===selectedCategory?.id?'active':''}" data-skill-category="${esc(entry.id)}"><span>${esc(label.label||entry.id)}</span>${label.en&&label.cn?`<small class="skill-alt ${language==='cn'?'skill-english':'skill-chinese'}">${esc(language==='cn'?label.en:label.cn)}</small>`:''}</button>`;}).join('');
    const skillRows=skills.map(entry=>{
      const label=bilingual(entry.name),availability=bilingual(entry.availability||entry.status).label,price=entry.priceDetail||entry.priceSummary||(entry.price!=null?String(entry.price):''),right=[availability,entry.priceSummary||(!entry.priceDetail?price:'')].filter(Boolean).join(' · '),key=`${selectedClass.id}|${selectedCategory?.id||''}|${entry.id}`;
      skillTooltipEntries.set(key,{entry,selectedClass,selectedCategory});
      return `<button type="button" class="skill-entry" data-skill-tooltip="${esc(key)}"><span>${esc(label.label||entry.id)}</span>${label.en&&label.cn?`<small class="skill-alt ${language==='cn'?'skill-english':'skill-chinese'}">${esc(language==='cn'?label.en:label.cn)}</small>`:''}${right?`<span class="skill-entry-cost">${esc(right)}</span>`:''}</button>`;
    }).join('');
    el.innerHTML=`<section class="skill-tree"><div class="skill-class-tabs">${classTabs}</div><div class="skill-columns"><aside class="skill-panel skill-category-panel"><header><strong>${language==='cn'?'分类':'Categories'}</strong><span>${esc(bilingual(selectedClass.name).label||selectedClass.id)}</span></header><div class="skill-list">${categoryRows||`<div class="skill-empty">${language==='cn'?'此栏目尚无分类。':'No categories in this section yet.'}</div>`}</div></aside><section class="skill-panel skill-items-panel"><header><strong>${esc(bilingual(selectedCategory?.name).label|| (language==='cn'?'技能项目':'Items'))}</strong><span>${skills.length}</span></header><div class="skill-list">${skillRows||`<div class="skill-empty">${language==='cn'?'此分类暂无项目。':'No entries in this category yet.'}</div>`}</div></section></div></section>`;
  }
  function renderGuide(){
    el.innerHTML=`
      <article class="guide-page">
        <section class="guide-section">
          <div class="guide-copy">
            <span class="guide-number">01</span>
            <h2>在医院学习技能树</h2>
            <p>在医院学习技能树，消耗光子碎片。</p>
          </div>
          <figure class="guide-figure"><img src="https://alterapso.com/assets/doctor/class-skills-1280.webp" alt="在医院学习技能树" loading="lazy"></figure>
        </section>
        <section class="guide-section">
          <div class="guide-copy">
            <span class="guide-number">02</span>
            <h2>赌场</h2>
            <p>在赌场可以获得赌币，赌币可以用来购买各种实用项目，例如背包扩展等。</p>
          </div>
          <figure class="guide-figure"><img src="https://alterapso.com/assets/casino/room-1920.webp" alt="赌场" loading="lazy"></figure>
        </section>
        <section class="guide-section">
          <div class="guide-copy">
            <span class="guide-number">03</span>
            <h2>老虎机</h2>
            <p>老虎机是稳赚不赔的赌场项目。左侧能量槽未满时使用 1 倍率；能量槽填满后使用 5 倍率。</p>
          </div>
          <figure class="guide-figure"><img src="https://alterapso.com/assets/casino/slots-jackpot-1920.webp" alt="老虎机" loading="lazy"></figure>
        </section>
        <section class="guide-section">
          <div class="guide-copy">
            <span class="guide-number">04</span>
            <h2>成就系统</h2>
            <p>在大厅按 <kbd>TAB</kbd> 键进入菜单。完成成就后可获得碎片奖励，前期可以获取大量碎片。</p>
          </div>
          <figure class="guide-figure"><img src="https://alterapso.com/assets/license/achievements-1920.webp" alt="成就系统" loading="lazy"></figure>
        </section>
        <section class="guide-section">
          <div class="guide-copy">
            <span class="guide-number">05</span>
            <h2>周常日常系统</h2>
            <p>在大厅按 <kbd>TAB</kbd> 键进入菜单。完成周常和日常任务后可获得碎片奖励，前期可以获取大量碎片。</p>
          </div>
          <figure class="guide-figure"><img src="https://alterapso.com/assets/license/missions-1920.webp" alt="周常日常系统" loading="lazy"></figure>
        </section>
        <section class="guide-commands">
          <div class="guide-commands-head">
            <span class="guide-number">06</span>
            <h2>常用命令</h2>
          </div>
          <dl class="command-list">
            <div><dt><code>$abandon</code></dt><dd>随时离开队伍。</dd></div>
            <div><dt><code>$matcount</code></dt><dd>统计当前角色使用的能力药数量。</dd></div>
            <div><dt><code>$freecam</code></dt><dd>禁用 HUD 并启用自由视角，适合截图。</dd></div>
            <div><dt><code>$check &lt;Name&gt;</code></dt><dd>仅限大厅使用。显示该角色的猎人许可证。如果有多个同名玩家，将选择距离当前位置最近的角色。</dd></div>
            <div><dt><code>$gcsend &lt;Name&gt;</code></dt><dd>仅限大厅使用。向大厅中的该角色发送公会名片。如果有多个同名玩家，将选择距离当前位置最近的角色。</dd></div>
            <div><dt><code>$unsellable [on|off]</code></dt><dd>开启或关闭稀有物品不可出售功能。开启后，商店不会收购稀有物品，稀有物品也不能用于团队积分。金条、白金条和团队点券始终可以使用。该功能也可在医院技能树的Utility中设置。</dd></div>
          </dl>
        </section>
      </article>`;
  }
  function render() { if(!index)return; hideTooltip();configureNav();if(language==='cn'&&state.view==='guide'){renderGuide();return;}if(language==='cn'&&state.view==='skills'){renderSkillTree();return;}if(state.view==='stats'){window.StatsPage?.render(el,language);return;}filtersUI();state.view==='drops'?renderDrops():renderItems(); }
  function openItemCategory(id) {
    const item=itemMap.get(id);if(!item)return;
    const categoryName=categoryFor(item),category=el.querySelector(`[data-category-group="${CSS.escape(categoryName)}"]`);
    if(!category)return;
    category.open=true;category.dispatchEvent(new Event('toggle'));
    const find=()=>{const row=el.querySelector(`[data-row-id="${CSS.escape(id)}"]`);if(row){row.scrollIntoView({behavior:'smooth',block:'center'});row.classList.add('target');setTimeout(()=>row.classList.remove('target'),2000);}};
    if(leafCategories.has(categoryName)){
      const candidates=index.items.filter(candidate=>categoryFor(candidate)===categoryName&&candidate.t!=='Technique Disk');
      Promise.all(candidates.map(candidate=>loadDetail(candidate.c))).then(find);
      return;
    }
    const typeName=typeFor(item),type=el.querySelector(`[data-type-group="${CSS.escape(categoryName)}|${CSS.escape(typeName)}"]`);
    if(type){type.open=true;type.dispatchEvent(new Event('toggle'));Promise.all(index.items.filter(candidate=>categoryFor(candidate)===categoryName&&typeFor(candidate)===typeName).map(candidate=>loadDetail(candidate.c))).then(find);}
  }
  function magRecord(id){if(!magData)return null;const direct=magData.mags?.[id];if(direct)return direct;const alias=magData.aliases?.[id];return alias?magData.mags?.[alias]||null:null;}
  function loadMagData(){if(!magPromise)magPromise=fetch(`${ROOT}mag.json`).then(response=>{if(!response.ok)throw Error('Could not load MAG data');return response.json();}).then(data=>magData=data);return magPromise;}
  function magTriggerRowsHtml(id){
    const mag=magRecord(id);if(!mag)return '';
    const triggers=mag.triggers||{},triggerKeys=[['pb100','magPB100','100 PB'],['nearDeath','magNearDeath','10% HP'],['boss','magBoss','Boss room']];
    return `<div class="mag-trigger-list">${triggerKeys.map(([key,label,fallback])=>{
      const value=triggers[key],condition=t(label,fallback);
      if(!value)return `<div class="mag-trigger mag-trigger--empty"><b class="${searchMatches(condition)?'search-hit':''}">${highlight(condition)}</b><span>—</span></div>`;
      const [effect,min,max]=value,rate=min===max?`${min}%`:`${min}–${max}%`,effectName=t(effect==='Invincibility'?'magInvincibility':effect==='Resta'?'magResta':'magShiftaDeband',effect),effectClass=effect==='Invincibility'?'invincibility':effect==='Resta'?'resta':'shifta-deband',matched=searchMatches(condition,effectName,rate);
      return `<div class="mag-trigger"><b class="${matched?'search-hit':''}">${highlight(condition)}</b><span class="mag-trigger-effect mag-trigger-effect--${effectClass} ${matched?'search-hit':''}">${highlight(`${effectName} · ${rate}`)}</span></div>`;
    }).join('')}</div>`;
  }
  function magTipHtml(id){
    const mag=magRecord(id);if(!mag)return '';
    const triggers=mag.triggers||{},triggerKeys=[['pb100','magPB100','100 PB'],['nearDeath','magNearDeath','10% HP'],['boss','magBoss','Boss room']];
    const triggerHtml=triggerKeys.map(([key,label,fallback])=>{
      const value=triggers[key];
      if(!value)return `<div class="mag-trigger mag-trigger--empty"><b>${t(label,fallback)}</b><span>—</span></div>`;
      const [effect,min,max]=value,rate=min===max?`${min}%`:`${min}–${max}%`;
      const effectClass=effect==='Invincibility'?'invincibility':effect==='Resta'?'resta':'shifta-deband';
      return `<div class="mag-trigger"><b>${t(label,fallback)}</b><span class="mag-trigger-effect mag-trigger-effect--${effectClass}">${t(effect==='Invincibility'?'magInvincibility':effect==='Resta'?'magResta':'magShiftaDeband',effect)} · ${rate}</span></div>`;
    }).join('');
    const table=magData.feedingTables?.[String(mag.feedingTable)],columns=magData.feedingColumns||[],feeding=table?.items||[];
    const headers=columns.map((name,index)=>t(['magFeedItem','magFeedDEF','magFeedPOW','magFeedDEX','magFeedMIND','magFeedSynchro','magFeedIQ'][index],name));
    const feedRows=feeding.map(row=>`<tr>${row.map((value,index)=>{
      if(index===0)return `<td>${esc(term(value))}</td>`;
      const amount=Number(value),direction=amount>0?'up':amount<0?'down':'neutral',arrow=amount>0?'↑':amount<0?'↓':'';
      return `<td class="mag-feed-value mag-feed-value--${direction}">${amount>0?'+':''}${esc(amount)}${arrow?` <span aria-hidden="true">${arrow}</span>`:''}</td>`;
    }).join('')}</tr>`).join('');
    const sourceNote=mag.sourceNote?t('magUnlistedNote','Trigger data is not listed in the reference source.'):'';
    return `<section class="mag-tip">${triggerHtml}${sourceNote?`<small class="mag-source-note">${sourceNote}</small>`:''}<div class="mag-feed-wrap"><table class="mag-feed"><thead><tr>${headers.map(name=>`<th>${esc(name)}</th>`).join('')}</tr></thead><tbody>${feedRows}</tbody></table></div></section>`;
  }
  function renderItemTip(id) {
    const item=itemMap.get(id),detail=detailCache.get(id),stats=Object.entries(detail?.st||{}).map(([key,value])=>`${statName(key)}: ${Array.isArray(value)?value.join('–'):value}`).join(' · '),magHtml=item?.g==='Mags'?magTipHtml(id):'';
    const unitDescription=item?.g==='Units'?(translations.unitDescriptions?.[id]?.[language==='cn'?'cn':'en']||''):'';
    const nameCn=mappedText(itemTranslations[id])?.trim()||item?.n||id,nameEn=item?.n||id;
    const nameHtml=nameCn!==nameEn?`${highlight(nameCn)}<small class="tip-item-name-en">${highlight(nameEn)}</small>`:highlight(nameEn);
    const preview=item?.e?`<div class="item-tip-preview"><img src="https://alterapso.com/glossary-data/equip/${encodeURIComponent(id)}.webp" alt="" onerror="this.closest('.item-tip-preview')?.remove();this.closest('.item-tooltip-layout')?.classList.remove('item-tooltip-layout--preview')"></div>`:'';
    const metaHtml=stats?`<div class="tip-meta">${highlight(stats)}${detail?.rq?.length?`<br>${t('requirements','Requirements')}: ${highlight(detail.rq.map(formatRequirement).join(', '))}`:''}${detail?.cl?.length?`<br>${t('classes','Classes')}: ${highlight(detail.cl.map(term).join(', '))}`:''}${detail?.mg!=null?`<br>${t('maxGrind','Max grind')}: +${highlight(detail.mg)}`:''}</div>`:detail?.rq?.length?`<div class="tip-meta">${t('requirements','Requirements')}: ${highlight(detail.rq.map(formatRequirement).join(', '))}</div>`:'';
    const effectsHtml=[unitDescription?`<section class="tip-effects unit-description"><h4>${language==='cn'?'插件说明':'Unit description'}</h4><div class="tip-effect-entry">${highlight(unitDescription)}</div></section>`:'',detail?.ef?.length?`<section class="tip-effects"><h4>${t('effectDetails','Effect details')}</h4>${bulletLines(detail.ef).map(effect=>`<div class="tip-effect-entry">- ${highlight(term(effect))}</div>`).join('')}</section>`:'',magHtml].join('');
    tip.classList.toggle('tooltip--mag',Boolean(magHtml));
    tip.classList.add('tooltip--item');
    tip.innerHTML=`<div class="item-tooltip-layout${preview?' item-tooltip-layout--preview':''}"><div class="item-tooltip-main"><div class="tip-head"><span class="icon-slot icon-slot--large"><img src="${iconUrl(item?.a)}" onerror="this.hidden=true"></span><div class="${rarity(id)}">${nameHtml}<div class="sub">${highlight(term(item?.g||''))} · ${highlight(term(item?.t||''))} · ${item?.s||0}★</div></div></div>${metaHtml}${detail?.sp?`<div class="tip-meta item-tip-ex">EX · ${highlight(term(detail.sp))}</div>`:''}</div>${preview}${effectsHtml?`<div class="item-tooltip-wide">${effectsHtml}</div>`:''}</div>`;
  }
  function showItemTip(id,x,y) {
    tip.dataset.current=id;
    renderItemTip(id);
    Promise.all([Object.keys(translations).length?Promise.resolve():ensureTranslations(),Object.keys(itemTranslations).length?Promise.resolve():ensureItemTranslations()]).then(()=>{if(tip.style.display==='block'&&tip.dataset.current===id){renderItemTip(id);positionTip(x,y);}}).catch(error=>console.warn('Could not load item tooltip translations',error));
    if(!detailCache.has(id))loadDetail(id).then(()=>{if(tip.style.display==='block'&&tip.dataset.current===id){renderItemTip(id);positionTip(x,y);}});
    const item=itemMap.get(id);if(item?.g==='Mags'&&!magData&&tip.dataset.magRequested!==id){tip.dataset.magRequested=id;loadMagData().then(()=>{if(tip.dataset.magRequested===id)delete tip.dataset.magRequested;if(tip.style.display==='block'&&tip.dataset.current===id){renderItemTip(id);positionTip(x,y);}}).catch(error=>{if(tip.dataset.magRequested===id)delete tip.dataset.magRequested;console.error('MAG data loading failed',error);});}
  }
  function showSkillTip(key,x,y){
    const record=skillTooltipEntries.get(key);if(!record)return;
    const {entry,selectedClass,selectedCategory}=record,name=bilingual(entry.name),description=entry.description||{};
    const localizedDescription=description[language]??description.cn??description.en;
    const lines=(Array.isArray(localizedDescription)?localizedDescription:localizedDescription?[localizedDescription]:[]).flatMap(line=>String(line).split(/\r?\n/)).map(line=>line.trim()).filter(Boolean);
    const availability=bilingual(entry.availability||entry.status).label,price=entry.priceDetail||(entry.price!=null?String(entry.price):''),details=[availability,price].filter(Boolean).join(' · ');
    tip.innerHTML=`<section class="skill-tip"><div class="skill-tip-kicker">${esc(bilingual(selectedClass.name).label||selectedClass.id)} · ${esc(bilingual(selectedCategory?.name).label||'')}</div><h2>${esc(name.label||entry.id)}</h2>${name.en&&name.cn?`<div class="skill-tip-alt"><span>${language==='cn'?'EN':'中文'}</span>${esc(language==='cn'?name.en:name.cn)}</div>`:''}${details?`<div class="skill-tip-cost">${esc(details)}</div>`:''}${lines.length?`<div class="skill-tip-description"><strong>${language==='cn'?'技能说明':'Description'}</strong>${lines.map(line=>`<p>${esc(line)}</p>`).join('')}</div>`:''}</section>`;
    tip.dataset.current=`skill:${key}`;tip.classList.add('tooltip--skill');tip.style.display='block';tip.setAttribute('aria-hidden','false');positionTip(x,y);
  }
  function showSkillHint(text,x,y){
    tip.innerHTML=`<div class="skill-hint-tooltip">${esc(text)}</div>`;
    tip.dataset.current='skill-hint';tip.classList.add('tooltip--skill');tip.style.display='block';tip.setAttribute('aria-hidden','false');positionTip(x,y);
  }
  function positionTip(x,y){
    const rect=tip.getBoundingClientRect();
    const left=x+rect.width+18>innerWidth?x-rect.width-16:x+16;
    const below=y+rect.height+18<=innerHeight;
    const preferredTop=below?y+16:y-rect.height-16;
    tip.style.left=`${Math.max(8,Math.min(innerWidth-rect.width-8,left))}px`;
    tip.style.top=`${Math.max(8,Math.min(innerHeight-rect.height-8,preferredTop))}px`;
  }
  function hideTooltip(){tip.dataset.current='';tip.classList.remove('tooltip--enemy','tooltip--skill','tooltip--mag','tooltip--item');tip.style.display='none';tip.setAttribute('aria-hidden','true');tip.replaceChildren();}
  function showUniqueTip(id,index,x,y){
    const item=itemMap.get(id),detail=detailCache.get(id),entry=uniqueList(item,detail)[index];
    if(!entry)return;
    const synthetic=Boolean(entry.synthetic);
    const title=synthetic?term(entry.n):uniqueText(id,entry,index,'name');
    const kind=synthetic?term(entry.l||'Unique EX'):uniqueText(id,entry,index,'type');
    const description=synthetic?(Array.isArray(entry.t)?entry.t.map(term):term(entry.t)):uniqueText(id,entry,index,'description');
    const descriptionHtml=bulletLines(description).map(line=>`<div>- ${highlight(line)}</div>`).join('');
    tip.innerHTML=`<div class="tip-unique"><b>${highlight(title)}${kind?` · ${highlight(kind)}`:''}</b>${descriptionHtml}</div>`;
    tip.dataset.current=`unique:${id}:${index}`;tip.style.display='block';tip.setAttribute('aria-hidden','false');positionTip(x,y);
    if(!detailCache.has(id))loadDetail(id).then(()=>{if(tip.dataset.current===`unique:${id}:${index}`)showUniqueTip(id,index,x,y);});
  }
  const ENEMY_STAT_LABELS={
    en:{HP:'HP',ATP:'ATP',DFP:'DFP',MST:'MST',ATA:'ATA',EVP:'EVP',LCK:'LCK',EXP:'EXP',EFR:'Fire',EIC:'Ice',ETH:'Lightning',EDK:'Dark',ELT:'Light'},
    cn:{HP:'生命',ATP:'攻击',DFP:'防御',MST:'精神',ATA:'命中',EVP:'回避',LCK:'运气',EXP:'经验',EFR:'火抗',EIC:'冰抗',ETH:'雷抗',EDK:'暗抗',ELT:'光抗'}
  };
  function enemyStatsHtml(source,episode,difficulty){
    const headers=bestiaryHeaders||[],values=source?.st?.[String(episode)]?.[0]?.[Number(difficulty)];
    if(!Array.isArray(values))return '';
    const labels=ENEMY_STAT_LABELS[language==='cn'?'cn':'en'],metrics=headers.map((code,index)=>({code,label:labels[code]||code,value:values[index]})).filter(metric=>metric.value!==null&&metric.value!==undefined);
    const main=metrics.filter(metric=>headers.indexOf(metric.code)<8),resistances=metrics.filter(metric=>headers.indexOf(metric.code)>=8&&headers.indexOf(metric.code)<13),finite=resistances.map(metric=>metric.value).filter(value=>typeof value==='number'&&Number.isFinite(value)),weakest=finite.length?Math.min(...finite):null;
    const cells=list=>list.map(metric=>`<div class="enemy-stat-cell${list===resistances&&Number(metric.value)===weakest?' enemy-stat-cell--weakness':''}"><span>${esc(metric.label)}</span><b>${esc(metric.value)}</b></div>`).join('');
    return `${main.length?`<div class="enemy-stat-grid">${cells(main)}</div>`:''}${resistances.length?`<div class="enemy-res-title">${language==='cn'?'属性抗性':'Resistances'}</div><div class="enemy-res-grid">${cells(resistances)}</div>`:''}`;
  }
  let bestiaryHeaders=[];
  function showTooltip(target,x,y){
    if(target.dataset.skillHint){showSkillHint(target.dataset.skillHint,x,y);return;}
    if(target.dataset.skillTooltip){showSkillTip(target.dataset.skillTooltip,x,y);return;}
    if(target.dataset.itemId){showItemTip(target.dataset.itemId.toUpperCase(),x,y);}
    else if(target.dataset.uniqueId){showUniqueTip(target.dataset.uniqueId.toUpperCase(),Number(target.dataset.uniqueIndex||0),x,y);}
    else if(target.dataset.enemyId){
      const id=target.dataset.enemyId,enemy=enemyMap.get(id),ultimate=target.dataset.form==='ultimate',episode=Number(target.dataset.episode||state.filters.ep||1),difficulty=Number(target.dataset.difficulty||state.filters.diff||3),key=`enemy:${id}:${ultimate?'u':'n'}:${episode}:${difficulty}`;
      tip.dataset.current=key;tip.style.display='none';
      const renderEnemy=()=>{
        if(tip.dataset.current!==key)return;
        const source=bestiaryEnemies?.find(entry=>entry.k===id),image=new Image();image.className='tip-visual';image.alt='';
        const statsHtml=enemyStatsHtml(source,episode,difficulty);
        const showEnemyContent=loadedImage=>{
          if(tip.dataset.current!==key)return;
          if(!loadedImage&&!statsHtml){tip.replaceChildren();tip.classList.remove('tooltip--enemy');tip.dataset.current='';tip.style.display='none';tip.setAttribute('aria-hidden','true');return;}
          tip.innerHTML=`<section class="enemy-tip"><header class="enemy-tip-head${loadedImage?'':' enemy-tip-head--empty'}" aria-hidden="true"></header>${statsHtml}</section>`;
          if(loadedImage)tip.querySelector('.enemy-tip-head').append(loadedImage);
          tip.classList.add('tooltip--enemy');tip.style.display='block';tip.setAttribute('aria-hidden','false');positionTip(x,y);
        };
        image.onload=()=>showEnemyContent(image);
        image.onerror=()=>showEnemyContent(null);
        if(statsHtml)showEnemyContent(null);
        image.src=`${ART}enemies/${encodeURIComponent(id)}${ultimate?'-u':''}.webp`;
      };
      if(!bestiaryEnemies)ensureBestiary().then(renderEnemy).catch(()=>{});else renderEnemy();
      return;
    }
    else return;
    tip.style.display='block';tip.setAttribute('aria-hidden','false');positionTip(x,y);
  }
  async function initialize(){
    try{
      renderDailyBoosts();scheduleDailyRefresh();
      $('#daily-boosts')?.addEventListener('mouseenter',loadDailyForecastImages);
      $('#daily-boosts')?.addEventListener('focusin',loadDailyForecastImages);
      const indexLoad=fetch(`${ROOT}index.json`);
      const translationLoad=language==='cn'?Promise.all([ensureTranslations(),ensureItemTranslations()]):Promise.resolve();
      const gachaLoad=location.hash.startsWith('#drops')||!location.hash?ensureGacha():Promise.resolve();
      const [indexResponse]=await Promise.all([indexLoad,translationLoad,gachaLoad]);
      if(!indexResponse.ok)throw Error('Could not load wiki index');
      index=await indexResponse.json();
      index.items.forEach(item=>{itemMap.set(item.c.toUpperCase(),item);if(!itemNameMap.has(item.n))itemNameMap.set(item.n,item);});
      index.enemies.forEach(enemy=>{if(!enemy.k)return;enemyMap.set(enemy.k,enemy);if(enemy.n&&!enemyNameMap.has(enemy.n))enemyNameMap.set(enemy.n,{enemy,form:'normal'});if(enemy.u&&!enemyNameMap.has(enemy.u))enemyNameMap.set(enemy.u,{enemy,form:'ultimate'});});
      const validHash=location.hash.startsWith('#items')||location.hash.startsWith('#drops')||location.hash.startsWith('#stats')||(language==='cn'&&(location.hash.startsWith('#skills')||location.hash.startsWith('#guide')));if(!validHash)history.replaceState(null,'','#drops');
      await setRoute();status.textContent=t('ready','Ready');
      document.querySelectorAll('[data-language]').forEach(button=>button.addEventListener('click',()=>applyLanguage(button.dataset.language).catch(error=>{console.error(error);status.textContent='中文词条读取失败';})));
      document.querySelectorAll('[data-language]').forEach(button=>{button.classList.toggle('is-active',button.dataset.language===language);button.setAttribute('aria-pressed',String(button.dataset.language===language));});
    }catch(error){status.textContent='数据加载失败：请通过本地 HTTP 服务打开页面，例如 python -m http.server 8765。';console.error(error);}
  }
  let debounce;
  search.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(async()=>{
    state.query=search.value.trim();
    if(state.query&&/[^\x00-\x7F]/.test(state.query)){try{await Promise.all([Object.keys(translations).length?Promise.resolve():ensureTranslations(),Object.keys(itemTranslations).length?Promise.resolve():ensureItemTranslations()]);}catch(error){console.error(error);}}
    if(state.view==='items'&&state.query&&(state.filters.classes.length||state.filters.unique==='yes'))await ensureSearchDetails();
    render();
    if(state.view==='items'&&state.query&&!allDetailsIndexed){const queryAtStart=state.query;ensureSearchDetails().then(()=>{if(state.view==='items'&&state.query===queryAtStart)render();}).catch(error=>console.error('Search detail loading failed',error));}
  },160);});
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-kind-filter]')){
      const kind=Number(event.target.dataset.kindFilter);
      state.filters.kinds=event.target.checked?[...new Set([...(state.filters.kinds||[]),kind])]: (state.filters.kinds||[]).filter(value=>value!==kind);
      render();
      return;
    }
    if(event.target.matches('[data-class-filter]')){
      const id=event.target.dataset.classFilter;
      state.filters.classes=event.target.checked?[...new Set([...state.filters.classes,id])]:state.filters.classes.filter(value=>value!==id);
      if(state.filters.classes.length||state.filters.unique==='yes'){status.textContent=language==='cn'?'正在按筛选条件统计…':'Updating equipment counts…';Promise.all([ensureSearchDetails(),state.filters.unique==='yes'?ensureGacha():Promise.resolve()]).then(()=>{if(state.view==='items')render();}).catch(error=>console.error('Equipment filter index failed',error));}
      else render();
      return;
    }
    if(!event.target.matches('[data-filter]'))return;
    state.filters[event.target.dataset.filter]=event.target.dataset.filter==='unique'?(event.target.checked?'yes':'all'):event.target.value;
    if(state.filters.classes.length||state.filters.unique==='yes'){status.textContent=language==='cn'?'正在按筛选条件统计…':'Updating equipment counts…';Promise.all([ensureSearchDetails(),state.filters.unique==='yes'?ensureGacha():Promise.resolve()]).then(()=>{if(state.view==='items')render();}).catch(error=>console.error('Equipment filter index failed',error));}
    else render();
  });
  document.addEventListener('click',event=>{
    const skillClass=event.target.closest('[data-skill-class]'),skillCategory=event.target.closest('[data-skill-category]');
    if(skillClass){state.skillClass=skillClass.dataset.skillClass;state.skillCategory='';render();return;}
    if(skillCategory){state.skillCategory=skillCategory.dataset.skillCategory;render();return;}
    const ep=event.target.closest('[data-drop-ep]'),diff=event.target.closest('[data-drop-diff]');
    if(ep){state.filters.ep=ep.dataset.dropEp;render();return;}
    if(diff){state.filters.diff=diff.dataset.dropDiff;render();return;}
    const sourceItem=event.target.closest('.source-item-ref[data-item-id]');
    const item=sourceItem||event.target.closest('[data-item-id]');
    if(item&&(sourceItem||state.view==='drops')){
      if(state.view==='items')routeMemory.items={query:state.query,search:search.value,filters:{...state.filters},scrollY:window.scrollY,pendingReturn:true};
      hideTooltip();location.hash=`items?id=${encodeURIComponent(item.dataset.itemId.toUpperCase())}`;return;
    }
  });
  document.addEventListener('mouseover',event=>{const target=event.target.closest('[data-item-id],[data-unique-id],[data-enemy-id],[data-skill-tooltip],[data-skill-hint]');if(!target||target.contains(event.relatedTarget))return;showTooltip(target,event.clientX,event.clientY);});
  document.addEventListener('mousemove',event=>{if(tip.style.display==='block')positionTip(event.clientX,event.clientY);});
  document.addEventListener('mouseout',event=>{const target=event.target.closest('[data-item-id],[data-unique-id],[data-enemy-id],[data-skill-tooltip],[data-skill-hint]');if(target&&!target.contains(event.relatedTarget))hideTooltip();});
  document.addEventListener('focusin',event=>{const target=event.target.closest('[data-skill-tooltip],[data-skill-hint]');if(target){const rect=target.getBoundingClientRect();showTooltip(target,rect.right,rect.top+rect.height/2);}});
  document.addEventListener('focusout',event=>{if(event.target.closest('[data-skill-tooltip],[data-skill-hint]'))hideTooltip();});
  window.addEventListener('hashchange',setRoute);
  const toolbar=$('.toolbar');
  const updateToolbarHeight=()=>document.documentElement.style.setProperty('--toolbar-height',`${Math.ceil(toolbar.getBoundingClientRect().height)}px`);
  if(toolbar&&'ResizeObserver'in window)new ResizeObserver(updateToolbarHeight).observe(toolbar);
  if(toolbar){updateToolbarHeight();window.addEventListener('resize',updateToolbarHeight,{passive:true});}
  let forecastHideTimer;
  window.addEventListener('scroll',()=>{
    document.body.classList.add('wiki-scrolling');clearTimeout(forecastHideTimer);
    forecastHideTimer=setTimeout(()=>document.body.classList.remove('wiki-scrolling'),500);
  },{passive:true});
  document.addEventListener('keydown',event=>{if(event.key==='/'&&document.activeElement!==search){event.preventDefault();search.focus();}});
  initialize();
})();
