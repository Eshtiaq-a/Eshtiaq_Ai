import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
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

type WorkspaceSceneProps = {
  caption?: string;
};

/**
 * Animated workspace.svg from the GitHub profile README.
 * Day/night follows the visitor's local timezone (06:00–17:59 day, else night).
 */
export function WorkspaceScene({
  caption = "External Monitor Credits Feed — live commit movie from my GitHub profile README",
}: WorkspaceSceneProps) {
  const [theme, setTheme] = useState<WorkspaceTheme>("day");
  const [zoneLabel, setZoneLabel] = useState("local time");
  const [failed, setFailed] = useState(false);
  const src = `${THEME_SRC[theme]}?t=${theme}`;

  useEffect(() => {
    let timer: number | undefined;

    const syncTheme = () => {
      setTheme(resolveWorkspaceTheme());
      setZoneLabel(visitorTimezoneLabel());
      timer = window.setTimeout(syncTheme, msUntilNextThemeFlip());
    };

    syncTheme();
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const themeLabel = theme === "day" ? `DAY · ${zoneLabel}` : `NIGHT · ${zoneLabel}`;

  return (
    <div className="workspace-scene">
      <div className="workspace-frame" data-theme={theme}>
        {!failed ? (
          <object
            key={src}
            data={src}
            type="image/svg+xml"
            className="workspace-object"
            aria-label={`Eshtiaq Ahmad pixel-art developer workspace (${theme} mode for your local time) with MacBook connected to external monitor scrolling multi-branch commit credits`}
            onError={() => setFailed(true)}
          >
            <img
              src={THEME_SRC[theme]}
              alt={`Eshtiaq Ahmad pixel-art developer workspace (${theme} mode for your local time)`}
              className="workspace-img"
              width={988}
              height={504}
            />
          </object>
        ) : (
          <img
            src={THEME_SRC[theme]}
            alt={`Eshtiaq Ahmad pixel-art developer workspace (${theme} mode for your local time)`}
            className="workspace-img"
            width={988}
            height={504}
          />
        )}
      </div>
      <p className="workspace-caption mono">
        <span className="workspace-theme-pill">{themeLabel}</span>
        {caption}{" "}
        <a href={PROFILE_URL} target="_blank" rel="noopener noreferrer">
          View on GitHub <ExternalLink size={12} />
        </a>
      </p>
    </div>
  );
}
