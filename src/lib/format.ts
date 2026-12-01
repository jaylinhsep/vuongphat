export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value) || 0);
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 3,
  }).format(Number(value) || 0);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function startOfMonthISO(monthsAgo = 0): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function monthKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return `T${month}/${String(year).slice(2)}`;
}

export function lastMonths(count: number): { key: string; label: string }[] {
  const result: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthKey(date);
    result.push({ key, label: monthLabel(key) });
  }
  return result;
}

export function currentPeriod(): string {
  return monthKey(new Date());
}

export function periodLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return `Tháng ${String(month).padStart(2, "0")}/${year}`;
}

/**
 * Tính số ngày làm việc tiêu chuẩn trong tháng (trừ các ngày Chủ Nhật).
 * Ví dụ: Tháng 11/2026 có 30 ngày, 5 ngày Chủ Nhật -> 25 ngày công chuẩn.
 */
export function getStandardWorkingDaysInMonth(period: string): number {
  const [year, month] = period.split("-").map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return 26;
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (new Date(year, month - 1, day).getDay() !== 0) {
      workingDays += 1;
    }
  }
  return workingDays || 26;
}

/**
 * Tính ngày công thực tế dựa trên nguyên tắc:
 * - Mặc định nhân viên đi làm đủ `standardDays` ngày trong tháng (trừ Chủ Nhật).
 * - Khi có bản ghi chấm công trong bảng `attendance`:
 *   + Ngày thường: mặc định đã tính 1 công -> cộng bù (days - 1).
 *     (VD: nghỉ cả ngày days=0 -> trừ 1 công; nghỉ nửa ngày days=0.5 -> trừ 0.5 công; tăng ca days=2 -> +1 công).
 *   + Chủ Nhật: mặc định 0 công -> cộng thêm đúng `days`.
 */
export function calculateEffectiveWorkDays(
  standardDays: number,
  records: Array<{ work_date: string; days: number }>,
): number {
  let total = standardDays;
  for (const rec of records) {
    const dayOfWeek = new Date(`${rec.work_date}T00:00:00`).getDay();
    if (dayOfWeek === 0) {
      total += rec.days;
    } else {
      total += rec.days - 1;
    }
  }
  return Math.max(0, Math.round(total * 100) / 100);
}

export function periodBounds(period: string): { from: string; to: string } {
  const [year, month] = period.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    from: `${period}-01`,
    to: `${period}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function parseNumber(value: FormDataEntryValue | null): number {
  if (value === null) return Number.NaN;
  const normalized = String(value).trim().replace(/\s/g, "").replace(",", ".");
  if (normalized === "") return Number.NaN;
  return Number(normalized);
}
