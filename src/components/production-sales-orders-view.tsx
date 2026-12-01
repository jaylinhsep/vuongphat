"use client";

import { useState } from "react";
import {
  CalendarIcon,
  EyeIcon,
  MapPinIcon,
  PackageIcon,
  PhoneIcon,
  PrinterIcon,
} from "lucide-react";
import { SalesOrderStatusBadge } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatNumber } from "@/lib/format";
import { formatPackingSpecSummary } from "@/lib/packing-specs";
import type { Role, SalesOrderRow } from "@/lib/types";

function getPackInfo(item: {
  quantity: number;
  pack_size?: number | null;
  pack_unit?: string | null;
  packing_spec?: string | null;
  item_unit?: string;
}): { count: number | null; unit: string } {
  const specText = formatPackingSpecSummary(
    item.packing_spec,
    item.pack_size,
    item.pack_unit,
    item.item_unit,
  );
  let packSize = 0;
  let packUnit = item.pack_unit || "kiện";

  if (specText) {
    const match = specText.match(/(\d+(?:[.,]\d+)?)/);
    if (match) packSize = parseFloat(match[1].replace(",", ".")) || 0;
    if (specText.includes("/")) {
      const afterSlash = specText.split("/").pop()?.split(",")[0]?.trim();
      if (afterSlash) packUnit = afterSlash;
    }
  }
  if (!packSize && item.pack_size && item.pack_size > 0) {
    packSize = item.pack_size;
  }
  if (packSize <= 0) return { count: null, unit: packUnit };
  const count =
    (item.item_unit || "kg").toLowerCase() === "kg"
      ? Math.round((item.quantity / packSize) * 100) / 100
      : item.quantity;
  return { count, unit: packUnit };
}

function getPackCount(item: {
  quantity: number;
  pack_size?: number | null;
  pack_unit?: string | null;
  packing_spec?: string | null;
  item_unit?: string;
}): number | null {
  return getPackInfo(item).count;
}

