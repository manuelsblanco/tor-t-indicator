#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
extension_uuid='tor-t-indicator@manuelsblanco.github.io'
source_dir="$project_dir/extension/$extension_uuid"
target_dir="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$extension_uuid"

if ! command -v curl >/dev/null 2>&1; then
    echo 'curl is required. Install it with your package manager.' >&2
    exit 1
fi

mkdir -p "$target_dir"
cp -R "$source_dir/." "$target_dir/"

echo "Installed in $target_dir"
echo 'Log out and back in to load the new code, then run if needed:'
echo "gnome-extensions enable $extension_uuid"
