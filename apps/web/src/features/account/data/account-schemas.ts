import * as z from "zod";
import {
  UpdateMeBody,
  updateMyMemberProfileBodyBioMax,
} from "@/shared/http/schemas";

/** The own name. */
export const nameSchema = UpdateMeBody.pick({ name: true }).required();

/** The password before something about the login changes. */
export const passwordSchema = z.object({ password: z.string() });

/** The own bio, as long as the contract takes it. */
export const bioSchema = z.object({
  // The form drops an emptied field, and "" is what removes the bio.
  bio: z.string().max(updateMyMemberProfileBodyBioMax).default(""),
});
