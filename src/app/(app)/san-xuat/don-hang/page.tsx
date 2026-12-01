import Link from "next/link";
import {
  CheckCircle2Icon,
  ClockIcon,
  FactoryIcon,
  FileTextIcon,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ProductionSalesOrdersView } from "@/components/production-sales-orders-view";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { formatNumber, todayISO } from "@/lib/format";
import { CAN_ACCESS } from "@/lib/labels";
import { getSalesOrders } from "@/lib/queries";
import type { SalesOrderStatus } from "@/lib/types";

function getTomorrowISO(today: string): string {
  const d = new Date(`${today}T00:00:00`);
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function SanXuatDonHangPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireRole(CAN_ACCESS.sanXuat);
  const params = await searchParams;
  const statusFilter = (params.status ?? "all") as SalesOrderStatus | "all";

  const rawOrders = await getSalesOrders(statusFilter);
  const rawAllOrders =
    statusFilter === "all" ? rawOrders : await getSalesOrders("all");

  const today = todayISO();
  const tomorrow = getTomorrowISO(today);
  const isProductionRole = user.role === "san_xuat";

  // Với vai trò Sản xuất: chỉ hiển thị đơn giao trong hôm nay & ngày mai (day + 1)
  const filterByDeliveryWindow = (list: typeof rawOrders) =>
    isProductionRole
      ? list.filter((o) => {
          const targetDate = o.delivery_date || o.order_date;
          return targetDate === today || targetDate === tomorrow;
        })
      : list;

  const orders = filterByDeliveryWindow(rawOrders);
  const allOrders = filterByDeliveryWindow(rawAllOrders);

  const pendingOrders = allOrders.filter((o) => o.status === "cho_xac_nhan").length;
  const deliveredOrders = allOrders.filter((o) => o.status === "da_giao").length;

  return (
    <div className="space-y-5 sm:space-y-6 max-w-full overflow-hidden">
      <PageHeader
        title="Thông tin đơn hàng"
        description={
          isProductionRole
            ? "Đơn hàng giao trong hôm nay và ngày mai để chuẩn bị hàng & đóng gói (bấm vào đơn để xem chi tiết)."
            : "Theo dõi danh sách đơn hàng cần sản xuất & đóng gói giao khách. In phiếu giao hàng (không hiện giá)."
        }
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/san-xuat">
            <FactoryIcon className="h-4 w-4" />
            <span>Lệnh sản xuất</span>
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-3">
        <StatCard
          label={isProductionRole ? "Đơn hôm nay & ngày mai" : "Tổng đơn hàng"}
          value={formatNumber(allOrders.length)}
          hint={isProductionRole ? "Lịch giao 2 ngày" : "Toàn bộ đơn khách đặt"}
          icon={FileTextIcon}
        />
        <StatCard
          label="Chờ xuất giao"
          value={formatNumber(pendingOrders)}
          hint="Cần chuẩn bị hàng"
          icon={ClockIcon}
          tone={pendingOrders > 0 ? "amber" : undefined}
        />
        <StatCard
          label="Đã giao hàng"
          value={formatNumber(deliveredOrders)}
          hint="Đã hoàn tất giao khách"
          icon={CheckCircle2Icon}
          tone="emerald"
        />
      </div>

      <div className="flex gap-2 border-b pb-3 overflow-x-auto no-scrollbar">
        {[
          { key: "all", label: "Tất cả đơn" },
          { key: "cho_xac_nhan", label: "Chờ xuất giao" },
          { key: "da_giao", label: "Đã giao hàng" },
        ].map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <Button
              key={tab.key}
              asChild
              variant={isActive ? "default" : "outline"}
              size="sm"
              className="shrink-0"
            >
              <Link
                href={
                  tab.key === "all"
                    ? "/san-xuat/don-hang"
                    : `/san-xuat/don-hang?status=${tab.key}`
                }
              >
                {tab.label}
              </Link>
            </Button>
          );
        })}
      </div>

      <ProductionSalesOrdersView
        orders={orders}
        userRole={user.role}
        todayIso={today}
        tomorrowIso={tomorrow}
      />
    </div>
  );
}
