import express from "express";
import employeeRoutes from "./routes/employee.routes.js";
import healthRoutes from "./routes/health.routes.js";

const app = express();

app.use(express.json());
app.use("/api/health", healthRoutes);
app.use("/api/employees", employeeRoutes);

export default app;
