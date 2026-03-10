/**
 * Singleton bot state shared across API route calls
 * This maintains state between API calls within the same server process
 */

let _isRunning = false;
let _scanInterval: ReturnType<typeof setInterval> | null = null;

export const botState = {
  get isRunning() { return _isRunning; },
  set isRunning(val: boolean) { _isRunning = val; },
  get scanInterval() { return _scanInterval; },
  set scanInterval(val: ReturnType<typeof setInterval> | null) { _scanInterval = val; },
};
