import { isSupabaseConfigured } from "@/lib/config";
import {
  demoAttendance,
  demoAttendanceSummary,
  demoBoms,
  demoCash,
  demoCustomerDebts,
  demoCustomers,
  demoDashboard,
  demoEmployees,
  demoInventory,
  demoItems,
  demoMovements,
  demoMyPayroll,
  demoOrders,
  demoPayroll,
  demoPayrollAdjustments,
  demoProductionCostReport,
  demoPurchaseOrder,
  demoPurchaseOrders,
  demoSalesOrder,
  demoSalesOrders,
  demoSupplierDebts,
  demoSuppliers,
  demoTasks,
} from "@/lib/demo/store";
import { calculateEffectiveWorkDays, getStandardWorkingDaysInMonth, lastMonths, monthKey, periodBounds, startOfMonthISO, todayISO } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import type {
  AttendanceRow,
  AttendanceSummary,
  BomLine,
  BomRow,
  CashFilter,
  CashRow,
  Customer,
  CustomerDebtRow,
  CustomerItemPrice,
  DashboardData,
  Employee,
  InventoryItem,
  Item,
  ItemType,
  LotStockRow,
  MovementRow,
  PayrollAdjustmentRow,
  PayrollRow,
  ProductionCostReportRow,
  ProductionRow,
  PurchaseOrderRow,
  PurchaseOrderStatus,
  Role,
  SalesOrderRow,
  SalesOrderStatus,
  StockLedgerEntry,
  StockMovement,
  StockXntRow,
  Supplier,
  SupplierDebtRow,
  TaskRow,
} from "@/lib/types";

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function safeSearch(value?: string): string | null {
  const cleaned = value?.replace(/[,()*%]/g, " ").trim();
  return cleaned ? cleaned : null;
}

import { isMissingTableError } from "@/lib/supabase/errors";

type DbInventory = {
  id: string;
  code: string;
  name: string;
  unit: string;
  type: ItemType;
  unit_price: number | string;
  min_stock: number | string;
  commercial_name?: string | null;
  packing_spec?: string | null;
  pack_size?: number | string | null;
  pack_unit?: string | null;
  created_at: string;
  on_hand: number | string;
};

export async function getInventory(search?: string): Promise<InventoryItem[]> {
  if (!isSupabaseConfigured()) return demoInventory(search);

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  let query = supabase.from("item_stock").select("*").order("name");
  const keyword = safeSearch(search);
  if (keyword) {
    query = query.or(`name.ilike.%${keyword}%,code.ilike.%${keyword}%`);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoInventory(search);
    throw new Error(error.message);
  }

  // Bổ sung các cột quy cách đóng gói và tên thương mại từ bảng items
  // phòng trường hợp view database item_stock chưa kịp cập nhật các cột này
  const [{ data: itemSpecs }, { data: rawBoms }] = await Promise.all([
    supabase
      .from("items")
      .select("id, commercial_name, packing_spec, pack_size, pack_unit"),
    supabase
      .from("boms")
      .select("id, product_id, output_quantity, note, created_at, updated_at, bom_items(id, bom_id, material_id, quantity, items(name, code, unit, unit_price))"),
  ]);
  const specMap = new Map(
    ((itemSpecs as unknown as DbInventory[]) ?? []).map((i) => [i.id, i]),
  );

  // Tính đơn giá vốn tự động từ BOM cho bán thành phẩm / thành phẩm có giá = 0
  const mappedBomsForCost: BomRow[] = ((rawBoms ?? []) as unknown as DbBom[]).map((b) => ({
    id: b.id,
    product_id: b.product_id,
    output_quantity: num(b.output_quantity),
    note: b.note,
    created_at: b.created_at,
    updated_at: b.updated_at,
    product_name: "",
    product_code: "",
    product_unit: "",
    items: (b.bom_items ?? []).map((line) => ({
      id: line.id,
      bom_id: line.bom_id,
      material_id: line.material_id,
      quantity: num(line.quantity),
      material_name: line.items?.name ?? "—",
      material_code: line.items?.code ?? "—",
      material_unit: line.items?.unit ?? "",
      material_unit_price: num(line.items?.unit_price),
    })),
  }));
  const bomUnitCosts = resolveBomUnitCosts(mappedBomsForCost);

  return ((data ?? []) as unknown as DbInventory[]).map((row) => {
    const spec = specMap.get(row.id);
    const dbPrice = num(row.unit_price);
    const effectivePrice = dbPrice > 0 ? dbPrice : (bomUnitCosts.get(row.id) ?? 0);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      unit: row.unit,
      type: row.type,
      unit_price: effectivePrice,
      min_stock: num(row.min_stock),
      commercial_name: row.commercial_name ?? spec?.commercial_name ?? null,
      packing_spec: row.packing_spec ?? spec?.packing_spec ?? null,
      pack_size: row.pack_size
        ? num(row.pack_size)
        : spec?.pack_size
          ? num(spec.pack_size)
          : null,
      pack_unit: row.pack_unit ?? spec?.pack_unit ?? null,
      created_at: row.created_at,
      on_hand: num(row.on_hand),
    };
  });
}

export async function getItems(type?: ItemType): Promise<Item[]> {
  if (!isSupabaseConfigured()) return demoItems(type);

  const supabase = await createSupabaseServerClient();
  let query = supabase.from("items").select("*").order("name");
  if (type) query = query.eq("type", type);

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoItems(type);
    throw new Error(error.message);
  }

  return ((data ?? []) as Item[]).map((item) => ({
    ...item,
    unit_price: num(item.unit_price),
    min_stock: num(item.min_stock),
  }));
}

export async function getSuppliers(): Promise<Supplier[]> {
  if (!isSupabaseConfigured()) return demoSuppliers();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("suppliers")
    .select("*")
    .order("name");

  if (error) throw new Error(error.message);
  return (data ?? []) as Supplier[];
}

