# Backups

An instance holds three things that cannot be recreated. Back up all three:
the database alone is not enough.

| What           | Where                                   | Why                                          |
| -------------- | --------------------------------------- | -------------------------------------------- |
| Database       | the `db` service (or your own database) | Events, registrations, accounts, everything  |
| Uploaded files | the `storage` volume, or your S3 bucket | Files referenced by the database             |
| `.env`         | next to `compose.yaml`                  | Secrets, above all `STORAGE_ENCRYPTION_KEYS` |

Without `STORAGE_ENCRYPTION_KEYS`, backed-up files cannot be decrypted. Keep
`.env` apart from the other backups, for example in a password manager: anyone
holding both the files and the key can read them.

## Encryption key

A database dump holds every registration in plain text, health details
included. Encrypt it before it leaves the server, for example with
[age](https://github.com/FiloSottile/age). Create a key pair **on your own
computer**, not on the server:

```bash
age-keygen -o inscriva-backup.key   # prints the public key, age1…
```

The server only needs the public key, so nobody can read the backups with what
is stored there. Keep `inscriva-backup.key` in a password manager: without it,
the backups are useless.

## Database

Dump the database from the `db` service, compressed and encrypted with your
public key:

```bash
docker compose exec -T db sh -c \
  'mariadb-dump --single-transaction -u inscriva -p"$MARIADB_PASSWORD" inscriva' \
  | gzip | age -r age1… > "inscriva-$(date +%F).sql.gz.age"
```

`--single-transaction` takes a consistent snapshot without stopping the app.
Run it daily, for example from cron, and copy the dumps off the server.

## Uploaded files

For the `storage` volume, archive it from a throwaway container:

```bash
docker run --rm -v inscriva_storage:/data:ro -v "$PWD":/backup alpine \
  tar czf "/backup/storage-$(date +%F).tar.gz" -C /data .
```

(`inscriva_storage` is the volume's name with the Compose project name
`inscriva`; `docker volume ls` lists them.) Back up after the database dump, so
the files cover everything the dump references.

Uploads are already encrypted if `STORAGE_ENCRYPTION_KEYS` was set from the
start (see [Storage](./storage#encryption-at-rest)). Otherwise encrypt the
archive with `age` too.

With S3, use your provider's versioning or replication, or copy the bucket with
a tool such as `rclone`.

## Restoring

1. Stop the app: `docker compose stop app`.
2. Restore the files into the volume:

   ```bash
   docker run --rm -v inscriva_storage:/data -v "$PWD":/backup alpine \
     sh -c 'rm -rf /data/* && tar xzf /backup/storage-2026-01-01.tar.gz -C /data'
   ```

3. Decrypt the dump on your own computer, copy it to the server and restore it:

   ```bash
   # On your computer
   age -d -i inscriva-backup.key -o inscriva-2026-01-01.sql.gz \
     inscriva-2026-01-01.sql.gz.age

   # On the server
   gunzip -c inscriva-2026-01-01.sql.gz | docker compose exec -T db sh -c \
     'mariadb -u inscriva -p"$MARIADB_PASSWORD" inscriva'
   ```

4. Put back the `.env` that belongs to the backup, and start everything:
   `docker compose up -d`.
5. Delete the decrypted dump from both machines.

Try a restore on a spare machine once, before you need it.
