import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  Compass,
  FileText,
  FolderGit2,
  Hash,
  Search,
  Terminal,
  X,
} from "lucide-react";

export type CommandPaletteProject = {
  id: string;
  title: string;
  sourceUrl: string;
  liveUrl?: string;
  tag: string;
};

export type CommandPaletteRoute = "/" | "/privacy" | "/terms" | "/admin/submit";

export type CommandPaletteProps = {
  open: boolean;
  onClose: () => void;
  onToggle?: () => void;
  projects: CommandPaletteProject[];
  onNavigateSection: (id: string) => void;
  onNavigateRoute: (route: CommandPaletteRoute) => void;
  onOpenTelemetry: () => void;
};

type CommandGroup = "Sections" | "Projects" | "Tools & Pages";

type CommandItem = {
  id: string;
  group: CommandGroup;
  label: string;
  meta: string;
  keywords: string;
  kind: "section" | "project" | "route" | "telemetry";
  run: () => void;
};

const SECTION_LINKS: ReadonlyArray<{ id: string; label: string; meta: string; keywords: string }> = [
  { id: "hero", label: "Overview", meta: "Top of page", keywords: "home intro hero summary" },
  { id: "work", label: "Selected Work", meta: "Featured builds & repos", keywords: "projects github portfolio code" },
  { id: "architecture", label: "Architecture Pipeline", meta: "Inputs, engine & outputs", keywords: "beam system data pipeline ai" },
  { id: "credentials", label: "Credentials & Milestones", meta: "Certifications & hackathons", keywords: "nasa openai google awards clubs" },
  { id: "contact", label: "Contact", meta: "Email & profiles", keywords: "email github linkedin hire reach" },
];

