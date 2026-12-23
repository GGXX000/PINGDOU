const { getColor, nearestPaletteColor, colorDistance } = require('./ported/palette');

function hasAdjustments(adjustments) {
  return adjustments.brightness !== 0 || adjustments.contrast !== 0 || adjustments.saturation !== 0 || adjustments.temperature !== 0 || adjustments.hue !== 0;
}

function adjustCells(cells, adjustments, activePalette) {
  if (!hasAdjustments(adjustments)) return cells.slice();
  const cache = {};
  return cells.map((colorId) => {
    if (!colorId) return null;
    if (cache[colorId]) return cache[colorId];
    const color = getColor(colorId);
    if (!color) return colorId;
    const mapped = nearestPaletteColor(adjustRgb(color.rgb, adjustments), activePalette).id;
    cache[colorId] = mapped;
    return mapped;
  });
}

function adjustRgb(rgb, adjustments) {
  const contrastValue = adjustments.contrast * 2.55;
  const contrastFactor = (259 * (contrastValue + 255)) / (255 * (259 - contrastValue));
  const warmed = [
    clampByte(rgb[0] + adjustments.temperature * 1.35),
    clampByte(rgb[1] + adjustments.temperature * 0.28),
    clampByte(rgb[2] - adjustments.temperature * 1.35)
  ];
  const contrasted = warmed.map((channel) => clampByte(contrastFactor * (channel - 128) + 128 + adjustments.brightness * 2.55));
  const hsl = rgbToHsl(contrasted);
  hsl.h = (hsl.h + adjustments.hue + 360) % 360;
  hsl.s = Math.max(0, Math.min(1, hsl.s * (1 + adjustments.saturation / 100)));
  return hslToRgb(hsl.h, hsl.s, hsl.l);
}

function applyEffect(cells, activePalette, effect) {
  const cache = {};
  let changed = 0;
  const next = cells.map((colorId) => {
    if (!colorId) return null;
    if (cache[colorId]) {
      if (cache[colorId] !== colorId) changed += 1;
      return cache[colorId];
    }
    const color = getColor(colorId);
    if (!color) return colorId;
    const mapped = nearestPaletteColor(effectRgb(color.rgb, effect), activePalette).id;
    cache[colorId] = mapped;
    if (mapped !== colorId) changed += 1;
    return mapped;
  });
  return { cells: next, changed };
}

function effectRgb(rgb, effect) {
  const luminance = clampByte(rgbLuminance(rgb));
  if (effect === 'invert') return [255 - rgb[0], 255 - rgb[1], 255 - rgb[2]];
  if (effect === 'blackWhite') {
    const value = luminance >= 150 ? 255 : 0;
    return [value, value, value];
  }
  return [luminance, luminance, luminance];
}

function mergeCloseColors(cells, activePalette, strength) {
  const stats = collectColorStats(cells, activePalette);
  if (stats.length < 2) return { cells: cells.slice(), changed: 0 };
  const level = Math.max(1, Math.min(4, Math.round(strength)));
  const replacements = {};
  [...stats].sort((a, b) => a.count - b.count).forEach((source) => {
    const target = stats
      .filter((candidate) => candidate.id !== source.id && candidate.count >= source.count)
      .map((candidate) => ({ candidate, distance: colorDistance(source.color.rgb, candidate.color.rgb) }))
      .filter((item) => areColorsClose(source.color, item.candidate.color, level))
      .sort((a, b) => (a.distance - Math.min(18, Math.log2(a.candidate.count + 1) * 2.2)) - (b.distance - Math.min(18, Math.log2(b.candidate.count + 1) * 2.2)))[0]?.candidate;
    if (target) replacements[source.id] = replacements[target.id] || target.id;
  });
  let changed = 0;
  const next = cells.map((colorId) => {
    if (!colorId || !replacements[colorId] || replacements[colorId] === colorId) return colorId;
    changed += 1;
    return replacements[colorId];
  });
  return { cells: next, changed };
}

