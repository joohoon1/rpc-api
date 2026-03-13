# rpc-api

A minimal gRPC service example in Node.js demonstrating unary and server-streaming RPC patterns.

## Project structure

```
rpc-api/
├── proto/
│   └── tasks.proto   # Service contract (Protocol Buffers)
└── src/
    ├── server.js     # gRPC server with in-memory store
    └── client.js     # Demo client
```

## Prerequisites

- Node.js 18+
- npm

## Setup

```bash
npm install
```

## Running

```bash
# Terminal 1 — start the server
npm run server

# Terminal 2 — run the demo client
npm run client
```

The server listens on port **5888**.

## Service definition

Defined in [`proto/tasks.proto`](proto/tasks.proto).

### TaskService

| Method | Type | Description |
|---|---|---|
| `CreateTask` | Unary | Create a new task |
| `GetTask` | Unary | Fetch a task by ID |
| `UpdateTask` | Unary | Update a task's status |
| `DeleteTask` | Unary | Delete a task by ID |
| `ListTasks` | Server-streaming | Stream all tasks |

### Task message

```protobuf
message Task {
  string id         = 1;
  string title      = 2;
  string status     = 3;  // "pending" | "done"
  string created_at = 4;
}
```

## RPC patterns

### Unary

A single request returns a single response — the standard request/response model.

```
Client ──── request ───► Server
Client ◄─── response ─── Server
```

### Server-streaming

The client sends one request and the server streams back multiple messages before closing the stream.

```
Client ──── request ────► Server
Client ◄─── task 1 ────── Server
Client ◄─── task 2 ────── Server
Client ◄─── task N ────── Server
Client ◄─── end ────────── Server
```

## Error handling

The server returns standard gRPC status codes:

| Scenario | Code |
|---|---|
| Task not found | `NOT_FOUND` (5) |
| Missing required field | `INVALID_ARGUMENT` (3) |
| Invalid status value | `INVALID_ARGUMENT` (3) |
