import { useCallback, useMemo, useRef, useState } from 'react';

import {
  NativeARTraceViewRef,
  getNativeARTraceView,
  isARKitAvailable,
  isARKitModuleInstalled,
} from '@/modules/ar';
import { ARStatusEvent, ARTrackingStatus } from '@/types';

export type ARAvailability =
  /** Running in Expo Go (or Android): native ARKit code is not in this build. */
  | 'needs-dev-build'
  /** Native module present but this iPhone cannot do world tracking. */
  | 'unsupported-device'
  | 'available';

/**
 * Anchored (ARKit) mode state: availability, tracking status, placement and
 * imperative commands on the native view.
 */
export function useARSession() {
  const ref = useRef<NativeARTraceViewRef>(null);
  const availability: ARAvailability = useMemo(() => {
    if (!isARKitModuleInstalled()) return 'needs-dev-build';
    return isARKitAvailable() ? 'available' : 'unsupported-device';
  }, []);
  const NativeView = useMemo(() => (availability === 'available' ? getNativeARTraceView() : null), [availability]);

  const [status, setStatus] = useState<ARTrackingStatus>(
    availability === 'available' ? 'initializing' : 'unsupported',
  );
  const [message, setMessage] = useState<string>('');
  const [placed, setPlaced] = useState(false);

  const onStatusChange = useCallback((e: { nativeEvent: ARStatusEvent }) => {
    setStatus(e.nativeEvent.status);
    setMessage(e.nativeEvent.message);
  }, []);

  const onPlacementChange = useCallback((e: { nativeEvent: { placed: boolean } }) => {
    setPlaced(e.nativeEvent.placed);
  }, []);

  const place = useCallback(async () => (await ref.current?.placeAtCenter()) ?? false, []);
  const reset = useCallback(async () => {
    await ref.current?.resetPlacement();
  }, []);
  const restart = useCallback(async () => {
    await ref.current?.restartSession();
  }, []);
  const snapshot = useCallback(async () => (ref.current ? ref.current.takeSnapshot() : null), []);

  return {
    ref,
    NativeView,
    availability,
    status,
    message,
    placed,
    onStatusChange,
    onPlacementChange,
    place,
    reset,
    restart,
    snapshot,
  };
}
