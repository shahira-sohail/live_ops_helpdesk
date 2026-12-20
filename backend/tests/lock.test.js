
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


  it("should broadcast lock updates to all connected staff members", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    const updatePromise = new Promise((resolve) => {
      staffB.once("lock_updated", resolve);
    });

    const result = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-SYNC-001",
    });

    const update = await updatePromise;

    expect(result.success).toBe(true);
    expect(update.ticketId).toBe("TKT-SYNC-001");
    expect(update.staffId).toBe("STAFF-01");
    expect(update.staffName).toBe("Alex");
    expect(update.locked).toBe(true);
  });


  it("should broadcast ticket unlock events to all connected staff members", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-SYNC-002",
    });

    const releasePromise = new Promise((resolve) => {
      staffB.once("lock_released", resolve);
    });

    const result = await emitWithAck(staffA, "unlock_ticket", {
      ticketId: "TKT-SYNC-002",
    });

    const release = await releasePromise;

    expect(result.success).toBe(true);
    expect(release.ticketId).toBe("TKT-SYNC-002");
    expect(release.staffId).toBe("STAFF-01");
    expect(release.reason).toBe("manual");
  });


  it("should send existing active locks to a newly joined staff member", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-SYNC-003",
    });

    // Connect Staff B without joining the dashboard yet.
    const staffB = createClient(serverUrl, {
      transports: ["websocket"],
      forceNew: true,
    });

    clients.push(staffB);

    await new Promise((resolve, reject) => {
      staffB.once("connect", resolve);
      staffB.once("connect_error", reject);
    });

    // Listen before sending join_dashboard.
    const snapshotPromise = new Promise((resolve) => {
      staffB.once("lock_snapshot", resolve);
    });

    const joinResult = await emitWithAck(
      staffB,
      "join_dashboard",
      {
        staffId: "STAFF-02",
        staffName: "Jordan",
      }
    );

    const snapshot = await snapshotPromise;

    expect(joinResult.success).toBe(true);
    expect(snapshot.success).toBe(true);

    const existingLock = snapshot.locks.find(
      (lock) => lock.ticketId === "TKT-SYNC-003"
    );

    expect(existingLock).toBeDefined();
    expect(existingLock.staffId).toBe("STAFF-01");
    expect(existingLock.staffName).toBe("Alex");
  });


  it("should broadcast lock release when staff disconnects", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-SYNC-004",
    });

    const releasePromise = new Promise((resolve) => {
      staffB.once("lock_released", resolve);
    });

    staffA.disconnect();

    const release = await releasePromise;

    expect(release.ticketId).toBe("TKT-SYNC-004");
    expect(release.staffId).toBe("STAFF-01");
    expect(release.reason).toBe("disconnect");
  });


  it("should handle repeated lock requests from the same staff member", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");

    const firstResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-EDGE-001",
    });

    const secondResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-EDGE-001",
    });

    expect(firstResult.success).toBe(true);
    expect(firstResult.alreadyOwned).toBe(false);

    expect(secondResult.success).toBe(true);
    expect(secondResult.alreadyOwned).toBe(true);

    expect(secondResult.lock.ticketId).toBe("TKT-EDGE-001");
    expect(secondResult.lock.staffId).toBe("STAFF-01");
  });

  it("should allow only one staff member to acquire a lock during concurrent requests", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");

    const results = await Promise.all([
      emitWithAck(staffA, "lock_ticket", {
        ticketId: "TKT-RACE-001",
      }),
      emitWithAck(staffB, "lock_ticket", {
        ticketId: "TKT-RACE-001",
      }),
    ]);

    const successfulResults = results.filter(
      (result) => result.success === true
    );

    const failedResults = results.filter(
      (result) => result.success === false
    );

    expect(successfulResults).toHaveLength(1);
    expect(failedResults).toHaveLength(1);

    expect(
      successfulResults[0].lock.ticketId
    ).toBe("TKT-RACE-001");

    expect(failedResults[0].message).toBe(
      "Ticket is already locked by another staff member."
    );
  });

  it("should reject lock requests with an empty ticket ID", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const result = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "",
    });
    expect(result.success).toBe(false);
    expect(result.message).toBe("Invalid ticket ID.");
  });

  it("should reject lock requests with an invalid ticket ID type", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const result = await emitWithAck(staffA, "lock_ticket", {
      ticketId: 12345,
    });
    expect(result.success).toBe(false);
    expect(result.message).toBe("Invalid ticket ID.");
  });

  it("should reject dashboard joins with invalid staff information", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const result = await emitWithAck(staffA, "join_dashboard", {
      staffId: "",
      staffName: "Alex",
    });
    expect(result.success).toBe(false);
    expect(result.message).toBe("Invalid staff information.");
  });


  it("should send a fresh lock snapshot when staff reconnects", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");
    // Alex acquires the ticket lock.
    const lockResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-RECONNECT-001",
    });
    expect(lockResult.success).toBe(true);
    // Listen for the release before disconnecting Alex.
    const releasePromise = new Promise((resolve) => {
      staffB.once("lock_released", resolve);
    });
    staffA.disconnect();
    // Wait until the server confirms the old lock was released.
    const release = await releasePromise;
    expect(release.ticketId).toBe("TKT-RECONNECT-001");
    expect(release.reason).toBe("disconnect");
    // Create a completely new Socket.IO connection for Alex.
    const reconnectedStaff = createClient(serverUrl, {
      transports: ["websocket"],
      forceNew: true,
    });
    clients.push(reconnectedStaff);
    await new Promise((resolve, reject) => {
      reconnectedStaff.once("connect", resolve);
      reconnectedStaff.once("connect_error", reject);
    });
    // Listen before joining so the snapshot isn't missed.
    const snapshotPromise = new Promise((resolve) => {
      reconnectedStaff.once("lock_snapshot", resolve);
    });
    const joinResult = await emitWithAck(
      reconnectedStaff,
      "join_dashboard",
      {
        staffId: "STAFF-01",
        staffName: "Alex",
      }
    );
    const snapshot = await snapshotPromise;
    expect(joinResult.success).toBe(true);
    expect(snapshot.success).toBe(true);
    expect(
      snapshot.locks.some(
        (lock) => lock.ticketId === "TKT-RECONNECT-001"
      )
    ).toBe(false);
    // Alex must acquire the lock again after reconnecting.
    const reacquireResult = await emitWithAck(
      reconnectedStaff,
      "lock_ticket",
      {
        ticketId: "TKT-RECONNECT-001",
      }
    );
    expect(reacquireResult.success).toBe(true);
    expect(reacquireResult.lock.staffId).toBe("STAFF-01");
  });

  it("should allow another staff member to acquire a lock after its owner disconnects", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");
    const firstResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-RECONNECT-002",
    });
    expect(firstResult.success).toBe(true);
    const releasePromise = new Promise((resolve) => {
      staffB.once("lock_released", resolve);
    });
    staffA.disconnect();
    const release = await releasePromise;
    expect(release.reason).toBe("disconnect");
    const secondResult = await emitWithAck(staffB, "lock_ticket", {
      ticketId: "TKT-RECONNECT-002",
    });
    expect(secondResult.success).toBe(true);
    expect(secondResult.lock.staffId).toBe("STAFF-02");
  });

  it("should allow another staff member to acquire a lock after its owner disconnects", async () => {
    const staffA = await connectStaff("STAFF-01", "Alex");
    const staffB = await connectStaff("STAFF-02", "Jordan");
    const firstResult = await emitWithAck(staffA, "lock_ticket", {
      ticketId: "TKT-RECONNECT-002",
    });
    expect(firstResult.success).toBe(true);
    const releasePromise = new Promise((resolve) => {
      staffB.once("lock_released", resolve);
    });
    staffA.disconnect();
    const release = await releasePromise;
    expect(release.reason).toBe("disconnect");
    expect(release.ticketId).toBe("TKT-RECONNECT-002");
    const secondResult = await emitWithAck(staffB, "lock_ticket", {
      ticketId: "TKT-RECONNECT-002",
    });
    expect(secondResult.success).toBe(true);
    expect(secondResult.lock.staffId).toBe("STAFF-02");
  });

});
