import {
  BanknoteIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  GiftIcon,
  WalletIcon,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PeriodSelector } from "@/components/period-selector";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import {
  currentPeriod,
  formatCurrency,
  formatDate,
  formatQuantity,
  periodLabel,
  todayISO,
} from "@/lib/format";
import { CAN_ACCESS, ROLE_LABELS } from "@/lib/labels";
import { getMyPayroll } from "@/lib/queries";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default async function LuongCuaToiPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const user = await requireRole(CAN_ACCESS.myPayroll);
  const params = await searchParams;
  const period =
    params.period && /^\d{4}-\d{2}$/.test(params.period)
      ? params.period
      : currentPeriod();

  const payroll = await getMyPayroll(user.id, period);

  if (!payroll) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Bảng lương của tôi"
          description="Không tìm thấy hồ sơ nhân sự của bạn."
        />
      </div>
    );
  }

  // Xây dựng dữ liệu lịch tháng (T2 -> CN)
  const [year, month] = period.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayJs = new Date(year, month - 1, 1).getDay(); // 0=CN, 1=T2..6=T7
  const leadingEmpty = firstDayJs === 0 ? 6 : firstDayJs - 1;

  const recordByDate = new Map(
    payroll.attendance_records.map((r) => [r.work_date, r]),
  );
  const today = todayISO();

  type DayCell = {
    day: number;
    iso: string;
    isSunday: boolean;
    isToday: boolean;
    status: "work" | "leave" | "half" | "overtime" | "sunday";
    label: string;
    note?: string | null;
  };

  const dayCells: DayCell[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = new Date(year, month - 1, d).getDay();
    const isSunday = dow === 0;
    const isToday = iso === today;
    const rec = recordByDate.get(iso);

    if (isSunday) {
      if (rec && rec.days > 0) {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "overtime",
          label: `+${formatQuantity(rec.days)}`,
          note: rec.note,
        });
      } else {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "sunday",
          label: "CN",
        });
      }
    } else if (rec) {
      if (rec.days === 0) {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "leave",
          label: "Nghỉ",
          note: rec.note,
        });
      } else if (rec.days < 1) {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "half",
          label: `${formatQuantity(rec.days)}`,
          note: rec.note,
        });
      } else if (rec.days > 1) {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "overtime",
          label: `${formatQuantity(rec.days)}`,
          note: rec.note,
        });
      } else {
        dayCells.push({
          day: d,
          iso,
          isSunday,
          isToday,
          status: "work",
          label: "1",
          note: rec.note,
        });
      }
    } else {
      dayCells.push({
        day: d,
        iso,
        isSunday,
        isToday,
        status: "work",
        label: "1",
      });
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-full overflow-hidden">
      <PageHeader
        title="Bảng lương của tôi"
        description={`${payroll.full_name} • ${payroll.job_title || ROLE_LABELS[payroll.role]} (${periodLabel(period)})`}
      >
        <PeriodSelector period={period} basePath="/luong-cua-toi" />
      </PageHeader>

      {/* 4 thẻ thống kê tối ưu hiển thị trọn vẹn số tiền trên Mobile */}
      <div className="grid gap-2.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-3 sm:p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Ngày công</span>
            <CalendarCheckIcon className="size-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-lg sm:text-2xl font-bold text-neutral-900 tracking-tight">
            {formatQuantity(payroll.total_days)} / {payroll.standard_days}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Lương ngày: {formatCurrency(payroll.daily_wage)}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-3 sm:p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Lương tháng</span>
            <BanknoteIcon className="size-4 text-primary shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-bold text-neutral-900 tracking-tight whitespace-nowrap">
            {formatCurrency(payroll.monthly_salary)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Công chuẩn {payroll.standard_days} ngày
          </p>
        </div>

        <div className="rounded-xl border bg-card p-3 sm:p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Phụ cấp / Thưởng</span>
            <GiftIcon className="size-4 text-amber-600 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-bold text-neutral-900 tracking-tight whitespace-nowrap">
            {(payroll.total_adjustments >= 0 ? "+" : "−") +
              formatCurrency(Math.abs(payroll.total_adjustments))}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {payroll.adjustments.length} khoản
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 sm:p-4 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-xs text-emerald-800">
            <span className="font-semibold">Thực lãnh</span>
            <WalletIcon className="size-4 text-emerald-600 shrink-0" />
          </div>
          <p className="text-base sm:text-2xl font-bold text-emerald-700 tracking-tight whitespace-nowrap">
            {formatCurrency(payroll.net_salary)}
          </p>
          <p className="text-[11px] text-emerald-700/80">
            Lương công: {formatCurrency(payroll.base_salary)}
          </p>
        </div>
      </div>

      {/* Lịch chấm công theo tháng */}
      <Card>
        <CardHeader className="p-4 sm:p-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <CalendarDaysIcon className="size-4 text-primary" />
            Lịch công {periodLabel(period)}
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Tự động chấm đủ công đi làm (màu xanh). Ngày nghỉ phép được tô màu đỏ.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 sm:p-6 pt-0 space-y-4">
          {/* Tiêu đề thứ trong tuần */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`text-[11px] sm:text-xs font-bold py-1 ${
                  idx === 6 ? "text-neutral-400" : "text-neutral-600"
                }`}
              >
                {wd}
              </div>
            ))}

            {/* Ô trống đầu tháng */}
            {Array.from({ length: leadingEmpty }).map((_, i) => (
              <div key={`empty-${i}`} className="h-12 sm:h-16 rounded-lg bg-neutral-50/40" />
            ))}

            {/* Các ngày trong tháng */}
            {dayCells.map((cell) => {
              let boxClass =
                "bg-emerald-50 border-emerald-200 text-emerald-900";
              let badgeClass = "text-emerald-700 bg-emerald-100/80";

              if (cell.status === "leave") {
                boxClass = "bg-rose-50 border-rose-300 text-rose-900";
                badgeClass = "text-rose-700 bg-rose-200/80 font-bold";
              } else if (cell.status === "half") {
                boxClass = "bg-amber-50 border-amber-300 text-amber-900";
                badgeClass = "text-amber-800 bg-amber-200/80 font-bold";
              } else if (cell.status === "overtime") {
                boxClass = "bg-sky-50 border-sky-300 text-sky-900";
                badgeClass = "text-sky-800 bg-sky-200/80 font-bold";
              } else if (cell.status === "sunday") {
                boxClass = "bg-neutral-100 border-neutral-200 text-neutral-400";
                badgeClass = "text-neutral-400 bg-transparent";
              }

              return (
                <div
                  key={cell.iso}
                  title={cell.note || undefined}
                  className={`h-13 sm:h-16 rounded-lg border p-1 sm:p-1.5 flex flex-col items-center justify-between transition-all ${boxClass} ${
                    cell.isToday ? "ring-2 ring-primary ring-offset-1" : ""
                  }`}
                >
                  <span className="text-xs sm:text-sm font-bold leading-none">
                    {cell.day}
                  </span>
                  <span
                    className={`text-[9px] sm:text-[11px] px-1 py-0.2 rounded leading-tight ${badgeClass}`}
                  >
                    {cell.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Chú thích màu sắc */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t text-[11px] sm:text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-emerald-100 border border-emerald-300 inline-block" />
              Đi làm đủ (1 công)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-rose-100 border border-rose-300 inline-block" />
              Nghỉ phép (0 công)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-amber-100 border border-amber-300 inline-block" />
              Nghỉ nửa ngày (0.5)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-sky-100 border border-sky-300 inline-block" />
              Tăng ca / Làm thêm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-neutral-100 border border-neutral-300 inline-block" />
              Chủ Nhật
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Chi tiết ngày nghỉ / tăng ca & phụ cấp (hiển thị gọn trên mobile) */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm sm:text-base">
              Ngày nghỉ & Tăng ca ({payroll.attendance_records.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            {payroll.attendance_records.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground py-3">
                Tháng này bạn đi làm đầy đủ, không có ngày nghỉ phép nào.
              </p>
            ) : (
              <div className="divide-y">
                {payroll.attendance_records.map((rec) => (
                  <div
                    key={rec.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-semibold">
                        {formatDate(rec.work_date)}
                      </span>
                      {rec.note && (
                        <p className="text-xs text-muted-foreground">
                          {rec.note}
                        </p>
                      )}
                    </div>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-xs ${
                        rec.days === 0
                          ? "bg-rose-100 text-rose-700"
                          : rec.days < 1
                            ? "bg-amber-100 text-amber-800"
                            : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {rec.days === 0
                        ? "Nghỉ cả ngày"
                        : `${formatQuantity(rec.days)} công`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm sm:text-base">
              Phụ cấp, Thưởng & Khấu trừ ({payroll.adjustments.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            {payroll.adjustments.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground py-3">
                Chưa có khoản phụ cấp hoặc điều chỉnh nào trong tháng này.
              </p>
            ) : (
              <div className="divide-y">
                {payroll.adjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <span className="text-neutral-700">
                      {adj.description || "Phụ cấp / Điều chỉnh"}
                    </span>
                    <span
                      className={`font-bold ${
                        adj.amount >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {adj.amount >= 0 ? "+" : "−"}
                      {formatCurrency(Math.abs(adj.amount))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
