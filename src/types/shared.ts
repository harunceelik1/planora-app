export type Subtask = {
  title: string;
  area: "Frontend" | "Backend" | "Database" | "DevOps" | "Testing" | "Design";
  description: string;
  storyPoints: number;
};

export type UpdateProfileInput = {
  name?: string | null;
  location?: string | null;
  jobTitle?: string | null;
  timezone?: string | null;
  birthdate?: string | null;
  phone?: string | null;
  bio?: string | null;
  image?: string | null;
};
