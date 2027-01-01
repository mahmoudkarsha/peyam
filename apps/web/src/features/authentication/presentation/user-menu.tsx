import { LanguageRadioItems } from "@newstarters/talk-ui/components/language-radio-items";
import { ThemeRadioItems } from "@newstarters/talk-ui/components/theme-radio-items";
import { UserAvatar } from "@newstarters/talk-ui/components/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@newstarters/talk-ui/primitives/sidebar";
import {
  ChevronsUpDownIcon,
  LanguagesIcon,
  LogOutIcon,
  SunMoonIcon,
  UserRoundIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { contentUrl } from "@/shared/media/content-url";
import { useChangeMe } from "../data/change-me";
import { useLogOut, useUser } from "../data/user-queries";
import { useOwnProfile } from "../data/own-profile";
import type { User } from "../domain/user";

/** The account at the foot of the menu: who is logged in, the own account, the language, the theme and logging out. */
export function UserMenu() {
  const { data: user } = useUser();
  return user ? <Menu user={user} /> : null;
}

function Menu({ user }: { user: User }) {
  const { t } = useTranslation();
  const { setOpenMobile } = useSidebar();
  const logOut = useLogOut();
  const navigate = useNavigate();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
            <span className="sr-only">{t("menu.account")}</span>
            <Who user={user} />
            <ChevronsUpDownIcon aria-hidden className="ms-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="min-w-56">
            <DropdownMenuItem
              onClick={() => {
                setOpenMobile(false);
              }}
              render={<Link to="/account" />}
            >
              <UserRoundIcon aria-hidden /> {t("account.title")}
            </DropdownMenuItem>
            <Choices />
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                void logOut.mutateAsync().then(() => navigate("/sign-in"));
              }}
            >
              <LogOutIcon aria-hidden /> {t("authentication.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Who({ user }: { user: User }) {
  const picture = useOwnProfile().data?.pictureFileId;
  return (
    <>
      <UserAvatar
        name={user.name}
        seed={user.id}
        image={picture === undefined ? undefined : contentUrl(picture, "SMALL")}
      />
      <span className="grid flex-1 text-start leading-tight">
        <span className="truncate font-medium">{user.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {user.email}
        </span>
      </span>
    </>
  );
}

function Choices() {
  const { t } = useTranslation();
  const change = useChangeMe();
  return (
    <DropdownMenuGroup>
      <SubMenu icon={<LanguagesIcon aria-hidden />} label={t("menu.language")}>
        <LanguageRadioItems
          onChoose={(locale) => {
            change.mutate({ locale });
          }}
        />
      </SubMenu>
      <SubMenu icon={<SunMoonIcon aria-hidden />} label={t("menu.theme")}>
        <ThemeRadioItems />
      </SubMenu>
    </DropdownMenuGroup>
  );
}

function SubMenu({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {icon} {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>{children}</DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