type DbMovement = StockMovement & {
  items: { name: string; code: string; unit: string } | null;
  suppliers: { name: string } | null;
  profiles: { full_name: string } | null;
};

export async function getMovements(limit = 150): Promise<MovementRow[]> {
  if (!isSupabaseConfigured()) return demoMovements(limit);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("stock_movements")
    .select(
      "*, items(name, code, unit), suppliers(name), profiles(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as DbMovement[]).map((row) => ({
    ...row,
    quantity: num(row.quantity),
    unit_price: num(row.unit_price),
    item_name: row.items?.name ?? "—",
    item_code: row.items?.code ?? "—",
    item_unit: row.items?.unit ?? "",
    supplier_name: row.suppliers?.name ?? null,
    created_by_name: row.profiles?.full_name ?? null,
  }));
}

function toVNDateString(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}

export async function getStockLedgerReport(params: {
  from?: string;
  to?: string;
  itemId?: string;
  itemType?: ItemType | "all";
  lotSearch?: string;
}): Promise<{
  from: string;
  to: string;
  xntRows: StockXntRow[];
  openingBalance: number;
  ledgerEntries: StockLedgerEntry[];
  lotStocks: LotStockRow[];
}> {
  const from = params.from || startOfMonthISO();
  const to = params.to || todayISO();
  const itemTypeFilter = params.itemType && params.itemType !== "all" ? params.itemType : null;
  const lotKeyword = params.lotSearch?.trim().toLowerCase() || "";

  const inventory = await getInventory();
  const itemMap = new Map(inventory.map((i) => [i.id, i]));

  let movements: MovementRow[] = [];
  if (!isSupabaseConfigured()) {
    movements = demoMovements(5000).slice().reverse();
  } else {
    const supabase = isAdminConfigured()
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("stock_movements")
      .select("*, items(name, code, unit), suppliers(name), profiles(full_name)")
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        movements = demoMovements(5000).slice().reverse();
      } else {
        throw new Error(error.message);
      }
    } else {
      movements = ((data ?? []) as unknown as DbMovement[]).map((row) => ({
        ...row,
        quantity: num(row.quantity),
        unit_price: num(row.unit_price),
        item_name: row.items?.name ?? "—",
        item_code: row.items?.code ?? "—",
        item_unit: row.items?.unit ?? "",
        supplier_name: row.suppliers?.name ?? null,
        created_by_name: row.profiles?.full_name ?? null,
      }));
    }
  }

  // Tính Xuất - Nhập - Tồn cho tất cả mặt hàng
  const statsMap = new Map<
    string,
    { opening: number; inQty: number; outQty: number; adjustQty: number }
  >();
  for (const item of inventory) {
    if (itemTypeFilter && item.type !== itemTypeFilter) continue;
    statsMap.set(item.id, { opening: 0, inQty: 0, outQty: 0, adjustQty: 0 });
  }

  const lotMap = new Map<string, LotStockRow>();

  for (const m of movements) {
    const item = itemMap.get(m.item_id);
    if (!item) continue;
    if (itemTypeFilter && item.type !== itemTypeFilter) continue;

    const effDate = m.posting_date || toVNDateString(m.created_at);

    // Tồn theo số lô (tính đến ngày `to`)
    if (m.lot_no && m.lot_no.trim() && effDate <= to) {
      const lot = m.lot_no.trim();
      const key = `${m.item_id}::${lot}`;
      const existing = lotMap.get(key) ?? {
        item_id: item.id,
        item_code: item.code,
        item_name: item.name,
        item_unit: item.unit,
        item_type: item.type,
        lot_no: lot,
        on_hand: 0,
        last_date: effDate,
      };
      existing.on_hand = Math.round((existing.on_hand + m.quantity) * 1000) / 1000;
      if (effDate > existing.last_date) existing.last_date = effDate;
      lotMap.set(key, existing);
    }

    const st = statsMap.get(m.item_id);
    if (!st) continue;

    if (effDate < from) {
      st.opening += m.quantity;
    } else if (effDate <= to) {
      if (m.type === "dieu_chinh") {
        st.adjustQty += m.quantity;
      } else if (m.quantity >= 0) {
        st.inQty += m.quantity;
      } else {
        st.outQty += Math.abs(m.quantity);
      }
    }
  }

  const xntRows: StockXntRow[] = [];
  for (const item of inventory) {
    if (itemTypeFilter && item.type !== itemTypeFilter) continue;
    const st = statsMap.get(item.id) ?? { opening: 0, inQty: 0, outQty: 0, adjustQty: 0 };
    const opening = Math.round(st.opening * 1000) / 1000;
    const inQty = Math.round(st.inQty * 1000) / 1000;
    const outQty = Math.round(st.outQty * 1000) / 1000;
    const adjustQty = Math.round(st.adjustQty * 1000) / 1000;
    const closing = Math.round((opening + inQty - outQty + adjustQty) * 1000) / 1000;
    xntRows.push({
      item_id: item.id,
      item_code: item.code,
      item_name: item.name,
      item_unit: item.unit,
      item_type: item.type,
      unit_price: item.unit_price,
      opening_qty: opening,
      in_qty: inQty,
      out_qty: outQty,
      adjust_qty: adjustQty,
      closing_qty: closing,
      closing_value: closing * item.unit_price,
    });
  }

  // Thẻ kho chi tiết khi chọn 1 mặt hàng
  let openingBalance = 0;
  const ledgerEntries: StockLedgerEntry[] = [];
  if (params.itemId) {
    const itemMovements = movements
      .filter((m) => m.item_id === params.itemId)
      .map((m) => ({
        ...m,
        effDate: m.posting_date || toVNDateString(m.created_at),
      }))
      .sort((a, b) => {
        if (a.effDate !== b.effDate) return a.effDate.localeCompare(b.effDate);
        return a.created_at.localeCompare(b.created_at);
      });

    for (const m of itemMovements) {
      if (m.effDate < from) {
        openingBalance = Math.round((openingBalance + m.quantity) * 1000) / 1000;
      }
    }

    let running = openingBalance;
    for (const m of itemMovements) {
      if (m.effDate < from || m.effDate > to) continue;
      running = Math.round((running + m.quantity) * 1000) / 1000;
      ledgerEntries.push({
        id: m.id,
        posting_date: m.effDate,
        created_at: m.created_at,
        type: m.type,
        lot_no: m.lot_no ?? null,
        reference_type: m.reference_type,
        reference_id: m.reference_id,
        note: m.note,
        supplier_name: m.supplier_name,
        qty_in: m.quantity > 0 ? m.quantity : 0,
        qty_out: m.quantity < 0 ? Math.abs(m.quantity) : 0,
        quantity: m.quantity,
        unit_price: m.unit_price,
        running_balance: running,
      });
    }
  }

  const lotStocks = Array.from(lotMap.values())
    .filter((l) => {
      if (params.itemId && l.item_id !== params.itemId) return false;
      if (lotKeyword) {
        const hay = `${l.lot_no} ${l.item_code} ${l.item_name}`.toLowerCase();
        if (!hay.includes(lotKeyword)) return false;
      }
      return true;
    })
    .sort((a, b) => b.last_date.localeCompare(a.last_date));

  return {
    from,
    to,
    xntRows,
    openingBalance,
    ledgerEntries,
    lotStocks,
  };
}

