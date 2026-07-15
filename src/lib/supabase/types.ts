export type AppRole = "student" | "teacher" | "admin";
export type CourseMemberRole = "student" | "teacher";
export type SubmissionStatus = "submitted" | "graded" | "returned";
export type ProgressStatus = "not_started" | "in_progress" | "completed";
export type NotificationType =
  | "submission_received"
  | "submission_graded"
  | "submission_returned"
  | "system";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  role: AppRole;
  created_at: string;
  updated_at: string;
};

export type Course = {
  id: string;
  title: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type CourseMember = {
  id: string;
  course_id: string;
  user_id: string;
  role: CourseMemberRole;
  joined_at: string;
};

export type Assignment = {
  id: string;
  course_id: string;
  title: string;
  description_md: string | null;
  due_at: string;
  allow_late: boolean;
  max_score: number;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Submission = {
  id: string;
  assignment_id: string;
  user_id: string;
  submission_url: string;
  note: string | null;
  submitted_at: string;
  score: number | null;
  feedback_md: string | null;
  graded_by: string | null;
  graded_at: string | null;
  status: SubmissionStatus;
  is_late: boolean;
  created_at: string;
  updated_at: string;
};

export type Progress = {
  id: string;
  user_id: string;
  assignment_id: string;
  status: ProgressStatus;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

/**
 * Minimal Database shape for @supabase/supabase-js.
 * Nested select joins are typed at call sites (hand-maintained until gen types).
 */
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string;
          role?: AppRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Profile>;
        Relationships: [];
      };
      courses: {
        Row: Course;
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Course>;
        Relationships: [];
      };
      course_members: {
        Row: CourseMember;
        Insert: {
          id?: string;
          course_id: string;
          user_id: string;
          role?: CourseMemberRole;
          joined_at?: string;
        };
        Update: Partial<CourseMember>;
        Relationships: [];
      };
      assignments: {
        Row: Assignment;
        Insert: {
          id?: string;
          course_id: string;
          title: string;
          description_md?: string | null;
          due_at: string;
          allow_late?: boolean;
          max_score?: number;
          is_published?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Assignment>;
        Relationships: [];
      };
      submissions: {
        Row: Submission;
        Insert: {
          id?: string;
          assignment_id: string;
          user_id: string;
          submission_url: string;
          note?: string | null;
          submitted_at?: string;
          score?: number | null;
          feedback_md?: string | null;
          graded_by?: string | null;
          graded_at?: string | null;
          status?: SubmissionStatus;
          is_late?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Submission>;
        Relationships: [];
      };
      progress: {
        Row: Progress;
        Insert: {
          id?: string;
          user_id: string;
          assignment_id: string;
          status?: ProgressStatus;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Progress>;
        Relationships: [];
      };
      notifications: {
        Row: Notification;
        Insert: {
          id?: string;
          user_id: string;
          type?: NotificationType;
          title: string;
          body?: string | null;
          payload?: Record<string, unknown>;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Notification>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      app_role: AppRole;
      course_member_role: CourseMemberRole;
      submission_status: SubmissionStatus;
      progress_status: ProgressStatus;
      notification_type: NotificationType;
    };
    CompositeTypes: Record<string, never>;
  };
};

/** Loose client typing helper for nested selects until types are generated. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LooseQuery = any;
