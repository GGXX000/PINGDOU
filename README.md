# PINGDOU · Perler Beads Generator

当前版本直接采用 [Jett-Wu/Perler_Beads_Generator](https://github.com/Jett-Wu/Perler_Beads_Generator) 的 React + TypeScript + Canvas 编辑器作为主应用，并保留其 MIT 许可证与来源。启动时优先使用项目根目录的 `run.command`；它会安装依赖并在 `http://127.0.0.1:5174/` 启动前端。

Upstream live demo: https://jett-wu.github.io/Perler_Beads_Generator/

一个强大的拼豆图纸编辑器，可以把图片转换成可打印的拼豆图纸，也可以像绘图软件一样手动编辑、分层创作、统计用量并导出高清图纸。

## 功能亮点

- **图片生成图纸**：按拼豆格区域采样图片，支持卡通 / 写实风格、色数上限、容差和背景处理。
- **MARD 色卡匹配**：内置 MARD 基础版 221 色与完整版 291 色，支持色号分组、最近使用和快速选色。
- **专业编辑工具**：画笔、橡皮、填充、消除、换色、吸管、移动、复制、粘贴、镜像、形状和文字工具。
- **文字 / 数字 / 符号插入**：支持横排、竖排、字号和间距调整，适合制作姓名、编号和装饰文字。
- **多图层工作流**：支持新建、隐藏、锁定、重命名、复制、拖拽排序、只看当前图层和按图层统计用量。
- **参考图临摹**：可上传参考图，调整透明度、位置和缩放，用于手动临摹或核对图案。
- **当前图层调整**：支持亮度、对比度、饱和度、色温、色相、反色、灰阶、黑白、颜色整理和色数上限。
- **实时 3D 预览**：模拟拼豆完成后的效果，支持放大查看，并跟随圆形 / 方形豆显示模式。
- **用量统计**：按颜色统计颗数，可设置每包数量，并估算每种颜色所需包数。
- **高清导出**：支持导出 PNG / PDF 图纸、Excel 用量清单和 JSON 编辑记录。
- **浏览器本地处理**：图片转换和编辑在浏览器中完成，不需要上传图片到服务器。

## 本地运行

```bash
npm install
npm run dev
```

默认预览地址：

```text
http://127.0.0.1:5174/
```

## 构建

```bash
npm run build
```

构建产物会输出到：

```text
generated/dist/
```

## 文件结构

```text
scripts/
  clean-dist.cjs          # 清理 generated/dist
  post-build.cjs          # 拷贝样式和 vendor 文件，修正构建产物引用
  write-html.cjs          # 写入 GitHub Pages 使用的静态 HTML
  dev-server.cjs          # 本地静态预览服务

src/
  App.tsx                 # 应用状态、布局、顶部栏、左右面板和主要交互
  WorkspaceCanvas.tsx     # 2D 画布、绘制工具、参考图、复制、移动和文字逻辑
  ThreePreview.tsx        # 3D 拼豆预览
  imageToBeads.ts         # 图片转拼豆图纸算法
  palette.ts              # MARD 色卡、色号分组和颜色匹配
  project.ts              # 项目数据、图层、自动保存和兼容导入
  exporters.ts            # PNG / PDF 图纸、Excel 用量和 JSON 编辑记录导出
  usage.ts                # 用量统计和无相邻拼豆检测
  types.ts                # 共享类型定义
  styles.css              # 全局样式
  main.tsx                # React 入口

index.html                # 开发入口 HTML
package.json              # 项目脚本和依赖
tsconfig.json             # TypeScript 配置
tsconfig.build.json       # 构建输出配置
```

## 技术栈

- React
- TypeScript
- Three.js
- Canvas API

## 微信小程序版

项目新增了可独立导入微信开发者工具的原生小程序目录：

```text
wechat-miniprogram/
```

它保留了图片转拼豆、网格绘制、MARD 精选色卡、用量统计、本地草稿和 PNG 保存等移动端核心流程。具体导入步骤和与桌面版的差异请查看 [wechat-miniprogram/README.md](wechat-miniprogram/README.md)。

## 说明

- MARD 色卡用于颜色匹配和界面显示，实际拼豆颜色可能受批次、光线和屏幕显示影响。
- 图片生成图纸时，应用会按每个拼豆格对应的原图区域采样，而不是只读取单个像素。
- JSON 编辑记录用于恢复可编辑项目，不是通用图片格式。
- 应用以桌面端使用为主，并针对不同屏幕比例、分辨率和浏览器缩放做了响应式布局处理。

## 贡献者

感谢每一位让这个项目变得更好的人：

- [@RunicBean](https://github.com/RunicBean)：编辑器快捷键、独立操作工具栏、画布已用色号面板（[PR #1](https://github.com/Jett-Wu/Perler_Beads_Generator/pull/1)）

欢迎提交 Issue 或 Pull Request 一起改进。

---

# Perler Beads Generator

Upstream live demo: https://jett-wu.github.io/Perler_Beads_Generator/

A powerful Perler bead pattern editor for turning images into printable bead charts, with manual editing, layers, reference tracing, usage counting, 3D preview, and high-resolution exports.

## Highlights

- **Image-to-pattern conversion** with bead-cell area sampling, cartoon / realistic styles, color limits, tolerance, and background handling.
- **MARD color matching** with built-in Basic 221-color and Complete 291-color palettes, color groups, recent colors, and fast selection.
- **Editing tools** including pencil, eraser, fill, clear, recolor, eyedropper, move, copy, paste, mirror, shapes, and text.
- **Text insertion** for letters, numbers, symbols, and Chinese characters, with horizontal / vertical layout, size, and spacing controls.
- **Layer workflow** with add, hide, lock, rename, duplicate, drag reorder, current-layer-only view, and per-layer usage counting.
- **Reference image tracing** with opacity, position, drag, and scale controls for manual tracing or visual checking.
- **Active-layer adjustments** for brightness, contrast, saturation, temperature, hue, invert, grayscale, black-white, color cleanup, and color limits.
- **Live 3D preview** with an enlarged viewer and round / square bead display modes.
- **Usage statistics** by color, custom beads-per-pack settings, and estimated packs.
- **High-resolution exports** for PNG / PDF patterns, Excel usage workbooks, and JSON edit records.
- **Local browser-side processing**. Images are processed in the browser and are not uploaded to a server.

## Local Development

```bash
npm install
npm run dev
```

Default preview URL:

```text
http://127.0.0.1:5174/
```

## Build

```bash
npm run build
```

Build output:

```text
generated/dist/
```

## Project Structure

```text
scripts/
  clean-dist.cjs          # Cleans generated/dist
  post-build.cjs          # Copies styles/vendor files and fixes built imports
  write-html.cjs          # Writes the static HTML used by GitHub Pages
  dev-server.cjs          # Local static preview server

src/
  App.tsx                 # App state, layout, panels, and main interactions
  WorkspaceCanvas.tsx     # 2D editor canvas, tools, reference image, copy/move/text logic
  ThreePreview.tsx        # 3D bead preview
  imageToBeads.ts         # Image-to-bead conversion algorithm
  palette.ts              # MARD palettes, groups, and color matching
  project.ts              # Project data, layers, autosave, and import compatibility
  exporters.ts            # PNG / PDF pattern, Excel usage, and JSON export
  usage.ts                # Usage summary and isolated bead detection
  types.ts                # Shared TypeScript types
  styles.css              # Global styles
  main.tsx                # React entry

index.html                # Development HTML entry
package.json              # Scripts and dependencies
tsconfig.json             # TypeScript config
tsconfig.build.json       # Build output config
```

## Stack

- React
- TypeScript
- Three.js
- Canvas API

## Notes

- MARD palette colors are used for matching and display. Real bead colors may vary by batch, lighting, and screen calibration.
- Image conversion samples the image area covered by each bead cell instead of reading only a single pixel.
- JSON edit records are for restoring editable projects, not for general image exchange.
- The app is desktop-first and includes responsive layout handling for different screen ratios, resolutions, and browser zoom levels.

## Contributors

Thanks to everyone who makes this project better:

- [@RunicBean](https://github.com/RunicBean): editor keyboard shortcuts, a separate action toolbar, and the on-canvas color usage panel ([PR #1](https://github.com/Jett-Wu/Perler_Beads_Generator/pull/1))

Issues and pull requests are welcome.
