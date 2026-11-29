import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

const LOCAL_SVG = "/github-readme/workspace.svg";
const LIVE_SVG =
  "https://cdn.jsdelivr.net/gh/Eshtiaq-a/Eshtiaq-a@main/assets/workspace.svg";
const PROFILE_URL = "https://github.com/Eshtiaq-a";

type WorkspaceSceneProps = {
  caption?: string;
};

/**
 * Renders the animated pixel-art workspace.svg from the GitHub profile README.
 * Uses <object> so CSS animations inside the SVG (scrolling commit credits, cat,
 * steam, clock, stars) run with the same behavior as on GitHub.
 */
export function WorkspaceScene({
  caption = "External Monitor Credits Feed — live commit movie from my GitHub profile README",
}: WorkspaceSceneProps) {
  const [src, setSrc] = useState(LOCAL_SVG);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const probe = new Image();
    probe.onload = () => {
      if (active) setSrc(`${LIVE_SVG}?t=${Date.now()}`);
    };
    probe.onerror = () => {
      if (active) setSrc(`${LOCAL_SVG}?t=${Date.now()}`);
    };
    probe.src = `${LIVE_SVG}?t=${Date.now()}`;
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="workspace-scene">
      <div className="workspace-frame">
        {!failed ? (
          <object
            key={src}
            data={src}
            type="image/svg+xml"
            className="workspace-object"
            aria-label="Eshtiaq Ahmad pixel-art developer workspace with MacBook connected to external monitor scrolling multi-branch commit credits"
            onError={() => setFailed(true)}
          >
            <img
              src={LOCAL_SVG}
              alt="Eshtiaq Ahmad pixel-art developer workspace with MacBook connected to external monitor scrolling multi-branch commit credits"
              className="workspace-img"
              width={988}
              height={504}
            />
          </object>
        ) : (
          <img
            src={LOCAL_SVG}
            alt="Eshtiaq Ahmad pixel-art developer workspace with MacBook connected to external monitor scrolling multi-branch commit credits"
            className="workspace-img"
            width={988}
            height={504}
          />
        )}
      </div>
      <p className="workspace-caption mono">
        {caption}{" "}
        <a href={PROFILE_URL} target="_blank" rel="noopener noreferrer">
          View on GitHub <ExternalLink size={12} />
        </a>
      </p>
    </div>
  );
}
