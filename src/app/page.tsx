import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  FolderKanban,
  Gauge,
  Globe2,
  HeartPulse,
  KanbanSquare,
  Lock,
  MessageSquareText,
  Route,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import { faNum } from "@/lib/jalali";

export const metadata: Metadata = {
  title: "روند — سیستم عملیات پروژه و تیم",
  description:
    "پلتفرم یکپارچه مدیریت پروژه، تیم و مشتری با تقویم جمالی، راست‌چین کامل، هوش پروژه و پورتال مشتری — ساخته‌شده برای سازمان‌های ایرانی.",
};

const stats = [
  { value: faNum(12), label: "ماژول یکپارچه" },
  { value: faNum(6), label: "نقش دسترسی" },
  { value: "٪۱۰۰", label: "فارسی و راست‌چین" },
  { value: faNum(2), label: "زبان مدل هوش مصنوعی" },
];

const modules = [
  {
    icon: FolderKanban,
    title: "پروژه و وظیفه",
    text: "برد کانبان، فهرست، وظیفه‌های من، وابستگی‌ها، زیرکارها و رصد پیشرفت لحظه‌ای.",
  },
  {
    icon: Gauge,
    title: "زمان و ظرفیت",
    text: "ثبت زمان، ظرفیت تیم، نمودار بار کاری و هشدار اضافه‌بار پیش از آنکه به بحران تبدیل شود.",
  },
  {
    icon: HeartPulse,
    title: "سلامت پروژه",
    text: "محاسبه قطعی سلامت پروژه از تأخیر، انسداد، بودجه و کیفیت — شفاف و قابل توضیح.",
  },
  {
    icon: CalendarDays,
    title: "تقویم و برنامه زمانی",
    text: "تقویم جمالی بومی، گانت، نقاط عطف و تعطیلات سازمانی در یک نمای یکپارچه.",
  },
  {
    icon: Wallet,
    title: "مالی و سودآوری",
    text: "بودجه، هزینه، نرخ ساعتی، سود واقعی هر پروژه و گزارش مدیریتی برای تصمیم‌های درست.",
  },
  {
    icon: Building2,
    title: "مشتری و پورتال",
    text: "پرونده مشتری، مخاطبان، دعوت به پورتال و تأییدیه‌های شفاف بدون ایمیل‌بازی.",
  },
  {
    icon: Sparkles,
    title: "هوش پروژه",
    text: "دستیار هوشمند مبتنی بر داده واقعی سازمان؛ تحلیل، خلاصه و پیشنهاد برنامه با تأیید شما.",
  },
  {
    icon: ShieldCheck,
    title: "امنیت و انطباق",
    text: "جداسازی کامل داده سازمان‌ها، کنترل دسترسی سمت سرور و گزارش رویدادهای حساس.",
  },
];

