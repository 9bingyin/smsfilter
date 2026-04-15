type LogLevel = "info" | "error";

type LogContext = Record<string, unknown>;

function write(level: LogLevel, message: string, context: LogContext = {}) {
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    message,
    ...context,
  });

  if (level === "error") {
    console.error(line);
    return;
  }

  console.log(line);
}

export const logger = {
  info(message: string, context?: LogContext) {
    write("info", message, context);
  },
  error(message: string, context?: LogContext) {
    write("error", message, context);
  },
};
