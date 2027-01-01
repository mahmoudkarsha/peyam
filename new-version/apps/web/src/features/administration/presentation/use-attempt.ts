import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";

/**
 * Runs an action of a button and says how it went. It fails as the action did, so that a confirmation stays open.
 */
export function useAttempt() {
  const { t } = useTranslation();
  return async (action: Promise<unknown>, done: string) => {
    try {
      await action;
      toast.success(done);
    } catch (error) {
      toast.error(errorText(t, error));
      throw error;
    }
  };
}
