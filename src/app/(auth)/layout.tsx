import Link from "next/link";
import { Brand } from "@/components/brand";

const highlights = [
  {
    title: "تصویر واقعی از پروژه‌ها",
    body: "سلامت، ریسک و ظرفیت تیم بر اساس داده واقعی محاسبه می‌شود، نه حدس.",
  },
  {
    title: "فارسی، راست‌به‌چپ، دقیق",
    body: "تقویم جلالی، اعداد فارسی و چیدمان بومی؛ بدون ترجمه ماشینی.",
  },
  {
    title: "همکاری شفاف با مشتری",
    body: "پورتال مشتری محدود به داده‌های تأییدشده شماست.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
      <main className="flex flex-col px-5 py-6 sm:px-10 lg:px-14">
        <Brand />
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-10">
          {children}
        </div>
        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
          <span>© ۱۴۰۴ روند</span>
          <Link href="/" className="hover:text-foreground">صفحه اصلی</Link>
          <span>ساخته‌شده برای تیم‌های فارسی‌زبان</span>
        </footer>
      </main>

      <aside className="relative hidden overflow-hidden border-s border-border bg-[#0c1614] lg:flex lg:flex-col lg:justify-between">
        <div className="brand-gradient absolute inset-0" aria-hidden />
        <div className="absolute inset-0 opacity-[0.07]" aria-hidden style={{ backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)", backgroundSize: "22px 22px" }} />

        <div className="relative py-6 px-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/70">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            سیستم عملیات پروژه و تیم
          </span>
          <h2 className="mt-8 max-w-md text-[30px] font-bold leading-[1.45] text-white">
            بدانید تیم‌تان دقیقاً کجا ایستاده و قدم بعدی چیست.
          </h2>
          <p className="mt-4 max-w-md text-[13.5px] leading-7 text-white/60">
            روند اطلاعات پراکنده پروژه، تیم، مشتری و مالی را به یک تصویر روشن تبدیل می‌کند؛
            آرام، دقیق و فارسی.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map((item, index) => (
              <li key={item.title} className="flex gap-3.5">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-[11px] font-semibold text-emerald-300">
                  {["۱", "۲", "۳"][index]}
                </span>
                <div>
                  <div className="text-[13px] font-semibold text-white/90">{item.title}</div>
                  <p className="mt-1 text-[12px] leading-6 text-white/50">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative m-12 rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-[12.5px] leading-6 text-white/70">
            «مدیر پروژه هر صبح فقط باید بداند کدام پروژه در خطر است و چه کسی بیش از ظرفیت کار می‌کند.
            بقیه‌اش را سیستم باید حل کرده باشد.»
          </p>
          <div className="mt-3 flex items-center gap-2 text-[10.5px] text-white/40">
            <span className="h-px w-6 bg-white/20" />
            اصل طراحی روند
          </div>
        </div>
      </aside>
    </div>
  );
}
