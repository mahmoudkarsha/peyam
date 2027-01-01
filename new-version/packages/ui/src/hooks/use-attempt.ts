import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

/**
 * Runs an action of a button and says how it went. It fails as the action did, so that a confirmation stays open.
 *
 * @param textOf - What the user reads about a failure: the app knows its API's codes.
 */
export function useAttempt(textOf: (t: TFunction, error: unknown) => string) {
  const { t } = useTranslation();
  return async (action: Promise<unknown>, done: string) => {
    try {
      await action;
      toast.success(done);
    } catch (error) {
      toast.error(textOf(t, error));
      throw error;
    }
  };
}
