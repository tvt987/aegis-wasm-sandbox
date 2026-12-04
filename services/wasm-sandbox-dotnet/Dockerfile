# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY AegisWasm.sln ./
COPY src/AegisWasm.Api/AegisWasm.Api.csproj src/AegisWasm.Api/
COPY tests/AegisWasm.Tests/AegisWasm.Tests.csproj tests/AegisWasm.Tests/

RUN dotnet restore AegisWasm.sln

COPY src/ src/
COPY tests/ tests/

RUN dotnet test AegisWasm.sln -c Release --no-restore
RUN dotnet publish src/AegisWasm.Api/AegisWasm.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN adduser --disabled-password --gecos "" aegisuser
USER aegisuser

COPY --from=build /app/publish ./

ENV ASPNETCORE_URLS=http://+:5087
EXPOSE 5087

ENTRYPOINT ["dotnet", "AegisWasm.Api.dll"]
