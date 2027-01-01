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
  /** A line under the title that says what the page is for. */
  description?: ReactNode;
  /** A state after the title, such as a `StatusBadge`. */
  badge?: ReactNode;
  /** The page's main buttons, at the end of the line. */
  actions?: ReactNode;
}

/** What a route gives as its `handle`, so that the pages below it show a breadcrumb: `{ crumb: "orders.title" }`. */
export interface Crumb {
  /** The key of the text. */
  crumb: ParseKeys;
}

/** The top of every page: where the user is, what the page is called and what they can do there. */
export function PageHeader({
  title,
  description,
  badge,
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-6 grid gap-2">
      <title>{title}</title>
      <Breadcrumbs title={title} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

/** The pages above this one, as links. Nothing for a page of the menu. */
function Breadcrumbs({ title }: { title: string }) {
  const { t } = useTranslation();
  const parents = useParentCrumbs();
  if (parents.length === 0) return null;
  return (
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
