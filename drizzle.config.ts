import { defineConfig } from "drizzle-kit";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run drizzle commands");
}

const parsedConnection = new URL(connectionString);
const isTiDbCloud = /tidbcloud\.com/i.test(connectionString);

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: isTiDbCloud
    ? {
        host: parsedConnection.hostname,
        port: Number(parsedConnection.port || 3306),
        user: decodeURIComponent(parsedConnection.username),
        password: decodeURIComponent(parsedConnection.password),
        database: parsedConnection.pathname.replace(/^\//, ""),
        ssl: { rejectUnauthorized: true },
      }
    : { url: connectionString },
});
