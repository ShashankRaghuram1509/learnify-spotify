# syntax=docker/dockerfile:1.7
# Builds one service of the multi-module backend:
#   docker build --build-arg SERVICE=user-service -t learnify/user-service backend
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
ARG SERVICE
COPY pom.xml ./
COPY common/pom.xml common/pom.xml
COPY gateway/pom.xml gateway/pom.xml
COPY user-service/pom.xml user-service/pom.xml
COPY course-service/pom.xml course-service/pom.xml
COPY enrollment-service/pom.xml enrollment-service/pom.xml
COPY assessment-service/pom.xml assessment-service/pom.xml
COPY payment-service/pom.xml payment-service/pom.xml
COPY communication-service/pom.xml communication-service/pom.xml
COPY placement-service/pom.xml placement-service/pom.xml
COPY ai-service/pom.xml ai-service/pom.xml
COPY common/src common/src
COPY ${SERVICE}/src ${SERVICE}/src
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -q -pl ${SERVICE} -am package -DskipTests \
 && cp ${SERVICE}/target/${SERVICE}-*.jar /workspace/app.jar

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S app && adduser -S -G app app \
 && mkdir -p /var/lib/learnify && chown app:app /var/lib/learnify
WORKDIR /app
COPY --from=build /workspace/app.jar app.jar
USER app
ENV JAVA_OPTS="-XX:MaxRAMPercentage=70 -Djava.awt.headless=true"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
