window.API_BASE = "http://localhost:8080";
// Только для локального запуска (app.py). Адрес SeaweedFS (S3-шлюз + бакет),
// доступный из браузера; к нему добавляется photo_key. В Docker файл
// перезаписывается и используется /media (прокси nginx).
window.MEDIA_BASE = "http://seaweedfs.example:8333/pdd";