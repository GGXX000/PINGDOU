"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summarizeUsage = summarizeUsage;
exports.findIsolatedBeads = findIsolatedBeads;
const palette_1 = require("./palette");
function summarizeUsage(project) {
    var _a, _b;
    const usageLayers = ((_a = project.layers) !== null && _a !== void 0 ? _a : []).filter((layer) => layer.includeInUsage);
    const counts = new Map();
    for (const layer of usageLayers) {
        for (const cell of layer.cells) {
            if (!cell)
                continue;
            counts.set(cell, ((_b = counts.get(cell)) !== null && _b !== void 0 ? _b : 0) + 1);
        }
    }
    return [...counts.entries()]
        .map(([id, count]) => {
        const color = (0, palette_1.getColor)(id);
        if (!color)
            return null;
        return {
            color,
            count,
            packs: Math.ceil(count / project.settings.beadsPerPack),
        };
    })
        .filter((row) => Boolean(row))
        .sort((a, b) => b.count - a.count);
}
function findIsolatedBeads(project) {
    var _a;
    const usageLayers = ((_a = project.layers) !== null && _a !== void 0 ? _a : []).filter((layer) => layer.includeInUsage);
    const isolated = [];
    for (const layer of usageLayers) {
        const cells = layer.cells;
        for (let y = 0; y < project.height; y += 1) {
            for (let x = 0; x < project.width; x += 1) {
                const index = y * project.width + x;
                const id = cells[y * project.width + x];
                if (!id)
                    continue;
                const neighbors = [
                    x > 0 ? cells[y * project.width + x - 1] : null,
                    x < project.width - 1 ? cells[y * project.width + x + 1] : null,
                    y > 0 ? cells[(y - 1) * project.width + x] : null,
                    y < project.height - 1 ? cells[(y + 1) * project.width + x] : null,
                ];
                if (!neighbors.some(Boolean))
                    isolated.push({ layerId: layer.id, index });
            }
        }
    }
    return isolated;
}
