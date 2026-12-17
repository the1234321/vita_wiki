(() => {
  'use strict';
  const CALC = window.StatsCalculator;
  const STATS = CALC.STATS;
  const MATERIALS = ['atp', 'dfp', 'mst', 'evp', 'lck'];
  const REBIRTH_STATS = ['atp', 'dfp', 'ata', 'mst', 'evp', 'lck'];
  const MAG = [['def', 'dfp', 'DEF'], ['pow', 'atp', 'POW'], ['dex', 'ata', 'DEX'], ['mind', 'mst', 'MIND']];
  const LABELS = { atp: ['ATP', '攻击力'], dfp: ['DFP', '防御力'], mst: ['MST', '精神力'], ata: ['ATA', '命中力'], evp: ['EVP', '回避力'], lck: ['LCK', '幸运'] };
  const GROUPS = { HU: ['战士', 'Hunters'], RA: ['枪手', 'Rangers'], FO: ['法师', 'Forces'] };
  const CLASS_ORDER = { HU: ['HUmar', 'HUnewearl', 'HUcast', 'HUcaseal'], RA: ['RAmar', 'RAmarl', 'RAcast', 'RAcaseal'], FO: ['FOmarl', 'FOmar', 'FOnewm', 'FOnewearl'] };
  const NICKNAMES = { HUmar:'废柴', HUnewearl:'花瓶', HUcast:'旦那', HUcaseal:'女忍', RAmar:'军哥', RAmarl:'军嫂', RAcast:'坦克', RAcaseal:'女仆', FOmar:'农夫', FOmarl:'人妻', FOnewm:'猴子', FOnewearl:'萝莉' };
  const state = {
    classId: 'RAcast', talentsEnabled: true,
    pointsEnabled: { atp: false, dfp: false, ata: false, mst: false, evp: false, lck: false },
    materials: { atp: 0, dfp: 0, mst: 0, evp: 0, lck: 0 },
    mag: { atp: 0, dfp: 0, mst: 0, ata: 0 },
    units: Array(4).fill(''),
  };
  let data = null, dataPromise = null, root = null, language = 'cn';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const tr = (cn, en) => language === 'cn' ? cn : en;
  const label = stat => LABELS[stat][language === 'cn' ? 1 : 0];
  const fmt = value => Number(value).toLocaleString(language === 'cn' ? 'zh-CN' : 'en-US', { maximumFractionDigits: 1 });

  async function loadData() {
    if (data) return data;
    if (!dataPromise) dataPromise = fetch('stats.json').then(response => {
      if (!response.ok) throw new Error(`stats.json unavailable (${response.status})`);
      return response.json();
    }).then(value => {
      if (!Array.isArray(value.classes) || value.classes.length !== 12) throw new Error('stats.json must contain all 12 classes');
      data = value;
      return data;
    }).catch(error => { dataPromise = null; throw error; });
    return dataPromise;
  }

  function maxMaterials(stat) {
    if (!statAvailable(stat)) return 0;
    return Number(data.rules.materialMax?.[stat]) || 0;
  }

  function statAvailable(stat) {
    const character = data.classes.find(entry => entry.id === state.classId);
    return character?.caps[stat] > 0;
  }

  function maxMag(stat) {
    const others = MAG.filter(([, key]) => key !== stat).reduce((sum, [, key]) => sum + state.mag[key], 0);
    return Math.max(0, data.rules.magTotal - others);
  }

  function slider(kind, stat, value, max, id) {
    const key = `${kind}.${stat}`;
    return `<div class="stats-slider"><input type="range" min="0" max="${max}" value="${value}" data-adjust="${key}" aria-label="${esc(label(stat))} slider"><input id="${id}" type="number" min="0" max="${max}" step="1" value="${value}" data-adjust="${key}" aria-label="${esc(label(stat))}"></div>`;
  }

  function classOptions() {
    return ['HU', 'RA', 'FO'].map(group => `<optgroup label="${GROUPS[group][language === 'cn' ? 0 : 1]}">${CLASS_ORDER[group].map(id => data.classes.find(entry => entry.id === id)).filter(Boolean).map(entry => `<option value="${entry.id}" ${entry.id === state.classId ? 'selected' : ''}>${entry.id} · ${language === 'cn' ? NICKNAMES[entry.id] : GROUPS[entry.type][1]}</option>`).join('')}</optgroup>`).join('');
  }

  function pluginOptions(slot) {
    const selected = state.units[slot];
    return `<option value="">${tr('空槽', 'Empty slot')}</option>${data.plugins.filter(plugin => Object.entries(effectivePluginStats(plugin)).some(([, value]) => value !== 0)).map(plugin => {
      const bonus = Object.entries(effectivePluginStats(plugin)).filter(([, value]) => value !== 0).map(([stat, value]) => `${stat.toUpperCase()} ${value > 0 ? '+' : ''}${value}`).join(' · ');
      const condition = language === 'cn' ? plugin.conditionZh : plugin.conditionEn;
      return `<option value="${esc(plugin.id)}" ${plugin.id === selected ? 'selected' : ''} title="${esc(condition || '')}">${esc(language === 'cn' ? plugin.nameZh : plugin.name)} · ${esc(bonus)}${condition ? ` (${tr('条件', 'conditional')})` : ''}</option>`;
    }).join('')}`;
  }

  function effectivePluginStats(plugin) {
    const values = { ...plugin.stats };
    if (!statAvailable('mst')) values.mst = 0;
    return values;
  }

  function equipmentBonuses() {
    const totals = Object.fromEntries(STATS.map(stat => [stat, 0]));
    const byId = new Map(data.plugins.map(plugin => [plugin.id, plugin]));
    for (const id of state.units) {
      const plugin = byId.get(id);
      if (!plugin) continue;
      const bonuses = effectivePluginStats(plugin);
      for (const stat of STATS) totals[stat] += Number(bonuses[stat]) || 0;
    }
    return totals;
  }

  function render(rootNode, nextLanguage = 'cn') {
    root = rootNode;
    language = nextLanguage === 'cn' ? 'cn' : 'en';
    if (data) { renderPage(); return; }
    root.innerHTML = `<div class="empty">${tr('正在读取能力数据…', 'Loading stat data…')}</div>`;
    loadData().then(renderPage).catch(error => {
      root.innerHTML = `<div class="empty">${tr('能力数据读取失败，请确认 stats.json 位于页面目录。', 'Could not load stats.json from the page directory.')}</div>`;
      console.error(error);
    });
  }

  function renderPage() {
    const classControl = `<label class="stats-compact-field">${tr('职业', 'Class')}<select data-config="classId">${classOptions()}</select></label>`;
    const talentControl = `<label class="stats-talent-toggle"><input type="checkbox" data-config="talents" ${state.talentsEnabled ? 'checked' : ''}><span>${tr('启用三级技能树', 'Enable Lv. 3 talents')}</span></label>`;
    const materials = MATERIALS.map(stat => `<label class="stats-adjust-item" data-material-row="${stat}"><span>${tr(({ atp:'攻击药',dfp:'防御药',mst:'精神药',evp:'回避药',lck:'幸运药' })[stat], ({ atp:'Power',dfp:'Defense',mst:'Mind',evp:'Evade',lck:'Luck' })[stat])}</span>${slider('materials', stat, state.materials[stat], maxMaterials(stat), `mat-${stat}`)}</label>`).join('');
    const rebirthPoints = REBIRTH_STATS.map(stat => `<label class="stats-point-toggle stats-point-toggle--${stat}" data-point-row="${stat}"><input type="checkbox" data-point="${stat}" ${state.pointsEnabled[stat] ? 'checked' : ''}><span>${tr(({ atp:'转生攻击',dfp:'转生防御',ata:'转生命中',mst:'转生精神',evp:'转生回避',lck:'转生运气' })[stat], ({ atp:'Rebirth Attack',dfp:'Rebirth Defense',ata:'Rebirth Accuracy',mst:'Rebirth Mind',evp:'Rebirth Evasion',lck:'Rebirth Luck' })[stat])}</span><small>+${fmt(data.rules.pointsMax[stat])}</small></label>`).join('');
    const magControls = MAG.map(([key, stat, name]) => `<label class="stats-adjust-item"><span>${name}</span>${slider('mag', stat, state.mag[stat], maxMag(stat), `mag-${key}`)}</label>`).join('');
    const gearControls = state.units.map((id, slot) => `<label class="stats-gear-item"><span>${tr(`插件槽 ${slot + 1}`, `Unit slot ${slot + 1}`)}</span><select data-plugin="${slot}" aria-label="${tr(`插件槽 ${slot + 1}`, `Unit slot ${slot + 1}`)}">${pluginOptions(slot)}</select></label>`).join('');

    root.innerHTML = `<section class="stats-calculator">
      <header class="stats-topbar"><div class="stats-global-controls">${classControl}${talentControl}<div class="stats-point-controls" role="group" aria-label="${tr('转生点数分配（共 1800 点）', 'Rebirth point allocation (1,800 total)')}">${rebirthPoints}</div></div></header>
      <div class="stats-same-screen">
        <section class="stats-panel stats-result-panel"><header><strong>${tr('六项属性（200级）', 'Stats (Level 200)')}</strong><small>${tr('插件加成已计入当前值与差值', 'Unit bonuses are included in the current value and gap')}</small></header><div class="stats-table-wrap"><table class="stats-table"><colgroup><col class="stats-label-column">${STATS.map(() => '<col class="stats-value-column">').join('')}</colgroup><thead><tr><th></th>${STATS.map(stat => `<th>${stat}<small>${label(stat)}</small></th>`).join('')}</tr></thead><tbody id="stats-rows"></tbody></table></div></section>
        <section class="stats-panel stats-material-panel"><header><div class="stats-card-title"><strong>${tr('常规能力药', 'Materials')}</strong><small id="mat-total"></small></div><button type="button" class="stats-clear" data-clear="materials">${tr('清零', 'Clear')}</button></header><div class="stats-adjust-list">${materials}</div></section>
        <section class="stats-panel stats-mag-panel"><header><div class="stats-card-title"><strong>MAG</strong><small id="mag-total"></small></div><button type="button" class="stats-clear" data-clear="mag">${tr('清零', 'Clear')}</button></header><div class="stats-adjust-list">${magControls}</div></section>
        <section class="stats-panel stats-gear-panel"><header><strong>${tr('插件加成', 'Unit bonuses')}</strong><button type="button" class="stats-clear" data-clear="gear">${tr('清空', 'Clear')}</button></header><div class="stats-gear-grid">${gearControls}</div></section>
      </div>
      <details class="stats-notes"><summary>${tr('公式与资料说明', 'Formula and data notes')}</summary><ul>${data.notes.map((note, index) => `<li>${esc(language === 'cn' ? note : (data.notesEn?.[index] || note))}</li>`).join('')}</ul><p>${esc(language === 'cn' ? '属性上限 = 原始 0 转职业上限 + 三级技能树上限加成 + 已勾选属性的最高转生点数 + 固定的满额材料上限加成。吃药数量只影响当前属性，不改变上限；每个转生点数开关代表该属性已满点。' : data.formula.cap)}</p></details><p class="stats-message" id="stats-message" aria-live="polite"></p>
    </section>`;
    root.oninput = handleInput;
    root.onchange = handleChange;
    root.onclick = handleClick;
    update();
  }

  function normalizeMaterials() {
    MATERIALS.forEach(stat => { state.materials[stat] = statAvailable(stat) ? CALC.clamp(Math.trunc(state.materials[stat]), 0, maxMaterials(stat)) : 0; });
  }

  function update() {
    if (!root?.querySelector('#stats-rows')) return;
    const character = data.classes.find(entry => entry.id === state.classId);
    const hideMstAdjustments = !(character?.caps.mst > 0);
    root.querySelector('[data-material-row="mst"]').hidden = hideMstAdjustments;
    root.querySelector('[data-point-row="mst"]').hidden = hideMstAdjustments;
    root.querySelector('[data-config="classId"]').value = state.classId;
    root.querySelector('[data-config="talents"]').checked = state.talentsEnabled;
    root.querySelectorAll('[data-point]').forEach(input => { input.checked = state.pointsEnabled[input.dataset.point]; });
    root.querySelectorAll('[data-adjust]').forEach(input => {
      const [kind, stat] = input.dataset.adjust.split('.');
      input.value = state[kind][stat];
      input.max = kind === 'materials' ? maxMaterials(stat) : maxMag(stat);
    });
    root.querySelectorAll('[data-plugin]').forEach(select => {
      const slot = Number(select.dataset.plugin);
      const valid = new Set(data.plugins.filter(plugin => Object.entries(effectivePluginStats(plugin)).some(([, value]) => value !== 0)).map(plugin => plugin.id));
      if (state.units[slot] && !valid.has(state.units[slot])) state.units[slot] = '';
      select.innerHTML = pluginOptions(slot);
    });
    const availableMaterials = MATERIALS.filter(stat => statAvailable(stat));
    const materialTotal = availableMaterials.reduce((sum, stat) => sum + state.materials[stat], 0);
    const materialCap = availableMaterials.reduce((sum, stat) => sum + maxMaterials(stat), 0);
    const totalText = `${fmt(materialTotal)} / ${fmt(materialCap)} ${tr('颗常规药', 'materials')}`;
    root.querySelector('#mat-total').textContent = totalText;
    root.querySelector('#mag-total').textContent = `${MAG.reduce((sum, [, stat]) => sum + state.mag[stat], 0)} / ${data.rules.magTotal} Lv.`;

    const result = CALC.calculate(data, { ...state, equipment: equipmentBonuses() });
    root.querySelector('#stats-rows').innerHTML = [
      `<tr><th>${tr('上限', 'Cap')}</th>${STATS.map(stat => `<td class="stats-cap">${fmt(result.stats[stat].maximum)}<small>${tr('（最大值）', '(Max)')}</small></td>`).join('')}</tr>`,
      `<tr><th>${tr('差值', 'Gap')}</th>${STATS.map(stat => { const value=result.stats[stat],gap=value.gap;const message=value.wasted>0?`${tr('溢出', 'Overflow')} ${fmt(value.wasted)}`:gap===0?tr('已满', 'Full'):`${tr('还差', 'Missing')} ${fmt(gap)}`;return `<td class="${value.wasted>0?'stats-overflow':gap===0?'stats-full':'stats-gap'}">${message}</td>`; }).join('')}</tr>`,
      `<tr><th>${tr('基础（调整值）', 'Base (adjusted)')}</th>${STATS.map(stat => { const value=result.stats[stat];return `<td class="stats-current">${fmt(value.final)}<small class="stats-breakdown">(${fmt(value.basePanel)} ${value.adjustmentPanel<0?'−':'+'} ${fmt(Math.abs(value.adjustmentPanel))})</small></td>`; }).join('')}</tr>`,
    ].join('');
    root.querySelector('.stats-result-panel header small').textContent = `${state.classId} · ${tr(character.zh, GROUPS[character.type][1])}`;
  }

  function handleInput(event) {
    const target = event.target;
    if (target.matches('[data-adjust]')) {
      const [kind, stat] = target.dataset.adjust.split('.');
      if (target.value === '') return;
      const max = kind === 'materials' ? maxMaterials(stat) : maxMag(stat);
      state[kind][stat] = CALC.clamp(Math.trunc(Number(target.value) || 0), 0, max);
      update();
    }
  }

  function handleChange(event) {
    const target = event.target;
    if (target.matches('[data-config="classId"]')) {
      state.classId = target.value;
      const unavailableMaterials = MATERIALS.filter(stat => !statAvailable(stat) && state.materials[stat] > 0);
      unavailableMaterials.forEach(stat => { state.materials[stat] = 0; });
      normalizeMaterials();
      root.querySelector('#stats-message').textContent = unavailableMaterials.length
        ? tr('该职业的白字精神上限为 0，精神药已清除；仅保留 MIND MAG。', 'This class has a 0 white MST cap. Mind Materials were cleared; only MIND MAG remains.')
        : '';
    }
    else if (target.matches('[data-config="talents"]')) state.talentsEnabled = target.checked;
    else if (target.matches('[data-point]')) state.pointsEnabled[target.dataset.point] = target.checked;
    else if (target.matches('[data-plugin]')) state.units[Number(target.dataset.plugin)] = target.value;
    else if (target.matches('[data-adjust]') && target.type === 'number' && target.value === '') {
      const [kind, stat] = target.dataset.adjust.split('.');
      state[kind][stat] = 0;
    } else return;
    update();
  }

  function handleClick(event) {
    const button = event.target.closest('[data-clear]');
    if (!button) return;
    if (button.dataset.clear === 'materials') MATERIALS.forEach(stat => { state.materials[stat] = 0; });
    else if (button.dataset.clear === 'mag') MAG.forEach(([, stat]) => { state.mag[stat] = 0; });
    else if (button.dataset.clear === 'gear') state.units = Array(4).fill('');
    root.querySelector('#stats-message').textContent = '';
    update();
  }

  window.StatsPage = Object.freeze({ render });
})();
