#!/bin/sh
# One-shot storage-init: creates the buckets S3_BUCKET and S3_PUBLIC_BUCKET if they don't exist. Safe to run again.
set -eu
: "${S3_BUCKET:?}" "${S3_PUBLIC_BUCKET:?}"
# This job shares the network of the seaweedfs service: these ports listen nowhere else.
master=127.0.0.1:9333
filer=127.0.0.1:8888

shell() { echo "$1" | weed shell -master="$master" -filer="$filer" 2> /dev/null; }
has_bucket() { shell s3.bucket.list | grep -Eq "^[[:space:]]*$1([[:space:]]|$)"; }

for bucket in "$S3_BUCKET" "$S3_PUBLIC_BUCKET"; do
  if has_bucket "$bucket"; then
    echo "bucket $bucket already exists"
    continue
  fi
  shell "s3.bucket.create -name $bucket" > /dev/null
  has_bucket "$bucket" || { echo "bucket $bucket was not created" >&2; exit 1; }
  echo "bucket $bucket created"
done
