---
status: "accepted"
date: 2026-12-31
---

# The tests run on the developer's computer, and Jenkins only builds the images

## Context and Problem Statement

The guide lets the CI run every check, and the E2E tests before the images are pushed. The owner's Jenkins runs on a server with live apps, and the tests start databases, a media server and browsers. For Armanc the owner asked for "only build and push like hevkar", and wants his projects to be alike. **For Peyam he
was told of it and hasn't answered it separately.**

## Considered Options

- Jenkins checks, tests, builds and pushes, as the guide says
- Jenkins only builds, scans and pushes the images, as in Hevkar and Armanc

## Decision Outcome

Chosen option: "Jenkins only builds, scans and pushes the images, as in Hevkar and Armanc", because the checks run on the developer's computer before every push, and the server keeps its memory. This leaves DEP-CI-03, DEP-JENKINS-01 and TEST-RUN-02 of the guide. The scan of the images (SEC-DEP-02)
stays in Jenkins.

### Consequences

- Good, because Jenkins needs only Docker, and a build takes much less memory
- Bad, because nothing stops a push to `main` that wasn't checked. Its images reach a server only when a person deploys them (DEP-CI-06)
