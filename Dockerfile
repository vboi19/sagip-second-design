# Stage 1: Build & publish ASP.NET Core 10 MVC app
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Sagip.csproj ./
RUN dotnet restore Sagip.csproj

COPY . ./
RUN dotnet publish Sagip.csproj -c Release -o /app/publish --no-restore

# Stage 2: Minimal ASP.NET Core 10 runtime image for Render
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=10000
EXPOSE 10000

COPY --from=build /app/publish ./

ENTRYPOINT ["dotnet", "Sagip.dll"]
