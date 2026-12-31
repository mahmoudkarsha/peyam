import { Logger } from "@nestjs/common";
import type { Auth } from "./auth.js";
import { inOurForm } from "./in-our-form.js";

const logger = new Logger("LoginAnswer");

/** Lets the login library answer a request, in the form of all our answers. */
export async function loginAnswer(
  auth: Auth,
  request: Request,
): Promise<Response> {
  try {
    return await inOurForm(await auth.handler(request));
  } catch (error) {
    logger.error({ err: error }, "the login library failed");
    return inOurForm(new Response(null, { status: 500 }));
  }
}
