/**
 * Public demo facts used by both server and client code.
 * These are TEST credentials and SIMULATED tax records, not live government data.
 */

export const DEMO_OFFICIAL = {
  email: "official@kwara.gov.ng",
  password: "CivicPulse2026!",
  name: "Engr. Ibrahim Musa",
  title: "Director, Facility Monitoring & Service Delivery",
};

export interface DemoTaxRecord {
  taxId: string;
  fullName: string;
  phone: string;
  lga: string;
}

export const DEMO_TAX_RECORDS: DemoTaxRecord[] = [
  {
    taxId: "2045187301",
    fullName: "Amina Yusuf",
    phone: "08030001234",
    lga: "Ilorin West",
  },
  {
    taxId: "3084729156",
    fullName: "Tunde Balogun",
    phone: "08060004567",
    lga: "Offa",
  },
  {
    taxId: "4410298765",
    fullName: "Fatima Saliu",
    phone: "09020002211",
    lga: "Ilorin East",
  },
];

export const SAMPLE_TRACKING_REFS = [
  { ref: "CP-7K2M9A", label: "Hospital · urgent" },
  { ref: "CP-3Q7V1N", label: "Infrastructure · critical" },
  { ref: "CP-9D3N6V", label: "Resolved hospital report" },
];

export const DEMO_DISCLAIMER =
  "Hackathon prototype. AI triage runs locally. SMS and Tax ID checks are simulated. All dashboard records are sample data.";
