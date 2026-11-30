const { DynamoDBClient, DescribeTableCommand } = require("@aws-sdk/client-dynamodb");
const {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} = require("@aws-sdk/lib-dynamodb");
const { z } = require("zod");
const { PROFILE_TABLE } = require("../config");

// Credentials come from the default AWS chain (env, shared config, instance role).
const client = new DynamoDBClient({
  region: process.env.AWS_REGION,
  ...(process.env.AWS_DYNAMO_ENDPOINT ? { endpoint: process.env.AWS_DYNAMO_ENDPOINT } : {}),
});
const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

const MAX_PROFILES = 15;
const FONTS = ["serif", "sans-serif", "monospace"];
const LISTS = ["", "bullet", "ordered", "check"];
const ALIGNS = ["left", "center", "right", "justify"];
const SIZES = ["small", "normal", "large", "huge"];
const HEX = /^#[0-9a-fA-F]{6}$/;

const hex = z
  .string()
  .regex(HEX, "must be a #rrggbb colour")
  .transform((s) => s.toLowerCase());

const profileSchema = z.object({
  configID: z.string().min(1).max(80),
  label: z.string().max(40).default(""),
  configColor: hex,
  color: hex,
  background: z.union([hex, z.literal("")]),
  font: z.enum(FONTS),
  bold: z.boolean(),
  italic: z.boolean(),
  underline: z.boolean(),
  strike: z.boolean(),
  header: z.number().int().min(0).max(6),
  list: z.enum(LISTS),
  indent: z.number().int().min(0).max(5),
  align: z.enum(ALIGNS),
  size: z.enum(SIZES),
});

// Unknown keys (userID among them) are stripped by zod, so the body can't pick the owner.
const saveProfilesSchema = z.object({
  profiles: z
    .array(profileSchema)
    .max(MAX_PROFILES, `at most ${MAX_PROFILES} profiles`)
    .superRefine((profiles, ctx) => {
      const seen = new Set();
      for (const p of profiles) {
        if (seen.has(p.configID)) {
          ctx.addIssue({ code: "custom", message: `duplicate configID "${p.configID}"` });
          return;
        }
        seen.add(p.configID);
      }
    }),
});

const base = {
  background: "",
  color: "#000000",
  font: "serif",
  strike: false,
  align: "left",
};
const DEFAULT_PROFILES = [
  { ...base, configID: "default-1", label: "Heading", configColor: "#91f3d4", bold: false, italic: true, underline: false, header: 1, list: "", indent: 0, size: "huge" },
  { ...base, configID: "default-2", label: "Subheading", configColor: "#f8ff8f", bold: false, italic: false, underline: true, header: 2, list: "check", indent: 1, size: "large" },
  { ...base, configID: "default-3", label: "Key point", configColor: "#f3ad91", bold: true, italic: false, underline: false, header: 3, list: "", indent: 2, size: "small" },
];

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const intIn = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
const bool = (value) => value === true || value === "true";
const colour = (value, fallback) =>
  typeof value === "string" && HEX.test(value) ? value.toLowerCase() : fallback;

// Turns a stored item (possibly written by the old low-level code, with numbers as
// strings and no label) into a Profile.
const normalizeProfile = (item) => ({
  configID: String(item.configID),
  label: typeof item.label === "string" ? item.label.slice(0, 40) : "",
  configColor: colour(item.configColor, "#ffff00"),
  color: colour(item.color, "#000000"),
  background: colour(item.background, ""),
  font: pick(item.font, FONTS, "serif"),
  bold: bool(item.bold),
  italic: bool(item.italic),
  underline: bool(item.underline),
  strike: bool(item.strike),
  header: intIn(item.header, 0, 6, 0),
  list: pick(item.list, LISTS, ""),
  indent: intIn(item.indent, 0, 5, 0),
  align: pick(item.align, ALIGNS, "left"),
  size: pick(item.size, SIZES, "normal"),
});

const queryItems = async (userID) => {
  const items = [];
  let ExclusiveStartKey;
  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: PROFILE_TABLE,
        KeyConditionExpression: "userID = :u",
        ExpressionAttributeValues: { ":u": userID },
        ExclusiveStartKey,
      }),
    );
    items.push(...(res.Items || []));
    ExclusiveStartKey = res.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
};

const sortItems = (items) =>
  [...items].sort((a, b) => {
    const oa = Number.isFinite(Number(a.order)) ? Number(a.order) : Infinity;
    const ob = Number.isFinite(Number(b.order)) ? Number(b.order) : Infinity;
    if (oa !== ob) return oa - ob;
    return String(a.configID).localeCompare(String(b.configID));
  });

const listProfiles = async (userID) => sortItems(await queryItems(userID)).map(normalizeProfile);

// Writes the defaults only if the user has no profiles. Safe to call concurrently: the
// conditional puts make a second seeder's transaction fail, and it then reads what exists.
const ensureProfiles = async (userID) => {
  const existing = await listProfiles(userID);
  if (existing.length) return existing;
  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: DEFAULT_PROFILES.map((p, order) => ({
          Put: {
            TableName: PROFILE_TABLE,
            Item: { ...p, userID, order },
            ConditionExpression: "attribute_not_exists(configID)",
          },
        })),
      }),
    );
  } catch (err) {
    if (err.name !== "TransactionCanceledException") throw err;
    const now = await listProfiles(userID);
    if (now.length) return now;
    throw err;
  }
  return DEFAULT_PROFILES.map((p) => ({ ...p }));
};

// Replaces the user's profiles atomically: put every given profile, delete the rest.
const saveProfiles = async (userID, profiles) => {
  const keep = new Set(profiles.map((p) => p.configID));
  const existing = await queryItems(userID);
  const TransactItems = [
    ...profiles.map((p, order) => ({
      Put: { TableName: PROFILE_TABLE, Item: { ...p, userID, order } },
    })),
    ...existing
      .filter((item) => !keep.has(item.configID))
      .map((item) => ({
        Delete: { TableName: PROFILE_TABLE, Key: { userID, configID: item.configID } },
      })),
  ];
  if (TransactItems.length > 100) {
    throw new Error("Too many profile changes for one transaction");
  }
  if (TransactItems.length) {
    await ddb.send(new TransactWriteCommand({ TransactItems }));
  }
  return profiles;
};

const describeTable = () => client.send(new DescribeTableCommand({ TableName: PROFILE_TABLE }));

module.exports = {
  client,
  ddb,
  MAX_PROFILES,
  DEFAULT_PROFILES,
  saveProfilesSchema,
  normalizeProfile,
  listProfiles,
  ensureProfiles,
  saveProfiles,
  describeTable,
};
