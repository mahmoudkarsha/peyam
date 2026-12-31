# SeaweedFS with an S3 API (DEP-FILE-04). The same image runs the one-shot storage-init.
FROM chrislusf/seaweedfs:4.54
# Security fixes published since the base image was built (SEC-DEP-02).
RUN apk upgrade --no-cache
COPY --chmod=0755 entrypoint.sh create-bucket.sh /project/
ENTRYPOINT ["/bin/sh", "/project/entrypoint.sh"]
