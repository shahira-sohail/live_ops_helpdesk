
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import ticketRoutes from "./routes/ticketRoutes.js";

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173";

app.use(
  cors({
    origin: allowedOrigin,
  })
);

// Parse incoming JSON requests
app.use(express.json({ limit: "10kb" }));

// General API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

app.use("/api", apiLimiter);

// Health-check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Live Ops Helpdesk API is running",
    environment: process.env.NODE_ENV || "development",
  });
});
app.use("/api/tickets", ticketRoutes);

app.use(notFound);
app.use(errorHandler);


export default app;
