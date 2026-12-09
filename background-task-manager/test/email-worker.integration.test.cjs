const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { Queue, QueueEvents } = require("bullmq");
const { createEmailWorker } = require("../src/emailWorker");

test("the worker renders and delivers a MODULE_NOTIFYING job", { timeout: 15000 }, async () => {
  const options = {
    connection: {
      host: "127.0.0.1",
      port: Number(process.env.TEST_REDIS_PORT || 6380),
      connectTimeout: 2000,
      retryStrategy: () => null,
    },
    prefix: `taas-contract-${randomUUID()}`,
  };

  const queue = new Queue("email-queue", options);
  let queueReady = false;
  let events;
  let worker;

  try {
    await queue.waitUntilReady();
    queueReady = true;
    events = new QueueEvents("email-queue", options);
    await events.waitUntilReady();

    const messages = [];
    worker = createEmailWorker(options, "sender@example.test", async (message) => {
      messages.push(message);
    });
    const job = await queue.add("MODULE_NOTIFYING", {
      from: "TA Appointment System - CSE",
      recipients: ["lecturer@example.test"],
      params: {
        coordName: "Dr. Lecturer User",
        moduleName: "Software Engineering",
        moduleCode: "CS3052",
        semester: 5,
      },
    });

    await job.waitUntilFinished(events, 5000);

    assert.equal(messages.length, 1);
    const [message] = messages;
    assert.equal(message.from, '"TA Appointment System - CSE" <sender@example.test>');
    assert.deepEqual(message.to, ["lecturer@example.test"]);
    assert.equal(message.subject, "Please enter your TA requests for CS3052 - Software Engineering in semester 5");
    assert.match(message.html, /Dear Dr\. Lecturer User/);
    assert.match(message.html, /CS3052 - Software Engineering/);
  } finally {
    try {
      await Promise.all([worker?.close(), events?.close()]);
      if (queueReady) await queue.obliterate({ force: true });
    } finally {
      await queue.close();
    }
  }
});
