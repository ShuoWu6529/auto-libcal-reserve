import { connectDatabase } from "../db.js";
import { runScheduledBookings } from "../services/bookingService.js";

const run = async () => {
  await connectDatabase();
  const result = await runScheduledBookings();
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
