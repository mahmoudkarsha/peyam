import type { ParseKeys } from "i18next";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useMatches } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../primitives/breadcrumb";

/** Props of {@link PageHeader}. */
export interface PageHeaderProps {
  /** The page's name: its heading, the browser tab and the last breadcrumb. */
  title: string;
  /** The page's main buttons, on the right. */
  actions?: ReactNode;
}

/** What a route gives as its `handle`, so that the pages below it show a breadcrumb: `{ crumb: "orders.title" }`. */
export interface Crumb {
  /** The key of the text. */
  crumb: ParseKeys;
}

/** The top of every page: where the user is, what the page is called and what they can do there. */
export function PageHeader({ title, actions }: PageHeaderProps) {
  const { t } = useTranslation();
  const parents = useParentCrumbs();
  return (
    <header className="mb-6 grid gap-2">
      <title>{title}</title>
      {parents.length > 0 && (
        <Breadcrumb>
          <BreadcrumbList>
            {parents.map(({ label, to }) => (
              <Fragment key={to}>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link to={to} />}>
                    {t(label)}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </Fragment>
            ))}
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {actions}
      </div>
    </header>
  );
}

/** The routes above this page that have a `crumb` in their `handle`. */
function useParentCrumbs(): { label: ParseKeys; to: string }[] {
  const matches = useMatches();
  const current = withoutEndSlash(matches.at(-1)?.pathname ?? "");
  return matches.flatMap(({ handle, pathname }) => {
    const to = withoutEndSlash(pathname);
    return hasCrumb(handle) && to !== current
      ? [{ label: handle.crumb, to }]
      : [];
  });
}

const withoutEndSlash = (path: string) => path.replace(/(.)\/$/, "$1");

const hasCrumb = (handle: unknown): handle is Crumb =>
  typeof handle === "object" && handle !== null && "crumb" in handle;
