import Link from "next/link";
import {
  CalculatorIcon,
  CheckCircle2Icon,
  ClockIcon,
  FactoryIcon,
  FlaskConicalIcon,
} from "lucide-react";
import { ProductionOrderDialog } from "@/components/forms/production-order-form";
import { PageHeader } from "@/components/page-header";
import { ProductionOrdersTable } from "@/components/production-orders-table";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { formatNumber, todayISO } from "@/lib/format";
import { CAN_ACCESS } from "@/lib/labels";
import { getBoms, getItems, getProductionOrders } from "@/lib/queries";

export default async function SanXuatPage() {
  const user = await requireRole(CAN_ACCESS.sanXuat);

  const [orders, allItems, boms] = await Promise.all([
    getProductionOrders(),
    getItems(),
    getBoms(),
  ]);

  const products = allItems.filter(
    (i) => i.type === "thanh_pham" || i.type === "ban_thanh_pham",
  );

  const isProductionRole = user.role === "san_xuat";
  const today = todayISO();
  const displayOrders = isProductionRole
    ? orders.filter((o) => o.planned_date === today)
    : orders;

  const pending = displayOrders.filter((order) => order.status === "cho_xac_nhan");
  const completed = displayOrders.filter((order) => order.status === "hoan_thanh");

  return (
    <div className="space-y-5 sm:space-y-6 max-w-full overflow-hidden">
      <PageHeader
        title="Lệnh sản xuất"
        description={
          isProductionRole
            ? "Danh sách lệnh sản xuất cần thực hiện và nghiệm thu trong ngày hôm nay."
            : "Tạo lệnh, phân công, lọc & thống kê tổng sản lượng sản xuất."
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {CAN_ACCESS.sanXuatBom(user.role) && (
            <Button asChild variant="outline" size="sm">
              <Link href="/san-xuat/cong-thuc">
                <FlaskConicalIcon className="h-4 w-4" />
                <span className="hidden xs:inline">Công thức BOM</span>
              </Link>
            </Button>
          )}
          {CAN_ACCESS.sanXuatGiaThanh(user.role) && (
            <Button asChild variant="outline" size="sm">
              <Link href="/san-xuat/gia-thanh">
                <CalculatorIcon className="h-4 w-4" />
                <span className="hidden xs:inline">Báo cáo giá thành</span>
              </Link>
            </Button>
          )}
          {!isProductionRole && (
            <ProductionOrderDialog products={products} boms={boms} />
          )}
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-3">
        <StatCard
          label={isProductionRole ? "Lệnh hôm nay" : "Tổng lệnh sản xuất"}
          value={formatNumber(displayOrders.length)}
          icon={FactoryIcon}
        />
        <StatCard
          label="Chờ nghiệm thu"
          value={formatNumber(pending.length)}
          hint="Chưa trừ nguyên liệu"
          icon={ClockIcon}
          tone="amber"
        />
        <StatCard
          label="Đã nghiệm thu"
          value={formatNumber(completed.length)}
          icon={CheckCircle2Icon}
          tone="emerald"
        />
      </div>

      <ProductionOrdersTable
        orders={orders}
        products={products}
        boms={boms}
        userRole={user.role}
        canInputCost={CAN_ACCESS.sanXuatGiaThanh(user.role)}
      />
    </div>
  );
}