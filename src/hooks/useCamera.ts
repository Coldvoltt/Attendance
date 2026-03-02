import { useEffect, useState } from 'react';
import { Camera } from 'react-native-vision-camera';

export function useCamera() {
  const [hasPermission, setHasPermission] = useState(false);
  const [device, setDevice] = useState<ReturnType<typeof Camera.getAvailableCameraDevices>[0] | null>(null);

  useEffect(() => {
    (async () => {
      const status = await Camera.requestCameraPermission();
      setHasPermission(status === 'granted');
    })();
  }, []);

  useEffect(() => {
    if (hasPermission) {
      const devices = Camera.getAvailableCameraDevices();
      const back = devices.find((d) => d.position === 'back');
      setDevice(back ?? devices[0] ?? null);
    }
  }, [hasPermission]);

  return { hasPermission, device };
}
