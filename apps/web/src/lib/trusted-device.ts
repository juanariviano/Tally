export const TRUSTED_DEVICE_KEY = "tally-trusted-device";

export function isTrustedDevice(): boolean {
  try {
    return localStorage.getItem(TRUSTED_DEVICE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setTrustedDevice(trusted: boolean): void {
  if (trusted) localStorage.setItem(TRUSTED_DEVICE_KEY, "1");
  else localStorage.removeItem(TRUSTED_DEVICE_KEY);
}
