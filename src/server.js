const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");
const { randomUUID } = require("crypto");

// ── Load proto ────────────────────────────────────────────────────────────────
const PROTO_PATH = path.join(__dirname, "../proto/tasks.proto");
const packageDef = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const { tasks } = grpc.loadPackageDefinition(packageDef);

// ── In-memory store ───────────────────────────────────────────────────────────
const db = new Map();

function now() {
  return new Date().toISOString();
}

// ── RPC handlers ──────────────────────────────────────────────────────────────

function createTask(call, callback) {
  const { title } = call.request;
  if (!title) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, message: "title is required" });
  }
  const task = { id: randomUUID(), title, status: "pending", created_at: now() };
  db.set(task.id, task);
  console.log(`[CreateTask] ${task.id} — "${task.title}"`);
  callback(null, task);
}

function getTask(call, callback) {
  const task = db.get(call.request.id);
  if (!task) {
    return callback({ code: grpc.status.NOT_FOUND, message: "task not found" });
  }
  console.log(`[GetTask] ${task.id}`);
  callback(null, task);
}

function updateTask(call, callback) {
  const task = db.get(call.request.id);
  if (!task) {
    return callback({ code: grpc.status.NOT_FOUND, message: "task not found" });
  }
  const validStatuses = ["pending", "done"];
  if (!validStatuses.includes(call.request.status)) {
    return callback({
      code: grpc.status.INVALID_ARGUMENT,
      message: `status must be one of: ${validStatuses.join(", ")}`,
    });
  }
  task.status = call.request.status;
  db.set(task.id, task);
  console.log(`[UpdateTask] ${task.id} → status="${task.status}"`);
  callback(null, task);
}

function deleteTask(call, callback) {
  const exists = db.has(call.request.id);
  if (!exists) {
    return callback({ code: grpc.status.NOT_FOUND, message: "task not found" });
  }
  db.delete(call.request.id);
  console.log(`[DeleteTask] ${call.request.id}`);
  callback(null, { success: true });
}

// Server-streaming: sends every task one by one then ends the stream
function listTasks(call) {
  console.log(`[ListTasks] streaming ${db.size} task(s)`);
  for (const task of db.values()) {
    call.write(task);
  }
  call.end();
}

// ── Server bootstrap ──────────────────────────────────────────────────────────
const server = new grpc.Server();

server.addService(tasks.TaskService.service, {
  createTask,
  getTask,
  updateTask,
  deleteTask,
  listTasks,
});

const ADDRESS = "0.0.0.0:5888";
server.bindAsync(ADDRESS, grpc.ServerCredentials.createInsecure(), (err, port) => {
  if (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
  console.log(`gRPC TaskService listening on port ${port}`);
});
