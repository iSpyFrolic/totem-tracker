# Totem Tracker as a container: the same static files GitHub Pages serves, behind nginx.
# This is the exit ramp from GitHub Pages; nothing is built. Listens on 8080 as a non-root user.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html app.css app.js rules.js version.js sw.js manifest.webmanifest /usr/share/nginx/html/
COPY icons/ /usr/share/nginx/html/icons/
LABEL org.opencontainers.image.source=https://github.com/ispyfrolic/totem-tracker
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
