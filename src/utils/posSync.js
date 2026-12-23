import { posSupabase } from "../supabase.js";

const SALES_COLUMNS = 'id, amount, description, cart_items, is_credit, is_account_settlement, created_at';
const EXPENSE_COLUMNS = 'id, amount, created_at';

const getEnv = (key, fallback) => {
  const metaEnv = typeof import.meta !== 'undefined' ? import.meta.env : null;
  const procEnv = typeof globalThis !== 'undefined' && globalThis.process?.env ? globalThis.process.env : null;
  return metaEnv?.[key] || procEnv?.[key] || fallback;
};

const getTableName = () => getEnv('VITE_POS_SALES_TABLE', 'daily_sales');
const getExpensesTableName = () => getEnv('VITE_POS_EXPENSES_TABLE', 'expenses');

/**
 * Calculate realized gross income for a single daily_sales row using the
 * Expense-Based True Net Profit Model (matching desh-digital-hub/src/utils/helpers.js).
 * Returns null if the row is an unpaid credit-only entry and should be skipped.
 */
export const calculateSaleNetProfit = (row) => {
  if (row.is_credit || row.isCredit) {
    return null;
  }

  const saleAmount = Number(row.amount || row.totalAmount || row.total_amount || row.total || 0);
  const desc = String(row.description || '');
  const items = Array.isArray(row.cart_items || row.cartItems)
    ? (row.cart_items || row.cartItems)
    : [];
  const isRepair =
    Boolean(row.isRepair || row.is_repair) ||
    desc.toLowerCase().startsWith('repair payment:') ||
    items.some((i) => i?.isRepairItem);

  if (isRepair) {
    let directCost = items.reduce(
      (acc, item) => acc + Number(item?.cost || 0) * Number(item?.qty || item?.quantity || 1),
      0
    );
    if (directCost === 0) {
      directCost = Number(row.cost || 0);
    }
    return {
      income: Math.max(0, saleAmount - directCost),
      isRepair: true,
      directCost,
      saleAmount,
    };
  }

  const resaleCost = items.reduce((acc, item) => {
    if (item?.itemType !== 'resale') return acc;
    return acc + Number(item?.cost || 0) * Number(item?.qty || item?.quantity || 1);
  }, 0);

  return {
    income: saleAmount - resaleCost,
    isRepair: false,
    directCost: resaleCost,
    saleAmount,
  };
};

const fetchAllRows = async (tableName, columns, startIso = null, endIso = null, gtIso = null) => {
  const pageSize = 1000;
  let from = 0;
  const rows = [];

  while (true) {
    let query = posSupabase
      .from(tableName)
      .select(columns)
      .order('created_at', { ascending: true })
      .range(from, from + pageSize - 1);

    if (gtIso) query = query.gt('created_at', gtIso);
    if (startIso) query = query.gte('created_at', startIso);
    if (endIso) query = query.lte('created_at', endIso);

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) break;

    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return rows;
};

/**
 * Fetch and calculate new real net profit from POS Supabase (desh-digital-hub):
 * Real Net Profit = sum(daily_sales realized income) - sum(expenses.amount)
 * @param {string|null} lastSyncDateStr - ISO date string of last sync timestamp
 * @returns {Promise<{ sum: number, count: number, salesIncome?: number, expensesTotal?: number, expenseCount?: number, latestTimestamp: string|null, success: boolean, error?: string }>}
 */
