# FieldCam 0.3

Автономный полигон для Android 8+ с современным WebView и WebGL 2. [Скачать APK 0.3](https://github.com/arbuzik2213/FieldCam/releases/download/v0.3/FieldCam-0.3.apk).

## Продолжение в OpenCode

На новом устройстве с Git и OpenCode

    git clone https://github.com/arbuzik2213/FieldCam.git && cd FieldCam && opencode

В существующей копии из корня проекта

    git pull --ff-only && opencode

Напиши «Продолжай». Агент прочитает AGENTS.md, HANDOFF.md и CHANGELOG.md. Между устройствами передаются отправленные коммиты. Для отправки нужен вход в GitHub. Скачай копию заранее, если возможны перебои со связью.

## Управление и сборка

Слева движение, справа обзор. Сверху раздельные списки оружия и анимаций. ◉ — очередь, ⌖ — прицел, ↻ — смена магазина. На компьютере используй WASD, перетаскивание мышью, пробел, Q, R и 1–3.

Открой assets/index.html локально. Встроенные GLB упакованы в assets/loadout.js для file://. После изменения моделей запусти python3 pack.py. Для отладочной сборки на Linux нужны Python 3, JDK 17, zip, Android SDK Platform 35, Build Tools 35.0.0 и переменная ANDROID_HOME. Запусти bash build.sh. APK появится в build/FieldCam.apk. Каждый новый компьютер создаёт свой ключ подписи, поэтому для смены сборки может понадобиться удаление старой версии.

Three.js r160 — MIT, см. THREE-LICENSE.txt. Эта лицензия относится к библиотеке. Модели и движения адаптированы из предоставленного архива AKM_and_Hands.
