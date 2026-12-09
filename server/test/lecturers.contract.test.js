const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { resolve } = require("node:path");
const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const mongoose = require("mongoose");
const request = require("supertest");

jest.mock("../dist/src/services/emailService", () => ({ EmailService: {} }));
jest.mock("../dist/src/services/driveService", () => ({}));
jest.mock("../dist/src/utils/encryption", () => ({}));

const route = "/api/user-management/lecturers";
const mongoUri = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27018";
const dbName = `taas_contract_${randomUUID().replaceAll("-", "")}`;
const sessionSecret = "lecturer-contract-test-secret";
const frontendOrigin = "http://localhost:5173";
const includeNest = process.env.TEST_NEST_LECTURERS === "1";

let app;
let store;
let adminCookie;
let lecturerCookie;
let expectedLecturer;
let nestProcess;
let nestClosed;
let nestUrl;

// Issue a real session cookie for a seeded user without contacting Google.
async function createSessionCookie(userId, selectedRole) {
  const fixtureApp = express();
  fixtureApp.use(session({
    secret: sessionSecret,
    store,
    resave: false,
    saveUninitialized: false,
  }));
  fixtureApp.post("/", (req, res) => {
    req.session.userId = userId.toString();
    req.session.role = selectedRole;
    res.sendStatus(204);
  });

  const response = await request(fixtureApp).post("/").expect(204);
  return response.headers["set-cookie"][0].split(";")[0];
}

async function startNestApi() {
  const workspace = resolve(__dirname, "../../server-nest");
  const fixtureUri = mongoUri.replace(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(?:\/[^?]*)?/, `$1/${dbName}`);
  nestProcess = spawn(process.execPath, ["dist/api/apps/api/src/main.js"], {
    cwd: workspace,
    env: {
      ...process.env,
      NODE_ENV: "test",
      MONGO_URI: fixtureUri,
      SESSION_SECRET: sessionSecret,
      FRONTEND_URL: frontendOrigin,
      PORT: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  nestClosed = new Promise((done) => nestProcess.once("close", done));

  let output = "";
  let timeout;
  try {
    return await new Promise((ready, reject) => {
      timeout = setTimeout(() => reject(new Error(`Nest API startup timed out.\n${output}`)), 10000);
      nestProcess.once("error", reject);
      nestProcess.once("close", (code) => reject(new Error(`Nest API exited with code ${code}.\n${output}`)));
      nestProcess.stderr.on("data", (data) => { output += data; });
      nestProcess.stdout.on("data", (data) => {
        output += data;
        const port = output.match(/API listening on port (\d+)/)?.[1];
        if (port) ready(`http://127.0.0.1:${port}`);
      });
    });
  } finally {
    clearTimeout(timeout);
  }
}

beforeAll(async () => {
  await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 3000 });

  jest.doMock("../dist/src/config/index", () => ({
    MONGO_URI: mongoUri,
    SESSION_SECRET: sessionSecret,
    FRONTEND_URL: frontendOrigin,
  }));
  const createStore = MongoStore.create;
  const storeFactory = jest.spyOn(MongoStore, "create").mockImplementation((options) => {
    store = createStore({ ...options, dbName });
    return store;
  });
  try {
    app = require("../dist/src/app");
  } finally {
    storeFactory.mockRestore();
  }

  const User = require("../dist/src/models/User");
  const UserGroup = require("../dist/src/models/UserGroup");
  const [adminGroup, lecturerGroup] = await UserGroup.create([
    { name: "Admins", groupType: "admin" },
    { name: "Lecturers", groupType: "lecturer" },
  ]);
  const [admin, lecturer] = await User.create([
    { name: "Admin User", email: "admin@example.test", role: "admin", userGroup: adminGroup._id },
    {
      name: "Lecturer User",
      displayName: "Dr. Lecturer User",
      email: "lecturer@example.test",
      profilePicture: "https://example.test/lecturer.png",
      role: "lecturer",
      userGroup: lecturerGroup._id,
    },
  ]);
  expectedLecturer = JSON.parse(JSON.stringify(lecturer));
  adminCookie = await createSessionCookie(admin._id, "admin");
  // Authorization must follow the user's current database role even if the session's role is stale.
  lecturerCookie = await createSessionCookie(lecturer._id, "admin");
  if (includeNest) nestUrl = await startNestApi();
}, 15000);

afterAll(async () => {
  if (nestProcess?.exitCode === null) nestProcess.kill();
  await nestClosed;

  try {
    await store?.close();
  } finally {
    try {
      if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  }
});

const backends = [["Express", () => app]];
if (includeNest) backends.push(["NestJS", () => nestUrl]);

describe.each(backends)("%s lecturers contract", (_name, target) => {
  test("an admin receives the lecturers and the fields the module forms use", async () => {
    const response = await request(target())
      .get(route)
      .set("Cookie", adminCookie)
      .set("Origin", frontendOrigin)
      .expect("Access-Control-Allow-Origin", frontendOrigin)
      .expect("Access-Control-Allow-Credentials", "true")
      .expect("Content-Type", /json/)
      .expect(200);

    expect(response.body).toEqual([expectedLecturer]);
  });

  test("a signed-out caller receives a 401", async () => {
    await request(target()).get(route).expect(401, { error: "Not authorized, no session" });
  });

  test("a signed-in lecturer receives a 403", async () => {
    await request(target())
      .get(route)
      .set("Cookie", lecturerCookie)
      .expect(403, {
        message: "Forbidden: You do not have the required role",
        required: ["admin"],
        current: "lecturer",
      });
  });
});