type DbBom = {
  id: string;
  product_id: string;
  output_quantity: number | string;
  note: string | null;
  created_at: string;
  updated_at: string;
  items: { name: string; code: string; unit: string } | null;
  bom_items: Array<{
    id: string;
    bom_id: string;
    material_id: string;
    quantity: number | string;
    items: {
      name: string;
      code: string;
      unit: string;
      unit_price: number | string;
    } | null;
  }>;
};

/**
 * Tính đệ quy đơn giá vốn (VNĐ / 1 đvt) cho từng công thức BOM.
 * Nếu một nguyên liệu trong BOM chính là bán thành phẩm (có BOM riêng),
 * đơn giá của nó tự động được tính từ BOM con đó.
 */
function resolveBomUnitCosts(boms: BomRow[]): Map<string, number> {
  const bomByProduct = new Map<string, BomRow>();
  for (const b of boms) {
    bomByProduct.set(b.product_id, b);
  }
  const cache = new Map<string, number>();

  function getUnitCost(productId: string, visited: Set<string>): number {
    if (cache.has(productId)) return cache.get(productId)!;
    if (visited.has(productId)) return 0;

    const bom = bomByProduct.get(productId);
    if (!bom || bom.output_quantity <= 0) return 0;

    const nextVisited = new Set(visited);
    nextVisited.add(productId);

    let total = 0;
    for (const line of bom.items) {
      let unitPrice = line.material_unit_price;
      if (bomByProduct.has(line.material_id)) {
        const subBomCost = getUnitCost(line.material_id, nextVisited);
        if (subBomCost > 0) unitPrice = subBomCost;
      }
      total += line.quantity * unitPrice;
    }

    const unitCost = Math.round(total / bom.output_quantity);
    cache.set(productId, unitCost);
    return unitCost;
  }

  for (const b of boms) {
    getUnitCost(b.product_id, new Set());
  }
  return cache;
}

export async function getBoms(): Promise<BomRow[]> {
  if (!isSupabaseConfigured()) return demoBoms();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("boms")
    .select(
      "*, items(name, code, unit), bom_items(*, items(name, code, unit, unit_price))",
    )
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);

  const rawBoms: BomRow[] = ((data ?? []) as unknown as DbBom[]).map((bom) => {
    const items: BomLine[] = (bom.bom_items ?? []).map((line) => ({
      id: line.id,
      bom_id: line.bom_id,
      material_id: line.material_id,
      quantity: num(line.quantity),
      material_name: line.items?.name ?? "—",
      material_code: line.items?.code ?? "—",
      material_unit: line.items?.unit ?? "",
      material_unit_price: num(line.items?.unit_price),
    }));

    return {
      id: bom.id,
      product_id: bom.product_id,
      output_quantity: num(bom.output_quantity),
      note: bom.note,
      created_at: bom.created_at,
      updated_at: bom.updated_at,
      product_name: bom.items?.name ?? "—",
      product_code: bom.items?.code ?? "—",
      product_unit: bom.items?.unit ?? "",
      items,
    };
  });

  const unitCosts = resolveBomUnitCosts(rawBoms);
  return rawBoms.map((bom) => ({
    ...bom,
    items: bom.items.map((line) => ({
      ...line,
      material_unit_price: unitCosts.get(line.material_id) || line.material_unit_price,
    })),
  }));
}

type DbOrder = {
  id: string;
  code: string;
  product_id: string;
  quantity: number | string;
  actual_quantity?: number | string | null;
  waste_quantity?: number | string | null;
  material_cost?: number | string | null;
  labor_cost?: number | string | null;
  other_cost?: number | string | null;
  total_cost?: number | string | null;
  unit_cost?: number | string | null;
  status: ProductionRow["status"];
  planned_date: string;
  completed_at: string | null;
  note: string | null;
  created_by: string | null;
  completed_by?: string | null;
  created_at: string;
  items: { name: string; code: string; unit: string; type?: ItemType; unit_price?: number | string } | null;
};

function extractPerformerFromNote(rawNote: string | null): {
  cleanNote: string | null;
  performerName: string | null;
} {
  if (!rawNote) return { cleanNote: null, performerName: null };
  const match = rawNote.match(/\[NV:\s*([^\]]+)\]/);
  const performerName = match ? match[1].trim() : null;
  const cleanNote = rawNote.replace(/\s*\[NV:\s*[^\]]+\]/g, "").trim() || null;
  return { cleanNote, performerName };
}

