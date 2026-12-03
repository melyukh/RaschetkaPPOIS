FROM nginx:1.27-alpine

COPY index.html app.js style.css /usr/share/nginx/html/

# app.js получает конфигурацию API и относительный путь к media через config.js.
RUN printf '%s\\n' \
  'window.API_BASE = "";' \
  'window.MEDIA_BASE = "/media";' \
  > /usr/share/nginx/html/config.js

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
