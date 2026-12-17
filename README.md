# FieldCam · 0.1

Оригинальный офлайн-полигон для Android 8+ с WebGL 2 и современным Android System WebView. Для запуска из исходников открой assets/index.html в Chrome. Сервер и npm не нужны.

Слева джойстик, справа веди пальцем для обзора. ◉ — очередь, ⌖ — переключить прицел, ↻ — сменить магазин. Попадание отмечается крестиком, мишень возвращается через 2,8 секунды. На ПК используй WASD, перетаскивание мышью, пробел, Q и R.

## Продолжить в OpenCode

В терминале с Git выполни

    git clone https://github.com/arbuzik2213/FieldCam.git

Открой папку FieldCam в OpenCode. Для обновления чистой копии используй git pull --ff-only. Перед переходом между устройствами сохрани правки коммитом и отправь их через git push с авторизацией GitHub. В Winlator для работы с кодом нужен совместимый Git. Для запуска игры используй сам Android.

- assets/game.js — сцена Three.js, управление, физика в frame(), стрельба в shoot(), эффект объектива в lens.
- assets/index.html — интерфейс и сенсорные кнопки.
- Main.java и AndroidManifest.xml — оболочка WebView без доступа к сети.
- Three.js r160 — MIT, см. THREE-LICENSE.txt.

## Отладочный APK

На Linux установи JDK 17, zip, Android SDK Platform 35 и Build Tools 35.0.0. Задай ANDROID_HOME и выполни bash build.sh. Результат в build/FieldCam.apk. Локальный отладочный ключ хранится в build/debug.jks. При смене ключа для установки потребуется удалить старую сборку.
