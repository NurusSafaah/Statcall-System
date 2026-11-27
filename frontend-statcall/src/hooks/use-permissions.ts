import { useCallback, useEffect, useState } from "react";
import { useRole } from "@/hooks/use-role";

function normalizeRoleKey(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function usePermissions() {
  const { role, loading: roleLoading } = useRole();
  const [permissions, setPermissions] = useState<Set<string>>(() => new Set());
  const [fetching, setFetching] = useState<boolean>(true);

  const fetchPermissions = useCallback(async () => {
    if (roleLoading) {
      setFetching(true);
      return;
    }

    if (!role) {
      setPermissions(new Set());
      setFetching(false);
      return;
    }

    setFetching(true);
    try {
      const response = await fetch("http://localhost:8000/api/admin/roles/permissions", {
        headers: { Accept: "application/json" },
      });

      if (response.ok) {
        const data = await response.json();
        const list = Array.isArray(data) ? data : data?.data ?? [];
        const targetRole = normalizeRoleKey(role);

        const enabledKeys = list
          .filter(
            (item: any) =>
              normalizeRoleKey(item.role) === targetRole &&
              (item.is_enabled === true || item.is_enabled === 1 || item.is_enabled === "1")
          )
          .map((item: any) => String(item.permission_key));

        setPermissions(new Set<string>(enabledKeys));
      } else {
        setPermissions(new Set());
      }
    } catch (error) {
      console.error("Gagal menarik permissions:", error);
      setPermissions(new Set());
    } finally {
      setFetching(false);
    }
  }, [role, roleLoading]);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const hasPermission = useCallback(
    (key: string) => {
      if (normalizeRoleKey(role) === "super_admin") return true;
      return permissions.has(key);
    },
    [role, permissions]
  );

  return {
    permissions,
    hasPermission,
    refreshPermissions: fetchPermissions,
    loading: roleLoading || fetching,
    role,
  };
}