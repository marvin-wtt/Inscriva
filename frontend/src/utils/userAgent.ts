import Bowser from 'bowser';

export interface DeviceInfo {
  browser: string | undefined;
  os: string | undefined;
  platform: 'mobile' | 'tablet' | 'desktop' | undefined;
}

export function parseUserAgent(userAgent: string): DeviceInfo {
  const parser = Bowser.getParser(userAgent);
  const platform = parser.getPlatformType();

  return {
    browser: parser.getBrowserName() || undefined,
    os: parser.getOSName() || undefined,
    platform:
      platform === 'mobile' || platform === 'tablet' || platform === 'desktop'
        ? platform
        : undefined,
  };
}

/** "Chrome · Windows": a default name for something made on this device. */
export function currentDeviceName(fallback: string): string {
  const { browser, os } = parseUserAgent(navigator.userAgent);

  return [browser, os].filter(Boolean).join(' · ') || fallback;
}
