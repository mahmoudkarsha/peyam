import { setupServer } from "msw/node";

/** The API of the tests. Each test says what it answers. */
export const server = setupServer();
