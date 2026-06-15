# API quick reference

Base URL: `http://localhost:5000/api`

## Auth

### Register

`POST /auth/register`

```json
{
  "firstName": "Anna",
  "lastName": "Ivanova",
  "email": "anna@example.com",
  "password": "12345678"
}
```

### Login

`POST /auth/login`

```json
{
  "email": "anna@example.com",
  "password": "12345678"
}
```

Use the returned token in protected requests:

`Authorization: Bearer YOUR_TOKEN`

## User routes

- `GET /auth/me`
- `GET /homes`
- `POST /homes`
- `GET /homes/:id/dashboard`
- `PATCH /homes/:id`
- `DELETE /homes/:id`
- `GET /rooms?homeId=1`
- `POST /rooms`
- `PATCH /rooms/:id`
- `DELETE /rooms/:id`
- `GET /sensors?homeId=1`
- `GET /sensors/types`
- `POST /sensors`
- `GET /sensors/:id/readings`
- `PATCH /sensors/:id`
- `DELETE /sensors/:id`
- `GET /devices?homeId=1`
- `GET /devices/types`
- `POST /devices`
- `PATCH /devices/:id`
- `PATCH /devices/:id/status`
- `DELETE /devices/:id`
- `GET /events?homeId=1`
- `PATCH /events/:id/read`

## Admin routes

Admin routes require an admin token.

- `GET /admin/stats`
- `GET /admin/users`
- `PATCH /admin/users/:id/status`
- `GET /admin/homes`
- `GET /admin/sensor-types`
- `POST /admin/sensor-types`
- `PATCH /admin/sensor-types/:id`
- `GET /admin/device-types`
- `POST /admin/device-types`
- `PATCH /admin/device-types/:id`
- `GET /admin/audit-logs`

## Realtime

Socket.IO server is attached to the same port.

Frontend listens to:

```js
socket.on("sensor:update", (payload) => {
  console.log(payload);
});
```
