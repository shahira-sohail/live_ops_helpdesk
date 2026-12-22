
import { useEffect, useRef, useState } from "react";
import { createSocketConnection } from "../services/socket";

const useSocket = (staff) => {
  const socketRef = useRef(null);

  const [isConnected, setIsConnected] = useState(false);
  const [socketId, setSocketId] = useState(null);
  const [locks, setLocks] = useState([]);
  const [socketError, setSocketError] = useState("");

  useEffect(() => {
    if (!staff?.staffId || !staff?.staffName) {
      return;
    }

    const socket = createSocketConnection();
    socketRef.current = socket;

    const joinDashboard = () => {
      socket.emit("join_dashboard", staff, (response) => {
        if (!response?.success) {
          setSocketError(
            response?.message || "Unable to join dashboard."
          );
        } else {
          setSocketError("");
        }
      });
    };

    const handleConnect = () => {
      setIsConnected(true);
      setSocketId(socket.id);
      joinDashboard();
    };

    const handleDisconnect = () => {
      setIsConnected(false);
      setSocketId(null);
      setLocks([]);
    };

    const handleSnapshot = (data) => {
      if (data?.success && Array.isArray(data.locks)) {
        setLocks(data.locks);
      }
    };

    const handleLockUpdated = (lock) => {
      setLocks((currentLocks) => {
        const filtered = currentLocks.filter(
          (item) => item.ticketId !== lock.ticketId
        );

        return [...filtered, lock];
      });
    };

    const handleLockReleased = ({ ticketId }) => {
      setLocks((currentLocks) =>
        currentLocks.filter((lock) => lock.ticketId !== ticketId)
      );
    };

    const handleConnectError = () => {
      setSocketError("Unable to connect to the real-time server.");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("lock_snapshot", handleSnapshot);
    socket.on("lock_updated", handleLockUpdated);
    socket.on("lock_released", handleLockReleased);

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [staff]);

  const lockTicket = (ticketId) => {
    return new Promise((resolve) => {
      const socket = socketRef.current;

      if (!socket?.connected) {
        resolve({
          success: false,
          message: "Real-time connection is unavailable.",
        });
        return;
      }

      socket.emit("lock_ticket", { ticketId }, resolve);
    });
  };

  const unlockTicket = (ticketId) => {
    return new Promise((resolve) => {
      const socket = socketRef.current;

      if (!socket?.connected) {
        resolve({
          success: false,
          message: "Real-time connection is unavailable.",
        });
        return;
      }

      socket.emit("unlock_ticket", { ticketId }, resolve);
    });
  };

  return {
    isConnected,
    socketId,
    locks,
    socketError,
    lockTicket,
    unlockTicket,
  };
};

export default useSocket;