export async function getProductionOrders(): Promise<ProductionRow[]> {
  if (!isSupabaseConfigured()) return demoOrders();

  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { data: profilesData }] = await Promise.all([
    supabase
      .from("production_orders")
      .select("*, items(name, code, unit, type, unit_price)")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name"),
  ]);

  if (error) {
    if (isMissingTableError(error)) return demoOrders();
    throw new Error(error.message);
  }

  const profileMap = new Map(
    ((profilesData ?? []) as Array<{ id: string; full_name: string }>).map((p) => [
      p.id,
      p.full_name,
    ]),
  );

  return ((data ?? []) as unknown as DbOrder[]).map((order) => {
    const { cleanNote, performerName } = extractPerformerFromNote(order.note);
    const completedByName =
      (order.completed_by ? profileMap.get(order.completed_by) : null) ||
      performerName ||
      null;

    return {
      ...order,
      note: cleanNote,
      quantity: num(order.quantity),
      actual_quantity: order.actual_quantity != null ? num(order.actual_quantity) : null,
      waste_quantity: order.waste_quantity != null ? num(order.waste_quantity) : 0,
      material_cost: order.material_cost != null ? num(order.material_cost) : 0,
      labor_cost: order.labor_cost != null ? num(order.labor_cost) : 0,
      other_cost: order.other_cost != null ? num(order.other_cost) : 0,
      total_cost: order.total_cost != null ? num(order.total_cost) : 0,
      unit_cost: order.unit_cost != null ? num(order.unit_cost) : 0,
      product_name: order.items?.name ?? "—",
      product_code: order.items?.code ?? "—",
      product_unit: order.items?.unit ?? "",
      product_type: order.items?.type,
      completed_by: order.completed_by ?? null,
      completed_by_name: completedByName,
    };
  });
}

export async function getProductionCostReport(filter?: {
  from?: string;
  to?: string;
  productId?: string;
}): Promise<ProductionCostReportRow[]> {
  if (!isSupabaseConfigured()) {
    return demoProductionCostReport(filter);
  }

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("production_orders")
    .select("*, items(name, code, unit, unit_price)")
    .eq("status", "hoan_thanh")
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false });

  if (filter?.from) query = query.gte("completed_at", filter.from);
  if (filter?.to) query = query.lte("completed_at", `${filter.to}T23:59:59.999Z`);
  if (filter?.productId && filter.productId !== "all") query = query.eq("product_id", filter.productId);

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoProductionCostReport(filter);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbOrder[]).map((order) => {
    const plannedQty = num(order.quantity);
    const actualQty = order.actual_quantity != null ? num(order.actual_quantity) : plannedQty;
    const wasteQty = order.waste_quantity != null ? num(order.waste_quantity) : 0;
    const totalOutput = actualQty + wasteQty;
    const wasteRate = totalOutput > 0 ? Math.round((wasteQty / totalOutput) * 1000) / 10 : 0;

    const materialCost = order.material_cost != null ? num(order.material_cost) : 0;
    const laborCost = order.labor_cost != null ? num(order.labor_cost) : 0;
    const otherCost = order.other_cost != null ? num(order.other_cost) : 0;
    const totalCost =
      order.total_cost != null ? num(order.total_cost) : materialCost + laborCost + otherCost;
    const unitCost =
      order.unit_cost != null
        ? num(order.unit_cost)
        : actualQty > 0
          ? Math.round(totalCost / actualQty)
          : 0;
    const salePrice = order.items?.unit_price != null ? num(order.items.unit_price) : 0;
    const grossProfitPerUnit = salePrice - unitCost;
    const grossMarginRate =
      salePrice > 0 ? Math.round((grossProfitPerUnit / salePrice) * 1000) / 10 : 0;

    return {
      order_id: order.id,
      order_code: order.code,
      product_id: order.product_id,
      product_name: order.items?.name ?? "—",
      product_code: order.items?.code ?? "—",
      product_unit: order.items?.unit ?? "",
      product_sale_price: salePrice,
      planned_quantity: plannedQty,
      actual_quantity: actualQty,
      waste_quantity: wasteQty,
      waste_rate: wasteRate,
      material_cost: materialCost,
      labor_cost: laborCost,
      other_cost: otherCost,
      total_cost: totalCost,
      unit_cost: unitCost,
      gross_profit_per_unit: grossProfitPerUnit,
      gross_margin_rate: grossMarginRate,
      completed_at: order.completed_at,
      note: order.note,
    };
  });
}

type DbCash = Omit<CashRow, "created_by_name"> & {
  profiles: { full_name: string } | null;
};

export async function getCashTransactions(filter: CashFilter = {}): Promise<CashRow[]> {
  if (!isSupabaseConfigured()) return demoCash(filter);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("cash_transactions")
    .select("*, profiles(full_name)")
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (filter.from) query = query.gte("transaction_date", filter.from);
  if (filter.to) query = query.lte("transaction_date", filter.to);
  if (filter.type && filter.type !== "all") query = query.eq("type", filter.type);

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoCash(filter);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbCash[]).map((row) => ({
    ...row,
    amount: num(row.amount),
    created_by_name: row.profiles?.full_name ?? null,
  }));
}

