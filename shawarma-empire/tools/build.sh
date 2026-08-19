#!/usr/bin/env sh
# build.sh — собирает архив для загрузки в Консоль разработчика Яндекс Игр.
#
#   sh tools/build.sh
#
# index.html кладётся строго в корень архива, tools/ и docs/ внутрь не попадают.
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
GAME="$ROOT/game"
OUT="$ROOT/build"
ZIP="$OUT/shawarma-empire.zip"

[ -f "$GAME/index.html" ] || { echo "нет $GAME/index.html"; exit 1; }

mkdir -p "$OUT"
rm -f "$ZIP"

# -X убирает лишние метаданные, чтобы архив был компактнее
( cd "$GAME" && zip -qrX "$ZIP" . -x '.*' -x '*/.*' )

echo "архив:      $ZIP"
echo "размер zip: $(du -h "$ZIP" | cut -f1)"
echo "распакован: $(du -sh "$GAME" | cut -f1)"
echo ""
echo "в корне архива:"
unzip -Z1 "$ZIP" | grep -v / | sed 's/^/  /'
