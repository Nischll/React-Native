import { ModuleItem } from "@/src/types/auth.types";

/** True when the signed-in user's modules include Amenity Management. */
export function hasAmenityManagementAccess(
  modules: ModuleItem[] | null | undefined,
): boolean {
  if (!modules?.length) return false;
  for (const mod of modules) {
    const path = (mod.path || "").replace(/^\//, "").toLowerCase();
    const code = (mod.code || "").toUpperCase();
    if (path.includes("amenity-management") || code === "AM") return true;
    if (hasAmenityManagementAccess(mod.moduleList)) return true;
  }
  return false;
}