export const fetchNewSalesSum = async (lastSyncDateStr) => {
  const lastSyncTime = lastSyncDateStr ? new Date(lastSyncDateStr).getTime() : 0;

  if (!posSupabase) {
    return {
      success: false,
      error: "POS Supabase client is not configured. Please check VITE_POS_SUPABASE_URL and VITE_POS_SUPABASE_ANON_KEY."
    };
  }

  try {
    const gtIso =
      Number.isFinite(lastSyncTime) && lastSyncTime > 0
        ? new Date(lastSyncTime).toISOString()
        : null;

    const [salesRows, expenseRows] = await Promise.all([
      fetchAllRows(getTableName(), SALES_COLUMNS, null, null, gtIso),
      fetchAllRows(getExpensesTableName(), EXPENSE_COLUMNS, null, null, gtIso),
    ]);

    let salesIncome = 0;
    let count = 0;
    let latestTimestamp = null;

    salesRows.forEach((row) => {
      const rawTimestamp = row.created_at || row.timestamp || row.date;
      if (!rawTimestamp) return;
      const saleTime = new Date(rawTimestamp).getTime();

      if (saleTime > lastSyncTime) {
        const calc = calculateSaleNetProfit(row);
        if (!calc) return;

        salesIncome += calc.income;
        count++;
        if (!latestTimestamp || saleTime > latestTimestamp) {
          latestTimestamp = saleTime;
        }
      }
    });

    let expensesTotal = 0;
    let expenseCount = 0;

    expenseRows.forEach((row) => {
      if (!row.created_at) return;
      const expTime = new Date(row.created_at).getTime();
      if (expTime > lastSyncTime) {
        expensesTotal += Number(row.amount || 0);
        expenseCount++;
        if (!latestTimestamp || expTime > latestTimestamp) {
          latestTimestamp = expTime;
        }
      }
    });

    const netProfit = Math.round((salesIncome - expensesTotal) * 100) / 100;

    return {
      sum: netProfit,
      count,
      salesIncome: Math.round(salesIncome * 100) / 100,
      expensesTotal: Math.round(expensesTotal * 100) / 100,
      expenseCount,
      latestTimestamp: latestTimestamp ? new Date(latestTimestamp).toISOString() : null,
      success: true
    };
  } catch (err) {
    console.error("Error fetching from POS Supabase:", err);
    return {
      success: false,
      error: err.message || "Failed to fetch sales from POS database"
    };
  }
};

/**
 * Fetch and total POS real net profit across an optional ISO date range:
 * Real Net Profit = sum(daily_sales realized income) - sum(desh-digital-hub.expenses.amount)
 */
export const fetchPOSProfitForRange = async (startIso = null, endIso = null) => {
  if (!posSupabase) {
    return {
      success: false,
      error: "POS Supabase client is not configured. Please check VITE_POS_SUPABASE_URL and VITE_POS_SUPABASE_ANON_KEY."
    };
  }

  try {
    const [salesRows, expenseRows] = await Promise.all([
      fetchAllRows(getTableName(), SALES_COLUMNS, startIso, endIso, null),
      fetchAllRows(getExpensesTableName(), EXPENSE_COLUMNS, startIso, endIso, null),
    ]);

    let salesIncome = 0;
    let count = 0;
    let repairCount = 0;
    let skippedCreditCount = 0;
    let directCostTotal = 0;
    let grossTotal = 0;

    salesRows.forEach((row) => {
      const calc = calculateSaleNetProfit(row);
      if (!calc) {
        skippedCreditCount++;
        return;
      }
      salesIncome += calc.income;
      grossTotal += calc.saleAmount;
      directCostTotal += calc.directCost;
      count++;
      if (calc.isRepair) repairCount++;
    });

    const expensesTotal = expenseRows.reduce(
      (acc, row) => acc + Number(row.amount || 0),
      0
    );

    const netProfit = salesIncome - expensesTotal;

    return {
      success: true,
      sum: Math.round(netProfit * 100) / 100,
      salesIncome: Math.round(salesIncome * 100) / 100,
      expensesTotal: Math.round(expensesTotal * 100) / 100,
      expenseCount: expenseRows.length,
      grossTotal: Math.round(grossTotal * 100) / 100,
      directCostTotal: Math.round(directCostTotal * 100) / 100,
      count,
      repairCount,
      skippedCreditCount,
    };
  } catch (err) {
    console.error("Error fetching POS profit for range:", err);
    return {
      success: false,
      error: err.message || "Failed to fetch POS sales for reconciliation"
    };
  }
};
