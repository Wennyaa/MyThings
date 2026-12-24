#!/bin/zsh
# 双击时从项目目录启动。Finder 的 PATH 可能没有包含 fnm 安装的 Node。
set -eu
cd "${0:A:h}"
url='http://127.0.0.1:5173/'
if curl --silent --fail --max-time 2 "${url}" | grep -q 'MyThings · 主题看板'; then
  open "${url}"
  exit 0
fi

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null && command -v fnm >/dev/null; then
  eval "$(fnm env --shell zsh)"
fi
if ! command -v npm >/dev/null; then
  echo '需要 Node.js 22.13 或更新版本，请先安装。'
  exit 1
fi
if [[ ! -x node_modules/.bin/vite ]]; then
  npm ci --no-audit --no-fund
fi
echo '正在启动 MyThings。使用期间请保留此窗口，按 Ctrl+C 停止服务。'
exec npm run dev -- --open
