import "dotenv/config";
import app from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);
const DATABASE = process.env.DB_NAME ?? "unknown";

const ENVIRONMENT = DATABASE.endsWith("_test")
  ? "TEST"
  : DATABASE.endsWith("_dev")
    ? "DEVELOPMENT"
    : "CUSTOM";

app.listen(PORT, () => {
  console.log("----------------------------------------");
  console.log(" QA CRUD LAB - BACKEND");
  console.log(` Environment : ${ENVIRONMENT}`);
  console.log(` Database    : ${DATABASE}`);
  console.log(` Port        : ${PORT}`);
  console.log("----------------------------------------");
  console.log(` API: http://localhost:${PORT}`);
});