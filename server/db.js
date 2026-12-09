import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const sslEnabled = ["1", "true", "yes"].includes(String(process.env.DB_SSL || "").toLowerCase());

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "condext",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "condext",
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 10000,
  queueLimit: 50,
  ...(sslEnabled ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false" } } : {}),
});
