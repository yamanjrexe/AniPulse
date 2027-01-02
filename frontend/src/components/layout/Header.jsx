import React, { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useRefresh } from "../../context/RefreshContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import SearchDropdown from "./SearchDropdown.jsx";
import NotificationsDropdown from "./NotificationsDropdown.jsx";
import ProfileDropdown from "./ProfileDropdown.jsx";
import PWAInstallButton from "../ui/PWAInstallButton.jsx";

const HEADER_NAV = [
  { label: "Dashboard", to: "/dashboard", icon: "fa-home" },
  { label: "Watchlist", to: "/watchlist", icon: "fa-heart" },
  { label: "Community", to: "/community", icon: "fa-users" },
  { label: "My Stats", to: "/statistics", icon: "fa-chart-line" },
];

export default function Header({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { refreshUI } = useRefresh();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [profileOpen, setProfileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onClick = (e) => {
      if (!e.target.closest(".user-profile")) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    refreshUI("header-button");
    window.dispatchEvent(new CustomEvent("globalAppRefresh"));
    showToast("Site data refreshed", "success", 1500);
    setTimeout(() => setRefreshing(false), 800);
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    showToast("Logging out...", "info");
    await logout();
    navigate("/login");
  };

  const avatarSrc =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      user?.name || user?.username || "User",
    )}&background=6a5acd&color=fff`;

  const displayName = user?.name || user?.username || "User";

  return (
    <header className="top-bar" role="banner">
      <div className="top-bar__left">
        <button
          className="hamburger-btn top-bar__hamburger"
          aria-label="Toggle menu"
          onClick={onMenuClick}
          style={{ display: "none" }}
        >
          <i className="fas fa-bars" />
        </button>

        <Link
          to="/dashboard"
          className="top-bar__logo"
          aria-label="AniPulse Home"
        >
          <img src="/icon/Anipulse.png" alt="AniPulse Logo" />
        </Link>

        <nav className="top-bar__nav" aria-label="Primary">
          {HEADER_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `top-bar__nav-item${isActive ? " is-active" : ""}`
              }
            >
              <i className={`fas ${item.icon}`} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="top-bar__user-area">
          <div
            className="user-profile"
            role="button"
            tabIndex={0}
            aria-label="Profile menu"
            onClick={() => setProfileOpen((v) => !v)}
          >
            <img src={avatarSrc} alt={displayName} className="user-avatar" />
            <span className="top-bar__user-name">{displayName}</span>
            {profileOpen && (
              <ProfileDropdown onClose={() => setProfileOpen(false)} />
            )}
          </div>

          <div className="top-bar__desktop-extras">

            <Link
              to="/settings"
              className="top-bar__icon-btn"
              aria-label="Settings"
              title="Settings"
            >
              <i className="fas fa-gear" />
            </Link>

            <button
              type="button"
              className="top-bar__icon-btn"
              onClick={handleLogout}
              aria-label="Logout"
              title="Logout"
            >
              <i className="fas fa-arrow-right-from-bracket" />
            </button>
          </div>
        </div>
      </div>

      <div className="top-bar__right">
        <div className="top-bar__search">
          <SearchDropdown />
        </div>

        <button
          type="button"
          className="top-bar__icon-btn top-bar__refresh"
          onClick={handleRefresh}
          aria-label="Refresh Site Data"
          title="Refresh Site Data"
          disabled={refreshing}
        >
          <i
            className={`fas fa-sync-alt ${refreshing ? "fa-spin" : ""}`}
            style={{
              transition: refreshing ? "none" : "transform 0.3s ease",
            }}
          />
        </button>

        <div className="top-bar__pwa">
          <PWAInstallButton />
        </div>

        <NotificationsDropdown />
      </div>
    </header>
  );
}
