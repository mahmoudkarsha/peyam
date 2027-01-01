import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { ButtonLink } from "@/shared/ui/components/button-link";
import { Button } from "@/shared/ui/primitives/button";
import { useLogOut, useUser } from "../data/authentication-queries";

/** Who is logged in, and the way out. For a visitor: the way in. */
export function UserMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useUser();
  const logOut = useLogOut();
  if (user === undefined) return null;
  if (user === null) {
    return (
      <ButtonLink variant="outline" to="/login">
        {t("authentication.logIn")}
      </ButtonLink>
    );
  }

  return (
    <div className="grid justify-items-start gap-2 p-3">
      <p className="text-sm">{user.name}</p>
      <Button
        variant="outline"
        disabled={logOut.isPending}
        onClick={() => {
          logOut.mutate(undefined, {
            onSuccess: () => void navigate("/login"),
          });
        }}
      >
        {t("authentication.logOut")}
      </Button>
      {logOut.isError && <p role="alert">{t("errors.INTERNAL_ERROR")}</p>}
    </div>
  );
}
