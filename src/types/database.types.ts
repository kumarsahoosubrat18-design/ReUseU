export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Timestamped = {
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      allowed_university_domains: Table<
        { domain: string; created_at: string; created_by: string | null },
        { domain: string; created_by?: string | null }
      >;
      categories: Table<
        { id: string; name: string; slug: string; is_active: boolean; sort_order: number },
        { id?: string; name: string; slug: string; is_active?: boolean; sort_order?: number }
      >;
      listings: Table<
        Timestamped & {
          id: string;
          owner_id: string;
          category_id: string;
          title: string;
          description: string;
          mode: "sale" | "donation" | "lending" | "exchange";
          condition: "new" | "very_good" | "good" | "fair";
          status: "draft" | "active" | "reserved" | "paused" | "completed" | "archived" | "closed" | "removed";
          asking_price_minor: number | null;
          currency: string | null;
          original_price_minor: number | null;
          estimated_weight_kg: number | null;
          campaign_id: string | null;
          meeting_location: string | null;
          availability_notes: string | null;
          additional_details: string | null;
          lending_duration: string | null;
          creation_key: string | null;
          search_document: string;
          lending_terms: string | null;
          exchange_terms: string | null;
          published_at: string | null;
          closed_at: string | null;
        },
        {
          id?: string;
          owner_id: string;
          category_id: string;
          title: string;
          description: string;
          mode: "sale" | "donation" | "lending" | "exchange";
          condition: "new" | "very_good" | "good" | "fair";
          status?: "draft" | "active" | "reserved" | "paused" | "completed" | "archived" | "closed" | "removed";
          asking_price_minor?: number | null;
          currency?: string | null;
          original_price_minor?: number | null;
          estimated_weight_kg?: number | null;
          campaign_id?: string | null;
          meeting_location?: string | null;
          availability_notes?: string | null;
          additional_details?: string | null;
          lending_duration?: string | null;
          creation_key?: string | null;
          lending_terms?: string | null;
          exchange_terms?: string | null;
          published_at?: string | null;
          closed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      listing_images: Table<
        { id: string; listing_id: string; storage_path: string; alt_text: string; sort_order: number; created_at: string },
        { id?: string; listing_id: string; storage_path: string; alt_text: string; sort_order?: number; created_at?: string }
      >;
      moderation_actions: Table<
        { id: string; moderator_id: string; report_id: string | null; target_listing_id: string | null; target_profile_id: string | null; action: string; reason: string; created_at: string },
        { id?: string; moderator_id: string; report_id?: string | null; target_listing_id?: string | null; target_profile_id?: string | null; action: string; reason: string; created_at?: string }
      >;
      notifications: Table<
        { id: string; recipient_id: string; event_type: string; listing_id: string | null; transaction_request_id: string | null; payload: Json; read_at: string | null; created_at: string },
        { id?: string; recipient_id: string; event_type: string; listing_id?: string | null; transaction_request_id?: string | null; payload?: Json; read_at?: string | null; created_at?: string }
      >;
      profiles: Table<
        Timestamped & {
          id: string;
          display_name: string;
          full_name: string;
          department: string | null;
          program: string | null;
          academic_year: string | null;
          campus_info: string | null;
          biography: string | null;
          avatar_path: string | null;
          verification_status: "pending" | "verified" | "rejected" | "suspended";
          verified_at: string | null;
          role: "student" | "moderator" | "admin";
        },
        {
          id: string;
          display_name: string;
          full_name: string;
          department?: string | null;
          program?: string | null;
          academic_year?: string | null;
          campus_info?: string | null;
          biography?: string | null;
          avatar_path?: string | null;
          verification_status?: "pending" | "verified" | "rejected" | "suspended";
          verified_at?: string | null;
          role?: "student" | "moderator" | "admin";
          created_at?: string;
          updated_at?: string;
        },
        {
          display_name?: string;
          full_name?: string;
          department?: string | null;
          program?: string | null;
          academic_year?: string | null;
          campus_info?: string | null;
          biography?: string | null;
          avatar_path?: string | null;
          updated_at?: string;
        }
      >;
      reports: Table<
        Timestamped & { id: string; reporter_id: string; listing_id: string | null; reported_profile_id: string | null; review_id: string | null; reason: string; details: string | null; status: "open" | "in_review" | "actioned" | "dismissed"; reviewed_by: string | null; reviewed_at: string | null },
        { id?: string; reporter_id: string; listing_id?: string | null; reported_profile_id?: string | null; review_id?: string | null; reason: string; details?: string | null; status?: "open" | "in_review" | "actioned" | "dismissed"; reviewed_by?: string | null; reviewed_at?: string | null; created_at?: string; updated_at?: string }
      >;
      reuse_activity: Table<
        { id: string; profile_id: string; transaction_request_id: string; activity_type: string; created_at: string },
        { id?: string; profile_id: string; transaction_request_id: string; activity_type: string; created_at?: string }
      >;
      reviews: Table<
        { id: string; transaction_request_id: string; reviewer_id: string; reviewee_id: string; rating: number; comment: string | null; created_at: string },
        { id?: string; transaction_request_id: string; reviewer_id: string; reviewee_id: string; rating: number; comment?: string | null; created_at?: string }
      >;
      saved_listings: Table<
        { profile_id: string; listing_id: string; created_at: string },
        { profile_id: string; listing_id: string; created_at?: string }
      >;
      semester_campaigns: Table<
        Timestamped & { id: string; title: string; description: string; location: string | null; starts_at: string; ends_at: string; status: "draft" | "active" | "completed" | "cancelled"; created_by: string },
        { id?: string; title: string; description: string; location?: string | null; starts_at: string; ends_at: string; status?: "draft" | "active" | "completed" | "cancelled"; created_by: string; created_at?: string; updated_at?: string }
      >;
      transaction_requests: Table<
        Timestamped & { id: string; listing_id: string; requester_id: string; method: "purchase" | "donation" | "borrow" | "exchange"; status: "pending" | "accepted" | "rejected" | "cancelled" | "expired" | "completed"; message: string | null; exchange_offer: string | null; expires_at: string; decided_at: string | null; completed_at: string | null; requester_completed_at: string | null; owner_completed_at: string | null },
        { id?: string; listing_id: string; requester_id: string; method?: "purchase" | "donation" | "borrow" | "exchange"; status?: "pending" | "accepted" | "rejected" | "cancelled" | "expired" | "completed"; message?: string | null; exchange_offer?: string | null; expires_at?: string; decided_at?: string | null; completed_at?: string | null; requester_completed_at?: string | null; owner_completed_at?: string | null; created_at?: string; updated_at?: string }
      >;
      wanted_requests: Table<
        Timestamped & {
          id: string;
          requester_id: string;
          category_id: string;
          title: string;
          details: string;
          mode: "any" | "sale" | "donation" | "lending" | "exchange";
          status: "open" | "fulfilled" | "closed";
          expires_at: string | null;
          preferred_condition: "any" | "new" | "very_good" | "good" | "fair";
          preferred_modes: Array<"sale" | "donation" | "lending" | "exchange">;
          max_budget_minor: number | null;
          currency: string | null;
          required_date: string | null;
          notes: string | null;
          search_document: string;
        },
        {
          id?: string;
          requester_id: string;
          category_id: string;
          title: string;
          details: string;
          mode: "any" | "sale" | "donation" | "lending" | "exchange";
          status?: "open" | "fulfilled" | "closed";
          expires_at?: string | null;
          preferred_condition?: "any" | "new" | "very_good" | "good" | "fair";
          preferred_modes?: Array<"sale" | "donation" | "lending" | "exchange">;
          max_budget_minor?: number | null;
          currency?: string | null;
          required_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
    };
    Views: {
      student_public_profiles: {
        Row: {
          id: string;
          full_name: string;
          department: string | null;
          program: string | null;
          academic_year: string | null;
          biography: string | null;
          avatar_path: string | null;
          completed_transactions: number;
          reuse_score: number;
          average_rating: number | null;
          review_count: number;
        };
        Relationships: [];
      };
      reuse_activity_history: {
        Row: {
          id: string;
          profile_id: string;
          transaction_request_id: string;
          participant_role: "requester" | "owner";
          activity_type: "sale_completed" | "donation_completed" | "lending_handoff_completed" | "exchange_completed";
          created_at: string;
          listing_id: string;
          listing_title: string;
          category_id: string;
          category_name: string;
          mode: "sale" | "donation" | "lending" | "exchange";
          asking_price_minor: number | null;
          original_price_minor: number | null;
          currency: string | null;
          estimated_weight_kg: number | null;
          points: number;
        };
        Relationships: [];
      };
      reuse_savings_history: {
        Row: {
          profile_id: string;
          transaction_request_id: string;
          created_at: string;
          listing_title: string;
          mode: "sale" | "donation" | "lending" | "exchange";
          currency: string | null;
          estimated_savings_minor: number | null;
          savings_basis: string | null;
        };
        Relationships: [];
      };
      reuse_student_scores: {
        Row: {
          profile_id: string;
          full_name: string;
          score: number;
          successful_transactions: number;
          items_reused: number;
          donations: number;
          borrowing_transactions: number;
          lending_transactions: number;
          exchanges: number;
          campus_rank: number;
          campaign_points: number;
        };
        Relationships: [];
      };
      reuse_campus_summary: {
        Row: {
          successful_transactions: number;
          items_reused: number;
          donations: number;
          borrowing_transactions: number;
          exchanges: number;
          participating_students: number;
          estimated_weight_kg: number;
        };
        Relationships: [];
      };
      reuse_category_summary: {
        Row: { category_id: string; category_name: string; items_reused: number };
        Relationships: [];
      };
      reuse_savings_summary: {
        Row: { currency: string | null; estimated_savings_minor: number; transactions_with_estimates: number };
        Relationships: [];
      };
      reuse_semester_summary: {
        Row: {
          semester: "Spring/Summer" | "Fall/Winter";
          calendar_year: number;
          completed_transactions: number;
          participating_students: number;
          donations: number;
          borrowing_transactions: number;
          exchanges: number;
        };
        Relationships: [];
      };
      semester_campaign_summary: {
        Row: {
          campaign_id: string;
          items_shared: number;
          participating_students: number;
          donations: number;
          borrowing_transactions: number;
          exchanges: number;
        };
        Relationships: [];
      };
      semester_campaign_items: {
        Row: {
          campaign_id: string;
          listing_id: string;
          title: string;
          category_name: string;
          mode: "sale" | "donation" | "lending" | "exchange";
          estimated_weight_kg: number | null;
          completed_at: string;
        };
        Relationships: [];
      };
      semester_campaign_leaderboard: {
        Row: {
          campaign_id: string;
          profile_id: string;
          full_name: string;
          items_shared: number;
          points: number;
          campaign_rank: number;
        };
        Relationships: [];
      };
      reuse_campus_savings_summary: {
        Row: { currency: string; estimated_savings_minor: number; transactions_with_estimates: number };
        Relationships: [];
      };
    };
    Functions: {
      can_review_transaction: { Args: { p_request_id: string; p_reviewee_id: string }; Returns: boolean };
      cancel_transaction_request: { Args: { p_request_id: string }; Returns: string };
      complete_transaction_request: { Args: { p_request_id: string }; Returns: string };
      expire_my_transaction_requests: { Args: Record<PropertyKey, never>; Returns: number };
      announce_campaign: { Args: { p_title: string; p_message: string }; Returns: number };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_listing_owner: { Args: { p_listing_id: string }; Returns: boolean };
      is_listing_requester: { Args: { p_listing_id: string }; Returns: boolean };
      is_transaction_participant: { Args: { p_request_id: string }; Returns: boolean };
      is_verified_student: { Args: Record<PropertyKey, never>; Returns: boolean };
      moderate_listing: { Args: { p_action: "listing_removed" | "listing_restored"; p_listing_id: string; p_reason: string }; Returns: string };
      review_report: { Args: { p_reason: string; p_report_id: string; p_status: "in_review" | "actioned" | "dismissed" }; Returns: string };
      respond_to_transaction_request: { Args: { p_decision: "accepted" | "rejected"; p_request_id: string }; Returns: string };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
