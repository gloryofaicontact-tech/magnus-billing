# Voxinnova VPS preview

Pushes to `deploy` build the Sencha frontend, package it with PHP, start a clean MariaDB for verification, and publish the tested image to GitHub Container Registry. The VPS pulls the image by digest.

## Set up the VPS once

Use a dedicated SSH deployment account with Docker access. Install the public half of a dedicated deployment key in that account's `authorized_keys` and test it. Access to the Docker daemon gives this account administrative access to the VPS. Use the VPS console or an already trusted SSH session to verify the server host key.

As the deployment account, run:

```sh
( umask 077
  set -euC
  mkdir -p "$HOME/.voxinnova-preview"
  db_password=$(openssl rand -hex 32)
  admin_password=$(openssl rand -hex 24)
  printf 'VOXINNOVA_DB_PASSWORD=%s\nVOXINNOVA_ADMIN_PASSWORD=%s\n' \
    "$db_password" "$admin_password" > "$HOME/.voxinnova-preview/.env"
)
```

For a private package, use a GitHub account with read access to the package and log that deployment account into `ghcr.io` on the VPS. Use a token with `read:packages` via `docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin`.

In GitHub repository settings, add these Actions variables and secrets.

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `VOXINNOVA_SSH_HOST` | VPS IP or hostname |
| Variable | `VOXINNOVA_SSH_USER` | VPS deployment account |
| Secret | `VOXINNOVA_SSH_KEY` | Private half of the deployment key |
| Secret | `VOXINNOVA_SSH_KNOWN_HOSTS` | Verified OpenSSH known-hosts line for the VPS |

Once SSH and registry access are ready, push to `deploy` to build and deploy the preview. The deployment starts after a successful build. To use GitHub's **Run workflow** button, the workflow file must also be present on the default branch, currently `main`. Select the `deploy` branch when running it.

## Open the preview

In PowerShell, sign in with the VPS account you normally use for testing:

```powershell
ssh -N -L 8081:127.0.0.1:8080 YOUR_SSH_USER@YOUR_VPS
```

Keep PowerShell open and visit `http://127.0.0.1:8081/`. The initial dashboard username is `root` and its password is the value of `VOXINNOVA_ADMIN_PASSWORD` in the deployment account's private `.env`. It is separate from the VPS login. Change the dashboard password through the app if needed.

## Release changes

The loopback preview has its own named MariaDB volume. Initial schema import uses `script/database.sql` once for an empty volume. Put later schema changes in new, numbered SQL files under `deploy/migrations`. The deployment applies them in filename order and records their checksums. Use retry-safe SQL because MariaDB can commit schema statements individually. Keep schema changes compatible with the previous application image until that image is retired. When startup fails, restoring the previous preview image preserves any completed database changes.

## Connect Asterisk Manager

To enable the preview's connection to host Asterisk, set `VOXINNOVA_AMI_HOST`, `VOXINNOVA_AMI_USERNAME`, and `VOXINNOVA_AMI_SECRET` in the deployment account's private `.env` on the VPS. Use the preview network's host gateway for the host and the dedicated Asterisk Manager account's hexadecimal password for the secret. The web container applies these settings at startup.

Verify the preview container's IP after deployment if the account allows only one IP. A container replacement can change the address. The account used to test login and Ping has no telephony permissions. Queue and SIP changes require an account with the appropriate permissions and access to the generated configuration files on the host.

## Publish the dashboard at bp.voxinnova.com

The VPS already has DNS and a Let's Encrypt certificate for `bp.voxinnova.com`. Before deploying, set `VOXINNOVA_TRUSTED_WEB_PROXY` in the private VPS `.env` to the network address of the host Apache as seen by the web container. On this VPS it was verified as `172.18.0.1`. If the Compose network is recreated, verify the address before using the new gateway.

After deployment, publish the hostname from the current release on the VPS as root:

```sh
state=/home/voxdeploy/.voxinnova-preview
bash "$state/releases/$(cat "$state/current")/publish-fqdn.sh"
```

The script backs up the previous HTTPS host, installs the new one, and checks both the HTTPS homepage and the legacy dashboard path. It restores the previous host if a check fails. Verify the dashboard login in a browser after it succeeds. To roll back later, disable `bp.voxinnova.com.conf`, restore `000-default-le-ssl.conf` from the printed backup directory, and reload Apache after checking its configuration.

The public hostname switches the web dashboard. The Asterisk process, billing scripts, database, and scheduled jobs are managed separately.

Every deployment stages `host-billing.tar.gz` alongside the release's Compose file in `~/.voxinnova-preview/releases/<release-id>/`. It comes from the same image digest as the web app. It contains the AGI and cron scripts and their PHP dependencies. During cutover, install the bundle at the host billing path with the VPS's Asterisk and database configuration. Several scripts still reference `/var/www/html/mbilling`, so preserve that path when activating the bundle.

The Voxinnova database listens on `127.0.0.1:3307` on the VPS for the host billing scripts. The web container still uses the Compose database service on port `3306`. When switching host billing, set `dbhost = 127.0.0.1` and `dbport = 3307` in the host billing database configuration. Keep the old server's database credentials available for rollback.

### Enable AGI updates on the VPS

Keep the legacy MagnusBilling updater disabled. As root, create the AGI release directory once with `install -d -m 755 -o voxdeploy -g voxdeploy /opt/voxinnova-agi`. The next CI/CD deployment extracts and lints the AGI files from the web image, checks for database port support and group selection, and publishes them at `/opt/voxinnova-agi/current` after the Compose services are healthy. A failed deployment keeps the prior active AGI target.

After that deployment, confirm `/opt/voxinnova-agi/current/mbilling.php` exists and can be executed by `asterisk`. During a test window with no active calls, move the existing `/var/www/html/mbilling/resources/asterisk` directory to a backup and symlink that path to `/opt/voxinnova-agi/current`. Test an outbound call with a group assigned. The host database config and the dialplan path stay in their existing locations. Later releases switch the symlink target atomically.

### SIP setup QR

Set `VOXINNOVA_SIP_SERVER`, `VOXINNOVA_SIP_PORT`, and `VOXINNOVA_SIP_TRANSPORT` in the deployment `.env` if the public SIP listener differs from `bp.voxinnova.com`, `5060`, and `udp`. QR generation requires the HTTPS dashboard.

The mobile app reads the `token` from the setup URL fragment and sends it as a form field in an HTTPS `POST` to the URL with the fragment removed. A successful response contains `extension`, `username`, `password`, `server`, `port`, and `transport`. The setup code expires after five minutes and can be redeemed once.
