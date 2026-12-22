
const activeLocks = new Map();

export const getAllLocks = () => {
  return Array.from(activeLocks.entries()).map(
    ([ticketId, lock]) => ({
      ticketId,
      socketId: lock.socketId,
      staffId: lock.staffId,
      staffName: lock.staffName,
      lockedAt: lock.lockedAt,
    })
  );
};

export const getLock = (ticketId) => {
  return activeLocks.get(ticketId) || null;
};

export const acquireLock = (ticketId, staff, socketId) => {
  const existingLock = activeLocks.get(ticketId);

  if (existingLock) {
    if (existingLock.socketId === socketId) {
      return {
        success: true,
        alreadyOwned: true,
        lock: existingLock,
      };
    }

    return {
      success: false,
      message: "Ticket is already locked by another staff member.",
      lock: existingLock,
    };
  }

  const lock = {
    socketId,
    staffId: staff.staffId,
    staffName: staff.staffName,
    lockedAt: new Date().toISOString(),
  };

  activeLocks.set(ticketId, lock);

  return {
    success: true,
    alreadyOwned: false,
    lock,
  };
};

export const releaseLock = (ticketId, socketId) => {
  const existingLock = activeLocks.get(ticketId);

  if (!existingLock) {
    return {
      success: false,
      message: "Ticket is not currently locked.",
    };
  }

  if (existingLock.socketId !== socketId) {
    return {
      success: false,
      message: "You do not own this ticket lock.",
    };
  }

  activeLocks.delete(ticketId);

  return {
    success: true,
    ticketId,
  };
};

export const releaseAllLocks = (socketId) => {
  const releasedTicketIds = [];

  for (const [ticketId, lock] of activeLocks.entries()) {
    if (lock.socketId === socketId) {
      activeLocks.delete(ticketId);
      releasedTicketIds.push(ticketId);
    }
  }

  return releasedTicketIds;
};
