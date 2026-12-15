"use client";

import { useActionState, useState } from "react";
import { PlusIcon, Trash2Icon, PencilIcon } from "lucide-react";
import { updateSalesOrderAction } from "@/actions/ban-hang-actions";
import { ItemCombobox } from "@/components/forms/item-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, todayISO } from "@/lib/format";
import { INITIAL_FORM_STATE, type FormState } from "@/lib/form-state";
import { parsePackingSpecs } from "@/lib/packing-specs";
import { findCustomerSellingPrice } from "@/components/forms/sales-order-form";
import type { Customer, CustomerItemPrice, InventoryItem, SalesOrderItemRow, SalesOrderRow } from "@/lib/types";

type OrderLine = {
  id: string;
  itemId: string;
  commercialName: string;
  packingSpec: string;
  quantity: string;
  unitPrice: string;
};

export function EditSalesOrderDialog({
  order,
  customers,
  items,
  customerPrices = [],
}: {
  order: SalesOrderRow;
  customers: Customer[];
  items: InventoryItem[];
  customerPrices?: CustomerItemPrice[];
}) {
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState(order.customer_id);
  const [orderDate, setOrderDate] = useState(order.order_date || todayISO());
  const [deliveryDate, setDeliveryDate] = useState(order.delivery_date || "");
  const [note, setNote] = useState(order.note || "");
  const [saveCustomerPrices, setSaveCustomerPrices] = useState(true);

  const mapOrderLines = (orderItems: SalesOrderItemRow[]): OrderLine[] => {
    if (orderItems.length === 0) {
      return [{ id: "line-1", itemId: "", commercialName: "", packingSpec: "", quantity: "1", unitPrice: "0" }];
    }
    return orderItems.map((item, idx) => ({
      id: `line-${item.id || idx}`,
      itemId: item.item_id,
      commercialName: item.commercial_name || "",
      packingSpec: item.packing_spec || "",
      quantity: String(item.quantity),
      unitPrice: String(item.unit_price),
    }));
  };

  const [lines, setLines] = useState<OrderLine[]>(() => mapOrderLines(order.items));

  const resetForm = () => {
    setCustomerId(order.customer_id);
    setOrderDate(order.order_date || todayISO());
    setDeliveryDate(order.delivery_date || "");
    setNote(order.note || "");
    setLines(mapOrderLines(order.items));
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: `line-${Date.now()}`, itemId: "", commercialName: "", packingSpec: "", quantity: "1", unitPrice: "0" },
    ]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const updateItem = (id: string, itemId: string) => {
    const selected = items.find((i) => i.id === itemId);
    const specs = selected
      ? parsePackingSpecs(selected.packing_spec, selected.pack_size, selected.pack_unit, selected.unit)
      : [];
    const defaultSpec = specs.length > 0 ? specs[0].spec : (selected?.packing_spec || "");
    const matchedPrice = findCustomerSellingPrice(
      customerPrices,
      customerId,
      itemId,
      orderDate,
    );

    setLines((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              itemId,
              commercialName: selected ? (selected.commercial_name || selected.name) : "",
              packingSpec: defaultSpec,
              unitPrice: matchedPrice ? String(matchedPrice.unit_price) : "0",
            }
          : l,
      ),
    );
  };

  const updatePackingSpec = (id: string, value: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, packingSpec: value } : l)),
    );
  };

  const updateCommercialName = (id: string, value: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, commercialName: value } : l)),
    );
  };

  const updateQuantity = (id: string, value: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, quantity: value } : l)),
    );
  };

  const updateUnitPrice = (id: string, value: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, unitPrice: value } : l)),
    );
  };

  const totalAmount = lines.reduce((sum, l) => {
    const q = parseFloat(l.quantity) || 0;
    const p = parseFloat(l.unitPrice) || 0;
    return sum + q * p;
  }, 0);

  const [state, formAction, isPending] = useActionState(
    async (prev: FormState, data: FormData): Promise<FormState> => {
      const validLines = lines
        .filter((l) => l.itemId && (parseFloat(l.quantity) || 0) > 0)
        .map((l) => ({
          itemId: l.itemId,
          commercialName: l.commercialName.trim() || undefined,
          packingSpec: l.packingSpec.trim() || undefined,
          quantity: parseFloat(l.quantity) || 0,
          unitPrice: Math.max(parseFloat(l.unitPrice) || 0, 0),
        }));

      if (validLines.length === 0) {
        return {
          status: "error",
          message: "Vui lòng chọn ít nhất một mặt hàng và nhập số lượng lớn hơn 0.",
        };
      }

      data.set("items", JSON.stringify(validLines));
      const res = await updateSalesOrderAction(prev, data);
      if (res.status === "success") {
        setOpen(false);
      }
      return res;
    },
    INITIAL_FORM_STATE,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) resetForm();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-50 h-7.5 px-2 text-xs font-medium">
          <PencilIcon className="size-3 mr-1" /> Sửa
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-none sm:max-w-3xl lg:max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <PencilIcon className="size-5 text-amber-600 shrink-0" />
            <span>Sửa đơn bán hàng {order.code}</span>
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Quyền Quản trị viên: cập nhật thông tin khách hàng, ngày giao và danh sách mặt hàng.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={order.id} />

          {/* Thông tin chung */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor={`edit_cust_${order.id}`} className="text-xs sm:text-sm">
                Khách hàng *
              </Label>
              <Select
                name="customer_id"
                value={customerId}
                onValueChange={setCustomerId}
                required
              >
                <SelectTrigger id={`edit_cust_${order.id}`} className="w-full text-xs sm:text-sm">
                  <SelectValue placeholder="Chọn khách hàng" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs sm:text-sm">
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`edit_date_${order.id}`} className="text-xs sm:text-sm">
                Ngày đặt *
              </Label>
              <Input
                id={`edit_date_${order.id}`}
                name="order_date"
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                required
                className="text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`edit_del_${order.id}`} className="text-xs sm:text-sm">
                Ngày giao dự kiến
              </Label>
              <Input
                id={`edit_del_${order.id}`}
                name="delivery_date"
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Danh sách mặt hàng */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="font-semibold text-xs sm:text-sm">
                Danh sách mặt hàng bán *
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLine}
                className="h-7 sm:h-8 text-xs"
              >
                <PlusIcon className="size-3.5" /> Thêm mặt hàng
              </Button>
            </div>

            {/* Giao diện Mobile: dạng thẻ */}
            <div className="space-y-2.5 sm:hidden">
              {lines.map((line, idx) => {
                const selectedItem = items.find((i) => i.id === line.itemId);
                const availableSpecs = selectedItem
                  ? parsePackingSpecs(
                      selectedItem.packing_spec,
                      selectedItem.pack_size,
                      selectedItem.pack_unit,
                      selectedItem.unit,
                    )
                  : [];
                const numQty = parseFloat(line.quantity) || 0;
                const numPrice = parseFloat(line.unitPrice) || 0;
                const lineTotal = numQty * numPrice;

                return (
                  <div
                    key={line.id}
                    className="rounded-lg border bg-muted/20 p-3 space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0 space-y-1">
                        <ItemCombobox
                          items={items}
                          value={line.itemId}
                          onChange={(val) => updateItem(line.id, val)}
                          placeholder="Gõ tìm hoặc chọn mặt hàng..."
                        />
                        {line.itemId && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-muted-foreground shrink-0 font-medium">Tên in đơn:</span>
                            <Input
                              value={line.commercialName}
                              onChange={(e) => updateCommercialName(line.id, e.target.value)}
                              placeholder="Tên thương mại cho khách này..."
                              className="h-6 text-[11px] bg-white px-2"
                              title="Tên in trên phiếu giao hàng cho khách này"
                            />
                          </div>
                        )}
                        {availableSpecs.length > 1 ? (
                          <div className="space-y-1 pt-0.5">
                            <span className="text-[10px] font-semibold text-blue-700">
                              📦 Chọn quy cách ({availableSpecs.length}):
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {availableSpecs.map((specOpt) => {
                                const isSelected = (line.packingSpec || availableSpecs[0]?.spec) === specOpt.spec;
                                return (
                                  <button
                                    key={specOpt.spec}
                                    type="button"
                                    onClick={() => updatePackingSpec(line.id, specOpt.spec)}
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-all cursor-pointer ${
                                      isSelected
                                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                        : "bg-white text-neutral-700 border-neutral-300 hover:border-blue-400 hover:bg-blue-50/50"
                                    }`}
                                  >
                                    {specOpt.spec}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : availableSpecs.length === 1 ? (
                          <div className="text-[11px] text-blue-600 font-medium">
                            📦 Quy cách: {availableSpecs[0].spec}
                          </div>
                        ) : null}
                      </div>
                      {lines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-rose-600 shrink-0"
                          onClick={() => removeLine(line.id)}
                          title="Xóa dòng"
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Số lượng ({selectedItem?.unit ?? "—"})
                        </span>
                        <Input
                          type="number"
                          placeholder="0"
                          value={line.quantity}
                          min={0.001}
                          step="any"
                          onChange={(e) => updateQuantity(line.id, e.target.value)}
                          className="h-8 text-xs text-right font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Đơn giá bán (đ)
                        </span>
                        <Input
                          type="number"
                          placeholder="0"
                          value={line.unitPrice}
                          min={0}
                          step="1000"
                          onChange={(e) => updateUnitPrice(line.id, e.target.value)}
                          className="h-8 text-xs text-right"
                        />
                        {selectedItem && (
                          <div className="text-[10px] text-muted-foreground text-right">
                            Giá cost: {formatCurrency(selectedItem.unit_price)}
                            {numPrice > 0 && selectedItem.unit_price > 0 && numPrice < selectedItem.unit_price && (
                              <span className="ml-1 text-rose-600 font-semibold">(Thấp hơn cost!)</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t text-xs">
                      <span className="text-muted-foreground">Thành tiền:</span>
                      <span className="font-bold text-neutral-900">
                        {formatCurrency(lineTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Giao diện Desktop */}
            <div className="hidden sm:block rounded-lg border bg-card overflow-hidden">
              <div className="flex items-center gap-2 border-b bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground">
                <span className="w-8 text-center">STT</span>
                <span className="flex-1">Mặt hàng</span>
                <span className="w-24 text-right">Số lượng</span>
                <span className="w-16 text-center">ĐVT</span>
                <span className="w-32 text-right">Đơn giá (đ)</span>
                <span className="w-32 text-right">Thành tiền</span>
                <span className="w-9 text-center"></span>
              </div>

              <div className="max-h-72 divide-y overflow-y-auto">
                {lines.map((line, idx) => {
                  const selectedItem = items.find((i) => i.id === line.itemId);
                  const availableSpecs = selectedItem
                    ? parsePackingSpecs(
                        selectedItem.packing_spec,
                        selectedItem.pack_size,
                        selectedItem.pack_unit,
                        selectedItem.unit,
                      )
                    : [];
                  const numQty = parseFloat(line.quantity) || 0;
                  const numPrice = parseFloat(line.unitPrice) || 0;
                  const lineTotal = numQty * numPrice;

                  return (
                    <div
                      key={line.id}
                      className="flex items-center gap-2 px-3 py-2 hover:bg-muted/20 transition-colors"
                    >
                      <span className="w-8 text-center text-xs font-mono text-muted-foreground">
                        {idx + 1}
                      </span>

                      <div className="flex-1 space-y-1">
                        <ItemCombobox
                          items={items}
                          value={line.itemId}
                          onChange={(val) => updateItem(line.id, val)}
                          placeholder="Gõ tìm hoặc chọn mặt hàng..."
                        />
                        {line.itemId && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-muted-foreground shrink-0 font-medium">Tên in đơn:</span>
                            <Input
                              value={line.commercialName}
                              onChange={(e) => updateCommercialName(line.id, e.target.value)}
                              placeholder="Tên thương mại in cho khách này..."
                              className="h-6 text-[11px] bg-neutral-50 px-2 border-neutral-300"
                              title="Tên in trên phiếu giao hàng cho khách này"
                            />
                          </div>
                        )}
                        {availableSpecs.length > 1 ? (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[10px] font-semibold text-blue-700 shrink-0">
                              📦 Chọn quy cách ({availableSpecs.length}):
                            </span>
                            <div className="inline-flex flex-wrap gap-1">
                              {availableSpecs.map((specOpt) => {
                                const isSelected = (line.packingSpec || availableSpecs[0]?.spec) === specOpt.spec;
                                return (
                                  <button
                                    key={specOpt.spec}
                                    type="button"
                                    onClick={() => updatePackingSpec(line.id, specOpt.spec)}
                                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-all cursor-pointer ${
                                      isSelected
                                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                        : "bg-white text-neutral-700 border-neutral-300 hover:border-blue-400 hover:bg-blue-50/50"
                                    }`}
                                  >
                                    {specOpt.spec}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : availableSpecs.length === 1 ? (
                          <div className="text-[10px] text-blue-600 font-medium pt-0.5">
                            📦 Quy cách: {availableSpecs[0].spec}
                          </div>
                        ) : null}
                      </div>

                      <div className="w-24">
                        <Input
                          type="number"
                          placeholder="0"
                          value={line.quantity}
                          min={0.001}
                          step="any"
                          onChange={(e) => updateQuantity(line.id, e.target.value)}
                          className="h-8 text-xs text-right font-medium"
                        />
                      </div>

                      <span className="w-16 text-center text-xs font-medium text-muted-foreground truncate">
                        {selectedItem?.unit ?? "—"}
                      </span>

                      <div className="w-32">
                        <Input
                          type="number"
                          placeholder="0"
                          value={line.unitPrice}
                          min={0}
                          step="1000"
                          onChange={(e) => updateUnitPrice(line.id, e.target.value)}
                          className="h-8 text-xs text-right"
                        />
                        {selectedItem && (
                          <div className="mt-0.5 text-[10px] text-right leading-tight text-muted-foreground">
                            Cost: {formatCurrency(selectedItem.unit_price)}
                            {numPrice > 0 && selectedItem.unit_price > 0 && numPrice < selectedItem.unit_price && (
                              <div className="text-rose-600 font-semibold">Thấp hơn cost!</div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="w-32 text-right font-semibold text-xs text-neutral-900">
                        {formatCurrency(lineTotal)}
                      </div>

                      <div className="w-9 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-rose-600"
                          onClick={() => removeLine(line.id)}
                          disabled={lines.length === 1}
                          title="Xóa dòng"
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tổng cộng đơn hàng */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border bg-neutral-100/70 px-3.5 py-2.5 sm:px-4 sm:py-3">
              <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="save_customer_prices"
                  value="1"
                  checked={saveCustomerPrices}
                  onChange={(e) => setSaveCustomerPrices(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-sky-600"
                />
                <span>Lưu đơn giá mới vào lịch sử giá của khách hàng</span>
              </label>
              <div className="flex items-center justify-between sm:justify-end gap-3">
                <span className="font-semibold text-xs sm:text-sm">Tổng cộng mới:</span>
                <span className="text-lg sm:text-xl font-bold text-amber-700">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Ghi chú */}
          <div className="space-y-1.5">
            <Label htmlFor={`edit_note_${order.id}`} className="text-xs sm:text-sm">
              Ghi chú đơn hàng
            </Label>
            <Textarea
              id={`edit_note_${order.id}`}
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Địa chỉ giao cụ thể, ghi chú giờ giao..."
              className="h-16 resize-none text-xs sm:text-sm"
            />
          </div>

          {state.message && (
            <p
              className={`text-xs sm:text-sm ${
                state.status === "error" ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {state.message}
            </p>
          )}

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="w-full sm:w-auto text-xs sm:text-sm"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="w-full sm:w-auto text-xs sm:text-sm bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isPending ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