const differentiators = [
  {
    icon: Globe2,
    title: "فارسی، از پایه",
    text: "راست‌چین واقعی، اعداد فارسی، تقویم جمالی، فونت وزیرمتن خودمیزبان و متن‌های روان — نه ترجمه ماشینی.",
  },
  {
    icon: Clock,
    title: "سرعت و دقت",
    text: "رابط سبک، جست‌وجوی سریع، میان‌برهای کاربردی و گزارش‌های آنی بدون انتظار برای بارگذاری.",
  },
  {
    icon: Lock,
    title: "امنیت پیش‌فرض",
    text: "نقش‌ها و مجوزها همیشه در سرور بررسی می‌شوند؛ شناسه سازمان هرگز از سمت کلاینت پذیرفته نمی‌شود.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Route className="size-5" aria-hidden />
            </span>
            <span className="text-lg font-bold tracking-tight">روند</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted-strong md:flex" aria-label="پیوندهای اصلی">
            <a href="#modules" className="transition hover:text-foreground">
              ماژول‌ها
            </a>
            <a href="#why" className="transition hover:text-foreground">
              چرا روند
            </a>
            <a href="#ai" className="transition hover:text-foreground">
              هوش پروژه
            </a>
            <a href="#security" className="transition hover:text-foreground">
              امنیت
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-muted-strong transition hover:bg-surface-3 hover:text-foreground"
            >
              ورود
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-strong"
            >
              شروع رایگان
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_32rem_at_85%_-10%,var(--primary-soft),transparent_70%)]"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-primary-strong shadow-xs">
                <Sparkles className="size-3.5" aria-hidden />
                ساخته‌شده برای تیم‌های ایرانی
              </span>
              <h1 className="mt-5 text-4xl font-black leading-[1.35] tracking-tight md:text-5xl md:leading-[1.3]">
                پروژه، تیم و مشتری
                <span className="mt-1 block text-primary">در یک جریان یکپارچه</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-8 text-muted-strong md:text-lg md:leading-9">
                روند همه‌ چیز را از برنامه‌ریزی و اجرا تا زمان، بودجه، ارتباط با مشتری و هوش
                پروژه کنار هم می‌آورد — با تجربه‌ای کاملاً فارسی، راست‌چین و سریع.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-md transition hover:bg-primary-strong"
                >
                  ساخت حساب سازمانی
                  <ArrowLeft className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-6 py-3 text-sm font-semibold text-foreground shadow-xs transition hover:bg-surface-2"
                >
                  ورود به فضای کاری
                </Link>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                بدون نیاز به کارت اعتباری · راه‌اندازی در چند دقیقه
              </p>
              <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map((item) => (
                  <div key={item.label} className="rounded-xl border border-border bg-surface/80 px-3 py-3 shadow-xs">
                    <dt className="text-xl font-bold text-foreground">{item.value}</dt>
                    <dd className="mt-0.5 text-xs text-muted">{item.label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Product preview */}
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div
                aria-hidden
                className="absolute -inset-4 rounded-[2rem] bg-primary/10 blur-2xl"
              />
              <div className="relative overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
                <div className="flex items-center justify-between border-b border-border bg-surface-2 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-danger/70" />
                    <span className="size-2.5 rounded-full bg-warning/70" />
                    <span className="size-2.5 rounded-full bg-success/70" />
                  </div>
                  <span className="text-xs font-medium text-muted">نمای کلی پروژه · آذر ۱۴۰۴</span>
                </div>
                <div className="space-y-4 p-4">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { icon: Activity, label: "سلامت", value: "سالم", tone: "text-success bg-success-soft" },
                      { icon: TrendingUp, label: "پیشرفت", value: "٪۶۸", tone: "text-primary-strong bg-primary-soft" },
                      { icon: Users, label: "بار کاری", value: "٪۸۲", tone: "text-info bg-info-soft" },
                    ].map((card) => (
                      <div key={card.label} className="rounded-xl border border-border bg-surface-2 p-3">
                        <span className={`inline-grid size-7 place-items-center rounded-lg ${card.tone}`}>
                          <card.icon className="size-4" aria-hidden />
                        </span>
                        <p className="mt-2 text-[11px] text-muted">{card.label}</p>
                        <p className="text-sm font-bold">{card.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-border bg-surface-2 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">طراحی صفحه فرود</span>
                      <span className="rounded-md bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                        در حال اجرا
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div className="h-full w-[68%] rounded-full bg-primary" />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
                      <span>۸ از ۱۲ وظیفه</span>
                      <span>مهلت: ۲۶ آذر</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="text-[11px] text-muted">بودجه مصرفی</p>
                      <p className="mt-1 text-sm font-bold">۴۲٫۵ میلیون</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <div className="h-full w-[54%] rounded-full bg-accent" />
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-2 p-3">
                      <p className="text-[11px] text-muted">اعضای فعال</p>
                      <div className="mt-2 flex -space-x-1.5 space-x-reverse">
                        {["ن", "س", "م", "+۳"].map((c) => (
                          <span
                            key={c}
                            className="grid size-6 place-items-center rounded-full border-2 border-surface-2 bg-primary-soft text-[10px] font-bold text-primary-strong"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Modules */}
        <section id="modules" className="border-t border-border bg-surface-2/60">
          <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold md:text-3xl">همه ماژول‌هایی که یک سازمان نیاز دارد</h2>
              <p className="mt-3 leading-7 text-muted-strong">
                از نخستین وظیفه تا گزارش سود پروژه؛ ابزارها یکی به دیگری متصل‌اند و داده‌ها را
                دوباره وارد نمی‌کنید.
              </p>
            </div>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {modules.map((mod) => (
                <div
                  key={mod.title}
                  className="group rounded-2xl border border-border bg-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <span className="inline-grid size-10 place-items-center rounded-xl bg-primary-soft text-primary-strong">
                    <mod.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-3 text-sm font-bold">{mod.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-muted-strong">{mod.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why */}
        <section id="why" className="border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
              <div>
                <h2 className="text-2xl font-bold md:text-3xl">چرا روند؟</h2>
                <p className="mt-3 leading-7 text-muted-strong">
                  ابزارهای خارجی برای زبان و فرهنگ کاری ما ساخته نشده‌اند و ابزارهای داخلی معمولاً
                  سطحی‌اند. روند هر دو شکاف را پر می‌کند.
                </p>
                <ul className="mt-6 space-y-4">
                  {differentiators.map((item) => (
                    <li key={item.title} className="flex gap-3">
                      <span className="mt-0.5 inline-grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                        <item.icon className="size-4.5" aria-hidden />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold">{item.title}</h3>
                        <p className="mt-1 text-xs leading-6 text-muted-strong">{item.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: KanbanSquare, title: "کانبان بومی", text: "کشیدن و رهاکردن روان، ستون‌های شخصی‌سازی‌شده و به‌روزرسانی آنی." },
                  { icon: BarChart3, title: "گزارش مدیریتی", text: "خلاصه اجرایی هفته، روند پیشرفت، عملکرد تیم و سود پروژه‌ها." },
                  { icon: FileText, title: "پرونده و تأییدیه", text: "فایل‌های پروژه، درخواست تأیید و مسیر تصمیم‌گیری مشتری." },
                  { icon: MessageSquareText, title: "گفت‌وگوی کارآمد", text: "کامنت، پاسخ، واکنش و اشاره؛ همه در بستر خود وظیفه." },
                ].map((card) => (
                  <div key={card.title} className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                    <card.icon className="size-5 text-primary" aria-hidden />
                    <h3 className="mt-3 text-sm font-bold">{card.title}</h3>
                    <p className="mt-1.5 text-xs leading-6 text-muted-strong">{card.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* AI */}
        <section id="ai" className="border-t border-border bg-sidebar text-sidebar-foreground">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:py-20 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-sidebar-foreground">
                <Sparkles className="size-3.5" aria-hidden />
                هوش پروژه
              </span>
              <h2 className="mt-5 text-2xl font-bold text-white md:text-3xl">
                دستیاری که داده سازمان شما را می‌فهمد
              </h2>
              <p className="mt-3 leading-7 text-sidebar-muted">
                دستیار هوشمند روند فقط به داده‌های مجاز کاربر پاسخ می‌دهد. تحلیل ریسک، خلاصه
                وضعیت، پیشنهاد برنامه و پاسخ به پرسش‌های تیمی — با شفافیت کامل درباره منبع پاسخ.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-sidebar-foreground/90">
                {[
                  "پاسخ فقط بر پایه داده واقعی پروژه‌ها و تیم",
                  "تغییرات فقط با تأیید صریح شما اجرا می‌شود",
                  "قابل اتصال به هر ارائه‌دهنده سازگار با OpenAI",
                  "در نبود هوش مصنوعی، تحلیل قطعی و صادقانه جایگزین می‌شود",
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2.5">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-center justify-between text-xs text-sidebar-muted">
                <span>دستیار پروژه</span>
                <span className="rounded-md bg-white/10 px-2 py-0.5">مبتنی بر داده واقعی</span>
              </div>
              <div className="mt-4 space-y-3">
                <div className="me-auto max-w-[85%] rounded-2xl rounded-ee-md bg-white/10 px-4 py-2.5 text-xs leading-6">
                  ریسک تحویل پروژه «بازطراحی وب‌سایت» چقدر است؟
                </div>
                <div className="ms-auto max-w-[92%] rounded-2xl rounded-es-md bg-primary px-4 py-3 text-xs leading-6 text-primary-foreground">
                  بر اساس ۳ نقطه عطف، ۲ وظیفه مسدود و مصرف ۵۴٪ بودجه در ۴۰٪ زمان، ریسک متوسط است.
                  پیشنهاد می‌کنم ظرفیت تیم طراحی را این هفته بازتوزیع کنیم.
                </div>
                <div className="ms-auto max-w-[92%] rounded-2xl rounded-es-md bg-white/10 px-4 py-2.5 text-[11px] leading-6 text-sidebar-muted">
                  منبع: ۱۲ وظیفه، ۴ نقطه عطف و گزارش زمان این هفته
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  icon: ShieldCheck,
                  title: "جداسازی کامل سازمان‌ها",
                  text: "هر پرس‌وجو به سازمان فعال محدود است و امکان دسترسی به داده سازمان دیگر وجود ندارد.",
                },
                {
                  icon: Lock,
                  title: "کنترل دسترسی سمت سرور",
                  text: "نقش و مجوز کاربر هرگز از سمت مرورگر پذیرفته نمی‌شود؛ همه بررسی‌ها در سرور انجام می‌گیرد.",
                },
                {
                  icon: Activity,
                  title: "ردپای کامل رویدادها",
                  text: "تغییرات حساس، ورودها و مدیریت دسترسی‌ها در گزارش رویداد سازمان ثبت می‌شود.",
                },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
                  <span className="inline-grid size-11 place-items-center rounded-xl bg-success-soft text-success">
                    <item.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-base font-bold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-strong">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border bg-surface-2">
          <div className="mx-auto max-w-4xl px-5 py-16 text-center md:py-20">
            <h2 className="text-2xl font-bold md:text-3xl">آماده‌اید جریان کاری تیم را یکپارچه کنید؟</h2>
            <p className="mx-auto mt-3 max-w-xl leading-7 text-muted-strong">
              امروز حساب سازمانی بسازید، اعضای تیم را دعوت کنید و نخستین پروژه را در چند دقیقه
              راه‌اندازی کنید.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-md transition hover:bg-primary-strong"
              >
                شروع کنید
                <ArrowLeft className="size-4" aria-hidden />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-border-strong bg-surface px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-surface-3"
              >
                ورود
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-muted md:flex-row">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Route className="size-4" aria-hidden />
            </span>
            <span className="font-semibold text-foreground">روند</span>
            <span>— سیستم عملیات پروژه و تیم</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="transition hover:text-foreground">
              ورود
            </Link>
            <Link href="/register" className="transition hover:text-foreground">
              ثبت‌نام
            </Link>
            <span>© ۱۴۰۴</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
