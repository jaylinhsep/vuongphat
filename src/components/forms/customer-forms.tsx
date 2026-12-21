"use client";

import { useActionState, useState } from "react";
import { PlusIcon, EditIcon, EyeIcon, FileTextIcon, MapPinIcon, PhoneIcon, StickyNoteIcon } from "lucide-react";
import {
  createCustomerAction,
  updateCustomerAction,
} from "@/actions/ban-hang-actions";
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
import { Textarea } from "@/components/ui/textarea";
import { INITIAL_FORM_STATE } from "@/lib/form-state";
import type { Customer } from "@/lib/types";

export function CreateCustomerDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (prev: typeof INITIAL_FORM_STATE, data: FormData) => {
      const res = await createCustomerAction(prev, data);
      if (res.status === "success") setOpen(false);
      return res;
    },
    INITIAL_FORM_STATE,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon /> Thêm khách hàng
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm khách hàng mới</DialogTitle>
          <DialogDescription>
            Nhập thông tin đối tác, khách sỉ hoặc chuỗi cửa hàng bán lẻ.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code">Mã khách hàng</Label>
              <Input
                id="code"
                name="code"
                placeholder="Tự sinh nếu để trống"
                className="font-mono uppercase"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Số điện thoại</Label>
              <Input id="phone" name="phone" placeholder="0909 xxx xxx" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Tên khách hàng / Cửa hàng *</Label>
            <Input id="name" name="name" required placeholder="Tên khách hàng" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tax_code">Mã số thuế</Label>
              <Input
                id="tax_code"
                name="tax_code"
                placeholder="VD: 0312345678"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Địa chỉ</Label>
              <Input id="address" name="address" placeholder="Địa chỉ giao hàng" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Ghi chú</Label>
            <Textarea
              id="note"
              name="note"
              placeholder="Yêu cầu giao nhận, chính sách chiết khấu..."
            />
          </div>

          {state.message && (
            <p
              className={`text-sm ${
                state.status === "error" ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Đang lưu..." : "Lưu khách hàng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditCustomerDialog({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    async (prev: typeof INITIAL_FORM_STATE, data: FormData) => {
      const res = await updateCustomerAction(prev, data);
      if (res.status === "success") setOpen(false);
      return res;
    },
    INITIAL_FORM_STATE,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" className="size-8">
          <EditIcon className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cập nhật khách hàng</DialogTitle>
          <DialogDescription>Mã khách hàng: {customer.code}</DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={customer.id} />

          <div className="space-y-2">
            <Label htmlFor="name">Tên khách hàng / Cửa hàng *</Label>
            <Input
              id="name"
              name="name"
              defaultValue={customer.name}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Số điện thoại</Label>
              <Input
                id="phone"
                name="phone"
                defaultValue={customer.phone ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit_tax_code">Mã số thuế</Label>
              <Input
                id="edit_tax_code"
                name="tax_code"
                defaultValue={customer.tax_code ?? ""}
                placeholder="VD: 0312345678"
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Địa chỉ</Label>
            <Input
              id="address"
              name="address"
              defaultValue={customer.address ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Ghi chú</Label>
            <Textarea
              id="note"
              name="note"
              defaultValue={customer.note ?? ""}
            />
          </div>

          {state.message && (
            <p
              className={`text-sm ${
                state.status === "error" ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Đang lưu..." : "Cập nhật"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CustomerDetailDialog({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="text-left font-medium text-foreground hover:text-sky-700 hover:underline underline-offset-2 transition-colors cursor-pointer flex items-center gap-1.5"
          title="Bấm để xem đầy đủ thông tin khách hàng"
        >
          <span>{customer.name}</span>
          <EyeIcon className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
        </button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">{customer.name}</DialogTitle>
          <DialogDescription className="font-mono text-xs">
            Mã khách hàng: {customer.code}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 rounded-lg border bg-muted/20 p-4 text-sm">
          <div className="flex items-start gap-2.5">
            <FileTextIcon className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Mã số thuế</p>
              <p className="font-mono font-medium">{customer.tax_code || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <PhoneIcon className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Số điện thoại</p>
              <p className="font-medium">{customer.phone || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPinIcon className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Địa chỉ</p>
              <p className="font-medium leading-relaxed">{customer.address || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <StickyNoteIcon className="h-4 w-4 text-neutral-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Ghi chú</p>
              <p className="text-neutral-700 whitespace-pre-wrap">{customer.note || "—"}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