export function ProductionSalesOrdersView({
  orders,
  userRole,
  todayIso,
  tomorrowIso,
}: {
  orders: SalesOrderRow[];
  userRole: Role;
  todayIso: string;
  tomorrowIso: string;
}) {
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderRow | null>(null);
  const isProductionRole = userRole === "san_xuat";

  return (
    <>
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">
            {isProductionRole
              ? `Đơn hàng cần giao Hôm nay & Ngày mai (${orders.length})`
              : `Danh sách đơn hàng xuất giao (${orders.length})`}
          </CardTitle>
          {isProductionRole && (
            <p className="text-xs text-muted-foreground mt-1">
              Chỉ hiển thị đơn có lịch giao ngày {formatDate(todayIso)} (hôm nay) và {formatDate(tomorrowIso)} (ngày mai). Bấm vào đơn để xem chi tiết chuẩn bị hàng.
            </p>
          )}
        </CardHeader>
        <CardContent className="p-0 sm:p-6 sm:pt-0">
          {orders.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-center text-sm text-neutral-500 px-4">
              {isProductionRole
                ? `Không có đơn hàng nào cần giao trong hôm nay (${formatDate(todayIso)}) và ngày mai (${formatDate(tomorrowIso)}).`
                : "Không có đơn hàng nào."}
            </div>
          ) : (
            <>
              {/* MOBILE VIEW: Cards */}
              <div className="divide-y divide-neutral-200 border-t sm:hidden">
                {orders.map((order) => {
                  const targetDate = order.delivery_date || order.order_date;
                  const isToday = targetDate === todayIso;
                  const isTomorrow = targetDate === tomorrowIso;

                  return (
                    <div
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="p-4 space-y-3 bg-white active:bg-neutral-50 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-sm text-neutral-900">
                              {order.code}
                            </span>
                            {isToday && (
                              <span className="rounded bg-rose-100 text-rose-700 px-1.5 py-0.5 text-[10px] font-bold">
                                Giao hôm nay
                              </span>
                            )}
                            {isTomorrow && (
                              <span className="rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold">
                                Giao ngày mai
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-neutral-500 mt-0.5">
                            Ngày giao: {formatDate(targetDate)}
                          </div>
                        </div>
                        <SalesOrderStatusBadge status={order.status} />
                      </div>

                      <div className="text-xs space-y-1 bg-neutral-50 rounded p-2.5">
                        <div className="font-semibold text-neutral-900 text-sm">
                          {order.customer_name}
                        </div>
                        {order.customer_address && (
                          <div className="flex items-start gap-1 text-neutral-600">
                            <MapPinIcon className="h-3.5 w-3.5 text-neutral-400 shrink-0 mt-0.5" />
                            <span>{order.customer_address}</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-neutral-700">
                          Mặt hàng ({order.items.length}):
                        </div>
                        <div className="space-y-1">
                          {order.items.map((item) => {
                            const numPacks = getPackCount(item);
                            const specText = formatPackingSpecSummary(
                              item.packing_spec,
                              item.pack_size,
                              item.pack_unit,
                              item.item_unit,
                            );
                            return (
                              <div
                                key={item.id}
                                className="text-xs bg-neutral-100/70 rounded px-2.5 py-1.5 flex justify-between items-center"
                              >
                                <span className="font-semibold truncate pr-2">
                                  • {item.commercial_name || item.item_name}
                                </span>
                                <span className="font-bold text-neutral-900 shrink-0">
                                  {numPacks !== null
                                    ? `${numPacks} ${item.pack_unit || "kiện"} (${specText || item.quantity + item.item_unit})`
                                    : `${formatNumber(item.quantity)} ${item.item_unit}`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order);
                          }}
                        >
                          <EyeIcon className="h-3.5 w-3.5 mr-1" />
                          Xem chi tiết
                        </Button>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs text-blue-700 border-blue-200 bg-blue-50/50"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <a
                            href={`/ban-hang/in-phieu/${order.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <PrinterIcon className="h-3.5 w-3.5 mr-1" />
                            In phiếu
                          </a>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP VIEW: Table tối ưu vừa khít màn hình, icon In ở đầu dòng */}
              <div className="hidden sm:block overflow-x-auto border-t sm:border-y sm:rounded-md sm:border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-neutral-50/80">
                      <TableHead className="w-10 text-center">In</TableHead>
                      <TableHead className="w-36">Đơn hàng / Giao</TableHead>
                      <TableHead>Khách hàng & Địa chỉ</TableHead>
                      <TableHead>Mặt hàng cần giao</TableHead>
                      <TableHead className="w-28 text-center">Trạng thái</TableHead>
                      <TableHead className="w-24 text-center">Chi tiết</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => {
                      const targetDate = order.delivery_date || order.order_date;
                      const isToday = targetDate === todayIso;
                      const isTomorrow = targetDate === tomorrowIso;

                      return (
                        <TableRow
                          key={order.id}
                          onClick={() => setSelectedOrder(order)}
                          className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                        >
                          <TableCell
                            className="text-center px-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              asChild
                              size="icon-sm"
                              variant="ghost"
                              className="size-8 text-blue-700 hover:bg-blue-50"
                            >
                              <a
                                href={`/ban-hang/in-phieu/${order.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="In phiếu giao hàng"
                                aria-label="In phiếu giao hàng"
                              >
                                <PrinterIcon className="size-4" />
                              </a>
                            </Button>
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            <span className="font-mono font-bold text-neutral-900 block">
                              {order.code}
                            </span>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className="text-[11px] text-neutral-500">
                                {formatDate(targetDate)}
                              </span>
                              {isToday && (
                                <span className="rounded bg-rose-100 text-rose-700 px-1 py-0.2 text-[10px] font-bold">
                                  Hôm nay
                                </span>
                              )}
                              {isTomorrow && (
                                <span className="rounded bg-amber-100 text-amber-800 px-1 py-0.2 text-[10px] font-bold">
                                  Ngày mai
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs whitespace-normal max-w-[230px]">
                            <div className="font-bold text-neutral-900 leading-snug">
                              {order.customer_name}
                            </div>
                            {order.customer_address && (
                              <div className="text-neutral-500 text-[11px] line-clamp-2 mt-0.5">
                                {order.customer_address}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs whitespace-normal space-y-1">
                            {order.items.map((item) => {
                              const numPacks = getPackCount(item);
                              const specText = formatPackingSpecSummary(
                                item.packing_spec,
                                item.pack_size,
                                item.pack_unit,
                                item.item_unit,
                              );
                              return (
                                <div key={item.id} className="leading-snug">
                                  •{" "}
                                  <span className="font-semibold">
                                    {item.commercial_name || item.item_name}
                                  </span>
                                  :{" "}
                                  <span className="font-bold text-neutral-900">
                                    {formatNumber(item.quantity)} {item.item_unit}
                                  </span>
                                  {(specText || numPacks !== null) && (
                                    <span className="text-[11px] text-emerald-800 ml-1.5 font-medium bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 inline-block">
                                      {numPacks !== null
                                        ? `~ ${numPacks} ${item.pack_unit || "thùng"}`
                                        : ""}
                                      {specText ? ` (${specText})` : ""}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </TableCell>
                          <TableCell className="text-center whitespace-nowrap">
                            <SalesOrderStatusBadge status={order.status} />
                          </TableCell>
                          <TableCell
                            className="text-center whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7.5 px-2 text-xs"
                              onClick={() => setSelectedOrder(order)}
                            >
                              <EyeIcon className="h-3.5 w-3.5 mr-1" />
                              Chi tiết
                            </Button>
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

      {/* POPUP CHI TIẾT ĐƠN HÀNG ĐỂ CHUẨN BỊ HÀNG */}
      <Dialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null);
        }}
      >
        {selectedOrder && (
          <DialogContent className="w-[calc(100vw-1rem)] max-w-2xl max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6">
            <DialogHeader className="text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 pr-7">
                <DialogTitle className="flex items-center gap-2 text-base sm:text-lg min-w-0">
                  <PackageIcon className="size-5 text-primary shrink-0" />
                  <span className="truncate">Đơn hàng {selectedOrder.code}</span>
                </DialogTitle>
                <SalesOrderStatusBadge status={selectedOrder.status} />
              </div>
              <DialogDescription className="text-xs break-words">
                Thông tin chi tiết đơn hàng để bộ phận sản xuất & kho chuẩn bị hàng xuất giao.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 sm:space-y-4 min-w-0">
              {/* Thông tin khách & ngày giao */}
              <div className="rounded-lg border bg-neutral-50 p-3 space-y-2 text-xs sm:text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <span className="text-muted-foreground">Khách hàng:</span>
                    <p className="font-bold text-neutral-900 break-words">
                      {selectedOrder.customer_name}
                    </p>
                  </div>
                  <div className="flex items-start gap-2 sm:justify-end">
                    <CalendarIcon className="size-4 text-primary mt-0.5 shrink-0" />
                    <div>
                      <span className="text-muted-foreground">Lịch giao:</span>{" "}
                      <strong className="text-neutral-900">
                        {selectedOrder.delivery_date
                          ? formatDate(selectedOrder.delivery_date)
                          : `Giao ngay (${formatDate(selectedOrder.order_date)})`}
                      </strong>
                    </div>
                  </div>
                </div>
                {selectedOrder.customer_phone && (
                  <div className="flex items-center gap-1.5 text-neutral-700 text-xs">
                    <PhoneIcon className="size-3.5 text-neutral-400 shrink-0" />
                    <span>{selectedOrder.customer_phone}</span>
                  </div>
                )}
                {selectedOrder.customer_address && (
                  <div className="flex items-start gap-1.5 text-neutral-700 text-xs">
                    <MapPinIcon className="size-3.5 text-neutral-400 shrink-0 mt-0.5" />
                    <span className="break-words">{selectedOrder.customer_address}</span>
                  </div>
                )}
              </div>

              {/* MOBILE VIEW: Danh sách mặt hàng dạng thẻ gọn đẹp, không bị cắt ngang */}
              <div className="space-y-2 sm:hidden">
                <div className="text-xs font-semibold text-neutral-700">
                  Mặt hàng cần chuẩn bị ({selectedOrder.items.length}):
                </div>
                {selectedOrder.items.map((item, idx) => {
                  const pack = getPackInfo(item);
                  const specText = formatPackingSpecSummary(
                    item.packing_spec,
                    item.pack_size,
                    item.pack_unit,
                    item.item_unit,
                  );
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border bg-white p-3 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-neutral-900 break-words">
                            {idx + 1}. {item.commercial_name || item.item_name}
                          </p>
                          {item.commercial_name &&
                            item.commercial_name !== item.item_name && (
                              <p className="text-[11px] text-muted-foreground break-words">
                                Nội bộ: {item.item_name} ({item.item_code})
                              </p>
                            )}
                        </div>
                        {specText && (
                          <span className="shrink-0 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                            {specText}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">
                            Số kiện đóng gói:
                          </span>
                          <span className="font-bold text-emerald-700 text-sm">
                            {pack.count !== null ? `${pack.count} ${pack.unit}` : "—"}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground block text-[11px]">
                            Tổng trọng lượng:
                          </span>
                          <span className="font-bold text-neutral-900 text-sm">
                            {formatNumber(item.quantity)} {item.item_unit}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP VIEW: Bảng mặt hàng cần chuẩn bị */}
              <div className="hidden sm:block rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-neutral-50">
                      <TableHead className="w-10 text-center">STT</TableHead>
                      <TableHead>Tên hàng / Tên thương mại</TableHead>
                      <TableHead>Quy cách</TableHead>
                      <TableHead className="text-right">Số kiện</TableHead>
                      <TableHead className="text-right">Trọng lượng</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedOrder.items.map((item, idx) => {
                      const pack = getPackInfo(item);
                      const specText = formatPackingSpecSummary(
                        item.packing_spec,
                        item.pack_size,
                        item.pack_unit,
                        item.item_unit,
                      );
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="text-center text-xs text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="text-xs sm:text-sm">
                            <p className="font-bold text-neutral-900">
                              {item.commercial_name || item.item_name}
                            </p>
                            {item.commercial_name &&
                              item.commercial_name !== item.item_name && (
                                <p className="text-[11px] text-muted-foreground">
                                  Nội bộ: {item.item_name} ({item.item_code})
                                </p>
                              )}
                          </TableCell>
                          <TableCell className="text-xs font-medium text-blue-700">
                            {specText || "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs sm:text-sm font-bold text-emerald-700">
                            {pack.count !== null
                              ? `${pack.count} ${pack.unit}`
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs sm:text-sm font-bold">
                            {formatNumber(item.quantity)} {item.item_unit}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {selectedOrder.note && (
                <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                  <strong>Ghi chú đơn hàng:</strong> {selectedOrder.note}
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedOrder(null)}
              >
                Đóng
              </Button>
              <Button asChild>
                <a
                  href={`/ban-hang/in-phieu/${selectedOrder.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <PrinterIcon className="h-4 w-4 mr-1.5" />
                  In phiếu giao hàng
                </a>
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
