# Despliegue en Oracle Cloud Always Free

Máquina ARM (Ampere A1) con Ubuntu, Node como servicio de systemd en `127.0.0.1:3000` y Caddy delante con HTTPS. Estos pasos no se han ejecutado todavía en una máquina real.

Sustituye `example.com` por tu dominio e `IP_PUBLICA` por la IP de tu máquina. En Ubuntu el usuario SSH es `ubuntu`; en Oracle Linux es `opc`.

## Memoria mínima

Usa una máquina con 2 GB de RAM como mínimo. La micro AMD de Always Free (`VM.Standard.E2.1.Micro`, 1 GB) no es suficiente; usa Ampere A1 (`VM.Standard.A1.Flex`).

Medido en una Mac con Node 26, solo con los tableros de empresas (Greenhouse, Lever y Ashby; unos 5000 empleos y 66 MB de descarga): el proceso llega a entre 360 y 470 MB durante una búsqueda sin caché y se queda entre 210 y 340 MB después. Con Workable y Teamtailor añadidos, el pico medido de las bolsas de empresas fue de entre 440 y 500 MB. A eso se suman Next.js, las demás fuentes, el sistema, Caddy y la compilación del paso 9, que corre en la misma máquina. Los 2 GB son un margen estimado: no se ha probado en una máquina de OCI.

## Antes de empezar

- Cuenta de Oracle Cloud y un par de claves SSH.
- Un dominio o subdominio cuyo DNS puedas editar.
- Clave de Groq, con retención cero de datos activada en la consola de Groq.
- Opcional: claves de Jooble.
- Revisar los permisos pendientes de las fuentes (ver "Fuentes" en el [README](../README.md)).

## 1. Máquina

1. Compute > Instances > Create instance.
2. Imagen: Ubuntu LTS para `aarch64`. Forma: `VM.Standard.A1.Flex` con 2 GB de RAM o más, dentro de los límites Always Free vigentes de tu cuenta.
3. Red: subred pública con IP pública. Sube tu clave SSH pública.
4. Convierte la IP en reservada para que no cambie si recreas la máquina.

Oracle puede recuperar instancias Always Free que considere inactivas. Consulta su política actual.

## 2. Puertos en la red de OCI

En Networking > Virtual cloud networks > tu VCN > subred > Security List, añade dos reglas de entrada:

| Origen | Protocolo | Puerto de destino |
| --- | --- | --- |
| `0.0.0.0/0` | TCP | 80 |
| `0.0.0.0/0` | TCP | 443 |

Si la instancia usa un Network Security Group, añade las mismas reglas ahí. No abras el puerto 3000.

## 3. Firewall del sistema

```bash
ssh ubuntu@IP_PUBLICA
```

Ubuntu. Las imágenes de OCI traen reglas de `iptables` que rechazan todo salvo SSH. No uses `ufw`.

```bash
sudo iptables -I INPUT -p tcp -m multiport --dports 80,443 -m conntrack --ctstate NEW -j ACCEPT
sudo netfilter-persistent save
```

Oracle Linux usa `firewalld`:

```bash
sudo firewall-cmd --permanent --add-service=http --add-service=https
sudo firewall-cmd --reload
```

## 4. Dominio

Crea un registro `A` de `example.com` hacia `IP_PUBLICA`. No crees un registro `AAAA` si la máquina no tiene IPv6. Comprueba antes de seguir:

```bash
getent hosts example.com
```

## 5. Node LTS

Se usa Node 24, la misma versión que la integración continua. Binario oficial para ARM, igual en Ubuntu y Oracle Linux:

```bash
cd "$(mktemp -d)"
base=https://nodejs.org/dist/latest-v24.x
curl -fsSLO "$base/SHASUMS256.txt"
archivo=$(grep -o 'node-v24\.[0-9.]*-linux-arm64\.tar\.xz' SHASUMS256.txt)
curl -fsSLO "$base/$archivo"
grep " $archivo\$" SHASUMS256.txt | sha256sum -c - &&
sudo tar -xJf "$archivo" -C /usr/local --strip-components=1 --no-same-owner --exclude='*.md' --exclude='*/LICENSE'
node -v
```

