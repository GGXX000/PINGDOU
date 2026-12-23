#!/bin/zsh
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "错误：需要先安装 Node.js 和 npm。"
  exit 1
fi

if [[ ! -d "node_modules" ]]; then
  echo "首次启动需要安装前端依赖..."
  npm install
fi

echo "正在启动 Perler Beads Generator..."
echo "浏览器地址：http://127.0.0.1:5174"
exec npm run dev
