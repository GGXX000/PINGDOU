# PINGDOU 微信小程序版

这是桌面端 PINGDOU 的原生微信小程序子项目，目录可以独立导入微信开发者工具。它采用独立的移动端工作台，保留原项目的图片生成、MARD 色卡、用量统计和颜色调整逻辑，不依赖根目录的 React、Vite 或浏览器 DOM。

## 已实现

- 从相册或相机选择图片
- 按图片比例生成拼豆网格
- 精选 MARD 色卡匹配、颜色数量限制
- 自动去背景和背景容差
- 图纸 / 成品效果预览切换，可点按查看格子色号
- 画布用量统计和颜色占比
- 草稿保存到微信本地缓存
- 按浏览器版打印图纸样式导出高清 PNG 到系统相册
- 微信好友分享和分享到朋友圈入口
- 亮度、对比度、饱和度、色温、色相调整
- 反色、灰阶、黑白、颜色整理和色数限制

## 导入运行

1. 将 `project.config.example.json` 复制为 `project.config.json`。模板使用游客 AppID；如有自己的 AppID，可在本地配置或在开发者工具中填写。
2. 打开微信开发者工具，选择“导入项目”，目录选择 `wechat-miniprogram/`。
3. 没有 AppID 时可以先选择“测试号”或“使用游客身份”。
4. 基础库建议选择 `2.30.0` 或更高版本；图片转图纸依赖 `wx.createOffscreenCanvas`。
5. 真机预览时，首次保存 PNG 需要允许保存到相册。

`project.config.json` 和 `project.private.config.json` 是本机配置，已被 Git 忽略。

如果模拟器弹出“长时间没有响应”，先看开发者工具日志是否出现
`makeSureVendorDownloaded`、`ECONNRESET` 或 `socket hang up`。这表示工具正在下载微信模拟器公共运行包但网络连接被中断，不是本项目的业务代码报错。请切换到能访问微信资源的网络后重启开发者工具，再点击“普通编译”；代码分析中的 `Ignored by code analyzer` 属于正常提示。

## 目录说明

```text
wechat-miniprogram/
  app.js                         # 小程序入口和分享设置
  app.json                       # 页面、窗口和基础配置
  app.wxss                       # 全局样式
  pages/index/index.js           # 移动端页面状态、生成和面板逻辑
  pages/index/index.wxml         # 移动端工作台结构
  pages/index/index.wxss         # 拼豆小工坊视觉样式
  core/ported/palette.js         # 从原项目独立编译的完整 MARD 色卡
  core/ported/imageToBeads.js    # 从原项目独立编译的图片转拼豆算法
  core/ported/usage.js            # 从原项目独立编译的用量算法
  core/mini-runtime.js           # 微信离屏 Canvas 到原算法的适配层
  core/adjustments.js             # 色彩调整、效果、整理和色数限制
```

## 和桌面版的差异

移动端优先保留“图片转图纸 + 色卡调整 + 用量统计”这条主流程。绘制、图层、3D 预览、PDF / Excel 导出和复杂形状工具没有放进小程序，以避免手机上操作过重。小程序的 `core/ported/` 文件是从原项目源逻辑独立编译得到的副本，后续维护时只修改本目录。

## 发布前检查

- 在微信公众平台配置小程序 AppID 和合法业务域名（如果未来增加云端接口）。
- 真机分别测试 iOS 和 Android 的相册权限。
- 确认图片素材和颜色表的版权 / 商标使用范围。
- 如果需要正式上线，请配置真实 AppID、补充隐私保护指引，并在真机上测试大尺寸图片和相册权限。
