FROM nginx:1.27-alpine

COPY index.html app.js mock.js style.css /usr/share/nginx/html/
RUN echo 'window.API_BASE = "";' > /usr/share/nginx/html/config.js

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
