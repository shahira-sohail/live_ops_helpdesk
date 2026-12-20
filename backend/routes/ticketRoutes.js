
import express from "express";

import {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
} from "../controllers/ticketController.js";

const router = express.Router();

// Create a new ticket
router.post("/", createTicket);

// Get all tickets
router.get("/", getTickets);

// Get a single ticket
router.get("/:id", getTicketById);

// Update a ticket
router.patch("/:id", updateTicket);

// Delete a ticket
router.delete("/:id", deleteTicket);

export default router;
