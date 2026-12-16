// Subtle mobile haptic pulses using the Web Vibration API where supported.
export function haptic(kind = 'tap') {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (kind === 'tap') navigator.vibrate(10);
    else if (kind === 'good') navigator.vibrate(18);
    else if (kind === 'again') navigator.vibrate([12, 24, 12]);
    else if (kind === 'celebrate') navigator.vibrate([18, 35, 28]);
  } catch {
    // Ignore vibration errors in restricted browser contexts.
  }
}
