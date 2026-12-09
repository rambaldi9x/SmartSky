export const ROLE_POLICIES = {
  ADMIN: {
    role: 'ADMIN',
    label: 'Quản trị hệ thống (ADMIN)',
    shortLabel: 'ADMIN · Toàn quyền 7 phân hệ',
    badgeClass: 'badge-blue',
    allowedTabs: ['dashboard', 'operations', 'fleet', 'passengers', 'baggage_iot', 'maint_ai', 'reports'],
    defaultTab: 'dashboard',
    perms: {
      viewAirportsRoutes: true,
      manageAirportsRoutes: true,
      createFlight: true,
      cycleFlightStatus: true,
      viewCrewSection: true,
      assignCrew: true,
      manageCrew: true,
      manageAircraft: true,
      bookTicket: true,
      checkinQr: true,
      toggleIdPrivacy: true,
      onlyOwnTickets: false,
      manageBaggage: true,
      viewBaggageSection: true,
      viewIotSection: true,
      controlIot: true,
      runAiPredict: true,
      scheduleMaint: true,
      completeMaint: true
    }
  },
  OCC: {
    role: 'OCC',
    label: 'Điều hành bay (OCC)',
    shortLabel: 'OCC · Khai thác, Tổ bay & AI',
    badgeClass: 'badge-green',
    allowedTabs: ['dashboard', 'operations', 'fleet', 'maint_ai', 'reports'],
    defaultTab: 'dashboard',
    perms: {
      viewAirportsRoutes: true,
      manageAirportsRoutes: true,
      createFlight: true,
      cycleFlightStatus: true,
      viewCrewSection: true,
      assignCrew: true,
      manageCrew: true,
      manageAircraft: true,
      bookTicket: false,
      checkinQr: false,
      toggleIdPrivacy: false,
      onlyOwnTickets: false,
      manageBaggage: false,
      viewBaggageSection: false,
      viewIotSection: false,
      controlIot: false,
      runAiPredict: true,
      scheduleMaint: true,
      completeMaint: false
    }
  },
  GROUND: {
    role: 'GROUND',
    label: 'Nhân viên Mặt đất (GROUND)',
    shortLabel: 'GROUND · Vé QR, Hành lý & IoT',
    badgeClass: 'badge-amber',
    allowedTabs: ['passengers', 'baggage_iot', 'operations'],
    defaultTab: 'passengers',
    perms: {
      viewAirportsRoutes: false,
      manageAirportsRoutes: false,
      createFlight: false,
      cycleFlightStatus: true,
      viewCrewSection: false,
      assignCrew: false,
      manageCrew: false,
      manageAircraft: false,
      bookTicket: true,
      checkinQr: true,
      toggleIdPrivacy: true,
      onlyOwnTickets: false,
      manageBaggage: true,
      viewBaggageSection: true,
      viewIotSection: true,
      controlIot: true,
      runAiPredict: false,
      scheduleMaint: false,
      completeMaint: false
    }
  },
  MRO: {
    role: 'MRO',
    label: 'Kỹ sư Bảo dưỡng (MRO)',
    shortLabel: 'MRO · Bảo dưỡng, Tàu bay & IoT',
    badgeClass: 'badge-red',
    allowedTabs: ['maint_ai', 'fleet', 'baggage_iot'],
    defaultTab: 'maint_ai',
    perms: {
      viewAirportsRoutes: false,
      manageAirportsRoutes: false,
      createFlight: false,
      cycleFlightStatus: false,
      viewCrewSection: false,
      assignCrew: false,
      manageCrew: false,
      manageAircraft: true,
      bookTicket: false,
      checkinQr: false,
      toggleIdPrivacy: false,
      onlyOwnTickets: false,
      manageBaggage: false,
      viewBaggageSection: false,
      viewIotSection: true,
      controlIot: true,
      runAiPredict: true,
      scheduleMaint: true,
      completeMaint: true
    }
  },
  PASSENGER: {
    role: 'PASSENGER',
    label: 'Hành khách (PASSENGER)',
    shortLabel: 'PASSENGER · Đặt vé QR & Tra cứu bay',
    badgeClass: 'badge-blue',
    allowedTabs: ['passengers', 'operations'],
    defaultTab: 'passengers',
    perms: {
      viewAirportsRoutes: false,
      manageAirportsRoutes: false,
      createFlight: false,
      cycleFlightStatus: false,
      viewCrewSection: false,
      assignCrew: false,
      manageCrew: false,
      manageAircraft: false,
      bookTicket: true,
      checkinQr: false,
      toggleIdPrivacy: false,
      onlyOwnTickets: true,
      manageBaggage: false,
      viewBaggageSection: false,
      viewIotSection: false,
      controlIot: false,
      runAiPredict: false,
      scheduleMaint: false,
      completeMaint: false
    }
  }
};

export function getRolePolicy(session) {
  if (!session?.role) return null;
  return ROLE_POLICIES[session.role] || null;
}

export function getInitials(fullName, role) {
  const clean = (fullName || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }
  return (role || 'SS').slice(0, 2).toUpperCase();
}