export async function getDashboardData(): Promise<DashboardData> {
  if (!isSupabaseConfigured()) return demoDashboard();

  const supabase = await createSupabaseServerClient();
  const start = startOfMonthISO(5);
  const today = todayISO();

  const [stockResult, balanceResult, ordersResult, cashResult] =
    await Promise.all([
      supabase.from("item_stock").select("on_hand, unit_price, min_stock"),
      supabase.from("cash_balance").select("balance").maybeSingle(),
      supabase
        .from("production_orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "cho_xac_nhan")
        .lte("planned_date", today),
      supabase
        .from("cash_transactions")
        .select("type, amount, transaction_date")
        .gte("transaction_date", start),
    ]);

  if (stockResult.error) throw new Error(stockResult.error.message);
  if (balanceResult.error) throw new Error(balanceResult.error.message);
  if (ordersResult.error) throw new Error(ordersResult.error.message);
  if (cashResult.error) throw new Error(cashResult.error.message);

  const stock = (stockResult.data ?? []) as Array<{
    on_hand: number | string;
    unit_price: number | string;
    min_stock: number | string;
  }>;

  const totalStockValue = stock.reduce(
    (total, row) =>
      total + Math.max(num(row.on_hand), 0) * num(row.unit_price),
    0,
  );

  const lowStockCount = stock.filter(
    (row) => num(row.min_stock) > 0 && num(row.on_hand) < num(row.min_stock),
  ).length;

  const monthlyMap = new Map(
    lastMonths(6).map((month) => [month.key, { ...month, thu: 0, chi: 0 }]),
  );

  for (const row of (cashResult.data ?? []) as Array<{
    type: "thu" | "chi";
    amount: number | string;
    transaction_date: string;
  }>) {
    const bucket = monthlyMap.get(monthKey(`${row.transaction_date}T00:00:00`));
    if (!bucket) continue;
    if (row.type === "thu") bucket.thu += num(row.amount);
    else bucket.chi += num(row.amount);
  }

  return {
    totalStockValue,
    cashBalance: num(
      (balanceResult.data as { balance?: number | string } | null)?.balance,
    ),
    pendingOrdersToday: ordersResult.count ?? 0,
    lowStockCount,
    monthly: Array.from(monthlyMap.values()),
  };
}

// --- Nhân sự ---------------------------------------------------------------
// Phân hệ nhân sự cần Supabase thật (Admin API cho tài khoản). Ở chế độ demo
// (chưa cấu hình Supabase) các truy vấn trả về danh sách rỗng để trang hiển thị
// trạng thái trống.

type DbEmployee = Omit<Employee, "daily_wage"> & {
  daily_wage: number | string;
};

export async function getEmployees(): Promise<Employee[]> {
  if (!isSupabaseConfigured()) return demoEmployees();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name");

  if (error) throw new Error(error.message);

  return ((data ?? []) as unknown as DbEmployee[]).map((row) => ({
    ...row,
    daily_wage: num(row.daily_wage),
  }));
}

type DbTask = TaskRow & {
  employee: { full_name: string } | null;
  creator: { full_name: string } | null;
};

export async function getTasks(employeeId?: string): Promise<TaskRow[]> {
  if (!isSupabaseConfigured()) return demoTasks(employeeId);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("tasks")
    .select(
      "*, employee:profiles!tasks_employee_id_fkey(full_name), creator:profiles!tasks_created_by_fkey(full_name)",
    )
    .order("due_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (employeeId) query = query.eq("employee_id", employeeId);

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoTasks(employeeId);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbTask[]).map((row) => ({
    ...row,
    employee_name: row.employee?.full_name ?? "—",
    created_by_name: row.creator?.full_name ?? null,
  }));
}

type DbAttendance = AttendanceRow & {
  employee: { full_name: string } | null;
};

export async function getAttendance(period?: string): Promise<AttendanceRow[]> {
  if (!isSupabaseConfigured()) return demoAttendance(period);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("attendance")
    .select("*, employee:profiles!attendance_employee_id_fkey(full_name)")
    .order("work_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (period) {
    const { from, to } = periodBounds(period);
    query = query.gte("work_date", from).lte("work_date", to);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoAttendance(period);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbAttendance[]).map((row) => ({
    ...row,
    days: num(row.days),
    employee_name: row.employee?.full_name ?? "—",
  }));
}

export async function getAttendanceSummary(
  period: string,
): Promise<AttendanceSummary[]> {
  if (!isSupabaseConfigured()) return demoAttendanceSummary(period);

  const supabase = await createSupabaseServerClient();
  const { from, to } = periodBounds(period);
  const standardDays = getStandardWorkingDaysInMonth(period);

  const [{ data: employeesData, error: empErr }, { data: attData, error: attErr }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, job_title")
        .eq("active", true)
        .order("full_name"),
      supabase
        .from("attendance")
        .select("employee_id, work_date, days")
        .gte("work_date", from)
        .lte("work_date", to),
    ]);

  if (empErr) throw new Error(empErr.message);
  if (attErr) throw new Error(attErr.message);

  const recordsByEmp = new Map<string, Array<{ work_date: string; days: number }>>();
  for (const row of (attData ?? []) as Array<{
    employee_id: string;
    work_date: string;
    days: number | string;
  }>) {
    const list = recordsByEmp.get(row.employee_id) ?? [];
    list.push({ work_date: row.work_date, days: num(row.days) });
    recordsByEmp.set(row.employee_id, list);
  }

  return ((employeesData ?? []) as Array<{
    id: string;
    full_name: string;
    job_title: string | null;
  }>)
    .map((emp) => ({
      employee_id: emp.id,
      full_name: emp.full_name,
      job_title: emp.job_title,
      total_days: calculateEffectiveWorkDays(
        standardDays,
        recordsByEmp.get(emp.id) ?? [],
      ),
    }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
}

type DbPayroll = Omit<
  PayrollRow,
  "total_days" | "daily_wage" | "base_salary" | "adjustments" | "net_salary"
> & {
  total_days: number | string;
  daily_wage: number | string;
  base_salary: number | string;
  adjustments: number | string;
  net_salary: number | string;
};

export async function getPayroll(period: string): Promise<PayrollRow[]> {
  if (!isSupabaseConfigured()) return demoPayroll(period);

  const supabase = await createSupabaseServerClient();
  const { from, to } = periodBounds(period);
  const standardDays = getStandardWorkingDaysInMonth(period);

  const [{ data, error }, { data: attData }] = await Promise.all([
    supabase.rpc("calculate_payroll", { p_period: period }),
    supabase
      .from("attendance")
      .select("employee_id, work_date, days")
      .gte("work_date", from)
      .lte("work_date", to),
  ]);
  if (error) throw new Error(error.message);

  const recordsByEmp = new Map<string, Array<{ work_date: string; days: number }>>();
  for (const att of (attData ?? []) as Array<{
    employee_id: string;
    work_date: string;
    days: number | string;
  }>) {
    const list = recordsByEmp.get(att.employee_id) ?? [];
    list.push({ work_date: att.work_date, days: num(att.days) });
    recordsByEmp.set(att.employee_id, list);
  }

  return ((data ?? []) as unknown as DbPayroll[]).map((row) => {
    const totalDays = calculateEffectiveWorkDays(
      standardDays,
      recordsByEmp.get(row.employee_id) ?? [],
    );
    const monthlySalary = num(row.daily_wage);
    const actualDailyWage = Math.round(monthlySalary / standardDays);
    const baseSalary = Math.round((monthlySalary * totalDays) / standardDays);
    const adjustments = num(row.adjustments);
    const netSalary = baseSalary + adjustments;

    return {
      ...row,
      total_days: totalDays,
      monthly_salary: monthlySalary,
      standard_days: standardDays,
      daily_wage: actualDailyWage,
      base_salary: baseSalary,
      adjustments,
      net_salary: netSalary,
    };
  });
}

type DbAdjustment = PayrollAdjustmentRow & {
  employee: { full_name: string } | null;
};

export async function getPayrollAdjustments(
  period?: string,
): Promise<PayrollAdjustmentRow[]> {
  if (!isSupabaseConfigured()) return demoPayrollAdjustments(period);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("payroll_adjustments")
    .select(
      "*, employee:profiles!payroll_adjustments_employee_id_fkey(full_name)",
    )
    .order("created_at", { ascending: false });
  if (period) query = query.eq("period", period);

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoPayrollAdjustments(period);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbAdjustment[]).map((row) => ({
    ...row,
    amount: num(row.amount),
    employee_name: row.employee?.full_name ?? "—",
  }));
}

export type MyPayrollData = {
  full_name: string;
  job_title: string | null;
  role: Role;
  period: string;
  standard_days: number;
  total_days: number;
  monthly_salary: number;
  daily_wage: number;
  base_salary: number;
  total_adjustments: number;
  net_salary: number;
  attendance_records: Array<{
    id: string;
    work_date: string;
    days: number;
    note: string | null;
  }>;
  adjustments: Array<{
    id: string;
    amount: number;
    description: string | null;
    created_at: string;
  }>;
};

export async function getMyPayroll(
  userId: string,
  period: string,
): Promise<MyPayrollData | null> {
  if (!isSupabaseConfigured()) return demoMyPayroll(period);

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { from, to } = periodBounds(period);
  const standardDays = getStandardWorkingDaysInMonth(period);

  const [
    { data: profile, error: profErr },
    { data: attData, error: attErr },
    { data: adjData, error: adjErr },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, job_title, role, daily_wage")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("attendance")
      .select("id, work_date, days, note")
      .eq("employee_id", userId)
      .gte("work_date", from)
      .lte("work_date", to)
      .order("work_date", { ascending: true }),
    supabase
      .from("payroll_adjustments")
      .select("id, amount, description, created_at")
      .eq("employee_id", userId)
      .eq("period", period)
      .order("created_at", { ascending: false }),
  ]);

  if (profErr) throw new Error(profErr.message);
  if (attErr && !isMissingTableError(attErr)) throw new Error(attErr.message);
  if (adjErr && !isMissingTableError(adjErr)) throw new Error(adjErr.message);
  if (!profile) return null;

  const attendanceRecords = ((attData ?? []) as Array<{
    id: string;
    work_date: string;
    days: number | string;
    note: string | null;
  }>).map((r) => ({
    id: r.id,
    work_date: r.work_date,
    days: num(r.days),
    note: r.note,
  }));

  const adjustments = ((adjData ?? []) as Array<{
    id: string;
    amount: number | string;
    description: string | null;
    created_at: string;
  }>).map((a) => ({
    id: a.id,
    amount: num(a.amount),
    description: a.description,
    created_at: a.created_at,
  }));

  const totalDays = calculateEffectiveWorkDays(standardDays, attendanceRecords);
  const monthlySalary = num((profile as { daily_wage: number | string }).daily_wage);
  const dailyWage = Math.round(monthlySalary / standardDays);
  const baseSalary = Math.round((monthlySalary * totalDays) / standardDays);
  const totalAdjustments = adjustments.reduce((s, a) => s + a.amount, 0);
  const netSalary = baseSalary + totalAdjustments;

  return {
    full_name: (profile as { full_name: string }).full_name,
    job_title: (profile as { job_title: string | null }).job_title,
    role: (profile as { role: Role }).role,
    period,
    standard_days: standardDays,
    total_days: totalDays,
    monthly_salary: monthlySalary,
    daily_wage: dailyWage,
    base_salary: baseSalary,
    total_adjustments: totalAdjustments,
    net_salary: netSalary,
    attendance_records: attendanceRecords,
    adjustments,
  };
}

