import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ButtonLink } from "./button-link";
import { Button } from "../primitives/button";

/** "Previous" and "Next" under a list. The API's cursor only knows the way forward, so "Previous" is the browser's "back". */
export function Pager({ nextCursor }: { nextCursor: string | undefined }) {
  const { t } = useTranslation();
  const [address] = useSearchParams();
  const navigate = useNavigate();
  const cameFromPager =
    (useLocation().state as { fromPager?: boolean } | null)?.fromPager === true;
  const isFirst = !address.has("cursor");
  if (isFirst && nextCursor === undefined) return null;

  return (
    <nav aria-label={t("list.pages")} className="flex justify-end gap-2 py-4">
      {!isFirst && cameFromPager && (
        <Button variant="outline" onClick={() => void navigate(-1)}>
          {t("list.previous")}
        </Button>
      )}
      {!isFirst && !cameFromPager && (
        <ButtonLink variant="outline" to={withCursor(address, undefined)}>
          {t("list.first")}
        </ButtonLink>
      )}
      {nextCursor !== undefined && (
        <ButtonLink
          variant="outline"
          to={withCursor(address, nextCursor)}
          state={{ fromPager: true }}
        >
          {t("list.next")}
        </ButtonLink>
      )}
    </nav>
  );
}

function withCursor(
  address: URLSearchParams,
  cursor: string | undefined,
): { search: string } {
  const next = new URLSearchParams(address);
  if (cursor === undefined) next.delete("cursor");
  else next.set("cursor", cursor);
  return { search: next.toString() };
}
