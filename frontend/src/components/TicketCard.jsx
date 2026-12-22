
import {
  Clock3,
  UserRound,
  Lock,
  Unlock,
  Pencil,
} from "lucide-react";

import "./TicketCard.css";

const TicketCard = ({
  ticket,
  lock,
  currentStaff,
  currentSocketId,
  isConnected,
  onLock,
  onUnlock,
  onEdit,
}) => {
  const isLocked = Boolean(lock);

  const isOwnLock = Boolean(
    isLocked &&
      isConnected &&
      currentSocketId &&
      lock.staffId === currentStaff?.staffId &&
      lock.socketId === currentSocketId
  );

  const formatDate = (date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(date));
  };

  const priorityClass = ticket.priority?.toLowerCase() || "medium";
  const statusClass = ticket.status?.toLowerCase() || "open";

  return (
    <article className="ticket-card">
      <div className="ticket-card-main">
        <div className="ticket-card-top">
          <span className="ticket-number">
            #{ticket.ticketNumber}
          </span>

          <div className="ticket-badges">
            <span className={`priority-badge ${priorityClass}`}>
              {ticket.priority}
            </span>

            <span className={`status-badge ${statusClass}`}>
              {ticket.status?.replace("_", " ")}
            </span>
          </div>
        </div>

        <h3 className="ticket-subject">{ticket.subject}</h3>

        <p className="ticket-description">
          {ticket.description}
        </p>

        <div className="ticket-card-meta">
          <span>
            <UserRound size={14} />
            {ticket.customerName}
          </span>

          <span>
            <Clock3 size={14} />
            {formatDate(ticket.createdAt)}
          </span>
        </div>
      </div>

      <div className="ticket-card-footer">
        <div className="ticket-assignee">
          {ticket.assignedTo ? (
            <>
              <span className="assignee-label">Assigned to</span>
              <strong>{ticket.assignedTo}</strong>
            </>
          ) : (
            <span className="unassigned-label">Unassigned</span>
          )}
        </div>

        {isLocked ? (
          <div className="ticket-lock-info">
            <span className="lock-owner">
              <Lock size={14} />
              {isOwnLock
                ? "Locked by you"
                : `Locked by ${lock.staffName}`}
            </span>

            {isOwnLock ? (
              <div className="ticket-actions">
                <button
                  type="button"
                  className="ticket-action-button edit-button"
                  onClick={() => onEdit(ticket)}
                >
                  <Pencil size={15} />
                  Edit
                </button>

                <button
                  type="button"
                  className="ticket-action-button unlock-button"
                  onClick={() => onUnlock(ticket._id)}
                >
                  <Unlock size={15} />
                  Unlock
                </button>
              </div>
            ) : (
              <span className="locked-label">Being edited</span>
            )}
          </div>
        ) : (
          <div className="ticket-actions">
            <button
              type="button"
              className="ticket-action-button"
              onClick={() => onLock(ticket._id)}
              disabled={!isConnected}
            >
              <Lock size={15} />
              Lock ticket
            </button>
          </div>
        )}
      </div>
    </article>
  );
};

export default TicketCard;
