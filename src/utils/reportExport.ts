// src/utils/reportExport.ts

export type ReportMode = 'day' | 'month' | 'year' | 'custom';

export interface ReportOrderItem {
  product?: { name?: string };
  selectedWeight?: { weight?: string; price?: number };
  quantity?: number;
}

export interface ReportOrder {
  id: string;
  items: ReportOrderItem[];
  total: number | string;
  status: string;
  payment_method: string;
  payment_status: string;
  address: {
    fullName?: string;
    receiverName?: string;
    name?: string;
    phone?: string;
    receiverPhone?: string;
    email?: string;
    receiverEmail?: string;
    city?: string;
    state?: string;
    pincode?: string;
    service?: string;
    branchName?: string;
  };
  created_at: string;
}

export interface ReportFilterParams {
  mode: ReportMode;
  day: string;      // YYYY-MM-DD
  month: string;    // YYYY-MM
  year: string;     // YYYY
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function toLocalYMD(dateInput: Date | string): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getReportPeriodMeta(params: ReportFilterParams): {
  periodLabel: string;
  filenameSlug: string;
} {
  if (params.mode === 'day') {
    const formatted = params.day
      ? new Date(`${params.day}T00:00:00`).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Selected Day';
    return {
      periodLabel: `Daily Report (${formatted})`,
      filenameSlug: `daily-${params.day || 'report'}`,
    };
  }

  if (params.mode === 'month') {
    const [y, m] = (params.month || '').split('-');
    const monthIdx = Number(m) - 1;
    const label =
      y && monthIdx >= 0 && monthIdx < 12 ? `${MONTH_NAMES[monthIdx]} ${y}` : params.month;
    return {
      periodLabel: `Monthly Report (${label})`,
      filenameSlug: `monthly-${params.month || 'report'}`,
    };
  }

  if (params.mode === 'year') {
    return {
      periodLabel: `Yearly Report (${params.year})`,
      filenameSlug: `yearly-${params.year || 'report'}`,
    };
  }

  const fromStr = params.fromDate || 'Start';
  const toStr = params.toDate || 'Today';
  return {
    periodLabel: `Custom Range Report (${fromStr} to ${toStr})`,
    filenameSlug: `custom-${fromStr}-to-${toStr}`,
  };
}

export function filterOrdersForReport<T extends ReportOrder>(
  orders: T[],
  params: ReportFilterParams
): { filtered: T[]; periodLabel: string; filenameSlug: string } {
  const { periodLabel, filenameSlug } = getReportPeriodMeta(params);

  const filtered = orders.filter((o) => {
    const ymd = toLocalYMD(o.created_at);
    if (!ymd) return false;

    if (params.mode === 'day') {
      return ymd === params.day;
    }
    if (params.mode === 'month') {
      return ymd.startsWith(params.month);
    }
    if (params.mode === 'year') {
      return ymd.startsWith(params.year);
    }

    // custom range
    if (params.fromDate && ymd < params.fromDate) return false;
    if (params.toDate && ymd > params.toDate) return false;
    return true;
  });

  return { filtered, periodLabel, filenameSlug };
}

export function computeReportSummary(orders: ReportOrder[]) {
  let totalRevenue = 0;
  let totalBags = 0;
  let onlineTotal = 0;
  let onlineCount = 0;
  let codTotal = 0;
  let codCount = 0;
  let paidTotal = 0;
  let paidCount = 0;
  let pendingTotal = 0;
  let pendingCount = 0;

  const productMap = new Map<
    string,
    { name: string; weight: string; qty: number; revenue: number }
  >();

  for (const o of orders) {
    const amt = Number(o.total) || 0;
    totalRevenue += amt;

    if (o.payment_method === 'cod') {
      codCount++;
      codTotal += amt;
    } else {
      onlineCount++;
      onlineTotal += amt;
    }

    if (o.payment_status === 'paid') {
      paidCount++;
      paidTotal += amt;
    } else {
      pendingCount++;
      pendingTotal += amt;
    }

    if (Array.isArray(o.items)) {
      for (const item of o.items) {
        const qty = Number(item.quantity) || 0;
        const unitPrice = Number(item.selectedWeight?.price) || 0;
        const name = item.product?.name || 'Rice Variety';
        const weight = item.selectedWeight?.weight || '';
        totalBags += qty;

        const key = `${name}__${weight}`;
        const existing = productMap.get(key);
        if (existing) {
          existing.qty += qty;
          existing.revenue += qty * unitPrice;
        } else {
          productMap.set(key, {
            name,
            weight,
            qty,
            revenue: qty * unitPrice,
          });
        }
      }
    }
  }

  const productBreakdown = Array.from(productMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  return {
    totalOrders: orders.length,
    totalRevenue,
    totalBags,
    onlineTotal,
    onlineCount,
    codTotal,
    codCount,
    paidTotal,
    paidCount,
    pendingTotal,
    pendingCount,
    productBreakdown,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvReport(
  orders: ReportOrder[],
  periodLabel: string,
  filenameSlug: string
): void {
  const summary = computeReportSummary(orders);
  const rows: string[][] = [];

  rows.push(['Hariharan Traders Rice - Sales & Orders Report']);
  rows.push(['Report Period', periodLabel]);
  rows.push(['Generated On', new Date().toLocaleString('en-IN')]);
  rows.push([]);

  // Summary block
  rows.push(['SUMMARY']);
  rows.push(['Total Orders', String(summary.totalOrders)]);
  rows.push(['Total Bags Sold', String(summary.totalBags)]);
  rows.push(['Total Revenue (INR)', String(summary.totalRevenue)]);
  rows.push(['Online / Razorpay Orders', `${summary.onlineCount} (INR ${summary.onlineTotal})`]);
  rows.push(['Cash on Delivery Orders', `${summary.codCount} (INR ${summary.codTotal})`]);
  rows.push(['Paid Amount (INR)', `${summary.paidTotal} (${summary.paidCount} orders)`]);
  rows.push(['Pending Amount (INR)', `${summary.pendingTotal} (${summary.pendingCount} orders)`]);
  rows.push([]);

  // Product breakdown
  rows.push(['PRODUCT-WISE SALES BREAKDOWN']);
  rows.push(['Product Name', 'Pack Size', 'Quantity Sold', 'Total Sales (INR)']);
  for (const prod of summary.productBreakdown) {
    rows.push([prod.name, prod.weight, String(prod.qty), String(prod.revenue)]);
  }
  rows.push([]);

  // Itemized orders
  rows.push(['ITEMIZED ORDERS']);
  rows.push([
    'Order ID',
    'Date',
    'Time',
    'Customer Name',
    'Phone',
    'Email',
    'Parcel Service',
    'Branch Name',
    'City',
    'State',
    'Ordered Items',
    'Total Bags',
    'Order Total (INR)',
    'Payment Method',
    'Payment Status',
    'Order Status',
  ]);

  for (const o of orders) {
    const dt = new Date(o.created_at);
    const dateStr = isNaN(dt.getTime())
      ? ''
      : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = isNaN(dt.getTime())
      ? ''
      : dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    const customerName = o.address?.receiverName || o.address?.fullName || o.address?.name || 'Customer';
    const customerPhone = o.address?.receiverPhone || o.address?.phone || '';
    const customerEmail = o.address?.receiverEmail || o.address?.email || '';
    const itemsText = Array.isArray(o.items)
      ? o.items
          .map(
            (item) =>
              `${item.quantity || 1} x ${item.product?.name || 'Rice'} (${item.selectedWeight?.weight || ''}) @ Rs.${item.selectedWeight?.price || 0}`
          )
          .join(' | ')
      : '';
    const bagsCount = Array.isArray(o.items)
      ? o.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
      : 0;

    rows.push([
      o.id,
      dateStr,
      timeStr,
      customerName,
      customerPhone,
      customerEmail,
      o.address?.service || '',
      o.address?.branchName || '',
      o.address?.city || '',
      o.address?.state || '',
      itemsText,
      String(bagsCount),
      String(Number(o.total) || 0),
      (o.payment_method || '').toUpperCase(),
      (o.payment_status || '').toUpperCase(),
      (o.status || '').toUpperCase(),
    ]);
  }

  const csvContent =
    '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `hariharan-traders-${filenameSlug}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printPdfReport(orders: ReportOrder[], periodLabel: string): boolean {
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return false;

  const summary = computeReportSummary(orders);

  const productRowsHtml = summary.productBreakdown
    .map(
      (p) => `
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td>${escapeHtml(p.weight)}</td>
        <td style="text-align:right">${p.qty}</td>
        <td style="text-align:right">₹${p.revenue.toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  const orderRowsHtml = orders
    .map((o) => {
      const dt = new Date(o.created_at);
      const dateText = isNaN(dt.getTime())
        ? ''
        : dt.toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
      const customerName = o.address?.receiverName || o.address?.fullName || o.address?.name || 'Customer';
      const customerPhone = o.address?.receiverPhone || o.address?.phone || '';
      const branch = [o.address?.service, o.address?.branchName || o.address?.city]
        .filter(Boolean)
        .join(' — ');
      const itemsText = Array.isArray(o.items)
        ? o.items
            .map(
              (item) =>
                `${item.quantity || 1}× ${item.product?.name || 'Rice'} (${item.selectedWeight?.weight || ''})`
            )
            .join('<br/>')
        : '';

      return `
      <tr>
        <td style="font-family:monospace;font-size:11px">${escapeHtml(o.id)}</td>
        <td style="font-size:11px">${escapeHtml(dateText)}</td>
        <td><strong>${escapeHtml(customerName)}</strong><br/><span style="color:#57534e;font-size:11px">${escapeHtml(customerPhone)}</span></td>
        <td style="font-size:11px">${escapeHtml(branch)}</td>
        <td style="font-size:11px">${itemsText}</td>
        <td style="font-size:11px;text-transform:uppercase">${escapeHtml(o.payment_method)} • ${escapeHtml(o.payment_status)}</td>
        <td style="font-size:11px;text-transform:capitalize">${escapeHtml(o.status)}</td>
        <td style="text-align:right;font-weight:bold">₹${Number(o.total).toLocaleString('en-IN')}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Hariharan Traders — ${escapeHtml(periodLabel)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1c1917; padding: 24px; max-width: 1100px; margin: 0 auto; }
    h1 { margin: 0 0 4px; font-size: 22px; color: #1c1917; }
    .sub { color: #78716c; font-size: 13px; margin-bottom: 18px; }
    .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .card { border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px; background: #fafaf9; }
    .card-label { font-size: 11px; text-transform: uppercase; color: #78716c; font-weight: 700; }
    .card-val { font-size: 20px; font-weight: 800; margin-top: 4px; color: #1c1917; }
    .card-sub { font-size: 11px; color: #57534e; margin-top: 2px; }
    h2 { font-size: 15px; margin: 20px 0 8px; border-bottom: 2px solid #d4a017; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
    th, td { border: 1px solid #e7e5e4; padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: #f5f5f4; font-weight: 700; font-size: 11px; text-transform: uppercase; color: #44403c; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;">
    <div>
      <h1>Hariharan Traders Rice — Sales Report</h1>
      <div class="sub">${escapeHtml(periodLabel)} • Generated on ${escapeHtml(new Date().toLocaleString('en-IN'))}</div>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#d4a017;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
  </div>

  <div class="cards">
    <div class="card">
      <div class="card-label">Total Sales</div>
      <div class="card-val">₹${summary.totalRevenue.toLocaleString('en-IN')}</div>
      <div class="card-sub">${summary.totalOrders} orders • ${summary.totalBags} bags</div>
    </div>
    <div class="card">
      <div class="card-label">Online / Razorpay</div>
      <div class="card-val">₹${summary.onlineTotal.toLocaleString('en-IN')}</div>
      <div class="card-sub">${summary.onlineCount} orders</div>
    </div>
    <div class="card">
      <div class="card-label">Cash on Delivery</div>
      <div class="card-val">₹${summary.codTotal.toLocaleString('en-IN')}</div>
      <div class="card-sub">${summary.codCount} orders</div>
    </div>
    <div class="card">
      <div class="card-label">Collection Status</div>
      <div class="card-val">₹${summary.paidTotal.toLocaleString('en-IN')}</div>
      <div class="card-sub">Pending: ₹${summary.pendingTotal.toLocaleString('en-IN')} (${summary.pendingCount})</div>
    </div>
  </div>

  <h2>Product-wise Summary</h2>
  <table>
    <thead>
      <tr>
        <th>Product Name</th>
        <th>Pack Size</th>
        <th style="text-align:right">Bags Sold</th>
        <th style="text-align:right">Sales Amount</th>
      </tr>
    </thead>
    <tbody>${productRowsHtml || '<tr><td colspan="4">No items</td></tr>'}</tbody>
  </table>

  <h2>Itemized Orders (${orders.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Order ID</th>
        <th>Date & Time</th>
        <th>Customer</th>
        <th>Pickup Counter</th>
        <th>Items</th>
        <th>Payment</th>
        <th>Status</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${orderRowsHtml || '<tr><td colspan="8">No orders</td></tr>'}</tbody>
  </table>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
  return true;
}
