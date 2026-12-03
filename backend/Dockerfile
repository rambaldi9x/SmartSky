# Stage 1: Build Spring Boot JAR with Maven + JDK 21
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Minimal Production Runtime (ATTT Level 3 Non-Root User)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S smartsky && adduser -S smartsky -G smartsky
COPY --from=builder /app/target/smartsky-backend-2.0.0.jar app.jar
USER smartsky
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-jar", "app.jar"]
