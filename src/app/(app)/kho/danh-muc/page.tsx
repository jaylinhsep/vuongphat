import { TruckIcon } from "lucide-react";
import {
  ItemFormDialog,
  SupplierFormDialog,
} from "@/components/forms/master-data-forms";
import { ItemsCatalogTable } from "@/components/items-catalog-table";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { CAN_ACCESS } from "@/lib/labels";
import { getInventory, getSuppliers } from "@/lib/queries";

export default async function DanhMucPage() {
  const user = await requireRole(CAN_ACCESS.kho);
  const canWrite = CAN_ACCESS.khoWrite(user.role);

  const [items, suppliers] = await Promise.all([
    getInventory(),
    getSuppliers(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Danh mục hàng hóa"
        description="Khai báo nguyên liệu, bán thành phẩm, thành phẩm và nhà cung cấp dùng trong hệ thống."
      >
        {canWrite && (
          <>
            <SupplierFormDialog />
            <ItemFormDialog />
          </>
        )}
      </PageHeader>

      <ItemsCatalogTable items={items} canWrite={canWrite} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TruckIcon className="size-4 text-primary" /> Nhà cung cấp
          </CardTitle>
          <CardDescription>
            {suppliers.length} nhà cung cấp đã đăng ký.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên nhà cung cấp</TableHead>
                  <TableHead>Số điện thoại</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suppliers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Chưa có nhà cung cấp nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  suppliers.map((supplier) => (
                    <TableRow key={supplier.id}>
                      <TableCell className="font-medium">
                        {supplier.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {supplier.phone ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {supplier.note ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
