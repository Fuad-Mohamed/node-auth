import { connectToDB } from "./config/db";
import dotenv from "dotenv";
import http from "http";
import app from "./app";

dotenv.config();

async function startServer() {
  await connectToDB();

  const port = Number(process.env.PORT) || 5000;
  const server = http.createServer(app);

  server.listen(port, () => {
    console.log(`Server is now listening to port ${port}`);
  });
}

startServer().catch((err) => {
  console.error("Error while starting the server", err);
  process.exit(1);
});
