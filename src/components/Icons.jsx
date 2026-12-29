/** Red "Live" with a pulsing recording dot. */
export const Live = ({ children = "Live" }) => <span className="live-tag"><i aria-hidden="true" />{children}</span>;

/** For parts of a page still loading. The full-screen one is in index.html. */
export const Loading = ({ children }) => (
  <div className="loading" role="status">
    <svg className="spinner" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4a20 20 0 0 1 20 20" /></svg>
    <span className="sr">{children}</span>
  </div>
);

export const Check = () => <svg className="check" viewBox="0 0 12 12" role="img" aria-label="Winner"><path d="M2 6.500 5 9.500 10 2.500" /></svg>;

/** A person and a key, the usual sign for a passkey. */
export const PasskeyIcon = () => (
  <svg className="pk-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9" cy="7" r="4.500" /><path d="M1 21c0-5 3.500-7.500 8-7.500 1.800 0 3.400.4 4.700 1.200V21z" />
    <path fillRule="evenodd" d="M19 9a4 4 0 0 0-1.500 7.700V22l1.500 1.500 2.300-2.300-1.300-1.400 1.300-1.300-1-1.500A4 4 0 0 0 19 9zm0 2a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400z" />
  </svg>
);

export const Trophy = () => (
  <svg className="trophy" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 2h12v2h4v3.500c0 2.700-2 4.700-4.700 5A6 6 0 0 1 13.500 15.300V18H17v4H7v-4h3.500v-2.700A6 6 0 0 1 6.700 12.500C4 12.200 2 10.200 2 7.500V4h4zM6 6H4v1.500c0 1.300.8 2.400 2 2.800zm12 0v4.300c1.200-.4 2-1.500 2-2.800V6z" fillRule="evenodd" />
  </svg>
);

const GOOGLE = [
  ["#4285F4", "M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"],
  ["#34A853", "M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"],
  ["#FBBC05", "M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"],
  ["#EA4335", "M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"],
];
const APPLE = "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";
export const ProviderLogo = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {name === "google" ? GOOGLE.map(([fill, d]) => <path key={fill} fill={fill} d={d} />) : <path fill="currentColor" d={APPLE} />}
  </svg>
);
