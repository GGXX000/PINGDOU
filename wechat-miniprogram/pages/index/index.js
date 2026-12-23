const { basicPalette, completePalette, getColor } = require('../../core/ported/palette');
const { summarizeUsage } = require('../../core/ported/usage');
const { imagePathToBeads } = require('../../core/mini-runtime');
const { adjustCells, applyEffect, mergeCloseColors, limitColors } = require('../../core/adjustments');
const { createExportLayout, drawExportCanvas } = require('../../core/export-pattern');

const STORAGE_KEY = 'pingdou-wechat-draft-v3';
const DEFAULT_ADJUSTMENTS = { brightness: 0, contrast: 0, saturation: 0, temperature: 0, hue: 0 };

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

Page({
  data: {
    paletteMode: 'basic',
    paletteGroups: [{ id: 'all', label: '全部' }],
    // Render one compact color group on startup. The full palette remains
    // available through the "全部" chip, but delaying 221 swatches keeps the
    // WeChat simulator responsive during the first page mount.
    paletteGroup: 'A',
    visiblePalette: basicPalette.filter((color) => color.group === 'A'),
    selectedColorId: 'mard-f4',
    selectedColor: getColor('mard-f4'),
    boardWidth: 52,
    boardHeight: 52,
    maxColors: 24,
    tolerance: 32,
    generationStyle: 'cartoon',
    backgroundMode: 'keep',
    canvasWidth: 320,
    canvasHeight: 320,
    boardView: 'pattern',
    beadDisplayMode: 'square',
    exportCanvasWidth: 1,
    exportCanvasHeight: 1,
    isExporting: false,
    // Do not allocate a full empty board before the user uploads an image.
    // The board is created by the generation result, which keeps first mount
    // small in the WeChat simulator.
    boardCells: [],
    sourcePath: '',
    sourceLabel: '上传一张图片，生成你的拼豆图纸',
    sourceSize: '',
    hasPattern: false,
    isGenerating: false,
    activePanel: 'palette',
    adjustmentItems: [
      { key: 'brightness', label: '亮度', min: -50, max: 50, step: 1, unit: '%' },
      { key: 'contrast', label: '对比度', min: -50, max: 50, step: 1, unit: '%' },
      { key: 'saturation', label: '饱和度', min: -50, max: 50, step: 1, unit: '%' },
      { key: 'temperature', label: '色温', min: -50, max: 50, step: 1, unit: '%' },
      { key: 'hue', label: '色相', min: -180, max: 180, step: 5, unit: '°' }
    ],
    adjustments: DEFAULT_ADJUSTMENTS,
    cleanupStrength: 2,
    colorLimit: 16,
    stats: { total: 0, colors: 0, packs: 0, rows: [] },
    notice: '先上传图片，图纸会在本地生成'
  },

  onLoad() {
    this._ready = false;
    this._rect = null;
    this._sourceInfo = null;
    this._adjustmentBaseCells = null;
    this._generationToken = 0;
    const info = wx.getSystemInfoSync();
    const canvasWidth = clamp(Math.floor(info.windowWidth - 48), 260, 420);
    // Keep the first mount lightweight. A saved draft can still be written by
    // the user, but it is not rendered automatically during simulator boot.
    // This avoids replaying a large canvas before the page is interactive.
    this.setData({ canvasWidth, canvasHeight: canvasWidth });
    this.refreshPaletteGroups();
  },

  onReady() {
    this._ready = true;
    if (this.data.hasPattern) this.refreshCanvasRect();
    // Avoid blocking the simulator during the first render. The canvas is
    // drawn after generation, when there is an actual pattern to display.
    setTimeout(() => {
      if (this.data.hasPattern) this.drawBoard();
    }, 30);
  },

  refreshCanvasRect() {
    wx.createSelectorQuery().in(this).select('#boardCanvas').boundingClientRect((rect) => {
      this._rect = rect;
    }).exec();
  },

  activePalette() {
    return this.data.paletteMode === 'basic' ? basicPalette : completePalette;
  },

  refreshPaletteGroups() {
    const groups = [{ id: 'all', label: '全部' }];
    const seen = {};
    this.activePalette().forEach((color) => {
      if (seen[color.group]) return;
      seen[color.group] = true;
      groups.push({ id: color.group, label: color.group });
    });
    const currentPalette = this.activePalette();
    const selected = currentPalette.some((color) => color.id === this.data.selectedColorId) ? this.data.selectedColorId : currentPalette[0].id;
    const visiblePalette = this.data.paletteGroup === 'all' ? currentPalette : currentPalette.filter((color) => color.group === this.data.paletteGroup);
    this.setData({ paletteGroups: groups, visiblePalette, selectedColorId: selected, selectedColor: getColor(selected) });
  },

  onPaletteModeChange(event) {
    const paletteMode = event.currentTarget.dataset.mode;
    this.setData({ paletteMode, paletteGroup: 'A' }, () => {
      this.refreshPaletteGroups();
      if (this.data.sourcePath) this.generateFromImage(false);
    });
  },

  onPaletteGroupChange(event) {
    const paletteGroup = event.currentTarget.dataset.group;
    const currentPalette = this.activePalette();
    const visiblePalette = paletteGroup === 'all' ? currentPalette : currentPalette.filter((color) => color.group === paletteGroup);
    this.setData({ paletteGroup, visiblePalette });
  },

  selectPaletteColor(event) {
    const id = event.currentTarget.dataset.id;
    const color = getColor(id);
    this.setData({ selectedColorId: id, selectedColor: color });
  },

  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (result) => {
        const file = result.tempFiles && result.tempFiles[0];
        if (!file || !file.tempFilePath) return;
        wx.getImageInfo({
          src: file.tempFilePath,
          success: (info) => {
            const sourceWidth = Math.min(info.width, 720);
            const sourceHeight = Math.max(1, Math.round((info.height / info.width) * sourceWidth));
            this._sourceInfo = { width: sourceWidth, height: sourceHeight };
            this._sourcePath = file.tempFilePath;
            this.setData({
              sourcePath: file.tempFilePath,
              sourceSize: `${info.width} × ${info.height}`,
              sourceLabel: file.tempFilePath.split('/').pop() || '已选择图片',
              notice: '图片已就绪，点击“生成图纸”开始'
            });
          },
          fail: () => wx.showToast({ title: '图片读取失败', icon: 'none' })
        });
      }
    });
  },

  generateFromImage(showToast = true) {
    if (!this._sourcePath || !this._sourceInfo) {
      this.chooseImage();
      return;
    }
    const token = this._generationToken + 1;
    this._generationToken = token;
    const palette = this.activePalette();
    this.setData({ isGenerating: true, notice: '正在按原算法采样并匹配色卡…' });
    imagePathToBeads(this._sourcePath, this._sourceInfo, {
      width: this.data.boardWidth,
      maxColors: this.data.maxColors,
      palette,
      generationStyle: this.data.generationStyle,
      backgroundMode: this.data.backgroundMode,
      backgroundColor: [255, 255, 255],
      tolerance: this.data.tolerance,
      speckleReduction: 0
    }).then((result) => {
      if (token !== this._generationToken) return;
      this._adjustmentBaseCells = null;
      this.setData({
        boardWidth: result.width,
        boardHeight: result.height,
        boardCells: result.cells,
        hasPattern: result.totalBeads > 0,
        canvasHeight: Math.round(this.data.canvasWidth * result.height / result.width),
        isGenerating: false,
        notice: `已生成 ${result.width} × ${result.height} 图纸 · ${result.totalBeads} 颗 · ${result.colorsUsed} 色`,
        adjustments: DEFAULT_ADJUSTMENTS
      }, () => {
        this.refreshCanvasRect();
        this.updateStats(result.cells);
        this.drawBoard();
        if (showToast) wx.showToast({ title: '图纸生成完成', icon: 'success' });
      });
    }).catch((error) => {
      console.error('[PINGDOU] generateFromImage failed', error);
      this.setData({ isGenerating: false, notice: '生成失败，请重新选择图片或降低图纸宽度' });
      wx.showToast({ title: '图片像素读取失败，请重试', icon: 'none' });
    });
  },

  onWidthChange(event) { this.setData({ boardWidth: Number(event.detail.value) }, () => { if (this.data.sourcePath) this.generateFromImage(false); }); },
  onMaxColorsChange(event) { this.setData({ maxColors: Number(event.detail.value) }, () => { if (this.data.sourcePath) this.generateFromImage(false); }); },
  onToleranceChange(event) { this.setData({ tolerance: Number(event.detail.value) }, () => { if (this.data.sourcePath) this.generateFromImage(false); }); },
  onGenerationStyleChange(event) { this.setData({ generationStyle: event.currentTarget.dataset.style }, () => { if (this.data.sourcePath) this.generateFromImage(false); }); },
  onBackgroundModeChange(event) { this.setData({ backgroundMode: event.currentTarget.dataset.mode }, () => { if (this.data.sourcePath) this.generateFromImage(false); }); },
  switchPanel(event) { this.setData({ activePanel: event.currentTarget.dataset.panel }); },

  switchBoardView(event) {
    const boardView = event.currentTarget.dataset.view;
    this.setData({ boardView }, () => this.drawBoard());
  },

  switchBeadDisplay(event) {
    const beadDisplayMode = event.currentTarget.dataset.shape;
    this.setData({ beadDisplayMode }, () => this.drawBoard());
  },

  updateAdjustment(event) {
    const key = event.currentTarget.dataset.key;
    const value = Number(event.detail.value);
    if (!this._adjustmentBaseCells) this._adjustmentBaseCells = this.data.boardCells.slice();
    const adjustments = { ...this.data.adjustments, [key]: value };
    const next = adjustCells(this._adjustmentBaseCells, adjustments, this.activePalette());
    this.setData({ adjustments, boardCells: next, hasPattern: next.some(Boolean) });
    this.updateStats(next);
    this.drawBoard(next);
  },

  resetAdjustments() {
    if (!this._adjustmentBaseCells) return;
    const restored = this._adjustmentBaseCells.slice();
    this._adjustmentBaseCells = null;
    this.setData({ adjustments: DEFAULT_ADJUSTMENTS, boardCells: restored, hasPattern: restored.some(Boolean) }, () => {
      this.updateStats(restored);
      this.drawBoard();
    });
  },

  applyEffect(event) {
    const effect = event.currentTarget.dataset.effect;
    const result = applyEffect(this.data.boardCells, this.activePalette(), effect);
    this.commitTransformedCells(result.cells, result.changed, effect === 'invert' ? '反色' : effect === 'grayscale' ? '灰阶' : '黑白');
  },

  onCleanupStrengthChange(event) { this.setData({ cleanupStrength: Number(event.detail.value) }); },
  applyCleanup() {
    const result = mergeCloseColors(this.data.boardCells, this.activePalette(), this.data.cleanupStrength);
    this.commitTransformedCells(result.cells, result.changed, '整理相近颜色');
  },
  onColorLimitChange(event) { this.setData({ colorLimit: Number(event.detail.value) }); },
  applyColorLimit() {
    const result = limitColors(this.data.boardCells, this.activePalette(), this.data.colorLimit);
    this.commitTransformedCells(result.cells, result.changed, `限制到 ${this.data.colorLimit} 色`);
  },

  commitTransformedCells(cells, changed, label) {
    this._adjustmentBaseCells = null;
    this.setData({ boardCells: cells, hasPattern: cells.some(Boolean), adjustments: DEFAULT_ADJUSTMENTS, notice: `${label}：影响 ${changed} 颗拼豆` }, () => {
      this.updateStats(cells);
      this.drawBoard();
    });
  },

  updateStats(cells) {
    const project = { width: this.data.boardWidth, height: this.data.boardHeight, cells, settings: { beadsPerPack: 500 }, layers: [{ includeInUsage: true, cells }] };
    const rows = summarizeUsage(project);
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    const preparedRows = rows.slice(0, 12).map((row) => {
      const barWidth = total > 0 ? Math.max(2, Math.round((row.count / total) * 100)) : 0;
      return {
        ...row,
        beadStyle: `background-color: ${row.color.hex};`,
        barStyle: `width: ${barWidth}%; background-color: ${row.color.hex};`
      };
    });
    this.setData({ stats: { total, colors: rows.length, packs: rows.reduce((sum, row) => sum + row.packs, 0), rows: preparedRows } });
  },

  drawBoard(cells = this.data.boardCells) {
    if (!this._ready || !this.data.canvasWidth) return;
    const context = wx.createCanvasContext('boardCanvas', this);
    const width = this.data.canvasWidth;
    const height = this.data.canvasHeight;
    const cellWidth = width / this.data.boardWidth;
    const cellHeight = height / this.data.boardHeight;
    const isPreview = this.data.boardView === 'preview';
    const isRound = this.data.beadDisplayMode === 'round';
    context.setFillStyle('#fffdf7');
    context.fillRect(0, 0, width, height);
    if (!this.data.hasPattern && !cells.some(Boolean)) {
      context.setStrokeStyle('#193247');
      context.setLineWidth(1.4);
      context.strokeRect(0.7, 0.7, width - 1.4, height - 1.4);
      context.draw(false);
      return;
    }
    if (isPreview) {
      context.setFillStyle('#263c4e');
      context.fillRect(0, 0, width, height);
    }
    cells.forEach((id, index) => {
      const x = index % this.data.boardWidth;
      const y = Math.floor(index / this.data.boardWidth);
      const left = x * cellWidth;
      const top = y * cellHeight;
      if (id) {
        const color = getColor(id);
        const centerX = left + cellWidth / 2;
        const centerY = top + cellHeight / 2;
        const radius = Math.min(cellWidth, cellHeight) * (isPreview ? 0.42 : 0.40);
        if (isPreview) {
          context.setFillStyle('rgba(6, 18, 28, 0.38)');
          if (isRound) {
            context.beginPath();
            context.arc(centerX + radius * 0.12, centerY + radius * 0.15, radius, 0, Math.PI * 2);
            context.fill();
          } else {
            context.fillRect(left + cellWidth * 0.1, top + cellHeight * 0.12, cellWidth * 0.8, cellHeight * 0.8);
          }
        }
        context.setFillStyle(color ? color.hex : '#ffffff');
        if (isRound) {
          context.beginPath();
          context.arc(centerX, centerY, radius, 0, Math.PI * 2);
          context.fill();
        } else {
          const inset = isPreview ? 0.1 : 0;
          context.fillRect(left + cellWidth * inset, top + cellHeight * inset, cellWidth * (1 - inset * 2), cellHeight * (1 - inset * 2));
        }
        if (isPreview && radius >= 4) {
          context.setFillStyle('rgba(255,255,255,0.58)');
          if (isRound) {
            context.beginPath();
            context.arc(centerX - radius * 0.32, centerY - radius * 0.32, Math.max(1.4, radius * 0.16), 0, Math.PI * 2);
            context.fill();
          } else {
            context.fillRect(left + cellWidth * 0.2, top + cellHeight * 0.2, Math.max(1.5, cellWidth * 0.18), Math.max(1.5, cellHeight * 0.18));
          }
          context.setStrokeStyle('rgba(10, 26, 38, 0.24)');
          context.setLineWidth(0.7);
          if (isRound) {
            context.beginPath();
            context.arc(centerX, centerY, radius, 0, Math.PI * 2);
            context.stroke();
          } else {
            context.strokeRect(left + cellWidth * 0.1, top + cellHeight * 0.1, cellWidth * 0.8, cellHeight * 0.8);
          }
        }
        if (!isPreview && Math.min(cellWidth, cellHeight) >= 16) {
          context.setFillStyle('#152638');
          context.setFontSize(Math.max(7, Math.floor(Math.min(cellWidth, cellHeight) * 0.27)));
          context.setTextAlign('center');
          context.fillText(color ? color.primaryCode : id, centerX, centerY + 3);
        }
      }
      if (!isPreview) {
        context.setStrokeStyle('rgba(25, 42, 56, 0.15)');
        context.setLineWidth(0.5);
        context.strokeRect(left, top, cellWidth, cellHeight);
      }
    });
    if (!isPreview) {
      context.setStrokeStyle('#193247');
      context.setLineWidth(1.4);
      context.strokeRect(0.7, 0.7, width - 1.4, height - 1.4);
    }
    context.draw(false);
  },

  inspectCell(event) {
    if (!event.detail || !this.data.hasPattern || !this._rect) return;
    const x = clamp(Math.floor(((event.detail.x - this._rect.left) / this._rect.width) * this.data.boardWidth), 0, this.data.boardWidth - 1);
    const y = clamp(Math.floor(((event.detail.y - this._rect.top) / this._rect.height) * this.data.boardHeight), 0, this.data.boardHeight - 1);
    const id = this.data.boardCells[y * this.data.boardWidth + x];
    if (!id) return;
    const color = getColor(id);
    wx.showToast({ title: `第 ${x + 1} 列，第 ${y + 1} 行 · ${color ? color.primaryCode : id}`, icon: 'none', duration: 1800 });
  },

  saveDraft() {
    wx.setStorageSync(STORAGE_KEY, { version: '2.0.0', width: this.data.boardWidth, height: this.data.boardHeight, cells: this.data.boardCells, savedAt: new Date().toISOString() });
    wx.showToast({ title: '草稿已保存', icon: 'success' });
  },

  restoreDraft() {
    const draft = wx.getStorageSync(STORAGE_KEY);
    if (!draft || !draft.width || !draft.height || !Array.isArray(draft.cells)) return;
    const cells = draft.cells.slice(0, draft.width * draft.height);
    while (cells.length < draft.width * draft.height) cells.push(null);
    this.setData({ boardWidth: draft.width, boardHeight: draft.height, boardCells: cells, hasPattern: cells.some(Boolean), canvasHeight: Math.round(this.data.canvasWidth * draft.height / draft.width), notice: '已恢复本机保存的图纸' }, () => {
      this.updateStats(cells);
    });
  },

  saveImage() {
    if (!this.data.hasPattern) { wx.showToast({ title: '请先生成图纸', icon: 'none' }); return; }
    if (this.data.isExporting) return;
    const layout = createExportLayout(this.data.boardCells, this.data.boardWidth, this.data.boardHeight);
    this.setData({ exportCanvasWidth: layout.logicalWidth, exportCanvasHeight: layout.logicalHeight, isExporting: true, notice: '正在生成高清图纸…' }, () => {
      drawExportCanvas('exportCanvas', layout, { showColorCodes: true, showGuideLines: true }, () => {
        wx.canvasToTempFilePath({
          canvasId: 'exportCanvas',
          x: 0,
          y: 0,
          width: layout.logicalWidth,
          height: layout.logicalHeight,
          destWidth: layout.pixelWidth,
          destHeight: layout.pixelHeight,
          fileType: 'png',
          success: (result) => wx.saveImageToPhotosAlbum({
            filePath: result.tempFilePath,
            success: () => {
              this.setData({ isExporting: false, notice: '高清图纸已保存到相册' });
              wx.showToast({ title: '图纸已保存', icon: 'success' });
            },
            fail: () => {
              this.setData({ isExporting: false });
              wx.showModal({ title: '需要相册权限', content: '请允许小程序保存图片到相册，然后再试一次。', confirmText: '去设置', success: (modal) => { if (modal.confirm) wx.openSetting(); } });
            }
          }),
          fail: (error) => {
            console.error('[PINGDOU] export canvas failed', error);
            this.setData({ isExporting: false, notice: '导出失败，请降低图纸宽度后重试' });
            wx.showToast({ title: '图纸导出失败', icon: 'none' });
          }
        }, this);
      });
    });
  },

  onShareAppMessage() { return { title: '用拼豆小工坊，把图片变成拼豆图纸', path: '/pages/index/index' }; },
  onShareTimeline() { return { title: '拼豆小工坊：图片转拼豆图纸' }; }
});
