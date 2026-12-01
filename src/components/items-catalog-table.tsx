"use client";

import { useMemo, useState } from "react";
import { BoxesIcon, SearchIcon, XIcon } from "lucide-react";
import { DeleteItemDialog } from "@/components/forms/delete-item-dialog";
import { ItemFormDialog } from "@/components/forms/master-data-forms";
import { PackingSpecBadges } from "@/components/packing-spec-badges";
import { ItemTypeBadge } from "@/components/status-badges";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatQuantity } from "@/lib/format";
import type { InventoryItem, ItemType } from "@/lib/types";

type FilterType = "all" | ItemType;

const FILTER_TABS: {
  key: FilterType;
  label: string;
  addLabel: string;
  activeClass: string;
}[] = [
  {
    key: "all",
    label: "Tất cả",
    addLabel: "Thêm hàng hóa",
    activeClass: "bg-neutral-900 text-white border-neutral-900 shadow-xs",
  },
  {
    key: "nguyen_lieu",
    label: "Nguyên liệu",
    addLabel: "Thêm nguyên liệu",
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-xs",
  },
  {
    key: "ban_thanh_pham",
    label: "Bán thành phẩm",
    addLabel: "Thêm bán thành phẩm",
    activeClass: "bg-purple-600 text-white border-purple-600 shadow-xs",
  },
  {
    key: "thanh_pham",
    label: "Thành phẩm",
    addLabel: "Thêm thành phẩm",
    activeClass: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
  },
];

export function ItemsCatalogTable({
  items,
  canWrite,
}: {
  items: InventoryItem[];
  canWrite: boolean;
}) {
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [search, setSearch] = useState("");

  const counts = useMemo(() => {
    const map: Record<FilterType, number> = {
      all: items.length,
      nguyen_lieu: 0,
      ban_thanh_pham: 0,
      thanh_pham: 0,
    };
    for (const item of items) {
      if (item.type in map) {
        map[item.type] += 1;
      }
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterType !== "all" && item.type !== filterType) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.commercial_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, filterType, search]);

  const activeTab = FILTER_TABS.find((t) => t.key === filterType) ?? FILTER_TABS[0];

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BoxesIcon className="size-4 text-primary" /> Hàng hóa
            </CardTitle>
            <CardDescription className="mt-1">
              Hiển thị {filteredItems.length} / {items.length} mặt hàng đang được quản lý.
            </CardDescription>
          </div>
          {canWrite && (
            <ItemFormDialog
              defaultType={filterType === "all" ? "nguyen_lieu" : filterType}
              buttonLabel={activeTab.addLabel}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {/* 3 nút lọc nhanh + Tất cả */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((tab) => {
              const isActive = filterType === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterType(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? tab.activeClass
                      : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50 hover:border-neutral-300"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Ô tìm kiếm nhanh */}
          <div className="relative w-full sm:w-64">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã, tên hàng..."
              className="h-8 pl-8 pr-7 text-xs bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                aria-label="Xóa tìm kiếm"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã</TableHead>
                <TableHead className="whitespace-normal">Tên hàng hóa</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>ĐVT</TableHead>
                <TableHead>Quy cách đóng gói</TableHead>
                <TableHead className="text-right">Đơn giá</TableHead>
                <TableHead className="text-right">Tồn hiện tại</TableHead>
                {canWrite && <TableHead className="w-20 text-center">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canWrite ? 8 : 7}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    {items.length === 0
                      ? "Chưa có hàng hóa nào. Bấm “Thêm hàng hóa” để bắt đầu."
                      : "Không tìm thấy mặt hàng nào phù hợp với bộ lọc."}
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">{item.code}</TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="font-medium text-neutral-900 block">
                        {item.name}
                      </span>
                      {item.commercial_name && (
                        <span className="text-[11px] text-purple-700 block mt-0.5 font-normal">
                          TM: {item.commercial_name}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ItemTypeBadge type={item.type} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.unit}
                    </TableCell>
                    <TableCell className="text-xs">
                      <PackingSpecBadges
                        packingSpec={item.packing_spec}
                        packSize={item.pack_size}
                        packUnit={item.pack_unit}
                        unit={item.unit}
                      />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatCurrency(item.unit_price)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatQuantity(item.on_hand)} {item.unit}
                    </TableCell>
                    {canWrite && (
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <ItemFormDialog item={item} />
                          <DeleteItemDialog item={item} />
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
