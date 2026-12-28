// Turns uneven frame times into an exact number of equal physics steps.
export function createLoop(stepSize, maxFrame = 0.1) {
  let left = 0;
  return {
    /** Runs the steps that are due; returns how far we are into the next one, 0..1. */
    advance(frameSeconds, doStep) {
      left += Math.min(Math.max(frameSeconds, 0), maxFrame);
      // The tiny margin stops rounding from delaying a step by a whole frame.
      while (left >= stepSize - 1e-9) { doStep(); left -= stepSize; }
      left = Math.max(0, left);
      return left / stepSize;
    },
    reset() { left = 0; },
  };
}
