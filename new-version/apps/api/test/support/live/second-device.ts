import type { TestApp } from "../app.js";
import { type Member, PASSWORD } from "../people.js";
import { WEB } from "../requests.js";

/** The same person on another device, with a login of its own. */
export async function secondDeviceOf(
  test: TestApp,
  member: Member,
): Promise<Member> {
  const stranger = test.stranger({ Origin: WEB });
  const answer = await stranger
    .post("/api/auth/sign-in/email", {
      email: member.email,
      password: PASSWORD,
    })
    .expect(200);
  const cookie = (answer.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  const device = {
    ...member,
    ...test.stranger({ Origin: WEB, Cookie: cookie }),
  };
  const { organizationId } = member;
  await device
    .post("/api/auth/organization/set-active", { organizationId })
    .expect(200);
  return device;
}