// --- Bán hàng & Khách hàng -------------------------------------------------

export async function getCustomers(search?: string): Promise<Customer[]> {
  if (!isSupabaseConfigured()) return demoCustomers(search);

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  let query = supabase.from("customers").select("*").order("name");
  const keyword = safeSearch(search);
  if (keyword) {
    query = query.or(`name.ilike.%${keyword}%,code.ilike.%${keyword}%,phone.ilike.%${keyword}%`);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoCustomers(search);
    throw new Error(error.message);
  }
  return data ?? [];
}

type DbCustomerItemPrice = {
  id: string;
  customer_id: string;
  item_id: string;
  unit_price: number | string;
  effective_date: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
  item: {
    name: string;
    code: string;
    unit: string;
  } | null;
};

export async function getCustomerItemPrices(customerId?: string): Promise<CustomerItemPrice[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();

  let query = supabase
    .from("customer_item_prices")
    .select("*, item:items(name, code, unit)")
    .order("effective_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (customerId) {
    query = query.eq("customer_id", customerId);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return [];
    throw new Error(error.message);
  }

  return ((data ?? []) as DbCustomerItemPrice[]).map((row) => ({
    id: row.id,
    customer_id: row.customer_id,
    item_id: row.item_id,
    unit_price: Number(row.unit_price),
    effective_date: row.effective_date,
    note: row.note,
    created_by: row.created_by,
    created_at: row.created_at,
    item_name: row.item?.name,
    item_code: row.item?.code,
    item_unit: row.item?.unit,
  }));
}

