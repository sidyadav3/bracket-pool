import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { toggleTheme, useTheme } from "./lib/theme.js";
import { PoolProvider, usePool } from "./lib/pool.jsx";
import { Live, Loading } from "./components/Icons.jsx";
import Home from "./pages/Home.jsx";
import { Entry, Results, Scores, Standings } from "./pages/Season.jsx";
import Rules from "./pages/Rules.jsx";
import { Account, Login } from "./pages/Account.jsx";
import { Editor, MyBrackets } from "./pages/My.jsx";
import Admin from "./pages/Admin.jsx";

function Header() {
  const { season, seasons, user, profile, isAdmin, games } = usePool();
  const go = useNavigate();
  const { pathname } = useLocation();
  const y = season?.year;
  const years = seasons.filter((s) => s.regions).map((s) => s.year);
  const live = games.filter((g) => g.state === "in").length;
  const switchYear = (e) => {
    const page = pathname.match(/^\/\d+\/(standings|scores|bracket)/)?.[1] || "";
    go(`/${e.target.value}/${page}`);
  };
  // Tapping the account icon again, while it's highlighted, goes back home.
  const acct = user ? "/account" : "/login";
  const onAcct = pathname === acct;
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const other = useTheme() === "dark" ? "Light mode" : "Dark mode";
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <header className={`top ${open ? "is-open" : ""}`}>
      <Link className="brand" to="/" onClick={() => setOpen(false)}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" /><path d="M2 16h28M16 2v28M6 6.2c5.500 5.300 5.500 14.300 0 19.600M26 6.2c-5.500 5.300-5.500 14.300 0 19.600" /></svg>
        Price Madness
      </Link>
      {live > 0 && <Link className="live-link" to={`/${y}/scores`}><Live>{live} live</Live></Link>}
      <button type="button" className="theme-btn" aria-label={other} title={other} onClick={toggleTheme}>
        <svg viewBox="0 0 28 28" aria-hidden="true">
          {other === "Light mode"
            ? <><circle cx="14" cy="14" r="5" /><path d="M14 2v4M14 22v4M2 14h4M22 14h4M5.5 5.500l2.8 2.800M19.7 19.700l2.8 2.800M5.5 22.500l2.8-2.800M19.7 8.300l2.8-2.8" /></>
            : <path d="M23.5 17A10.5 10.5 0 0 1 11 4.500a10.5 10.5 0 1 0 12.5 12.500z" />}
        </svg>
      </button>
      <Link className={`acct ${onAcct ? "active" : ""}`} to={onAcct ? "/" : acct} title={onAcct ? "Back to home" : undefined} onClick={() => setOpen(false)}>
        <svg viewBox="0 0 28 28" aria-hidden="true" className={user ? "filled" : ""}><circle cx="14" cy="9" r="5.5" /><path d="M3.5 25.5c0-6 4.5-8.5 10.5-8.500s10.5 2.5 10.5 8.500z" /></svg>
        <span>{user ? profile?.display_name || "Account" : "Log in"}</span>
      </Link>
      <button ref={toggle} type="button" className={`menu-btn ${live ? "has-live" : ""}`} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <span className="sr">Menu</span>
        <svg viewBox="0 0 28 28" aria-hidden="true"><path d={open ? "M5 5l18 18M23 5L5 23" : "M2 6h24M2 14h24M2 22h24"} /></svg>
      </button>
      {/* Clicking the page you're already on doesn't change the address, so close on any link. */}
      <div id="menu" className="menu" onClick={(e) => e.target.closest("a") && setOpen(false)}>
        {years.length > 1
          ? <label className="year"><span>Season</span><select value={y} onChange={switchYear}>{years.map((n) => <option key={n}>{n}</option>)}</select></label>
          : <span className="year">{y}</span>}
        <nav aria-label="Main">
          <NavLink end to={`/${y}`} className={({ isActive }) => (isActive || pathname === "/" ? "active" : "")}>Home</NavLink>
          <NavLink to="/my">My brackets</NavLink>
          <NavLink to={`/${y}/standings`}>Standings</NavLink>
          <NavLink to={`/${y}/scores`}>Scores{live > 0 && <Live>{live} live</Live>}</NavLink>
          <NavLink to={`/${y}/bracket`}>Bracket</NavLink>
          <NavLink to="/rules">Rules</NavLink>
        </nav>
        {isAdmin && <div className="who"><NavLink to="/admin">Admin</NavLink></div>}
      </div>
    </header>
  );
}

function Shell() {
  const { loading, error, season, toast, reload } = usePool();
  const { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  useLayoutEffect(() => { document.getElementById("splash").hidden = !loading; }, [loading]);
  if (loading) return null;
  if (error || !season) return <div className="full-msg"><p>The pool couldn't be loaded. Check your connection and try again.</p><button type="button" className="btn btn-main" onClick={reload}>Try again</button></div>;
  return (
    <>
      <Header />
      <main><Outlet /></main>
      <footer>
        © 2026 Sid Yadav
        <a href="https://github.com/sidyadav3/bracket-pool" target="_blank" rel="noopener noreferrer" aria-label="Source code on GitHub">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" /></svg>
        </a>
      </footer>
      <div aria-live="polite">{toast && <div key={toast.id} className={`toast ${toast.bad ? "bad" : ""}`}>{toast.text}</div>}</div>
    </>
  );
}

function RequireUser({ admin }) {
  const { authReady, user, profile, isAdmin } = usePool();
  const { pathname } = useLocation();
  if (!authReady || (user && !profile)) return <Loading>Loading your account</Loading>;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (admin && !isAdmin) return <div className="page-head"><h1>Admins only</h1><p>Ask whoever runs the pool for access.</p></div>;
  return <Outlet />;
}

function YearCheck() {
  const { seasons } = usePool();
  const { year } = useParams();
  return seasons.some((s) => s.regions && String(s.year) === year) ? <Outlet /> : <NotFound />;
}

const NotFound = () => <div className="page-head"><h1>Page not found</h1><p><Link to="/">Go to the home page</Link></p></div>;

// A different bracket gets a fresh editor. The first save of a new one keeps the same editor
// even though its address changes, so picks made while it was saving aren't lost.
function EditorPage() {
  const { id } = useParams();
  const { state } = useLocation();
  return <Editor key={state?.editor || id} />;
}

export default function App() {
  return (
    <PoolProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="rules" element={<Rules />} />
          <Route path="login" element={<Login />} />
          <Route element={<RequireUser />}>
            <Route path="my" element={<MyBrackets />} />
            <Route path="my/:id" element={<EditorPage />} />
            <Route path="account" element={<Account />} />
          </Route>
          <Route element={<RequireUser admin />}><Route path="admin" element={<Admin />} /></Route>
          <Route path=":year" element={<YearCheck />}>
            <Route index element={<Home />} />
            <Route path="standings" element={<Standings />} />
            <Route path="scores" element={<Scores />} />
            <Route path="bracket" element={<Results />} />
            <Route path="brackets/:id" element={<Entry />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </PoolProvider>
  );
}
