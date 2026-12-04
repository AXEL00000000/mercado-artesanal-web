# Mercado Artesanal · Web

Marketplace de artesanía de comunidades de Oaxaca. Cada pieza se vende de una de dos formas: a precio fijo, que se compra en línea y se paga con Mercado Pago, o a precio a tratar, que se consulta con el taller por WhatsApp.

## Enlaces

| Recurso                 | URL                                                          |
| ----------------------- | ------------------------------------------------------------ |
| Sitio                   | https://mercado-artesanal-web.vercel.app                     |
| API                     | https://oaken-darkgray-panther-10.hostingersite.com/api      |
| Documentación (Swagger) | https://oaken-darkgray-panther-10.hostingersite.com/api/docs |
| Repositorio del backend | https://github.com/AXEL00000000/mercado-artesanal-api        |

## Tecnologías

Vue 3, Vite, TypeScript, Pinia y Vue Router. Desplegado en Vercel.

## Estructura

```
src/
├── modules/
│   ├── auth/        Inicio de sesión y registro
│   ├── catalogo/    Catálogo, detalle de producto y talleres
│   ├── compra/      Carrito, pago y pedidos del comprador
│   ├── artesano/    Panel del artesano: taller, productos, ventas, entregas y consultas
│   ├── admin/       Verificación de talleres y catálogos de categorías y comunidades
│   └── evaluadores/ Alta y baja de evaluadores y talleres que revisó cada uno
├── shared/
│   ├── api/         Cliente HTTP con el token de sesión y tipos de la API
│   ├── components/  Componentes reutilizables (botones, tarjetas, paneles, diálogos)
│   ├── composables/ Lógica reutilizable de ventanas modales
│   ├── layout/      Encabezado y pie de página
│   ├── styles/      Variables de diseño (tokens.css) y estilos base
│   ├── utils/       Formato de precios y navegación por tipo de usuario
│   └── views/       Página 404
├── stores/          Estado global: sesión y carrito
└── router/          Unión de las rutas de los módulos y protección por sesión y rol
```

Cada módulo tiene sus propias `views/`, `components/` y `routes.ts`.

## Vistas y rutas

| Ruta                   | Qué muestra                                            | Acceso            |
| ---------------------- | ------------------------------------------------------ | ----------------- |
| `/`                    | Catálogo con búsqueda y filtros                        | Público           |
| `/productos/:slug`     | Detalle del producto: comprar o consultar por WhatsApp | Público           |
| `/talleres`            | Talleres verificados, con filtro por comunidad         | Público           |
| `/talleres/:id`        | Perfil del taller y sus productos                      | Público           |
| `/login`               | Inicio de sesión                                       | Público           |
| `/registro`            | Crear cuenta                                           | Público           |
| `/carrito`             | Carrito (productos de un solo taller)                  | Público           |
| `/checkout`            | Entrega, dirección y pago con Mercado Pago             | Usuario           |
| `/pedidos`             | Mis compras                                            | Usuario           |
| `/pedidos/:id`         | Detalle del pedido y resultado del pago                | Usuario           |
| `/mi-taller`           | Registro y datos del taller                            | Usuario           |
| `/mi-taller/productos` | Productos del taller y sus fotos                       | Artesano          |
| `/mi-taller/ventas`    | Pedidos recibidos y su estado                          | Artesano          |
| `/mi-taller/entregas`  | Opciones de entrega del taller                         | Artesano          |
| `/mi-taller/consultas` | Consultas recibidas por WhatsApp                       | Artesano          |
| `/admin/talleres`      | Aprobar o rechazar talleres                            | Admin y evaluador |
| `/admin/catalogos`     | Categorías y comunidades                               | Admin             |
| `/admin/evaluadores`   | Dar o quitar el rol de evaluador y ver sus revisiones  | Admin             |

Usuario: cualquier cuenta con sesión iniciada. Artesano: usuario con un taller registrado. Sin el acceso necesario, la ruta lleva a iniciar sesión o al catálogo; un evaluador que abre una ruta solo de admin va a `/admin/talleres`.

## Roles

| Rol       | Qué puede hacer                                                                    |
| --------- | ---------------------------------------------------------------------------------- |
| usuario   | Comprar y, si registra un taller, vender sus piezas                                |
| evaluador | Lo mismo que un usuario, y además aprobar o rechazar talleres en `/admin/talleres` |
| admin     | Revisar talleres, administrar catálogos y dar o quitar el rol de evaluador         |

El rol de evaluador lo asigna el admin desde `/admin/evaluadores`.

## Cómo correrlo en local

Requiere Node `^22.18` o `>=24.12`.

```sh
npm install
cp .env.example .env
npm run dev
```

El sitio queda en http://localhost:5173. `.env` define `VITE_API_URL`, la dirección de la API.

Para generar la versión de producción (revisa tipos y compila en `dist/`):

```sh
npm run build
```

## Despliegue

El sitio se publica en Vercel. En el proyecto de Vercel se configura la variable de entorno `VITE_API_URL` con la URL de la API. `vercel.json` redirige todas las rutas a `index.html` para que Vue Router resuelva las rutas de la aplicación al recargar o abrir un enlace directo.

## Cuentas de prueba

| Cuenta                | Contraseña | Rol       |
| --------------------- | ---------- | --------- |
| catalina@example.com  | demo12345  | Artesana  |
| admin@example.com     | demo12345  | Admin     |
| evaluador@example.com | demo12345  | Evaluador |

## Documentación

Documento técnico, manual de usuario, manual técnico y videos de los flujos: https://drive.google.com/drive/folders/1sn0d-7vd2TS_Xc6jXIFCvc9Z5PIyr9YW?usp=sharing

## Equipo

| Integrante                   | Responsabilidad           |
| ---------------------------- | ------------------------- |
| Vera Ortiz José Axel         | Integración y backend     |
| Antonio Méndez Ángel Gabriel | Autenticación y app móvil |
| Acevedo García José Antonio  | Catálogo y administración |
| Rodríguez Hernández Gabriel  | Compra                    |
| Fuentes López Leonardo       | Panel del artesano        |

Servicios Web, Instituto Tecnológico de Oaxaca.
