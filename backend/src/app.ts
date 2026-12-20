import express from "express";
import employeeRoutes from "./routes/employee.routes.js";
import healthRoutes from "./routes/health.routes.js";

const app = express();

app.disable("x-powered-by");

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.use(express.json({ limit: "25kb" }));

const apiReadOnly = process.env.API_READ_ONLY === "true";

app.use("/api/employees", (req, res, next) => {
  if (apiReadOnly && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    res.status(405).json({
      error: "This API environment is read-only.",
    });
    return;
  }
  next();
});
app.use("/api/health", healthRoutes);
app.use("/api/employees", employeeRoutes);

export default app;
