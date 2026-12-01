"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CalendarCheckIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { recordAttendanceAction } from "@/actions/nhan-su-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { initialFormState } from "@/lib/form-state";
import { todayISO } from "@/lib/format";
import type { Employee } from "@/lib/types";

export function AttendanceForm({ employees }: { employees: Employee[] }) {
  const [employeeId, setEmployeeId] = useState("");
  const [leaveType, setLeaveType] = useState("0");
  const [days, setDays] = useState("0");
  const [note, setNote] = useState("Nghỉ phép");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    recordAttendanceAction,
    initialFormState,
  );

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message);
      formRef.current?.reset();
      setEmployeeId("");
      setLeaveType("0");
      setDays("0");
      setNote("Nghỉ phép");
    } else if (state.status === "error") {
      toast.error(state.message);
    }
  }, [state]);

  const handleLeaveTypeChange = (val: string) => {
    setLeaveType(val);
    if (val === "0") {
      setDays("0");
      setNote("Nghỉ phép cả ngày");
    } else if (val === "0.5") {
      setDays("0.5");
      setNote("Nghỉ phép nửa ngày");
    } else if (val === "2") {
      setDays("2");
      setNote("Tăng ca / Làm thêm");
    } else if (val === "sunday") {
      setDays("1");
      setNote("Làm thêm Chủ Nhật");
    }
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2">
          <Label>Nhân viên</Label>
          <Select
            name="employee_id"
            value={employeeId}
            onValueChange={setEmployeeId}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Chọn nhân viên" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((employee) => (
                <SelectItem key={employee.id} value={employee.id}>
                  {employee.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="att-date">Ngày nghỉ / điều chỉnh</Label>
          <Input
            id="att-date"
            name="work_date"
            type="date"
            defaultValue={todayISO()}
            required
          />
        </div>
        <div className="space-y-2">
          <Label>Loại ghi nhận</Label>
          <Select value={leaveType} onValueChange={handleLeaveTypeChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Nghỉ cả ngày (-1 công)</SelectItem>
              <SelectItem value="0.5">Nghỉ nửa ngày (-0.5 công)</SelectItem>
              <SelectItem value="2">Tăng ca ngày thường (+1 công)</SelectItem>
              <SelectItem value="sunday">Làm thêm Chủ Nhật (+1 công)</SelectItem>
              <SelectItem value="custom">Tùy chỉnh số công</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="att-days">Số công ngày đó</Label>
          <Input
            id="att-days"
            name="days"
            type="number"
            min={0}
            max={2}
            step={0.5}
            value={days}
            onChange={(e) => {
              setDays(e.target.value);
              setLeaveType("custom");
            }}
            required
          />
          <p className="text-[11px] text-muted-foreground">0 = nghỉ cả ngày, 0.5 = nửa ngày.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="att-note">Lý do / Ghi chú</Label>
          <Input
            id="att-note"
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Nghỉ phép năm..."
          />
        </div>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2Icon className="animate-spin" /> Đang lưu…
          </>
        ) : (
          <>
            <CalendarCheckIcon /> Ghi nhận ngày nghỉ / điều chỉnh
          </>
        )}
      </Button>
    </form>
  );
}