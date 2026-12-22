import mongoose from "mongoose";
import { z } from "zod";
import Ticket from "../models/Ticket.js";
import { getLock } from "../services/lockService.js";

const ticketSchema = z.object({
  ticketNumber: z.string().trim().min(1).max(30),
  customerName: z.string().trim().min(2).max(100),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
  assignedTo: z.string().trim().max(100).nullable().optional(),
});

const updateTicketSchema = ticketSchema.omit({
  ticketNumber: true,
}).partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field is required for update." }
);

// CREATE TICKET
export const createTicket = async (req, res) => {
  const validation = ticketSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket data",
      errors: validation.error.issues,
    });
  }

  try {
    const ticket = await Ticket.create(validation.data);

    return res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      data: ticket,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Ticket number already exists",
      });
    }

    throw error;
  }
};

// GET ALL TICKETS
export const getTickets = async (req, res) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Page must be positive and limit must be between 1 and 100.",
    });
  }

  const skip = (page - 1) * limit;

  const [tickets, total] = await Promise.all([
    Ticket.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Ticket.countDocuments(),
  ]);

  return res.status(200).json({
    success: true,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    data: tickets,
  });
};

// GET SINGLE TICKET
export const getTicketById = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID",
    });
  }

  const ticket = await Ticket.findById(id).lean();

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  return res.status(200).json({
    success: true,
    data: ticket,
  });
};

// UPDATE TICKET
export const updateTicket = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID",
    });
  }

  const validation = updateTicketSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid update data",
      errors: validation.error.issues,
    });
  }

  const staffId = req.get("x-staff-id")?.trim();
  const socketId = req.get("x-socket-id")?.trim();
  if (!staffId || staffId.length > 50) {
    return res.status(400).json({
      success: false,
      message: "Valid staff ID is required",
    });
  }

  if (!socketId || socketId.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Valid socket ID is required",
    });
  }

  const lock = getLock(id);

  if (!lock) {
    return res.status(423).json({
      success: false,
      message: "Ticket is not locked",
    });
  }

  if (lock.staffId !== staffId || lock.socketId !== socketId) {
    return res.status(423).json({
      success: false,
      message: "You do not own this ticket lock",
    });
  }

  const ticket = await Ticket.findByIdAndUpdate(
    id,
    { $set: validation.data },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Ticket updated successfully",
    data: ticket,
  });
};

// DELETE TICKET
export const deleteTicket = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID",
    });
  }
  const lock = getLock(id);
  if(lock){
    return res.status(423).json({
      success: false,
      message: "Cannot delete a locked ticket. Unlock it first.",
    });
  }

  const ticket = await Ticket.findByIdAndDelete(id);

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  return res.status(200).json({
    success: true,
    message: "Ticket deleted successfully",
  });
};
