export function throttle(
  cb: (value: number) => void,
  delay: number,
): (value: number) => void {
  let lastCall: number = 0;

  return (value: number): void => {
    const now: number = Date.now();

    if (now - lastCall >= delay) {
      lastCall = now;
      cb(value);
    }
  };
}
