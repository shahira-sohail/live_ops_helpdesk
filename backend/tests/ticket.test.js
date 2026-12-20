
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app.js";

const { mockTicket } = vi.hoisted(() => ({
  mockTicket: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
}));

vi.mock("../models/Ticket.js", () => ({
  default: mockTicket,
}));

const validTicket = {
  ticketNumber: "TKT-TEST-001",
  customerName: "John Smith",
  subject: "Delayed shipment",
  description: "Shipment has not arrived.",
  priority: "HIGH",
  status: "OPEN",
};

const savedTicket = {
  ...validTicket,
  _id: "6b27854400ca9d2bf05248f1",
};

describe("Ticket API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create a ticket successfully", async () => {
    mockTicket.create.mockResolvedValue(savedTicket);

    const response = await request(app)
      .post("/api/tickets")
      .send(validTicket);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.ticketNumber).toBe("TKT-TEST-001");
  });

  it("should reject invalid ticket priority", async () => {
    const response = await request(app)
      .post("/api/tickets")
      .send({
        ...validTicket,
        priority: "SUPER_HIGH",
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(mockTicket.create).not.toHaveBeenCalled();
  });

  it("should reject duplicate ticket numbers", async () => {
    const duplicateError = new Error("Duplicate key");
    duplicateError.code = 11000;

    mockTicket.create.mockRejectedValue(duplicateError);

    const response = await request(app)
      .post("/api/tickets")
      .send(validTicket);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Ticket number already exists");
  });

  it("should return all tickets", async () => {
    const lean = vi.fn().mockResolvedValue([savedTicket]);
    const limit = vi.fn().mockReturnValue({ lean });
    const skip = vi.fn().mockReturnValue({ limit });
    const sort = vi.fn().mockReturnValue({ skip });

    mockTicket.find.mockReturnValue({ sort });
    mockTicket.countDocuments.mockResolvedValue(1);

    const response = await request(app).get("/api/tickets");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.data).toHaveLength(1);
  });

  it("should reject invalid pagination parameters", async () => {
    const response = await request(app)
      .get("/api/tickets?page=0&limit=200");

    expect(response.status).toBe(400);
    expect(mockTicket.find).not.toHaveBeenCalled();
  });

  it("should return a ticket by ID", async () => {
    mockTicket.findById.mockReturnValue({
      lean: vi.fn().mockResolvedValue(savedTicket),
    });

    const response = await request(app)
      .get(`/api/tickets/${savedTicket._id}`);

    expect(response.status).toBe(200);
    expect(response.body.data.ticketNumber).toBe("TKT-TEST-001");
  });

  it("should update a ticket successfully", async () => {
    const updatedTicket = {
      ...savedTicket,
      status: "IN_PROGRESS",
    };

    mockTicket.findByIdAndUpdate.mockResolvedValue(updatedTicket);

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("IN_PROGRESS");
  });

  it("should delete a ticket successfully", async () => {
    mockTicket.findByIdAndDelete.mockResolvedValue(savedTicket);

    const response = await request(app)
      .delete(`/api/tickets/${savedTicket._id}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });
});
