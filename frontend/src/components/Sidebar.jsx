
import {
  LayoutDashboard,
  Headset,
  Activity,
  CircleHelp,
} from "lucide-react";

import "./Sidebar.css";

const Sidebar = ({ activePage, onNavigate, staff }) => {
  const navigationItems = [
    {
      label: "Dashboard",
      icon: LayoutDashboard,
      id: "dashboard",
    },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">
          <Headset size={23} />
        </div>

        <div className="brand-details">
          <h2>LiveOps</h2>
          <span>HELPDESK</span>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-section-label">WORKSPACE</p>

        <nav className="sidebar-navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-item ${
                  activePage === item.id ? "active" : ""
                }`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={19} strokeWidth={2} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-status">
          <Activity size={17} />
          <span>Live operations</span>
          <span className="status-indicator" />
        </div>

        <div className="sidebar-help">
          <CircleHelp size={17} />
          <span>Helpdesk workspace</span>
        </div>

        <div className="sidebar-profile">
          <div className="profile-avatar">
            {staff?.staffName?.charAt(0)?.toUpperCase() || "S"}
          </div>

          <div className="profile-details">
            <strong>{staff?.staffName || "Staff Member"}</strong>
            <span>{staff?.staffId || "Staff"}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
