/**
 * Embedded Aedes MQTT Broker
 * Listens on port 1883. ESP32 publishes to:
 *   ecg/{patientId}/data
 *
 * On each message:
 *  1. Persist sample batch to MongoDB
 *  2. Push to connected WebSocket clients
 */

const aedes   = require('aedes');
const net     = require('net');
const EcgSample = require('./models/EcgSample');

let broker;

function start(app) {
  broker = aedes();

  // Simple auth — device must supply correct user/pass
  broker.authenticate = (client, username, password, callback) => {
    const valid =
      username === 'device' &&
      password?.toString() === (process.env.MQTT_DEVICE_SECRET || 'changeme');
    callback(null, valid);
  };

  broker.on('publish', async (packet, client) => {
    if (!client) return;   // internal broker publish, skip

    const topic = packet.topic;
    const match = topic.match(/^ecg\/([^/]+)\/data$/);
    if (!match) return;

    const patientId = match[1];

    let payload;
    try {
      payload = JSON.parse(packet.payload.toString());
    } catch {
      console.warn('[MQTT] Invalid JSON payload from', client.id);
      return;
    }

    const { samples, sampleRate = 250, deviceId } = payload;
    if (!Array.isArray(samples) || samples.length === 0) return;

    // Persist to MongoDB
    try {
      const docs = samples.map((value, i) => ({
        patientId,
        deviceId,
        timestamp: new Date(Date.now() - (samples.length - i) * (1000 / sampleRate)),
        value,
        sampleRate,
      }));
      await EcgSample.insertMany(docs, { ordered: false });
    } catch (err) {
      console.error('[MQTT] DB insert error:', err.message);
    }

    // Push to WebSocket subscribers
    const wsClients = app.locals.wsClients;
    if (wsClients?.has(patientId)) {
      const msg = JSON.stringify({ patientId, samples, sampleRate, ts: Date.now() });
      for (const ws of wsClients.get(patientId)) {
        if (ws.readyState === 1 /* OPEN */) ws.send(msg);
      }
    }
  });

  broker.on('client', c => console.log(`[MQTT] Device connected: ${c.id}`));
  broker.on('clientDisconnect', c => console.log(`[MQTT] Device disconnected: ${c.id}`));

  const mqttServer = net.createServer(broker.handle);
  const MQTT_PORT  = process.env.MQTT_PORT || 1883;
  mqttServer.listen(MQTT_PORT, () =>
    console.log(`[MQTT] Broker listening on :${MQTT_PORT}`)
  );
}

module.exports = { start };
