type Actions = Readonly<Record<string, readonly string[]>>;

/** Better Auth's statements as names: `{ file: ["read"] }` is "file:read". */
export type NamesOf<Statements extends Actions> = {
  [Thing in keyof Statements & string]: `${Thing}:${Statements[Thing][number]}`;
}[keyof Statements & string];

/**
 * Finds the permissions of role names, which Better Auth keeps as "admin,member". An unknown role gives none.
 *
 * @param _all - Everything that can be done. Only its type is used: it says which names there can be.
 */
export function finderOf<Statements extends Actions>(
  _all: Statements,
  roles: Readonly<Record<string, { readonly statements: Actions }>>,
): (roleNames: string | null | undefined) => readonly NamesOf<Statements>[] {
  const known = new Map(
    Object.entries(roles).map(([name, { statements }]) => [name, statements]),
  );
  return (roleNames) => {
    const all = (roleNames ?? "")
      .split(",")
      .flatMap((name) => Object.entries(known.get(name) ?? {}))
      .flatMap(([thing, actions]) =>
        actions.map((action) => `${thing}:${action}` as NamesOf<Statements>),
      );
    return [...new Set(all)];
  };
}
