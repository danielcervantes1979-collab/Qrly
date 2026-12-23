# Qrly — Tu QR, a tu estilo

Aplicación web full-stack para generar códigos QR estáticos sin registro, con panel de cliente API REST, portal Marca Blanca, pagos delegados a Stripe y facturación CFDI 4.0 (México).

## Arquitectura del Proyecto

```text
qrly/
├── database/
│   └── schema.sql                # Esquema PostgreSQL / Supabase de referencia
├── src/
│   ├── frontend/                 # Interfaz React + Tailwind + qr-code-styling + jsQR
│   │   ├── components/           # QrStudio, Header, Footer, AdSenseSlot
│   │   ├── context/              # AuthContext (JWT de acceso en memoria JS)
│   │   ├── pages/                # AuthPage, PricingPage, ApiDocsPage, DashboardPage
│   │   └── services/             # Cliente HTTP con rotación silenciosa de token
│   ├── backend/                  # API REST Node.js + Express
│   │   ├── controllers/          # Lógica de endpoints públicos, auth, cuenta, API keys y Stripe
│   │   ├── middleware/           # Helmet, CORS estricto, Rate Limiting, Zod, Multer, JWT
│   │   ├── routes/               # Rutas Express separadas por dominio
│   │   ├── services/             # Persistencia cifrada, generación QR, Stripe + Facturapi
│   │   └── utils/                # bcrypt, JWT, AES-256-GCM, sanitización y magic-bytes
│   └── shared/                   # Tipos TypeScript y esquemas Zod compartidos
├── server.ts                     # Punto de entrada Express + Vite
├── .env.example                  # Plantilla de variables de entorno (sin secretos reales)
└── .gitignore                    # Protege .env*, .data/ y uploads/
```

## Instalación y ejecución local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```
2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y completa las credenciales necesarias en tu entorno (nunca subas `.env` a Git):
   ```bash
   cp .env.example .env
   ```
3. **Ejecutar en modo desarrollo (puerto 3000):**
   ```bash
   npm run dev
   ```
4. **Compilar para producción:**
   ```bash
   npm run build
   npm start
   ```

## Configuración de Supabase / PostgreSQL (Producción)

1. Crea un proyecto en Supabase o PostgreSQL administrado.
2. Ejecuta el archivo `database/schema.sql` en el SQL Editor para crear las tablas `users`, `api_keys`, `subscriptions`, `qr_codes` y `white_label_settings`.
3. Configura `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` únicamente en las variables de entorno del servidor.

## Configuración de Stripe y Webhook

1. En tu Dashboard de Stripe, obtén `STRIPE_SECRET_KEY` (modo test o live) y agrégala a las variables de entorno del servidor (nunca con prefijo `VITE_`).
2. Crea un endpoint Webhook apuntando a:
   ```text
   https://tu-dominio.com/api/stripe-webhook
   ```
   Suscríbete a los eventos:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
3. Copia el Signing Secret (`whsec_...`) a `STRIPE_WEBHOOK_SECRET`.
4. Para pruebas locales con Stripe CLI:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe-webhook
   ```

## Contenedores de Google AdSense

Los espacios reservados (`src/frontend/components/AdSenseSlot.tsx`) mantienen dimensiones fijas para evitar saltos visuales (`CLS = 0`). Al definir `VITE_ADSENSE_CLIENT_ID` en producción e incluir el script de AdSense en `index.html`, los slots renderizan automáticamente las etiquetas `<ins class="adsbygoogle">` sin alterar el diseño.

## Lista de verificación de seguridad antes de producción

- [ ] Definir `JWT_SECRET` y `JWT_REFRESH_SECRET` aleatorios de al menos 64 caracteres en secretos del servidor.
- [ ] Definir `ALLOWED_ORIGIN` con el dominio exacto HTTPS de tu frontend (nunca `*`).
- [ ] Servir todo el sitio exclusivamente bajo HTTPS con certificado válido.
- [ ] Si la app ya no se incrusta en un iframe, activar `frameguard` / `frame-ancestors 'self'` en `src/backend/middleware/security.middleware.ts`.
- [ ] Verificar que `.env` y `.data/` permanecen fuera del repositorio Git.
- [ ] Revisar los textos legales del Aviso de Privacidad conforme a la LFPDPPP con datos reales del responsable fiscal.
