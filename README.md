# روند — Ravand

سیستم عملیات پروژه، تیم و مشتری برای سازمان‌های ایرانی. فارسی از پایه، راست‌چین، با تقویم جمالی، اعداد فارسی و فونت وزیرمتن خودمیزبان.

روند، پروژه، وظیفه، زمان، بودجه، مشتری و هوش پروژه را در یک مونولیت ماژولار کنار هم می‌آورد. تمام محاسبات مدیریتی (سلامت، سودآوری، ظرفیت) قطعی و قابل توضیح‌اند و هوش مصنوعی فقط روی داده مجاز همان سازمان کار می‌کند.

---

## امکانات اصلی

- **پروژه و وظیفه:** برد کانبان با کشیدن و رهاکردن، نمای فهرست، وظایف من، زیرکارها، وابستگی‌ها، برچسب، ناظر، پیشرفت و مهلت.
- **زمان و ظرفیت:** ثبت زمان، ظرفیت هفتگی اعضا، نقشه حرارتی بار کاری و تشخیص اضافه‌بار.
- **سلامت پروژه:** امتیاز قطعی بر اساس تأخیر، انسداد، مراحل عقب‌افتاده، بودجه، تأییدیه‌های معطل و ظرفیت.
- **تقویم و زمان‌بندی:** تقویم جمالی، نمای گانت ساده، نقاط عطف و رویدادهای سازمانی.
- **مالی و سودآوری:** بودجه، دسته‌های هزینه، هزینه واقعی، سود، حاشیه سود و گزارش اجرایی.
- **مشتری و پورتال:** پرونده مشتری، مخاطبان، دسترسی محدود مشتری به پروژه/وظیفه/فایل قابل‌نمایش و تأییدیه‌ها.
- **همکاری:** کامنت و پاسخ، واکنش، منشن، اعلان درون‌برنامه‌ای و مرکز پیام‌ها.
- **هوش پروژه:** دستیار مبنی بر داده واقعی، تحلیل پروژه، پیشنهاد برنامه و اعمال فقط پس از تأیید صریح.
- **اتصال‌ها:** کلید API با هش ذخیره‌شده، API خواندنی `/api/v1`، وبهوک با امضای HMAC و ثبت تحویل.
- **تنظیمات سازمان:** اعضا و نقش‌ها، پروفایل، ماژول‌ها، نرخ ساعتی، آستانه‌های ریسک، اعلان‌ها و گزارش رویدادها.

## پشته فناوری

Next.js 16 (App Router) · TypeScript · React 19 · PostgreSQL · Prisma 6 · Tailwind CSS 4 · shadcn/ui (Radix) · Zod · React Hook Form · Vitest

بدون Laravel/PHP و بدون بک‌اند جدا؛ منطق دامنه در `src/server` و `src/modules` و لایه رابط در `src/app` و `src/components`.

## پیش‌نیازها

- Node.js 22 یا جدیدتر (با npm)
- PostgreSQL 15 یا جدیدتر
- یک دیتابیس خالی (مثلاً `ravand-db`)

## راه‌اندازی سریع

```bash
npm install

# 1) ساخت فایل محیط
cp .env.example .env
#    DATABASE_URL و SEED_PASSWORD را در .env تنظیم کنید

# 2) ساخت ساختار دیتابیس
npm run db:deploy        # اجرای migrationهای موجود (توصیه‌شده)
# یا در محیط توسعه:
npm run db:migrate

# 3) داده نمونه فارسی
npm run db:seed

# 4) اجرای برنامه
npm run dev
```

