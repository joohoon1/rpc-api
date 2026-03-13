const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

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

// ── Create stub (client) ──────────────────────────────────────────────────────
const client = new tasks.TaskService(
  "localhost:5888",
  grpc.credentials.createInsecure()
);

// ── Helpers ───────────────────────────────────────────────────────────────────

// Wraps a unary RPC call in a Promise
function call(method, request) {
  return new Promise((resolve, reject) =>
    client[method](request, (err, response) =>
      err ? reject(err) : resolve(response)
    )
  );
}

// Collects all items from a server-streaming RPC into an array
function stream(method, request) {
  return new Promise((resolve, reject) => {
    const items = [];
    const s = client[method](request);
    s.on("data", (item) => items.push(item));
    s.on("error", reject);
    s.on("end", () => resolve(items));
  });
}

function log(label, data) {
  console.log(`\n── ${label} ──`);
  console.log(JSON.stringify(data, null, 2));
}

// ── Demo workflow ─────────────────────────────────────────────────────────────
async function main() {
  // 1. Create two tasks
  const task1 = await call("createTask", { title: "Buy groceries" });
  log("CreateTask", task1);

  const task2 = await call("createTask", { title: "Write unit tests" });
  log("CreateTask", task2);

  // 2. Fetch a single task by ID
  const fetched = await call("getTask", { id: task1.id });
  log("GetTask", fetched);

  // 3. Mark first task as done
  const updated = await call("updateTask", { id: task1.id, status: "done" });
  log("UpdateTask", updated);

  // 4. Stream all tasks from the server
  const all = await stream("listTasks", {});
  log("ListTasks (streamed)", all);

  // 5. Delete the second task
  const deleted = await call("deleteTask", { id: task2.id });
  log("DeleteTask", deleted);

  // 6. Stream again — should only contain task1 now
  const remaining = await stream("listTasks", {});
  log("ListTasks after delete", remaining);

  // 7. Attempt to fetch a deleted task (expect NOT_FOUND)
  try {
    await call("getTask", { id: task2.id });
  } catch (err) {
    log("GetTask (deleted — expected error)", { code: err.code, message: err.message });
  }

  console.log("\nDone.");
  client.close();
}

main().catch((err) => {
  console.error("Fatal:", err.message);
  client.close();
  process.exit(1);
});
