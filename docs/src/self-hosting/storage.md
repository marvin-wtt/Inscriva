# Storage

Uploaded files (answers to file questions in registration forms, event cover
images, files attached to expenses) are stored on disk by default, or in an
S3-compatible bucket.

## On disk (default)

With the example Compose file, uploads go to the `storage` volume, mounted at
`/data` in the app container. Nothing needs configuring. Include the volume in
your [backups](./backups).

`MAX_FILE_SIZE` limits a single upload, in bytes (default `100000000`,
100 MB). Keep your [reverse proxy's](./reverse-proxy) upload limit above it.

## Encryption at rest

Files are encrypted before they are written when `STORAGE_ENCRYPTION_KEYS` is
set. The [installation](./installation#_3-generate-the-secrets) generates a key,
so new instances encrypt from the start. The value is a comma-separated list
of `keyId:base64Key` entries:

```ini
STORAGE_ENCRYPTION_KEYS=k20260101-01:3q2+7w…=
```

::: danger The key is the only way to read the files
Lose `STORAGE_ENCRYPTION_KEYS` and every encrypted file is gone for good. Keep
a copy outside the server, and never remove a key that encrypted files still
use.
:::

### Turning encryption on later

Setting a key encrypts files uploaded from then on. Encrypt the existing ones
with:

```bash
docker compose exec app npm run files:encrypt -- --dry-run   # what would change
docker compose exec app npm run files:encrypt
```

The command is safe to interrupt and run again.

### Rotating the key

Generate a new key (`openssl rand -base64 32`) and put it **first**, keeping
the old ones after it:

```ini
STORAGE_ENCRYPTION_KEYS=k20270101-01:NEW…=,k20260101-01:OLD…=
```

The first key encrypts new files; the others still decrypt the files written
with them. Restart the app (`docker compose up -d`) to apply.

## S3-compatible storage

Any S3-compatible service works: AWS S3, Cloudflare R2, Backblaze B2, Hetzner
Object Storage, MinIO and others. Create a private bucket and an access key
limited to it, then set:

```ini
STORAGE_LOCATION=s3
S3_ENDPOINT=https://s3.eu-central-1.amazonaws.com
S3_REGION=eu-central-1
S3_BUCKET=inscriva-uploads
S3_ACCESS_KEY_ID=…
S3_SECRET_ACCESS_KEY=…
```

- **`S3_FORCE_PATH_STYLE`** (default `true`): addresses the bucket as
  `endpoint/bucket`. Set `false` for providers that require
  `bucket.endpoint` addresses.
- **`S3_OBJECT_PREFIX`**: a prefix for every object key, to share a bucket
  with other data.

Files are still encrypted by the app before upload when
`STORAGE_ENCRYPTION_KEYS` is set. The bucket never needs to be public: the app
serves every file itself, after checking permissions.

### Moving existing files

`STORAGE_LOCATION` decides where **new** files go; files stay readable where
they are. To move existing files from disk to S3 (or back):

```bash
docker compose exec app npm run storage:transfer -- disk s3 --dry-run
docker compose exec app npm run storage:transfer -- disk s3
```

Add `--delete-source` to remove each file from disk once it has been copied.
The transfer is safe to interrupt and run again.
