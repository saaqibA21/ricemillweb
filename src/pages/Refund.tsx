// src/pages/Refund.tsx
export default function Refund() {
  return (
    <main className="pt-24 pb-20 min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="section-subtitle">Legal</p>
          <h1 className="section-title">Refund & Return Policy</h1>
          <div className="gold-divider mt-4 mb-2" />
          <p className="text-stone-500 text-sm">Last updated: December 2026</p>
        </div>

        {/* Quick Summary */}
        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-6 mb-10">
          <h2 className="font-serif text-xl font-bold text-[#14532d] mb-4">Quick Summary</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { icon: '🚫', title: 'No Returns', desc: 'Products once sold will not be returned' },
              { icon: '🔁', title: 'No Exchange', desc: 'Products once sold will not be exchanged' },
              { icon: '📞', title: 'Order Support', desc: 'Call/WhatsApp us for order assistance' },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="text-center p-4 bg-white border border-[#e8e2d5] rounded-xl shadow-sm">
                <div className="text-3xl mb-2">{icon}</div>
                <div className="text-[#1c1917] font-semibold mb-1">{title}</div>
                <div className="text-stone-600 text-sm">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6 text-stone-700">
          {[
            {
              title: '1. No Exchange or Return Policy',
              content: `Products once sold cannot be exchanged or returned under any circumstances. All sales are final. Customers are advised to verify the product variety, bag weight, quantity, and pickup details carefully before placing an order.`,
            },
            {
              title: '2. Order Verification Before Checkout',
              content: `Please review your selected rice varieties, pack sizes, and designated parcel counter details carefully before completing your order. Once an order is placed and confirmed, no exchange, return, or refund will be entertained.`,
            },
            {
              title: '3. Quality & Packaging Assurance',
              content: `At Hariharan Traders Rice, every consignment is quality-checked and securely packed prior to dispatch. As rice is a food commodity, products once sold are strictly non-returnable and non-exchangeable.`,
            },
            {
              title: '4. Contact for Inquiries',
              content: `For any questions before placing an order: WhatsApp: +91 78109 90099 | Email: hariharantradersorders@gmail.com | Phone: +91 78109 90099 (Mon–Sat, 9 AM–6 PM IST)`,
            },
          ].map(({ title, content }) => (
            <section key={title} className="card p-6">
              <h2 className="font-serif text-xl font-bold text-[#1c1917] mb-3">{title}</h2>
              <p className="text-stone-700 leading-relaxed whitespace-pre-line">{content}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
