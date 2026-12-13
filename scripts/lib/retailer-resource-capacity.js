const { setTimeout: sleep } = require("node:timers/promises");

const PROJECT_ORIGIN = "https://aftboxmrdgyhizicfsfu.supabase.co";
const SAMPLE_PERIOD_MS = 65000;
const MAXIMUM_IOPS = 250;
const MAXIMUM_BYTES_PER_SECOND = 5500000;
const DISK_COUNTERS = [
  "node_disk_reads_completed_total",
  "node_disk_writes_completed_total",
  "node_disk_read_bytes_total",
  "node_disk_written_bytes_total",
];

function pause(reason) {
  return { status: "DEFER", reason };
}

function sampleMetrics(content, capturedAt) {
  const disks = new Map();
  const cpu = new Map();
  const memory = new Map();
  for (const line of content.split(/\r?\n/)) {
    const match = /^([A-Za-z0-9_]+)(?:\{([^}]*)\})?\s+([\d.eE+\-]+)(?:\s+\d+)?$/.exec(line);
    if (!match) continue;
    const [, name, labels = "", value] = match;
    if (DISK_COUNTERS.includes(name) || name === "node_disk_io_now") {
      const device = /\bdevice="((?:nvme\d+n\d+|(?:xvd|sd|vd)[a-z]+))"/.exec(labels)?.[1];
      if (!device) continue;
      const metrics = disks.get(device) || new Map();
      if (metrics.has(name)) throw new Error("DUPLICATE_DISK_METRIC");
      metrics.set(name, Number(value));
      disks.set(device, metrics);
    } else if (name === "node_cpu_seconds_total") {
      const core = /\bcpu="(\d+)"/.exec(labels)?.[1];
      const mode = /\bmode="([a-z]+)"/.exec(labels)?.[1];
      if (!core || !mode || cpu.has(`${core}:${mode}`)) throw new Error("INVALID_CPU_METRIC");
      cpu.set(`${core}:${mode}`, Number(value));
    } else if (name === "node_memory_MemTotal_bytes" || name === "node_memory_MemAvailable_bytes") {
      if (memory.has(name)) throw new Error("DUPLICATE_MEMORY_METRIC");
      memory.set(name, Number(value));
    }
  }
  return { capturedAt, disks, cpu, memory };
}

function calculateCapacity(first, second) {
  const seconds = (second.capturedAt - first.capturedAt) / 1000;
  if (!(seconds >= 60 && seconds <= 120) || !first.disks.size || first.disks.size !== second.disks.size
      || !first.cpu.size || first.cpu.size !== second.cpu.size) return pause("RESOURCE_METRICS_SCOPE_UNKNOWN");
  let readWriteOps = 0, bytes = 0, queuedIo = 0, cpuTime = 0, ioWaitTime = 0;
  for (const [device, metrics] of first.disks) {
    const latest = second.disks.get(device);
    for (const [index, key] of DISK_COUNTERS.entries()) {
      const before = metrics.get(key), after = latest?.get(key);
      if (!Number.isFinite(before) || !Number.isFinite(after) || before < 0 || after < before) return pause("RESOURCE_DISK_COUNTER_DISCONTINUITY");
      if (index < 2) readWriteOps += after - before;
      else bytes += after - before;
    }
    const queued = latest?.get("node_disk_io_now");
    if (!Number.isFinite(queued) || queued < 0) return pause("RESOURCE_DISK_QUEUE_UNKNOWN");
    queuedIo += queued;
  }
  for (const [key, before] of first.cpu) {
    const after = second.cpu.get(key);
    if (!Number.isFinite(before) || !Number.isFinite(after) || before < 0 || after < before) return pause("RESOURCE_CPU_COUNTER_DISCONTINUITY");
    cpuTime += after - before;
    if (key.endsWith(":iowait")) ioWaitTime += after - before;
  }
  const totalMemory = second.memory.get("node_memory_MemTotal_bytes");
  const availableMemory = second.memory.get("node_memory_MemAvailable_bytes");
  if (!(cpuTime >= seconds * 0.8) || ![...second.cpu.keys()].some(key => key.endsWith(":iowait"))
      || !(totalMemory > 0) || !(availableMemory >= 0 && availableMemory <= totalMemory)) return pause("RESOURCE_METRICS_INCOMPLETE");
  const observed = {
    seconds, iops: readWriteOps / seconds, bytes_per_second: bytes / seconds,
    queued_device_operations: queuedIo, cpu_io_wait_ratio: ioWaitTime / cpuTime,
    available_memory_ratio: availableMemory / totalMemory,
  };
  const capacity = observed.iops < MAXIMUM_IOPS && observed.bytes_per_second < MAXIMUM_BYTES_PER_SECOND
    && queuedIo === 0 && observed.cpu_io_wait_ratio < 0.05 && observed.available_memory_ratio >= 0.2;
  return { status: capacity ? "PASS" : "DEFER", reason: capacity ? null : "RESOURCE_HEADROOM_LOW", ...observed };
}

// The existing worker uses one physical-capacity sample pair for the entire
// bounded batch. It collects no metrics when the approved queue is empty.
async function checkRetailerResourceCapacity(env, { fetchImpl = fetch, wait = sleep, now = Date.now } = {}) {
  try {
    if (new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin !== PROJECT_ORIGIN || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return pause("RESOURCE_PROJECT_BINDING_MISMATCH");
    }
    const headers = {
      Authorization: `Basic ${Buffer.from(`service_role:${env.SUPABASE_SERVICE_ROLE_KEY}`).toString("base64")}`,
      Accept: "text/plain",
      "Cache-Control": "no-cache",
    };
    async function capture() {
      const response = await fetchImpl(`${PROJECT_ORIGIN}/customer/v1/privileged/metrics`, {
        headers, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("RESOURCE_METRICS_HTTP_ERROR");
      return sampleMetrics(await response.text(), now());
    }
    const first = await capture();
    await wait(SAMPLE_PERIOD_MS);
    return calculateCapacity(first, await capture());
  } catch {
    return pause("RESOURCE_METRICS_UNAVAILABLE");
  }
}

module.exports = { checkRetailerResourceCapacity };
