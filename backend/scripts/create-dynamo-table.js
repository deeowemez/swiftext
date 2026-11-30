// Creates the profiles table, for DynamoDB Local (set AWS_DYNAMO_ENDPOINT).
const { CreateTableCommand } = require("@aws-sdk/client-dynamodb");
const { client } = require("../db/dynamo");
const { PROFILE_TABLE } = require("../config");

client
  .send(
    new CreateTableCommand({
      TableName: PROFILE_TABLE,
      AttributeDefinitions: [
        { AttributeName: "userID", AttributeType: "S" },
        { AttributeName: "configID", AttributeType: "S" },
      ],
      KeySchema: [
        { AttributeName: "userID", KeyType: "HASH" },
        { AttributeName: "configID", KeyType: "RANGE" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    }),
  )
  .then(() => console.log(`Created table ${PROFILE_TABLE}`))
  .catch((err) => {
    if (err.name === "ResourceInUseException") {
      console.log(`Table ${PROFILE_TABLE} already exists`);
    } else {
      console.error(err.message);
      process.exitCode = 1;
    }
  });
