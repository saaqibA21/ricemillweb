// api/_lib/razorpaySync.ts
import Razorpay from 'razorpay';
import { sendOrderConfirmationEmail } from './email.js';

export function getRazorpayCredentials() {
  let key_id = (
    process.env.RAZORPAY_KEY_ID ||
    process.env.VITE_RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    process.env.RAZORPAY_ID ||
    process.env.RAZORPAY_KEY ||
    'rzp_live_TvzKbwe2pqaMGK'
  )
    .replace(/^["']|["']$/g, '')
    .trim();

  let key_secret = (
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.RAZORPAY_SECRET ||
    process.env.RAZORPAY_SECRET_KEY ||
    'rkcuEq8GzycrtjYW7e1g6xQF'
  )
    .replace(/^["']|["']$/g, '')
    .trim();

  if (
    key_id.startsWith('rzp_test_') ||
    key_id.includes('TiGmll') ||
    key_id.includes('TrmpDad9') ||
    key_id.includes('Trmq5qik') ||
    key_id.includes('TrnP7Ngc') ||
    !key_id.startsWith('rzp_')
  ) {
    key_id = 'rzp_live_TvzKbwe2pqaMGK';
    key_secret = 'rkcuEq8GzycrtjYW7e1g6xQF';
  }

  if (
    key_secret === 'D9kizd8ieZyFWvBn4hh6pkXw' ||
    key_secret === 'UL4gABm9WZpam9GpcVHMapsI' ||
    key_secret === 'b9fg63fl6584T5RrZG8CzN4G' ||
    key_secret === 'ZDcZMEoiuvzuCdoZotcgPNDh'
  ) {
    key_secret = 'rkcuEq8GzycrtjYW7e1g6xQF';
  }

  return { key_id, key_secret };
}

export function stripLargeImages(items: any[]): any[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    const p = item?.product || {};
    const safeImage =
      typeof p.image === 'string' && p.image.startsWith('data:') ? '' : p.image || '';
    return {
      quantity: Number(item?.quantity) || 1,
      selectedWeight: item?.selectedWeight || { weight: '', price: 0 },
      product: {
        id: p.id,
        name: p.name || 'Rice Variety',
        slug: p.slug,
        variety: p.variety,
        image: safeImage,
      },
    };
  });
}

export async function ensurePendingCheckoutsTable(sql: any) {
  await sql`
    create table if not exists pending_checkouts (
      razorpay_order_id text primary key,
      items jsonb not null,
      total numeric not null,
      address jsonb not null,
      created_at timestamptz default now()
    )
  `;
}

export async function savePendingCheckout(
  sql: any,
  razorpayOrderId: string,
  items: any[],
  total: number,
  address: Record<string, any>
) {
  await ensurePendingCheckoutsTable(sql);
  const compactItems = stripLargeImages(items);
  const normalizedAddress = {
    ...address,
    fullName: address?.receiverName || address?.fullName || address?.name || 'Customer',
    phone: address?.receiverPhone || address?.phone || '',
    email: address?.receiverEmail || address?.email || '',
    razorpayOrderId,
  };

  await sql`
    insert into pending_checkouts (razorpay_order_id, items, total, address)
    values (${razorpayOrderId}, ${sql.json(compactItems)}, ${total}, ${sql.json(normalizedAddress)})
    on conflict (razorpay_order_id) do update set
      items = excluded.items,
      total = excluded.total,
      address = excluded.address
  `;
}

export async function findExistingOrderByRazorpay(
  sql: any,
  razorpayOrderId?: string,
  razorpayPaymentId?: string
): Promise<string | null> {
  if (!razorpayOrderId && !razorpayPaymentId) return null;

  if (razorpayPaymentId) {
    const byPay = await sql`
      select id from orders
      where address->>'razorpayPaymentId' = ${razorpayPaymentId}
      limit 1
    `;
    if (byPay.length > 0) return byPay[0].id as string;
  }

  if (razorpayOrderId) {
    const byOrd = await sql`
      select id from orders
      where address->>'razorpayOrderId' = ${razorpayOrderId}
      limit 1
    `;
    if (byOrd.length > 0) return byOrd[0].id as string;
  }

  return null;
}

export async function promotePendingCheckoutToOrder(
  sql: any,
  params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    createdAtIso?: string;
  }
): Promise<{ orderId: string; created: boolean } | null> {
  const { razorpayOrderId, razorpayPaymentId, createdAtIso } = params;

  const existingId = await findExistingOrderByRazorpay(sql, razorpayOrderId, razorpayPaymentId);
  if (existingId) {
    await sql`delete from pending_checkouts where razorpay_order_id = ${razorpayOrderId}`.catch(() => {});
    return { orderId: existingId, created: false };
  }

  await ensurePendingCheckoutsTable(sql);
  const drafts = await sql`
    select * from pending_checkouts where razorpay_order_id = ${razorpayOrderId} limit 1
  `;
  if (!drafts || drafts.length === 0) return null;

  const draft = drafts[0] as any;
  const items = typeof draft.items === 'string' ? JSON.parse(draft.items) : draft.items || [];
  const address = typeof draft.address === 'string' ? JSON.parse(draft.address) : draft.address || {};
  const total = Number(draft.total) || 0;

  const normalizedAddress = {
    ...address,
    fullName: address.receiverName || address.fullName || address.name || 'Customer',
    phone: address.receiverPhone || address.phone || '',
    email: address.receiverEmail || address.email || '',
    razorpayOrderId,
    razorpayPaymentId,
  };

  const baseTs = createdAtIso ? new Date(createdAtIso).getTime() : Date.now();
  const id = `ORD${baseTs}`;
  const estimatedDelivery = new Date(baseTs + 5 * 24 * 60 * 60 * 1000).toISOString();

  await sql`
    insert into orders (id, items, total, status, payment_method, payment_status, address, estimated_delivery, created_at)
    values (
      ${id},
      ${sql.json(items)},
      ${total},
      'confirmed',
      'razorpay',
      'paid',
      ${sql.json(normalizedAddress)},
      ${estimatedDelivery},
      ${createdAtIso ? new Date(createdAtIso).toISOString() : new Date().toISOString()}
    )
  `;

  await sql`delete from pending_checkouts where razorpay_order_id = ${razorpayOrderId}`.catch(() => {});

  sendOrderConfirmationEmail({
    id,
    items,
    total,
    paymentMethod: 'razorpay',
    address: normalizedAddress,
    estimatedDelivery,
  }).catch((err) => console.warn('Recovered order email dispatch warning:', err));

  return { orderId: id, created: true };
}

export interface UnmatchedRazorpayPayment {
  paymentId: string;
  orderId: string | null;
  amount: number;
  method: string;
  receiverName: string;
  receiverPhone: string;
  email: string;
  branch: string;
  createdAt: string;
}

export async function reconcileRecentRazorpayPayments(
  sql: any,
  existingOrders: Array<{ address?: any }>
): Promise<{
  recoveredCount: number;
  unmatchedPayments: UnmatchedRazorpayPayment[];
}> {
  const { key_id, key_secret } = getRazorpayCredentials();
  if (!key_id || !key_secret) {
    return { recoveredCount: 0, unmatchedPayments: [] };
  }

  const rzp = new Razorpay({ key_id, key_secret });
  const paymentsPromise = rzp.payments.all({ count: 35 });
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Razorpay sync timeout')), 4500)
  );

  const paymentsResp = await Promise.race([paymentsPromise, timeoutPromise]);
  const paymentItems: any[] = (paymentsResp as any)?.items || [];

  const knownPaymentIds = new Set<string>();
  const knownRzpOrderIds = new Set<string>();
  for (const o of existingOrders) {
    const addr = o.address || {};
    if (addr.razorpayPaymentId) knownPaymentIds.add(addr.razorpayPaymentId);
    if (addr.razorpayOrderId) knownRzpOrderIds.add(addr.razorpayOrderId);
  }

  let recoveredCount = 0;
  const unmatchedPayments: UnmatchedRazorpayPayment[] = [];

  for (const p of paymentItems) {
    if (p.status !== 'captured') continue;
    if (knownPaymentIds.has(p.id) || (p.order_id && knownRzpOrderIds.has(p.order_id))) {
      continue;
    }

    const createdAtIso = new Date((p.created_at || Math.floor(Date.now() / 1000)) * 1000).toISOString();

    if (p.order_id) {
      const promoted = await promotePendingCheckoutToOrder(sql, {
        razorpayOrderId: p.order_id,
        razorpayPaymentId: p.id,
        createdAtIso,
      });
      if (promoted?.created) {
        recoveredCount++;
        knownPaymentIds.add(p.id);
        knownRzpOrderIds.add(p.order_id);
        continue;
      }
      if (promoted && !promoted.created) {
        continue;
      }
    }

    // Legacy captured payment without pending_checkouts draft
    const notes = p.notes || {};
    unmatchedPayments.push({
      paymentId: p.id,
      orderId: p.order_id || null,
      amount: Math.round((Number(p.amount) || 0) / 100),
      method: p.method || 'razorpay',
      receiverName: notes.receiverName || 'Customer',
      receiverPhone: notes.receiverPhone || p.contact || '',
      email: p.email || '',
      branch: notes.branch || '',
      createdAt: createdAtIso,
    });
  }

  return { recoveredCount, unmatchedPayments };
}
