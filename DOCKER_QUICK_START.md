# Run ELSEWHERE on Windows

Extract the archive and open PowerShell in the inner `elsewhere` folder containing `docker-compose.yml`. Start Docker Desktop. On the first run, create a local session secret:

```powershell
if (!(Test-Path .env)) {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $secret = [BitConverter]::ToString($bytes).Replace("-", "")
    Set-Content -Path .env -Value "SESSION_SECRET=$secret" -Encoding ascii
}
docker compose up --build -d
docker compose logs -f web
```

Open http://localhost:3000 once Next.js reports ready. The web service runs the migrations in order and seeds the database on startup. Keep the same secret across restarts. To reuse an existing installation, keep its .env and Compose project name so its session secret and named database volume are reused.

PostgreSQL binds to local port 55432 and the website to 3000. If either is occupied, change the host port in the corresponding Compose mapping. Stop with `docker compose down` to retain your database.

## Production

For a real deployment use `docker-compose.prod.yml` (compiled build, health checks, strong credentials, non-published database). Full commands are in the README section "Production with Docker". The development stack above is not meant for production.
