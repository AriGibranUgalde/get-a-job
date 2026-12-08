# GET A JOB

Subes tu CV, revisas el perfil detectado y obtienes vacantes de fuentes públicas ordenadas por coincidencia, cada una con su origen y un enlace a su publicación.

Publicado en https://get-a-job.giblabs.dev.

## Qué hace

- Abre en una pantalla de inicio que explica los tres pasos (CV, perfil y vacantes).
- Lee el PDF en el navegador (máximo 5 MB y 10 páginas). El archivo no se envía al servidor.
- Quita correos, teléfonos y enlaces del texto antes de enviarlo. La limpieza es automática y puede no detectar todo: el nombre y la dirección pueden ir incluidos.
- Propone un perfil editable (puesto, experiencia, habilidades, idiomas). También se puede llenar a mano.
- Filtra por país, ciudad o estado y modalidad.
- Puntúa de 0 a 100 las 12 vacantes mejor colocadas, con un motivo y los requisitos que faltan. Lista hasta 60.
- Añade enlaces de búsqueda a sitios que no se consultan, como LinkedIn o Indeed.
- Interfaz en el idioma del navegador: español, inglés, portugués, francés, alemán e italiano incluidos; otros idiomas se traducen automáticamente si hay cupo de Groq.
- Página de privacidad en `/privacidad`.

Sin cuentas y sin base de datos.

## Arquitectura

```
Navegador                       Servidor Next.js                  Externos
PDF -> texto -> limpieza  --->  /api/perfil    ---------------->  Groq
perfil editable           --->  /api/vacantes  ---------------->  fuentes en paralelo
                                  deduplica, filtra, ordena  -->  Groq (puntuación)
```

| Carpeta | Contenido |
| --- | --- |
| `app/` | Página y rutas de API |
| `components/` | Interfaz |
| `lib/cv/` | Lectura del PDF y limpieza |
| `lib/ai/` | Cliente de Groq: perfil, términos de búsqueda y puntuación |
| `lib/sources/` | Un archivo por fuente |
| `lib/jobs/` | Normalización, filtro, orden y enlaces externos |
| `lib/limits.ts` | Límites diarios y almacén en archivo |
| `config/` | Empresas consultadas en Greenhouse, Lever, Ashby, Workable y Teamtailor |
| `messages/` | Textos de la interfaz |

Next.js (App Router), React, TypeScript, `zod` y `pdfjs-dist`. Modelo `openai/gpt-oss-120b` en Groq.

- Si Groq no está disponible, el perfil se llena a mano, se busca solo el puesto escrito y las vacantes se ordenan sin puntuación.
- Si una fuente falla, se avisa y se muestran las demás.
- El servidor no guarda el texto del CV ni el perfil. En `DATA_DIR` quedan contadores diarios, asociados a un hash de la IP, y traducciones de puestos buscados.

## Límites diarios

Definidos en `lib/limits.ts`. El día se cuenta en UTC.

| Uso | Por IP | Todo el sitio |
| --- | --- | --- |
| Análisis de CV | 10 | 14 |
| Búsquedas | 20 | sin tope |
| Puntuación con IA de una búsqueda | sin tope propio | 22 |
| Traducción del puesto buscado | sin tope propio | 20 |
| Traducción de la interfaz a otro idioma | 3 | 3 |
| Peticiones a Jooble, por país | sin tope propio | 90 |

## Cómo correrlo

Requiere Node 24.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Abre http://localhost:3000.

| Variable | Para qué | Si falta |
| --- | --- | --- |
| `GROQ_API_KEY` | Perfil, traducción del puesto y puntuación | Perfil manual y orden sin puntuación |
| `DATA_DIR` | Carpeta para contadores y caché | Todo queda en memoria |
| `JOOBLE_KEYS` | Fuente Jooble, por país: `{"MX":"clave"}` | No se consulta |

Las demás fuentes no usan clave.

Versión de producción:

```bash
npm run build
cp -R .next/static .next/standalone/.next/
node .next/standalone/server.js
```

Este servidor no lee `.env.local`: define las variables en el entorno al arrancarlo.

## Publicación

El sitio corre en un servidor con Coolify. Cada cambio en `main` que pasa las pruebas en GitHub Actions se publica solo. La preparación y los fallos comunes están en [deploy/coolify.md](deploy/coolify.md).

## Pruebas

```bash
npm run typecheck
npm test
```

Las pruebas unitarias (Vitest, en `tests/`) usan respuestas de ejemplo.

Las pruebas de navegador (Selenium, en `e2e/`) parten de la pantalla de inicio. Necesitan Chrome y la aplicación en marcha, sin `GROQ_API_KEY`, porque comprueban el paso al formulario manual cuando no hay IA:

```bash
npm run dev
npm run test:e2e
```

El segundo comando va en otra terminal. Para otra dirección, usa `E2E_URL`.

## Fuentes y atribución

Cada vacante muestra el nombre de su fuente y enlaza a su publicación. Las que llegan de Greenhouse, Lever, Ashby, Workable y Teamtailor van a la página de la empresa; las de Jooble pasan por Jooble antes del sitio de origen. Se descartan las que Jooble toma de JobLeads y Cronoshare. Condiciones leídas el 2026-12-07.

| Fuente | Clave | Condiciones y puntos abiertos |
| --- | --- | --- |
| [Get on Board](https://www.getonbrd.com) | No | Permite mostrar vacantes con atribución y enlace. El texto legal completo no se revisó. |
| [Himalayas](https://himalayas.app) | No | Permite mostrarlas con atribución. No aclara si enviarlas a un modelo externo cuenta como cederlas a terceros. |
| [Jobicy](https://jobicy.com) | No | Permite mostrarlas y analizarlas con IA, con atribución. |
| [Greenhouse](https://www.greenhouse.com) | No | API pública de lectura. No dice si terceros pueden mostrar las vacantes. |
| [Lever](https://www.lever.co) | No | API pública de lectura. No autoriza expresamente mostrarlas en otro sitio. |
| [Ashby](https://www.ashbyhq.com) | No | API pública de lectura. No dice si terceros pueden mostrar las vacantes. |
| [Workable](https://www.workable.com) | No | Consulta pública documentada. No dice si terceros pueden mostrar las vacantes. Limita mucho las peticiones. |
| [Teamtailor](https://www.teamtailor.com) | No | Canal RSS documentado. No dice si terceros pueden mostrar las vacantes. |
| [Jooble](https://jooble.org) | Sí | Sin condiciones específicas de la API; la clave se concede para un sitio concreto. |

LinkedIn, Indeed, Computrabajo, OCC Mundial, Adzuna, Talent.com, Talenteca, Bumeran, Workana y Portal del Empleo aparecen solo como enlaces, según el país. No se extrae contenido de ellos. Careerjet no se integró porque exige enviarle la IP y el agente de usuario del visitante.

## Estado y límites conocidos

- Jooble usa una clave por país: `JOOBLE_KEYS={"MX":"clave","US":"clave"}`. Probado con México y Estados Unidos.
- El sitio ya está publicado y los puntos abiertos de la tabla siguen sin confirmar.
- La calidad de las puntuaciones es una estimación del modelo, sin evaluación medida.
- La cobertura depende de las fuentes: varias se centran en trabajo remoto o tecnológico.
