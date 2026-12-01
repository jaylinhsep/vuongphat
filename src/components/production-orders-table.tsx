"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  PrinterIcon,
  RotateCcwIcon,
  SearchIcon,
  UserCheckIcon,
} from "lucide-react";
import { ConfirmOrderButton } from "@/components/forms/confirm-order-button";
import { DeleteProductionOrderDialog } from "@/components/forms/delete-production-order-dialog";
import { EditProductionOrderDialog } from "@/components/forms/edit-production-order-dialog";
import { ItemTypeBadge, ProductionStatusBadge } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDate,
  formatDateTime,
  formatQuantity,
  todayISO,
} from "@/lib/format";
import type { BomRow, Item, ProductionRow, Role } from "@/lib/types";

type SortKey = "planned_date" | "quantity" | "status" | "performer";
type SortDir = "asc" | "desc";

function getEffectiveQuantity(order: ProductionRow): number {
  return order.status === "hoan_thanh" && order.actual_quantity != null
    ? order.actual_quantity
    : order.quantity;
}

function SortIcon({
  active,
  dir,
}: {
  active: boolean;
  dir: SortDir;
}) {
  if (!active) return <ArrowUpDownIcon className="size-3.5 opacity-40" />;
  return dir === "asc" ? (
    <ArrowUpIcon className="size-3.5 text-primary" />
  ) : (
    <ArrowDownIcon className="size-3.5 text-primary" />
  );
}

