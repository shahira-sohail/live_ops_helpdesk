
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../app.js";

const { mockTicket, mockGetLock } = vi.hoisted(() => ({
  mockTicket: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
  mockGetLock: vi.fn(),
}));

vi.mock("../models/Ticket.js", () => ({
  default: mockTicket,
}));

vi.mock("../services/lockService.js", () => ({
  getLock: mockGetLock,
  getAllLocks: vi.fn(),
  acquireLock: vi.fn(),
  releaseLock: vi.fn(),
  releaseAllLocks: vi.fn(),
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

  it("should update a ticket successfully when staff owns the lock", async () => {
    const updatedTicket = {
      ...savedTicket,
      status: "IN_PROGRESS",
    };

    mockGetLock.mockReturnValue({
      staffId: "STAFF-01",
      socketId: "socket-123",
    });

    mockTicket.findByIdAndUpdate.mockResolvedValue(updatedTicket);

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .set("x-socket-id", "socket-123")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("IN_PROGRESS");

    expect(mockGetLock).toHaveBeenCalledWith(savedTicket._id);

    expect(mockTicket.findByIdAndUpdate).toHaveBeenCalledWith(
      savedTicket._id,
      { $set: { status: "IN_PROGRESS" } },
      {
        new: true,
        runValidators: true,
      }
    );
  });

  it("should reject ticket update when no lock exists", async () => {
    mockGetLock.mockReturnValue(null);

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .set("x-socket-id", "socket-123")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(423);
    expect(response.body.success).toBe(false);
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should reject ticket update when another staff owns the lock", async () => {
    mockGetLock.mockReturnValue({
      staffId: "STAFF-02",
      socketId: "socket-456",
    });

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .set("x-socket-id", "socket-123")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(423);
    expect(response.body.success).toBe(false);
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should reject update when staff ID does not match but socket ID matches", async () => {
    mockGetLock.mockReturnValue({
      staffId: "STAFF-02",
      socketId: "socket-123",
    });

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .set("x-socket-id", "socket-123")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(423);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "You do not own this ticket lock"
    );
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should reject ticket update when staff ID is missing", async () => {
    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(400);
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should reject ticket update when socket ID is missing", async () => {
    mockGetLock.mockReturnValue({
      staffId: "STAFF-01",
      socketId: "socket-123",
    });

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(400);
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should reject ticket update when another socket owns the lock", async () => {
    mockGetLock.mockReturnValue({
      staffId: "STAFF-01",
      socketId: "socket-123",
    });

    const response = await request(app)
      .patch(`/api/tickets/${savedTicket._id}`)
      .set("x-staff-id", "STAFF-01")
      .set("x-socket-id", "socket-456")
      .send({ status: "IN_PROGRESS" });

    expect(response.status).toBe(423);
    expect(mockTicket.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("should delete an unlocked ticket successfully", async () => {
    mockGetLock.mockReturnValue(null);
    mockTicket.findByIdAndDelete.mockResolvedValue(savedTicket);

    const response = await request(app)
      .delete(`/api/tickets/${savedTicket._id}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(mockGetLock).toHaveBeenCalledWith(savedTicket._id);
    expect(mockTicket.findByIdAndDelete).toHaveBeenCalledWith(
      savedTicket._id
    );
  });

  it("should reject deletion when ticket is locked", async () => {
    mockGetLock.mockReturnValue({
      staffId: "STAFF-01",
      socketId: "socket-123",
    });

    const response = await request(app)
      .delete(`/api/tickets/${savedTicket._id}`);

    expect(response.status).toBe(423);
    expect(response.body.success).toBe(false);

    expect(response.body.message).toBe(
      "Cannot delete a locked ticket. Unlock it first."
    );

    expect(mockTicket.findByIdAndDelete).not.toHaveBeenCalled();
  });
});
