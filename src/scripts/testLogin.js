import { connectDatabase } from "../db.js";
import { UserPreference } from "../models/UserPreference.js";
import { runOneUserBooking } from "../services/bookingService.js";

const netId = process.argv[2];

if (!netId) {
  console.error("Usage: npm run test-login -- <netId>");
  process.exit(1);
}

const run = async () => {
  await connectDatabase();
  const preference = await UserPreference.findOne({ netId: netId.toLowerCase() });
  if (!preference) {
    throw new Error("Preference not found.");
  }

  const result = await runOneUserBooking(preference, { headed: true, loginOnly: false });
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
