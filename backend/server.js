
import "dotenv/config";
import { createServer } from "node:http";
import app from "./app.js";

const PORT = process.env.PORT || 5000;

const httpServer = createServer(app);

httpServer.listen(PORT, () => {
  console.log(`Live Ops Helpdesk server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
});
