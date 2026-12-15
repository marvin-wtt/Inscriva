# Several instances

One instance handles most deployments. Run more behind a load balancer only
for availability or load you have actually measured. Several instances need
shared state, so each of the following must hold.

**Redis is configured.** Rate limits are then counted across all instances;
otherwise each one allows the full limit. Add a Redis service to `compose.yaml`
and point the app at it:

```yaml
services:
  redis:
    image: redis:7
    command: ['redis-server', '--appendonly', 'yes']
    volumes:
      - redis:/data
    restart: unless-stopped

volumes:
  redis:
```

```ini
REDIS_HOST=redis
QUEUE_DRIVER=redis
```

`REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD` and `REDIS_DB` connect to a
Redis server elsewhere.

**Live updates go through Redis**: `REALTIME_DRIVER=redis`, or
`QUEUE_DRIVER=redis`, which implies it. Otherwise a change reaches only the
browsers connected to the instance that made it.

**The queue is shared**: `QUEUE_DRIVER` is `database` (the default) or
`redis`, never `memory`.

**Files are shared.** Replicas on one host can share the `storage` volume.
Instances on several hosts need [S3 storage](./storage#s3-compatible-storage).

**Every instance has the same settings**, above all `JWT_SECRET`,
`CSRF_SECRET`, `TOTP_RECOVERY_CODE_SECRET`, `STORAGE_ENCRYPTION_KEYS` and
`APP_URL`. Mismatched secrets sign users out at random and leave files
unreadable.

**Migrations run once per deploy**, before the instances start (the `migrate`
service), not in every instance.

**The first administrator exists** before you scale up. Each instance logs its
own setup token, see
[Installation](./installation#_6-create-the-first-administrator).

These need nothing: scheduled jobs (each run is claimed in the database by
exactly one instance), sessions (no sticky sessions required) and live-update
streams, which reconnect to any instance.

## Replicas with Compose

On a single host, Compose can start several copies of `app`. Remove its
`ports:` mapping (replicas cannot share a host port) and let a reverse proxy in
the same Compose project reach them as `app:3000`:

```bash
docker compose up -d --scale app=3
```

For [metrics](./monitoring#metrics), scrape each replica directly, not through
the load balancer.
