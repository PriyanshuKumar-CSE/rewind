export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      academic_periods: {
        Row: {
          archived_at: string | null;
          created_at: string;
          ends_on: string | null;
          id: string;
          name: string;
          owner_id: string;
          starts_on: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          name: string;
          owner_id?: string;
          starts_on?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          name?: string;
          owner_id?: string;
          starts_on?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      exam_papers: {
        Row: {
          created_at: string;
          exam_session: string | null;
          exam_year: number | null;
          owner_id: string;
          resource_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exam_session?: string | null;
          exam_year?: number | null;
          owner_id?: string;
          resource_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          exam_session?: string | null;
          exam_year?: number | null;
          owner_id?: string;
          resource_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_papers_resource_same_owner_fkey";
            columns: ["resource_id", "owner_id"];
            isOneToOne: true;
            referencedRelation: "resources";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      exam_question_topics: {
        Row: {
          created_at: string;
          owner_id: string;
          question_id: string;
          topic_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          owner_id?: string;
          question_id: string;
          topic_id: string;
        };
        Update: {
          created_at?: string;
          owner_id?: string;
          question_id?: string;
          topic_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_question_topics_question_fkey";
            columns: ["question_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "exam_questions";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "exam_question_topics_topic_fkey";
            columns: ["topic_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "syllabus_topics";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      exam_questions: {
        Row: {
          created_at: string;
          embedding: string | null;
          embedding_model: string | null;
          id: string;
          label: string;
          marks: number | null;
          owner_id: string;
          page_number: number | null;
          position: number;
          resource_id: string;
          section: string | null;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          embedding?: string | null;
          embedding_model?: string | null;
          id?: string;
          label: string;
          marks?: number | null;
          owner_id?: string;
          page_number?: number | null;
          position: number;
          resource_id: string;
          section?: string | null;
          text: string;
        };
        Update: {
          created_at?: string;
          embedding?: string | null;
          embedding_model?: string | null;
          id?: string;
          label?: string;
          marks?: number | null;
          owner_id?: string;
          page_number?: number | null;
          position?: number;
          resource_id?: string;
          section?: string | null;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_questions_paper_fkey";
            columns: ["resource_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "exam_papers";
            referencedColumns: ["resource_id", "owner_id"];
          },
        ];
      };
      resource_chunks: {
        Row: {
          chunk_index: number;
          content: string;
          created_at: string;
          embedding: string;
          id: string;
          owner_id: string;
          page_number: number;
          resource_id: string;
        };
        ComputedFields: never;
        Insert: {
          chunk_index: number;
          content: string;
          created_at?: string;
          embedding: string;
          id?: string;
          owner_id?: string;
          page_number: number;
          resource_id: string;
        };
        Update: {
          chunk_index?: number;
          content?: string;
          created_at?: string;
          embedding?: string;
          id?: string;
          owner_id?: string;
          page_number?: number;
          resource_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resource_chunks_page_fkey";
            columns: ["resource_id", "page_number"];
            isOneToOne: false;
            referencedRelation: "resource_pages";
            referencedColumns: ["resource_id", "page_number"];
          },
          {
            foreignKeyName: "resource_chunks_resource_same_owner_fkey";
            columns: ["resource_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      resource_pages: {
        Row: {
          content: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          owner_id: string;
          page_number: number;
          resource_id: string;
          search_vector: unknown;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          owner_id?: string;
          page_number: number;
          resource_id: string;
          search_vector?: never;
        };
        Update: {
          content?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          owner_id?: string;
          page_number?: number;
          resource_id?: string;
          search_vector?: never;
        };
        Relationships: [
          {
            foreignKeyName: "resource_pages_resource_same_owner_fkey";
            columns: ["resource_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      resources: {
        Row: {
          archived_at: string | null;
          content_sha256: string;
          created_at: string;
          embedding_model: string | null;
          file_name: string;
          id: string;
          kind: string;
          mime_type: string;
          ocr_model: string | null;
          owner_id: string;
          page_count: number | null;
          search_vector: unknown;
          size_bytes: number;
          status: string;
          status_message: string | null;
          storage_path: string;
          subject_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          content_sha256: string;
          created_at?: string;
          embedding_model?: string | null;
          file_name: string;
          id?: string;
          kind?: string;
          mime_type: string;
          ocr_model?: string | null;
          owner_id?: string;
          page_count?: number | null;
          search_vector?: never;
          size_bytes: number;
          status?: string;
          status_message?: string | null;
          storage_path: string;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          content_sha256?: string;
          created_at?: string;
          embedding_model?: string | null;
          file_name?: string;
          id?: string;
          kind?: string;
          mime_type?: string;
          ocr_model?: string | null;
          owner_id?: string;
          page_count?: number | null;
          search_vector?: never;
          size_bytes?: number;
          status?: string;
          status_message?: string | null;
          storage_path?: string;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resources_subject_same_owner_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      study_sessions: {
        Row: {
          completed_at: string | null;
          created_at: string;
          id: string;
          kind: string;
          minutes: number;
          owner_id: string;
          pinned: boolean;
          position: number;
          status: string;
          study_date: string;
          subject_id: string;
          topic_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          kind: string;
          minutes: number;
          owner_id?: string;
          pinned?: boolean;
          position?: number;
          status?: string;
          study_date: string;
          subject_id: string;
          topic_id?: string | null;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          minutes?: number;
          owner_id?: string;
          pinned?: boolean;
          position?: number;
          status?: string;
          study_date?: string;
          subject_id?: string;
          topic_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "study_sessions_subject_same_owner_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "study_sessions_topic_same_owner_fkey";
            columns: ["topic_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "syllabus_topics";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      study_settings: {
        Row: {
          created_at: string;
          minutes_by_weekday: number[];
          owner_id: string;
          unavailable_dates: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          minutes_by_weekday?: number[];
          owner_id?: string;
          unavailable_dates?: string[];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          minutes_by_weekday?: number[];
          owner_id?: string;
          unavailable_dates?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          archived_at: string | null;
          code: string | null;
          created_at: string;
          description: string | null;
          exam_date: string | null;
          id: string;
          name: string;
          owner_id: string;
          period_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          code?: string | null;
          created_at?: string;
          description?: string | null;
          exam_date?: string | null;
          id?: string;
          name: string;
          owner_id?: string;
          period_id?: string | null;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          code?: string | null;
          created_at?: string;
          description?: string | null;
          exam_date?: string | null;
          id?: string;
          name?: string;
          owner_id?: string;
          period_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_period_same_owner_fkey";
            columns: ["period_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "academic_periods";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      syllabus_topics: {
        Row: {
          created_at: string;
          embedding: string | null;
          embedding_model: string | null;
          estimate_minutes: number | null;
          familiarity: string | null;
          id: string;
          owner_id: string;
          position: number;
          status: string;
          status_changed_at: string | null;
          subject_id: string;
          title: string;
          unit_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          embedding?: string | null;
          embedding_model?: string | null;
          estimate_minutes?: number | null;
          familiarity?: string | null;
          id?: string;
          owner_id?: string;
          position: number;
          status?: string;
          status_changed_at?: string | null;
          subject_id: string;
          title: string;
          unit_id: string;
        };
        Update: {
          created_at?: string;
          embedding?: string | null;
          embedding_model?: string | null;
          estimate_minutes?: number | null;
          familiarity?: string | null;
          id?: string;
          owner_id?: string;
          position?: number;
          status?: string;
          status_changed_at?: string | null;
          subject_id?: string;
          title?: string;
          unit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "syllabus_topics_unit_fkey";
            columns: ["unit_id", "subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "syllabus_units";
            referencedColumns: ["id", "subject_id", "owner_id"];
          },
        ];
      };
      syllabus_units: {
        Row: {
          created_at: string;
          id: string;
          owner_id: string;
          position: number;
          subject_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          position: number;
          subject_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          position?: number;
          subject_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "syllabus_units_subject_same_owner_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      correct_page_text: {
        Args: {
          new_content: string;
          target_page: number;
          target_resource: string;
        };
        Returns: undefined;
      };
      match_chunks: {
        Args: {
          kind_filter?: string;
          match_count?: number;
          min_similarity?: number;
          query_embedding: string;
          subject_filter?: string;
        };
        Returns: {
          content: string;
          page_number: number;
          resource_id: string;
          similarity: number;
        }[];
      };
      question_topic_matches: {
        Args: {
          margin?: number;
          min_similarity?: number;
          target_subject: string;
        };
        Returns: {
          manual: boolean;
          question_id: string;
          similarity: number;
          topic_id: string;
        }[];
      };
      replace_planned_sessions: {
        Args: { from_date: string; sessions: Json };
        Returns: undefined;
      };
      save_exam_paper: {
        Args: {
          paper_session: string;
          paper_year: number;
          questions: Json;
          target_resource: string;
        };
        Returns: undefined;
      };
      save_syllabus: {
        Args: { target_subject: string; units: Json };
        Returns: undefined;
      };
      search_library: {
        Args: {
          kind_filter?: string;
          result_limit?: number;
          search_query: string;
          subject_filter?: string;
        };
        Returns: {
          page_number: number;
          rank: number;
          resource_id: string;
          snippet: string;
        }[];
      };
      similar_question_pairs: {
        Args: { min_similarity?: number; target_subject: string };
        Returns: {
          question_a: string;
          question_b: string;
          similarity: number;
        }[];
      };
      syllabus_coverage: {
        Args: {
          margin?: number;
          min_similarity?: number;
          target_subject: string;
        };
        Returns: {
          page_number: number;
          resource_id: string;
          similarity: number;
          topic_id: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
