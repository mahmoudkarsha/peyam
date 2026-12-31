#!/usr/bin/env bash
# Installs Trivy for scripts/scan.sh on the Jenkins server, which has no such package. The Jenkinsfile runs it.
#
#   scripts/jenkins/install-trivy.sh <folder>
#
# The folder is in Jenkins' own data, so the download happens only once per version. It also says early when Docker is
# missing, because building without it would fail later and less clearly.

set -euo pipefail
. scripts/lib/common.sh

VERSION=0.77.0 # change it together with the developer's computer
folder=${1:-}
[ -n "$folder" ] || fail "Which folder? Usage: scripts/jenkins/install-trivy.sh <folder>"

docker info >/dev/null 2>&1 || fail "Jenkins can't use Docker: mount /var/run/docker.sock and allow its user to use it."
docker buildx version >/dev/null 2>&1 || fail "Docker's plugin Buildx is missing in Jenkins."

if [ "$("$folder/trivy" --version 2>/dev/null | awk '/^Version:/ { print $2 }')" = "$VERSION" ]; then
  note "Trivy $VERSION is there already."
  exit 0
fi

case "$(uname -m)" in
  x86_64) name=trivy_${VERSION}_Linux-64bit.tar.gz ;;
  aarch64) name=trivy_${VERSION}_Linux-ARM64.tar.gz ;;
  *) fail "There is no Trivy for $(uname -m) here." ;;
esac
address=https://github.com/aquasecurity/trivy/releases/download/v$VERSION
work=$(mktemp -d)
trap 'rm -rf "${work:?}"' EXIT
curl -fsSL --retry 3 -o "$work/$name" "$address/$name"
curl -fsSL --retry 3 -o "$work/checksums" "$address/trivy_${VERSION}_checksums.txt"
# A download that was changed or cut off never becomes the tool that checks our images.
(cd "$work" && grep " $name\$" checksums | sha256sum --check --quiet) || fail "$name has a wrong checksum."
tar -xzf "$work/$name" -C "$work" trivy
mkdir -p "$folder"
mv "$work/trivy" "$folder/trivy"
note "Installed Trivy $VERSION."
