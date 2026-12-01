(() => {
  'use strict';

  const STATS = ['atp', 'dfp', 'mst', 'ata', 'evp', 'lck'];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;

  function capOf(data, character, stat, rebirth, talentsEnabled) {
    const rules = data.rules;
    const base = character.caps[stat];
    if (!Number.isFinite(base)) return null;
    if (base <= 0) return 0;
    const rebirthCap = Math.floor(base * (100 + rules.rebirthPct * clamp(number(rebirth), 0, rules.rebirthMax)) / 100);
    const talentLevel = talentsEnabled && stat !== 'lck' ? rules.talentMax : 0;
    return rebirthCap + talentLevel * number(rules.talentCap[stat]);
  }

  function panelValue(character, stat, roleValue) {
    if (stat === 'ata') return Math.floor((roleValue + character.unarmedAta) / 10);
    if (stat === 'atp') return roleValue + character.unarmedAtpMax;
    return roleValue;
  }

  function calculate(data, input) {
    const character = data.classes.find(entry => entry.id === input.classId) || data.classes[0];
    const result = {};
    for (const stat of STATS) {
      const base = character.base200[stat];
      const hasWhiteCap = character.caps[stat] > 0;
      const material = stat === 'ata' || !hasWhiteCap ? 0 : number(input.materials?.[stat]) * data.rules.materialGain;
      const mag = number(input.mag?.[stat]) * number(data.rules.mag[stat]);
      const cappedMag = hasWhiteCap ? mag : 0;
      const postCapMag = hasWhiteCap ? 0 : mag;
      const talent = input.talentsEnabled && hasWhiteCap ? number(data.rules.talentBase[stat]?.[data.rules.talentMax]) : 0;
      const raw = base + material + cappedMag + talent;
      const cap = capOf(data, character, stat, input.rebirth, input.talentsEnabled);
      const white = clamp(raw, 0, cap);
      const current = panelValue(character, stat, white);
      const maximum = panelValue(character, stat, cap);
      const potential = panelValue(character, stat, raw);
      const basePanel = panelValue(character, stat, base);
      const gear = number(input.equipment?.[stat]);
      const final = current + postCapMag + gear;
      const adjustmentPanel = final - basePanel;
      const whiteOverflow = Math.max(0, potential - maximum);
      const gearOverflow = Math.max(0, final - maximum);
      result[stat] = {
        base, material, mag, talent, raw, cap, white, current, maximum, potential, basePanel, adjustmentPanel,
        gap: Math.max(0, maximum - final), wasted: whiteOverflow + gearOverflow,
        whiteOverflow, gearOverflow,
        postCapMag, gear, final,
      };
    }
    return { classId: character.id, rebirth: clamp(number(input.rebirth), 0, data.rules.rebirthMax), stats: result };
  }

  window.StatsCalculator = Object.freeze({ STATS, clamp, capOf, panelValue, calculate });
})();
