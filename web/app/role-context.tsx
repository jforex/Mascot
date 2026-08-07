"use client";

// Which half of the product the visitor is using. The landing page forks into
// these two; the nav bar renders a different tab set for each.
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";

export type Role = "provider" | "claimer" | null;

const STORAGE_KEY = "mascot.role";

// Routes that imply a role, so deep links and refreshes settle on the right nav
// without the landing cards having to be clicked first.
const ROUTE_ROLES: Record<string, Exclude<Role, null>> = {
  "/dashboard": "provider",
  "/policy": "provider",
  "/enroll": "provider",
  "/vault": "provider",
  "/provider": "provider",
  "/provider/vault": "provider",
  "/provider/policy": "provider",
  "/provider/policies": "provider",
  "/provider/enroll": "provider",
  "/claim": "claimer",
};

export function roleForPath(pathname: string): Role {
  return ROUTE_ROLES[pathname] ?? null;
}

interface RoleContextValue {
  role: Role;
  setRole: (role: Role) => void;
  clearRole: () => void;
  /** False until the stored role has been read, so the nav can avoid flashing. */
  ready: boolean;
}

const RoleContext = createContext<RoleContextValue>({
  role: null,
  setRole: () => {},
  clearRole: () => {},
  ready: false,
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<Role>(null);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

  // Read the persisted role once on mount. This runs in an effect rather than
  // in the initial state so server and first client render agree — reading
  // localStorage during render would desync hydration.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "provider" || saved === "claimer") setRoleState(saved);
    } catch {
      // Private mode or storage disabled — fall back to route inference.
    }
    setReady(true);
  }, []);

  // The current route is the stronger signal: navigating into a provider page
  // means you're acting as a provider, whatever was stored earlier.
  useEffect(() => {
    if (!pathname) return;
    const inferred = roleForPath(pathname);
    if (inferred && inferred !== role) {
      setRoleState(inferred);
      try {
        window.localStorage.setItem(STORAGE_KEY, inferred);
      } catch {
        // Non-fatal: role still lives in memory for this session.
      }
    }
  }, [pathname, role]);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    try {
      if (next) window.localStorage.setItem(STORAGE_KEY, next);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Non-fatal.
    }
  }, []);

  const clearRole = useCallback(() => setRole(null), [setRole]);

  return (
    <RoleContext.Provider value={{ role, setRole, clearRole, ready }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  return useContext(RoleContext);
}
