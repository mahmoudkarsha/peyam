import { setupServer } from "msw/node";
import { planAnswers } from "./plan";

/** The API of the tests. Each test says what it answers. */
export const server = setupServer(...planAnswers());
