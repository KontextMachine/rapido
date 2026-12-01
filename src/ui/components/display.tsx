/**
 * The display components: card, table, badge and avatar.
 */

import { useState, type ComponentPropsWithRef, type Key, type ReactNode } from "react";

import { ComponentStyles, cx } from "./styles.js";

/** The props of `Card`. Each native `<div>` prop applies too, except `title`. */
export interface CardProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** The heading of the card. */
  title?: ReactNode;
}

/** A themed box with an optional heading. */
export function Card({ title, className, children, ...rest }: CardProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <div {...rest} className={cx("rapido-card", className)}>
        {title === undefined ? null : <h3 className="rapido-card-title">{title}</h3>}
        {children}
      </div>
    </>
  );
}

/** One column of a `Table`. */
export interface TableColumn<Row> {
  /** The unique key of the column. */
  key: string;
  /** The text of the column header. */
  header: ReactNode;
  /**
   * Returns the cell content for a row. If you do not give it, the table shows
   * `row[key]` as text.
   */
  render?: (row: Row, index: number) => ReactNode;
}

/** The props of `Table`. Each native `<table>` prop applies too. */
export interface TableProps<Row> extends Omit<ComponentPropsWithRef<"table">, "children"> {
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  /** Returns the React key of a row. The default is the row index. */
  rowKey?: (row: Row, index: number) => Key;
  /** The table caption, for screen readers and as a visible title. */
  caption?: ReactNode;
  /** The content that the table shows when `rows` is empty. */
  empty?: ReactNode;
}

function cellText(row: unknown, key: string): ReactNode {
  if (typeof row !== "object" || row === null) {
    return null;
  }
  const value = (row as Record<string, unknown>)[key];
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  if (typeof value === "boolean") {
    return String(value);
  }
  return null;
}

/** A themed data table. */
export function Table<Row>({
  columns,
  rows,
  rowKey,
  caption,
  empty = "No data",
  className,
  ...rest
}: TableProps<Row>): ReactNode {
  return (
    <>
      <ComponentStyles />
      <div className="rapido-table-wrap">
        <table {...rest} className={cx("rapido-table", className)}>
          {caption === undefined ? null : <caption>{caption}</caption>}
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={rowKey === undefined ? index : rowKey(row, index)}>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {column.render === undefined
                        ? cellText(row, column.key)
                        : column.render(row, index)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** The colour of a badge or a toast. */
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger";

/** The props of `Badge`. Each native `<span>` prop applies too. */
export interface BadgeProps extends ComponentPropsWithRef<"span"> {
  /** The colour. The default is `"neutral"`. */
  tone?: Tone;
}

/** A small themed label, for example a status. */
export function Badge({ tone = "neutral", className, ...rest }: BadgeProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <span {...rest} className={cx("rapido-badge", className)} data-tone={tone} />
    </>
  );
}

/** The props of `Avatar`. Each native `<span>` prop applies too. */
export interface AvatarProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  /** The name of the person. The avatar shows its initials when it has no image. */
  name: string;
  /** The URL of the image. */
  src?: string;
  /** The width and the height in pixels. The default is 32. */
  size?: number;
}

/** Returns up to two initials of a name, for example `"AL"` for `"Ada Lovelace"`. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter((part) => part !== "")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

/**
 * A round picture of a person. If the image does not load, the avatar shows the
 * initials of `name`.
 */
export function Avatar({ name, src, size = 32, className, style, ...rest }: AvatarProps): ReactNode {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== undefined && src !== failedSrc;
  return (
    <>
      <ComponentStyles />
      <span
        role="img"
        aria-label={name}
        {...rest}
        className={cx("rapido-avatar", className)}
        style={{ width: size, height: size, fontSize: size * 0.4, ...style }}
      >
        {showImage ? (
          <img
            src={src}
            alt=""
            onError={() => {
              setFailedSrc(src);
            }}
          />
        ) : (
          <span aria-hidden="true">{initials(name)}</span>
        )}
      </span>
    </>
  );
}
