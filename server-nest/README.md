# NestJS backend

This workspace contains two independently started applications. The API serves HTTP requests and the standalone worker hosts background jobs as they are migrated. Both applications can start locally with Node.js 24.15 or later.

## Build

Run from `server-nest/`.

```sh
npm ci
npm run build
```

Use `npm run build:api` or `npm run build:worker` to build a single application.

## Run the API

```sh
npm run start:api
```

`GET http://localhost:5001/api/health` returns HTTP 200 and `{"status":"ok"}`. Set `PORT` to change the listening port. The health endpoint checks that the process is serving requests.

## Run the worker

```sh
npm run start:worker
```

The worker opens a standalone Nest application context and waits for a shutdown signal. Press Ctrl+C to close the context. The scaffold logs `Worker started` and `Worker stopped` so startup and shutdown are visible in the terminal.
