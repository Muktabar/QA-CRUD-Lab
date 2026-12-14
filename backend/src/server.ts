import "dotenv/config";
import app from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  console.log(`QA CRUD Lab API running at http://localhost:${PORT}`);
});
