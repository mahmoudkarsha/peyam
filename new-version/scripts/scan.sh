#!/usr/bin/env bash
# Trivy scans (SEC-DEP-01, 02, 04). Run from the repo root.
#
#   scripts/scan.sh deps     lockfile vulnerabilities and licenses (verify.sh, CI on every branch)
#   scripts/scan.sh images   every image built by build.sh, before push.sh (CI on main)
#
# Needs trivy on the PATH.

set -euo pipefail

mode=${1:-}
vuln_args=(--severity HIGH,CRITICAL --ignore-unfixed --exit-code 1)
# Trivy reads only .trivyignore by default; the YAML file with reasons and end dates must be named (SEC-DEP-05).
[ ! -f .trivyignore.yaml ] || vuln_args+=(--ignorefile .trivyignore.yaml)

case "$mode" in
  deps)
    echo "== Vulnerabilities in lockfiles (SEC-DEP-01)"
    trivy fs --scanners vuln "${vuln_args[@]}" .
    echo "== Licenses (SEC-DEP-04)"
    trivy fs --config trivy.yaml --scanners license \
      --severity UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL --exit-code 1 .
    ;;
  images)
    . scripts/lib/common.sh
    . scripts/lib/images.sh
    need_images
    use_registry_or_local
    tag=${IMAGE_TAG:-$(commit_tag)}
    for name in $(image_names); do
      echo "== Image $IMAGE_PREFIX$name:$tag (SEC-DEP-02)"
      trivy image "${vuln_args[@]}" "$IMAGE_PREFIX$name:$tag"
    done
    ;;
  *)
    sed -n '2,7p' "$0"
    exit 2
    ;;
esac
