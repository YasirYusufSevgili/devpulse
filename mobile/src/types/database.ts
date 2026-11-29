export type ProjectStatus = "active" | "completed" | "paused";
export type TaskPriority = "low" | "medium" | "high";
export type StudyCategory =
  | "Algorithm"
  | "Project Dev"
  | "System Design"
  | "Security"
  | "Other";

export const STUDY_CATEGORIES: StudyCategory[] = [
  "Algorithm",
  "Project Dev",
  "System Design",
  "Security",
  "Other",
];

export const FOCUS_AREA_PRESETS = [
  "Web",
  "AI / ML",
  "Cybersecurity",
  "Backend & Systems",
  "Mobile",
  "Embedded",
  "DevOps & Cloud",
  "Algorithms",
] as const;

export const CODE_LANGUAGES = [
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
  { value: "rust", label: "Rust" },
  { value: "go", label: "Go" },
  { value: "cpp", label: "C++" },
  { value: "sql", label: "SQL" },
  { value: "bash", label: "Bash" },
] as const;

export interface Profile {
  id: string;
  username: string | null;
  focus_areas: string[];
  daily_goal_minutes: number;
  current_streak: number;
  onboarding_completed: boolean;
  created_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  title: string;
  description: string;
  tech_stack: string[];
  repo_url: string | null;
  status: ProjectStatus;
  progress_percent: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  priority: TaskPriority;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface StudyLog {
  id: string;
  user_id: string;
  project_id: string | null;
  category: StudyCategory;
  title: string;
  notes_markdown: string;
  code_snippet: string;
  code_language: string;
  duration_minutes: number;
  logged_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  project_id: string | null;
  duration_minutes: number;
  completed_at: string;
}
