export function requireEnv(name: "MONGO_URI" | "SESSION_SECRET"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to start the API`);
  return value;
}
