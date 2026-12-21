import Link from "next/link";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  BookOpenTextIcon,
  LayersIcon,
  PackageCheckIcon,
  SearchIcon,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { ItemTypeBadge, MovementTypeBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatQuantity,
} from "@/lib/format";
import { CAN_ACCESS, ITEM_TYPE_LABELS } from "@/lib/labels";
import { getInventory, getStockLedgerReport } from "@/lib/queries";
import type { ItemType } from "@/lib/types";

export default async function TheKhoPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    item_id?: string;
    type?: string;
    lot?: string;
    tab?: string;
  }>;
}) {
  await requireRole(CAN_ACCESS.kho);
  const params = await searchParams;
  const itemType = (params.type ?? "all") as ItemType | "all";
  const activeTab = params.tab === "lots" ? "lots" : "xnt";
  const keyword = params.lot?.trim() || "";

  const [report, inventory] = await Promise.all([
    getStockLedgerReport({
      from: params.from,
      to: params.to,
      itemId: params.item_id,
      itemType,
      lotSearch: keyword,
    }),
    getInventory(),
  ]);

  const selectedItem = params.item_id
    ? inventory.find((i) => i.id === params.item_id)
    : undefined;

  const filteredXnt = keyword
    ? report.xntRows.filter((r) => {
        const kw = keyword.toLowerCase();
        return (
          r.item_name.toLowerCase().includes(kw) ||
          r.item_code.toLowerCase().includes(kw)
        );
      })
    : report.xntRows;

  const totalIn = filteredXnt.reduce((sum, r) => sum + r.in_qty, 0);
  const totalOut = filteredXnt.reduce((sum, r) => sum + r.out_qty, 0);
  const totalClosingValue = filteredXnt.reduce(
    (sum, r) => sum + Math.max(r.closing_value, 0),
    0,
  );

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      from: report.from,
      to: report.to,
      type: itemType !== "all" ? itemType : undefined,
      lot: keyword || undefined,
      item_id: params.item_id,
      tab: activeTab !== "xnt" ? activeTab : undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) qs.set(k, v);
    }
    const s = qs.toString();
    return s ? `/kho/the-kho?${s}` : "/kho/the-kho";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Thẻ kho & Xuất - Nhập - Tồn"
        description="Sổ cái kho theo dõi tồn đầu kỳ, phát sinh nhập/xuất, tồn cuối kỳ và truy vết theo số lô sản xuất."
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/kho/nhap-xuat">Nhập / xuất kho</Link>
        </Button>
      </PageHeader>

      {/* Bộ lọc kỳ báo cáo */}
      <Card>
        <CardContent className="pt-5">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 items-end">
            {params.item_id && (
              <input type="hidden" name="item_id" value={params.item_id} />
            )}
            {activeTab !== "xnt" && (
              <input type="hidden" name="tab" value={activeTab} />
            )}
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="from" className="text-xs font-medium text-muted-foreground">
                Từ ngày
              </label>
              <Input id="from" name="from" type="date" defaultValue={report.from} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="to" className="text-xs font-medium text-muted-foreground">
                Đến ngày
              </label>
              <Input id="to" name="to" type="date" defaultValue={report.to} />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label htmlFor="type" className="text-xs font-medium text-muted-foreground">
                Loại hàng
              </label>
              <select
                id="type"
                name="type"
                defaultValue={itemType}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
              >
                <option value="all">Tất cả loại hàng</option>
                <option value="nguyen_lieu">{ITEM_TYPE_LABELS.nguyen_lieu}</option>
                <option value="ban_thanh_pham">{ITEM_TYPE_LABELS.ban_thanh_pham}</option>
                <option value="thanh_pham">{ITEM_TYPE_LABELS.thanh_pham}</option>
              </select>
            </div>
            <div className="sm:col-span-3 space-y-1">
              <label htmlFor="lot" className="text-xs font-medium text-muted-foreground">
                Tìm mặt hàng / Số lô
              </label>
              <div className="relative">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  id="lot"
                  name="lot"
                  defaultValue={keyword}
                  placeholder="Tên, mã hàng hoặc số lô..."
                  className="pl-8"
                />
              </div>
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit" className="flex-1">
                Xem
              </Button>
              <Button asChild variant="outline">
                <Link href="/kho/the-kho">Đặt lại</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Thống kê tổng quan */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Mặt hàng trong kỳ"
          value={formatNumber(filteredXnt.length)}
          hint={`Kỳ ${formatDate(report.from)} — ${formatDate(report.to)}`}
          icon={BookOpenTextIcon}
        />
        <StatCard
          label="Tổng nhập trong kỳ"
          value={formatQuantity(totalIn)}
          hint="Nhập kho + Sản xuất nhập"
          icon={ArrowDownLeftIcon}
        />
        <StatCard
          label="Tổng xuất trong kỳ"
          value={formatQuantity(totalOut)}
          hint="Xuất bán + Tiêu hao SX"
          icon={ArrowUpRightIcon}
        />
        <StatCard
          label="Giá trị tồn cuối kỳ"
          value={formatCurrency(totalClosingValue)}
          hint={`${report.lotStocks.length} số lô được ghi nhận`}
          icon={PackageCheckIcon}
        />
      </div>

      {/* Thẻ kho chi tiết khi chọn 1 mặt hàng */}
      {selectedItem && (
        <Card className="border-sky-300 shadow-sm">
          <CardHeader className="bg-sky-50/60 border-b">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpenTextIcon className="h-4 w-4 text-sky-600" />
                  Thẻ kho chi tiết: {selectedItem.name}
                  <span className="font-mono text-xs text-muted-foreground">
                    ({selectedItem.code})
                  </span>
                </CardTitle>
                <CardDescription>
                  Kỳ {formatDate(report.from)} — {formatDate(report.to)} • ĐVT:{" "}
                  <strong>{selectedItem.unit}</strong> • Tồn đầu kỳ:{" "}
                  <strong className="text-foreground">
                    {formatQuantity(report.openingBalance)} {selectedItem.unit}
                  </strong>
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={buildHref({ item_id: undefined })}>
                  Đóng thẻ kho chi tiết
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ngày hạch toán</TableHead>
                    <TableHead>Loại phiếu</TableHead>
                    <TableHead>Số lô</TableHead>
                    <TableHead className="text-right">Nhập</TableHead>
                    <TableHead className="text-right">Xuất</TableHead>
                    <TableHead className="text-right">Tồn lũy kế</TableHead>
                    <TableHead>Diễn giải / NCC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="bg-muted/30 font-medium">
                    <TableCell colSpan={5}>Số dư tồn đầu kỳ (trước {formatDate(report.from)})</TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {formatQuantity(report.openingBalance)} {selectedItem.unit}
                    </TableCell>
                    <TableCell>—</TableCell>
                  </TableRow>
                  {report.ledgerEntries.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                        Không có phát sinh nào trong khoảng thời gian đã chọn.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.ledgerEntries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="whitespace-nowrap text-xs">
                          <div className="font-medium">{formatDate(entry.posting_date)}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {formatDateTime(entry.created_at)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <MovementTypeBadge type={entry.type} />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-sky-700 whitespace-nowrap">
                          {entry.lot_no || "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium text-emerald-700 tabular-nums">
                          {entry.qty_in > 0 ? `+${formatQuantity(entry.qty_in)}` : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium text-rose-600 tabular-nums">
                          {entry.qty_out > 0 ? `-${formatQuantity(entry.qty_out)}` : "—"}
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums">
                          {formatQuantity(entry.running_balance)} {selectedItem.unit}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate">
                          {[entry.supplier_name, entry.note].filter(Boolean).join(" — ") || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chuyển tab Báo cáo XNT / Tồn theo Số lô */}
      <div className="flex flex-wrap gap-2">
        <Button
          asChild
          variant={activeTab === "xnt" ? "default" : "outline"}
          size="sm"
        >
          <Link href={buildHref({ tab: undefined })}>
            <BookOpenTextIcon className="h-4 w-4 mr-1.5" />
            Bảng Xuất - Nhập - Tồn ({filteredXnt.length})
          </Link>
        </Button>
        <Button
          asChild
          variant={activeTab === "lots" ? "default" : "outline"}
          size="sm"
        >
          <Link href={buildHref({ tab: "lots" })}>
            <LayersIcon className="h-4 w-4 mr-1.5" />
            Tồn theo Số lô sản xuất ({report.lotStocks.length})
          </Link>
        </Button>
      </div>

      {activeTab === "xnt" ? (
        <Card>
          <CardHeader>
            <CardTitle>Báo cáo Xuất - Nhập - Tồn</CardTitle>
            <CardDescription>
              Bấm vào nút <strong>Thẻ kho</strong> ở từng mặt hàng để xem chi tiết từng lần nhập/xuất và tồn lũy kế.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mặt hàng</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead className="text-right">Tồn đầu kỳ</TableHead>
                    <TableHead className="text-right">Nhập kỳ</TableHead>
                    <TableHead className="text-right">Xuất kỳ</TableHead>
                    <TableHead className="text-right">Điều chỉnh</TableHead>
                    <TableHead className="text-right">Tồn cuối kỳ</TableHead>
                    <TableHead className="text-right">Giá trị cuối kỳ</TableHead>
                    <TableHead className="text-right">Chi tiết</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredXnt.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                        Không có mặt hàng nào phù hợp.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredXnt.map((row) => (
                      <TableRow
                        key={row.item_id}
                        className={params.item_id === row.item_id ? "bg-sky-50/70" : undefined}
                      >
                        <TableCell>
                          <p className="font-medium">{row.item_name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {row.item_code} • {row.item_unit}
                          </p>
                        </TableCell>
                        <TableCell>
                          <ItemTypeBadge type={row.item_type} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatQuantity(row.opening_qty)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-emerald-700">
                          {row.in_qty > 0 ? `+${formatQuantity(row.in_qty)}` : "0"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-rose-600">
                          {row.out_qty > 0 ? `-${formatQuantity(row.out_qty)}` : "0"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {row.adjust_qty !== 0
                            ? `${row.adjust_qty > 0 ? "+" : ""}${formatQuantity(row.adjust_qty)}`
                            : "0"}
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums">
                          {formatQuantity(row.closing_qty)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatCurrency(Math.max(row.closing_value, 0))}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                            <Link href={buildHref({ item_id: row.item_id })}>
                              Thẻ kho
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Tồn kho theo Số lô sản xuất / nhập kho</CardTitle>
            <CardDescription>
              Tự động gắn mã Lệnh sản xuất làm số lô khi nghiệm thu, hoặc nhập số lô trực tiếp trên phiếu nhập/xuất kho.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Số lô (Lot)</TableHead>
                    <TableHead>Mặt hàng</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead className="text-right">Tồn của lô</TableHead>
                    <TableHead>Ngày phát sinh cuối</TableHead>
                    <TableHead className="text-right">Truy vết</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.lotStocks.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                        Chưa có dữ liệu số lô nào. Khi nghiệm thu lệnh sản xuất hoặc nhập kho có điền Số lô, dữ liệu sẽ hiển thị tại đây.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.lotStocks.map((lot) => (
                      <TableRow key={`${lot.item_id}-${lot.lot_no}`}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs bg-sky-50 text-sky-800 border-sky-200">
                            {lot.lot_no}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{lot.item_name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {lot.item_code}
                          </p>
                        </TableCell>
                        <TableCell>
                          <ItemTypeBadge type={lot.item_type} />
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums">
                          {formatQuantity(lot.on_hand)} {lot.item_unit}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(lot.last_date)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                            <Link href={buildHref({ item_id: lot.item_id, tab: undefined })}>
                              Xem thẻ kho
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
