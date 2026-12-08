#!/usr/bin/env bash
set -euo pipefail

source_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
repo_dir="$(git -C "$source_dir" rev-parse --show-toplevel)"
output_dir="$repo_dir/railmate"

if [[ "$source_dir" != "$repo_dir/railmate-source" || ! -f "$repo_dir/.nojekyll" ]]; then
  printf >&2 'Run this from a checkout with railmate-source/ and the Pages root .nojekyll file.\n'
  exit 1
fi
if [[ -L "$output_dir" || ( -e "$output_dir" && ! -d "$output_dir" ) ]]; then
  printf >&2 'Refusing to replace a non-directory or symlink: %s\n' "$output_dir"
  exit 1
fi
if [[ -d "$output_dir" && ! -f "$output_dir/railmate-release.json" ]] && find "$output_dir" -mindepth 1 -maxdepth 1 -print -quit | grep -q .; then
  printf >&2 'Refusing to overwrite an unrecognized output folder: %s\n' "$output_dir"
  exit 1
fi

cd "$source_dir"
pnpm install --frozen-lockfile
pnpm test
pnpm build
[[ -s dist/index.html && -s dist/rail-data.json && -s dist/railmate-release.json ]]

# Copy only the generated site. Old files with fingerprints are removed on each release.
mkdir -p "$output_dir"
find "$output_dir" -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
cp -a dist/. "$output_dir/"
printf 'Built and copied to %s. Inspect git diff before committing.\n' "$output_dir"
