#!/bin/sh
# Writes who may do what from the environment, then starts SeaweedFS (master, volume, filer, S3).
set -eu
: "${S3_ACCESS_KEY:?}" "${S3_SECRET_KEY:?}" "${S3_PUBLIC_BUCKET:?}"
umask 077
mkdir -p /etc/seaweedfs
# With recording: a login for Egress that can write below one folder of the bucket, and nothing else (ADR 0006). A policy, because
# the right "Write" of SeaweedFS lets somebody delete too.
#   RECORDING_S3_ACCESS_KEY, RECORDING_S3_SECRET_KEY   the login. Without them there is none
#   RECORDING_S3_PATH                                  <bucket>/<folder>
recording=""
policies=""
if [ -n "${RECORDING_S3_ACCESS_KEY:-}" ]; then
  : "${RECORDING_S3_SECRET_KEY:?}" "${RECORDING_S3_PATH:?}"
  recording=",
{\"name\":\"recording\",\"credentials\":[{\"accessKey\":\"$RECORDING_S3_ACCESS_KEY\",\"secretKey\":\"$RECORDING_S3_SECRET_KEY\"}],\"policyNames\":[\"write-recordings\"]}"
  # A policy is JSON inside a text of JSON. AbortMultipartUpload clears away what was sent of a file that failed.
  policies=',
"policies":[{"name":"write-recordings","content":"{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:PutObject\",\"s3:AbortMultipartUpload\"],\"Resource\":[\"arn:aws:s3:::'"$RECORDING_S3_PATH"'/*\"]}]}"}]'
fi
# Without a login: only reading from the public bucket, and not listing it (DEP-FILE-15b).
cat > /etc/seaweedfs/s3.json <<JSON
{"identities":[{"name":"anonymous","actions":["Read:${S3_PUBLIC_BUCKET}"]},
{"name":"project","credentials":[{"accessKey":"${S3_ACCESS_KEY}","secretKey":"${S3_SECRET_KEY}"}],"actions":["Admin","Read","Write","List","Tagging"]}${recording}]${policies}}
JSON
# Only the S3 part asks for a login, so only it listens on the network (DEP-FILE-04f). The others are for this container.
exec weed server -dir=/data -ip=127.0.0.1 -ip.bind=127.0.0.1 -volume.max=0 -master.volumeSizeLimitMB=1024 \
  -master.telemetry=false -s3 -s3.ip.bind=0.0.0.0 -s3.port=8333 -s3.port.iceberg=0 -s3.port.lance=0 \
  -s3.config=/etc/seaweedfs/s3.json
