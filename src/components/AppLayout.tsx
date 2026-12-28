import type { ReactNode } from "react";
import type { User } from "firebase/auth";
import { Button } from "./ui";

export type AppPage =
  | "Dashboard"
  | "Inventory"
  | "Stock Management"
  | "Suppliers"
  | "Purchase Orders"
  | "Reports"
  | "Settings";

const navigation: { label: AppPage; icon: string }[] = [
  { label: "Dashboard", icon: "dashboard" },
  { label: "Inventory", icon: "inventory" },
  { label: "Stock Management", icon: "stock" },
  { label: "Suppliers", icon: "suppliers" },
  { label: "Purchase Orders", icon: "orders" },
  { label: "Reports", icon: "reports" },
  { label: "Settings", icon: "settings" },
];

function NavigationIcon({ name }: { name: string }) {
  const common = {
    className: "h-5 w-5 shrink-0",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="5" rx="1.5" />
          <rect x="13.5" y="11.5" width="7" height="9" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "inventory":
      return (
        <svg {...common}>
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
          <path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v8.5" />
        </svg>
      );
    case "stock":
      return (
        <svg {...common}>
          <path d="M4 19V5m0 14h16" />
          <path d="m7 15 4-4 3 2 5-6" />
          <path d="M16 7h3v3" />
        </svg>
      );
    case "suppliers":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8m2 3a4.5 4.5 0 0 1 2.5 4.1V20" />
        </svg>
      );
    case "orders":
      return (
        <svg {...common}>
          <path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
          <path d="M14 3.5v5h5M8 13h8M8 17h8" />
        </svg>
      );
    case "reports":
      return (
        <svg {...common}>
          <path d="M4 20V4m0 16h16" />
          <path d="M8 16v-4m4 4V7m4 9v-6m4 6V5" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1 1.2.9-1.2 2.1-1.4-.5a7.8 7.8 0 0 1-1.5.9l-.2 1.5h-2.4l-.3-1.5a7.8 7.8 0 0 1-1.5-.9l-1.4.5-1.2-2.1 1.2-.9a7.5 7.5 0 0 1 0-1.8l-1.2-.9 1.2-2.1 1.4.5a7.8 7.8 0 0 1 1.5-.9l.3-1.5h2.4l.2 1.5a7.8 7.8 0 0 1 1.5.9l1.4-.5 1.2 2.1-1.2.9a7.5 7.5 0 0 1-.1 1.7Z" />
        </svg>
      );
  }
}

function NavLinks({
  activePage,
  onNavigate,
  mobile = false,
}: {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  mobile?: boolean;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className={
        mobile
            ? "flex w-full gap-1 overflow-x-auto px-3 py-2"
          : "flex flex-col gap-1 px-3"
      }
    >
      {navigation.map(({ label, icon }) => {
        const active = activePage === label;
        return (
          <button
            key={label}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onNavigate(label)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
              mobile
                ? "whitespace-nowrap"
                : "w-full"
            } ${
              active
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            <NavigationIcon name={icon} />
            {label}
            {[
              "Stock Management",
              "Suppliers",
              "Purchase Orders",
              "Reports",
              "Settings",
            ].includes(label) && (
              <span className="ml-auto hidden rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-400 sm:inline">
                SOON
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export default function AppLayout({
  user,
  activePage,
  onNavigate,
  onLogout,
  children,
}: {
  user: User;
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const email = user.email ?? "Cafe team";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-slate-950 text-white lg:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white">
            KC
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide">Karl's Cafe</p>
            <p className="mt-0.5 text-xs text-slate-400">Inventory workspace</p>
          </div>
        </div>

        <p className="px-6 pb-3 pt-7 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
          Workspace
        </p>
        <NavLinks activePage={activePage} onNavigate={onNavigate} />

        <div className="mt-auto border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-bold uppercase text-slate-200">
              {email.slice(0, 1)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-200">
                {email}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Signed in</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-xs font-bold text-white">
              KC
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Karl's Cafe
            </span>
          </div>
          <div className="hidden text-sm text-slate-500 lg:block">
            Workspace <span className="px-2 text-slate-300">/</span>
            <span className="font-medium text-slate-800">{activePage}</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden max-w-56 truncate text-sm text-slate-500 sm:block">
              {email}
            </span>
            <Button
              type="button"
              variant="secondary"
              onClick={onLogout}
              className="min-h-9 px-3 py-1.5"
            >
              Sign out
            </Button>
          </div>
        </header>

        <div className="border-b border-slate-200 bg-white lg:hidden">
          <NavLinks
            mobile
            activePage={activePage}
            onNavigate={onNavigate}
          />
        </div>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
