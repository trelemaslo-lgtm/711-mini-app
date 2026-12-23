# Sezon Cafe

Telegram Mini App. Mijoz menyudan tanlaydi, stolda xizmat, olib ketish yoki manzilga yetkazishni belgilaydi. To‘lov buyurtmani olganda. Xodimlar Telegram ichida Admin → Buyurtmalar tugmasini bosib, Yangilash orqali buyurtmalarni ko‘radi va holatni o‘zgartiradi. Avtomatik bildirishnoma va onlayn to‘lov yo‘q.

## Ishga tushirish

Node.js 20 yoki yuqori. npm install, npm test, npm start. Demo http://localhost:3000 da ochiladi. Demo buyurtmalari sahifa yangilanganda o‘chadi.

Render xizmati https://cafe-711-mini.onrender.com . GitHub main o‘zgarganda Render orqali Manual Deploy → Deploy latest commit tanlang. Neon PostgreSQL uchun DATABASE_URL Render Environment orqali ulanadi. schema.sql ishga tushganda bajariladi.

1. Render Environment orqali BOT_TOKEN va ADMIN_IDS ni sozlang. Telegram ichida Admin → Mahsulot qo‘shish yoki Tahrirlash orqali nom, kategoriya, porsiya, narx va sotuv holatini saqlang. Menyu bo‘sh boshlanadi. Kafe sozlamalarida tarif, manzil, telefon, ish vaqti va tanaffusni belgilang. LIVE=yes faqat menyu va tarif tayyor bo‘lgach yoqiladi.
2. Telegram @BotFather orqali bot yarating. /setmenubutton orqali botni tanlab yuqoridagi HTTPS manzilni va Menyu nomini kiriting.
3. Render Environment bo‘limida BOT_TOKEN, ADMIN_IDS (xodimlarning raqamli Telegram ID lari, vergul bilan), DELIVERY_FEE (so‘mda, namuna 15000) kiriting. Token va DATABASE_URL ni kodga joylamang.
4. Xizmat hududini kelishib oling. Hudud avtomatik tekshirilmaydi. Sinovdan so‘ng LIVE=yes qilib qayta deploy qiling. LIVE olib tashlansa demo ishlaydi. Telegram sessiyasini bir soatdan keyin qayta oching.

Mijozning Telegram ID si, buyurtma tafsilotlari va kerak bo‘lsa telefon va manzili Neon bazasida saqlanadi. Ishga tushirishdan oldin maxfiylik shartlari va ma’lumotni saqlash muddatini belgilang. Hozir avtomatik o‘chirish yo‘q.
Profil, sevimlilar, mavzu va xizmat turi joriy qurilmada saqlanadi. Neon bazasida mahsulotlar, kafe sozlamalari va haqiqiy buyurtmalar saqlanadi.

## Bron va olib ketish
Admin → Stollar va vaqt orqali stol raqamlari, sig‘im, ochilish va yopilish, bron davomiyligi hamda tayyorlash vaqtini kiriting. Jadval har kun bir xil, Toshkent vaqti. Standart sozlama 09:00–22:00, 90 daqiqalik bron, 30 daqiqa tayyorlash. Matnli ish vaqtini Kafe sozlamalarida ham moslang. Demo rejimida stol kiritilmagan bo‘lsa 2, 4 va 6 kishilik uchta sinov stoli ko‘rinadi. Haqiqiy rejimda faqat admin kiritgan stollar mavjud. Demo bron va buyurtmalar shu oynadagina saqlanadi.

Bronlar 30 kun oldinga, 30 daqiqa oralig‘ida, kamida 15 daqiqa avval so‘raladi. Admin tasdiqlaguncha ham stol band bo‘ladi. Buyurtmalar → Bronlarim orqali bekor qilish mumkin. Olib ketish bugun va keyingi 7 kun uchun 15 daqiqa oralig‘ida ishlaydi. Hisobotga demo ma’lumot kirmaydi.

## Mahsulot rasmi va sahifalar
Admin → Mahsulot qo‘shish yoki Tahrirlash → Rasm tanlash. JPG, PNG, WebP fayllarini 20 MB gacha tanlang. Brauzer suratni 1280 pikselgacha kichraytiradi. JPEG shaklida 600 KB gacha bo‘lgan rasm Neon bazasida saqlanadi. “Rasmni olib tashlash” tugmasidan keyin Saqlashni bosing. Rasm yo‘q bo‘lsa tanlangan belgi chiqadi. Profil va sozlamalar shu qurilmaga tegishli. Sozlamalar orqali mavzu, animatsiya, matn kattaligi va odatiy xizmat turi tanlanadi.

## 3D ikonkalar va taomlar
icons.b64 ichida 8 × 6 katakka joylashtirilgan 48 ta 3D ikonkaning WebP tasviri saqlanadi. Server uni /icons-v1.webp manzilidan beradi. Faylni yangilaganda brauzer keshi uchun yo‘l versiyasini ham index.html va server.js ichida yangilang.
Admin mahsulotni tahrirlashda tavsif, tayyorlash uchun daqiqa va rasm o‘rnidagi belgini tanlaydi. Olib ketish uchun kafe vaqti va tanlangan mahsulotlarning eng uzoq tayyorlash vaqtidan kattasi olinadi.
Mijoz menyudan mahsulot tafsilotlarini ochadi, savatda izoh qoldiradi. Qayta buyurtma narx va mavjudlikni ko‘rsatadi va tasdiqlanganda mahsulotlarni joriy savatga qo‘shadi. Buyurtmani yuborish alohida bosqich.
