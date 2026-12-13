FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY backend/src/ToeicPulse.Api/ToeicPulse.Api.csproj backend/src/ToeicPulse.Api/
RUN dotnet restore backend/src/ToeicPulse.Api/ToeicPulse.Api.csproj

COPY backend/src/ToeicPulse.Api/ backend/src/ToeicPulse.Api/
COPY content/ content/
RUN dotnet publish backend/src/ToeicPulse.Api/ToeicPulse.Api.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
COPY --from=build /src/content /app/content
COPY --from=build /src/backend/src/ToeicPulse.Api/Media /app/Media

ENV ASPNETCORE_URLS=http://+:5000
ENV Content__ExamsPath=/app/content/exams
EXPOSE 5000

ENTRYPOINT ["dotnet", "ToeicPulse.Api.dll"]
