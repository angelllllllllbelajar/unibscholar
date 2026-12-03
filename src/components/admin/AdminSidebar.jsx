import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAdminAuth } from "../../context/adminAuthContext";

const DashboardIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
  </svg>
);

const ResearchersIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
  </svg>
);

const PublicationsIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
);

const ProjectsIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>
);

const IprIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

const KeyIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
  </svg>
);

const LogoutIcon = () => (
  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
  </svg>
);

export default function AdminSidebar() {
  const { isAdmin, isOperator } = useAdminAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const basePath = isOperator ? "/operator" : "/admin";
  const closeMenu = () => setMenuOpen(false);

  return (
    <aside className="ad-sidebar">
      <div className="ad-sidebar__top">
        <div className="ad-sidebar__brand">
          <img src="/logo-unib.png" alt="UNIB Logo" className="ad-sidebar__logo" />
          <span className="ad-brandtext">
            <span className="ad-brandtext__univ">UNIVERSITAS</span>
            <br />
            <span className="ad-brandtext__name">BENGKULU</span>
          </span>
        </div>

        <button
          type="button"
          className="ad-sidebar__toggle"
          aria-expanded={menuOpen}
          aria-label="Toggle admin menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      <div className={`ad-sidebar__nav${menuOpen ? " ad-sidebar__nav--open" : ""}`}>
        <p className="ad-menu-label">Main Menu</p>

        <nav className="ad-menu">
          {isAdmin && (
            <NavLink to={basePath} end onClick={closeMenu} className="ad-menu__item">
              <DashboardIcon />
              Dashboard
            </NavLink>
          )}
          <NavLink to={`${basePath}/researchers`} onClick={closeMenu} className="ad-menu__item">
            <ResearchersIcon />
            Researchers
          </NavLink>
          <NavLink to={`${basePath}/publications`} onClick={closeMenu} className="ad-menu__item">
            <PublicationsIcon />
            Publications
          </NavLink>
          <NavLink to={`${basePath}/projects`} onClick={closeMenu} className="ad-menu__item">
            <ProjectsIcon />
            Projects
          </NavLink>
          <NavLink to={`${basePath}/ipr`} onClick={closeMenu} className="ad-menu__item">
            <IprIcon />
            IPR
          </NavLink>
          <Link to={`${basePath}/change-password`} onClick={closeMenu} className="ad-menu__item">
            <KeyIcon />
            Change Password
          </Link>
          <Link to={`${basePath}/sign-out`} onClick={closeMenu} className="ad-menu__item">
            <LogoutIcon />
            Log Out
          </Link>
        </nav>
      </div>
    </aside>
  );
}
