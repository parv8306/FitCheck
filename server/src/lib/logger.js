const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const MIN = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function write(level, message, meta = {}) {
  if (LEVELS[level] < MIN) return;
  const line = JSON.stringify({
    level,
    msg: message,
    ...meta,
    ts: new Date().toISOString(),
  });
  if (level === "error") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (msg, meta) => write("debug", msg, meta),
  info: (msg, meta) => write("info", msg, meta),
  warn: (msg, meta) => write("warn", msg, meta),
  error: (msg, meta) => write("error", msg, meta),
};
