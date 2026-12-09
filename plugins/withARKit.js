/**
 * Config plugin for TraceAR's native ARKit module.
 *
 * Runs during `expo prebuild` / EAS Build (it has no effect in Expo Go).
 * - Makes sure the camera usage string exists (ARKit needs the camera).
 * - Declares ARKit as an *optional* capability: we do NOT add `arkit` to
 *   UIRequiredDeviceCapabilities, so the app still installs on devices
 *   without world tracking and simply falls back to Free positioning mode.
 */
const { withInfoPlist } = require('expo/config-plugins');

const DEFAULT_CAMERA_TEXT =
  'TraceAR uses the camera to show your reference image over the paper you are drawing on.';

function withARKit(config, props = {}) {
  return withInfoPlist(config, (cfg) => {
    const plist = cfg.modResults;
    if (!plist.NSCameraUsageDescription) {
      plist.NSCameraUsageDescription = props.cameraPermission || DEFAULT_CAMERA_TEXT;
    }
    const caps = Array.isArray(plist.UIRequiredDeviceCapabilities)
      ? plist.UIRequiredDeviceCapabilities
      : [];
    plist.UIRequiredDeviceCapabilities = caps.filter((c) => c !== 'arkit');
    if (plist.UIRequiredDeviceCapabilities.length === 0) {
      delete plist.UIRequiredDeviceCapabilities;
    }
    // Keep the status bar out of the way in the full-screen tracing view.
    plist.UIViewControllerBasedStatusBarAppearance = true;
    return cfg;
  });
}

module.exports = withARKit;
