import React, { useRef, useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const STORAGE_KEY = "anipulse_search_query";

export default function SearchDropdown() {
  const [query, setQuery] = useState(
    () => localStorage.getItem(STORAGE_KEY) || "",
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (query) {
      localStorage.setItem(STORAGE_KEY, query);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    window.dispatchEvent(
      new CustomEvent("globalSearchChange", { detail: { query } }),
    );
  }, [query]);

  useEffect(() => {
    const onExternal = (e) => {
      const q = e.detail?.query ?? "";
      setQuery((prev) => (prev === q ? prev : q));
    };
    window.addEventListener("globalSearchChange", onExternal);
    return () => window.removeEventListener("globalSearchChange", onExternal);
  }, []);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const isMobile = window.matchMedia("(max-width: 900px)").matches;
        if (isMobile) setMobileOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
      if (
        e.key === "Escape" &&
        (document.activeElement === inputRef.current ||
          document.activeElement?.id === "dashboardSearch")
      ) {
        setQuery("");
        inputRef.current?.blur();
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleChange = (e) => {
    const value = e.target.value;
    setQuery(value);
    if (value.trim() && location.pathname !== "/anime-list") {
      navigate("/anime-list");
    }
  };

  const openMobile = useCallback(
    (e) => {
      e.stopPropagation();
      const isMobile = window.matchMedia("(max-width: 900px)").matches;
      if (isMobile && !mobileOpen) {
        setMobileOpen(true);
        setTimeout(() => inputRef.current?.focus(), 50);
      } else {
        inputRef.current?.focus();
      }
    },
    [mobileOpen],
  );

  const closeMobile = useCallback((e) => {
    e.stopPropagation();
    setMobileOpen(false);
    inputRef.current?.blur();
  }, []);

  return (
    <div ref={ref} className={`header-search${mobileOpen ? " is-open" : ""}`}>
      <input
        ref={inputRef}
        type="text"
        id="dashboardSearch"
        className="header-search__input"
        value={query}
        onChange={handleChange}
        placeholder="Search anime..."
        aria-label="Search anime"
        autoComplete="off"
      />

      <button
        type="button"
        className="header-search__search-btn"
        aria-label="Search"
        onClick={openMobile}
      >
        <i className="fas fa-search" aria-hidden="true" />
      </button>

      <button
        type="button"
        className="header-search__close-btn"
        aria-label="Close search"
        onClick={closeMobile}
      >
        <i className="fas fa-xmark" aria-hidden="true" />
      </button>
    </div>
  );
}