export function ProductionOrdersTable({
  orders,
  products,
  boms,
  userRole,
  canInputCost,
}: {
  orders: ProductionRow[];
  products: Item[];
  boms: BomRow[];
  userRole: Role;
  canInputCost: boolean;
}) {
  const isProductionRole = userRole === "san_xuat";
  const isAdmin = userRole === "admin";
  const today = todayISO();

  const bomProductIds = useMemo(
    () => new Set(boms.map((bom) => bom.product_id)),
    [boms],
  );

  // Bộ lọc cho Admin / Kho
  const [dateFilter, setDateFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [performerFilter, setPerformerFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  // Sắp xếp
  const [sortKey, setSortKey] = useState<SortKey>("planned_date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const performerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.completed_by_name) set.add(o.completed_by_name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [orders]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "quantity" || key === "planned_date" ? "desc" : "asc");
    }
  };

  const resetFilters = () => {
    setDateFilter("");
    setTypeFilter("all");
    setPerformerFilter("all");
    setStatusFilter("all");
    setSearch("");
  };

  const filteredAndSorted = useMemo(() => {
    const list = orders.filter((order) => {
      // Vai trò Sản xuất: chỉ hiện lệnh của ngày sản xuất (hôm nay) và chưa nghiệm thu
      if (isProductionRole) {
        return order.planned_date === today && order.status === "cho_xac_nhan";
      }

      if (dateFilter && order.planned_date !== dateFilter) return false;
      if (typeFilter !== "all" && order.product_type !== typeFilter) return false;
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (performerFilter === "__none__" && order.completed_by_name) return false;
      if (
        performerFilter !== "all" &&
        performerFilter !== "__none__" &&
        order.completed_by_name !== performerFilter
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          order.code.toLowerCase().includes(q) ||
          order.product_name.toLowerCase().includes(q) ||
          order.product_code.toLowerCase().includes(q) ||
          (order.completed_by_name ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "planned_date") {
        cmp = a.planned_date.localeCompare(b.planned_date);
        if (cmp === 0) cmp = a.created_at.localeCompare(b.created_at);
      } else if (sortKey === "quantity") {
        cmp = getEffectiveQuantity(a) - getEffectiveQuantity(b);
      } else if (sortKey === "status") {
        cmp = a.status.localeCompare(b.status);
      } else if (sortKey === "performer") {
        cmp = (a.completed_by_name ?? "zzz").localeCompare(
          b.completed_by_name ?? "zzz",
          "vi",
        );
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [
    orders,
    isProductionRole,
    today,
    dateFilter,
    typeFilter,
    statusFilter,
    performerFilter,
    search,
    sortKey,
    sortDir,
  ]);

  // Tính tổng sản lượng theo từng ĐVT trong danh sách đang lọc
  const totalSummaryByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of filteredAndSorted) {
      const u = (order.product_unit || "kg").toUpperCase();
      map.set(u, (map.get(u) ?? 0) + getEffectiveQuantity(order));
    }
    return Array.from(map.entries());
  }, [filteredAndSorted]);

  const hasActiveFilters =
    Boolean(dateFilter) ||
    typeFilter !== "all" ||
    performerFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(search.trim());

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base sm:text-lg">
              {isProductionRole
                ? `Lệnh sản xuất cần thực hiện hôm nay (${formatDate(today)})`
                : `Danh sách lệnh sản xuất (${filteredAndSorted.length})`}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm mt-0.5">
              {isProductionRole
                ? "Chỉ hiển thị các lệnh sản xuất của ngày hôm nay. Khi bấm Nghiệm thu hoàn thành, lệnh sẽ tự động ẩn đi."
                : "Bấm “Nghiệm thu” trên lệnh đang chờ để trừ kho theo định lượng BOM và ghi nhận nhân viên thực hiện."}
            </CardDescription>
          </div>

          {!isProductionRole && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-blue-50/70 border-blue-200 px-3 py-1.5 text-xs">
              <span className="text-blue-900 font-medium">
                Tổng sản lượng đang lọc:
              </span>
              {totalSummaryByUnit.length === 0 ? (
                <strong className="text-blue-800">0</strong>
              ) : (
                totalSummaryByUnit.map(([unit, qty], idx) => (
                  <strong key={unit} className="text-blue-800 font-bold">
                    {idx > 0 ? " + " : ""}
                    {formatQuantity(qty)} {unit}
                  </strong>
                ))
              )}
            </div>
          )}
        </div>

        {/* Bộ lọc dành cho Admin / Kho */}
        {!isProductionRole && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 pt-2 border-t">
            <div className="relative lg:col-span-2">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-2 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã lệnh, tên hàng, nhân viên..."
                className="h-8 pl-8 text-xs bg-white"
              />
            </div>

            <div className="flex items-center gap-1">
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-8 text-xs bg-white flex-1"
                title="Lọc theo ngày kế hoạch"
              />
              <Button
                type="button"
                variant={dateFilter === today ? "default" : "outline"}
                size="sm"
                className="h-8 px-2 text-[11px] shrink-0"
                onClick={() => setDateFilter(dateFilter === today ? "" : today)}
                title="Lọc nhanh hôm nay"
              >
                <CalendarIcon className="size-3 mr-1" />
                Hôm nay
              </Button>
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 text-xs bg-white">
                <SelectValue placeholder="Loại hàng" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả loại hàng</SelectItem>
                <SelectItem value="thanh_pham">Thành phẩm</SelectItem>
                <SelectItem value="ban_thanh_pham">Bán thành phẩm</SelectItem>
              </SelectContent>
            </Select>

            <Select value={performerFilter} onValueChange={setPerformerFilter}>
              <SelectTrigger className="h-8 text-xs bg-white">
                <SelectValue placeholder="Nhân viên thực hiện" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả nhân viên</SelectItem>
                <SelectItem value="__none__">Chưa nghiệm thu</SelectItem>
                {performerOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-8 text-xs bg-white flex-1">
                  <SelectValue placeholder="Trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả trạng thái</SelectItem>
                  <SelectItem value="cho_xac_nhan">Chờ xác nhận</SelectItem>
                  <SelectItem value="hoan_thanh">Hoàn thành</SelectItem>
                  <SelectItem value="huy">Đã hủy</SelectItem>
                </SelectContent>
              </Select>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={resetFilters}
                  title="Xóa bộ lọc"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcwIcon className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="p-0 sm:p-6 sm:pt-0">
        {filteredAndSorted.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {isProductionRole
              ? `Không còn lệnh sản xuất nào chờ nghiệm thu trong ngày hôm nay (${formatDate(today)}).`
              : "Không có lệnh sản xuất nào phù hợp với bộ lọc."}
          </div>
        ) : (
          <>
            {/* MOBILE VIEW: Cards */}
            <div className="divide-y divide-neutral-200 border-t sm:hidden">
              {filteredAndSorted.map((order) => {
                const missingBom =
                  order.status === "cho_xac_nhan" &&
                  !bomProductIds.has(order.product_id);
                return (
                  <div key={order.id} className="p-4 space-y-3 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-sm text-neutral-900">
                          {order.code}
                        </span>
                        <span className="text-xs text-neutral-500 ml-2">
                          {formatDate(order.planned_date)}
                        </span>
                      </div>
                      <ProductionStatusBadge status={order.status} />
                    </div>

                    <div className="bg-neutral-50 rounded p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-neutral-900 text-sm">
                          {order.product_name}
                        </span>
                        {order.product_type && (
                          <ItemTypeBadge type={order.product_type} />
                        )}
                      </div>
                      <div className="flex justify-between text-xs text-neutral-600">
                        <span>Mã: {order.product_code}</span>
                        <span className="font-semibold text-neutral-900">
                          {formatQuantity(getEffectiveQuantity(order))}{" "}
                          {order.product_unit}
                        </span>
                      </div>
                      {missingBom && (
                        <p className="text-[11px] text-rose-600 font-medium">
                          Thiếu công thức BOM
                        </p>
                      )}
                      {order.waste_quantity ? (
                        <p className="text-[11px] text-rose-600">
                          Hao hụt: {formatQuantity(order.waste_quantity)}{" "}
                          {order.product_unit}
                        </p>
                      ) : null}
                    </div>

                    {order.completed_by_name && (
                      <div className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                        <UserCheckIcon className="size-3.5" />
                        Thực hiện: {order.completed_by_name}
                      </div>
                    )}

                    {order.completed_at && (
                      <div className="text-xs text-neutral-500">
                        Hoàn thành lúc: {formatDateTime(order.completed_at)}
                      </div>
                    )}

                    {order.note && (
                      <div className="text-xs text-neutral-600 italic">
                        Ghi chú: {order.note}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t">
                      <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                        <a
                          href={`/san-xuat/in-lenh/${order.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <PrinterIcon className="h-3.5 w-3.5 mr-1" />
                          In lệnh
                        </a>
                      </Button>
                      {order.status === "cho_xac_nhan" && (
                        <ConfirmOrderButton
                          orderId={order.id}
                          orderCode={order.code}
                          productName={order.product_name}
                          plannedQuantity={order.quantity}
                          productUnit={order.product_unit}
                          canInputCost={canInputCost}
                        />
                      )}
                      {isAdmin && (
                        <div className="flex items-center gap-1 border-l pl-1.5 ml-0.5">
                          <EditProductionOrderDialog
                            order={order}
                            products={products}
                            boms={boms}
                          />
                          <DeleteProductionOrderDialog order={order} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP VIEW: Table tối ưu vừa khít màn hình, không kéo ngang */}
            <div className="hidden sm:block overflow-x-auto border-t sm:border-y sm:rounded-md sm:border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">In</TableHead>
                    <TableHead className="w-28">Mã lệnh</TableHead>
                    <TableHead>Sản phẩm / Loại</TableHead>
                    <TableHead className="text-right w-24">
                      <button
                        type="button"
                        onClick={() => toggleSort("quantity")}
                        className="inline-flex items-center gap-1 font-medium hover:text-foreground ml-auto cursor-pointer"
                      >
                        Sản lượng
                        <SortIcon active={sortKey === "quantity"} dir={sortDir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-28">
                      <button
                        type="button"
                        onClick={() => toggleSort("planned_date")}
                        className="inline-flex items-center gap-1 font-medium hover:text-foreground cursor-pointer"
                      >
                        Ngày KH
                        <SortIcon active={sortKey === "planned_date"} dir={sortDir} />
                      </button>
                    </TableHead>
                    <TableHead className="w-32">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 font-medium hover:text-foreground cursor-pointer"
                      >
                        Trạng thái
                        <SortIcon active={sortKey === "status"} dir={sortDir} />
                      </button>
                    </TableHead>
                    {!isProductionRole && (
                      <TableHead className="w-36">
                        <button
                          type="button"
                          onClick={() => toggleSort("performer")}
                          className="inline-flex items-center gap-1 font-medium hover:text-foreground cursor-pointer"
                        >
                          Nhân viên
                          <SortIcon active={sortKey === "performer"} dir={sortDir} />
                        </button>
                      </TableHead>
                    )}
                    <TableHead className="max-w-[140px]">Ghi chú</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAndSorted.map((order) => {
                    const missingBom =
                      order.status === "cho_xac_nhan" &&
                      !bomProductIds.has(order.product_id);
                    return (
                      <TableRow key={order.id}>
                        <TableCell className="text-center px-2">
                          <Button
                            asChild
                            size="icon-sm"
                            variant="ghost"
                            className="size-8 text-neutral-600 hover:text-primary"
                          >
                            <a
                              href={`/san-xuat/in-lenh/${order.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="In lệnh sản xuất"
                              aria-label="In lệnh sản xuất"
                            >
                              <PrinterIcon className="size-4" />
                            </a>
                          </Button>
                        </TableCell>
                        <TableCell className="font-mono text-xs whitespace-nowrap">
                          {order.code}
                        </TableCell>
                        <TableCell className="whitespace-normal min-w-[160px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-medium leading-snug">{order.product_name}</p>
                            {order.product_type && (
                              <ItemTypeBadge type={order.product_type} />
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {order.product_code}
                          </p>
                          {missingBom && (
                            <p className="mt-0.5 text-[11px] text-rose-600">
                              Thiếu công thức BOM
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap">
                          {order.status === "hoan_thanh" &&
                          order.actual_quantity != null ? (
                            <>
                              <div>
                                {formatQuantity(order.actual_quantity)}{" "}
                                <span className="text-xs font-normal text-muted-foreground">
                                  {order.product_unit}
                                </span>
                              </div>
                              {order.waste_quantity ? (
                                <span className="block text-[11px] font-normal text-rose-600">
                                  Hao hụt: {formatQuantity(order.waste_quantity)}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <>
                              {formatQuantity(order.quantity)}{" "}
                              <span className="text-xs font-normal text-muted-foreground">
                                {order.product_unit}
                              </span>
                            </>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap text-xs">
                          {formatDate(order.planned_date)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <ProductionStatusBadge status={order.status} />
                          {order.completed_at && (
                            <span className="block text-[10px] text-muted-foreground mt-0.5">
                              {formatDateTime(order.completed_at)}
                            </span>
                          )}
                        </TableCell>
                        {!isProductionRole && (
                          <TableCell className="whitespace-nowrap">
                            {order.completed_by_name ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-200">
                                <UserCheckIcon className="size-3" />
                                {order.completed_by_name}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </TableCell>
                        )}
                        <TableCell
                          className="max-w-[140px] truncate text-xs text-muted-foreground"
                          title={order.note ?? undefined}
                        >
                          {order.note ?? "—"}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {order.status === "cho_xac_nhan" ? (
                              <ConfirmOrderButton
                                orderId={order.id}
                                orderCode={order.code}
                                productName={order.product_name}
                                plannedQuantity={order.quantity}
                                productUnit={order.product_unit}
                                canInputCost={canInputCost}
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground mr-1">
                                Đã nhập kho
                              </span>
                            )}
                            {isAdmin && (
                              <>
                                <EditProductionOrderDialog
                                  order={order}
                                  products={products}
                                  boms={boms}
                                />
                                <DeleteProductionOrderDialog order={order} />
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
