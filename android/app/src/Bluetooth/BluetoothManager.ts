import { BleManager, Device, Subscription } from "react-native-ble-plx";
import { Buffer } from "buffer";
import { SERVICE_UUID, CHAR_UUID } from "./uuids";

type MessageHandler = (message: string) => void;

class BluetoothManager {
  private manager: BleManager;
  private connectedDevice: Device | null = null;
  private notifySub: Subscription | null = null;

  constructor() {
    this.manager = new BleManager();
  }

  /* =========================
     SCAN (AIRelay-only)
     ========================= */
  startScan(onFound: (device: Device) => void) {
    console.log("Starting AIRelay scan...");

    this.manager.startDeviceScan(
      [SERVICE_UUID], // 🔒 Only devices exposing our service
      null,
      (error, device) => {
        if (error) {
          console.error("Scan error:", error);
          return;
        }

        if (device) {
          console.log("AIRelay device found:", device.name, device.id);
          onFound(device);
        }
      }
    );
  }

  stopScan() {
    this.manager.stopDeviceScan();
    console.log("Scan stopped");
  }

  /* =========================
     CONNECT + HANDSHAKE
     ========================= */
  async connect(device: Device) {
    try {
      this.stopScan();

      const connected = await device.connect();
      await connected.discoverAllServicesAndCharacteristics();

      this.connectedDevice = connected;

      console.log("Connected to device:", connected.name);

      // 🔐 App-level handshake
      await this.sendMessage(
        JSON.stringify({
          type: "HELLO",
          app: "AIRelay",
          version: "1.0",
          ts: Date.now()
        })
      );

      console.log("Handshake sent");
    } catch (err) {
      console.error("Connection failed:", err);
    }
  }

  /* =========================
     SEND MESSAGE
     ========================= */
  async sendMessage(message: string) {
    if (!this.connectedDevice) {
      console.warn("No connected device");
      return;
    }

    try {
      const base64 = Buffer.from(message, "utf-8").toString("base64");

      await this.connectedDevice.writeCharacteristicWithResponseForService(
        SERVICE_UUID,
        CHAR_UUID,
        base64
      );

      console.log("Sent message:", message);
    } catch (err) {
      console.error("Send failed:", err);
    }
  }

  /* =========================
     RECEIVE MESSAGE
     ========================= */
  async startListening(onMessage: MessageHandler) {
    if (!this.connectedDevice) {
      console.warn("No connected device");
      return;
    }

    this.notifySub =
      this.connectedDevice.monitorCharacteristicForService(
        SERVICE_UUID,
        CHAR_UUID,
        (error, characteristic) => {
          if (error) {
            console.error("Receive error:", error);
            return;
          }

          if (characteristic?.value) {
            const decoded = Buffer.from(
              characteristic.value,
              "base64"
            ).toString("utf-8");

            console.log("Received:", decoded);
            onMessage(decoded);
          }
        }
      );
  }

  /* =========================
     DISCONNECT
     ========================= */
  async disconnect() {
    try {
      if (this.notifySub) {
        this.notifySub.remove();
        this.notifySub = null;
      }

      if (this.connectedDevice) {
        await this.connectedDevice.cancelConnection();
        this.connectedDevice = null;
      }

      console.log("Disconnected");
    } catch (err) {
      console.error("Disconnect error:", err);
    }
  }
}

export const bluetoothManager = new BluetoothManager();
