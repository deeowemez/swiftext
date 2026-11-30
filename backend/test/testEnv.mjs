import os from "os";
import path from "path";

// Matches the container in the README/test instructions; override with TEST_DATABASE_URL.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || "postgres://postgres:test@127.0.0.1:55432/postgres";

export const applyTestEnv = () => {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.STORAGE_PATH ||= path.join(os.tmpdir(), `swiftext-test-${process.pid}`);
  process.env.AWS_REGION = "us-east-1";
  process.env.AWS_ACCESS_KEY_ID = "test";
  process.env.AWS_SECRET_ACCESS_KEY = "test";
  delete process.env.AWS_DYNAMO_ENDPOINT;
  process.env.CORS_ORIGINS = "http://localhost:5173";
};
