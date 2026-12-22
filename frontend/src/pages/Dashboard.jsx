import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, Wifi, WifiOff } from "lucide-react";

import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import TicketCard from "../components/TicketCard";
import EditTicketModal from "../components/EditTicketModal";

import useSocket from "../hooks/useSocket";
import { getTickets, updateTicket } from "../services/api";

import "./Dashboard.css";

const Dashboard = () => {
  const [staff, setStaff] = useState(() => {
    try {
      const savedStaff = sessionStorage.getItem("liveops_staff");
      return savedStaff ? JSON.parse(savedStaff) : null;
    } catch {
      return null;
    }
  });

  const [staffIdInput, setStaffIdInput] = useState("");
  const [staffNameInput, setStaffNameInput] = useState("");

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [refreshing, setRefreshing] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState(null);

  const {
    isConnected,
    socketId,
    locks,
    socketError,
    lockTicket,
    unlockTicket,
  } = useSocket(staff);

  // Fetch tickets
  const loadTickets = useCallback(async (showRefresh = false) => {
    try {
      setError("");

      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const response = await getTickets({
        page: 1,
        limit: 100,
      });

      setTickets(response.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load tickets. Check whether the backend server is running."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial ticket loading
  useEffect(() => {
    let isActive = true;

    const fetchInitialTickets = async () => {
      try {
        const response = await getTickets({
          page: 1,
          limit: 100,
        });

        if (isActive) {
          setTickets(response.data || []);
          setError("");
        }
      } catch (err) {
        if (isActive) {
          setError(
            err.response?.data?.message ||
              "Unable to load tickets. Check whether the backend server is running."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchInitialTickets();

    return () => {
      isActive = false;
    };
  }, []);

  // Create ticket lock lookup map
  const lockMap = useMemo(() => {
    return new Map(
      locks.map((lock) => [lock.ticketId, lock])
    );
  }, [locks]);

  // Get selected ticket's current lock
  const selectedTicketLock = selectedTicket
    ? lockMap.get(selectedTicket._id)
    : null;

  // Verify current socket owns the selected ticket lock
  const isSelectedTicketLockOwned = Boolean(
    isConnected &&
      socketId &&
      selectedTicketLock &&
      selectedTicketLock.staffId === staff?.staffId &&
      selectedTicketLock.socketId === socketId
  );

  // Staff registration
  const handleStaffSubmit = (event) => {
    event.preventDefault();

    const staffId = staffIdInput.trim();
    const staffName = staffNameInput.trim();

    if (!staffId || !staffName) {
      return;
    }

    const staffDetails = { staffId, staffName };

    sessionStorage.setItem(
      "liveops_staff",
      JSON.stringify(staffDetails)
    );

    setStaff(staffDetails);
  };

  // Lock ticket
  const handleLock = async (ticketId) => {
    const response = await lockTicket(ticketId);

    if (!response.success) {
      window.alert(response.message || "Unable to lock ticket.");
    }
  };

  // Unlock ticket
  const handleUnlock = async (ticketId) => {
    const response = await unlockTicket(ticketId);

    if (!response.success) {
      window.alert(response.message || "Unable to unlock ticket.");
    }
  };

  // Open edit modal
  const handleEdit = (ticket) => {
    setSelectedTicket(ticket);
  };

  // Update ticket
  const handleUpdateTicket = async (updatedData) => {
    if (!selectedTicket) {
      throw new Error("No ticket selected.");
    }

    if (!isSelectedTicketLockOwned) {
      throw new Error(
        "You no longer own this ticket lock. Please close the editor and acquire the lock again."
      );
    }

    try {
      const response = await updateTicket(
        selectedTicket._id,
        updatedData,
        staff.staffId,
        socketId
      );

      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Unable to update ticket."
        );
      }

      // Update only the edited ticket in frontend state
      setTickets((currentTickets) =>
        currentTickets.map((ticket) =>
          ticket._id === response.data._id
            ? response.data
            : ticket
        )
      );

      // Close modal after successful update
      setSelectedTicket(null);
    } catch (err) {
      throw new Error(
        err.response?.data?.message ||
          err.message ||
          "Unable to update ticket.",
        { cause: err }
      );
    }
  };

  // Search and filter tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        ticket.ticketNumber?.toLowerCase().includes(searchValue) ||
        ticket.customerName?.toLowerCase().includes(searchValue) ||
        ticket.subject?.toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === "ALL" ||
        ticket.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tickets, search, statusFilter]);

  // Dashboard statistics
  const totalTickets = tickets.length;

  const openTickets = tickets.filter(
    (ticket) => ticket.status === "OPEN"
  ).length;

  const inProgressTickets = tickets.filter(
    (ticket) => ticket.status === "IN_PROGRESS"
  ).length;

  const urgentTickets = tickets.filter(
    (ticket) => ticket.priority === "URGENT"
  ).length;

  // Staff setup screen
  if (!staff) {
    return (
      <main className="staff-setup-page">
        <form
          className="staff-setup-card"
          onSubmit={handleStaffSubmit}
        >
          <div className="staff-setup-brand">LiveOps</div>

          <h1>Welcome to Live Ops Helpdesk</h1>

          <p>
            Enter your staff details to join the collaborative dashboard.
          </p>

          <label htmlFor="staffId">Staff ID</label>

          <input
            id="staffId"
            type="text"
            value={staffIdInput}
            onChange={(event) => setStaffIdInput(event.target.value)}
            placeholder="Enter your staff ID"
            maxLength={50}
            required
          />

          <label htmlFor="staffName">Full name</label>

          <input
            id="staffName"
            type="text"
            value={staffNameInput}
            onChange={(event) => setStaffNameInput(event.target.value)}
            placeholder="Enter your name"
            maxLength={100}
            required
          />

          <button type="submit">Join Dashboard</button>

          <small>
            Assignment demo: staff identity is currently entered by the user
            and is not verified through authentication.
          </small>
        </form>
      </main>
    );
  }

  // Main dashboard
  return (
    <div className="app-layout">
      <Sidebar
        activePage="dashboard"
        onNavigate={() => {}}
        staff={staff}
      />

      <main className="dashboard-content">
        <Header isConnected={isConnected} />

        {socketError && (
          <div className="dashboard-alert error">
            {socketError}
          </div>
        )}

        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-eyebrow">LIVE OPERATIONS</p>
            <h2>Welcome, {staff.staffName}</h2>
            <p>Here is your current support operations overview.</p>
          </div>

          <div
            className={`dashboard-live-status ${
              isConnected ? "online" : "offline"
            }`}
          >
            {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
            {isConnected ? "Real-time connected" : "Connecting..."}
          </div>
        </section>

        <section className="dashboard-stats">
          <article className="stat-card">
            <span>Total tickets</span>
            <strong>{totalTickets}</strong>
          </article>

          <article className="stat-card">
            <span>Open tickets</span>
            <strong>{openTickets}</strong>
          </article>

          <article className="stat-card">
            <span>In progress</span>
            <strong>{inProgressTickets}</strong>
          </article>

          <article className="stat-card urgent-stat">
            <span>Urgent tickets</span>
            <strong>{urgentTickets}</strong>
          </article>
        </section>

        <section className="tickets-section">
          <div className="tickets-section-heading">
            <div>
              <h2>Support tickets</h2>
              <p>View and coordinate active customer requests.</p>
            </div>

            <button
              type="button"
              className="refresh-button"
              onClick={() => loadTickets(true)}
              disabled={refreshing}
            >
              <RefreshCw size={16} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="ticket-toolbar">
            <div className="ticket-search">
              <Search size={17} />

              <input
                type="search"
                placeholder="Search tickets, customers or subjects..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter tickets by status"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          {loading ? (
            <div className="ticket-message">
              Loading tickets...
            </div>
          ) : error ? (
            <div className="ticket-message error">
              <p>{error}</p>

              <button
                type="button"
                onClick={() => loadTickets()}
              >
                Try again
              </button>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="ticket-message">
              <h3>No tickets found</h3>

              <p>
                {tickets.length === 0
                  ? "There are no tickets in the database yet."
                  : "Try changing your search or status filter."}
              </p>
            </div>
          ) : (
            <div className="ticket-grid">
              {filteredTickets.map((ticket) => (
                <TicketCard
                  key={ticket._id}
                  ticket={ticket}
                  lock={lockMap.get(ticket._id)}
                  currentStaff={staff}
                  currentSocketId={socketId}
                  isConnected={isConnected}
                  onLock={handleLock}
                  onUnlock={handleUnlock}
                  onEdit={() => handleEdit(ticket)}
                />
              ))}
            </div>
          )}

          <p className="ticket-count">
            Showing {filteredTickets.length} of {totalTickets} loaded tickets.
            The dashboard currently fetches the first 100 records.
          </p>
        </section>

        {/* Edit Ticket Modal */}
        {selectedTicket && (
          <EditTicketModal
            key={selectedTicket._id}
            ticket={selectedTicket}
            isLockOwned={isSelectedTicketLockOwned}
            onSave={handleUpdateTicket}
            onClose={() => setSelectedTicket(null)}
          />
        )}
      </main>
    </div>
  );
};

export default Dashboard;
