import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();
export const JWT_SECRET = process.env.JWT_SECRET || "condext-dev-secret";

export function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Login required" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Session expired, please login again" });
  }
}
