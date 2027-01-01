import { useTranslation } from "react-i18next";
import { Button } from "../primitives/button";
import { NotFoundView } from "./not-found-view";

/** Props of {@link LoadError}. */
export interface LoadErrorProps {
  /** Why it couldn't be loaded: the `error` of the query. */
  error: Error;
  /** Loads it again: the `refetch` of the query. */
  onRetry: () => void;
}

/** Stands where the data would be when it couldn't be loaded, or doesn't exist. */
export function LoadError({ error, onRetry }: LoadErrorProps) {
  const { t } = useTranslation();
  // Asks for the values, not for the class ApiError: this folder doesn't know the API's client (UI-01c).
  if ("status" in error && error.status === 404) return <NotFoundView />;
  const isOverloaded = "code" in error && error.code === "OVERLOADED";
  return (
    <div role="alert" className="grid justify-items-start gap-3 py-6">
      <p>{t(isOverloaded ? "errors.OVERLOADED" : "page.loadFailed")}</p>
      <Button variant="outline" onClick={onRetry}>
        {t("page.tryAgain")}
      </Button>
    </div>
  );
}
