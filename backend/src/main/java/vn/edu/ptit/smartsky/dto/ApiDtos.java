package vn.edu.ptit.smartsky.dto;

import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;

public class ApiDtos {
    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank String username
    ) {}

    public record LoginResponse(
            String token,
            String username,
            String fullName,
            String role,
            long expiresInMinutes
    ) {}

    public record AirportRequest(
            @NotBlank @Pattern(regexp = "^[A-Za-z]{3}$", message = "Mã sân bay chuẩn IATA phải gồm đúng 3 chữ cái") String airportCode,
            @NotBlank String name,
            @NotBlank String city,
            @Min(1) int gatesCount
    ) {}

    public record AirportUpdateRequest(
            @NotBlank String name,
            @NotBlank String city,
            @Min(1) int gatesCount,
            String status
    ) {}

    public record RouteRequest(
            @NotBlank String originCode,
            @NotBlank String destCode,
            @Min(50) int distanceKm,
            @Min(20) int stdDurationMin
    ) {}

    public record FlightCreateRequest(
            @NotBlank String flightNo,
            @NotNull Integer routeId,
            @NotBlank String aircraftId,
            @NotBlank String depTime,
            @NotBlank String arrTime,
            @NotBlank String gate
    ) {}

    public record FlightStatusRequest(
            @NotBlank String status
    ) {}

    public record FlightGateRequest(
            @NotBlank String gate
    ) {}

    public record AdminUserCreateRequest(
            @NotBlank String username,
            @NotBlank String fullName,
            @NotBlank String role,
            @NotBlank String password
    ) {}

    public record AdminUserDto(
            Integer userId,
            String username,
            String fullName,
            String role,
            boolean active,
            int failedAttempts,
            String lockedUntil
    ) {}

    public record AircraftCreateRequest(
            @NotBlank String aircraftId,
            @NotBlank String model,
            @Min(20) int seatCapacity,
            @DecimalMin("100.0") double hourLimit
    ) {}

    public record CrewAssignRequest(
            @NotNull Integer flightId,
            @NotNull Integer crewId
    ) {}

    public record BookingCreateRequest(
            @NotBlank String fullName,
            @NotBlank String idCard,
            String email,
            String phone,
            @NotNull Integer flightId,
            @NotBlank String seatNo,
            @NotBlank String cabinClass,
            String tripType,
            String ticketType,
            String departureDate,
            String returnDate,
            Integer returnFlightId,
            String returnSeatNo,
            Integer extraBaggageKg,
            String passengerTitle,
            Integer adultCount,
            Integer childCount,
            Integer infantCount,
            String promoCode
    ) {
        public BookingCreateRequest(
                String fullName,
                String idCard,
                String email,
                String phone,
                Integer flightId,
                String seatNo,
                String cabinClass
        ) {
            this(fullName, idCard, email, phone, flightId, seatNo, cabinClass,
                    null, null, null, null, null, null, null, null, null, null, null, null);
        }
    }

    public record ChangeSeatRequest(
            @NotBlank String seatNo
    ) {}

    public record RescheduleBookingRequest(
            Integer flightId,
            String departureDate,
            String seatNo
    ) {}

    public record AddBaggageRequest(
            @Min(5) @Max(40) int extraBaggageKg
    ) {}

    public record NotificationSettingRequest(
            Boolean enableFlightAlerts,
            Boolean enableBookingQr,
            Boolean enableBaggageIot,
            Boolean enableMaintenanceAi,
            Boolean enableSystemSecurity,
            Boolean emailDigest,
            Boolean soundAlert
    ) {}

    public record QrCheckinRequest(
            @NotBlank String qrOrPnr,
            String gate
    ) {}

    public record BaggageCreateRequest(
            @NotBlank String pnrCode,
            @DecimalMin("0.5") @DecimalMax("60.0") double weightKg
    ) {}

    public record MaintenanceCreateRequest(
            @NotBlank String aircraftId,
            @NotBlank String checkType,
            @NotBlank String scheduledDate,
            String notes
    ) {}

    public record AiPredictRequest(
            @NotNull Integer flightId,
            @NotBlank String weather,
            @NotBlank String trafficDensity,
            @Min(0) @Max(100) int groundPct
    ) {}

    public record AiPredictResponse(
            String flightNo,
            int delayProb,
            String riskLevel,
            List<String> recommendations
    ) {}

    public record DashboardSummary(
            long totalFlights,
            double otpPercent,
            long totalRevenueVnd,
            long totalTickets,
            long activeAlerts,
            boolean iotSimulatorRunning,
            List<Map<String, Object>> revenueByRoute,
            List<Map<String, Object>> otpTrend7Days,
            List<Map<String, Object>> recentEvents,
            List<Map<String, Object>> routeShares,
            Map<String, Object> aiHighlight,
            List<Map<String, Object>> upcomingFlights,
            long checkedInTickets,
            long totalBaggages
    ) {}
}
