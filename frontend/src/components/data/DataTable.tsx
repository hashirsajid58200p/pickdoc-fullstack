import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  caption: string;
  emptyMessage?: string;
  loading?: boolean;
  stackOnMobile?: boolean;
}

export function DataTable<TData>({
  columns,
  data,
  caption,
  emptyMessage = 'No records match your current filters',
  loading = false,
  stackOnMobile = true,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      data-stack-mobile={stackOnMobile ? 'true' : 'false'}
      className="responsive-table-shell bg-[#FFFFFF] border border-[rgba(15,23,42,0.09)] rounded-[12px] shadow-card"
    >
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="border-b border-[rgba(15,23,42,0.08)]">
              {headerGroup.headers.map((header) => {
                const canSort = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    className="px-4 py-3 text-left text-[12px] font-medium text-[#64748B] whitespace-nowrap border-b border-[rgba(15,23,42,0.08)]"
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors cursor-pointer"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <Icon
                          name={
                            sorted === 'asc'
                              ? 'ph:caret-up'
                              : sorted === 'desc'
                                ? 'ph:caret-down'
                                : 'ph:caret-up-down'
                          }
                          size={14}
                          className="text-[#94A3B8]"
                        />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={`skeleton-${i}`} className="border-b border-[rgba(15,23,42,0.06)]">
                <td colSpan={columns.length} className="px-4 py-4">
                  <div className="h-4 w-full rounded bg-[#ECEFF4]" />
                </td>
              </tr>
            ))
          ) : table.getRowModel().rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-10 text-center text-[14px] text-[#64748B]"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  'border-b border-[rgba(15,23,42,0.06)] last:border-b-0 hover:bg-[#F8FAFC] transition-colors',
                )}
              >
                {row.getVisibleCells().map((cell) => {
                  const headerText =
                    typeof cell.column.columnDef.header === 'string'
                      ? cell.column.columnDef.header
                      : cell.column.id;
                  return (
                    <td
                      key={cell.id}
                      data-label={headerText}
                      className="px-4 py-3.5 text-[14px] text-[#0F172A] align-middle"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
