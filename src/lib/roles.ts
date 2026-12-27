export type Role = "athlete" | "coach" | "org" | "admin";
export const ROLES: { id: Role; label: string }[] = [
  { id: "athlete", label: "Athlete" },
  { id: "coach", label: "Coach" },
  { id: "org", label: "Organisation" },
  { id: "admin", label: "Admin" },
];
