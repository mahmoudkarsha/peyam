import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { appConfig } from "@/shared/config/app-config";
import { apiFetch } from "@/shared/http";

/** Better Auth's client. A call returns the data of the answer, or throws an `ApiError` like every other call. */
export const authClient = createAuthClient({
  baseURL: appConfig.apiUrl,
  // Without this, it loads the whole app again after a login.
  disableDefaultFetchPlugins: true,
  fetchOptions: {
    throw: true,
    customFetchImpl: sendWithApiFetch,
  },
  plugins: [
    // The column of the admin plugin on the backend (AUTHZ-ROLE-02a).
    inferAdditionalFields({ user: { role: { type: "string", input: false } } }),
  ],
});

/** Then a refusal, a lost connection and a wrong address are the same errors as everywhere (API-GEN-05). */
async function sendWithApiFetch(
  url: string | URL | Request,
  options: RequestInit = {},
): Promise<Response> {
  const path = url instanceof Request ? url.url : url.toString();
  return Response.json((await apiFetch(path, options)) ?? null);
}
