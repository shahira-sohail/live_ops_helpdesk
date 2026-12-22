
import {
  getAllLocks,
  acquireLock,
  releaseLock,
  releaseAllLocks,
} from "../services/lockService.js";

const isValidStaff = (staff) => {
  return (
    staff &&
    typeof staff.staffId === "string" &&
    staff.staffId.trim().length > 0 &&
    staff.staffId.trim().length <= 50 &&
    typeof staff.staffName === "string" &&
    staff.staffName.trim().length > 0 &&
    staff.staffName.trim().length <= 100
  );
};

const isValidTicketId = (ticketId) => {
  return (
    typeof ticketId === "string" &&
    ticketId.trim().length > 0 &&
    ticketId.trim().length <= 100
  );
};

export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Staff joins the dashboard
    socket.on("join_dashboard", (staff, callback) => {
      if (!isValidStaff(staff)) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Invalid staff information.",
          });
        }
        return;
      }

      socket.data.staff = {
        staffId: staff.staffId.trim(),
        staffName: staff.staffName.trim(),
      };

      socket.join("dashboard");

      socket.emit("lock_snapshot", {
        success: true,
        locks: getAllLocks(),
      });

      if (typeof callback === "function") {
        callback({ success: true });
      }
    });

    // Staff requests a ticket lock
    socket.on("lock_ticket", (payload, callback) => {
      const staff = socket.data.staff;
      const ticketId = payload?.ticketId;

      if (!staff) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Join the dashboard before locking tickets.",
          });
        }
        return;
      }

      if (!isValidTicketId(ticketId)) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Invalid ticket ID.",
          });
        }
        return;
      }

      const normalizedTicketId = ticketId.trim();

      const result = acquireLock(
        normalizedTicketId,
        staff,
        socket.id
      );

      if (!result.success) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: result.message,
            lock: result.lock
              ? {
                  ticketId: normalizedTicketId,
                  socketId: result.lock.socketId,
                  staffId: result.lock.staffId,
                  staffName: result.lock.staffName,
                  lockedAt: result.lock.lockedAt,
                }
              : null,
          });
        }
        return;
      }

      if (!result.alreadyOwned) {
        io.emit("lock_updated", {
          ticketId: normalizedTicketId,
          socketId: socket.id,
          staffId: staff.staffId,
          staffName: staff.staffName,
          lockedAt: result.lock.lockedAt,
          locked: true,
        });
      }

      if (typeof callback === "function") {
        callback({
          success: true,
          alreadyOwned: result.alreadyOwned,
          lock: {
            ticketId: normalizedTicketId,
            socketId: socket.id,
            staffId: staff.staffId,
            staffName: staff.staffName,
            lockedAt: result.lock.lockedAt,
          },
        });
      }
    });

    // Staff releases a ticket lock
    socket.on("unlock_ticket", (payload, callback) => {
      const staff = socket.data.staff;
      const ticketId = payload?.ticketId;

      if (!staff) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Join the dashboard before unlocking tickets.",
          });
        }
        return;
      }

      if (!isValidTicketId(ticketId)) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Invalid ticket ID.",
          });
        }
        return;
      }

      const result = releaseLock(ticketId.trim(), socket.id);

      if (!result.success) {
        if (typeof callback === "function") {
          callback(result);
        }
        return;
      }

      io.emit("lock_released", {
        ticketId: result.ticketId,
        staffId: staff.staffId,
        staffName: staff.staffName,
        reason: "manual",
      });

      if (typeof callback === "function") {
        callback({ success: true });
      }
    });

    // Release all locks owned by a disconnected socket
    socket.on("disconnect", (reason) => {
      const staff = socket.data.staff;
      const releasedTicketIds = releaseAllLocks(socket.id);

      releasedTicketIds.forEach((ticketId) => {
        io.emit("lock_released", {
          ticketId,
          staffId: staff?.staffId || null,
          staffName: staff?.staffName || null,
          reason: "disconnect",
        });
      });

      console.log(
        `Socket disconnected: ${socket.id}. Released locks: ${releasedTicketIds.length}. Reason: ${reason}`
      );
    });
  });
};
