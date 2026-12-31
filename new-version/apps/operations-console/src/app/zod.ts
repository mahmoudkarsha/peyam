import { z } from "zod";

// Zod tries out whether it may make code from text. The Content Security Policy forbids that (SEC-HTTP-03), and the
// browser reports the try. This has to run before the first schema is made, so it is the first import of the app.
z.config({ jitless: true });
