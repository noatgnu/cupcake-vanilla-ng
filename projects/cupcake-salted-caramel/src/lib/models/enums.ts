export enum BillingUnit {
  HOURLY = 'hourly',
  DAILY = 'daily',
  USAGE = 'usage',
  SAMPLE = 'sample',
  FLAT = 'flat',
  UNIT = 'unit',
  CUSTOM = 'custom'
}

export enum BillableKind {
  STAFF_TIME = 'staff_time',
  INSTRUMENT_TIME = 'instrument_time',
  REAGENT_COST = 'reagent_cost'
}

export const BillableKindLabels: Record<BillableKind, string> = {
  [BillableKind.STAFF_TIME]: 'Staff time',
  [BillableKind.INSTRUMENT_TIME]: 'Instrument time',
  [BillableKind.REAGENT_COST]: 'Reagent cost'
};

export enum BillingStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  BILLED = 'billed',
  PAID = 'paid',
  DISPUTED = 'disputed',
  CANCELLED = 'cancelled'
}