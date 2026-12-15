FROM eclipse-temurin:21-jre-alpine
LABEL org.opencontainers.image.source="https://github.com/JLalithKumar/Auriseg-AssetOps"
WORKDIR /app
COPY --chown=10001:10001 target/assetops-api-*.jar /app/server.jar
USER 10001:10001
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=65", "-jar", "/app/server.jar"]
