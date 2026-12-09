const { randomUUID } = require("node:crypto");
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

let app;
let store;
let adminCookie;
let lecturerCookie;
let expectedLecturer;

// Issue a real session cookie for a seeded user without contacting Google.
async function createSessionCookie(userId) {
  const fixtureApp = express();
  fixtureApp.use(session({
    secret: sessionSecret,
    store,
    resave: false,
    saveUninitialized: false,
  }));
  fixtureApp.post("/", (req, res) => {
    req.session.userId = userId.toString();
    res.sendStatus(204);
  });

  const response = await request(fixtureApp).post("/").expect(204);
  return response.headers["set-cookie"][0].split(";")[0];
}

beforeAll(async () => {
  await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 3000 });

  jest.doMock("../dist/src/config/index", () => ({
    MONGO_URI: mongoUri,
    SESSION_SECRET: sessionSecret,
    FRONTEND_URL: "http://localhost:5173",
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
  expectedLecturer = {
    _id: lecturer._id.toString(),
    displayName: "Dr. Lecturer User",
    email: "lecturer@example.test",
    profilePicture: "https://example.test/lecturer.png",
  };
  adminCookie = await createSessionCookie(admin._id);
  lecturerCookie = await createSessionCookie(lecturer._id);
}, 15000);

afterAll(async () => {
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

test("an admin receives the lecturers and the fields the module forms use", async () => {
  const response = await request(app)
    .get(route)
    .set("Cookie", adminCookie)
    .expect("Content-Type", /json/)
    .expect(200);

  expect(response.body).toEqual([expect.objectContaining(expectedLecturer)]);
});

test("a signed-out caller receives a 401", async () => {
  await request(app).get(route).expect(401, { error: "Not authorized, no session" });
});

test("a signed-in lecturer receives a 403", async () => {
  await request(app)
    .get(route)
    .set("Cookie", lecturerCookie)
    .expect(403, {
      message: "Forbidden: You do not have the required role",
      required: ["admin"],
      current: "lecturer",
    });
});