برنامه روی [http://localhost:3000](http://localhost:3000) بالا می‌آید. داده نمونه شامل سازمان «استودیو روند»، ۹ کاربر، ۳ مشتری، ۳ تیم، ۳ پروژه و ۲۶ وظیفه است.

| نقش نمونه | ایمیل | رمز |
| --- | --- | --- |
| مالک سازمان | `arash@ravand.demo` | مقدار `SEED_PASSWORD` (پیش‌فرض `Ravand@1234`) |
| مدیر عملیات | `sara@ravand.demo` | همان |
| مدیر پروژه | `reza@ravand.demo` | همان |
| عضو تیم | `mohammad@ravand.demo` | همان |
| کاربر پورتال مشتری | `kaveh@parstech.demo` | همان |

> `db:seed` فقط سازمان نمونه با slug `ravand-demo` را بازسازی می‌کند و به داده‌های دیگر دست نمی‌زند.

## اسکریپت‌ها

| فرمان | توضیح |
| --- | --- |
| `npm run dev` | اجرای توسعه با Turbopack |
| `npm run build` | بیلد تولیدی |
| `npm run start` | اجرای بیلد تولیدی |
| `npm run lint` | ESLint (شامل قواعد React Compiler) |
| `npm run typecheck` | بررسی نوع‌ها بدون خروجی |
| `npm run test` | اجرای تست‌های Vitest (واحد + جداسازی سازمان) |
| `npm run db:generate` | تولید Prisma Client |
| `npm run db:migrate` | ساخت/اجرای migration در توسعه |
| `npm run db:deploy` | اجرای migrationها در محیط استقرار |
| `npm run db:seed` | داده نمونه فارسی |
| `npm run db:studio` | Prisma Studio |

## تنظیم هوش مصنوعی (اختیاری)

با پر کردن `AI_PROVIDER=openai`، `AI_API_KEY` و در صورت نیاز `AI_MODEL` و `AI_BASE_URL`، دستیار به هر سرویس سازگار با OpenAI متصل می‌شود. بدون این مقادیر:

- تحلیل‌ها و بینش‌های قطعی از داده واقعی دیتابیس ساخته می‌شوند و در رابط کاربری به‌صراحت «تحلیل قطعی» برچسب می‌خورند.
- دستیار می‌گوید ارائه‌دهنده تنظیم نشده و پاسخ ساختگی تولید نمی‌کند.
- هیچ عملیاتی بدون اجرای واقعی «موفق» گزارش نمی‌شود.

## ورود با گوگل و گیت‌هاب (اختیاری)

روند با ایمیل/رمز و همچنین OAuth گوگل و گیت‌هاب ورود و ثبت‌نام می‌کند. ایمیل کاربر همیشه از پاسخ تأییدشده ارائه‌دهنده خوانده می‌شود (Google: `email_verified`، GitHub: ایمیل primary/verified از `user/emails`) و همین ایمیل مبنای دعوت به تیم‌هاست. اگر حسابی با همان ایمیل وجود داشته باشد هویت جدید به آن متصل می‌شود؛ در غیر این صورت کاربر ساخته می‌شود و برای ساخت سازمان به `/onboarding` می‌رود. اگر ورود از لینک دعوت شروع شود، دعوت پس از تأیید تطابق ایمیل به‌صورت خودکار پذیرفته می‌شود.

1. در `.env` مقادیر را تنظیم کنید (خالی‌بودن هر ارائه‌دهنده یعنی دکمه‌هایش نمایش داده نمی‌شوند):

```bash
APP_URL="http://localhost:3000"   # در تولید: دامنه https بدون اسلش انتهایی
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
```

2. در Google Cloud Console → APIs & Services → Credentials یک OAuth client ID از نوع Web application بسازید:
   - Authorized JavaScript origin: `http://localhost:3000`
   - Authorized redirect URI: `http://localhost:3000/api/auth/oauth/google/callback`

3. در GitHub → Settings → Developer settings → OAuth Apps → New OAuth App:
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/oauth/github/callback`

4. سرور را دوباره اجرا کنید. در تولید، `APP_URL` و آدرس‌های Callback باید دقیقاً با دامنه HTTPS یکی باشند.

> Scopeهای لازم خودکار درخواست می‌شوند: `openid email profile` برای گوگل و `read:user user:email` برای گیت‌هاب. ورود فقط با ایمیل تأییدشده انجام می‌شود؛ حساب OAuth بدون رمز ساخته می‌شود و کاربر می‌تواند از «تنظیمات ← پروفایل» رمز تعیین کند.

## استقرار با Docker و Nginx

در فایل `.env` روی سرور، `APP_URL` باید آدرس عمومی و دقیق دامنه باشد (بدون اسلش انتهایی). این مقدار است که آدرس callback گوگل/گیت‌هاب را می‌سازد؛ اگر خالی بماند برنامه به origin درخواست برمی‌گردد و پشت پروکسی مقدار داخلی کانتینر (مثل `0.0.0.0:5070`) ساخته می‌شود و ارائه‌دهنده OAuth خطای `redirect_uri` می‌دهد:

```bash
APP_URL="https://ravand.atrinadev.com"
```

`docker-compose.yml` این مقدار را داخل کانتینر می‌گذارد. بعد از تغییر `.env` کانتینر را بازسازی کنید:

```bash
docker compose up -d --build --force-recreate app
```

nginx باید Host عمومی و پروتکل واقعی را فوروارد کند (بدون آن، Next دامنه داخلی را می‌بیند):

```nginx
server {
    listen 443 ssl http2;
    server_name ravand.atrinadev.com;

    client_max_body_size 25m; # برای آپلود فایل

    location / {
        proxy_pass http://127.0.0.1:5070;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

در Google Cloud Console و GitHub، Redirect URI باید دقیقاً `https://ravand.atrinadev.com/api/auth/oauth/<provider>/callback` باشد.

## ساختار پروژه

```text
prisma/                 اسکیمای دامنه، migrationها و seed
src/app/                مسیرهای App Router (سایت، احراز هویت، فضای کاری، API)
src/components/         رابط کاربری؛ app/ = کامپوزیشن‌های دامنه، ui/ = اجزای پایه
src/server/             auth، actions (Server Actions) و services (منطق دامنه)
src/modules/            موتورهای قطعی: سلامت، سودآوری، ظرفیت
src/lib/                اعتبارسنجی Zod، تقویم جمالی، مجوزها، قالب‌بندی، اتصال‌ها
test/                   تست‌های یکپارچگی/جداسازی سازمان
storage/uploads/        فایل‌های بارگذاری‌شده (خارج از گیت)
```

جزئیات بیشتر: [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md) · [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)

## امنیت

- نشست‌ها در دیتابیس نگهداری می‌شوند؛ کوکی فقط توکن تصادفی دارد و خود توکن ذخیره نمی‌شود (SHA-256).
- نقش و دسترسی هرگز از سمت کلاینت پذیرفته نمی‌شود؛ همه بررسی‌ها در Server Action و Service انجام می‌شود.
- شناسه سازمان از کوکی/نشست معتبر و عضویت فعال استخراج می‌شود، نه از ورودی کاربر.
- همه پرس‌وجوهای دامنه با `organizationId` محدود می‌شوند؛ تست‌های `test/tenant-isolation.test.ts` دسترسی بین‌سازمانی را رد می‌کنند.
- هدرهای امنیتی (CSP در تولید، HSTS، nosniff، X-Frame-Options، Permissions-Policy) در `next.config.ts`.
- رمزها با scrypt و نمک یکتا؛ توکن‌های API فقط به‌صورت هش ذخیره می‌شوند؛ وبهوک‌ها با HMAC-SHA256 امضا می‌شوند و مقصدهای داخلی/localhost مسدودند.
- محدودیت نرخ برای ورود، ثبت‌نام، بازیابی رمز و درخواست‌های هوش مصنوعی.
- ورود OAuth با کوکی state کوتاه‌عمر (HttpOnly، ۱۰ دقیقه) در برابر CSRF محافظت می‌شود؛ ایمیل فقط از پاسخ تأییدشده ارائه‌دهنده پذیرفته می‌شود و رمز/توکن ارائه‌دهنده ذخیره نمی‌شود.

## آزمون‌ها

```bash
npm run test
```

۵۳ تست شامل: ماتریس مجوزها، تبدیل و شبکه تقویم جمالی، موتور سلامت، سودآوری، ظرفیت و بار کاری، اعتبارسنجی مقصد وبهوک، کمک‌تابع‌های OAuth، و ۱۰ تست یکپارچگی روی PostgreSQL واقعی که جداسازی سازمان‌ها، پروژه‌های محدود، پورتال مشتری و اتصال هویت OAuth را اثبات می‌کند. تست‌های یکپارچگی رکوردهای موقت خود را پاک می‌کنند و به `DATABASE_URL` نیاز دارند.

## محدودیت‌های شناخته‌شده

فهرست کامل و به‌روز در [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) آمده است. مهم‌ترین‌ها:

- ارسال ایمیل (بازیابی رمز، دعوت، اعلان ایمیلی) به سرویس ایمیل متصل نیست؛ لینک بازیابی در حالت توسعه نمایش داده می‌شود و لینک دعوت در پنل مدیر برای کپی در دسترس است.
- ذخیره فایل روی دیسک محلی است (قابل تنظیم با `UPLOAD_DIR`)؛ برای چندنمونه‌ای به S3 نیاز دارد.
- وبهوک‌ها بدون صف و تلاش مجدد ارسال می‌شوند (درخواست پس از پاسخ، با timeout پنج ثانیه).
- API عمومی فقط خواندنی است (`/api/v1/projects`، `/api/v1/tasks`).
- خروجی CSV گزارش‌ها، تکرار رویداد تقویم و مسیر بحرانی گانت پیاده‌سازی نشده‌اند.
- فونت وزیرمتن با مجوز SIL OFL در `public/fonts` قرار دارد.