## 6. Usuario y carpetas

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin get-a-job
sudo mkdir -p /opt/get-a-job/releases /opt/get-a-job/src
sudo chown -R "$USER": /opt/get-a-job
```

El servicio corre como `get-a-job`, sin permisos de escritura en el código. Solo escribe en `/var/lib/get-a-job`, que systemd crea al arrancar.

## 7. Código

Con Git (`sudo apt install -y git` o `sudo dnf install -y git`):

```bash
git clone https://example.com/usuario/get-a-job.git /opt/get-a-job/src
```

O desde tu equipo, sin repositorio remoto:

```bash
rsync -az --delete --exclude node_modules --exclude .next --exclude '.env*' --exclude .git ./ ubuntu@IP_PUBLICA:/opt/get-a-job/src/
```

No dejes archivos `.env` en `/opt/get-a-job/src`.

## 8. Secretos

Fuera del repositorio, legibles solo por root:

```bash
sudo install -d -m 700 /etc/get-a-job
sudo install -m 600 /dev/null /etc/get-a-job/env
sudoedit /etc/get-a-job/env
```

Contenido, con tus valores. Omite las líneas de lo que no tengas:

```
GROQ_API_KEY=clave
JOOBLE_KEYS='{"MX":"clave"}'
```

`DATA_DIR`, `HOSTNAME` y `PORT` los fija la unidad de systemd y no se leen de este archivo.

## 9. Compilar y publicar la versión

```bash
sh /opt/get-a-job/src/deploy/release.sh
```

El guion instala dependencias, corre las pruebas, compila, copia `.next/standalone` a `/opt/get-a-job/releases/<fecha>`, añade `.next/static` y `public` (si existe), que la salida standalone no incluye, y apunta `/opt/get-a-job/current` a esa carpeta. Si algo falla, `current` no cambia.

La compilación descarga las tipografías de Google Fonts, así que necesita salida a internet.

## 10. Servicio

```bash
sudo cp /opt/get-a-job/src/deploy/get-a-job.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now get-a-job
systemctl status get-a-job
curl -I http://127.0.0.1:3000
ss -ltn | grep 3000
```

La última línea debe mostrar `127.0.0.1:3000`, nunca `0.0.0.0:3000`.

## 11. Caddy y HTTPS

Compara estos comandos con https://caddyserver.com/docs/install antes de ejecutarlos.

Ubuntu:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

Oracle Linux 9:

```bash
sudo dnf install -y 'dnf-command(copr)'
sudo dnf copr enable -y @caddy/caddy epel-9-aarch64
sudo dnf install -y caddy
sudo systemctl enable --now caddy
```

Si en Oracle Linux Caddy responde 502, revisa los bloqueos de SELinux con `sudo ausearch -m avc -ts recent`.

Configuración:

```bash
sed 's/example\.com/tu-dominio.example.com/' /opt/get-a-job/src/deploy/Caddyfile | sudo tee /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy obtiene y renueva el certificado solo. El archivo no activa registro de accesos y Caddy no registra cuerpos de petición. Limita a 64 KB el cuerpo en `/api/*`.

La aplicación limita el uso por IP tomando el último valor de `X-Forwarded-For`, que Caddy escribe con la IP del cliente. Si pones un CDN u otro proxy delante, configura `trusted_proxies` y revisa `clientIp` en `lib/limits.ts`; si no, todos los visitantes compartirán el mismo cupo.

## 12. Comprobar

```bash
curl -I https://example.com
head -c 100000 /dev/zero | curl -s -o /dev/null -w '%{http_code}\n' -H 'content-type: application/json' --data-binary @- https://example.com/api/perfil
curl -m 5 http://IP_PUBLICA:3000
```

- La primera respuesta trae `x-content-type-options`, `referrer-policy` y `x-frame-options`, y no trae `x-powered-by`.
- La segunda imprime `413`.
- La tercera no conecta.

En el navegador: sube un CV de prueba, busca y abre los enlaces de las diez primeras vacantes.

## Actualizar

Cada cambio en `main` que pase las pruebas se publica solo (trabajo `deploy` de GitHub Actions). El botón **Run workflow** de la pestaña Actions vuelve a publicar la versión actual.

En el servidor, GitHub entra como el usuario `deploy` con una llave que solo puede ejecutar `/usr/local/bin/get-a-job-deploy` (copia de `deploy/update.sh`). Ese guion publica únicamente el commit más reciente de `main`, reinicia el servicio, comprueba que responda y, si no, restaura la versión anterior.

Preparación, una sola vez:

```bash
sudo useradd --create-home --shell /bin/sh deploy
sudo chown -R deploy: /opt/get-a-job
sudo install -m 755 -o root -g root /opt/get-a-job/src/deploy/update.sh /usr/local/bin/get-a-job-deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo 'restrict,command="/usr/local/bin/get-a-job-deploy" LLAVE_PUBLICA_DE_PUBLICACION' | sudo tee /home/deploy/.ssh/authorized_keys
sudo chown deploy: /home/deploy/.ssh/authorized_keys && sudo chmod 600 /home/deploy/.ssh/authorized_keys
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart get-a-job' | sudo tee /etc/sudoers.d/get-a-job-deploy
sudo chmod 440 /etc/sudoers.d/get-a-job-deploy && sudo visudo -cf /etc/sudoers.d/get-a-job-deploy
```

En GitHub: el secreto `DEPLOY_KEY` (llave privada de publicación) y las variables `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` y `SITE_URL`.

Si cambia `deploy/update.sh`, `get-a-job.service` o `Caddyfile`, hay que volver a instalarlos a mano: la publicación automática no los toca.

## Volver a la versión anterior

```bash
ls -1 /opt/get-a-job/releases
ln -sfn /opt/get-a-job/releases/FECHA_ANTERIOR /opt/get-a-job/current
sudo systemctl restart get-a-job
```

Los contadores y la caché de `/var/lib/get-a-job` se conservan. Borra a mano las versiones antiguas que ya no necesites.

## Mantenimiento

- Registros: `journalctl -u get-a-job -n 100` y `journalctl -u caddy -n 100`.
- Si todas las peticiones responden con límite alcanzado, revisa que `/var/lib/get-a-job/store.json` sea JSON válido y que el servicio pueda escribirlo. Detén el servicio antes de borrarlo.
- Mantén al día el sistema (`apt upgrade` o `dnf upgrade`) y Node (repite el paso 5 y reinicia).
