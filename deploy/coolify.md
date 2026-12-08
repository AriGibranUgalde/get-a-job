# Publicación automática en Coolify

Cuando las pruebas pasan en `main`, el trabajo `deploy-coolify` de GitHub Actions abre un túnel SSH hasta `127.0.0.1:8000` del servidor, pide la publicación a la API de Coolify, espera a que termine y comprueba el sitio. El puerto 8000 sigue cerrado a internet. La lógica está en `deploy/coolify-deploy.sh`.

Coolify publica el commit más reciente de `main`, no uno concreto. Por eso, justo antes de pedir la publicación, el guion consulta `main` en GitHub:

- Si ya no es el commit probado, avisa y termina en verde sin publicar. Lo publica la ejecución del commit nuevo si pasa las pruebas; si ese commit no lanzó CI, usa **Run workflow** sobre `main`.
- Si la consulta falla, el trabajo falla y no publica.

Queda una ventana: un `push` hecho entre esa consulta y el momento en que Coolify descarga el código (más larga si la publicación espera en cola) puede publicarse sin haber pasado las pruebas. Si sus pruebas fallan, el sitio sigue con él hasta la siguiente publicación.

El usuario del túnel es `coolify-tunnel`: sin shell y sin más reenvíos que ese puerto. No uses `ubuntu` para esto, porque tiene `sudo`.

Probado en el servidor real el 2026-12-08. Los comandos `gh` se ejecutan desde la carpeta del proyecto.

## 1. Crear la llave (en tu equipo)

```bash
ssh-keygen -t ed25519 -N '' -C github-actions-coolify -f ~/.ssh/coolify_actions
cat ~/.ssh/coolify_actions.pub
```

La llave no lleva frase de paso porque la usa GitHub Actions. No la copies al repositorio.

## 2. Añadirla en el servidor

Entra con `ssh ubuntu@140.84.166.3` y deja esa sesión abierta hasta terminar el paso 3.

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin coolify-tunnel
sudo install -d -m 700 -o coolify-tunnel -g coolify-tunnel /home/coolify-tunnel/.ssh
```

Sustituye `LLAVE_PUBLICA` por la línea completa del paso 1:

```bash
echo 'restrict,port-forwarding,permitopen="127.0.0.1:8000",command="/usr/sbin/nologin" LLAVE_PUBLICA' | sudo tee /home/coolify-tunnel/.ssh/authorized_keys
sudo chown coolify-tunnel: /home/coolify-tunnel/.ssh/authorized_keys
sudo chmod 600 /home/coolify-tunnel/.ssh/authorized_keys
```

`port-forwarding` vuelve a permitir también el reenvío remoto (`-R`) y el de sockets, y `permitopen` no los limita. Por eso hace falta además esta regla de `sshd`:

```bash
sudo tee /etc/ssh/sshd_config.d/60-coolify-tunnel.conf <<'CONF'
Match User coolify-tunnel
    AuthenticationMethods publickey
    AllowTcpForwarding local
    PermitOpen 127.0.0.1:8000
    PermitListen none
    AllowStreamLocalForwarding no
    AllowAgentForwarding no
    X11Forwarding no
    PermitTunnel no
    PermitTTY no
    ForceCommand /usr/sbin/nologin
Match all
CONF
sudo sshd -t && sudo systemctl reload ssh
sudo sshd -T -C user=coolify-tunnel,host=localhost,addr=127.0.0.1 | grep -Ei '^(allowtcpforwarding|permitopen|permitlisten|allowstreamlocalforwarding|forcecommand) '
```

El último comando debe mostrar los valores del bloque. Si no, comprueba que `/etc/ssh/sshd_config` incluya `sshd_config.d`. Si tu configuración usa `AllowUsers` o `AllowGroups`, añade `coolify-tunnel`.

## 3. Comprobar las restricciones (en tu equipo)

```bash
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes coolify-tunnel@140.84.166.3 id
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes -o ExitOnForwardFailure=yes -N -R 9000:127.0.0.1:22 coolify-tunnel@140.84.166.3
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes -N -L 18000:127.0.0.1:8000 -L 18022:127.0.0.1:22 coolify-tunnel@140.84.166.3
```

- El primero no debe ejecutar `id`.
- El segundo debe fallar.
- El tercero se queda abierto. En otra terminal, `curl -i http://127.0.0.1:18000/api/health` debe responder y `nc 127.0.0.1 18022` no debe mostrar el saludo de SSH. Ciérralo con Ctrl+C.

