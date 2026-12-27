// How much work something is, in milliseconds of processor time. A clock on the wall would also count the time this
// process waits for its turn while other test files run beside it.
export function workMs(run) {
  const from = process.cpuUsage();
  run();
  const { user, system } = process.cpuUsage(from);
  return (user + system) / 1000;
}
