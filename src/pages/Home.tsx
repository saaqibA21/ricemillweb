// src/pages/Home.tsx
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Award, Shield, Truck, Leaf, ArrowRight, Users, Package, Globe
} from 'lucide-react';
import AnimatedHero from '../components/ui/AnimatedHero';
import ProductCard from '../components/ui/ProductCard';
import { useProductsStore } from '../store/productsStore';
import { useTranslation } from '../store/languageStore';

gsap.registerPlugin(ScrollTrigger);

export default function Home() {
  const statsRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);
  const productsRef = useRef<HTMLDivElement>(null);
  const { t, lang } = useTranslation();

  const dynamicStats = [
    { icon: Users, value: '50,000+', label: t('hero.stat2', 'Happy Families') },
    { icon: Package, value: '10+', label: t('hero.stat2', 'Rice Varieties') },
    { icon: Globe, value: '25+', label: t('hero.stat3', 'Export Countries') },
    { icon: Award, value: '38 yrs', label: t('hero.stat1', 'Of Excellence') },
  ];

  const features = [
    {
      Icon: Award,
      title: lang === 'ta' ? 'FSSAI & ISO சான்றிதழ்' : 'FSSAI & ISO Certified',
      desc: lang === 'ta' ? 'எங்கள் அனைத்து அரிசி வகைகளும் உணவுப் பாதுகாப்புத் தரத்துடன் தயாரிக்கப்படுகின்றன.' : 'All our rice is tested, certified, and packed under hygienic conditions to the highest Indian food safety standards.',
    },
    {
      Icon: Leaf,
      title: lang === 'ta' ? 'நேரடி விநியோகம்' : 'Farm-to-Table',
      desc: lang === 'ta' ? 'எங்கள் நெல் ஆலைகளிலிருந்து நேரடியாக வாடிக்கையாளர்களுக்கு வழங்குகிறோம்.' : 'We source directly from our own paddy farms and partner growers — no middlemen, pure freshness.',
    },
    {
      Icon: Truck,
      title: lang === 'ta' ? 'இந்தியா முழுவதும் டெலிவரி' : 'Pan-India Delivery',
      desc: lang === 'ta' ? '3-5 நாட்களில் உங்களின் இல்லத்திற்கே பாதுகாப்பான டெலிவரி செய்யப்படுகிறது.' : 'Doorstep delivery across India in 3–5 business days. Bulk and wholesale orders shipped nationwide.',
    },
    {
      Icon: Shield,
      title: lang === 'ta' ? 'தரத்திற்கு உத்தரவாதம்' : 'Quality Guarantee',
      desc: lang === 'ta' ? '100% இயற்கை மற்றும் தரமான அரிசிக்கு முழு உத்தரவாதம் அளிக்கிறோம்.' : 'Not satisfied? We offer a full refund or replacement on every order. No questions asked.',
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Stats counter animation
      gsap.from('.stat-card', {
        scrollTrigger: { trigger: statsRef.current, start: 'top 80%' },
        opacity: 0,
        y: 40,
        stagger: 0.15,
        duration: 0.8,
        ease: 'power3.out',
      });

      // Features
      gsap.from('.feature-card', {
        scrollTrigger: { trigger: featuresRef.current, start: 'top 80%' },
        opacity: 0,
        y: 30,
        stagger: 0.1,
        duration: 0.7,
        ease: 'power2.out',
      });

      // Product cards
      gsap.from('.product-card-anim', {
        scrollTrigger: { trigger: productsRef.current, start: 'top 80%' },
        opacity: 0,
        y: 40,
        stagger: 0.1,
        duration: 0.7,
        ease: 'power2.out',
      });
    });

    return () => ctx.revert();
  }, []);

  const products = useProductsStore((s) => s.products);
  const hasLoadedFromServer = useProductsStore((s) => s.hasLoadedFromServer);
  const bagSlugs = [
    'raja-rajaun-brand-rice',
    'double-roses-brand',
    'keshar-kali-wada-kolam',
    'no-1-vellai-ponni-rice-jute',
    'orange-gold-idly-dosa-rice',
    'vip-three-roses-ponni-rice',
  ];
  const featuredProducts = (
    bagSlugs
      .map((slug) => products.find((p) => p.slug === slug))
      .filter(Boolean) as typeof products
  )
    .concat(products.filter((p) => !bagSlugs.includes(p.slug)))
    .slice(0, 6);

  return (
    <main>
      {/* CINEMATIC HERO: scroll-scrubbed rice separation frame sequence */}
      <AnimatedHero />

      {/* STATS */}
      <section ref={statsRef} className="py-16 bg-[#faf8f5] border-b border-[#e8e2d5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {dynamicStats.map(({ icon: Icon, value, label }) => (
              <div key={label} className="stat-card card-glass p-6 text-center bg-white shadow-sm">
                <Icon className="w-8 h-8 text-[#b7860e] mx-auto mb-3" />
                <div className="font-serif font-bold text-3xl text-[#1c1917] mb-1">{value}</div>
                <div className="text-stone-500 text-sm font-medium">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section ref={productsRef} className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="section-subtitle">{t('cat.title', 'Our Collection')}</p>
            <h2 className="section-title mb-4">{lang === 'ta' ? 'சிறந்த அரிசி ரகங்கள்' : 'Premium Rice Varieties'}</h2>
            <div className="gold-divider mx-auto mb-6" />
            <p className="text-stone-600 max-w-2xl mx-auto text-base">
              {t('cat.subtitle', 'From aromatic Basmati aged for 12 months to nutrition-packed Red and Black rice — discover our full range of premium milled rice.')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {!hasLoadedFromServer && products.length === 0
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="card bg-white animate-pulse overflow-hidden">
                    <div className="aspect-[4/3] bg-stone-200" />
                    <div className="p-5 space-y-3">
                      <div className="h-3 w-24 bg-stone-200 rounded" />
                      <div className="h-5 w-3/4 bg-stone-200 rounded" />
                      <div className="h-4 w-full bg-stone-200 rounded" />
                      <div className="h-6 w-1/3 bg-stone-200 rounded pt-2" />
                    </div>
                  </div>
                ))
              : featuredProducts.map((p) => (
                  <div key={p.id} className="product-card-anim">
                    <ProductCard product={p} />
                  </div>
                ))}
          </div>

          <div className="text-center mt-12">
            <Link to="/shop" className="btn-primary text-lg px-10 py-4 shadow-sm hover:shadow">
              {t('cat.viewAll', 'View All Products')}
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE US */}
      <section ref={featuresRef} className="py-20 bg-[#faf8f5] border-t border-[#e8e2d5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <p className="section-subtitle">Why Hariharan Traders</p>
            <h2 className="section-title">Quality You Can Taste</h2>
            <div className="gold-divider mx-auto mt-4" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map(({ Icon, title, desc }) => (
              <div key={title} className="feature-card card p-6 bg-white shadow-sm">
                <div className="w-12 h-12 bg-[#fefce8] border border-[#fde68a] rounded-xl flex items-center justify-center mb-4">
                  <Icon className="w-6 h-6 text-[#b7860e]" />
                </div>
                <h3 className="font-serif font-bold text-[#1c1917] text-lg mb-2">{title}</h3>
                <p className="text-stone-600 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHOLESALE CTA */}
      <section className="py-20 bg-gradient-to-br from-[#fefce8] via-white to-[#f0fdf4] border-y border-[#e8e2d5]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="section-subtitle">Bulk Orders Welcome</p>
          <h2 className="section-title mb-4">Wholesale &amp; Export</h2>
          <div className="gold-divider mx-auto mb-6" />
          <p className="text-stone-700 text-lg max-w-2xl mx-auto mb-8 leading-relaxed">
            We supply to restaurants, supermarkets, exporters, and food manufacturers.
            Competitive pricing, consistent quality, export documentation handled.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/wholesale" className="btn-primary text-lg px-8 py-4 shadow-sm hover:shadow">
              Get Wholesale Price
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link to="/export" className="btn-secondary text-lg px-8 py-4 bg-white">
              Export Inquiry
            </Link>
          </div>
        </div>
      </section>

      {/* CERTIFICATIONS */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="section-subtitle">Certifications</p>
          <h2 className="text-2xl font-serif text-[#1c1917] font-bold mb-10">Trusted. Certified. Safe.</h2>
          <div className="flex flex-wrap justify-center items-center gap-6">
            {['FSSAI Certified', 'ISO 22000', 'APEDA Registered', 'Phytosanitary Cert', 'Halal Certified'].map(
              (cert) => (
                <div
                  key={cert}
                  className="px-6 py-3 border border-[#d4a017] rounded-xl text-[#926b09] bg-[#fefce8] text-sm font-bold shadow-sm"
                >
                  ✓ {cert}
                </div>
              )
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
