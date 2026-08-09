import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Menu,
  X,
  Home,
  Shirt,
  User,
  Sparkles,
  Search,
  Heart,
  Package,
  Ruler,
  LogOut,
  Settings,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { cn } from "../lib/utils";
import { parseNaturalSearchQuery } from "../lib/search-query";

const DESKTOP_LINKS = [
  { to: "/shop", label: "Shop", end: true },
  { to: "/shop/men", label: "Men", end: false },
  { to: "/shop/women", label: "Women", end: false },
  { to: "/onboarding", label: "Fit", end: false },
];

const MOBILE_SIDEBAR_LINKS = [
  { to: "/shop", label: "Shop all", end: true },
  { to: "/shop/men", label: "Men", end: false },
  { to: "/shop/women", label: "Women", end: false },
  { to: "/onboarding", label: "Fit profile", end: false },
];

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const profileRef = useRef(null);

  const close = () => setOpen(false);

  useEffect(() => {
    setProfileOpen(false);
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onShop =
      location.pathname === "/shop" || location.pathname.startsWith("/shop/");
    if (onShop) {
      const q = new URLSearchParams(location.search).get("q");
      setQuery(q || "");
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    function onDoc(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function onSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      navigate("/shop");
      return;
    }
    const params = new URLSearchParams({ q });
    const parsed = parseNaturalSearchQuery(q);
    const genderMatch = location.pathname.match(/^\/shop\/(men|women)(?:\/|$)/);
    const gender = parsed.gender || genderMatch?.[1];
    if (gender) params.set("gender", gender);
    navigate({ pathname: "/shop", search: `?${params.toString()}` });
  }

  const initial = (user?.name || user?.email || "U").charAt(0).toUpperCase();

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden text-ink">
      <div className="overflow-hidden bg-gradient-to-r from-deep via-[#1a0a10] to-deep py-2 text-paper">
        <div className="marquee-track gap-8 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] sm:gap-10 sm:text-[11px]">
          {[0, 1].map((copy) => (
            <span key={copy} className="flex gap-8 px-4 sm:gap-10 sm:px-5">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-3 w-3 text-accent" />
                main character fits only
              </span>
              <span className="text-accent">free ship over ₹1,999</span>
              <span>size advice before you buy</span>
              <span className="text-glow">new drops weekly</span>
            </span>
          ))}
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/80 shadow-[0_8px_30px_rgba(0,0,0,0.04)] backdrop-blur-2xl">
        <div className="mx-auto flex h-15 max-w-7xl items-center gap-3 px-4 sm:h-[4.25rem] sm:gap-4 sm:px-6">
          <button
            type="button"
            className="tap -ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-stone text-ink transition hover:bg-accent-soft hover:text-accent sm:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="group flex shrink-0 items-center gap-2" onClick={close}>
            <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-sm font-black text-paper shadow-md shadow-accent/30 transition group-hover:scale-105 sm:h-9 sm:w-9">
              F
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              FIT<span className="text-accent">CHECK</span>
            </span>
          </Link>

          <nav className="ml-2 hidden items-center rounded-full bg-stone/80 p-1 ring-1 ring-line lg:flex">
            {DESKTOP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] transition",
                    isActive
                      ? "bg-deep text-paper shadow-sm"
                      : "text-muted hover:bg-paper hover:text-ink"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <nav className="ml-1 hidden items-center gap-1 md:flex lg:hidden">
            {DESKTOP_LINKS.slice(0, 3).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition",
                    isActive ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-2.5">
            {/* Search — where Orders used to sit */}
            <form
              onSubmit={onSearch}
              className="hidden min-w-0 items-center rounded-full bg-stone ring-1 ring-line transition focus-within:ring-accent/40 sm:flex sm:w-44 md:w-56 lg:w-64"
            >
              <Search className="ml-3 h-4 w-4 shrink-0 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search fits…"
                className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted"
                aria-label="Search products"
              />
            </form>

            {user ? (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="tap flex h-9 w-9 items-center justify-center rounded-full bg-stone text-sm font-bold text-ink shadow-sm ring-1 ring-line transition hover:bg-accent-soft hover:text-accent hover:ring-accent/35"
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                >
                  {initial}
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-56 overflow-hidden rounded-2xl border border-line bg-paper shadow-xl shadow-black/10"
                  >
                    <div className="flex items-center gap-3 border-b border-line bg-stone/60 px-4 py-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-paper shadow-md shadow-accent/25">
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{user.name || "You"}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                    <div className="p-1.5">
                      <Link
                        to="/orders"
                        role="menuitem"
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-stone"
                        onClick={() => setProfileOpen(false)}
                      >
                        <Package className="h-4 w-4 text-muted" />
                        Orders
                      </Link>
                      <Link
                        to="/wishlist"
                        role="menuitem"
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-stone"
                        onClick={() => setProfileOpen(false)}
                      >
                        <Heart className="h-4 w-4 text-muted" />
                        Wishlist
                      </Link>
                      <Link
                        to="/onboarding"
                        role="menuitem"
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-stone"
                        onClick={() => setProfileOpen(false)}
                      >
                        <Ruler className="h-4 w-4 text-muted" />
                        Fit profile
                      </Link>
                      {user.role === "admin" && (
                        <Link
                          to="/admin"
                          role="menuitem"
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink transition hover:bg-stone"
                          onClick={() => setProfileOpen(false)}
                        >
                          <Settings className="h-4 w-4 text-muted" />
                          Admin
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          logout();
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-vibrant transition hover:bg-accent-soft"
                      >
                        <LogOut className="h-4 w-4" />
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-muted transition hover:bg-stone hover:text-ink sm:inline"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="hidden rounded-full bg-accent px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-paper shadow-md shadow-accent/25 transition hover:opacity-95 sm:inline"
                >
                  Join
                </Link>
              </>
            )}

            <Link
              to="/cart"
              className="tap relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-deep text-paper shadow-md transition hover:bg-accent active:scale-95"
              onClick={close}
              aria-label="Cart"
            >
              <ShoppingBag className="h-4 w-4" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-paper ring-2 ring-paper">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile search row */}
        <div className="border-t border-line/60 px-4 py-2 sm:hidden">
          <form
            onSubmit={onSearch}
            className="flex items-center rounded-full bg-stone ring-1 ring-line"
          >
            <Search className="ml-3 h-4 w-4 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fits…"
              className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted"
            />
          </form>
        </div>

        {open && (
          <div className="border-t border-line bg-paper/95 px-4 py-4 backdrop-blur-xl sm:hidden">
            <nav className="flex flex-col gap-1.5">
              {MOBILE_SIDEBAR_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={close}
                  className={({ isActive }) =>
                    cn(
                      "rounded-2xl px-4 py-3.5 text-sm font-bold transition",
                      isActive
                        ? "bg-accent text-paper shadow-md shadow-accent/20"
                        : "bg-stone text-ink active:bg-accent-soft"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {user &&
                [
                  { to: "/orders", label: "Orders", end: true },
                  { to: "/wishlist", label: "Wishlist", end: true },
                ].map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={close}
                    className={({ isActive }) =>
                      cn(
                        "rounded-2xl px-4 py-3.5 text-sm font-bold transition",
                        isActive
                          ? "bg-accent text-paper shadow-md shadow-accent/20"
                          : "bg-stone text-ink active:bg-accent-soft"
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    close();
                  }}
                  className="rounded-2xl px-4 py-3.5 text-left text-sm font-bold text-vibrant"
                >
                  Log out
                </button>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={close}
                    className="rounded-full bg-stone py-3 text-center text-sm font-bold text-ink"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={close}
                    className="rounded-full bg-accent py-3 text-center text-sm font-bold text-paper shadow-md shadow-accent/25"
                  >
                    Join
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="w-full min-w-0 pb-nav">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper/95 backdrop-blur-xl sm:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 py-1.5">
          {[
            { to: "/", label: "Home", icon: Home, end: true },
            { to: "/shop", label: "Shop", icon: Shirt, end: true },
            { to: "/cart", label: "Bag", icon: ShoppingBag, end: false, badge: count },
            {
              to: user ? "/onboarding" : "/login",
              label: user ? "Fit" : "You",
              icon: User,
              end: false,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = item.end
              ? location.pathname === item.to
              : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
            return (
              <Link
                key={item.label}
                to={item.to}
                className={cn(
                  "relative flex flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-[10px] font-bold uppercase tracking-wide transition",
                  active ? "bg-accent-soft text-accent" : "text-muted"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
                {item.badge > 0 && (
                  <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] text-paper">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <footer className="mt-16 hidden border-t border-line bg-deep text-paper sm:mt-24 sm:block">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <p className="font-display text-4xl font-extrabold tracking-tight">
              FIT<span className="text-accent">CHECK</span>
            </p>
            <p className="mt-2 max-w-sm text-sm text-white/60">
              Gen-Z fits with size intel — know your size before you buy.
            </p>
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/40">sized for real bodies</p>
        </div>
      </footer>
    </div>
  );
}
