import type { Database } from "@/integrations/supabase/types";
import { Building2, FlaskConical, Presentation, Cpu } from "lucide-react";

export type Resource = Database["public"]["Tables"]["resources"]["Row"];
export type Booking = Database["public"]["Tables"]["bookings"]["Row"];
export type ResourceType = Database["public"]["Enums"]["resource_type"];
export type ResourceStatus = Database["public"]["Enums"]["resource_status"];
export type BookingStatus = Database["public"]["Enums"]["booking_status"];

export const TYPE_LABEL: Record<ResourceType, string> = {
  classroom: "Classroom",
  lab: "Lab",
  seminar_hall: "Seminar Hall",
  equipment: "Equipment",
};

export const TYPE_ICON: Record<ResourceType, any> = {
  classroom: Building2,
  lab: FlaskConical,
  seminar_hall: Presentation,
  equipment: Cpu,
};

export const STATUS_STYLE: Record<ResourceStatus, string> = {
  available: "bg-success/15 text-success border-success/30",
  booked: "bg-destructive/15 text-destructive border-destructive/30",
  maintenance: "bg-warning/15 text-warning-foreground border-warning/30",
};

export const BOOKING_STATUS_STYLE: Record<BookingStatus, string> = {
  pending: "bg-warning/15 text-warning-foreground border-warning/30",
  approved: "bg-success/15 text-success border-success/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  cancelled: "bg-muted text-muted-foreground border-border",
};
