export const ENV = {
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get sessionSecret() {
    return process.env.SESSION_SECRET ?? "";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
