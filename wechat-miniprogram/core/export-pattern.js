const { getColor } = require('./ported/palette');
const { summarizeUsage } = require('./ported/usage');

const PRINT_EXPORT_SCALE = 330 / 96;
const MAX_EXPORT_CANVAS_SIDE = 12000;

function cropCells(cells, width, height) {
  const occupied = cells.reduce((result, id, index) => {
    if (id) result.push(index);
    return result;
  }, []);
  if (!occupied.length) return { cells: cells.slice(), width, height };

  const xs = occupied.map((index) => index % width);
  const ys = occupied.map((index) => Math.floor(index / width));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const croppedWidth = maxX - minX + 3;
  const croppedHeight = maxY - minY + 3;
  const cropped = Array.from({ length: croppedWidth * croppedHeight }, () => null);

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      cropped[(y - minY + 1) * croppedWidth + (x - minX + 1)] = cells[y * width + x] || null;
    }
  }
  return { cells: cropped, width: croppedWidth, height: croppedHeight };
}

function createExportLayout(cells, width, height) {
  const project = cropCells(cells, width, height);
  const usageProject = {
    width: project.width,
    height: project.height,
    cells: project.cells,
    settings: { beadsPerPack: 500 },
    layers: [{ includeInUsage: true, cells: project.cells }]
  };
  const usage = summarizeUsage(usageProject);
  const cellSize = Math.max(project.width, project.height) > 100 ? 18 : Math.max(project.width, project.height) > 72 ? 20 : 24;
  const margin = 34;
  const headerHeight = 54;
  const labelBand = 24;
  const gridWidth = project.width * cellSize;
  const gridHeight = project.height * cellSize;
  const chipWidth = 92;
  const chipHeight = 30;
  const chipGap = 8;
  const contentWidth = labelBand + gridWidth + labelBand;
  const chipsPerRow = Math.max(1, Math.floor(contentWidth / (chipWidth + chipGap)));
  const legendRows = Math.max(1, Math.ceil(usage.length / chipsPerRow));
  const legendHeight = legendRows * (chipHeight + chipGap) + 6;
  const logicalWidth = margin * 2 + contentWidth;
  const logicalHeight = margin + headerHeight + labelBand + gridHeight + labelBand + 24 + legendHeight + margin;
  const sideLimit = Math.min(MAX_EXPORT_CANVAS_SIDE / logicalWidth, MAX_EXPORT_CANVAS_SIDE / logicalHeight);
  const scale = Math.max(2, Math.min(PRINT_EXPORT_SCALE, sideLimit));

  return {
    project,
    usage,
    cellSize,
    margin,
    labelBand,
    gridWidth,
    gridHeight,
    contentWidth,
    chipWidth,
    chipHeight,
    chipGap,
    logicalWidth,
    logicalHeight,
    pixelWidth: Math.ceil(logicalWidth * scale),
    pixelHeight: Math.ceil(logicalHeight * scale),
    scale,
    gridLeft: margin + labelBand,
    gridTop: margin + headerHeight + labelBand
  };
}

function drawExportCanvas(canvasId, layout, options, done) {
  const context = wx.createCanvasContext(canvasId);
  const { project, usage } = layout;
  const { margin, labelBand, cellSize, gridWidth, gridHeight, gridLeft, gridTop } = layout;
  const showColorCodes = options.showColorCodes !== false;
  const showGuideLines = options.showGuideLines !== false;

  context.setFillStyle('#ffffff');
  context.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);
  context.setFillStyle('#111827');
  context.setFontSize(26);
  context.setTextAlign('left');
  context.fillText(`拼豆图纸 [${project.width}×${project.height}/${usage.length}色/${project.cells.filter(Boolean).length}颗]`, margin, margin + 22);
  context.setFillStyle('#6b7280');
  context.setFontSize(12);
  context.fillText('PINGDOU MOBILE PATTERN', margin, margin + 43);

  drawCoordinateBands(context, project.width, project.height, gridLeft, gridTop, labelBand, cellSize);
  for (let y = 0; y < project.height; y += 1) {
    for (let x = 0; x < project.width; x += 1) {
      const left = gridLeft + x * cellSize;
      const top = gridTop + y * cellSize;
      const color = getColor(project.cells[y * project.width + x]);
      context.setFillStyle(color ? color.hex : '#ffffff');
      context.fillRect(left, top, cellSize, cellSize);
      if (showColorCodes && color && cellSize >= 18) {
        context.setFillStyle(luminance(color.rgb) < 130 ? '#ffffff' : '#111827');
        context.setFontSize(Math.max(8, Math.floor(cellSize * 0.38)));
        context.setTextAlign('center');
        context.fillText(color.primaryCode, left + cellSize / 2, top + cellSize / 2 + 4);
      }
      context.setStrokeStyle('rgba(107, 114, 128, 0.46)');
      context.setLineWidth(0.55);
      context.strokeRect(left, top, cellSize, cellSize);
    }
  }

  if (showGuideLines) drawGuideLines(context, project.width, project.height, gridLeft, gridTop, cellSize);
  context.setStrokeStyle('#111827');
  context.setLineWidth(1.4);
  context.strokeRect(gridLeft, gridTop, gridWidth, gridHeight);
  drawUsageLegend(context, usage, margin + labelBand, gridTop + gridHeight + labelBand + 24, layout);
  context.draw(false, done);
}

