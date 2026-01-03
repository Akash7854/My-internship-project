

import dotenv from "dotenv";
import Influx from "influx";

dotenv.config();

const influx = new Influx.InfluxDB({
  host: process.env.INFLUX_HOST || "195.201.164.158",
  port: parseInt(process.env.INFLUX_PORT) || 9086,
  database: process.env.INFLUX_DB || "end_user_monitoring",
  username: process.env.INFLUX_USER || "",
  password: process.env.INFLUX_PASS || "",
  protocol: "http",
});

async function testConnection() {
  try {
    const dbs = await influx.getDatabaseNames();
    console.log(`✅ Connected to InfluxDB v1 | Databases: ${dbs.length}`);
  } catch (err) {
    console.error("❌ Could not connect to InfluxDB v1:", err.message);
  }
}

// Named Exports ✔
export { influx, testConnection };
