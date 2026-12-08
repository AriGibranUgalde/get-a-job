# Automatic deployment to Coolify

When the tests pass on `main`, the `deploy-coolify` job in GitHub Actions opens an SSH tunnel to `127.0.0.1:8000` on the server, asks the Coolify API to deploy, waits for it to finish and checks the site. Port 8000 stays closed to the internet. The logic is in `deploy/coolify-deploy.sh`.

Coolify deploys the newest commit of `main`, not a specific one. So, right before asking for the deployment, the script reads `main` on GitHub:

- If it is no longer the tested commit, it warns and ends successfully without deploying. The run for the new commit deploys it if its tests pass; if that commit did not start CI, use **Run workflow** on `main`.
- If the check fails, the job fails and nothing is deployed.

One window remains: a `push` made between that check and the moment Coolify downloads the code (longer if the deployment waits in a queue) can be deployed without having passed the tests. If its tests then fail, the site keeps it until the next deployment.

The tunnel user is `coolify-tunnel`: no shell and no forwarding other than that port. Do not use `ubuntu` for this, because it has `sudo`.

Tested on the real server on 2026-12-08. Run the `gh` commands from the project folder. Some messages printed by the script are in Spanish.

## 1. Create the key (on your computer)

```bash
ssh-keygen -t ed25519 -N '' -C github-actions-coolify -f ~/.ssh/coolify_actions
cat ~/.ssh/coolify_actions.pub
```

The key has no passphrase because GitHub Actions uses it. Do not copy it into the repository.

## 2. Add it on the server

Log in with `ssh ubuntu@140.84.166.3` and keep that session open until you finish step 3.

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin coolify-tunnel
sudo install -d -m 700 -o coolify-tunnel -g coolify-tunnel /home/coolify-tunnel/.ssh
```

Replace `PUBLIC_KEY` with the whole line from step 1:

```bash
echo 'restrict,port-forwarding,permitopen="127.0.0.1:8000",command="/usr/sbin/nologin" PUBLIC_KEY' | sudo tee /home/coolify-tunnel/.ssh/authorized_keys
sudo chown coolify-tunnel: /home/coolify-tunnel/.ssh/authorized_keys
sudo chmod 600 /home/coolify-tunnel/.ssh/authorized_keys
```

`port-forwarding` also re-enables remote forwarding (`-R`) and socket forwarding, and `permitopen` does not limit them. That is why this `sshd` rule is needed too:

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

The last command must show the values of the block. If it does not, check that `/etc/ssh/sshd_config` includes `sshd_config.d`. If your configuration uses `AllowUsers` or `AllowGroups`, add `coolify-tunnel`.

## 3. Check the restrictions (on your computer)

```bash
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes coolify-tunnel@140.84.166.3 id
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes -o ExitOnForwardFailure=yes -N -R 9000:127.0.0.1:22 coolify-tunnel@140.84.166.3
ssh -i ~/.ssh/coolify_actions -o IdentitiesOnly=yes -N -L 18000:127.0.0.1:8000 -L 18022:127.0.0.1:22 coolify-tunnel@140.84.166.3
```

- The first one must not run `id`.
- The second one must fail.
- The third one stays open. In another terminal, `curl -i http://127.0.0.1:18000/api/health` must answer and `nc 127.0.0.1 18022` must not show the SSH greeting. Close it with Ctrl+C.

## 4. Coolify API token

Open the dashboard through your own tunnel and visit http://localhost:8000:

```bash
ssh -L 8000:127.0.0.1:8000 ubuntu@140.84.166.3
```

1. **Settings > Advanced**: turn on **API access**. Leave the list of allowed IPs empty; GitHub runners arrive through the tunnel, not from their public IP, and port 8000 stays closed.
2. **Keys & Tokens > API Tokens > New token**. If you have several teams, switch first to the team that owns the application.
3. Description: `github-actions get-a-job`. Expiry: 90 days.
4. Permissions: only `deploy` (request the deployment) and `read` (check its status). No `read:sensitive`, `write` or `root`.
5. In **Access > Resources** choose **Selected projects, environments, or resources** and select only `get-a-job`.
6. Copy the token: it is not shown again.

In the application, turn off **Auto Deploy** (**Advanced** tab) if it is connected to a GitHub webhook, so nothing is deployed without passing the tests.

## 5. Application UUID

Open `get-a-job` in the dashboard. The UUID is the last part of the address:

`http://localhost:8000/project/.../environment/.../application/UUID`

## 6. Secrets and variables in GitHub

Read the server's host key through your `ubuntu` session, not with `ssh-keyscan`, so that the real one is pinned:

```bash
gh variable set COOLIFY_HOST --body 140.84.166.3
gh variable set COOLIFY_KNOWN_HOSTS --body "140.84.166.3 $(ssh ubuntu@140.84.166.3 cat /etc/ssh/ssh_host_ed25519_key.pub | cut -d' ' -f1,2)"
gh variable set COOLIFY_APP_UUID --body UUID
gh variable set COOLIFY_SITE_URL --body https://get-a-job.giblabs.dev
gh secret set COOLIFY_SSH_KEY < ~/.ssh/coolify_actions
gh secret set COOLIFY_TOKEN
```

The last command asks for the token without leaving it in your shell history. If your `ssh ubuntu@...` connection was not already verified, compare the fingerprint before accepting it.

Then delete the local copy with `rm ~/.ssh/coolify_actions` (after the checks in step 3) and start **Actions > CI > Run workflow** on `main`. If any value is missing, the job warns with its name and ends successfully without deploying.

## If it fails

- Tunnel: check the key, `COOLIFY_KNOWN_HOSTS` and that port 22 accepts connections from the internet.
- `401`: the token expired, was revoked or was copied wrong.
- `403`: the API is off, the permissions are not enough, or a list of allowed IPs does not include the Docker network the tunnel arrives through.
- Deployment `failed`: read its log in the Coolify dashboard.

## Rotate

- Token: create another one like it, run `gh secret set COOLIFY_TOKEN`, deploy once and revoke the previous one.
- Key: repeat step 1 with a different file name, add its line to `authorized_keys` (with `sudo tee -a` and the same options), update `COOLIFY_SSH_KEY`, deploy once and remove the old line.

## Revoke

1. Coolify: **Keys & Tokens > API Tokens**, the token's `...` menu, **Revoke**.
2. Server: `sudo rm /home/coolify-tunnel/.ssh/authorized_keys` and `sudo pkill -u coolify-tunnel` to cut open sessions.
3. GitHub: `gh secret delete COOLIFY_TOKEN` and `gh secret delete COOLIFY_SSH_KEY`.
