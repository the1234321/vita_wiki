(() => {
  'use strict';

  const STATS = ['atp', 'dfp', 'mst', 'ata', 'evp', 'lck'];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;

  function capOf(data, character, stat, talentsEnabled, pointsEnabled) {
    const rules = data.rules;
    const base = character.caps[stat];
    if (!Number.isFinite(base)) return null;
    const unitScale = stat === 'ata' ? 10 : 1;
    const talentLevel = base > 0 && talentsEnabled && stat !== 'lck' ? rules.talentMax : 0;
    const talentCap = talentLevel * number(rules.talentCap[stat]);
    const rebirthPoints = base > 0 && pointsEnabled?.[stat] ? number(rules.pointsMax?.[stat]) * number(rules.pointYield) * unitScale : 0;
    // Material allowance contributes a fixed potential bonus to the cap.
    // The amount actually allocated changes the current white stat, never its cap.
    const materialCap = base > 0 && stat !== 'ata' ? number(rules.materialMax?.[stat]) * number(rules.materialGain) : 0;
    return Math.max(0, base) + talentCap + rebirthPoints + materialCap;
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
      const pointScale = stat === 'ata' ? 10 : 1;
      const rebirthPoints = character.caps[stat] > 0 && input.pointsEnabled?.[stat] ? number(data.rules.pointsMax?.[stat]) * number(data.rules.pointYield) * pointScale : 0;
      const hasWhiteCap = character.caps[stat] > 0;
      const material = character.caps[stat] <= 0 || stat === 'ata' ? 0 : Math.min(Math.max(0, number(input.materials?.[stat])), number(data.rules.materialMax?.[stat])) * data.rules.materialGain;
      const mag = number(input.mag?.[stat]) * number(data.rules.mag[stat]);
      const cappedMag = hasWhiteCap ? mag : 0;
      const postCapMag = hasWhiteCap ? 0 : mag;
      const talent = input.talentsEnabled && character.caps[stat] > 0 ? number(data.rules.talentBase[stat]?.[data.rules.talentMax]) : 0;
      const raw = base + material + cappedMag + talent + rebirthPoints;
      const cap = capOf(data, character, stat, input.talentsEnabled, input.pointsEnabled);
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
        base, material, mag, talent, rebirthPoints, raw, cap, white, current, maximum, potential, basePanel, adjustmentPanel,
        gap: Math.max(0, maximum - final), wasted: whiteOverflow + gearOverflow,
        whiteOverflow, gearOverflow,
        postCapMag, gear, final,
      };
    }
    return { classId: character.id, stats: result };
  }

  window.StatsCalculator = Object.freeze({ STATS, clamp, capOf, panelValue, calculate });
})();
