# APP Gestion - Gestion de Proyectos Agiles

Proyecto web del curso Gestion de Proyectos Agiles.

Sistema de gestion para DollarCity Santa Anita con frontend en React + Vite, backend en Node.js + Express y base de datos PostgreSQL/Supabase.

## Requisitos

- Node.js 18 o superior
- Git

## Descargar

```bash
git clone https://github.com/mesaresarroyo-7/gestion-proyectos-agiles-app.git
cd gestion-proyectos-agiles-app
```

Tambien se puede descargar como ZIP desde GitHub.

## Variables de entorno

Los archivos `.env` reales no se incluyen en el repositorio. Usa los archivos de ejemplo como plantilla:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Luego completa en tu entorno local las credenciales necesarias. No subas contrasenas, tokens ni claves reales al repositorio.

## Instalar y ejecutar

### Terminal 1 - Backend

```bash
cd backend
npm install
npm start
```

Backend:

```text
http://localhost:4000
```

Prueba de salud:

```text
http://localhost:4000/api/health
```

### Terminal 2 - Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend:

```text
http://localhost:5173/
```

## Credenciales de prueba

| Rol | Correo | Clave |
| --- | --- | --- |
| Admin | admin@dollarcity.pe | Admin123! |
| Vendedor | vendedor@dollarcity.pe | Vendedor123! |
| Almacenero | almacen@dollarcity.pe | Almacen123! |

## Archivos importantes

- `backend/database/schema.sql`: estructura de base de datos.
- `backend/database/seed.sql`: datos iniciales y usuarios de prueba.
- `backend/.env.example`: plantilla de configuracion del backend.
- `frontend/.env.example`: plantilla de configuracion del frontend.

## Nota

No se suben `node_modules`, `frontend/dist`, archivos `.env` reales ni archivos de logs porque no son necesarios para ejecutar el proyecto. Se recrean o configuran localmente cuando corresponda.
