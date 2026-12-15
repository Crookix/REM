#!/bin/bash
# Installe gstack (https://github.com/garrytan/gstack) au démarrage des sessions
# Claude Code cloud. gstack s'installe dans ~/.claude/skills/gstack (hors du
# dépôt) : ses skills y cherchent leurs outils compilés.
# En local, ce script ne fait rien : voir la section « gstack » de CLAUDE.md.
set -uo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

# Version de gstack utilisée par le projet. Pour la changer, modifier cette
# ligne : la session suivante réinstalle.
GSTACK_VERSION="v1.111.7.0"
GSTACK_DIR="$HOME/.claude/skills/gstack"
STAMP="$GSTACK_DIR/.rem-installed"

# Chromium déjà présent dans le conteneur : le réseau des sessions cloud
# bloque le téléchargement de celui de Playwright. Utile à /qa.
CHROMIUM="${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers}"
CHROMIUM=$(ls -d "$CHROMIUM"/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1)
if [ -n "$CHROMIUM" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo "export GSTACK_CHROMIUM_PATH=\"$CHROMIUM\"" >> "$CLAUDE_ENV_FILE"
fi

# Déjà installé dans cette version : rien à faire.
if [ "$(cat "$STAMP" 2>/dev/null)" = "$GSTACK_VERSION" ] && [ -e "$HOME/.claude/skills/review" ]; then
  exit 0
fi

install() {
  rm -rf "$GSTACK_DIR"
  git clone -q --single-branch --depth 1 --branch "$GSTACK_VERSION" \
    https://github.com/garrytan/gstack.git "$GSTACK_DIR" || return 1
  # Pack par défaut (Core-10). --yes installe Bun si besoin ; on saute le
  # téléchargement de Chromium et les hooks interactifs de /plan-tune.
  (cd "$GSTACK_DIR" && GSTACK_SKIP_PLAYWRIGHT=1 ./setup --yes --no-plan-tune-hooks) || return 1
  echo "$GSTACK_VERSION" > "$STAMP"
}

# Un échec ne doit pas bloquer la session : on prévient et on continue.
if ! install > /tmp/gstack-install.log 2>&1; then
  echo "gstack n'a pas pu s'installer (journal : /tmp/gstack-install.log)." >&2
fi
exit 0
