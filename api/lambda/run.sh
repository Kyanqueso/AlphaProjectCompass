#!/bin/sh
# Lambda entry point for the AWS Lambda Web Adapter: runs the Spring Boot app on port 8080
exec java -XX:+TieredCompilation -XX:TieredStopAtLevel=1 -Dspring.profiles.active="${SPRING_PROFILES_ACTIVE:-prod}" -jar /var/task/app.jar
