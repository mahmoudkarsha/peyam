import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";

/** Says in a toast why an action was refused. */
export function useSayError() {
  const { t } = useTranslation();
  return (error: unknown) => toast.error(errorText(t, error));
}
