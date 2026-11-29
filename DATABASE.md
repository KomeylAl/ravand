# پایگاه داده روند

PostgreSQL + Prisma 6. تعریف کامل در `prisma/schema.prisma` است؛ این سند نقشه ذهنی و قراردادهای داده را توضیح می‌دهد.

## پیکربندی اتصال

```env
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/ravand-db?schema=public"
```

- مهاجرت‌ها در `prisma/migrations` و از دستور `npm run db:migrate` (توسعه) یا `npm run db:deploy` (محیط اجرا) اعمال می‌شوند.
- داده اولیه با `npm run db:seed` (idempotent؛ سازمان دموی `ravand-demo` را از نو می‌سازد).
- هیچ تعریف جدولی خارج از Prisma وجود ندارد؛ از `db push` استفاده نکنید.

## قواعد داده مشترک

1. **چند‌سازمانی:** تقریباً همه جدول‌های دامنه `organizationId` دارند و در سرویس‌ها همیشه با `ctx.organization.id` فیلتر می‌شوند. شناسه پروژه/وظیفه به‌تنهایی هرگز معیار دسترسی نیست.
2. **کلیدها:** `String @id @default(cuid())` برای همه مدل‌ها.
3. **پول:** `Decimal @db.Decimal(18, 2)`؛ در TypeScript با `toNumber()` یا رشته‌ای پردازش می‌شود تا خطای شناور رخ ندهد. واحد پیش‌فرض `IRT` (تومان).
4. **زمان:** تاریخ‌ها `DateTime` و UTC هستند. نمایش جمالی/ساعت محلی در لایه UI با `Asia/Tehran` انجام می‌شود. `workingDays` از ۰ (شنبه) تا ۶ (جمعه) و `workdayStart/End` به دقیقه از نیمه‌شب.
5. **JSON:** تنطیمات سازمان، سیگنال‌های سلامت، داده رخداد و پیشنهاد AI در ستون‌های `Json` با اعتبارسنجی Zod در لایه سرویس.
6. **حذف:** روابط فرزند با `onDelete: Cascade` پاک می‌شوند؛ مالک پروژه `Restrict` است؛ ارجاع‌های اختیاری (مشتری/تیم/مدیر) `SetNull`. پروژه و وظیفه با `archivedAt` آرشیو می‌شوند و گفتگو/فایل با `deletedAt` حذف نرم دارند.

## دامنه‌ها

### هویت و سازمان (۹ مدل)

| مدل | نکته |
| --- | --- |
| `User` | نام، ایمیل یکتا، `passwordHash` (scrypt، برای حساب‌های OAuth خالی)، رنگ آواتار، سمت، تنظیمات، وضعیت |
| `Session` | `tokenHash` (SHA-256)، IP/UA، `expiresAt`، `revokedAt` |
| `OAuthAccount` | هویت گوگل/گیت‌هاب؛ `@@unique([provider, providerAccountId])`، ایمیل تأییدشده، حذف آبشاری با کاربر |
| `PasswordResetToken` / `EmailVerificationToken` | هش توکن، انقضا، مصرف‌یک‌باره |
| `Organization` | `slug` یکتا، منطقه زمانی، ارز، روزهای کاری، `settings` (ماژول‌های فعال) |
| `Membership` | `@@unique([organizationId, userId])`، نقش/وضعیت، ظرفیت هفتگی، `clientId` برای نقش مشتری |
| `Invitation` | ایمیل + نقش + توکن هش‌شده + انقضا + وضعیت |

### تیم و مشتری (۶ مدل)

| مدل | نکته |
| --- | --- |
| `Team` / `TeamMember` | تیم سازمانی با رهبر؛ عضو تیم با نقش |
| `Client` | مشتری سازمان، وضعیت، اطلاعات تماس، قرارداد |
| `ClientContact` | چند مخاطب برای هر مشتری |

### پروژه و برنامه‌ریزی (۱۲ مدل)

