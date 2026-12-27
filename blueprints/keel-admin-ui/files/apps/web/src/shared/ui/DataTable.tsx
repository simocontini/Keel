import "./admin-ui.css";
import type { ReactNode } from "react";
import { Checkbox } from "./Checkbox.tsx";
import { toggleRow, toggleVisible, visibleSelectionState } from "./data-table-selection.ts";
import { getMessages } from "./messages.ts";
import { Pagination } from "./Pagination.tsx";
import { Skeleton } from "./Skeleton.tsx";
import { SortMenu } from "./SortMenu.tsx";
import type { PaginationProps, SortDirection, SortState } from "./types.ts";

export interface DataTableColumn<Row> {
  id: string;
  header: string;
  kind?: "text" | "number" | "date";
  sortable?: boolean;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
}

export interface DataTableProps<Row> {
  ariaLabel: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  rowId: (row: Row) => string;
  /** Name read by screen readers on the row checkbox; the id by default. */
  rowLabel?: (row: Row) => string;
  sort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  selection?: ReadonlySet<string>;
  onSelectionChange?: (ids: ReadonlySet<string>) => void;
  /** Toolbar slot on the left, usually a SegmentedControl. */
  filters?: ReactNode;
  /** Toolbar slot on the right: SearchField, filters, columns. */
  tools?: ReactNode;
  /** Shown instead of the toolbar while the selection is not empty (BulkActionBar). */
  bulkActions?: ReactNode;
  rowActions?: (row: Row) => ReactNode;
  density?: "comfortable" | "compact";
  loading?: boolean;
  empty?: ReactNode;
  pagination?: PaginationProps;
}

const SKELETON_ROWS = 5;
const EMPTY_SELECTION: ReadonlySet<string> = new Set();

/**
 * Maps the table sort to the `aria-sort` value of a column.
 * @param sort current sort
 * @param columnId column id
 * @returns the ARIA value
 */
function ariaSort(sort: SortState | null | undefined, columnId: string): "ascending" | "descending" | "none" {
  if (sort?.columnId !== columnId) return "none";
  return sort.direction === "asc" ? "ascending" : "descending";
}

/** Header cell: a SortMenu trigger for sortable columns, plain text otherwise. */
function HeaderCell<Row>({ column, sort, onSortChange }: { column: DataTableColumn<Row>; sort?: SortState | null; onSortChange?: (sort: SortState | null) => void }) {
  const direction: SortDirection | null = sort?.columnId === column.id ? sort.direction : null;
  const isSortable = column.sortable === true && onSortChange !== undefined;
  return (
    <th scope="col" aria-sort={isSortable ? ariaSort(sort, column.id) : undefined} style={{ textAlign: column.align ?? "left" }}>
      {isSortable ? (
        <SortMenu
          column={{ label: column.header, kind: column.kind ?? "text" }}
          direction={direction}
          onChange={(next) => onSortChange(next === null ? null : { columnId: column.id, direction: next })}
        />
      ) : (
        column.header
      )}
    </th>
  );
}

/** Body rows, or skeleton rows while loading. */
function TableBody<Row>(props: DataTableProps<Row> & { selection: ReadonlySet<string>; isSelectable: boolean }) {
  const { columns, rows, rowId, rowLabel = rowId, selection, isSelectable, onSelectionChange, rowActions, loading = false } = props;
  const span = columns.length + (isSelectable ? 1 : 0) + (rowActions ? 1 : 0);
  if (loading) {
    return (
      <tbody aria-busy="true">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <tr key={index}>
            <td colSpan={span}>
              <Skeleton />
            </td>
          </tr>
        ))}
      </tbody>
    );
  }
  return (
    <tbody>
      {rows.map((row) => {
        const id = rowId(row);
        const isSelected = selection.has(id);
        return (
          <tr key={id} className={isSelected ? "is-selected" : undefined} aria-selected={isSelectable ? isSelected : undefined}>
            {isSelectable && (
              <td className="k-check-cell">
                <Checkbox label={<span className="k-sr">{getMessages().selectRow(rowLabel(row))}</span>} checked={isSelected} onChange={() => onSelectionChange?.(toggleRow(selection, id))} />
              </td>
            )}
            {columns.map((column) => (
              <td key={column.id} className={column.align === "right" || column.kind === "number" ? "k-num" : undefined}>
                {column.render(row)}
              </td>
            ))}
            {rowActions && <td className="k-actions-cell">{rowActions(row)}</td>}
          </tr>
        );
      })}
    </tbody>
  );
}

/** Default view of every list: toolbar or bulk bar, sortable headers, selection, empty state and pagination. */
export function DataTable<Row>(props: DataTableProps<Row>) {
  const { ariaLabel, columns, rows, rowId, sort, onSortChange, onSelectionChange, filters, tools, bulkActions, rowActions, density = "comfortable", loading = false, empty, pagination } = props;
  const selection = props.selection ?? EMPTY_SELECTION;
  const isSelectable = onSelectionChange !== undefined;
  const visibleIds = rows.map(rowId);
  const { isAll, isMixed } = visibleSelectionState(selection, visibleIds);
  const isEmpty = !loading && rows.length === 0;
  const hasToolbar = filters !== undefined || tools !== undefined;
  return (
    <section className="k-table-card" aria-label={ariaLabel}>
      {selection.size > 0 && bulkActions !== undefined ? (
        bulkActions
      ) : (
        hasToolbar && (
          <div className="k-toolbar">
            <div>{filters}</div>
            <div className="k-toolbar__right">{tools}</div>
          </div>
        )
      )}
      {isEmpty ? (
        empty
      ) : (
        <div className="k-table-scroll">
          <table className={density === "compact" ? "k-table k-table--compact" : "k-table"} aria-label={ariaLabel}>
            <thead>
              <tr>
                {isSelectable && (
                  <th scope="col" className="k-check-cell">
                    <Checkbox label={<span className="k-sr">{getMessages().selectAll}</span>} checked={isAll} indeterminate={isMixed} onChange={() => onSelectionChange(toggleVisible(selection, visibleIds))} />
                  </th>
                )}
                {columns.map((column) => (
                  <HeaderCell key={column.id} column={column} sort={sort} onSortChange={onSortChange} />
                ))}
                {rowActions && <th scope="col" className="k-actions-cell" />}
              </tr>
            </thead>
            <TableBody {...props} selection={selection} isSelectable={isSelectable} />
          </table>
        </div>
      )}
      {pagination !== undefined && (!isEmpty || pagination.page > 1) && <Pagination {...pagination} />}
    </section>
  );
}
