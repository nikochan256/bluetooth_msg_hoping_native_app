import BlePeripheral from 'react-native-ble-peripheral';
import { SERVICE_UUID } from './uuids';

export async function startAdvertising() {
  await BlePeripheral.addService(SERVICE_UUID, true);
  await BlePeripheral.start();
  console.log('AIRelay advertising started');
}
