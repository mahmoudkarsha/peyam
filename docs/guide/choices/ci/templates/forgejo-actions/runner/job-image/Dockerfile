# syntax=docker/dockerfile:1
# The computer that a job gets (DEP-CI-FORGEJO-02c): Git and the usual tools from Debian, Node for the actions, Docker's
# command, and what a browser needs for the E2E tests. The languages come from .forgejo/actions/setup.
FROM node:24.24.0-bookworm
COPY --from=docker:29.10.2-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker:29.10.2-cli /usr/local/libexec/docker/cli-plugins /usr/local/libexec/docker/cli-plugins
RUN npx --yes playwright@1.66.1 install-deps chromium && rm -rf /root/.npm