| مدل | نکته |
| --- | --- |
| `Project` | `@@unique([organizationId, key])`، وضعیت/سلامت/دیدپذیری، بودجه، تاریخ‌ها، `healthSignals` |
| `ProjectMember` | عضویت پروژه (لازم برای پروژه‌های `RESTRICTED`) |
| `TaskStatus` | ستون‌های کانبان هر پروژه با دسته (`TODO/IN_PROGRESS/DONE/...)` و ترتیب |
| `Task` | کلید پروژه، والد/زیر‌وظیفه، مسئول، تخمین، تاریخ‌ها، `clientVisible`، `deletedAt` |
| `TaskWatcher` / `TaskLabel` | ناظران و برچسب‌ها (کلید ترکیبی) |
| `TaskDependency` | وابستگی `FINISH_TO_START` و مانند آن با `@@unique` |
| `Milestone` | مرحله پروژه با تاریخ و وضعیت |
| `Label` | برچسب سازمانی/پروژه‌ای |
| `CalendarEvent` | رویداد تقویم (جلسه، مرخصی، تحویل) با نوع |
| `Comment` / `CommentReaction` | گفتگو روی وظیفه/پروژه، ویرایش، واکنش یکتا per user |
| `File` | متادیتای فایل: مسیر ذخیره، نوع، اندازه، آپلودکننده، `clientVisible` |
| `Approval` | تأییدیه با هدف (وظیفه/مرحله/فایل/تحویل)، وضعیت و تاریخ اقدام |

### زمان، مالی و گزارش (۵ مدل)

| مدل | نکته |
| --- | --- |
| `TimeEntry` | کاربر، تاریخ، دقیقه، توضیح، billable؛ ورودی روزانه/تایمر |
| `BudgetCategory` | دسته بودجه پروژه (نیروی انسانی، ابزار، ...) با مبلغ برنامه‌ریزی‌شده |
| `Expense` | هزینه واقعی با دسته، دسته‌بندی بودجه، وضعیت تأیید، رسید |
| `Project` (فیلدها) | `contractValue` و `plannedCost` مبنای سودآوری؛ محاسبه در `src/modules/finance` |
| گزارش‌ها | از همان جدول‌ها با aggregation ساخته می‌شوند؛ جدول گزارش جداگانه‌ای ذخیره نمی‌شود |

### ارتباطات و سیستم (۷ مدل)

| مدل | نکته |
| --- | --- |
| `Notification` | گیرنده، نوع، عنوان/متن، لینک، خوانده‌شده، موجودیت مرتبط |
| `NotificationPreference` | per user و دسته (`inApp/email/push`) |
| `Activity` | رخداد ساختاری با `type`، actor، پروژه/وظیفه و `data` |
| `AuditLog` | عملیات حساس: action، موجودیت، متادیتا، IP/UA (بدون secret) |
| `AiConversation` / `AiMessage` / `AiUsageLog` | گفتگوهای پروژه‌ای، پیام‌ها با منبع (deterministic/provider) و مصرف توکن |
| `IdempotencyKey` | جلوگیری از اجرای تکراری عملیات حساس با کلید کلاینت |

### اتصال‌ها (۳ مدل)

| مدل | نکته |
| --- | --- |
| `ApiKey` | `prefix` قابل نمایش، `keyHash` یکتا، `scopes`، `lastUsedAt`، `revokedAt` |
| `WebhookEndpoint` | URL، `secret` (HMAC)، رویدادها، فعال/غیرفعال |
| `WebhookDelivery` | نتیجه هر ارسال: رویداد، بدنه، کد وضعیت، خطا، زمان تحویل |

## شمارش مدل‌ها

۴۰ مدل دامنه و ۱۸ enum. ۷۹ ایندکس/یکتای ترکیبی برای مسیرهای داغ:

- `Project(organizationId, status)`, `Project(organizationId, health)`, `Project(organizationId, key)`
- `Task(projectId, statusId)` و ایندکس مسئول/تاریخ تحویل (برای «کار من»، ظرفیت و تقویم)
- `Notification(userId, readAt)` برای شمارش خوانده‌نشده
- `Activity(organizationId, createdAt)` و `AuditLog(organizationId, createdAt)`
- `Session(tokenHash)` و `Session(userId, expiresAt)`
- `OAuthAccount(provider, providerAccountId)` یکتا و `OAuthAccount(userId)`
- `ApiKey(keyHash)`, `WebhookEndpoint(organizationId)`, `WebhookDelivery(webhookId, createdAt)`

## مهاجرت‌ها

- `20260101000000_init`: ساخت کل مدل.
- `20261123060646_project_member_user_relation`: افزودن کلید خارجی `ProjectMember.userId → User.id` (که در ابتدا به‌صورت ستون ساده تعریف شده بود) و ایندکس آن.
- `20261129055209_oauth_accounts`: افزودن `OAuthAccount` و enum `OAuthProvider`؛ `User.passwordHash` برای حساب‌های فاقد رمز اختیاری شد.

برای ساخت مهاجرت جدید:

```bash
npx prisma migrate dev --name <change>
npx prisma generate
```

برای محیط تولید فقط `npx prisma migrate deploy` اجرا شود.

## داده دمو (`prisma/seed.ts`)

- سازمان `ravand-demo` (با `demo: true` و نشان‌گذاری در UI).
- ۹ کاربر: `arash@ravand.demo` (OWNER)، مدیر، مدیر پروژه، دو رهبر تیم، سه عضو، و `kaveh@parstech.demo` (CLIENT مشتری پارستک). گذرواژه همه: `SEED_PASSWORD` (پیش‌فرض `Ravand@1234`).
- سه مشتری، سه تیم، سه پروژه (`WEB`، `MOB`، `MKT`) با وضعیت‌های مختلف (یکی `RESTRICTED` و در خطر).
- ۸ مرحله، ۲۶ وظیفه + زیروظیفه، وابستگی‌ها، ناظران، گفتگوها، فایل نمونه واقعی، ۴۸ ورودی زمان، دسته‌های بودجه، هزینه‌ها، تأییدیه‌ها، اعلان‌ها، رخدادها، حسابرسی، تقویم و یک گفتگوی AI.
- سلامت هر پروژه با همان موتور تولید (`evaluateProjectHealth`) محاسبه و ذخیره می‌شود، بنابراین داده دمو با داده واقعی رفتار یکسان دارد.
- سید قابل تکرار است: سازمان قبلی حذف و از نو ساخته می‌شود؛ اجرای مجدد بدون خطا.

## پشتیبان‌گیری و نگهداری

```bash
pg_dump -U postgres -d "ravand-db" -Fc -f ravand-$(date +%Y%m%d).dump
pg_restore -U postgres -d "ravand-db" --clean --if-exists ravand-YYYYMMDD.dump
```

- فایل‌های آپلودی (`UPLOAD_DIR`) جدا از دیتابیس پشتیبان‌گیری شوند؛ رکورد `File` بدون فایل بی‌معناست.
- پاک‌سازی دوره‌ای: `Session` منقضی، `PasswordResetToken`/`EmailVerificationToken` مصرف‌شده، `WebhookDelivery` قدیمی، `Activity`/`AuditLog` خارج از بازه نگهداری.
- `storage/` و `.env` در `.gitignore` هستند و نباید در مخزن قرار گیرند.
