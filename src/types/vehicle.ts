export type Registration = {
  vehicle_number: string;
  vehicle_type: string;
  brand: string;
  model: string;
  registration_date: string;
  expiry_date: string;
};

export type Vehicle = Omit<Registration, 'brand' | 'model'> & {
  vehicle_id: number;
  brand: string | null;
  model: string | null;
  status: string;
  approval_status: string;
  rejection_reason: string | null;
  has_rc: boolean | number;
};

export type RcFile = { uri: string; name: string; type: string; size?: number };
export type VehicleChange =
  | { action: 'register'; form: Registration; original?: Vehicle; file?: RcFile }
  | { action: 'status'; id: number; status: 'active' | 'inactive' };
