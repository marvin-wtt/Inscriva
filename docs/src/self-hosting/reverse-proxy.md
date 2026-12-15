# Reverse proxy

The app speaks plain HTTP on port 3000. A reverse proxy in front of it
provides HTTPS and is the only thing exposed to the internet. Whichever proxy
you use, it must:

- **terminate TLS** for the domain in `APP_URL`;
- **forward to `127.0.0.1:3000`** (or `app:3000` from a container on the same
  Docker network);
- **send `X-Forwarded-For` and `X-Forwarded-Proto`**, so the app sees the
  client's address (for rate limiting and the audit log) and knows the request
  came in over HTTPS;
- **accept uploads up to `MAX_FILE_SIZE`** (100 MB by default);
- **not buffer live updates**: the app keeps a stream open per open event page
  (`/api/v1/events/*/stream`, server-sent events) and sends a heartbeat every
  25 seconds.

## Caddy

[Caddy](https://caddyserver.com) obtains and renews certificates by itself and
does all of the above by default. Install it on the server, then put this in
`/etc/caddy/Caddyfile`:

```txt
events.example.org {
	reverse_proxy 127.0.0.1:3000
}
```

Reload it with `systemctl reload caddy`. Ports 80 and 443 must be open for the
certificate to be issued.

## nginx

With a certificate from [Certbot](https://certbot.eff.org) or similar:

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name events.example.org;

    ssl_certificate     /etc/letsencrypt/live/events.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/events.example.org/privkey.pem;

    # Uploads: MAX_FILE_SIZE plus some room (nginx defaults to 1 MB)
    client_max_body_size 110m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name events.example.org;
    return 301 https://$host$request_uri;
}
```

Response buffering needs no setting: the app sends `X-Accel-Buffering: no` on
live-update streams, which turns it off for them.

## Other proxies

Traefik, HAProxy, a cloud load balancer or a platform such as Coolify work the
same way. Check the list at the top of this page against their settings; the
two that most often need changing are the upload size limit and buffering of
streamed responses.

## Trusted proxies (`TRUST_PROXY`)

The app reads the client's address from `X-Forwarded-For` only when the request
comes from a proxy it trusts; otherwise anyone could fake their address by
sending the header. By default it trusts proxies on loopback and private
networks, which covers a proxy on the same host and one in a Docker network.

If your proxy reaches the app from a public address (a load balancer elsewhere,
for example), set `TRUST_PROXY` to that address or subnet:

```ini
TRUST_PROXY=203.0.113.10
```

Don't set it to `true` unless every request passes through a proxy you
control: clients could then choose the address the app sees.

## Checking it works

- `https://events.example.org` shows the Inscriva start page with a valid
  certificate.
- `https://events.example.org/api/v1/health` answers `{"status":"ok",…}`.
- Open an event in two browser windows and change something in one: the other
  updates within a few seconds. If it only updates on reload, the proxy is
  buffering the live-update stream.
