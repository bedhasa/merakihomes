/** In-memory transports for tests: capture what would have been sent; optionally fail on demand. */
export function createMemoryTransports() {
  const sent = { email: [], push: [] };
  const failures = { email: 0, push: 0 };
  const invalid = new Set();
  const make = (channel) => ({
    name: `memory-${channel}`,
    async send(message) {
      if (failures[channel] > 0) {
        failures[channel] -= 1;
        throw new Error(`Simulated ${channel} failure.`);
      }
      if (channel === 'push') {
        const invalidTokens = message.tokens.filter((token) => invalid.has(token));
        const valid = message.tokens.filter((token) => !invalid.has(token));
        if (!valid.length) return { skipped: true, reason: 'No valid device tokens.', invalidTokens };
        sent.push.push({ ...message, tokens: valid });
        return { providerReference: `memory-${sent.push.length}`, invalidTokens };
      }
      sent.email.push(message);
      return { providerReference: `memory-${sent.email.length}` };
    },
  });
  return {
    email: make('email'),
    push: make('push'),
    sent,
    /** Make the next `count` sends on `channel` throw. */
    failNext(channel, count = 1) {
      failures[channel] = count;
    },
    /** Make FCM report `token` as unregistered. */
    invalidate(token) {
      invalid.add(token);
    },
  };
}
