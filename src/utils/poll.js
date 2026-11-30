/**
 * Create a restartable interval poller.
 * @param {() => void} callback
 * @param {number} intervalMs
 * @param {{ shouldSkip?: () => boolean }} [options]
 */
export function createPoller(callback, intervalMs, options = {}) {
  let timer = null

  const stop = () => {
    if (timer != null) {
      clearInterval(timer)
      timer = null
    }
  }

  const start = () => {
    stop()
    timer = setInterval(() => {
      if (options.shouldSkip?.()) {
        return
      }
      callback()
    }, intervalMs)
  }

  return {
    start,
    stop,
    restart: start,
  }
}
