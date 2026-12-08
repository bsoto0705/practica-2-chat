# Chat frontend

Cliente web del chat MVC con React, Vite, Tailwind CSS 4 y Socket.IO.

## Requisitos

- Bun 1.4 o posterior.
- El backend iniciado en `../backend` y accesible desde `http://localhost:3000`.

## Configuración y ejecución

Desde esta carpeta:

```powershell
bun install
Copy-Item .env.example .env.local
bun run dev -- --host localhost --port 5173 --strictPort
```

En `backend/.env`, configura `CLIENT_ORIGIN=http://localhost:5173`. Inicia PostgreSQL y el servidor siguiendo las instrucciones de `../backend/README.md`. Abre `http://localhost:5173`.

Si el backend está en otra dirección, cambia `VITE_BACKEND_URL` en `.env.local` y reinicia Vite. No pongas secretos del backend en variables `VITE_*`.

## Compilar

```powershell
bun run build
```

Usuarios y conversaciones se reciben en los envoltorios JSON actuales del backend (`users`, `conversations`, `conversation`). El historial y los eventos Socket.IO se combinan por ID para evitar duplicados.
