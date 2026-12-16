/** Names of the symbols defined in the SVG sprite at the top of index.html. */
export type IconName =
  | "feed" | "filters" | "clock" | "sources" | "bookmark" | "external" | "bell" | "bell-off" | "x" | "plus" | "minus"
  | "check" | "back" | "tag" | "users" | "pin" | "eye" | "phone" | "mail" | "send" | "shield";

interface IconProps {
  name: IconName;
  filled?: boolean;
}

export function Icon({ name, filled = false }: IconProps) {
  return (
    <svg className={filled ? "icon filled" : "icon"} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}
