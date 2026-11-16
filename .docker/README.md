# XRO Vault container

Build and run the web wallet locally:

```sh
docker build -t xro-vault:local .
docker run --rm -p 127.0.0.1:8080:80 xro-vault:local
```

The build stage uses Node 16.20.2 on Debian Bookworm for Angular 13 compatibility.
The former `node:16` tag resolved to Debian Buster, whose normal package mirrors
now return 404 errors. Node 16 is end of life and should be upgraded together
with Angular; it is not included in the final nginx image. Dependencies come
from `package-lock.json` through `npm ci`.

## GitHub Actions and Docker Hub

The Docker Hub workflow builds and smoke-tests the web image on branch pushes,
tag pushes, and pull requests. It verifies that nginx serves the wallet and
that client-side routes return the same application page.

The image destination is `caltru1sm/xro-vault`. Repository Actions secrets must
contain:

- `DOCKER_USERNAME`: the Docker Hub account with push access to that repository.
- `DOCKER_PASSWORD`: a Docker Hub personal access token with write permission,
  not the account password. The existing secret name is retained for compatibility.

Only tags beginning with `v`, or a manual workflow run with **publish** checked,
publish the tested image. Branch pushes, PRs, mobile test tags, and manual runs
with **publish** unchecked only validate the build. A requested publish fails
with a clear message if credentials are missing; validation needs no secrets.

Published images receive the branch or tag name and a `sha-...` tag. No run
implicitly updates `latest`. The workflow pushes the same local image that
passed the smoke test, and never targets the upstream `nault/nault` repository.