function areColorsClose(from, to, strength) {
  const fromChroma = rgbChroma(from.rgb);
  const toChroma = rgbChroma(to.rgb);
  const fromLum = rgbLuminance(from.rgb);
  const toLum = rgbLuminance(to.rgb);
  const fromHsl = rgbToHsl(from.rgb);
  const toHsl = rgbToHsl(to.rgb);
  const neutral = fromChroma < 34 && toChroma < 34;
  const vivid = fromChroma > 72 || toChroma > 72;
  const luminanceGap = Math.abs(fromLum - toLum);
  const chromaGap = Math.abs(fromChroma - toChroma);
  const hueGap = Math.min(Math.abs(fromHsl.h - toHsl.h), 360 - Math.abs(fromHsl.h - toHsl.h));
  const distance = colorDistance(from.rgb, to.rgb);
  if (neutral) return distance <= [0, 48, 68, 88, 108][strength] && luminanceGap <= [0, 30, 44, 60, 76][strength];
  if (vivid && hueGap > [0, 12, 18, 28, 38][strength]) return false;
  if (chromaGap > [0, 30, 44, 60, 76][strength]) return false;
  if (luminanceGap > [0, 34, 50, 68, 84][strength]) return false;
  const distanceLimit = vivid ? [0, 34, 50, 66, 82][strength] : [0, 44, 64, 84, 104][strength];
  if (distance <= distanceLimit) return true;
  return hueGap <= [0, 14, 24, 36, 48][strength] && distance <= distanceLimit * 1.18;
}

function limitColors(cells, activePalette, limit) {
  const targetLimit = Math.max(2, Math.min(48, Math.round(limit)));
  const stats = collectColorStats(cells, activePalette);
  if (stats.length <= targetLimit) return { cells: cells.slice(), changed: 0 };
  const kept = selectRepresentatives(stats, targetLimit);
  const keptIds = {};
  kept.forEach((row) => { keptIds[row.id] = true; });
  const keptColors = kept.map((row) => row.color);
  let changed = 0;
  const next = cells.map((colorId) => {
    if (!colorId || keptIds[colorId]) return colorId;
    const color = getColor(colorId);
    if (!color) return colorId;
    const replacement = nearestPaletteColor(color.rgb, keptColors).id;
    if (replacement !== colorId) changed += 1;
    return replacement;
  });
  return { cells: next, changed };
}

function collectColorStats(cells, activePalette) {
  const paletteIds = {};
  activePalette.forEach((color) => { paletteIds[color.id] = true; });
  const counts = {};
  cells.forEach((colorId) => { if (colorId) counts[colorId] = (counts[colorId] || 0) + 1; });
  return Object.keys(counts).map((id) => {
    const color = getColor(id);
    if (!color) return null;
    return { id, color: paletteIds[id] ? color : nearestPaletteColor(color.rgb, activePalette), count: counts[id] };
  }).filter(Boolean).sort((a, b) => b.count - a.count);
}

function selectRepresentatives(stats, limit) {
  const kept = [stats[0]];
  const keptIds = { [stats[0].id]: true };
  while (kept.length < limit) {
    const next = stats.filter((row) => !keptIds[row.id]).map((row) => {
      const nearestDistance = Math.min(...kept.map((item) => colorDistance(row.color.rgb, item.color.rgb)));
      const chroma = rgbChroma(row.color.rgb);
      const luminance = rgbLuminance(row.color.rgb);
      const accentBoost = chroma > 70 || luminance < 42 ? 1.8 : chroma > 45 ? 1.25 : 1;
      return { row, score: Math.sqrt(row.count) * Math.max(0.4, nearestDistance / 18) * accentBoost };
    }).sort((a, b) => b.score - a.score)[0]?.row;
    if (!next) break;
    kept.push(next);
    keptIds[next.id] = true;
  }
  return kept;
}

function rgbChroma(rgb) { return Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]); }
function rgbLuminance(rgb) { return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722; }
function clampByte(value) { return Math.max(0, Math.min(255, Math.round(value))); }

function rgbToHsl(rgb) {
  const red = rgb[0] / 255;
  const green = rgb[1] / 255;
  const blue = rgb[2] / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: lightness };
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue = 0;
  if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return { h: hue * 60, s: saturation, l: lightness };
}

function hslToRgb(hue, saturation, lightness) {
  if (saturation === 0) {
    const value = clampByte(lightness * 255);
    return [value, value, value];
  }
  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const hk = hue / 360;
  const convert = (value) => {
    let t = value;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [clampByte(convert(hk + 1 / 3) * 255), clampByte(convert(hk) * 255), clampByte(convert(hk - 1 / 3) * 255)];
}

module.exports = { hasAdjustments, adjustCells, applyEffect, mergeCloseColors, limitColors };
