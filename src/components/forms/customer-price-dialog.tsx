"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  HistoryIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import {
  addCustomerItemPriceAction,
  deleteCustomerItemPriceAction,
} from "@/actions/ban-hang-actions";
import { ItemCombobox } from "@/components/forms/item-combobox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INITIAL_FORM_STATE } from "@/lib/form-state";
import { formatCurrency, formatDate, todayISO } from "@/lib/format";
import type { Customer, CustomerItemPrice, InventoryItem } from "@/lib/types";

export function CustomerPriceDialog({
  customer,
  items,
  prices,
  canWrite,
}: {
  customer: Customer;
  items: InventoryItem[];
  prices: CustomerItemPrice[];
  canWrite: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(todayISO());
  const [note, setNote] = useState("");

  const [addState, addAction, addPending] = useActionState(
    addCustomerItemPriceAction,
    INITIAL_FORM_STATE,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteCustomerItemPriceAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (addState.status === "success") {
      setUnitPrice("");
      setNote("");
      setEffectiveDate(todayISO());
    }
  }, [addState]);

  const itemMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  // Lọc giá của khách hàng này và sắp xếp mới nhất trước
  const customerPrices = useMemo(() => {
    return prices
      .filter((p) => p.customer_id === customer.id)
      .slice()
      .sort((a, b) => {
        if (a.effective_date !== b.effective_date) {
          return b.effective_date.localeCompare(a.effective_date);
        }
        return b.created_at.localeCompare(a.created_at);
      });
  }, [prices, customer.id]);

  // Tính giá hiện tại & chênh lệch so với lần trước cho từng mặt hàng
  const { currentByItem, previousByPriceId } = useMemo(() => {
    const byItem = new Map<string, CustomerItemPrice[]>();
    for (const p of customerPrices) {
      const list = byItem.get(p.item_id) ?? [];
      list.push(p);
      byItem.set(p.item_id, list);
    }

    const current = new Map<
      string,
      { latest: CustomerItemPrice; previous: CustomerItemPrice | null }
    >();
    const prevById = new Map<string, CustomerItemPrice | null>();

    for (const [itemId, list] of byItem.entries()) {
      current.set(itemId, {
        latest: list[0],
        previous: list.length > 1 ? list[1] : null,
      });
      for (let i = 0; i < list.length; i++) {
        prevById.set(list[i].id, i + 1 < list.length ? list[i + 1] : null);
      }
    }

    return { currentByItem: current, previousByPriceId: prevById };
  }, [customerPrices]);

  const selectedItem = selectedItemId ? itemMap.get(selectedItemId) : undefined;
  const selectedCurrent = selectedItemId ? currentByItem.get(selectedItemId)?.latest : undefined;

  const activeItemsCount = currentByItem.size;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          title="Thiết lập giá bán & lịch sử giá"
        >
          <TagIcon className="h-3.5 w-3.5 text-sky-600" />
          <span className="hidden sm:inline">Bảng giá</span>
          {activeItemsCount > 0 && (
            <Badge
              variant="secondary"
              className="ml-0.5 h-4 px-1 text-[10px] font-semibold bg-sky-100 text-sky-800"
            >
              {activeItemsCount}
            </Badge>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <TagIcon className="h-5 w-5 text-sky-600" />
            Bảng giá bán — {customer.name}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Thiết lập giá bán riêng cho từng mặt hàng. Mỗi lần tăng/giảm giá đều lưu thành một mốc lịch sử mới theo ngày áp dụng.
          </DialogDescription>
        </DialogHeader>

        {canWrite && (
          <form
            action={addAction}
            className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 sm:p-4 space-y-3"
          >
            <input type="hidden" name="customer_id" value={customer.id} />
            <input type="hidden" name="item_id" value={selectedItemId} />

            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sky-950">
              <PlusIcon className="h-4 w-4 text-sky-600" />
              Thêm / Điều chỉnh giá bán mới
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5 space-y-1">
                <Label className="text-xs">Mặt hàng *</Label>
                <ItemCombobox
                  items={items}
                  value={selectedItemId}
                  onChange={(val) => {
                    setSelectedItemId(val);
                    const existing = currentByItem.get(val)?.latest;
                    if (existing && !unitPrice) {
                      setUnitPrice(String(existing.unit_price));
                    }
                  }}
                  placeholder="Chọn thành phẩm..."
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <Label htmlFor={`price-${customer.id}`} className="text-xs">
                  Giá bán mới (đ) *
                </Label>
                <Input
                  id={`price-${customer.id}`}
                  name="unit_price"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="VD: 75000"
                  className="bg-white text-xs sm:text-sm"
                />
              </div>

              <div className="sm:col-span-4 space-y-1">
                <Label htmlFor={`date-${customer.id}`} className="text-xs">
                  Ngày áp dụng *
                </Label>
                <Input
                  id={`date-${customer.id}`}
                  name="effective_date"
                  type="date"
                  required
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="bg-white text-xs sm:text-sm"
                />
              </div>

              <div className="sm:col-span-9 space-y-1">
                <Label htmlFor={`note-${customer.id}`} className="text-xs">
                  Ghi chú lý do tăng/giảm giá
                </Label>
                <Input
                  id={`note-${customer.id}`}
                  name="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Tăng giá theo nguyên liệu, Chiết khấu khách thân thiết..."
                  className="bg-white text-xs sm:text-sm"
                />
              </div>

              <div className="sm:col-span-3 flex items-end">
                <Button
                  type="submit"
                  disabled={addPending || !selectedItemId}
                  className="w-full text-xs sm:text-sm"
                >
                  {addPending ? "Đang lưu..." : "Lưu mốc giá"}
                </Button>
              </div>
            </div>

            {selectedItem && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-white/80 px-3 py-2 text-xs border border-sky-100">
                <span>
                  Giá vốn (Cost BOM):{" "}
                  <strong className="text-slate-800">
                    {formatCurrency(selectedItem.unit_price)}/{selectedItem.unit}
                  </strong>
                </span>
                {selectedCurrent ? (
                  <span>
                    Giá bán hiện tại:{" "}
                    <strong className="text-emerald-700">
                      {formatCurrency(selectedCurrent.unit_price)}/{selectedItem.unit}
                    </strong>{" "}
                    <span className="text-muted-foreground">
                      (từ {formatDate(selectedCurrent.effective_date)})
                    </span>
                  </span>
                ) : (
                  <span className="text-amber-700">
                    Chưa thiết lập giá bán cho khách hàng này
                  </span>
                )}
              </div>
            )}

            {addState.status === "error" && (
              <p className="text-xs text-destructive">{addState.message}</p>
            )}
            {addState.status === "success" && (
              <p className="text-xs text-emerald-700 font-medium">{addState.message}</p>
            )}
          </form>
        )}

        {/* Giá đang áp dụng hiện tại */}
        <div className="space-y-2">
          <h4 className="text-xs sm:text-sm font-semibold text-foreground">
            Giá bán đang áp dụng ({activeItemsCount} mặt hàng)
          </h4>
          {activeItemsCount === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              Chưa có mặt hàng nào được thiết lập giá riêng cho khách hàng này.
            </p>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Mặt hàng</th>
                    <th className="px-3 py-2 font-medium text-right">Giá vốn (Cost)</th>
                    <th className="px-3 py-2 font-medium text-right">Giá bán hiện tại</th>
                    <th className="px-3 py-2 font-medium text-right">Lãi gộp</th>
                    <th className="px-3 py-2 font-medium">Ngày áp dụng</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {Array.from(currentByItem.entries()).map(([itemId, { latest, previous }]) => {
                    const item = itemMap.get(itemId);
                    const cost = item?.unit_price ?? 0;
                    const diffPrev = previous ? latest.unit_price - previous.unit_price : 0;
                    const margin = latest.unit_price - cost;
                    return (
                      <tr key={itemId} className="hover:bg-muted/30">
                        <td className="px-3 py-2">
                          <div className="font-medium">
                            {latest.item_name ?? item?.name ?? "Mặt hàng"}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono">
                            {latest.item_code ?? item?.code}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                          {formatCurrency(cost)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <div className="font-semibold text-sky-700">
                            {formatCurrency(latest.unit_price)}
                          </div>
                          {previous && diffPrev !== 0 && (
                            <div
                              className={`inline-flex items-center gap-0.5 text-[11px] ${
                                diffPrev > 0 ? "text-emerald-600" : "text-rose-600"
                              }`}
                            >
                              {diffPrev > 0 ? (
                                <ArrowUpIcon className="h-3 w-3" />
                              ) : (
                                <ArrowDownIcon className="h-3 w-3" />
                              )}
                              {diffPrev > 0 ? "+" : ""}
                              {formatCurrency(diffPrev)}
                            </div>
                          )}
                        </td>
                        <td
                          className={`px-3 py-2 text-right tabular-nums font-medium ${
                            margin >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {margin >= 0 ? "+" : ""}
                          {formatCurrency(margin)}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-xs">
                          {formatDate(latest.effective_date)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Lịch sử thay đổi giá */}
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-foreground">
            <HistoryIcon className="h-4 w-4 text-muted-foreground" />
            Lịch sử thay đổi giá ({customerPrices.length} mốc)
          </h4>
          {delState.status === "error" && (
            <p className="text-xs text-destructive">{delState.message}</p>
          )}
          {customerPrices.length === 0 ? (
            <p className="text-xs text-muted-foreground">Chưa có lịch sử giá.</p>
          ) : (
            <div className="rounded-lg border max-h-60 overflow-y-auto overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 text-left text-muted-foreground sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium">Ngày áp dụng</th>
                    <th className="px-3 py-2 font-medium">Mặt hàng</th>
                    <th className="px-3 py-2 font-medium text-right">Giá bán</th>
                    <th className="px-3 py-2 font-medium">Biến động</th>
                    <th className="px-3 py-2 font-medium">Ghi chú</th>
                    {canWrite && <th className="px-2 py-2 text-right">Xóa</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {customerPrices.map((p) => {
                    const prev = previousByPriceId.get(p.id);
                    const diff = prev ? p.unit_price - prev.unit_price : null;
                    return (
                      <tr key={p.id} className="hover:bg-muted/30">
                        <td className="px-3 py-1.5 whitespace-nowrap font-medium">
                          {formatDate(p.effective_date)}
                        </td>
                        <td className="px-3 py-1.5">
                          <span className="font-medium">{p.item_name ?? "—"}</span>
                          {p.item_code && (
                            <span className="ml-1.5 text-[10px] text-muted-foreground font-mono">
                              ({p.item_code})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums font-semibold">
                          {formatCurrency(p.unit_price)}
                        </td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          {diff === null ? (
                            <span className="text-muted-foreground">Giá đầu tiên</span>
                          ) : diff === 0 ? (
                            <span className="text-muted-foreground">Giữ nguyên</span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-0.5 font-medium ${
                                diff > 0 ? "text-emerald-600" : "text-rose-600"
                              }`}
                            >
                              {diff > 0 ? "+" : ""}
                              {formatCurrency(diff)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-muted-foreground max-w-[180px] truncate">
                          {p.note || "—"}
                        </td>
                        {canWrite && (
                          <td className="px-2 py-1.5 text-right">
                            <form action={delAction} className="inline">
                              <input type="hidden" name="id" value={p.id} />
                              <Button
                                type="submit"
                                variant="ghost"
                                size="icon"
                                disabled={delPending}
                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                title="Xóa mốc giá này"
                              >
                                <Trash2Icon className="h-3.5 w-3.5" />
                              </Button>
                            </form>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
