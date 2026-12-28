import { useEffect, useState } from "react";
import { ExternalLink, Moon, Sun } from "lucide-react";
import {
  msUntilNextThemeFlip,
  resolveWorkspaceTheme,
  visitorTimezoneLabel,
  type WorkspaceTheme,
} from "../lib/workspaceTheme";

const PROFILE_URL = "https://github.com/Eshtiaq-a";

const THEME_SRC: Record<WorkspaceTheme, string> = {
  day: "/github-readme/workspace-day.svg",
  night: "/github-readme/workspace-night.svg",
};

/**
 * Animated workspace.svg synced daily from the GitHub profile README.
 * Day/night follows the visitor's local timezone (06:00–17:59 day, else night).
 */
export function WorkspaceScene() {
  const [theme, setTheme] = useState<WorkspaceTheme>(() => resolveWorkspaceTheme());
  const [zoneLabel, setZoneLabel] = useState(() => visitorTimezoneLabel());
  const [failed, setFailed] = useState(false);
  const src = `${THEME_SRC[theme]}?t=${theme}`;

  useEffect(() => {
    let timer: number | undefined;

    const syncTheme = () => {
      setTheme(resolveWorkspaceTheme());
      setZoneLabel(visitorTimezoneLabel());
      timer = window.setTimeout(syncTheme, msUntilNextThemeFlip());
    };

    timer = window.setTimeout(syncTheme, msUntilNextThemeFlip());
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const altText = `Eshtiaq Ahmad pixel-art developer desk in ${theme} lighting for ${zoneLabel}, showing a laptop connected to an external monitor scrolling recent GitHub commit credits`;

  return (
    <div className="workspace-scene">
      <div className="workspace-bar">
        <div className="workspace-status-group mono">
          <span className="pixel-badge" data-theme={theme}>
            {theme === "day" ? (
              <Sun size={12} aria-hidden="true" />
            ) : (
              <Moon size={12} aria-hidden="true" />
            )}
            <span>{theme === "day" ? "Day mode" : "Night mode"}</span>
          </span>
          <span className="workspace-zone">{zoneLabel}</span>
        </div>
        <a
          className="workspace-link mono"
          href={PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open profile README <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>

      <div className="workspace-frame" data-theme={theme}>
        {!failed ? (
          <object
            key={src}
            data={src}
            type="image/svg+xml"
            className="workspace-object"
            width={988}
            height={504}
            aria-label={altText}
            onError={() => setFailed(true)}
          >
            <img
              src={THEME_SRC[theme]}
              alt={altText}
              className="workspace-img"
              width={988}
              height={504}
              loading="lazy"
            />
          </object>
        ) : (
          <img
            src={THEME_SRC[theme]}
            alt={altText}
            className="workspace-img"
            width={988}
            height={504}
            loading="lazy"
          />
        )}
      </div>
    </div>
  );
}