function drawCoordinateBands(context, width, height, gridLeft, gridTop, labelBand, cellSize) {
  context.setFillStyle('#eef2f6');
  context.setStrokeStyle('#d1d8e0');
  context.setLineWidth(0.7);
  context.setFontSize(Math.max(9, Math.min(12, cellSize * 0.44)));
  context.setTextAlign('center');
  for (let x = 0; x < width; x += 1) {
    const left = gridLeft + x * cellSize;
    context.fillRect(left, gridTop - labelBand, cellSize, labelBand);
    context.strokeRect(left, gridTop - labelBand, cellSize, labelBand);
    context.fillRect(left, gridTop + height * cellSize, cellSize, labelBand);
    context.strokeRect(left, gridTop + height * cellSize, cellSize, labelBand);
    context.setFillStyle('#374151');
    context.fillText(String(x + 1), left + cellSize / 2, gridTop - 8);
    context.fillText(String(x + 1), left + cellSize / 2, gridTop + height * cellSize + 16);
    context.setFillStyle('#eef2f6');
  }
  for (let y = 0; y < height; y += 1) {
    const top = gridTop + y * cellSize;
    context.fillRect(gridLeft - labelBand, top, labelBand, cellSize);
    context.strokeRect(gridLeft - labelBand, top, labelBand, cellSize);
    context.fillRect(gridLeft + width * cellSize, top, labelBand, cellSize);
    context.strokeRect(gridLeft + width * cellSize, top, labelBand, cellSize);
    context.setFillStyle('#374151');
    context.fillText(String(y + 1), gridLeft - labelBand / 2, top + cellSize / 2 + 4);
    context.fillText(String(y + 1), gridLeft + width * cellSize + labelBand / 2, top + cellSize / 2 + 4);
    context.setFillStyle('#eef2f6');
  }
}

function drawGuideLines(context, width, height, gridLeft, gridTop, cellSize) {
  context.setStrokeStyle('rgba(224, 82, 91, 0.68)');
  context.setLineWidth(1.35);
  for (let x = 5; x < width; x += 5) {
    if (typeof context.setLineDash === 'function') context.setLineDash(x % 10 === 0 ? [] : [3, 4]);
    context.beginPath();
    context.moveTo(gridLeft + x * cellSize, gridTop);
    context.lineTo(gridLeft + x * cellSize, gridTop + height * cellSize);
    context.stroke();
  }
  for (let y = 5; y < height; y += 5) {
    if (typeof context.setLineDash === 'function') context.setLineDash(y % 10 === 0 ? [] : [3, 4]);
    context.beginPath();
    context.moveTo(gridLeft, gridTop + y * cellSize);
    context.lineTo(gridLeft + width * cellSize, gridTop + y * cellSize);
    context.stroke();
  }
  if (typeof context.setLineDash === 'function') context.setLineDash([]);
}

function drawUsageLegend(context, usage, left, top, layout) {
  const { chipWidth, chipHeight, chipGap, contentWidth } = layout;
  const chipsPerRow = Math.max(1, Math.floor(contentWidth / (chipWidth + chipGap)));
  usage.forEach((row, index) => {
    const column = index % chipsPerRow;
    const rowIndex = Math.floor(index / chipsPerRow);
    const chipLeft = left + column * (chipWidth + chipGap);
    const chipTop = top + rowIndex * (chipHeight + chipGap);
    context.setFillStyle('#ffffff');
    context.setStrokeStyle('#cbd5e1');
    context.setLineWidth(1);
    roundedRect(context, chipLeft, chipTop, chipWidth, chipHeight, 5);
    context.fill();
    context.stroke();
    context.setFillStyle(row.color.hex);
    roundedRect(context, chipLeft + 4, chipTop + 4, 34, chipHeight - 8, 4);
    context.fill();
    context.setFillStyle(luminance(row.color.rgb) < 130 ? '#ffffff' : '#111827');
    context.setFontSize(12);
    context.setTextAlign('center');
    context.fillText(row.color.primaryCode, chipLeft + 21, chipTop + 20);
    context.setFillStyle('#111827');
    context.setFontSize(14);
    context.setTextAlign('right');
    context.fillText(String(row.count), chipLeft + chipWidth - 8, chipTop + 20);
  });
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function luminance(rgb) {
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

module.exports = { createExportLayout, drawExportCanvas };
