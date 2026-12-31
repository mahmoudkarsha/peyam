/** Better Auth works without Vitest, which would otherwise be in the production image (DEP-IMG-08f). */
function readPackage(pkg) {
  if (pkg.name === "better-auth") {
    delete pkg.peerDependencies?.vitest;
    delete pkg.peerDependenciesMeta?.vitest; // both: one alone brings it back
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
