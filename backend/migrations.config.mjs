import dotenv from "dotenv";

dotenv.config({
  path: process.env.DOTENV_CONFIG_PATH || ".env",
});

export default {
  "database-url-var": {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },

  "migrations-dir": "migrations",
  "migrations-table": "pgmigrations",
  "check-order": true,
};