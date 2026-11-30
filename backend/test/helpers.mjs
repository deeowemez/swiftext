import fs from "fs/promises";
import path from "path";
import { createRequire } from "module";

// Project code is CommonJS: load it (and the AWS SDK classes) through Node's own require
// so tests and app share one module instance.
const require = createRequire(import.meta.url);

export const pool = require("../db/psql");
export const config = require("../config");
export const dynamo = require("../db/dynamo");
const { createApp } = require("../app");
const { mockClient } = require("aws-sdk-client-mock");
const { QueryCommand, TransactWriteCommand } = require("@aws-sdk/lib-dynamodb");
const { DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
const { PDFDocument } = require("pdf-lib");

export const token = (name) => `token-${name}`;
export const auth = (name) => ({ Authorization: `Bearer ${token(name)}` });
export const uidOf = (name) => `uid-${name}`;

// Stands in for Firebase: "token-<name>" is valid for uid "uid-<name>".
export const fakeVerifyIdToken = async (t) => {
  const m = /^token-([A-Za-z0-9]+)$/.exec(t);
  if (!m) throw new Error("invalid token");
  return { uid: uidOf(m[1]), email: `${m[1]}@example.com`, name: m[1] };
};

export const makePdf = async (pages = 2) => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return Buffer.from(await doc.save());
};

// Stands in for LibreOffice: writes a 3-page PDF where the real converter would.
export const fakeConvert = async (input, outDir) => {
  const out = path.join(outDir, `${path.parse(input).name}.pdf`);
  await fs.writeFile(out, await makePdf(3));
  fakeConvert.calls.push(input);
  return out;
};
fakeConvert.calls = [];

export const makeApp = (opts = {}) =>
  createApp({
    verifyIdToken: fakeVerifyIdToken,
    convertToPdf: fakeConvert,
    rateLimits: false,
    ...opts,
  });

export const resetDb = () =>
  pool.query("TRUNCATE users, files, highlights RESTART IDENTITY CASCADE");

export const createUserRow = (name) =>
  pool.query("INSERT INTO users (userid, username, email) VALUES ($1, $2, $3)", [
    uidOf(name),
    name,
    `${name}@example.com`,
  ]);

// An in-memory HighlightColorProfiles table behind the DocumentClient.
export const mockDynamo = ({ delayMs = 0 } = {}) => {
  const table = new Map();
  const key = (u, c) => `${u}\u0000${c}`;
  const sleep = () => new Promise((r) => setTimeout(r, delayMs));
  const ddbMock = mockClient(dynamo.ddb);
  const clientMock = mockClient(dynamo.client);

  ddbMock.on(QueryCommand).callsFake(async (input) => {
    const u = input.ExpressionAttributeValues[":u"];
    const Items = [...table.values()].filter((i) => i.userID === u).map((i) => ({ ...i }));
    return { Items };
  });
  ddbMock.on(TransactWriteCommand).callsFake(async (input) => {
    await sleep();
    for (const op of input.TransactItems) {
      if (op.Put?.ConditionExpression === "attribute_not_exists(configID)") {
        if (table.has(key(op.Put.Item.userID, op.Put.Item.configID))) {
          const err = new Error("Transaction cancelled");
          err.name = "TransactionCanceledException";
          throw err;
        }
      }
    }
    for (const op of input.TransactItems) {
      if (op.Put) table.set(key(op.Put.Item.userID, op.Put.Item.configID), { ...op.Put.Item });
      if (op.Delete) table.delete(key(op.Delete.Key.userID, op.Delete.Key.configID));
    }
    return {};
  });
  clientMock.on(DescribeTableCommand).resolves({ Table: { TableStatus: "ACTIVE" } });

  const itemsOf = (u) => [...table.values()].filter((i) => i.userID === u);
  const restore = () => {
    ddbMock.restore();
    clientMock.restore();
  };
  return { table, itemsOf, ddbMock, clientMock, restore, put: (item) => table.set(key(item.userID, item.configID), item) };
};

export const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
export const PNG_1PX_RED =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";

export const { HttpError } = require("../lib/httpError");