type DbSalesOrderItem = {
  id: string;
  order_id: string;
  item_id: string;
  quantity: number | string;
  unit_price: number | string;
  total_price: number | string;
  commercial_name?: string | null;
  packing_spec?: string | null;
  item: {
    name: string;
    code: string;
    unit: string;
    commercial_name?: string | null;
    packing_spec?: string | null;
    pack_size?: number | string | null;
    pack_unit?: string | null;
  } | null;
};

type DbSalesOrder = {
  id: string;
  code: string;
  customer_id: string;
  order_date: string;
  delivery_date: string | null;
  status: SalesOrderStatus;
  total_amount: number | string;
  paid_amount: number | string;
  payment_status: "chua_thanh_toan" | "thanh_toan_mot_phan" | "da_thanh_toan";
  note: string | null;
  created_by: string | null;
  created_at: string;
  customer: { name: string; phone: string | null; address?: string | null } | null;
  items: DbSalesOrderItem[];
};

export async function getSalesOrders(
  status?: SalesOrderStatus | "all",
): Promise<SalesOrderRow[]> {
  if (!isSupabaseConfigured()) return demoSalesOrders(status);

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  let query = supabase
    .from("sales_orders")
    .select(
      `*,
       customer:customers(name, phone, address),
       items:sales_order_items(*, item:items(*))`,
    )
    .order("order_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoSalesOrders(status);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbSalesOrder[]).map((order) => ({
    id: order.id,
    code: order.code,
    customer_id: order.customer_id,
    order_date: order.order_date,
    delivery_date: order.delivery_date,
    status: order.status,
    total_amount: num(order.total_amount),
    paid_amount: num(order.paid_amount),
    payment_status: order.payment_status,
    note: order.note,
    created_by: order.created_by,
    created_at: order.created_at,
    customer_name: order.customer?.name ?? "—",
    customer_phone: order.customer?.phone ?? null,
    customer_address: order.customer?.address ?? null,
    items: (order.items ?? []).map((i) => ({
      id: i.id,
      order_id: i.order_id,
      item_id: i.item_id,
      quantity: num(i.quantity),
      unit_price: num(i.unit_price),
      total_price: num(i.total_price),
      item_name: i.item?.name ?? "—",
      item_code: i.item?.code ?? "—",
      item_unit: i.item?.unit ?? "—",
      commercial_name: i.commercial_name || i.item?.commercial_name || null,
      packing_spec: i.packing_spec || i.item?.packing_spec || null,
      pack_size: i.item?.pack_size ? num(i.item.pack_size) : null,
      pack_unit: i.item?.pack_unit ?? null,
    })),
  }));
}

export async function getSalesOrder(id: string): Promise<SalesOrderRow | null> {
  if (!isSupabaseConfigured()) return demoSalesOrder(id);

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("sales_orders")
    .select(
      `*,
       customer:customers(name, phone, address),
       items:sales_order_items(*, item:items(*))`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) return demoSalesOrder(id);
    throw new Error(error.message);
  }
  if (!data) return null;

  const order = data as unknown as DbSalesOrder;
  return {
    id: order.id,
    code: order.code,
    customer_id: order.customer_id,
    order_date: order.order_date,
    delivery_date: order.delivery_date,
    status: order.status,
    total_amount: num(order.total_amount),
    paid_amount: num(order.paid_amount),
    payment_status: order.payment_status,
    note: order.note,
    created_by: order.created_by,
    created_at: order.created_at,
    customer_name: order.customer?.name ?? "—",
    customer_phone: order.customer?.phone ?? null,
    customer_address: order.customer?.address ?? null,
    items: (order.items ?? []).map((i) => ({
      id: i.id,
      order_id: i.order_id,
      item_id: i.item_id,
      quantity: num(i.quantity),
      unit_price: num(i.unit_price),
      total_price: num(i.total_price),
      item_name: i.item?.name ?? "—",
      item_code: i.item?.code ?? "—",
      item_unit: i.item?.unit ?? "—",
      commercial_name: i.commercial_name || i.item?.commercial_name || null,
      packing_spec: i.packing_spec || i.item?.packing_spec || null,
      pack_size: i.item?.pack_size ? num(i.item.pack_size) : null,
      pack_unit: i.item?.pack_unit ?? null,
    })),
  };
}

// --- Mua hàng & Nhà cung cấp -----------------------------------------------

type DbPurchaseOrderItem = {
  id: string;
  order_id: string;
  item_id: string;
  quantity: number | string;
  unit_price: number | string;
  total_price: number | string;
  item: { name: string; code: string; unit: string } | null;
};

type DbPurchaseOrder = {
  id: string;
  code: string;
  supplier_id: string;
  order_date: string;
  delivery_date: string | null;
  status: PurchaseOrderStatus;
  total_amount: number | string;
  paid_amount: number | string;
  payment_status: "chua_thanh_toan" | "thanh_toan_mot_phan" | "da_thanh_toan";
  note: string | null;
  created_by: string | null;
  created_at: string;
  supplier: { name: string; phone: string | null } | null;
  items: DbPurchaseOrderItem[];
};

