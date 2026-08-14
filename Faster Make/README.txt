FASTER MAKE — NETLIFY ONLY

Этот вариант полностью удаляет зависимость от Supabase.

Архитектура:
- Netlify Static Hosting — index.html
- Netlify Function — netlify/functions/api.js
- Netlify Blobs — постоянное хранение campaigns и skins

Никакой Supabase базы не требуется.

Первый запуск:
1. Удали/замени текущий deploy на Netlify.
2. Загрузите содержимое этой папки или ZIP целиком.
3. Netlify должен увидеть netlify.toml и папку netlify/functions.
4. После deploy сайт создаст пустую базу автоматически при первом обращении.
5. Администратор может создать первую кампанию.

Важно:
- Старые данные из умершего Supabase НЕ импортируются.
- Этот проект начинает с пустых campaigns/skins.
- Данные будут общими для пользователей и храниться в Netlify Blobs.
- Авторизация Telegram здесь, как и в исходнике, является mock-входом через prompt.
