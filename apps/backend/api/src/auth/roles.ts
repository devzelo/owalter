import type { Role } from "@owalter/contracts";

/**
 * Maps a user's stored `userType` to a role. Anything unrecognised gets no
 * role and therefore no access (deny by default, BAA §8.3).
 */
export function roleForUserType(userType: string | null | undefined): Role | null {
  if (userType === "patient") return "patient";
  if (userType === "doctor") return "therapist";
  return null;
}
