import { useState } from "react";
import { useTheme } from "../lib/theme.js";

// Wake Forest and UTEP: the dark-background logo is the same colour as the team's own.
const BLENDS_IN = new Set(["154", "2638"]);

/** Team logo from ESPN. onColor: sits directly on the team colour, so always use the version for dark backgrounds. */
export default function Logo({ id, size = 24, onColor = false }) {
  const theme = useTheme();
  const light = onColor ? BLENDS_IN.has(String(id)) : theme === "light";
  const [failed, setFailed] = useState(null);
  if (!(Number(id) > 0) || failed === id) return null;
  const src = (px) => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/${light ? "500" : "500-dark"}/${id}.png&w=${px}&h=${px}`;
  // The team's name is always written next to it, so the image needs no text of its own.
  return <img className="logo" src={src(size * 2)} width={size} height={size} alt="" loading="lazy" decoding="async" onError={() => setFailed(id)} />;
}
