#!/usr/bin/env bash
# usage: tools/single_figure.sh IN_FILE [--name VARIANT] [--sex female|male] [--arms 74] [--map 're=class'] -> models/figure-<sex>[-VARIANT].glb
set -euo pipefail
cd "$(dirname "$0")/.."
BL=${BLENDER:-/workspace/trener-assets/blender/blender}
IN=$1; shift
SEX=female; NAME=""; a=(); while [ $# -gt 0 ]; do case "$1" in --name) NAME="-$2"; shift 2;; --sex) SEX=$2; a+=("$1" "$2"); shift 2;; *) a+=("$1"); shift;; esac; done
set -- "${a[@]}"
TMP=$(mktemp -d)
"$BL" -b --python tools/single_figure.py -- "$IN" "$TMP/raw.glb" ${a[@]+"${a[@]}"} 2>&1 | grep -Ev "^(Fra:|Read |Blender quit|INFO Draco|[0-9:]+ \| INFO|WARNING: material link|Error, could not find any file path)" || true
[ -s "$TMP/raw.glb" ] || { echo "conversion failed"; exit 1; }
gltf-transform meshopt "$TMP/raw.glb" "models/figure-$SEX$NAME.glb" --level medium >/dev/null
ls -la "models/figure-$SEX$NAME.glb"
