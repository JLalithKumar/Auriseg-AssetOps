FROM nginx:stable-alpine
LABEL org.opencontainers.image.source="https://github.com/JLalithKumar/Auriseg-AssetOps"
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/
EXPOSE 8080