export async function getPurchaseOrders(
  status?: PurchaseOrderStatus | "all",
): Promise<PurchaseOrderRow[]> {
  if (!isSupabaseConfigured()) return demoPurchaseOrders(status);

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("purchase_orders")
    .select(
      `*,
       supplier:suppliers(name, phone),
       items:purchase_order_items(*, item:items(name, code, unit))`,
    )
    .order("order_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) return demoPurchaseOrders(status);
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as DbPurchaseOrder[]).map((order) => ({
    id: order.id,
    code: order.code,
    supplier_id: order.supplier_id,
    order_date: order.order_date,
    delivery_date: order.delivery_date,
    status: order.status,
    total_amount: num(order.total_amount),
    paid_amount: num(order.paid_amount),
    payment_status: order.payment_status,
    note: order.note,
    created_by: order.created_by,
    created_at: order.created_at,
    supplier_name: order.supplier?.name ?? "—",
    supplier_phone: order.supplier?.phone ?? null,
    items: (order.items ?? []).map((i) => ({
      id: i.id,
      order_id: i.order_id,
      item_id: i.item_id,
      quantity: num(i.quantity),
      unit_price: num(i.unit_price),
      total_price: num(i.total_price),
      item_name: i.item?.name ?? "—",
      item_code: i.item?.code ?? "—",
      item_unit: i.item?.unit ?? "—",
    })),
  }));
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrderRow | null> {
  if (!isSupabaseConfigured()) return demoPurchaseOrder(id);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("purchase_orders")
    .select(
      `*,
       supplier:suppliers(name, phone),
       items:purchase_order_items(*, item:items(name, code, unit))`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) return demoPurchaseOrder(id);
    throw new Error(error.message);
  }
  if (!data) return null;

  const order = data as unknown as DbPurchaseOrder;
  return {
    id: order.id,
    code: order.code,
    supplier_id: order.supplier_id,
    order_date: order.order_date,
    delivery_date: order.delivery_date,
    status: order.status,
    total_amount: num(order.total_amount),
    paid_amount: num(order.paid_amount),
    payment_status: order.payment_status,
    note: order.note,
    created_by: order.created_by,
    created_at: order.created_at,
    supplier_name: order.supplier?.name ?? "—",
    supplier_phone: order.supplier?.phone ?? null,
    items: (order.items ?? []).map((i) => ({
      id: i.id,
      order_id: i.order_id,
      item_id: i.item_id,
      quantity: num(i.quantity),
      unit_price: num(i.unit_price),
      total_price: num(i.total_price),
      item_name: i.item?.name ?? "—",
      item_code: i.item?.code ?? "—",
      item_unit: i.item?.unit ?? "—",
    })),
  };
}

// --- Công nợ ---------------------------------------------------------------

export async function getCustomerDebts(): Promise<CustomerDebtRow[]> {
  if (!isSupabaseConfigured()) return demoCustomerDebts();

  const supabase = isAdminConfigured()
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data: customers, error: cErr } = await supabase
    .from("customers")
    .select("id, code, name, phone")
    .order("name");
  if (cErr) {
    if (isMissingTableError(cErr)) return demoCustomerDebts();
    throw new Error(cErr.message);
  }

  const { data: orders, error: oErr } = await supabase
    .from("sales_orders")
    .select("customer_id, total_amount, paid_amount, status")
    .neq("status", "huy");
  if (oErr) {
    if (isMissingTableError(oErr)) return demoCustomerDebts();
    throw new Error(oErr.message);
  }

  const statsMap = new Map<string, { totalSales: number; totalPaid: number }>();
  for (const o of orders ?? []) {
    const cur = statsMap.get(o.customer_id) ?? { totalSales: 0, totalPaid: 0 };
    cur.totalSales += num(o.total_amount);
    cur.totalPaid += num(o.paid_amount);
    statsMap.set(o.customer_id, cur);
  }

  return (customers ?? [])
    .map((c) => {
      const stats = statsMap.get(c.id) ?? { totalSales: 0, totalPaid: 0 };
      const debtAmount = Math.max(stats.totalSales - stats.totalPaid, 0);
      return {
        customer_id: c.id,
        customer_code: c.code,
        customer_name: c.name,
        customer_phone: c.phone,
        total_sales: stats.totalSales,
        total_paid: stats.totalPaid,
        debt_amount: debtAmount,
      };
    })
    .filter((r) => r.total_sales > 0)
    .sort((a, b) => b.debt_amount - a.debt_amount);
}

export async function getSupplierDebts(): Promise<SupplierDebtRow[]> {
  if (!isSupabaseConfigured()) return demoSupplierDebts();

  const supabase = await createSupabaseServerClient();
  const { data: suppliers, error: sErr } = await supabase
    .from("suppliers")
    .select("id, name, phone")
    .order("name");
  if (sErr) {
    if (isMissingTableError(sErr)) return demoSupplierDebts();
    throw new Error(sErr.message);
  }

  const { data: orders, error: oErr } = await supabase
    .from("purchase_orders")
    .select("supplier_id, total_amount, paid_amount, status")
    .neq("status", "huy");
  if (oErr) {
    if (isMissingTableError(oErr)) return demoSupplierDebts();
    throw new Error(oErr.message);
  }

  const statsMap = new Map<string, { totalPurchases: number; totalPaid: number }>();
  for (const o of orders ?? []) {
    const cur = statsMap.get(o.supplier_id) ?? { totalPurchases: 0, totalPaid: 0 };
    cur.totalPurchases += num(o.total_amount);
    cur.totalPaid += num(o.paid_amount);
    statsMap.set(o.supplier_id, cur);
  }

  return (suppliers ?? [])
    .map((s) => {
      const stats = statsMap.get(s.id) ?? { totalPurchases: 0, totalPaid: 0 };
      const debtAmount = Math.max(stats.totalPurchases - stats.totalPaid, 0);
      return {
        supplier_id: s.id,
        supplier_name: s.name,
        supplier_phone: s.phone,
        total_purchases: stats.totalPurchases,
        total_paid: stats.totalPaid,
        debt_amount: debtAmount,
      };
    })
    .filter((r) => r.total_purchases > 0)
    .sort((a, b) => b.debt_amount - a.debt_amount);
}
