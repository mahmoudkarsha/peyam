import * as z from "zod";
import { UpdateMeBody } from "@/shared/http/schemas";

/** The own name. */
export const nameSchema = UpdateMeBody.pick({ name: true }).required();

/** The password before something about the login changes. */
export const passwordSchema = z.object({ password: z.string() });
