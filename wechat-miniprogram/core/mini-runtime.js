/*
 * 微信小程序运行适配层。
 *
 * imageToBeads.js 是从浏览器版原算法独立编译出的文件。这里仅用微信原生
 * Canvas 2D 读取图片像素，再把像素交给同一套采样、配色和后处理算法。
 */
const { imageDataToBeads } = require('./ported/imageToBeads');

function loadCanvasImage(canvas, path) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage();
    image.onload = () => resolve(image);
    image.onerror = (error) => reject(error || new Error('图片无法加载到 Canvas'));
    image.src = path;
  });
}

async function imagePathToBeads(path, info, options) {
  const canvas = wx.createOffscreenCanvas({
    type: '2d',
    width: Math.max(1, info.width),
    height: Math.max(1, info.height)
  });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('微信 Canvas 2D 上下文不可用');
  const image = await loadCanvasImage(canvas, path);
  context.imageSmoothingEnabled = true;
  context.clearRect(0, 0, info.width, info.height);
  context.drawImage(image, 0, 0, info.width, info.height);
  const imageData = context.getImageData(0, 0, info.width, info.height);
  if (!imageData || !imageData.data || imageData.data.length === 0) {
    throw new Error('无法读取图片像素数据');
  }
  return imageDataToBeads(imageData.data, info.width, info.height, options);
}

module.exports = { imagePathToBeads };
