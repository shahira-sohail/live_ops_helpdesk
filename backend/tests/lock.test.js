
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as createClient } from "socket.io-client";

import app from "../app.js";
import { registerSocketHandlers } from "../sockets/socketHandler.js";

describe("Live Ops Helpdesk - Socket.IO Locking", () => {
  let httpServer;
  let ioServer;
  let serverUrl;
  let clients;

  const connectStaff = async (staffId, staffName) => {
    const client = createClient(serverUrl, {
      transports: ["websocket"],
      forceNew: true,
    });

    clients.push(client);

    await new Promise((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });

    const result = await new Promise((resolve) => {
      client.emit(
        "join_dashboard",
        { staffId, staffName },
        resolve
      );
    });

    expect(result.success).toBe(true);

    return client;
  };

  const emitWithAck = (client, event, payload) => {
    return new Promise((resolve) => {
      client.emit(event, payload, resolve);
    });
  };

  beforeEach(async () => {
    clients = [];

    httpServer = createServer(app);
    ioServer = new Server(httpServer, {
      cors: { origin: "*" },
    });

    registerSocketHandlers(ioServer);

    await new Promise((resolve) => {
      httpServer.listen(0, resolve);
    });

    const address = httpServer.address();
    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
    }

    await new Promise((resolve) => {
      ioServer.close(() => resolve());
    });
  });

  it("should allow a staff member to join the dashboard", async () => {
    const client = createClient(serverUrl, {
        transports: ["websocket"],
        forceNew: true,
    });
    clients.push(client);
    await new Promise((resolve, reject) => {
        client.once("connect", resolve);
        client.once("connect_error", reject);
    });
    const snapshotPromise = new Promise((resolve) => {
        client.once("lock_snapshot", resolve);
    });
    const result = await emitWithAck(client, "join_dashboard", {
        staffId: "STAFF-01",
        staffName: "Alex",
    });
    const snapshot = await snapshotPromise;
    expect(result.success).toBe(true);
    expect(snapshot.success).toBe(true);
    expect(Array.isArray(snapshot.locks)).toBe(true);
  });

  it("should allow the first staff member to lock a ticket", async () => {
    const client = await connectStaff("STAFF-01", "Alex");

    const result = await emitWithAck(client, "lock_ticket", {
      ticketId: "TKT-1001",
    });

    expect(result.success).toBe(true);
    expect(result.lock.ticketId).toBe("TKT-1001");
    expect(result.lock.staffId).toBe("STAFF-01");
  });

  it("should prevent another staff member from locking an occupied ticket", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    const firstResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-1002",
    });

    const secondResult = await emitWithAck(staffB, "lock_ticket", {
      ticketId: "TKT-1002",
    });

    expect(firstResult.success).toBe(true);
    expect(secondResult.success).toBe(false);
    expect(secondResult.message).toContain("already locked");
  });

  it("should prevent a non-owner from unlocking a ticket", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-1003",
    });

    const result = await emitWithAck(staffB, "unlock_ticket", {
      ticketId: "TKT-1003",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("do not own");
  });

  it("should allow the lock owner to unlock a ticket", async () => {
    const client = await connectStaff("STAFF-01", "Alex");

    await emitWithAck(client, "lock_ticket", {
      ticketId: "TKT-1004",
    });

    const result = await emitWithAck(client, "unlock_ticket", {
      ticketId: "TKT-1004",
    });

    expect(result.success).toBe(true);
  });

  it("should release all locks when a staff member disconnects", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-1005",
    });

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-1006",
    });

    staffA.disconnect();

    const result = await emitWithAck(staffB, "lock_ticket", {
      ticketId: "TKT-1005",
    });

    expect(result.success).toBe(true);
  });

  it("should reject lock requests before joining the dashboard", async () => {
    const client = createClient(serverUrl, {
      transports: ["websocket"],
      forceNew: true,
    });

    clients.push(client);

    await new Promise((resolve, reject) => {
      client.once("connect", resolve);
      client.once("connect_error", reject);
    });

    const result = await emitWithAck(client, "lock_ticket", {
      ticketId: "TKT-1007",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Join the dashboard");
  });
});
