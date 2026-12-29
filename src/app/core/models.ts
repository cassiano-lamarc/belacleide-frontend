export interface Establishment {
  coverImageId?: string | null;
  id: string;
  name: string;
  cnpj?: string | null;
  city?: string;
  neighborhood?: string;
  latitude?: number | null;
  longitude?: number | null;
  distanceKm?: number | null;
  address: string;
  type: string;
  timeZone: string;
}
export type Role = 'Admin' | 'Receptionist' | 'Provider';
export interface Membership {
  id: string;
  establishmentId: string;
  establishmentName: string;
  role: Role;
  jobTitle: string;
  performsServices?: boolean;
}
export interface Identity {
  user: {
    id: string;
    name: string;
    email: string;
    phoneNumber?: string | null;
    customerEnabled?: boolean;
    businessEnabled?: boolean;
  };
  memberships: Membership[];
}
export interface Service {
  id: string;
  establishmentId: string;
  name: string;
  category: string;
  durationMinutes: number;
  price?: number;
  active: boolean;
}
export interface Professional {
  id: string;
  name: string;
  jobTitle: string;
}
export interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone: string | null;
}
export interface PanelDay {
  establishmentName: string;
  timeZone: string;
  serverNow: string;
  today: string;
  date: string;
  appointments: Appointment[];
  professionals: Professional[];
  periods: OpeningPeriod[];
  blocks: (Block & { membershipId: string })[];
  nextAppointment: {
    id: string;
    startsAt: string;
    serviceName: string;
    customerName: string;
  } | null;
}
export interface TimeWindow {
  start: string;
  end: string;
}
export interface Availability {
  timeZone: string;
  serverNow: string;
  windows: TimeWindow[];
}
export interface AvailabilityWeek {
  timeZone: string;
  serverNow: string;
  today: string;
  days: { date: string; windows: TimeWindow[] }[];
}
export interface Appointment {
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  id: string;
  establishmentId: string;
  customerId: string | null;
  localCustomerId?: string | null;
  serviceId?: string;
  price?: number;
  membershipId: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: 'Confirmed' | 'Cancelled' | 'Completed';
  profileImageId?: string | null;
  cancellationReason?: string;
  cancelledAt?: string;
  serviceName: string;
  professionalName: string;
  customerName: string;
  establishmentName: string;
  timeZone: string;
}
export interface Staff {
  id: string;
  name: string;
  email: string | null;
  userId?: string | null;
  performsServices?: boolean;
  role: Role;
  jobTitle: string;
  founder: boolean;
}
export interface Invitation {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  status: string;
  membershipId?: string | null;
}
export interface OpeningPeriod {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}
export interface Block {
  id: string;
  date: string | null;
  dayOfWeek: number | null;
  startMinute: number;
  endMinute: number;
}
export interface Notice {
  status?: string;
  timeZone: string;
  id: string;
  appointmentId: string;
  read: boolean;
  createdAt: string;
  startsAt: string;
  serviceName: string;
  customerName: string;
}

export interface ReceivedInvitation {
  id: string;
  establishmentId: string;
  establishmentName: string;
  jobTitle: string;
  role: Role;
  expiresAt: string;
}
