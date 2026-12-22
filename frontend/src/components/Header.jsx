
import { Bell, Wifi, WifiOff } from "lucide-react";
import "./Header.css";

const Header = ({ isConnected }) => {
  const currentDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="dashboard-header">
      <div className="header-heading">
        <div>
          <p className="header-eyebrow">WORKSPACE / OVERVIEW</p>
          <h1>Operations Dashboard</h1>
          <p className="header-description">
            Monitor and manage customer support tickets in real time.
          </p>
        </div>
      </div>

      <div className="header-actions">
        <span className="header-date">{currentDate}</span>

        <div
          className={`connection-status ${
            isConnected ? "connected" : "disconnected"
          }`}
          title={isConnected ? "Real-time connection active" : "Real-time connection unavailable"}
        >
          {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
          <span>{isConnected ? "Live" : "Offline"}</span>
        </div>

        <button
          type="button"
          className="header-icon-button"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell size={19} />
        </button>
      </div>
    </header>
  );
};

export default Header;
