#!/bin/zsh
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "错误：需要先安装 Node.js 和 npm。"
  exit 1
fi

echo "正在安装 Perler Beads Generator 依赖..."
npm install
echo "正在验证 TypeScript 构建..."
npm run build
echo "安装完成。以后双击 run.command 启动。"