export function CommandPalette({
  open,
  onClose,
  onToggle,
  projects,
  onNavigateSection,
  onNavigateRoute,
  onOpenTelemetry,
}: CommandPaletteProps) {
  const prefersReduced = useReducedMotion();
  const listboxId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // Global Cmd+K / Ctrl+K shortcut and Escape handler
  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (onToggle) {
          onToggle();
        } else if (open) {
          onClose();
        }
        return;
      }
      if (open && event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [open, onClose, onToggle]);

  // Focus management when opening / closing
  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [open]);

  const allCommands = useMemo<CommandItem[]>(() => {
    const sections: CommandItem[] = SECTION_LINKS.map((sec) => ({
      id: `section-${sec.id}`,
      group: "Sections",
      label: sec.label,
      meta: sec.meta,
      keywords: `${sec.label} ${sec.meta} ${sec.keywords}`.toLowerCase(),
      kind: "section",
      run: () => onNavigateSection(sec.id),
    }));

    const projectItems: CommandItem[] = projects.map((proj) => {
      const destination = proj.liveUrl || proj.sourceUrl;
      return {
        id: `project-${proj.id}`,
        group: "Projects",
        label: proj.title,
        meta: proj.tag,
        keywords: `${proj.title} ${proj.tag} ${proj.sourceUrl} ${proj.liveUrl ?? ""}`.toLowerCase(),
        kind: "project",
        run: () => {
          window.open(destination, "_blank", "noopener,noreferrer");
        },
      };
    });

    const utilityItems: CommandItem[] = [
      {
        id: "tool-telemetry",
        group: "Tools & Pages",
        label: "Open request telemetry",
        meta: "Live browser fetch diagnostics",
        keywords: "telemetry diagnostics api status github rate limit",
        kind: "telemetry",
        run: () => onOpenTelemetry(),
      },
      {
        id: "route-home",
        group: "Tools & Pages",
        label: "Portfolio home",
        meta: "/",
        keywords: "home root portfolio index",
        kind: "route",
        run: () => onNavigateRoute("/"),
      },
      {
        id: "route-admin-submit",
        group: "Tools & Pages",
        label: "Submit project curation",
        meta: "/admin/submit",
        keywords: "admin submit curation form",
        kind: "route",
        run: () => onNavigateRoute("/admin/submit"),
      },
      {
        id: "route-privacy",
        group: "Tools & Pages",
        label: "Privacy Policy",
        meta: "/privacy",
        keywords: "privacy policy cookies storage data",
        kind: "route",
        run: () => onNavigateRoute("/privacy"),
      },
      {
        id: "route-terms",
        group: "Tools & Pages",
        label: "Terms & Conditions",
        meta: "/terms",
        keywords: "terms conditions license legal",
        kind: "route",
        run: () => onNavigateRoute("/terms"),
      },
    ];

    return [...sections, ...projectItems, ...utilityItems];
  }, [projects, onNavigateSection, onNavigateRoute, onOpenTelemetry]);

  const filteredCommands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return allCommands;
    return allCommands.filter((item) => item.keywords.includes(trimmed));
  }, [allCommands, query]);

  // Keep activeIndex in bounds when filter changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Scroll active item into view smoothly
  useEffect(() => {
    if (!open) return;
    const activeItem = filteredCommands[activeIndex];
    if (!activeItem) return;
    const el = document.getElementById(`${listboxId}-${activeItem.id}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, filteredCommands, listboxId, open]);

  const groupedCommands = useMemo(() => {
    const order: CommandGroup[] = ["Sections", "Projects", "Tools & Pages"];
    return order
      .map((group) => ({
        group,
        items: filteredCommands.filter((item) => item.group === group),
      }))
      .filter((section) => section.items.length > 0);
  }, [filteredCommands]);

  function executeCommand(item: CommandItem) {
    onClose();
    item.run();
  }

  function handleDialogKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filteredCommands.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredCommands.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (filteredCommands.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
      }
    } else if (event.key === "Enter") {
      const selected = filteredCommands[activeIndex];
      if (selected) {
        event.preventDefault();
        executeCommand(selected);
      }
    } else if (event.key === "Tab" && dialogRef.current) {
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'input, button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function renderIcon(kind: CommandItem["kind"]) {
    const props = { size: 15, strokeWidth: 1.85, "aria-hidden": true as const };
    switch (kind) {
      case "section":
        return <Hash {...props} />;
      case "project":
        return <FolderGit2 {...props} />;
      case "telemetry":
        return <Activity {...props} />;
      case "route":
        return <FileText {...props} />;
    }
  }

  const activeItem = filteredCommands[activeIndex];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="cmd-backdrop"
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
          transition={prefersReduced ? { duration: 0 } : { duration: 0.16 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            className="cmd-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
            transition={prefersReduced ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }}
            onKeyDown={handleDialogKeyDown}
            data-lenis-prevent
          >
            <div className="cmd-search-bar">
              <Search size={16} strokeWidth={1.85} className="cmd-search-icon" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                className="cmd-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Jump to a section, project, or page..."
                role="combobox"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-activedescendant={activeItem ? `${listboxId}-${activeItem.id}` : undefined}
                aria-label="Search sections, projects, and pages"
                autoComplete="off"
                spellCheck={false}
              />
              {query && (
                <button
                  type="button"
                  className="cmd-clear-input-btn"
                  aria-label="Clear search query"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <X size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="cmd-close-btn"
                aria-label="Close command palette"
                onClick={onClose}
              >
                <span className="cmd-kbd">Esc</span>
              </button>
            </div>

            <div
              id={listboxId}
              className="cmd-results"
              role="listbox"
              aria-label="Command results"
            >
              {groupedCommands.length === 0 ? (
                <div className="cmd-empty" role="status">
                  <Compass size={20} strokeWidth={1.75} aria-hidden="true" className="cmd-empty-icon" />
                  <p className="cmd-empty-text">No matching sections or projects</p>
                  <button
                    type="button"
                    className="cmd-empty-clear-btn"
                    onClick={() => {
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                groupedCommands.map((section) => (
                  <div key={section.group} className="cmd-group">
                    <div className="cmd-group-label">{section.group}</div>
                    {section.items.map((item) => {
                      const flatIndex = filteredCommands.findIndex((c) => c.id === item.id);
                      const isSelected = flatIndex === activeIndex;
                      return (
                        <button
                          key={item.id}
                          id={`${listboxId}-${item.id}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className="cmd-option"
                          data-active={isSelected ? "true" : "false"}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => executeCommand(item)}
                        >
                          <span className="cmd-option-icon">{renderIcon(item.kind)}</span>
                          <span className="cmd-option-copy">
                            <span className="cmd-option-label">{item.label}</span>
                            <span className="cmd-option-meta">{item.meta}</span>
                          </span>
                          {item.kind === "project" && (
                            <ArrowUpRight
                              size={14}
                              strokeWidth={1.85}
                              className="cmd-option-ext"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="cmd-footer">
              <span className="cmd-footer-hint">
                <Terminal size={13} strokeWidth={1.85} aria-hidden="true" />
                <span>Use ↑↓ to move · Enter to open · ⌘K to toggle</span>
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
