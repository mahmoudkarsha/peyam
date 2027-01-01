/** Of the test containers, which nobody else can reach. In its own file, because every test loads it, and the containers are slow to load. */
export const TEST_PASSWORD = "test-only";

/** The password of everybody whom `People` makes. */
export const LOGIN_PASSWORD = "a-long-enough-password";