## 4. Token de la API de Coolify

Abre el panel por tu propio túnel y visita http://localhost:8000:

```bash
ssh -L 8000:127.0.0.1:8000 ubuntu@140.84.166.3
```

1. **Settings > Advanced**: activa **API access**. Deja vacía la lista de IPs permitidas; los runners de GitHub llegan por el túnel, no desde su IP pública, y el puerto 8000 sigue cerrado.
2. **Keys & Tokens > API Tokens > New token**. Si tienes varios equipos, cambia antes al equipo dueño de la aplicación.
3. Descripción: `github-actions get-a-job`. Caducidad: 90 días.
4. Permisos: solo `deploy` (pedir la publicación) y `read` (consultar su estado). Nada de `read:sensitive`, `write` ni `root`.
5. En **Access > Resources** elige **Selected projects, environments, or resources** y marca solo `get-a-job`.
6. Copia el token: no se vuelve a mostrar.

En la aplicación, desactiva **Auto Deploy** (pestaña **Advanced**) si lo tienes conectado con un webhook de GitHub; así nada se publica sin pasar las pruebas.

## 5. UUID de la aplicación

Abre `get-a-job` en el panel. El UUID es el último tramo de la dirección:

`http://localhost:8000/project/.../environment/.../application/UUID`

## 6. Secretos y variables en GitHub

La llave del servidor se lee desde tu sesión con `ubuntu`, no con `ssh-keyscan`, para fijar la verdadera:

```bash
gh variable set COOLIFY_HOST --body 140.84.166.3
gh variable set COOLIFY_KNOWN_HOSTS --body "140.84.166.3 $(ssh ubuntu@140.84.166.3 cat /etc/ssh/ssh_host_ed25519_key.pub | cut -d' ' -f1,2)"
gh variable set COOLIFY_APP_UUID --body UUID
gh variable set COOLIFY_SITE_URL --body https://get-a-job.giblabs.dev
gh secret set COOLIFY_SSH_KEY < ~/.ssh/coolify_actions
gh secret set COOLIFY_TOKEN
```

El último comando pide el token sin dejarlo en el historial. Si tu `ssh ubuntu@...` no estaba ya verificado, compara la huella antes de aceptarla.

Después, borra la copia local con `rm ~/.ssh/coolify_actions` (tras las pruebas del paso 3) y lanza **Actions > CI > Run workflow** sobre `main`. Si falta algún dato, el trabajo avisa con su nombre y termina en verde sin publicar.

## Si falla

- Túnel: revisa la llave, `COOLIFY_KNOWN_HOSTS` y que el puerto 22 admita conexiones desde internet.
- `401`: token caducado, revocado o mal copiado.
- `403`: API desactivada, permisos insuficientes o una lista de IPs permitidas que no incluye la red de Docker por la que llega el túnel.
- Publicación `failed`: mira su registro en el panel de Coolify.

## Rotar

- Token: crea otro igual, ejecuta `gh secret set COOLIFY_TOKEN`, publica una vez y revoca el anterior.
- Llave: repite el paso 1 con otro nombre de archivo, añade su línea a `authorized_keys` (con `sudo tee -a` y las mismas opciones), actualiza `COOLIFY_SSH_KEY`, publica una vez y borra la línea antigua.

## Revocar

1. Coolify: **Keys & Tokens > API Tokens**, menú `...` del token, **Revoke**.
2. Servidor: `sudo rm /home/coolify-tunnel/.ssh/authorized_keys` y `sudo pkill -u coolify-tunnel` para cortar sesiones abiertas.
3. GitHub: `gh secret delete COOLIFY_TOKEN` y `gh secret delete COOLIFY_SSH_KEY`.
